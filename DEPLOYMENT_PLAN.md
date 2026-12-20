# VerifyChain Platform - Manual Deployment Plan

## Overview
Complete manual deployment strategy for VerifyChain platform on a VPS/dedicated server without auto-deploy services.

---

## 📋 System Requirements

### Server Specifications
- **OS**: Ubuntu 20.04 LTS or newer (recommended)
- **CPU**: 2+ cores
- **RAM**: 4GB minimum (8GB recommended)
- **Storage**: 20GB+ SSD
- **Network**: Static IP address, domain name

### Software Prerequisites
- Python 3.11+
- Node.js 18+ / npm
- PostgreSQL 13+
- Nginx
- Git
- SSL certificate (Let's Encrypt)

---

## 🚀 Phase 1: Server Preparation

### 1.1 Initial Server Setup

```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Install required dependencies
sudo apt install -y \
  python3.11 \
  python3.11-venv \
  python3-pip \
  nodejs \
  npm \
  postgresql \
  postgresql-contrib \
  nginx \
  git \
  certbot \
  python3-certbot-nginx \
  curl \
  wget \
  build-essential
```

### 1.2 Create Application User

```bash
# Create dedicated user for application
sudo useradd -m -s /bin/bash verifychain
sudo usermod -aG sudo verifychain

# Create application directories
sudo mkdir -p /var/www/verifychain
sudo chown -R verifychain:verifychain /var/www/verifychain
sudo chmod 755 /var/www/verifychain
```

### 1.3 Configure Firewall

```bash
# Enable UFW firewall
sudo ufw enable

# Allow SSH, HTTP, HTTPS
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Verify rules
sudo ufw status
```

---

## 🗄️ Phase 2: Database Setup

### 2.1 PostgreSQL Configuration

```bash
# Switch to postgres user
sudo -u postgres psql

# Inside psql console, create database and user:
CREATE DATABASE verifychain_db;
CREATE USER verifychain_user WITH PASSWORD 'strong_password_here';
ALTER ROLE verifychain_user SET client_encoding TO 'utf8';
ALTER ROLE verifychain_user SET default_transaction_isolation TO 'read committed';
ALTER ROLE verifychain_user SET default_transaction_deferrable TO on;
ALTER ROLE verifychain_user SET timezone TO 'UTC';
GRANT ALL PRIVILEGES ON DATABASE verifychain_db TO verifychain_user;
\q
```

### 2.2 Database Backup Strategy

```bash
# Create backup directory
sudo mkdir -p /var/backups/verifychain
sudo chown verifychain:verifychain /var/backups/verifychain

# Create backup script: /home/verifychain/backup_db.sh
#!/bin/bash
BACKUP_DIR="/var/backups/verifychain"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="$BACKUP_DIR/verifychain_db_$TIMESTAMP.sql"

sudo -u postgres pg_dump verifychain_db > "$BACKUP_FILE"
gzip "$BACKUP_FILE"

# Keep only last 30 days of backups
find "$BACKUP_DIR" -name "*.sql.gz" -mtime +30 -delete

echo "Backup completed: $BACKUP_FILE.gz"

# Make it executable
chmod +x /home/verifychain/backup_db.sh

# Add to crontab (daily at 2 AM)
# crontab -e
# 0 2 * * * /home/verifychain/backup_db.sh
```

---

## 🔧 Phase 3: Backend Deployment

### 3.1 Clone Repository

```bash
# Switch to verifychain user
sudo -u verifychain bash

cd /var/www/verifychain

# Clone the repository
git clone https://github.com/yourusername/verifychain-platform.git .

# Create necessary directories
mkdir -p logs
mkdir -p run
```

### 3.2 Python Virtual Environment

```bash
# Create virtual environment
cd /var/www/verifychain
python3.11 -m venv venv

# Activate virtual environment
source venv/bin/activate

# Upgrade pip, setuptools, wheel
pip install --upgrade pip setuptools wheel

# Install backend dependencies
cd backend
pip install -r requirements.txt

# Deactivate
deactivate
```

### 3.3 Environment Configuration

Create `/var/www/verifychain/backend/.env`:

```env
# Database Configuration
DATABASE_URL=postgresql://verifychain_user:strong_password_here@localhost:5432/verifychain_db

# Application Settings
APP_NAME=VerifyChain
APP_VERSION=1.0.0
DEBUG=False
SECRET_KEY=your_super_secret_key_here_min_32_chars

# JWT Settings
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# CORS Settings
ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com

# Email Configuration (optional)
SMTP_SERVER=smtp.gmail.com
SMTP_PORT=587
SENDER_EMAIL=your-email@gmail.com
SENDER_PASSWORD=your-app-password

# Environment
ENVIRONMENT=production
```

### 3.4 Update Database Connection

Modify `backend/app/config.py`:

```python
from pydantic_settings import BaseSettings
from dotenv import load_dotenv
import os

load_dotenv()

class Settings(BaseSettings):
    database_url: str = os.getenv("DATABASE_URL")
    app_name: str = os.getenv("APP_NAME", "VerifyChain")
    app_version: str = os.getenv("APP_VERSION", "1.0.0")
    debug: bool = os.getenv("DEBUG", False)
    secret_key: str = os.getenv("SECRET_KEY")
    jwt_algorithm: str = os.getenv("ALGORITHM", "HS256")
    access_token_expire_minutes: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30"))
    
    class Config:
        env_file = ".env"

settings = Settings()
```

### 3.5 Create Systemd Service

Create `/etc/systemd/system/verifychain-backend.service`:

```ini
[Unit]
Description=VerifyChain Backend FastAPI Application
After=network.target postgresql.service
Wants=postgresql.service

[Service]
Type=notify
User=verifychain
Group=verifychain
WorkingDirectory=/var/www/verifychain/backend

Environment="PATH=/var/www/verifychain/venv/bin"
Environment="PYTHONUNBUFFERED=1"

ExecStart=/var/www/verifychain/venv/bin/uvicorn \
    app.main:app \
    --host 127.0.0.1 \
    --port 8000 \
    --workers 4 \
    --log-level info

Restart=always
RestartSec=10

# Security settings
PrivateTmp=true
NoNewPrivileges=true

# Logging
StandardOutput=append:/var/www/verifychain/logs/backend.log
StandardError=append:/var/www/verifychain/logs/backend-error.log

[Install]
WantedBy=multi-user.target
```

Enable and start service:

```bash
sudo systemctl daemon-reload
sudo systemctl enable verifychain-backend
sudo systemctl start verifychain-backend
sudo systemctl status verifychain-backend
```

---

## 🎨 Phase 4: Frontend Deployment

### 4.1 Build Frontend

```bash
cd /var/www/verifychain/frontend

# Change Node version if needed
nvm install 18
nvm use 18

# Install dependencies
npm install

# Build production bundle (set API URL)
# Update frontend/src/services/api.ts to use production backend URL
npm run build

# Verify build
ls -la dist/
```

### 4.2 Nginx Configuration for Frontend

Create `/etc/nginx/sites-available/verifychain`:

```nginx
# Upstream backend service
upstream verifychain_backend {
    server 127.0.0.1:8000;
}

# Redirect HTTP to HTTPS
server {
    listen 80;
    listen [::]:80;
    server_name yourdomain.com www.yourdomain.com;

    location / {
        return 301 https://$server_name$request_uri;
    }

    # Let's Encrypt ACME challenge
    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }
}

# HTTPS Configuration
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name yourdomain.com www.yourdomain.com;

    # SSL Certificate paths (will be populated by Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;

    # SSL Security Settings
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;

    # Security Headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;

    # Gzip Compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript 
               application/x-javascript application/xml+rss 
               application/javascript application/json;

    # Frontend - React SPA
    location / {
        root /var/www/verifychain/frontend/dist;
        try_files $uri $uri/ /index.html;
        
        # Cache busting for assets
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }

        # No caching for HTML
        location ~* \.html$ {
            expires -1;
            add_header Cache-Control "no-cache, no-store, must-revalidate";
        }
    }

    # Backend API Proxy
    location /api/ {
        proxy_pass http://verifychain_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_redirect off;
        
        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Security: Block access to sensitive files
    location ~ /\.env {
        deny all;
        return 404;
    }

    location ~ /\.git {
        deny all;
        return 404;
    }

    # Logging
    access_log /var/log/nginx/verifychain_access.log combined;
    error_log /var/log/nginx/verifychain_error.log warn;
}
```

Enable site:

```bash
sudo ln -s /etc/nginx/sites-available/verifychain /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

---

## 🔒 Phase 5: SSL Certificate Setup

### 5.1 Install Let's Encrypt Certificate

```bash
# Create certbot directory
sudo mkdir -p /var/www/certbot

# Create certificate
sudo certbot certonly --webroot \
    -w /var/www/certbot \
    -d yourdomain.com \
    -d www.yourdomain.com \
    --email admin@yourdomain.com \
    --agree-tos \
    --non-interactive

# Verify certificate
sudo certbot certificates
```

### 5.2 Auto-Renewal Configuration

```bash
# Enable certbot renewal timer
sudo systemctl enable certbot.timer
sudo systemctl start certbot.timer

# Test renewal dry-run
sudo certbot renew --dry-run

# Add post-renewal hook in /etc/letsencrypt/renewal-hooks/post/nginx.sh
#!/bin/bash
systemctl reload nginx
```

---

## 📊 Phase 6: Monitoring & Logging

### 6.1 Log Rotation

Create `/etc/logrotate.d/verifychain`:

```
/var/www/verifychain/logs/*.log {
    daily
    missingok
    rotate 14
    compress
    delaycompress
    notifempty
    create 0640 verifychain verifychain
    sharedscripts
    postrotate
        systemctl reload verifychain-backend > /dev/null 2>&1 || true
    endscript
}

/var/log/nginx/verifychain*.log {
    daily
    missingok
    rotate 14
    compress
    delaycompress
    notifempty
    create 0640 www-data adm
    sharedscripts
    postrotate
        systemctl reload nginx > /dev/null 2>&1 || true
    endscript
}
```

### 6.2 Health Check Script

Create `/home/verifychain/health_check.sh`:

```bash
#!/bin/bash

BACKEND_URL="http://127.0.0.1:8000/health"
FRONTEND_PATH="/var/www/verifychain/frontend/dist/index.html"
LOG_FILE="/var/www/verifychain/logs/health_check.log"

# Check backend
BACKEND_STATUS=$(curl -s -o /dev/null -w "%{http_code}" $BACKEND_URL)
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')

if [ "$BACKEND_STATUS" != "200" ]; then
    echo "[$TIMESTAMP] ALERT: Backend health check failed (Status: $BACKEND_STATUS)" >> $LOG_FILE
    systemctl restart verifychain-backend
    echo "[$TIMESTAMP] Backend restarted" >> $LOG_FILE
fi

# Check frontend files exist
if [ ! -f "$FRONTEND_PATH" ]; then
    echo "[$TIMESTAMP] ALERT: Frontend dist files not found" >> $LOG_FILE
fi

# Check database connection
if ! pg_isready -h localhost -U verifychain_user -d verifychain_db > /dev/null 2>&1; then
    echo "[$TIMESTAMP] ALERT: Database connection failed" >> $LOG_FILE
fi

echo "[$TIMESTAMP] Health check completed" >> $LOG_FILE
```

Add to crontab:

```bash
# Run health check every 5 minutes
*/5 * * * * /home/verifychain/health_check.sh
```

### 6.3 Monitoring with Systemd

```bash
# View service logs
sudo journalctl -u verifychain-backend -f

# View nginx logs
sudo tail -f /var/log/nginx/verifychain_error.log
sudo tail -f /var/log/nginx/verifychain_access.log
```

---

## 📈 Phase 7: Performance Optimization

### 7.1 Backend Optimization

Update Nginx upstream in verification code for load balancing:

```nginx
upstream verifychain_backend {
    least_conn;
    server 127.0.0.1:8000 weight=1 max_fails=3 fail_timeout=30s;
    # Add more backend servers if scaling
}
```

### 7.2 Database Optimization

```sql
-- Create indexes for faster queries
CREATE INDEX idx_documents_user_id ON documents(user_id);
CREATE INDEX idx_documents_hash ON documents(file_hash);
CREATE INDEX idx_documents_block_hash ON documents(block_hash);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);

