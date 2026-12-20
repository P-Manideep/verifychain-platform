# VerifyChain - Manual Deployment Setup Script

This directory contains scripts and documentation for manual deployment of VerifyChain to a VPS/dedicated server without using auto-deploy services.

## Quick Start

### 1. Read the Deployment Plan
Start with `DEPLOYMENT_PLAN.md` for the complete strategy.

### 2. Server Setup
```bash
# Execute on your VPS/server (Ubuntu 20.04+)
bash <(curl -s https://yourdomain.com/setup.sh)
```

### 3. Local Build
```bash
# On your development machine
cd backend
bash build.sh

cd ../frontend
bash build.sh
```

### 4. Deploy
```bash
# Configure deploy.sh first
nano deploy.sh  # Edit SERVER_HOST, SERVER_USER, etc.

# Then run
bash deploy.sh all
```

## Available Scripts

### Backend Build (`backend/build.sh`)
- Sets up Python virtual environment
- Installs dependencies
- Creates .env template
- Validates Python 3.11+

**Usage**: `cd backend && bash build.sh`

### Frontend Build (`frontend/build.sh`)
- Installs Node dependencies
- Builds production bundle
- Creates .env.production template
- Validates Node.js version

**Usage**: `cd frontend && bash build.sh`

### Complete Deployment (`deploy.sh`)
- Backs up database
- Deploys backend
- Deploys frontend
- Runs migrations
- Verifies deployment
- Can rollback if needed

**Stages**:
- `all` - Full deployment
- `backend` - Backend only
- `frontend` - Frontend only
- `backup` - Backup only
- `verify` - Verify only
- `rollback` - Rollback to previous

**Usage**: 
```bash
# Edit configuration first
nano deploy.sh

# Deploy everything
bash deploy.sh all

# Or deploy specific components
bash deploy.sh backend
bash deploy.sh frontend
```

## File Structure

```
verifychain-platform/
├── DEPLOYMENT_PLAN.md           # Main deployment strategy
├── deploy.sh                    # Automated deployment script
├── backend/
│   ├── build.sh                 # Backend build script
│   ├── Procfile                 # Process file (optional)
│   └── ...
├── frontend/
│   ├── build.sh                 # Frontend build script
│   └── ...
└── RUNBOOK.md                   # Emergency procedures
```

## Manual Deployment Steps

If you prefer to deploy manually without scripts:

### Backend

```bash
# 1. SSH into server
ssh user@yourdomain.com

# 2. Clone repository
cd /var/www/verifychain
git clone <repo-url> .

# 3. Setup Python environment
python3.11 -m venv venv
source venv/bin/activate
pip install -r backend/requirements.txt
deactivate

# 4. Create .env file
cp backend/.env.example backend/.env
nano backend/.env  # Edit with your values

# 5. Create systemd service
sudo nano /etc/systemd/system/verifychain-backend.service
# Paste content from DEPLOYMENT_PLAN.md

# 6. Enable and start
sudo systemctl daemon-reload
sudo systemctl enable verifychain-backend
sudo systemctl start verifychain-backend
```

### Frontend

```bash
# 1. Build locally
cd frontend
npm install
npm run build

# 2. Upload to server
scp -r dist user@yourdomain.com:/var/www/verifychain/frontend/

# 3. Configure Nginx
sudo nano /etc/nginx/sites-available/verifychain
# Paste content from DEPLOYMENT_PLAN.md

# 4. Enable and start Nginx
sudo ln -s /etc/nginx/sites-available/verifychain /etc/nginx/sites-enabled/
sudo systemctl reload nginx
```

## Monitoring Deployment

### Check Backend Status
```bash
sudo systemctl status verifychain-backend
sudo journalctl -u verifychain-backend -f
tail -f /var/www/verifychain/logs/backend.log
```

### Check Frontend
```bash
curl https://yourdomain.com
tail -f /var/log/nginx/verifychain_access.log
```

