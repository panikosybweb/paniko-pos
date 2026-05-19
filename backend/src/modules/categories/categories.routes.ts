import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../common/utils/prisma';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { authenticate } from '../../common/middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/', asyncHandler(async (_req: Request, res: Response) => {
  const categories = await prisma.category.findMany({
    where: { active: true },
    include: { _count: { select: { products: true } } },
    orderBy: { sortOrder: 'asc' },
  });
  res.json({ success: true, data: categories });
}));

router.get('/all', asyncHandler(async (_req: Request, res: Response) => {
  const categories = await prisma.category.findMany({
    include: { _count: { select: { products: true } } },
    orderBy: { sortOrder: 'asc' },
  });
  res.json({ success: true, data: categories });
}));

router.post('/', asyncHandler(async (req: Request, res: Response) => {
  const data = z.object({
    name: z.string().min(1),
    slug: z.string().min(1),
    icon: z.string().optional(),
    color: z.string().optional(),
    sortOrder: z.number().int().default(0),
  }).parse(req.body);

  const category = await prisma.category.create({ data });
  res.status(201).json({ success: true, data: category });
}));

router.put('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const data = z.object({
    name: z.string().min(1).optional(),
    slug: z.string().min(1).optional(),
    icon: z.string().optional().nullable(),
    color: z.string().optional().nullable(),
    sortOrder: z.number().int().optional(),
    active: z.boolean().optional(),
  }).parse(req.body);

  const category = await prisma.category.update({ where: { id }, data });
  res.json({ success: true, data: category });
}));

router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  await prisma.category.update({ where: { id }, data: { active: false } });
  res.json({ success: true, data: null });
}));

export default router;
