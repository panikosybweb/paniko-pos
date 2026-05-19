import { Router, Request, Response } from 'express';
import { prisma } from '../../common/utils/prisma';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { authenticate, authorize } from '../../common/middleware/auth';
import { getIO } from '../../app';
import { UserRole } from '../../common/utils/enums';

const router = Router();

router.use(authenticate);
router.use(authorize(UserRole.ADMIN, UserRole.KITCHEN));

router.get('/', asyncHandler(async (_req: Request, res: Response) => {
  const orders = await prisma.order.findMany({
    where: { status: { in: ['PENDING', 'PREPARING', 'READY'] } },
    include: {
      items: { include: { extras: true } },
      user: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'asc' },
  });
  res.json({ success: true, data: orders });
}));

router.get('/ready', asyncHandler(async (_req: Request, res: Response) => {
  const orders = await prisma.order.findMany({
    where: { status: 'READY' },
    include: { items: true, customer: true },
    orderBy: { updatedAt: 'desc' },
  });
  res.json({ success: true, data: orders });
}));

router.put('/:id/start', asyncHandler(async (req: Request, res: Response) => {
  const order = await prisma.order.update({
    where: { id: req.params.id },
    data: { status: 'PREPARING' },
    include: { items: { include: { extras: true } } },
  });

  try { getIO().emit('order:status', order); } catch {}
  res.json({ success: true, data: order });
}));

router.put('/:id/complete', asyncHandler(async (req: Request, res: Response) => {
  const order = await prisma.order.update({
    where: { id: req.params.id },
    data: { status: 'READY' },
    include: { items: { include: { extras: true } } },
  });

  try { getIO().emit('order:status', order); } catch {}
  res.json({ success: true, data: order });
}));

router.put('/:id/deliver', asyncHandler(async (req: Request, res: Response) => {
  const order = await prisma.order.update({
    where: { id: req.params.id },
    data: { status: 'DELIVERED' },
    include: { items: { include: { extras: true } } },
  });

  try { getIO().emit('order:status', order); } catch {}
  res.json({ success: true, data: order });
}));

export default router;