### Health Check
```bash
curl https://yourdomain.com/health
curl https://yourdomain.com/api/health
```

## Updates & Maintenance

### Regular Updates
```bash
# Pull latest code
cd /var/www/verifychain
git pull origin main

# Rebuild backend
cd backend && bash build.sh
sudo systemctl restart verifychain-backend

# Rebuild frontend
cd ../frontend && bash build.sh
sudo systemctl reload nginx
```

### Database Backup
```bash
/home/verifychain/backup_db.sh
ls -lh /var/backups/verifychain/
```

### Emergency Rollback
```bash
# Rollback deployment
bash deploy.sh rollback

# Or manual rollback
cd /var/www/verifychain
rm -rf backend && mv backend_backup backend
rm -rf frontend/dist && mv frontend/dist_backup frontend/dist
sudo systemctl restart verifychain-backend
sudo systemctl reload nginx
```

## Troubleshooting

### Backend not starting?
```bash
sudo journalctl -u verifychain-backend -n 50
sudo systemctl restart verifychain-backend
```

### Database connection failed?
```bash
# Check PostgreSQL status
sudo systemctl status postgresql

# Test connection
psql -U verifychain_user -d verifychain_db -h localhost

# Check .env DATABASE_URL
cat backend/.env | grep DATABASE_URL
```

### Frontend shows blank page?
```bash
# Check Nginx logs
sudo tail -f /var/log/nginx/verifychain_error.log

# Verify dist folder
ls -la /var/www/verifychain/frontend/dist/

# Check Nginx config
sudo nginx -t
```

### SSL certificate issues?
```bash
# Renew certificate
sudo certbot renew

# Check certificate status
sudo certbot certificates

# Manual renewal if needed
sudo certbot certonly --webroot -w /var/www/certbot -d yourdomain.com
```

## Environment Variables

### Backend (.env)
```env
DATABASE_URL=postgresql://user:pass@host:5432/db
APP_NAME=VerifyChain
APP_VERSION=1.0.0
DEBUG=False
SECRET_KEY=minimum_32_characters_long_key
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
ALLOWED_ORIGINS=https://yourdomain.com
ENVIRONMENT=production
```

### Frontend (.env.production)
```env
VITE_API_BASE_URL=https://yourdomain.com/api
VITE_APP_NAME=VerifyChain
VITE_APP_VERSION=1.0.0
```

## Security Checklist

- [ ] Changed default PostgreSQL password
- [ ] Set strong SECRET_KEY in backend .env
- [ ] Configured CORS to allowed origins only
- [ ] Enabled SSL certificate (Let's Encrypt)
- [ ] Disabled SSH password auth (keys only)
- [ ] Configured firewall (UFW)
- [ ] Set up fail2ban
- [ ] Enabled automatic backups
- [ ] Configured health checks
- [ ] Set up log rotation
- [ ] Hardened Nginx configuration
- [ ] Added security headers

## Support & Documentation

- **Main Guide**: See `DEPLOYMENT_PLAN.md` for detailed instructions
- **Troubleshooting**: See `RUNBOOK.md` for common issues
- **API Docs**: Available at `https://yourdomain.com/docs` (Swagger UI)
- **Health Check**: `https://yourdomain.com/health`

## Estimated Timeline

- Server setup: 15-30 minutes
- Database configuration: 5-10 minutes
- Backend deployment: 10-15 minutes
- Frontend deployment: 5-10 minutes
- SSL setup: 5-10 minutes
- Testing & verification: 10-15 minutes

**Total: ~60-90 minutes for full manual deployment**

## Notes

- Always backup database before deployment
- Test on staging server first if possible
- Keep multiple backup copies
- Monitor logs after deployment
- Document any custom changes
- Keep deployment documentation updated
- Review security settings regularly
- Test disaster recovery procedures

---

**Version**: 1.0
**Last Updated**: March 16, 2026
**Status**: Production Ready
