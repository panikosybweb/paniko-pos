import { Router, Request, Response } from 'express';
import { prisma } from '../../common/utils/prisma';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { authenticate, authorize } from '../../common/middleware/auth';
import { UserRole } from '../../common/utils/enums';

const router = Router();

router.use(authenticate);
router.use(authorize(UserRole.ADMIN));

router.get('/dashboard', asyncHandler(async (_req: Request, res: Response) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);
  const monthAgo = new Date(today);
  monthAgo.setDate(monthAgo.getDate() - 30);

  const [
    todayOrders,
    todaySales,
    weekSales,
    monthSales,
    topProducts,
    activeOrders,
    recentActivity,
  ] = await Promise.all([
    prisma.order.count({ where: { createdAt: { gte: today } } }),
    prisma.order.aggregate({ where: { createdAt: { gte: today } }, _sum: { total: true } }),
    prisma.order.aggregate({ where: { createdAt: { gte: weekAgo } }, _sum: { total: true } }),
    prisma.order.aggregate({ where: { createdAt: { gte: monthAgo } }, _sum: { total: true } }),
    prisma.orderItem.groupBy({
      by: ['productId', 'productName'],
      _sum: { quantity: true, totalPrice: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: 10,
    }),
    prisma.order.count({ where: { status: { in: ['PENDING', 'PREPARING'] } } }),
    prisma.activity.findMany({
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
  ]);

  res.json({
    success: true,
    data: {
      todayOrders,
      todaySales: todaySales._sum.total || 0,
      weekSales: weekSales._sum.total || 0,
      monthSales: monthSales._sum.total || 0,
      averageTicket: todayOrders > 0 ? (todaySales._sum.total || 0) / todayOrders : 0,
      activeOrders,
      topProducts,
      recentActivity,
    },
  });
}));

router.get('/sales', asyncHandler(async (req: Request, res: Response) => {
  const { startDate, endDate } = req.query;
  const start = startDate ? new Date(startDate as string) : new Date(new Date().setDate(new Date().getDate() - 30));
  const end = endDate ? new Date(endDate as string) : new Date();
  end.setHours(23, 59, 59, 999);

  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: start, lte: end }, paymentStatus: 'PAID' },
    include: { items: true, payments: true },
    orderBy: { createdAt: 'asc' },
  });

  const totalSales = orders.reduce((sum, o) => sum + o.total, 0);
  const totalOrders = orders.length;
  const totalItems = orders.reduce((sum, o) => sum + o.items.reduce((s, i) => s + i.quantity, 0), 0);
  const avgTicket = totalOrders > 0 ? totalSales / totalOrders : 0;
  const paymentMethods = { CASH: 0, CARD: 0, TRANSFER: 0, NEQUI: 0 };
  const payMethodCounts = { CASH: 0, CARD: 0, TRANSFER: 0, NEQUI: 0 };
  orders.forEach((o) => {
    if (o.paymentMethod) {
      paymentMethods[o.paymentMethod] += o.total;
      payMethodCounts[o.paymentMethod]++;
    }
  });

  const dailySalesMap: Record<string, number> = {};
  orders.forEach((o) => {
    const key = o.createdAt.toISOString().split('T')[0];
    dailySalesMap[key] = (dailySalesMap[key] || 0) + o.total;
  });
  const dailySales: DailySale[] = Object.entries(dailySalesMap)
    .map(([date, total]) => ({ date, total, orders: orders.filter(o => o.createdAt.toISOString().split('T')[0] === date).length }))
    .sort((a, b) => a.date.localeCompare(b.date));

  res.json({
    success: true,
    data: {
      period: { start, end },
      totalSales,
      totalOrders,
      itemsSold: totalItems,
      averageTicket: avgTicket,
      paymentMethods: Object.entries(paymentMethods).map(([method, total]) => ({
        method,
        total,
        count: payMethodCounts[method as keyof typeof payMethodCounts],
      })),
      dailySales,
    },
  });
}));

