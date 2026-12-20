# VerifyChain Platform - Server Pre-Flight Checklist

Complete this checklist before starting deployment. Save time and prevent issues!

---

## ☑️ Pre-Deployment Checklist

### Local Development Environment

- [ ] Repository cloned locally
- [ ] Backend dependencies installed
- [ ] Frontend dependencies installed
- [ ] `.env.example` files created
- [ ] Application runs locally (`npm run dev` + backend)
- [ ] All tests passing
- [ ] Code committed and pushed to repository

### Domain & DNS

- [ ] Domain registered and accessible
- [ ] DNS records pointing to server IP
- [ ] DNS propagation verified: `nslookup yourdomain.com`
- [ ] Domain aliases configured (www.yourdomain.com)
- [ ] WHOIS privacy enabled (optional)

### Server Preparation

- [ ] VPS/Server provisioned (2+ cores, 4GB RAM, 20GB SSD)
- [ ] Server OS is Ubuntu 20.04+ LTS
- [ ] SSH key pair generated locally
- [ ] Public key added to server (in `~/.ssh/authorized_keys`)
- [ ] SSH access tested: `ssh user@yourdomain.com`
- [ ] Server timezone set to UTC: `timedatectl set-timezone UTC`
- [ ] Server clock synchronized: `timedatectl status`

### Firewall & Security

- [ ] UFW firewall enabled
- [ ] SSH port (22) allowed: `sudo ufw allow 22/tcp`
- [ ] HTTP port (80) allowed: `sudo ufw allow 80/tcp`
- [ ] HTTPS port (443) allowed: `sudo ufw allow 443/tcp`
- [ ] Other ports blocked/restricted
- [ ] UFW status confirmed: `sudo ufw status`

### System Setup

- [ ] System packages updated: `sudo apt update && sudo apt upgrade -y`
- [ ] Python 3.11+ installed: `python3.11 --version`
- [ ] Node.js 18+ installed: `node --version && npm --version`
- [ ] PostgreSQL 13+ installed: `psql --version`
- [ ] Nginx installed: `nginx -v`
- [ ] Git installed: `git --version`

### Application User

- [ ] Application user created: `verifychain`
- [ ] User home directory: `/home/verifychain`
- [ ] Application directory created: `/var/www/verifychain`
- [ ] Proper permissions set: `sudo chown -R verifychain:verifychain /var/www/verifychain`
- [ ] User can sudo without password for systemctl (optional for convenience)

### Database Setup

- [ ] PostgreSQL service running
- [ ] PostgreSQL listening on localhost: `sudo ss -tlnp | grep postgres`
- [ ] Database `verifychain_db` created
- [ ] Database user `verifychain_user` created
- [ ] User permissions granted: `GRANT ALL PRIVILEGES ON DATABASE verifychain_db TO verifychain_user;`
- [ ] Database connection tested: `psql -U verifychain_user -d verifychain_db -h localhost`

### Backup Infrastructure

- [ ] Backup directory created: `/var/backups/verifychain`
- [ ] Backup script created and tested
- [ ] Cron schedule configured: `0 2 * * * /home/verifychain/backup_db.sh`
- [ ] Initial backup created and verified
- [ ] Old backups cleanup configured

### SSL/TLS Setup

- [ ] Let's Encrypt Certbot installed
- [ ] Webroot directory created: `/var/www/certbot`
- [ ] Initial certificate obtained (one of):
  - [ ] Manual certbot run completed
  - [ ] Or ready to obtain during deployment
- [ ] Auto-renewal configured
- [ ] Renewal dry-run passed: `sudo certbot renew --dry-run`

### Nginx Configuration

- [ ] Nginx installed and running
- [ ] Default site disabled: `sudo unlink /etc/nginx/sites-enabled/default`
- [ ] New site config created: `/etc/nginx/sites-available/verifychain`
- [ ] Symbolic link created: `sudo ln -s /etc/nginx/sites-available/verifychain /etc/nginx/sites-enabled/`
- [ ] Nginx configuration valid: `sudo nginx -t`
- [ ] Log directories exist and writable

### Monitoring & Logging

- [ ] Log directory created: `/var/www/verifychain/logs`
- [ ] Log rotation script configured: `/etc/logrotate.d/verifychain`
- [ ] Health check script created: `/home/verifychain/health_check.sh`
- [ ] Health check cron configured: `*/5 * * * *`
- [ ] Systemd journal persistent: `/var/log/journal` exists
- [ ] Basic monitoring tools installed (htop, iotop, nethogs)

---

## 📦 Configuration Files Ready

### Backend Config

```bash
backend/.env
```

Required variables:
```env
DATABASE_URL=postgresql://verifychain_user:PASSWORD@localhost:5432/verifychain_db
SECRET_KEY=min_32_character_long_secret_key
ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com
ENVIRONMENT=production
DEBUG=False
```

- [ ] File created
- [ ] All required variables set
- [ ] No hardcoded passwords in code
- [ ] Secret key is strong (32+ chars)
- [ ] Database URL correct
- [ ] Domain origins match

### Frontend Config

```bash
frontend/.env.production
```

Required variables:
```env
VITE_API_BASE_URL=https://yourdomain.com/api
```

- [ ] File created
- [ ] API URL correct
- [ ] APP_NAME and VERSION set

### Nginx Config

```bash
/etc/nginx/sites-available/verifychain
```

- [ ] SSL certificate paths correct
- [ ] Backend upstream address correct (127.0.0.1:8000)
- [ ] Security headers configured
- [ ] CORS headers if needed
- [ ] Gzip compression enabled
- [ ] Cache rules configured
- [ ] Server name matches domain

