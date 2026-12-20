# VerifyChain - Emergency Runbook

**Last Updated**: March 16, 2026
**Version**: 1.0
**Environment**: Production

This document contains emergency procedures and troubleshooting steps for the VerifyChain platform deployment.

---

## 🚨 Emergency Contacts

- **Primary Admin**: [Your Name] - [Email] - [Phone]
- **Database Admin**: [Name] - [Email]
- **DevOps Lead**: [Name] - [Email]
- **On-Call Support**: Check Slack #oncall channel

---

## ⚠️ Critical Alerts & Responses

### Server Down / Unreachable

**Symptoms**: Cannot SSH into server, no response to HTTP requests

**Steps**:
1. Check server status in hosting provider console
2. Verify network/firewall settings
3. Check for ddos/traffic issues
4. Reboot server if necessary (last resort)

```bash
# Try SSH with verbose output
ssh -vvv user@yourdomain.com

# Check ping
ping yourdomain.com

# Check DNS
nslookup yourdomain.com
```

**Prevention**:
- Set up server status monitoring
- Configure automatic alerts
- Maintain backup power/redundancy

---

### Database Connection Failed

**Symptoms**: 
- Backend returns "database connection error"
- 502 Bad Gateway errors
- Backend logs show PostgreSQL connection errors

**Quick Fix**:
```bash
# SSH into server
ssh user@yourdomain.com

# Check PostgreSQL status
sudo systemctl status postgresql

# Restart PostgreSQL
sudo systemctl restart postgresql

# Restart backend
sudo systemctl restart verifychain-backend

# Verify connection
psql -U verifychain_user -d verifychain_db -h localhost -c "SELECT version();"
```

**If still failing**:
```bash
# Check PostgreSQL logs
sudo tail -f /var/log/postgresql/postgresql-*.log

# Check disk space
df -h

# Check memory
free -h

# Check connections
psql -U verifychain_user -d verifychain_db -c "SELECT datname, count(*) FROM pg_stat_activity GROUP BY datname;"
```

**Recovery**:
1. Restore from backup if database corrupted
2. Scale resources if out of memory/disk
3. Terminate idle connections if too many

---

### Backend Service Not Running

**Symptoms**:
- API returns connection refused
- `curl https://yourdomain.com/api/health` fails
- 502 Bad Gateway from Nginx

**Quick Fix**:
```bash
# Check service status
sudo systemctl status verifychain-backend

# View recent logs
sudo journalctl -u verifychain-backend -n 50

# Restart service
sudo systemctl restart verifychain-backend

# Check if port 8000 is listening
sudo ss -tlnp | grep 8000

# Check error logs
tail -f /var/www/verifychain/logs/backend-error.log
```

**If still failing**:
```bash
# Manually start backend to see errors
cd /var/www/verifychain
source venv/bin/activate
cd backend
uvicorn app.main:app --host 127.0.0.1 --port 8000

# Check Python version
python --version

# Check dependencies
pip list | grep -i fastapi
```

**Root Causes**:
- Out of disk space → Clean up logs: `sudo journalctl --vacuum=100M`
- Out of memory → Check resource usage: `top`
- Missing dependencies → Reinstall: `pip install -r requirements.txt`
- Bad .env file → Validate database URL
- Port conflict → Change port in systemd service

---

### Frontend Not Loading / Blank Page

**Symptoms**:
- Website shows blank page
- 404 errors in browser console
- CSS/JS files not loading

**Quick Fix**:
```bash
# Check Nginx status
sudo systemctl status nginx

# Restart Nginx
sudo systemctl restart nginx

# Check Nginx config syntax
sudo nginx -t

# View error log
sudo tail -f /var/log/nginx/verifychain_error.log

# Check if dist exists
ls -la /var/www/verifychain/frontend/dist/

# Check index.html
cat /var/www/verifychain/frontend/dist/index.html | head -20
```

**If assets missing**:
```bash
# Rebuild frontend
cd /var/www/verifychain/frontend
npm install
npm run build

# Clear browser cache (advise users)
# Or serve with cache-busting headers
```

**If API URL wrong**:
```bash
# Check .env.production
cat /var/www/verifychain/frontend/.env.production

# Rebuild with correct URL
VITE_API_BASE_URL=https://yourdomain.com/api npm run build
```

---

### SSL Certificate Expired / Invalid

**Symptoms**:
- Browser shows security warning
- HTTPS connection refused
- Certificate validation errors

**Quick Fix**:
```bash
# Check certificate status
sudo certbot certificates

# Check expiration date
sudo openssl x509 -in /etc/letsencrypt/live/yourdomain.com/fullchain.pem -noout -dates

# Renew certificate immediately
sudo certbot renew --force-renewal

# Reload Nginx
sudo systemctl reload nginx

# Verify certificate
curl -I https://yourdomain.com
```