interface DailySale {
  date: string;
  total: number;
  orders: number;
}

router.get('/products', asyncHandler(async (req: Request, res: Response) => {
  const { startDate, endDate } = req.query;
  const start = startDate ? new Date(startDate as string) : new Date(new Date().setDate(new Date().getDate() - 30));
  const end = endDate ? new Date(endDate as string) : new Date();
  end.setHours(23, 59, 59, 999);

  const items = await prisma.orderItem.groupBy({
    by: ['productId', 'productName'],
    _sum: { quantity: true, totalPrice: true },
    where: { order: { createdAt: { gte: start, lte: end }, paymentStatus: 'PAID' } },
    orderBy: { _sum: { quantity: 'desc' } },
  });

  const productIds = items.map(i => i.productId).filter(Boolean);
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, cost: true },
  });
  const costMap = new Map(products.map(p => [p.id, p.cost]));

  const totalSold = items.reduce((sum, i) => sum + (i._sum.quantity || 0), 0);

  res.json({
    success: true,
    data: {
      topProducts: items.map((i) => {
        const cost = costMap.get(i.productId) || 0;
        const totalPrice = i._sum.totalPrice || 0;
        const totalCost = cost * (i._sum.quantity || 0);
        const margin = totalPrice > 0 ? ((totalPrice - totalCost) / totalPrice * 100) : 0;
        return {
          id: i.productId,
          name: i.productName,
          quantity: i._sum.quantity || 0,
          total: totalPrice,
          margin: Math.round(margin * 100) / 100,
        };
      }),
      paymentMethods: [],
    },
  });
}));

router.get('/margin', asyncHandler(async (req: Request, res: Response) => {
  const { startDate, endDate } = req.query;
  const start = startDate ? new Date(startDate as string) : new Date(new Date().setDate(new Date().getDate() - 30));
  const end = endDate ? new Date(endDate as string) : new Date();
  end.setHours(23, 59, 59, 999);

  const items = await prisma.orderItem.groupBy({
    by: ['productId', 'productName'],
    _sum: { quantity: true, totalPrice: true },
    where: { order: { createdAt: { gte: start, lte: end }, paymentStatus: 'PAID' } },
  });

  const productIds = items.map(i => i.productId).filter(Boolean);
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, cost: true },
  });
  const costMap = new Map(products.map(p => [p.id, p.cost]));

  const withMargin = items.map(i => {
    const cost = costMap.get(i.productId) || 0;
    const totalPrice = i._sum.totalPrice || 0;
    const totalCost = cost * (i._sum.quantity || 0);
    const margin = totalPrice > 0 ? ((totalPrice - totalCost) / totalPrice * 100) : 0;
    return {
      id: i.productId,
      name: i.productName,
      quantity: i._sum.quantity || 0,
      totalRevenue: totalPrice,
      totalCost,
      margin: Math.round(margin * 100) / 100,
    };
  });

  withMargin.sort((a, b) => b.margin - a.margin);
  const best = withMargin.slice(0, 10);
  const worst = withMargin.slice(-10).reverse();

  res.json({
    success: true,
    data: {
      period: { start, end },
      bestMargin: best,
      worstMargin: worst,
    },
  });
}));

