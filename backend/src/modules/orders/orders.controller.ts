import { Request, Response } from 'express';
import { z } from 'zod';
import { ordersService } from './orders.service';
import { prisma } from '../../common/utils/prisma';
import { authenticate, authorize } from '../../common/middleware/auth';
import { AppError } from '../../common/errors/AppError';
import { UserRole } from '../../common/utils/enums';

const createOrderSchema = z.object({
  items: z.array(z.object({
    productId: z.string(),
    productName: z.string(),
    variantName: z.string().optional(),
    quantity: z.number().int().min(1),
    unitPrice: z.number(),
    notes: z.string().optional(),
    extras: z.array(z.object({ name: z.string(), price: z.number(), quantity: z.number().int().default(1) })).optional(),
  })),
  discount: z.number().min(0).default(0),
  serviceCharge: z.number().min(0).default(0),
  serviceChargePercentage: z.number().min(0).optional(),
  orderType: z.enum(['DINE_IN', 'TAKEAWAY', 'DELIVERY']).default('DINE_IN'),
  notes: z.string().optional(),
  customerId: z.string().optional(),
  deliveryId: z.string().optional(),
  tableId: z.string().optional(),
  paymentMethod: z.enum(['CASH', 'CARD', 'TRANSFER', 'NEQUI']).optional(),
  estimatedTime: z.number().int().optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(['PENDING', 'PREPARING', 'READY', 'DELIVERED', 'CANCELLED']),
  estimatedTime: z.number().int().optional(),
});

const payOrderSchema = z.object({
  method: z.enum(['CASH', 'CARD', 'TRANSFER', 'NEQUI']),
  amountReceived: z.number().min(0).optional(),
  serviceCharge: z.number().min(0).default(0),
  serviceChargePercentage: z.number().min(0).optional(),
  cardSurcharge: z.number().min(0).default(0),
  cardSurchargePercentage: z.number().min(0).optional(),
});

const closeSchema = z.object({ notes: z.string().optional() });

export async function getOrders(req: Request, res: Response) {
  const orders = await ordersService.getOrders({
    status: req.query.status as string,
    startDate: req.query.startDate as string,
    endDate: req.query.endDate as string,
    limit: req.query.limit as string,
  });
  res.json({ success: true, data: orders });
}

export async function getActiveOrders(req: Request, res: Response) {
  const orders = await ordersService.getActiveOrders();
  res.json({ success: true, data: orders });
}

export async function getReadyToPayOrders(req: Request, res: Response) {
  const orders = await ordersService.getReadyToPayOrders();
  res.json({ success: true, data: orders });
}

export async function getOrderById(req: Request, res: Response) {
  const order = await ordersService.getOrderById(req.params.id);
  if (!order) throw new AppError('Orden no encontrada', 404);
  res.json({ success: true, data: order });
}

export async function createOrder(req: Request, res: Response) {
  const data = createOrderSchema.parse(req.body);
  const order = await ordersService.createOrder({ ...data, userId: req.user!.userId }, req);
  res.status(201).json({ success: true, data: order });
}

export async function updateOrderStatus(req: Request, res: Response) {
  const { status, estimatedTime } = updateStatusSchema.parse(req.body);
  const order = await ordersService.updateOrderStatus(req.params.id, status, estimatedTime, req);
  res.json({ success: true, data: order });
}

export async function payOrder(req: Request, res: Response) {
  const data = payOrderSchema.parse(req.body);
  const result = await ordersService.payOrder(req.params.id, data, req);
  res.json({ success: true, data: result });
}

export async function getDailyCloseCurrent(req: Request, res: Response) {
  const close = await ordersService.getDailyCloseCurrent(req.user!.userId);
  res.json({ success: true, data: close });
}

export async function getDailyCloseSummary(req: Request, res: Response) {
  const summary = await ordersService.getDailyCloseSummary();
  res.json({ success: true, data: summary });
}

export async function closeDailyClose(req: Request, res: Response) {
  const { notes } = closeSchema.parse(req.body);
  const close = await ordersService.closeDailyClose(notes, req.user!.userId);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: today, lt: tomorrow }, paymentStatus: 'PAID' },
  });

  const cashTotal = orders.filter(o => o.paymentMethod === 'CASH').reduce((s, o) => s + o.total, 0);
  const expectedCash = (close as any).openingBalance + cashTotal;

  const hourlyBreakdown: Record<string, { sales: number; orders: number }> = {};
  orders.forEach(o => {
    const hour = new Date(o.createdAt).getHours().toString().padStart(2, '0') + ':00';
    if (!hourlyBreakdown[hour]) hourlyBreakdown[hour] = { sales: 0, orders: 0 };
    hourlyBreakdown[hour].sales += o.total;
    hourlyBreakdown[hour].orders += 1;
  });

  const [cancelledCount, cancelledTotal] = await Promise.all([
    prisma.order.count({ where: { createdAt: { gte: today, lt: tomorrow }, status: 'CANCELLED' } }),
    prisma.order.aggregate({
      where: { createdAt: { gte: today, lt: tomorrow }, status: 'CANCELLED' },
      _sum: { total: true },
    }),
  ]);

  const serviceChargeTotal = orders.reduce((s, o) => s + o.serviceCharge, 0);

  res.json({
    success: true,
    data: {
      ...close,
      expectedCash,
      breakdown: hourlyBreakdown,
      ordenesAnuladas: { count: cancelledCount, total: cancelledTotal._sum.total || 0 },
      propinaTotal: serviceChargeTotal,
    },
  });
}

export async function getTodayStats(req: Request, res: Response) {
  const stats = await ordersService.getTodayStats();
  res.json({ success: true, data: stats });
}

export async function getPeriodStats(req: Request, res: Response) {
  const { days = '7' } = req.query;
  const stats = await ordersService.getPeriodStats(parseInt(days as string));
  res.json({ success: true, data: stats });
}