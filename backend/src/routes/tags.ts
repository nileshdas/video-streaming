import express from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticateToken, requireAdmin, AuthRequest } from '../middleware/auth';

const router = express.Router();

const tagSchema = z.object({
  name: z.string().min(1).max(50),
  description: z.string().optional(),
  color: z.string().regex(/^#[0-9A-F]{6}$/i).optional()
});

// Get all tags (public)
router.get('/', async (req, res) => {
  try {
    const tags = await prisma.tag.findMany({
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
      orderBy: { name: 'asc' }
    });

    res.json(tags);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch tags' });
  }
});

// Create tag (admin only)
router.post('/', authenticateToken, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { name, description, color } = tagSchema.parse(req.body);
    
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    
    const existingTag = await prisma.tag.findUnique({ where: { name } });
    if (existingTag) {
      return res.status(400).json({ error: 'Tag already exists' });
    }

    const tag = await prisma.tag.create({
      data: {
        name,
        slug,
        description,
        color
      }
    });

    res.status(201).json(tag);
  } catch (error) {
    res.status(400).json({ error: 'Invalid input' });
  }
});

// Update tag (admin only)
router.put('/:id', authenticateToken, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { name, description, color } = tagSchema.parse(req.body);
    
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    const tag = await prisma.tag.update({
      where: { id: req.params.id },
      data: {
        name,
        slug,
        description,
        color
      }
    });

    res.json(tag);
  } catch (error) {
    res.status(400).json({ error: 'Invalid input or tag not found' });
  }
});

// Delete tag (admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req: AuthRequest, res) => {
  try {
    await prisma.tag.delete({
      where: { id: req.params.id }
    });

    res.json({ message: 'Tag deleted successfully' });
  } catch (error) {
    res.status(400).json({ error: 'Tag not found' });
  }
});

export default router;