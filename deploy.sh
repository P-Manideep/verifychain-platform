#!/bin/bash

# VerifyChain Complete Deployment Script
# Purpose: Automated manual deployment to server

set -e

echo "🚀 VerifyChain Complete Deployment Script"
echo "=================================================="

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration - EDIT THESE
SERVER_USER="verifychain"
SERVER_HOST="${SERVER_HOST:-yourdomain.com}"
SERVER_IP="${SERVER_IP:-}"
APP_DIR="/var/www/verifychain"
REPO_URL="${REPO_URL:-.}"

# Deployment stages
STAGE="${1:-all}"

# Functions
log_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

log_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

log_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

log_error() {
    echo -e "${RED}❌ $1${NC}"
}

check_requirements() {
    log_info "Checking deployment requirements..."
    
    if ! command -v ssh &> /dev/null; then
        log_error "SSH not found"
        exit 1
    fi
    
    if ! command -v git &> /dev/null; then
        log_error "Git not found"
        exit 1
    fi
    
    log_success "All requirements met"
}

validate_server() {
    log_info "Validating server connection..."
    
    if ! ssh -o ConnectTimeout=5 "${SERVER_USER}@${SERVER_HOST}" "echo 'Connection OK'" > /dev/null 2>&1; then
        log_error "Cannot connect to server: ${SERVER_USER}@${SERVER_HOST}"
        exit 1
    fi
    
    log_success "Server connection verified"
}

backup_database() {
    log_info "Creating database backup..."
    
    ssh "${SERVER_USER}@${SERVER_HOST}" << 'REMOTE_COMMANDS'
        cd /var/www/verifychain
        BACKUP_DIR="/var/backups/verifychain"
        TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
        BACKUP_FILE="$BACKUP_DIR/verifychain_db_$TIMESTAMP.sql"
        
        sudo -u postgres pg_dump verifychain_db > "$BACKUP_FILE"
        gzip "$BACKUP_FILE"
        
        echo "Backup created: $BACKUP_FILE.gz"
REMOTE_COMMANDS
    
    log_success "Database backed up"
}

deploy_backend() {
    log_info "Deploying backend..."
    
    # Build backend locally
    log_info "Building backend locally..."
    cd backend
    bash build.sh
    cd ..
    
    # Deploy to server
    log_info "Uploading backend files..."
    
    ssh "${SERVER_USER}@${SERVER_HOST}" << 'REMOTE_COMMANDS'
        cd /var/www/verifychain
        
        # Backup current version
        if [ -d "backend_backup" ]; then
            rm -rf backend_backup.old
            mv backend_backup backend_backup.old
        fi
        cp -r backend backend_backup
        
        # Stop service
        sudo systemctl stop verifychain-backend || true
        
        # Install dependencies
        source venv/bin/activate
        pip install -r backend/requirements.txt
        deactivate
        
        # Start service
        sudo systemctl start verifychain-backend
        
        echo "Backend deployment completed"
REMOTE_COMMANDS
    
    log_success "Backend deployed"
}

deploy_frontend() {
    log_info "Deploying frontend..."
    
    # Build frontend locally
    log_info "Building frontend locally..."
    cd frontend
    bash build.sh
    cd ..
    
    # Deploy to server
    log_info "Uploading frontend files..."
    
    # Backup current version
    ssh "${SERVER_USER}@${SERVER_HOST}" << 'REMOTE_COMMANDS'
        cd /var/www/verifychain/frontend
        
        if [ -d "dist_backup" ]; then
            rm -rf dist_backup.old
            mv dist_backup dist_backup.old
        fi
        cp -r dist dist_backup || true
REMOTE_COMMANDS
    
    # Upload new build
    scp -r frontend/dist "${SERVER_USER}@${SERVER_HOST}:${APP_DIR}/frontend/"
    
    # Reload Nginx
    ssh "${SERVER_USER}@${SERVER_HOST}" "sudo systemctl reload nginx"
    
    log_success "Frontend deployed"
}

