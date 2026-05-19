import { ordersRepository, CreateOrderData } from './orders.repository';
import { prisma } from '../../common/utils/prisma';
import { checkAndEmitStockAlert } from '../../common/utils/stockAlerts';
import { audit } from '../../common/utils/audit';
import { getIO } from '../../app';
import { printAndOpenDrawer, openCashDrawer } from '../../common/utils/printer';
import { UserRole } from '../../common/utils/enums';

function triggerBackup() {
  const { exec } = require('child_process');
  const script = process.platform === 'win32'
    ? 'C:\\paniko\\scripts\\backup-shutdown.bat'
    : '/opt/paniko/scripts/backup-shutdown.sh';
  exec(`"${script}"`, () => {});
}

export interface ProductAvailability {
  productId: string;
  productName: string;
  hasStock: boolean;
  warnings: string[];
}

class OrdersService {
  async getOrders(filters: { status?: string; startDate?: string; endDate?: string; limit?: string }) {
    return ordersRepository.findAll({
      status: filters.status as any,
      startDate: filters.startDate,
      endDate: filters.endDate,
      limit: filters.limit ? parseInt(filters.limit) : undefined,
    });
  }

  async getActiveOrders() {
    return ordersRepository.findActive();
  }

  async getReadyToPayOrders() {
    return ordersRepository.findReadyToPay();
  }

  async getOrderById(id: string) {
    return ordersRepository.findById(id);
  }

  async checkProductAvailability(items: CreateOrderData['items']) {
    const warnings: string[] = [];
    for (const item of items) {
      const product = await prisma.product.findUnique({
        where: { id: item.productId },
        include: { recipes: { where: { active: true }, include: { ingredient: true } } },
      });

      if (product) {
        for (const recipe of product.recipes) {
          const required = recipe.quantity * item.quantity;
          if (recipe.ingredient.stock < required) {
            warnings.push(`${product.name}: stock bajo de ${recipe.ingredient.name} (disponible: ${recipe.ingredient.stock})`);
          }
        }
      }
    }
    return warnings;
  }

  async calculateOrderTotal(items: CreateOrderData['items'], discount: number, serviceCharge: number) {
    const itemsSubtotal = items.reduce((sum, item) => {
      const extrasTotal = (item.extras || []).reduce((eSum, e) => eSum + e.price * e.quantity, 0);
      return sum + (item.unitPrice + extrasTotal) * item.quantity;
    }, 0);
    return Math.max(0, itemsSubtotal - discount + serviceCharge);
  }

  async createOrder(data: CreateOrderData, req?: any) {
    const warnings = await this.checkProductAvailability(data.items);
    const itemsSubtotal = data.items.reduce((sum, item) => {
      const extrasTotal = (item.extras || []).reduce((eSum, e) => eSum + e.price * e.quantity, 0);
      return sum + (item.unitPrice + extrasTotal) * item.quantity;
    }, 0);
    const total = Math.max(0, itemsSubtotal - (data.discount || 0) + (data.serviceCharge || 0));

    const activeShift = await prisma.cashShift.findFirst({ where: { status: 'OPEN' } });

    const orderData = {
      ...data,
      shiftId: activeShift?.id || null,
    };

    const order = await ordersRepository.create(orderData);

    if (data.customerId) {
      await prisma.customer.update({
        where: { id: data.customerId },
        data: { visits: { increment: 1 }, totalSpent: { increment: total } },
      });
    }

    await audit({
      action: 'ORDER_CREATED',
      userId: data.userId,
      details: `Orden #${order.id.slice(-6)} creada - $${total.toFixed(0)} - ${data.orderType || 'DINE_IN'}`,
      entity: 'order',
      entityId: order.id,
      metadata: { total, orderType: data.orderType, itemCount: data.items.length, discount: data.discount },
      req,
    });

    try { getIO().emit('order:new', order); } catch {}

    return { ...order, warnings: warnings.length > 0 ? warnings : undefined };
  }

  async updateOrderStatus(id: string, status: string, estimatedTime?: number, req?: any) {
    const order = await ordersRepository.updateStatus(id, status as any, estimatedTime);

    try { getIO().emit('order:status', order); } catch {}

    if (req) {
      await audit({
        action: 'ORDER_STATUS_CHANGED',
        userId: (req as any).user?.userId,
        details: `Orden #${id.slice(-6)} -> ${status}`,
        entity: 'order',
        entityId: id,
        metadata: { previousStatus: order.status, newStatus: status },
        req,
      });
    }

    return order;
  }

