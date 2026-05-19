import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../common/utils/prisma';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { authenticate } from '../../common/middleware/auth';
import { AppError } from '../../common/errors/AppError';

const router = Router();

router.use(authenticate);

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { search, limit = 50 } = req.query;
  const where: any = {};
  if (search) {
    where.OR = [
      { name: { contains: search as string, mode: 'insensitive' } },
      { phone: { contains: search as string } },
      { email: { contains: search as string, mode: 'insensitive' } },
    ];
  }

  const customers = await prisma.customer.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: parseInt(limit as string),
  });
  res.json({ success: true, data: customers });
}));

router.get('/top', asyncHandler(async (_req: Request, res: Response) => {
  const customers = await prisma.customer.findMany({
    orderBy: { totalSpent: 'desc' },
    take: 10,
  });
  res.json({ success: true, data: customers });
}));

router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const customer = await prisma.customer.findUnique({
    where: { id: req.params.id },
    include: {
      orders: { include: { items: true }, orderBy: { createdAt: 'desc' }, take: 20 },
      deliveries: { orderBy: { createdAt: 'desc' }, take: 10 },
    },
  });
  if (!customer) throw new AppError('Customer not found', 404);
  res.json({ success: true, data: customer });
}));

router.post('/', asyncHandler(async (req: Request, res: Response) => {
  const data = z.object({
    name: z.string().min(1),
    phone: z.string().optional(),
    email: z.string().email().optional().or(z.literal('')),
    address: z.string().optional(),
    notes: z.string().optional(),
  }).parse(req.body);

  const customer = await prisma.customer.create({ data });
  res.status(201).json({ success: true, data: customer });
}));

router.put('/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const data = z.object({
    name: z.string().min(1).optional(),
    phone: z.string().optional().nullable(),
    email: z.string().email().optional().nullable().or(z.literal('')),
    address: z.string().optional().nullable(),
    points: z.number().int().min(0).optional(),
    notes: z.string().optional().nullable(),
  }).parse(req.body);

  const customer = await prisma.customer.update({ where: { id }, data });
  res.json({ success: true, data: customer });
}));

export default router;
