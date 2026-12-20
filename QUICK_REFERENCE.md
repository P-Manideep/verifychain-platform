# VerifyChain - Quick Deployment Reference

**Quick reference guide for manual deployment without auto-deploy services.**

---

## 🎯 5-Minute Overview

| Step | Time | What | Where |
|------|------|------|-------|
| **1** | 15min | Provision & setup server | VPS provider console |
| **2** | 20min | Install system packages | SSH terminal |
| **3** | 10min | Setup database (PostgreSQL) | Server PostgreSQL |
| **4** | 15min | Build & deploy backend | Server `/var/www/verifychain` |
| **5** | 10min | Build & deploy frontend | Server `/var/www/verifychain` |
| **6** | 5min | Setup SSL certificate | Certbot (auto or manual) |
| **7** | 10min | Configure Nginx | `/etc/nginx/sites-available` |
| **8** | 5min | Verify everything works | HTTP tests + browser |

**Total: ~90 minutes for first-time deployment**

---

## 📋 Complete Step-by-Step Guide

### **STEP 1: Provision Server** (15 min)

```bash
# Get a VPS with:
# - Ubuntu 20.04+ LTS
# - 2+ CPU cores
# - 4GB RAM
# - 20GB+ SSD storage
# - Static IP

# Expected cost: $5-20/month
# Recommended: DigitalOcean, Linode, Vultr, Hetzner
```

### **STEP 2: Initial Server Setup** (20 min)

```bash
# From your local machine
ssh root@YOUR_SERVER_IP

# On the server - run as root
apt update && apt upgrade -y

# Install all dependencies
apt install -y python3.11 python3.11-venv python3-pip \
  nodejs npm postgresql postgresql-contrib nginx git \
  certbot python3-certbot-nginx curl wget

# Create application user
useradd -m -s /bin/bash verifychain
usermod -aG sudo verifychain

# Create app directory
mkdir -p /var/www/verifychain
chown -R verifychain:verifychain /var/www/verifychain

# Setup firewall
ufw enable
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw status

# Verify software versions
python3.11 --version      # Should be 3.11+
node --version           # Should be v18+
npm --version            # Should be 8+
psql --version           # Should be 13+
nginx -v                 # Should be 1.18+
```

### **STEP 3: Setup PostgreSQL** (10 min)

```bash
# Switch to application user
sudo -u verifychain bash

# As verifychain user:
sudo -u postgres psql

# In psql console (run these commands):
CREATE DATABASE verifychain_db;
CREATE USER verifychain_user WITH PASSWORD 'strong_password_here';
ALTER ROLE verifychain_user SET client_encoding TO 'utf8';
ALTER ROLE verifychain_user SET default_transaction_isolation TO 'read committed';
ALTER ROLE verifychain_user SET default_transaction_deferrable TO on;
ALTER ROLE verifychain_user SET timezone TO 'UTC';
GRANT ALL PRIVILEGES ON DATABASE verifychain_db TO verifychain_user;

# Type \q to exit psql
\q

# Test connection
psql -U verifychain_user -d verifychain_db -h localhost -c "SELECT version();"
```

### **STEP 4: Deploy Backend** (15 min)

```bash
# As verifychain user
cd /var/www/verifychain
git clone https://github.com/yourusername/verifychain.git .

# Setup Python environment
python3.11 -m venv venv
source venv/bin/activate
pip install --upgrade pip
pip install -r backend/requirements.txt
deactivate

# Create .env file
cat > backend/.env << 'EOF'
DATABASE_URL=postgresql://verifychain_user:strong_password_here@localhost:5432/verifychain_db
APP_NAME=VerifyChain
APP_VERSION=1.0.0
DEBUG=False
SECRET_KEY=your_secret_key_here_at_least_32_chars_long_random_string
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com
ENVIRONMENT=production
EOF

# Create systemd service
sudo tee /etc/systemd/system/verifychain-backend.service > /dev/null << 'EOF'
[Unit]
Description=VerifyChain Backend
After=network.target postgresql.service

[Service]
Type=notify
User=verifychain
Group=verifychain
WorkingDirectory=/var/www/verifychain/backend
Environment="PATH=/var/www/verifychain/venv/bin"
Environment="PYTHONUNBUFFERED=1"
ExecStart=/var/www/verifychain/venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 4
Restart=always
RestartSec=10
StandardOutput=append:/var/www/verifychain/logs/backend.log
StandardError=append:/var/www/verifychain/logs/backend-error.log

[Install]
WantedBy=multi-user.target
EOF

# Enable and start service
mkdir -p /var/www/verifychain/logs
sudo systemctl daemon-reload
sudo systemctl enable verifychain-backend
sudo systemctl start verifychain-backend
sudo systemctl status verifychain-backend

# Check if running
curl http://127.0.0.1:8000/health
```