**If renewal fails**:
```bash
# Try manual renewal
sudo certbot certonly --webroot \
    -w /var/www/certbot \
    -d yourdomain.com \
    -d www.yourdomain.com \
    --force-renewal

# Or use standalone mode (stop Nginx first)
sudo systemctl stop nginx
sudo certbot certonly --standalone -d yourdomain.com
sudo systemctl start nginx
```

**Prevention**:
- Set automatic renewal in cron
- Monitor renewal logs
- Test renewal: `sudo certbot renew --dry-run`

---

### High Database Usage / Performance Issues

**Symptoms**:
- Slow API responses
- Database queries timing out
- Backend logs show "query timeout"

**Diagnosis**:
```bash
# Check database size
sudo -u postgres psql -d verifychain_db << EOF
SELECT pg_size_pretty(pg_database_size('verifychain_db')) AS size;
EOF

# Check table sizes
sudo -u postgres psql -d verifychain_db << EOF
SELECT
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) As size
FROM pg_tables
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
EOF

# Check active connections
psql -U verifychain_user -d verifychain_db << EOF
SELECT datname, count(*) FROM pg_stat_activity GROUP BY datname;
EOF

# Check slow queries (log_min_duration_statement must be set)
sudo -u postgres psql -d verifychain_db -f /var/log/postgresql/slow_queries.log
```

**Optimization**:
```bash
# Create missing indexes
psql -U verifychain_user -d verifychain_db << EOF
CREATE INDEX idx_documents_user_id ON documents(user_id);
CREATE INDEX idx_documents_hash ON documents(file_hash);
CREATE INDEX idx_documents_block_hash ON documents(block_hash);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);
EOF

# Vacuum and analyze
sudo -u postgres psql -d verifychain_db << EOF
VACUUM ANALYZE;
EOF

# Kill slow queries (be careful)
sudo -u postgres psql -d verifychain_db << EOF
SELECT pg_terminate_backend(pid) 
FROM pg_stat_activity 
WHERE datname='verifychain_db' AND query_start < now() - INTERVAL '5 minutes';
EOF
```

**Long-term**:
- Archive old data
- Add read replicas
- Implement caching (Redis)
- Increase database resources

---

### High Disk Usage

**Symptoms**:
- Disk space nearly full
- Backend or database failures
- Cannot write logs or data

**Quick Check**:
```bash
df -h
du -sh /var/www/verifychain/*
du -sh /var/log/*
du -sh /var/backups/*
```

**Emergency Cleanup**:
```bash
# Clean old logs (keep 7 days)
sudo journalctl --vacuum=time:7d

# Clean package manager cache
sudo apt clean

# Remove old backups (keep last 10)
cd /var/backups/verifychain
ls -lt *.sql.gz | tail -n +11 | awk '{print $NF}' | xargs rm -f

# Clear temporary files
sudo rm -rf /tmp/*
```

**Long-term**:
- Implement log rotation
- Archive old backups to cloud
- Monitor disk usage
- Plan capacity upgrades

---

### Memory/CPU Exhaustion

**Symptoms**:
- Slow response times
- Services unresponsive
- OOM killer messages in logs

**Check Usage**:
```bash
top
htop
free -h
ps aux | sort -k3 -nr | head -10  # Top CPU processes
ps aux | sort -k4 -nr | head -10  # Top Memory processes
```

**Immediate Actions**:
```bash
# Restart heavy services
sudo systemctl restart verifychain-backend
sudo systemctl restart nginx

# Kill unnecessary processes
kill PID_HERE  # Be careful!

# Increase swap (temporary)
sudo fallocate -l 1G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

**Prevention**:
- Set resource limits in systemd
- Monitor with Prometheus/Grafana
- Scale vertically or horizontally
- Optimize application code

---

## 🔄 Backup & Recovery

### Manual Database Backup

```bash
# Create backup
sudo -u postgres pg_dump verifychain_db > backup_$(date +%Y%m%d_%H%M%S).sql

# Compress backup
gzip backup_*.sql

# Verify backup
gunzip -c backup_*.sql.gz | head -20
```

### Restore Database from Backup

**⚠️ WARNING: This will overwrite current database**

```bash
# Stop application
sudo systemctl stop verifychain-backend

# Create current backup first
sudo -u postgres pg_dump verifychain_db > safeguard_$(date +%Y%m%d_%H%M%S).sql

# Restore from backup
gunzip -c backup_file.sql.gz | sudo -u postgres psql -d verifychain_db

# Verify
sudo -u postgres psql -d verifychain_db -c "SELECT COUNT(*) FROM documents;"

# Restart application
sudo systemctl start verifychain-backend
```

### Point-in-Time Recovery (PITR)

**Note**: Requires WAL archiving configured

```bash
# List available backups
ls -lh /var/backups/postgresql/

