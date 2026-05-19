import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../common/utils/prisma';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { authenticate } from '../../common/middleware/auth';
import { AppError } from '../../common/errors/AppError';
import { getIO } from '../../app';
import { UserRole } from '../../common/utils/enums';
import { audit } from '../../common/utils/audit';

const router = Router();
router.use(authenticate);

router.get('/current', asyncHandler(async (_req: Request, res: Response) => {
  const shift = await prisma.cashShift.findFirst({
    where: { status: 'OPEN' },
    include: {
      opener: { select: { id: true, name: true } },
    },
  });
  res.json({ success: true, data: shift || null });
}));

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const { limit = '30', page = '1' } = req.query;
  const take = Math.min(parseInt(limit as string), 100);
  const skip = (parseInt(page as string) - 1) * take;

  const [shifts, total] = await Promise.all([
    prisma.cashShift.findMany({
      skip, take,
      include: {
        opener: { select: { id: true, name: true } },
        closer: { select: { id: true, name: true } },
      },
      orderBy: { openedAt: 'desc' },
    }),
    prisma.cashShift.count(),
  ]);

  res.json({
    success: true,
    data: shifts,
    meta: { total, page: parseInt(page as string), limit: take },
  });
}));

router.get('/:id', asyncHandler(async (req: Request, res: Response) => {
  const shift = await prisma.cashShift.findUnique({
    where: { id: req.params.id },
    include: {
      opener: { select: { id: true, name: true } },
      closer: { select: { id: true, name: true } },
      orders: {
        where: { paymentStatus: 'PAID' },
        select: { id: true, total: true, paymentMethod: true, createdAt: true, status: true },
        orderBy: { createdAt: 'asc' },
      },
    },
  });
  if (!shift) throw new AppError('Turno no encontrado', 404);
  res.json({ success: true, data: shift });
}));

router.post('/open', asyncHandler(async (req: Request, res: Response) => {
  const existing = await prisma.cashShift.findFirst({ where: { status: 'OPEN' } });
  if (existing) throw new AppError('Ya hay un turno abierto. Ciérralo antes de abrir uno nuevo.', 400, 'SHIFT_ALREADY_OPEN');

  const { openingBalance = 0, notes } = z.object({
    openingBalance: z.number().min(0).default(0),
    notes: z.string().optional(),
  }).parse(req.body);

  const shift = await prisma.cashShift.create({
    data: {
      openedBy: req.user!.userId,
      openingBalance,
      notes,
    },
    include: { opener: { select: { id: true, name: true } } },
  });

  await audit({
    action: 'SHIFT_OPENED',
    userId: req.user!.userId,
    details: `Turno abierto con saldo inicial $${openingBalance.toFixed(0)}`,
    entity: 'shift',
    entityId: shift.id,
    metadata: { shiftId: shift.id, openingBalance },
    req,
  });

  try { getIO().emit('shift:opened', shift); } catch {}
  res.status(201).json({ success: true, data: shift });
}));

router.post('/close', asyncHandler(async (req: Request, res: Response) => {
  const shift = await prisma.cashShift.findFirst({ where: { status: 'OPEN' } });
  if (!shift) throw new AppError('No hay turno abierto', 404, 'NO_OPEN_SHIFT');

  const { closingBalance, notes } = z.object({
    closingBalance: z.number().min(0),
    notes: z.string().optional(),
  }).parse(req.body);

  const orders = await prisma.order.findMany({
    where: { shiftId: shift.id, paymentStatus: 'PAID' },
  });

  const cancelledOrders = await prisma.order.count({
    where: { shiftId: shift.id, status: 'CANCELLED' },
  });

  const cashTotal = orders.filter(o => o.paymentMethod === 'CASH').reduce((s, o) => s + o.total, 0);
  const cardTotal = orders.filter(o => o.paymentMethod === 'CARD').reduce((s, o) => s + o.total, 0);
  const transferTotal = orders.filter(o => o.paymentMethod === 'TRANSFER').reduce((s, o) => s + o.total, 0);
  const nequiTotal = orders.filter(o => o.paymentMethod === 'NEQUI').reduce((s, o) => s + o.total, 0);
  const serviceCharge = orders.reduce((s, o) => s + o.serviceCharge, 0);
  const totalSales = orders.reduce((s, o) => s + o.total, 0);
  const totalDiscounts = orders.reduce((s, o) => s + o.discount, 0);

  const expectedCash = shift.openingBalance + cashTotal;
  const cashDifference = closingBalance - expectedCash;

  const closed = await prisma.cashShift.update({
    where: { id: shift.id },
    data: {
      status: 'CLOSED',
      closedBy: req.user!.userId,
      closedAt: new Date(),
      closingBalance,
      expectedCash,
      cashDifference,
      cashTotal,
      cardTotal,
      transferTotal,
      nequiTotal,
      serviceCharge,
      totalSales,
      totalOrders: orders.length,
      cancelledOrders,
      totalDiscounts,
      notes: notes || shift.notes,
    },
    include: {
      opener: { select: { id: true, name: true } },
      closer: { select: { id: true, name: true } },
    },
  });

  await audit({
    action: 'SHIFT_CLOSED',
    userId: req.user!.userId,
    details: `Turno cerrado. Ventas: $${totalSales.toFixed(0)} | Diferencia caja: $${cashDifference.toFixed(0)}`,
    entity: 'shift',
    entityId: shift.id,
    metadata: { shiftId: shift.id, totalSales, expectedCash, closingBalance, cashDifference, totalOrders: orders.length },
    req,
  });

  try { getIO().emit('shift:closed', closed); } catch {}
  res.json({ success: true, data: closed });
}));

export default router;