import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../common/utils/prisma';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { authenticate, authorize } from '../../common/middleware/auth';
import { AppError } from '../../common/errors/AppError';
import { UserRole } from '../../common/utils/enums';
import { audit } from '../../common/utils/audit';

const router = Router();
router.use(authenticate);

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { orderId, startDate, endDate, limit = '100', page = '1' } = req.query;
  const take = Math.min(parseInt(limit as string), 200);
  const skip = (parseInt(page as string) - 1) * take;

  const where: any = {};
  if (orderId) where.orderId = orderId as string;
  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = new Date(startDate as string);
    if (endDate) where.createdAt.lte = new Date(endDate as string);
  }

  const [payments, total] = await Promise.all([
    prisma.payment.findMany({
      where,
      skip,
      take,
      include: {
        order: { select: { id: true, total: true, status: true, createdAt: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.payment.count({ where }),
  ]);

  res.json({
    success: true,
    data: payments,
    meta: { total, page: parseInt(page as string), limit: take, pages: Math.ceil(total / take) },
  });
}));

router.post('/:id/refund', asyncHandler(async (req: Request, res: Response) => {
  const payment = await prisma.payment.findUnique({
    where: { id: req.params.id },
    include: { order: true },
  });

  if (!payment) throw new AppError('Pago no encontrado', 404);
  if (payment.status === 'REFUNDED') throw new AppError('Este pago ya fue reembolsado', 400);

  const [updated] = await prisma.$transaction([
    prisma.payment.update({
      where: { id: req.params.id },
      data: { status: 'REFUNDED' },
    }),
    prisma.order.update({
      where: { id: payment.orderId },
      data: {
        paymentStatus: 'PENDING',
        status: 'READY',
        total: payment.amount,
        paidAt: null,
      },
    }),
  ]);

  await audit({
    action: 'PAYMENT_REFUNDED',
    userId: req.user!.userId,
    details: `Pago #${req.params.id.slice(-6)} reembolsado - $${payment.amount.toFixed(0)}`,
    entity: 'payment',
    entityId: req.params.id,
    metadata: { orderId: payment.orderId, amount: payment.amount },
    req,
  });

  res.json({ success: true, data: updated });
}));

export default router;