-- Analyze query performance
ANALYZE;
```

### 7.3 Frontend Optimization

Update `frontend/vite.config.ts` for production:

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    minify: 'terser',
    target: 'esnext',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
        }
      }
    }
  }
})
```

---

## 🔄 Phase 8: Deployment & Updates

### 8.1 Initial Deployment Checklist

- [ ] Server provisioned and secured
- [ ] PostgreSQL database created and configured
- [ ] Backend repository cloned
- [ ] Python venv created and dependencies installed
- [ ] Backend .env configured with production values
- [ ] Backend running as systemd service
- [ ] Frontend built and placed in dist/
- [ ] Nginx configured and running
- [ ] SSL certificate installed
- [ ] Health checks configured
- [ ] Backups enabled
- [ ] Monitoring active

### 8.2 Update Procedure

```bash
# SSH into server
ssh verifychain@yourdomain.com

# Navigate to app directory
cd /var/www/verifychain

# Pull latest changes
git pull origin main

# Backend update
cd backend
source ../venv/bin/activate
pip install -r requirements.txt --upgrade
deactivate
sudo systemctl restart verifychain-backend

# Frontend update
cd ../frontend
npm install
npm run build
# Files are automatically served by Nginx

# Verify services
sudo systemctl status verifychain-backend
sudo nginx -t && sudo systemctl reload nginx
```

