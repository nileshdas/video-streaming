# 🚀 Video Platform Deployment Guide

Complete guide to deploy your video streaming platform on a VPS server.

## 📋 Prerequisites

- **VPS Server** (Ubuntu 20.04+ recommended)
- **Domain name** pointed to your server IP
- **SSH access** to your server
- **2GB+ RAM** and **20GB+ storage**

## 🛠 Server Setup

### 1. Initial Server Configuration

```bash
# SSH into your VPS
ssh root@your-server-ip

# Update system packages
sudo apt update && sudo apt upgrade -y

# Install essential packages
sudo apt install curl wget git unzip -y
```

### 2. Install Node.js (Latest LTS)

```bash
# Install Node.js 18 LTS
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verify installation
node --version  # Should show v18.x.x
npm --version   # Should show 9.x.x or higher
```

### 3. Install Database (PostgreSQL)

```bash
# Install PostgreSQL
sudo apt install postgresql postgresql-contrib -y

# Start and enable PostgreSQL
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Create database and user
sudo -u postgres psql << EOF
CREATE DATABASE video_platform;
CREATE USER video_user WITH PASSWORD 'your_secure_password_123';
GRANT ALL PRIVILEGES ON DATABASE video_platform TO video_user;
GRANT ALL ON SCHEMA public TO video_user;
\q
EOF

# Test connection
sudo -u postgres psql -d video_platform -c "SELECT version();"
```

### 4. Install FFmpeg (Video Processing)

```bash
# Install FFmpeg
sudo apt install ffmpeg -y

# Verify installation
ffmpeg -version
```

### 5. Install Process Manager (PM2)

```bash
# Install PM2 globally
sudo npm install -g pm2

# Verify installation
pm2 --version
```

### 6. Install Reverse Proxy (Nginx)

```bash
# Install Nginx
sudo apt install nginx -y

# Start and enable Nginx
sudo systemctl start nginx
sudo systemctl enable nginx

# Check status
sudo systemctl status nginx
```

## 📦 Application Deployment

### 1. Clone Your Repository

```bash
# Navigate to web directory
cd /var/www

# Clone your repository (replace with your actual repo URL)
sudo git clone https://github.com/your-username/video-streaming-platform.git video-platform

# Set ownership
sudo chown -R $USER:$USER /var/www/video-platform
cd video-platform
```

### 2. Install Dependencies

```bash
# Install root dependencies
npm install

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install

# Return to root
cd ..
```

### 3. Configure Environment Variables

#### Backend Configuration

```bash
# Create production environment file
cd backend
cp .env.example .env
nano .env
```

Update `backend/.env` with production values:
```env
# Database
DATABASE_URL="postgresql://video_user:your_secure_password_123@localhost:5432/video_platform"

# Security
JWT_SECRET="super-long-random-production-secret-key-minimum-32-characters"

# Server
PORT=3001
NODE_ENV=production
FRONTEND_URL=https://yourdomain.com

# File uploads
MAX_FILE_SIZE=500000000
UPLOAD_PATH="../uploads"

# FFmpeg paths
FFMPEG_PATH="/usr/bin/ffmpeg"
FFPROBE_PATH="/usr/bin/ffprobe"
```

#### Frontend Configuration

```bash
# Create frontend environment
cd ../frontend
echo "NEXT_PUBLIC_API_URL=https://yourdomain.com" > .env.production
```

### 4. Setup Database Schema

```bash
# Navigate to backend
cd /var/www/video-platform/backend

# Generate Prisma client
npx prisma generate

# Run database migrations
npx prisma migrate deploy

# Verify tables were created
npx prisma studio --browser=none --port=5555 &
# Visit http://your-server-ip:5555 to see database
# Press Ctrl+C to stop Prisma Studio
```

### 5. Build Applications

```bash
# Build backend
cd /var/www/video-platform/backend
npm run build

# Build frontend
cd ../frontend
npm run build

# Verify build files exist
ls -la .next/
```

