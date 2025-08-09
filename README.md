# Video Streaming Platform

[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org)
[![Next.js](https://img.shields.io/badge/Next.js-15-black.svg)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5+-blue.svg)](https://www.typescriptlang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15+-blue.svg)](https://www.postgresql.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A full-stack video streaming platform with admin panel for content management, built with Node.js, Next.js, and PostgreSQL.

## Features

### Public Features
- 🎥 Video streaming with HTML5 player
- 🔍 Search and filter videos by tags
- 📱 Responsive design for all devices
- 🏷️ Tag-based categorization
- 👁️ View tracking and analytics
- 🎯 SEO-optimized video pages

### Admin Features
- 📊 Dashboard with analytics
- 📤 Video upload with drag & drop
- 🏷️ Tag management
- 🎬 Video management (CRUD)
- 📈 View analytics and statistics
- 🔐 Secure authentication

### Technical Features
- ⚡ Fast video processing with FFmpeg
- 🖼️ Automatic thumbnail generation
- 🔄 Real-time upload progress
- 📱 Mobile-first responsive design
- 🛡️ Secure API with JWT authentication
- 🐳 Docker deployment ready

## Tech Stack

### Backend
- **Node.js** with Express and TypeScript
- **PostgreSQL** with Prisma ORM
- **FFmpeg** for video processing
- **JWT** for authentication
- **Multer** for file uploads

### Frontend
- **Next.js 15** with TypeScript
- **Tailwind CSS** for styling
- **React Hook Form** with Zod validation
- **Axios** for API calls
- **Lucide React** for icons

## Installation

### Prerequisites
- Node.js 18+
- PostgreSQL 15+
- FFmpeg installed on system

### Development Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd video-streaming
   ```

2. **Install dependencies**
   ```bash
   npm install
   cd backend && npm install
   cd ../frontend && npm install
   cd ..
   ```

3. **Set up environment variables**
   
   Backend (.env):
   ```bash
   cp backend/.env.example backend/.env
   ```
   
   Update `backend/.env`:
   ```
   DATABASE_URL="postgresql://username:password@localhost:5432/video_platform"
   JWT_SECRET="your-super-secret-jwt-key-here"
   PORT=3001
   NODE_ENV=development
   ```

4. **Set up database**
   ```bash
   cd backend
   npx prisma migrate dev
   npx prisma generate
   ```

5. **Create first admin user**
   ```bash
   # Use API endpoint or create directly in database
   curl -X POST http://localhost:3001/api/auth/register \
     -H "Content-Type: application/json" \
     -d '{"email":"admin@example.com","password":"password123","role":"ADMIN"}'
   ```

6. **Start development servers**
   ```bash
   npm run dev
   ```

   This starts:
   - Backend API: http://localhost:3001
   - Frontend: http://localhost:3000

### Docker Deployment

1. **Using Docker Compose** (Recommended)
   ```bash
   docker-compose up -d
   ```

2. **Manual Docker Setup**
   ```bash
   # Build images
   docker build -t video-platform-backend ./backend
   docker build -t video-platform-frontend ./frontend
   
   # Run containers
   docker run -d --name postgres -e POSTGRES_PASSWORD=postgres postgres:15
   docker run -d --name backend --link postgres video-platform-backend
   docker run -d --name frontend --link backend video-platform-frontend
   ```

## Usage

### Admin Panel
1. Navigate to `/login`
2. Sign in with admin credentials
3. Upload videos via `/admin/upload`
4. Manage content in `/admin`

### Public Site
- Browse videos on homepage
- Search and filter by tags
- Watch videos with built-in player
- Mobile-responsive interface

## API Endpoints

### Authentication
- `POST /api/auth/login` - Admin login
- `POST /api/auth/register` - Create admin account

### Videos (Public)
- `GET /api/videos` - List videos (with pagination, search, filters)
- `GET /api/videos/:slug` - Get video details

### Videos (Admin)
- `POST /api/videos/upload` - Upload new video
- `GET /api/admin/videos` - List all videos (admin view)
- `DELETE /api/admin/videos/:id` - Delete video

### Tags
- `GET /api/tags` - List all tags
- `POST /api/tags` - Create tag (admin)
- `PUT /api/tags/:id` - Update tag (admin)
- `DELETE /api/tags/:id` - Delete tag (admin)

### Analytics
- `GET /api/admin/stats` - Dashboard statistics
- `GET /api/admin/analytics` - Detailed analytics

## File Structure

```
video-streaming/
├── backend/                 # Node.js API server
│   ├── src/
│   │   ├── routes/         # API routes
│   │   ├── middleware/     # Auth & validation
│   │   └── lib/           # Database & utilities
│   ├── prisma/            # Database schema
│   └── package.json
├── frontend/               # Next.js application
│   ├── src/
│   │   ├── app/           # App router pages
│   │   ├── components/    # React components
│   │   └── lib/          # API client & auth
│   └── package.json
├── uploads/               # Video storage
│   ├── videos/           # Video files
│   ├── thumbnails/       # Generated thumbnails
│   └── temp/            # Temporary uploads
└── docker-compose.yml    # Docker deployment
```

## Deployment

### VPS Deployment

1. **Server Requirements**
   - Ubuntu 20.04+ or similar
   - 4GB+ RAM
   - 50GB+ storage
   - Node.js 18+, PostgreSQL 15+, FFmpeg

2. **Setup Steps**
   ```bash
   # Install dependencies
   sudo apt update
   sudo apt install nodejs npm postgresql ffmpeg
   
   # Clone and setup project
   git clone <your-repo> /var/www/video-platform
   cd /var/www/video-platform
   npm install
   
   # Setup database and environment
   sudo -u postgres createdb video_platform
   cp backend/.env.example backend/.env
   # Edit .env with production values
   
   # Build and start
   npm run build
   pm2 start npm --name "video-backend" -- run start:backend
   pm2 start npm --name "video-frontend" -- run start:frontend
   ```

3. **Nginx Configuration**
   ```nginx
   server {
       server_name yourdomain.com;
       
       location / {
           proxy_pass http://localhost:3000;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
       }
       
       location /api {
           proxy_pass http://localhost:3001;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
       }
       
       location /uploads {
           proxy_pass http://localhost:3001;
       }
   }
   ```

## Monetization Ready

The platform is designed with future monetization in mind:

- **Ad Zones**: Placeholder areas for advertisements
- **Analytics**: Detailed view tracking for ad targeting
- **User Tracking**: IP and user agent logging
- **SEO Optimization**: Rich snippets and meta tags
- **Performance**: Optimized for high traffic

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support and questions:
- Create an issue in the repository
- Contact: your-email@example.com

---

**Security Notice**: Change default passwords and JWT secrets before deploying to production!