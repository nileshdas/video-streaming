import express from 'express';
import { prisma } from '../lib/prisma';
import { authenticateToken, requireAdmin, AuthRequest } from '../middleware/auth';

const router = express.Router();

// Dashboard stats
router.get('/stats', authenticateToken, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const [totalVideos, totalViews, totalTags, recentVideos] = await Promise.all([
      prisma.video.count(),
      prisma.video.aggregate({
        _sum: { views: true }
      }),
      prisma.tag.count(),
      prisma.video.findMany({
        include: {
          tags: {
            include: {
              tag: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: 5
      })
    ]);

    // Video status breakdown
    const statusStats = await prisma.video.groupBy({
      by: ['status'],
      _count: { status: true }
    });

    // Popular tags
    const popularTags = await prisma.tag.findMany({
      include: {
        _count: {
          select: {
            videos: {
              where: {
                video: {
                  status: 'READY'
                }
              }
            }
          }
        }
      },
      orderBy: {
        videos: {
          _count: 'desc'
        }
      },
      take: 10
    });

    res.json({
      totalVideos,
      totalViews: totalViews._sum.views || 0,
      totalTags,
      statusStats,
      recentVideos,
      popularTags
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// Get all videos (admin view)
router.get('/videos', authenticateToken, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const status = req.query.status as string;

    const where: any = {};
    if (status) {
      where.status = status;
    }

    const [videos, total] = await Promise.all([
      prisma.video.findMany({
        where,
        include: {
          admin: {
            select: { email: true }
          },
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

// Delete video
router.delete('/videos/:id', authenticateToken, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const video = await prisma.video.findUnique({
      where: { id: req.params.id }
    });

    if (!video) {
      return res.status(404).json({ error: 'Video not found' });
    }

    // Delete video file and thumbnail
    // Note: In production, you might want to handle file deletion more carefully
    
    await prisma.video.delete({
      where: { id: req.params.id }
    });

    res.json({ message: 'Video deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete video' });
  }
});

// Analytics
router.get('/analytics', authenticateToken, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const days = parseInt(req.query.days as string) || 30;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Daily views
    const dailyViews = await prisma.videoAnalytics.groupBy({
      by: ['createdAt'],
      _count: { id: true },
      where: {
        createdAt: {
          gte: startDate
        }
      },
      orderBy: { createdAt: 'asc' }
    });

    // Top videos
    const topVideos = await prisma.video.findMany({
      select: {
        id: true,
        title: true,
        views: true,
        createdAt: true
      },
      orderBy: { views: 'desc' },
      take: 10
    });

    res.json({
      dailyViews,
      topVideos
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

export default router;