  async payOrder(id: string, paymentData: {
    method: 'CASH' | 'CARD' | 'TRANSFER' | 'NEQUI';
    amountReceived?: number;
    serviceCharge: number;
    serviceChargePercentage?: number;
    cardSurcharge: number;
    cardSurchargePercentage?: number;
  }, req?: any) {
    const order = await ordersRepository.findById(id);
    if (!order) throw new Error('Orden no encontrada');
    if (order.status !== 'READY') throw new Error('La orden debe estar lista para cobrar');
    if (order.paymentStatus === 'PAID') throw new Error('La orden ya fue pagada');

    const finalTotal = order.subtotal - order.discount + paymentData.serviceCharge + paymentData.cardSurcharge;
    const deductions = await this.deductIngredientsForOrder(id, (req as any).user?.userId);

    const activeShift = await prisma.cashShift.findFirst({ where: { status: 'OPEN' } });

    const updated = await ordersRepository.pay(id, {
      ...paymentData,
      total: finalTotal,
      shiftId: activeShift?.id || null,
    });

    const change = paymentData.method === 'CASH' && paymentData.amountReceived
      ? Math.max(0, paymentData.amountReceived - finalTotal)
      : 0;

    await audit({
      action: 'ORDER_PAID',
      userId: (req as any).user?.userId,
      details: `Orden #${id.slice(-6)} cobrada $${finalTotal.toFixed(0)} - ${paymentData.method}`,
      entity: 'order',
      entityId: id,
      metadata: { method: paymentData.method, finalTotal, change, amountReceived: paymentData.amountReceived },
      req,
    });

    try { getIO().emit('order:status', updated); } catch {}
    try { triggerBackup(); } catch {}

    return { ...updated, change, deductions: deductions.length > 0 ? deductions : undefined };
  }

  async deductIngredientsForOrder(orderId: string, userId: string) {
    const items = await prisma.orderItem.findMany({
      where: { orderId },
      include: {
        product: {
          include: {
            recipes: { where: { active: true }, include: { ingredient: true } },
          },
        },
      },
    });

    const totals = new Map<string, { ingredient: any; needed: number }>();
    for (const item of items) {
      for (const recipe of item.product.recipes) {
        const needed = recipe.quantity * item.quantity;
        const prev = totals.get(recipe.ingredientId);
        if (prev) prev.needed += needed;
        else totals.set(recipe.ingredientId, { ingredient: recipe.ingredient, needed });
      }
    }

    const result: any[] = [];

    await prisma.$transaction(async (tx: any) => {
      for (const [ingredientId, { ingredient, needed }] of totals) {
        const newStock = Math.max(0, ingredient.stock - needed);

        await tx.ingredient.update({
          where: { id: ingredientId },
          data: { stock: { decrement: needed } },
        });

        await tx.inventoryMovement.create({
          data: {
            type: 'OUT',
            quantity: needed,
            previousStock: ingredient.stock,
            newStock,
            description: `Venta orden ${orderId.slice(-6)}`,
            ingredientId,
            userId,
          },
        });

        await checkAndEmitStockAlert(ingredientId, newStock, ingredient.stock, tx);

        result.push({ ingredientId, name: ingredient.name, needed });
      }
    });

    return result;
  }

  async getDailyCloseCurrent(userId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let close = await prisma.dailyClose.findFirst({
      where: { date: { gte: today }, closedAt: null },
      include: { opener: { select: { id: true, name: true } } },
    });

    if (!close) {
      close = await prisma.dailyClose.create({
        data: { openedBy: userId, date: today },
        include: { opener: { select: { id: true, name: true } } },
      });
    }

    return close;
  }

  async getDailyCloseSummary() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const orders = await ordersRepository.findPaidOrdersByDate(today, tomorrow);

    const summary = { CASH: 0, CARD: 0, TRANSFER: 0, NEQUI: 0 };
    let serviceTotal = 0;
    let totalSales = 0;
    let totalOrders = 0;

