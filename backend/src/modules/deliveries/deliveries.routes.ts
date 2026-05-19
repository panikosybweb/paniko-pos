import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../common/utils/prisma';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { authenticate } from '../../common/middleware/auth';
import { AppError } from '../../common/errors/AppError';

const router = Router();

router.use(authenticate);

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { status } = req.query;
  const where: any = {};
  if (status) where.status = status;

  const deliveries = await prisma.delivery.findMany({
    where,
    include: { customer: true, order: { include: { items: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ success: true, data: deliveries });
}));

router.get('/active', asyncHandler(async (_req: Request, res: Response) => {
  const deliveries = await prisma.delivery.findMany({
    where: { status: { in: ['PENDING', 'PREPARING'] } },
    include: { customer: true, order: { include: { items: true } } },
    orderBy: { createdAt: 'asc' },
  });
  res.json({ success: true, data: deliveries });
}));

router.post('/', asyncHandler(async (req: Request, res: Response) => {
  const data = z.object({
    customerId: z.string(),
    address: z.string().min(1),
    phone: z.string().optional(),
    instructions: z.string().optional(),
    estimatedTime: z.number().int().optional(),
  }).parse(req.body);

  const delivery = await prisma.delivery.create({ data });
  res.status(201).json({ success: true, data: delivery });
}));

router.put('/:id/status', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { status } = z.object({
    status: z.enum(['PENDING', 'PREPARING', 'READY', 'DELIVERED', 'CANCELLED']),
  }).parse(req.body);

  const updateData: any = { status };
  if (status === 'DELIVERED') updateData.deliveredAt = new Date();

  const delivery = await prisma.delivery.update({
    where: { id },
    data: updateData,
    include: { customer: true },
  });

  res.json({ success: true, data: delivery });
}));

router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const delivery = await prisma.delivery.findUnique({
    where: { id: req.params.id },
    include: { customer: true, order: { include: { items: true } } },
  });
  if (!delivery) throw new AppError('Delivery not found', 404);
  res.json({ success: true, data: delivery });
}));

export default router;