# Perform PITR
sudo -u postgres pg_basebackup -D /var/lib/postgresql/recovery -Pv
```

---

## 📋 Deployment Rollback

### Rollback Last Deployment

```bash
cd /var/www/verifychain

# Stop services
sudo systemctl stop verifychain-backend

# Restore from backup
if [ -d "backend_backup" ]; then
    rm -rf backend
    mv backend_backup backend
    source venv/bin/activate
    pip install -r backend/requirements.txt
    deactivate
fi

if [ -d "frontend/dist_backup" ]; then
    rm -rf frontend/dist
    mv frontend/dist_backup frontend/dist
fi

# Restart services
sudo systemctl start verifychain-backend
sudo systemctl reload nginx

# Verify
curl https://yourdomain.com/health
```

### Git Rollback

```bash
cd /var/www/verifychain

# View history
git log --oneline -10

# Revert to previous commit
git revert HEAD~1
# or hard reset (dangerous)
git reset --hard HEAD~1

# Rebuild
bash deploy.sh all
```

---

## 🔐 Security Incidents

### Suspected Breach

1. **Immediate Actions**:
   ```bash
   # Check recent logins
   sudo journalctl SYSLOG_IDENTIFIER=sshd -n 100
   
   # Check for suspicious processes
   ps aux | grep -v grep | grep -E "(perl|python|nc|ncat)"
   
   # Check open connections
   sudo ss -tunap | grep ESTABLISHED
   ```

2. **Notify**: Alert team immediately

3. **Isolate**: Consider taking server offline

4. **Investigate**:
   ```bash
   # Check system logs
   sudo journalctl -n 1000 > /tmp/logs.txt
   
   # Check file integrity
   aide --check
   
   # Check installed packages
   apt list --installed
   ```

5. **Recover**: Restore from clean backup

### Exposed Credentials

1. **Rotate credentials immediately**:
   ```bash
   # Generate new SECRET_KEY
   python -c "import secrets; print(secrets.token_urlsafe(32))"
   
   # Update .env
   nano backend/.env
   
   # Restart backend
   sudo systemctl restart verifychain-backend
   ```

2. **Rotate database password**:
   ```bash
   psql -U postgres -c "ALTER USER verifychain_user WITH PASSWORD 'new_strong_password';"
   ```

3. **Force SSL certificate renewal**
4. **Review access logs** for unauthorized activity
5. **Monitor** for suspicious behavior

---

## 📞 Escalation Path

**Level 1 - Self Service** (solve within 15 min)
- Check service status
- Review recent logs
- Restart services
- Clear cache

**Level 2 - Team Support** (assign to SRE)
- Database issues
- Performance degradation
- SSL/Nginx config changes
- Backup restoration

**Level 3 - Critical Incident**
- Data loss
- Security breach
- Extended outage (>1 hour)
- Customer-facing impact

---

## Maintenance Windows

**Scheduled Maintenance**: Every Sunday 2-3 AM UTC

**Activities**:
- Database VACUUM ANALYZE
- Log rotation
- Security patching
- Dependency updates

**Communication**:
- Notify users 48 hours in advance
- Post status page update
- Keep maintenance window brief

---

## Post-Incident Review

After any major incident, complete:

1. **Incident Report**
   - What happened
   - Timeline
   - Impact
   - Root cause

2. **Action Items**
   - What to fix
   - Owner
   - Deadline

3. **Prevention**
   - What monitoring to add
   - What documentation to update
   - What runbooks to improve

---

## Useful Commands Reference

```bash
# Service Management
sudo systemctl status verifychain-backend
sudo systemctl restart verifychain-backend
sudo systemctl stop verifychain-backend
sudo systemctl start verifychain-backend

# Log Viewing
sudo journalctl -u verifychain-backend -f
sudo tail -f /var/www/verifychain/logs/backend.log
sudo tail -f /var/log/nginx/verifychain_error.log

# Database
psql -U verifychain_user -d verifychain_db -h localhost
sudo -u postgres psql -c "\dt" verifychain_db
sudo -u postgres pg_dump verifychain_db > backup.sql

# Disk & Resources
df -h
du -sh /var/www/verifychain
free -h
top

# Network
sudo ss -tlnp
sudo ss -tunap | grep ESTABLISHED
netstat -an | grep LISTEN

# SSL
sudo certbot certificates
sudo openssl x509 -in /etc/letsencrypt/live/yourdomain.com/fullchain.pem -noout -dates

# Nginx
sudo nginx -t
sudo systemctl reload nginx
sudo tail -f /var/log/nginx/access.log

# Firewall
sudo ufw status
sudo ufw allow 80/tcp
sudo ufw deny 22/tcp
```

---

**Remember**: When in doubt, contact your team lead or escalate to management.

**Last Tested**: [Date]
**Next Review**: [Date]
