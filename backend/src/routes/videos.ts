import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';
import ffmpeg from 'fluent-ffmpeg';
import sharp from 'sharp';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticateToken, requireAdmin, AuthRequest } from '../middleware/auth';

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.join(process.cwd(), '../uploads/temp');
    await fs.mkdir(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE || '500000000') // 500MB default
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('video/')) {
      cb(null, true);
    } else {
      cb(new Error('Only video files are allowed'));
    }
  }
});

const videoSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().optional(),
  tags: z.array(z.string()).default([])
});

// Get all videos (public)
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 12;
    const tag = req.query.tag as string;
    const search = req.query.search as string;

    const where: any = { status: 'READY' };

    if (tag) {
      where.tags = {
        some: {
          tag: {
            slug: tag
          }
        }
      };
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } }
      ];
    }

    const [videos, total] = await Promise.all([
      prisma.video.findMany({
        where,
        include: {
          tags: {
            include: {
              tag: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.video.count({ where })
    ]);

    res.json({
      videos,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch videos' });
  }
});

// Get single video (public)
router.get('/:slug', async (req, res) => {
  try {
    const video = await prisma.video.findUnique({
      where: { slug: req.params.slug },
      include: {
        tags: {
          include: {
            tag: true
          }
        }
      }
    });

    if (!video || video.status !== 'READY') {
      return res.status(404).json({ error: 'Video not found' });
    }

    // Increment view count
    await prisma.video.update({
      where: { id: video.id },
      data: { views: { increment: 1 } }
    });

    // Track analytics
    await prisma.videoAnalytics.create({
      data: {
        videoId: video.id,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      }
    });

    res.json(video);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch video' });
  }
});

// Upload video (admin only)
router.post('/upload', authenticateToken, requireAdmin, upload.single('video'), async (req: AuthRequest, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No video file provided' });
    }

    const { title, description, tags } = videoSchema.parse(req.body);
    
    // Generate slug
    const slug = title.toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');

    // Check if slug exists
    const existingVideo = await prisma.video.findUnique({ where: { slug } });
    if (existingVideo) {
      await fs.unlink(req.file.path);
      return res.status(400).json({ error: 'Video with this title already exists' });
    }

    // Create video record
    const video = await prisma.video.create({
      data: {
        title,
        description,
        slug,
        filename: req.file.filename,
        fileSize: BigInt(req.file.size),
        mimeType: req.file.mimetype,
        adminId: req.user!.id,
        status: 'PROCESSING'
      }
    });

    // Process video asynchronously
    processVideo(video.id, req.file.path);

    // Handle tags
    if (tags.length > 0) {
      for (const tagName of tags) {
        let tag = await prisma.tag.findUnique({ where: { name: tagName } });
        if (!tag) {
          const tagSlug = tagName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          tag = await prisma.tag.create({
            data: {
              name: tagName,
              slug: tagSlug
            }
          });
        }
        await prisma.videoTag.create({
          data: {
            videoId: video.id,
            tagId: tag.id
          }
        });
      }
    }

    res.status(201).json({ message: 'Video uploaded successfully', videoId: video.id });
  } catch (error) {
    if (req.file) {
      await fs.unlink(req.file.path);
    }
    res.status(500).json({ error: 'Failed to upload video' });
  }
});

// Process video function
async function processVideo(videoId: string, tempPath: string) {
  try {
    const video = await prisma.video.findUnique({ where: { id: videoId } });
    if (!video) return;

    const videoDir = path.join(process.cwd(), '../uploads/videos');
    const thumbnailDir = path.join(process.cwd(), '../uploads/thumbnails');
    
    await fs.mkdir(videoDir, { recursive: true });
    await fs.mkdir(thumbnailDir, { recursive: true });

    const videoPath = path.join(videoDir, video.filename);
    const thumbnailPath = path.join(thumbnailDir, video.filename.replace(path.extname(video.filename), '.jpg'));

    // Move video to final location
    await fs.rename(tempPath, videoPath);

    // Generate thumbnail and get duration
    await new Promise<void>((resolve, reject) => {
      ffmpeg(videoPath)
        .screenshots({
          timestamps: ['10%'],
          filename: path.basename(thumbnailPath),
          folder: thumbnailDir
        })
        .on('end', resolve)
        .on('error', reject);
    });

    // Get video metadata
    const metadata = await new Promise<any>((resolve, reject) => {
      ffmpeg.ffprobe(videoPath, (err, metadata) => {
        if (err) reject(err);
        else resolve(metadata);
      });
    });

    const duration = Math.floor(metadata.format.duration);

    // Update video record
    await prisma.video.update({
      where: { id: videoId },
      data: {
        duration,
        thumbnail: path.basename(thumbnailPath),
        status: 'READY'
      }
    });
  } catch (error) {
    console.error('Video processing error:', error);
    await prisma.video.update({
      where: { id: videoId },
      data: { status: 'ERROR' }
    });
  }
}

export default router;