### Systemd Service

```bash
/etc/systemd/system/verifychain-backend.service
```

- [ ] File created
- [ ] User is `verifychain`
- [ ] Working directory correct
- [ ] Environment variables set
- [ ] Restart policy configured
- [ ] Logging paths writable
- [ ] Dependencies (postgresql) configured

---

## 🔐 Security Hardening

- [ ] SSH key-only authentication enabled (no password auth)
- [ ] Root SSH login disabled
- [ ] UFW firewall enabled with proper rules
- [ ] Fail2ban installed and configured
- [ ] HTTPS enforced (HTTP -> HTTPS redirect)
- [ ] Security headers added (HSTS, X-Frame-Options, etc.)
- [ ] CORS restricted to specific origins
- [ ] Database user uses strong password
- [ ] Application SECRET_KEY is strong and secret
- [ ] No secrets in Git repository
- [ ] .env files added to .gitignore
- [ ] Log files don't contain sensitive data

---

## 📊 Build Verification

### Backend Build

```bash
cd backend
bash build.sh
```

Verify:
- [ ] No Python errors
- [ ] Virtual environment created
- [ ] All dependencies installed
- [ ] .env.example generated

### Frontend Build

```bash
cd frontend
bash build.sh
```

Verify:
- [ ] No Node errors
- [ ] `dist/` directory created
- [ ] `index.html` exists in dist/
- [ ] Asset files present (js, css)
- [ ] No compile warnings (warnings are OK, errors are not)

---

## 🚀 Ready to Deploy

Once all items are checked:

1. **Take fresh backups** of any existing data
2. **Review deployment plan** one more time: `DEPLOYMENT_PLAN.md`
3. **Prepare rollback strategy** - know how to revert if needed
4. **Start deployment** with: `bash deploy.sh all`
5. **Monitor logs** after deployment
6. **Test all endpoints** after deployment
7. **Verify SSL certificate** is valid
8. **Announce** to team/users (if applicable)

---

## 📞 During Deployment Support

Keep these resources open:
- [ ] Terminal with SSH connection
- [ ] System logs: `sudo journalctl -f`
- [ ] Backend logs: `tail -f /var/www/verifychain/logs/backend.log`
- [ ] Nginx logs: `tail -f /var/log/nginx/verifychain_error.log`
- [ ] Database logs: `sudo tail -f /var/log/postgresql/postgresql.log`
- [ ] Health check: `curl https://yourdomain.com/health`

---

## ✅ Post-Deployment Verification

After successful deployment, verify:

### Website Accessibility

```bash
# Frontend loads
curl -I https://yourdomain.com
# Expected: HTTP/2 200

# API accessible
curl -I https://yourdomain.com/api/health
# Expected: HTTP/2 200

# Swagger UI works
curl -I https://yourdomain.com/docs
# Expected: HTTP/2 307 (redirect to /docs/)
```

### Functionality Testing

- [ ] Login page loads and is styled correctly
- [ ] Can register new user
- [ ] Can login with credentials
- [ ] Can upload a document
- [ ] Document appears in blockchain
- [ ] Can verify document
- [ ] Dashboard loads and shows data
- [ ] Dark theme is applied

### Security Testing

```bash
# Check SSL/TLS
openssl s_client -connect yourdomain.com:443 -tls1_2

# Check security headers
curl -I https://yourdomain.com | grep -i "strict-transport-security"

# Check HTTPS redirect
curl -I http://yourdomain.com
# Expected: HTTP/1.1 301 (redirect to https)
```

### Service Health

```bash
# Backend service status
sudo systemctl status verifychain-backend

# Database connectivity
psql -U verifychain_user -d verifychain_db -h localhost -c "SELECT version();"

# Nginx status
sudo systemctl status nginx
sudo nginx -t

# Blockchain initialization
curl https://yourdomain.com/api/blockchain/info  # May need auth token
```

### Performance Baseline

```bash
# Response time
time curl https://yourdomain.com

# Database query time
psql -U verifychain_user -d verifychain_db -h localhost -c "SELECT COUNT(*) FROM documents;"

# Disk usage
df -h /var/www/verifychain
df -h /var/lib/postgresql
```

---

## 🎯 First Month Monitoring Tasks

- [ ] Daily: Review error logs
- [ ] Daily: Check health endpoints
- [ ] Weekly: Database backup verification
- [ ] Weekly: Security update check
- [ ] Bi-weekly: Performance metrics review
- [ ] Monthly: Full system audit
- [ ] Monthly: Disaster recovery drill

---

## 📝 Documentation to Update

Before considering deployment complete:

- [ ] Update README.md with deployment instructions
- [ ] Update RUNBOOK.md with any customizations
- [ ] Create team wiki/documentation
- [ ] Document any DNS changes
- [ ] Document SSL certificate renewal process
- [ ] Create on-call rotation schedule
- [ ] Create escalation procedures
- [ ] Create backup restoration procedures

---

## 🆘 Emergency Contacts Updated

Update these with actual team information:

| Role | Name | Email | Phone | Slack |
|------|------|-------|-------|-------|
| Backend Lead | | | | |
| DevOps | | | | |
| Database Admin | | | | |
| Frontend Lead | | | | |
| On-Call | | | | |

---

**Deployment Checklist Status**: Not Started / In Progress / Complete

**Last Updated**: March 16, 2026
**Checked By**: ________________
**Date Checked**: ________________
**Approved For Production**: Yes / No