### 6. Create Upload Directories

```bash
# Create upload directories
cd /var/www/video-platform
mkdir -p uploads/{videos,thumbnails,temp}

# Set proper permissions
chmod -R 755 uploads/
```

## 🚦 Start Services

### 1. Start Backend with PM2

```bash
# Start backend service
cd /var/www/video-platform
pm2 start backend/dist/server.js --name "video-backend" --env production

# Start frontend service
pm2 start "npm run start" --name "video-frontend" --cwd frontend

# Save PM2 configuration
pm2 save

# Setup PM2 to start on boot
pm2 startup
# Follow the instructions shown (copy and run the command)
```

### 2. Configure Nginx Reverse Proxy

```bash
# Create Nginx configuration
sudo nano /etc/nginx/sites-available/video-platform
```

Add this configuration:
```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;
    
    # Client max body size (for video uploads)
    client_max_body_size 500M;
    
    # Frontend (Next.js)
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 86400;
    }
    
    # Backend API
    location /api {
        proxy_pass http://localhost:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
    }
    
    # Static file serving (videos/thumbnails)
    location /uploads {
        proxy_pass http://localhost:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
# Enable the site
sudo ln -s /etc/nginx/sites-available/video-platform /etc/nginx/sites-enabled/

# Remove default site
sudo rm /etc/nginx/sites-enabled/default

# Test Nginx configuration
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx
```

### 3. Setup SSL Certificate (Recommended)

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx -y

# Get SSL certificate
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com

# Test auto-renewal
sudo certbot renew --dry-run
```

## 👤 Create Admin Account

### Method 1: Using API (Recommended)

```bash
# Test if your site is running
curl https://yourdomain.com/api/health

# Create admin account
curl -X POST https://yourdomain.com/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@yourdomain.com",
    "password": "secure_admin_password_123",
    "role": "ADMIN"
  }'
```

### Method 2: Using Setup Script

Create a setup script:
```bash
# Create setup script
nano /var/www/video-platform/create-admin.js
```

Add this content:
```javascript
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function createAdmin() {
  const email = process.argv[2];
  const password = process.argv[3];
  
  if (!email || !password) {
    console.log('Usage: node create-admin.js <email> <password>');
    console.log('Example: node create-admin.js admin@yourdomain.com mypassword123');
    process.exit(1);
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  
  try {
    const admin = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        role: 'ADMIN'
      }
    });
    console.log('✅ Admin created successfully!');
    console.log('Email:', admin.email);
    console.log('Role:', admin.role);
    console.log('');
    console.log('You can now login at: https://yourdomain.com/login');
  } catch (error) {
    if (error.code === 'P2002') {
      console.error('❌ Error: User with this email already exists!');
    } else {
      console.error('❌ Error creating admin:', error.message);
    }
  } finally {
    await prisma.$disconnect();
  }
}

createAdmin();
```

```bash
# Make it executable and run
chmod +x /var/www/video-platform/create-admin.js

# Create admin account
cd /var/www/video-platform
node create-admin.js admin@yourdomain.com your_secure_password
```

## 🔧 Management Commands

### View Application Status
```bash
# Check PM2 processes
pm2 list

# View logs
pm2 logs video-backend
pm2 logs video-frontend

# Monitor resources
pm2 monit
```

### Restart Services
```bash
# Restart backend
pm2 restart video-backend

# Restart frontend
pm2 restart video-frontend

# Restart all
pm2 restart all
```

### Update Application
```bash
# Pull latest changes
cd /var/www/video-platform
git pull origin main

# Rebuild and restart
cd backend
npm run build
cd ../frontend
npm run build
cd ..

# Restart services
pm2 restart all
```

### View System Status
```bash
# Check disk usage
df -h

# Check memory usage
free -h

# Check Nginx status
sudo systemctl status nginx

