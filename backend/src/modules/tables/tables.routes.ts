import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../common/utils/prisma';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { authenticate } from '../../common/middleware/auth';
import { AppError } from '../../common/errors/AppError';

const router = Router();
router.use(authenticate);

router.get('/', asyncHandler(async (_req: Request, res: Response) => {
  const tables = await prisma.table.findMany({
    where: { active: true },
    include: {
      orders: {
        where: { paymentStatus: 'PENDING', status: { not: 'CANCELLED' } },
        include: {
          items: { include: { extras: true } },
          user: { select: { name: true } },
          customer: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
    orderBy: { number: 'asc' },
  });

  const data = tables.map(t => ({
    id: t.id,
    number: t.number,
    capacity: t.capacity,
    status: computeStatus(t.status, t.orders[0]),
    x: t.x,
    y: t.y,
    shape: t.shape,
    currentOrder: t.orders[0] || null,
    orderCount: t.orders.length,
  }));

  res.json({ success: true, data });
}));

function computeStatus(dbStatus: string, order?: any): string {
  if (order) {
    if (order.paymentStatus === 'PENDING' && (order.status === 'READY' || order.status === 'DELIVERED')) return 'WAITING_BILL';
    return 'OCCUPIED';
  }
  if (dbStatus === 'RESERVED') return 'RESERVED';
  return 'FREE';
}

router.put('/:id/reserve', asyncHandler(async (req: Request, res: Response) => {
  const table = await prisma.table.update({
    where: { id: req.params.id },
    data: { status: 'RESERVED' },
  });
  res.json({ success: true, data: table });
}));

router.put('/:id/free', asyncHandler(async (req: Request, res: Response) => {
  const table = await prisma.table.update({
    where: { id: req.params.id },
    data: { status: 'FREE' },
  });
  res.json({ success: true, data: table });
}));

export default router;