### 8.3 Rollback Procedure

```bash
# Keep previous build
cd /var/www/verifychain/frontend
cp -r dist dist.backup.$(date +%s)

# Revert database if needed
sudo -u postgres pg_restore -d verifychain_db < /var/backups/verifychain/backup_file.sql.gz

# Git rollback
git revert HEAD~1
```

---

## 📝 Phase 9: Security Hardening

### 9.1 Application Security

Update `backend/app/main.py`:

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.middleware.gzip import GZIPMiddleware

app = FastAPI()

# Trust proxy headers
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["yourdomain.com", "www.yourdomain.com"])

# CORS - restrict origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://yourdomain.com", "https://www.yourdomain.com"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["*"],
)

# Gzip compression
app.add_middleware(GZIPMiddleware, minimum_size=1000)
```

### 9.2 Server Security

```bash
# Disable root SSH login
sudo sed -i 's/^#PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config

# Disable password auth (use keys only)
sudo sed -i 's/^#PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config

# Reload SSH
sudo systemctl reload sshd

# Install fail2ban
sudo apt install -y fail2ban
sudo systemctl enable fail2ban
sudo systemctl start fail2ban

# Create fail2ban config for nginx
sudo cp /etc/fail2ban/jail.conf /etc/fail2ban/jail.local
# Edit and set maxretry = 5
```

---

## 📞 Maintenance & Support

### Regular Tasks

- **Daily**: Review logs for errors
- **Weekly**: Backup verification, security updates
- **Monthly**: Database maintenance (VACUUM ANALYZE), performance review
- **Quarterly**: Security audit, SSL certificate status check

### Emergency Contacts & Documentation

Create `/var/www/verifychain/RUNBOOK.md` with:
- Emergency restart procedures
- Database recovery steps
- Troubleshooting common issues
- Contact information for team members

---

## 🎯 Cost Estimation

For a 2 core / 4GB RAM VPS:
- **VPS**: $5-20/month (DigitalOcean, Linode, Vultr)
- **Domain**: ~$10/year
- **SSL**: FREE (Let's Encrypt)
- **Total**: ~$60-250/year

---

## Deployment Completion Verification

```bash
# Test backend connectivity
curl https://yourdomain.com/health

# Test frontend
curl https://yourdomain.com

# Check service status
sudo systemctl status verifychain-backend nginx

# Verify database
sudo -u postgres psql -d verifychain_db -c "SELECT version();"
```

---

**Created**: March 16, 2026
**Status**: Ready for Deployment
**Version**: 1.0