# Check PostgreSQL status
sudo systemctl status postgresql
```

## 🛡️ Security Hardening

### 1. Firewall Configuration
```bash
# Enable firewall
sudo ufw enable

# Allow SSH
sudo ufw allow ssh

# Allow HTTP and HTTPS
sudo ufw allow 'Nginx Full'

# Check status
sudo ufw status
```

### 2. Automatic Updates
```bash
# Install automatic updates
sudo apt install unattended-upgrades -y

# Configure automatic updates
sudo dpkg-reconfigure unattended-upgrades
```

### 3. Backup Database
```bash
# Create backup script
sudo nano /usr/local/bin/backup-video-platform.sh
```

Add backup script:
```bash
#!/bin/bash
BACKUP_DIR="/var/backups/video-platform"
DATE=$(date +%Y%m%d_%H%M%S)

# Create backup directory
mkdir -p $BACKUP_DIR

# Backup database
sudo -u postgres pg_dump video_platform > $BACKUP_DIR/db_backup_$DATE.sql

# Backup uploads
tar -czf $BACKUP_DIR/uploads_backup_$DATE.tar.gz -C /var/www/video-platform uploads/

# Keep only last 7 days of backups
find $BACKUP_DIR -type f -mtime +7 -delete

echo "Backup completed: $DATE"
```

```bash
# Make executable
sudo chmod +x /usr/local/bin/backup-video-platform.sh

# Add to crontab (daily backup at 2 AM)
sudo crontab -e
# Add this line:
# 0 2 * * * /usr/local/bin/backup-video-platform.sh
```

## 🎯 Testing Your Deployment

### 1. Test Website Access
- Visit: `https://yourdomain.com`
- Should show homepage with video platform

### 2. Test Admin Panel
- Visit: `https://yourdomain.com/login`
- Login with your admin credentials
- Should redirect to admin dashboard

### 3. Test Video Upload
- Go to: `https://yourdomain.com/admin/upload`
- Upload a small test video
- Check if processing works and thumbnail is generated

### 4. Test API Endpoints
```bash
# Health check
curl https://yourdomain.com/api/health

# Get videos
curl https://yourdomain.com/api/videos

# Get tags
curl https://yourdomain.com/api/tags
```

## 🚨 Troubleshooting

### Common Issues

**1. Application won't start**
```bash
# Check PM2 logs
pm2 logs

# Check if database is running
sudo systemctl status postgresql

# Test database connection
cd /var/www/video-platform/backend
npx prisma db pull
```

**2. 502 Bad Gateway**
```bash
# Check if backend is running
pm2 list

# Check Nginx configuration
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx
```

**3. File upload fails**
```bash
# Check upload directory permissions
ls -la /var/www/video-platform/uploads/

# Fix permissions
chmod -R 755 /var/www/video-platform/uploads/
chown -R www-data:www-data /var/www/video-platform/uploads/
```

**4. FFmpeg processing fails**
```bash
# Test FFmpeg
ffmpeg -version

# Check FFmpeg paths in .env
cat /var/www/video-platform/backend/.env | grep FFMPEG
```

### Log Locations
- **PM2 Logs**: `~/.pm2/logs/`
- **Nginx Logs**: `/var/log/nginx/`
- **PostgreSQL Logs**: `/var/log/postgresql/`

## 📞 Support

If you encounter issues:

1. **Check the logs** first using the commands above
2. **Verify all services are running** with `pm2 list` and `systemctl status`
3. **Test individual components** (database, API, frontend)
4. **Review the troubleshooting section** for common solutions

---

## 🎉 Deployment Complete!

Your video streaming platform should now be live at `https://yourdomain.com`

**Next steps:**
1. Upload your first videos through the admin panel
2. Configure SEO settings and meta descriptions
3. Set up monitoring and analytics
4. Plan your content strategy for traffic generation

**Security reminders:**
- Change default passwords
- Keep your system updated
- Monitor your server resources
- Set up regular backups

Happy streaming! 🚀