### **STEP 5: Deploy Frontend** (10 min)

```bash
cd /var/www/verifychain/frontend

# Install and build
npm install
npm run build

# Verify dist created
ls -la dist/
```

### **STEP 6: Setup SSL Certificate** (5 min)

```bash
# Create certbot webroot
sudo mkdir -p /var/www/certbot

# Get SSL certificate
sudo certbot certonly --webroot \
    -w /var/www/certbot \
    -d yourdomain.com \
    -d www.yourdomain.com \
    --email admin@yourdomain.com \
    --agree-tos \
    --non-interactive

# Verify certificate
sudo certbot certificates
sudo openssl x509 -in /etc/letsencrypt/live/yourdomain.com/fullchain.pem -noout -dates
```

### **STEP 7: Configure Nginx** (10 min)

```bash
# Create Nginx config
sudo tee /etc/nginx/sites-available/verifychain > /dev/null << 'NGINX_CONFIG'
# Redirect HTTP to HTTPS
server {
    listen 80;
    listen [::]:80;
    server_name yourdomain.com www.yourdomain.com;
    
    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }
    location / {
        return 301 https://$server_name$request_uri;
    }
}

# HTTPS Configuration
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name yourdomain.com www.yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;

    gzip on;
    gzip_types text/plain text/css application/json application/javascript;

    # Frontend
    location / {
        root /var/www/verifychain/frontend/dist;
        try_files $uri $uri/ /index.html;
    }

    # Assets caching
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Backend API
    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    access_log /var/log/nginx/verifychain_access.log combined;
    error_log /var/log/nginx/verifychain_error.log warn;
}
NGINX_CONFIG

# Enable site
sudo ln -s /etc/nginx/sites-available/verifychain /etc/nginx/sites-enabled/
sudo unlink /etc/nginx/sites-enabled/default

# Test and reload
sudo nginx -t
sudo systemctl reload nginx
```

### **STEP 8: Verify Everything** (5 min)

```bash
# Test in browser
https://yourdomain.com/          # Should load app
https://yourdomain.com/health    # Backend health check
https://yourdomain.com/docs      # Swagger UI

# Or test with curl
curl -I https://yourdomain.com
# Should show: HTTP/2 200

curl -I https://yourdomain.com/api/health
# Should show: HTTP/2 200

# Check services
sudo systemctl status verifychain-backend
sudo systemctl status nginx

# View logs if issues
sudo journalctl -u verifychain-backend -n 20
tail -f /var/log/nginx/verifychain_error.log
```

---

## 🔧 Configuration Values Template

Save this somewhere safe:

```
DOMAIN=yourdomain.com
SERVER_IP=1.2.3.4
SERVER_USER=verifychain
DB_NAME=verifychain_db
DB_USER=verifychain_user
DB_PASSWORD=GenerateStrongPassword123!@#

# Generate strong values:
# For SECRET_KEY: python -c "import secrets; print(secrets.token_urlsafe(32))"
# For DB_PASSWORD: python -c "import secrets; print(secrets.token_urlsafe(16))"

SECRET_KEY={GenerateAndPaste}
SSL_CERT=/etc/letsencrypt/live/yourdomain.com/fullchain.pem
SSL_KEY=/etc/letsencrypt/live/yourdomain.com/privkey.pem
```

---

## 🚨 Common Issues & Quick Fixes