router.get('/monthly', asyncHandler(async (req: Request, res: Response) => {
  const { year, month } = req.query;
  const y = year ? parseInt(year as string) : new Date().getFullYear();
  const m = month ? parseInt(month as string) - 1 : new Date().getMonth();
  const start = new Date(y, m, 1);
  const end = new Date(y, m + 1, 0, 23, 59, 59, 999);

  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: start, lte: end }, paymentStatus: 'PAID' },
    include: { items: true },
  });

  const dailyMap: Record<string, { sales: number; orders: number }> = {};
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    dailyMap[d.toISOString().split('T')[0]] = { sales: 0, orders: 0 };
  }
  orders.forEach((o) => {
    const key = o.createdAt.toISOString().split('T')[0];
    if (dailyMap[key]) { dailyMap[key].sales += o.total; dailyMap[key].orders++; }
  });

  const totals = orders.reduce((acc, o) => {
    if (o.paymentMethod) acc.methods[o.paymentMethod as keyof typeof acc.methods] += o.total;
    acc.service += o.serviceCharge;
    acc.cardSurcharge += o.cardSurcharge;
    return acc;
  }, { methods: { CASH: 0, CARD: 0, TRANSFER: 0, NEQUI: 0 }, service: 0, cardSurcharge: 0 });

  const topProducts = await prisma.orderItem.groupBy({
    by: ['productId', 'productName'],
    _sum: { quantity: true, totalPrice: true },
    where: { order: { createdAt: { gte: start, lte: end }, paymentStatus: 'PAID' } },
    orderBy: { _sum: { quantity: 'desc' } },
    take: 10,
  });

  const productRevenue = await prisma.orderItem.groupBy({
    by: ['productId', 'productName'],
    _sum: { totalPrice: true },
    where: { order: { createdAt: { gte: start, lte: end }, paymentStatus: 'PAID' } },
    orderBy: { _sum: { totalPrice: 'desc' } },
    take: 10,
  });

  const totalSales = orders.reduce((s, o) => s + o.total, 0);
  const totalOrders = orders.length;
  const totalItems = orders.reduce((s, o) => s + o.items.reduce((ss, i) => ss + i.quantity, 0), 0);

  res.json({
    success: true,
    data: {
      period: { start, end },
      totalSales,
      totalOrders,
      totalItems,
      averageTicket: totalOrders > 0 ? totalSales / totalOrders : 0,
      daily: Object.entries(dailyMap).map(([date, v]) => ({ date, ...v })),
      topProducts: topProducts.map((p, i) => ({
        id: p.productId,
        name: p.productName,
        quantity: p._sum.quantity || 0,
        revenue: productRevenue[i]?._sum.totalPrice || 0,
      })),
      paymentMethods: Object.entries(totals.methods).map(([method, total]) => ({ method, total, count: orders.filter(o => o.paymentMethod === method).length })),
      serviceCharge: totals.service,
      cardSurcharge: totals.cardSurcharge,
    },
  });
}));

router.get('/daily-closes', asyncHandler(async (req: Request, res: Response) => {
  const { startDate, endDate, limit = 30 } = req.query;
  const start = startDate ? new Date(startDate as string) : new Date(new Date().setDate(new Date().getDate() - 60));
  const end = endDate ? new Date(endDate as string) : new Date();
  end.setHours(23, 59, 59, 999);

  const closes = await prisma.dailyClose.findMany({
    where: { date: { gte: start, lte: end } },
    include: {
      opener: { select: { id: true, name: true } },
      closer: { select: { id: true, name: true } },
    },
    orderBy: { date: 'desc' },
    take: parseInt(limit as string),
  });

  res.json({ success: true, data: closes });
}));

router.get('/audit', asyncHandler(async (req: Request, res: Response) => {
  const { action, entity, entityId, userId, startDate, endDate, limit = '100', page = '1' } = req.query;
  const take = Math.min(parseInt(limit as string), 500);
  const skip = (parseInt(page as string) - 1) * take;

  const where: any = {};
  if (action) where.action = { contains: action as string };
  if (entity) where.entity = entity;
  if (entityId) where.entityId = entityId;
  if (userId) where.userId = userId;
  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = new Date(startDate as string);
    if (endDate) where.createdAt.lte = new Date(endDate as string);
  }

  const [logs, total] = await Promise.all([
    prisma.activity.findMany({
      where, skip, take,
      include: { user: { select: { id: true, name: true, role: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.activity.count({ where }),
  ]);

  res.json({
    success: true,
    data: logs.map(l => ({
      ...l,
      metadata: l.metadata ? JSON.parse(l.metadata) : null,
    })),
    meta: { total, page: parseInt(page as string), limit: take, pages: Math.ceil(total / take) },
  });
}));

export default router;