    orders.forEach((o) => {
      if (o.paymentMethod) {
        summary[o.paymentMethod as keyof typeof summary] += o.total;
      }
      serviceTotal += o.serviceCharge;
      totalSales += o.total;
      totalOrders++;
    });

    return { summary, serviceTotal, totalSales, totalOrders, paymentMethods: summary };
  }

  async closeDailyClose(notes: string | undefined, userId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const close = await prisma.dailyClose.findFirst({
      where: { date: { gte: today }, closedAt: null },
    });
    if (!close) throw new Error('No hay cierre abierto');

    const orders = await ordersRepository.findPaidOrdersByDate(today, tomorrow);
    const cancelledOrders = await prisma.order.count({
      where: { createdAt: { gte: today, lt: tomorrow }, status: 'CANCELLED' },
    });

    const cashTotal = orders.filter(o => o.paymentMethod === 'CASH').reduce((s, o) => s + o.total, 0);
    const cardTotal = orders.filter(o => o.paymentMethod === 'CARD').reduce((s, o) => s + o.total, 0);
    const transferTotal = orders.filter(o => o.paymentMethod === 'TRANSFER').reduce((s, o) => s + o.total, 0);
    const nequiTotal = orders.filter(o => o.paymentMethod === 'NEQUI').reduce((s, o) => s + o.total, 0);
    const serviceChargeTotal = orders.reduce((s, o) => s + o.serviceCharge, 0);
    const totalDiscounts = orders.reduce((s, o) => s + o.discount, 0);
    const totalSales = orders.reduce((s, o) => s + o.total, 0);

    const hourlyBreakdown: Record<string, { sales: number; orders: number }> = {};
    orders.forEach(o => {
      const hour = new Date(o.createdAt).getHours().toString().padStart(2, '0') + ':00';
      if (!hourlyBreakdown[hour]) hourlyBreakdown[hour] = { sales: 0, orders: 0 };
      hourlyBreakdown[hour].sales += o.total;
      hourlyBreakdown[hour].orders += 1;
    });

    return prisma.dailyClose.update({
      where: { id: close.id },
      data: {
        cashTotal,
        cardTotal,
        transferTotal,
        nequiTotal,
        serviceChargeTotal,
        totalSales,
        totalOrders: orders.length,
        closedAt: new Date(),
        closedBy: userId,
        notes: notes || null,
      },
      include: {
        opener: { select: { id: true, name: true } },
        closer: { select: { id: true, name: true } },
      },
    });
  }

  async getTodayStats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const { orders, totalOrders, totalSales, totalItems } = await ordersRepository.getTodayStats(today, tomorrow);

    const paymentBreakdown = { CASH: 0, CARD: 0, TRANSFER: 0, NEQUI: 0 };
    orders.forEach((o) => {
      if (o.paymentMethod && o.paymentStatus === 'PAID') {
        paymentBreakdown[o.paymentMethod as keyof typeof paymentBreakdown] += o.total;
      }
    });

    const statusCounts = { PENDING: 0, PREPARING: 0, READY: 0, DELIVERED: 0, CANCELLED: 0 };
    orders.forEach((o) => { statusCounts[o.status as keyof typeof statusCounts]++; });

    const serviceTotal = orders.reduce((s, o) => s + o.serviceCharge, 0);

    return {
      totalOrders,
      totalSales: totalSales._sum.total || 0,
      totalItems: totalItems._sum.quantity || 0,
      averageTicket: totalOrders > 0 ? (totalSales._sum.total || 0) / totalOrders : 0,
      paymentBreakdown,
      statusCounts,
      serviceTotal,
    };
  }

  async getPeriodStats(days: number) {
    const numDays = parseInt(String(days));
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - numDays);
    startDate.setHours(0, 0, 0, 0);

    const orders = await ordersRepository.getPeriodOrders(startDate, numDays);

    const dailyStats: Record<string, { sales: number; orders: number }> = {};
    for (let i = 0; i < numDays; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);
      const key = date.toISOString().split('T')[0];
      dailyStats[key] = { sales: 0, orders: 0 };
    }

    orders.forEach((o) => {
      const key = o.createdAt.toISOString().split('T')[0];
      if (dailyStats[key]) {
        dailyStats[key].sales += o.total;
        dailyStats[key].orders += 1;
      }
    });

    return dailyStats;
  }
}

export const ordersService = new OrdersService();