run_migrations() {
    log_info "Running database migrations..."
    
    ssh "${SERVER_USER}@${SERVER_HOST}" << 'REMOTE_COMMANDS'
        cd /var/www/verifychain/backend
        source ../venv/bin/activate
        
        # Run any pending migrations
        python -c "from app.database import engine, Base; Base.metadata.create_all(bind=engine)"
        
        deactivate
        echo "Migrations completed"
REMOTE_COMMANDS
    
    log_success "Migrations run"
}

verify_deployment() {
    log_info "Verifying deployment..."
    
    # Check backend health
    if curl -s "https://${SERVER_HOST}/health" > /dev/null; then
        log_success "Backend health check passed"
    else
        log_warning "Backend health check failed"
    fi
    
    # Check frontend
    if curl -s "https://${SERVER_HOST}/" > /dev/null; then
        log_success "Frontend accessible"
    else
        log_warning "Frontend check failed"
    fi
    
    # Check services
    ssh "${SERVER_USER}@${SERVER_HOST}" << 'REMOTE_COMMANDS'
        echo "Service Status:"
        sudo systemctl status verifychain-backend --no-pager | head -5
        sudo systemctl status nginx --no-pager | head -5
REMOTE_COMMANDS
    
    log_success "Verification completed"
}

rollback() {
    log_warning "Rolling back deployment..."
    
    ssh "${SERVER_USER}@${SERVER_HOST}" << 'REMOTE_COMMANDS'
        cd /var/www/verifychain
        
        # Rollback backend
        if [ -d "backend_backup" ]; then
            rm -rf backend
            mv backend_backup backend
            source venv/bin/activate
            pip install -r backend/requirements.txt
            deactivate
            sudo systemctl restart verifychain-backend
        fi
        
        # Rollback frontend
        if [ -d "frontend/dist_backup" ]; then
            rm -rf frontend/dist
            mv frontend/dist_backup frontend/dist
            sudo systemctl reload nginx
        fi
        
        echo "Rollback completed"
REMOTE_COMMANDS
    
    log_success "Deployment rolled back"
}

print_usage() {
    echo ""
    echo "Usage: $0 [stage]"
    echo ""
    echo "Stages:"
    echo "  all          - Full deployment (default)"
    echo "  check        - Check requirements and server"
    echo "  backup       - Backup database only"
    echo "  backend      - Deploy backend only"
    echo "  frontend     - Deploy frontend only"
    echo "  verify       - Verify deployment"
    echo "  rollback     - Rollback to previous version"
    echo ""
    echo "Configuration (edit in script):"
    echo "  SERVER_USER  = $SERVER_USER"
    echo "  SERVER_HOST  = $SERVER_HOST"
    echo "  SERVER_IP    = $SERVER_IP (optional)"
    echo "  APP_DIR      = $APP_DIR"
    echo ""
}

# Main execution
if [ "$STAGE" == "-h" ] || [ "$STAGE" == "--help" ]; then
    print_usage
    exit 0
fi

echo ""
echo "Configuration:"
echo "  Server: ${SERVER_USER}@${SERVER_HOST}"
echo "  App Directory: $APP_DIR"
echo "  Stage: $STAGE"
echo ""

check_requirements
validate_server

case $STAGE in
    all)
        backup_database
        deploy_backend
        deploy_frontend
        run_migrations
        verify_deployment
        log_success "Complete deployment finished!"
        ;;
    check)
        log_success "All checks passed"
        ;;
    backup)
        backup_database
        ;;
    backend)
        backup_database
        deploy_backend
        verify_deployment
        ;;
    frontend)
        deploy_frontend
        verify_deployment
        ;;
    migrations)
        run_migrations
        ;;
    verify)
        verify_deployment
        ;;
    rollback)
        rollback
        ;;
    *)
        log_error "Unknown stage: $STAGE"
        print_usage
        exit 1
        ;;
esac

echo ""
log_success "✨ Deployment script completed!"
echo ""