| Issue | Symptom | Fix |
|-------|---------|-----|
| **Backend won't start** | `systemctl status` shows failed | Check logs: `journalctl -u verifychain-backend -n 50` |
| **Database connection failed** | Backend logs show `psycopg2` error | Verify .env DATABASE_URL, check PostgreSQL is running |
| **Frontend blank page** | Browser shows white screen | Check Nginx logs: `sudo tail -f /var/log/nginx/verifychain_error.log` |
| **SSL certificate error** | Browser shows security warning | Run `certbot renew`, check cert dates |
| **Port 8000 already in use** | Backend won't start on port 8000 | Kill process: `sudo lsof -i :8000` and `kill PID` |
| **Permission denied** | Can't write to /var/www | Check ownership: `sudo chown -R verifychain:verifychain /var/www/verifychain` |
| **High memory usage** | Server becomes slow | Restart backend: `sudo systemctl restart verifychain-backend` |

---

## 📊 Monitoring Commands (Daily)

```bash
# Check if services running
sudo systemctl status verifychain-backend nginx postgresql

# Check logs for errors
sudo journalctl -u verifychain-backend -n 20 | grep -i error
tail -f /var/log/nginx/verifychain_error.log

# Check disk space
df -h /var/www /var/lib/postgresql

# Check resource usage
free -h
top -bn1 | head -15

# Test API
curl https://yourdomain.com/health

# Check SSL cert expiration
sudo certbot certificates
```

---

## 🔄 Update & Maintenance

### Regular Updates (Weekly)

```bash
cd /var/www/verifychain

# Pull latest code
git pull origin main

# Update backend
cd backend
source ../venv/bin/activate
pip install -r requirements.txt --upgrade
deactivate
sudo systemctl restart verifychain-backend

# Update frontend
cd ../frontend
npm install
npm run build
# (Nginx serves updated files automatically)

# Verify
curl https://yourdomain.com/health
```

### Database Backup (Daily)

```bash
sudo -u postgres pg_dump verifychain_db | gzip > backup_$(date +%Y%m%d).sql.gz
# Save to /var/backups/verifychain/
```

### SSL Certificate Renewal (Monthly)

```bash
# Automatic renewal (should already be configured)
sudo certbot renew --dry-run  # Test

# Manual if needed
sudo certbot renew --force-renewal
```

---

## 📈 Performance Optimization

### Database Indexes (Run Once After Deployment)

```bash
psql -U verifychain_user -d verifychain_db -h localhost << EOF
CREATE INDEX idx_documents_user_id ON documents(user_id);
CREATE INDEX idx_documents_hash ON documents(file_hash);
CREATE INDEX idx_users_email ON users(email);
ANALYZE;
EOF
```

### Ngixn Caching & Compression

Already configured in Nginx template above.

### Backend Workers

Adjust in systemd service:
```bash
# Change --workers 4 to match your CPU cores
# 4 = 4 cores, 8 = 8 cores, etc.
```

---

## 🆘 Emergency Procedures

### Service Down → Restart

```bash
sudo systemctl restart verifychain-backend
sudo systemctl restart nginx
sudo systemctl restart postgresql
```

### Database Restoration

```bash
sudo systemctl stop verifychain-backend
gunzip -c backup_file.sql.gz | sudo -u postgres psql verifychain_db
sudo systemctl start verifychain-backend
```

### Rollback Deployment

```bash
cd /var/www/verifychain
git revert HEAD~1
git push origin main
sudo systemctl restart verifychain-backend
npm run build && sudo systemctl reload nginx
```

---

## 📞 Support Resources

| Resource | Location | Purpose |
|----------|----------|---------|
| Main Guide | `DEPLOYMENT_PLAN.md` | Complete deployment steps |
| Quick Help | `MANUAL_DEPLOYMENT.md` | Quick reference |
| Emergency | `RUNBOOK.md` | Troubleshooting guide |
| Checklist | `PRE_DEPLOYMENT_CHECKLIST.md` | Pre-deploy verification |
| This Guide | `QUICK_REFERENCE.md` | What you're reading now |

---

## ✅ Success Indicators

After deployment, you should see:

1. ✅ Frontend loads at `https://yourdomain.com`
2. ✅ Login page styled correctly (dark theme)
3. ✅ Backend API responds at `https://yourdomain.com/api/health`
4. ✅ SSL certificate shows green in browser
5. ✅ Can register and login users
6. ✅ Can upload and verify documents
7. ✅ Logs show no critical errors
8. ✅ Services auto-restart on failure
9. ✅ Database contains blockchain genesis block

---

**Status**: Ready for Production Deployment
**Last Update**: March 16, 2026
**Tested**: Ubuntu 20.04 LTS
**Estimated Time**: 60-90 minutes
