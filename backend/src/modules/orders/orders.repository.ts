/// <reference types="../../node_modules/.prisma/client" />
import { prisma } from '../../common/utils/prisma';
import { OrderStatus, PaymentStatus, OrderType } from '../../common/utils/enums';

const { Prisma } = require('.prisma/client');

export interface CreateOrderData {
  items: {
    productId: string;
    productName: string;
    variantName?: string;
    quantity: number;
    unitPrice: number;
    notes?: string;
    extras?: { name: string; price: number; quantity: number }[];
  }[];
  discount?: number;
  serviceCharge?: number;
  serviceChargePercentage?: number;
  orderType?: OrderType;
  notes?: string;
  customerId?: string;
  deliveryId?: string;
  tableId?: string;
  paymentMethod?: 'CASH' | 'CARD' | 'TRANSFER' | 'NEQUI';
  estimatedTime?: number;
  userId: string;
  shiftId?: string | null;
}

export interface OrderFilters {
  status?: OrderStatus;
  startDate?: string;
  endDate?: string;
  limit?: number;
}

class OrdersRepository {
  async findAll(filters: OrderFilters) {
    const where: any = {};
    if (filters.status) where.status = filters.status;
    if (filters.startDate || filters.endDate) {
      where.createdAt = {};
      if (filters.startDate) where.createdAt.gte = new Date(filters.startDate);
      if (filters.endDate) where.createdAt.lte = new Date(filters.endDate);
    }

    return prisma.order.findMany({
      where,
      include: {
        items: { include: { extras: true } },
        payments: true,
        user: { select: { id: true, name: true } },
        customer: true,
        delivery: true,
      },
      orderBy: { createdAt: 'desc' },
      take: filters.limit || 50,
    });
  }

  async findActive() {
    return prisma.order.findMany({
      where: { status: { in: ['PENDING', 'PREPARING'] } },
      include: {
        items: { include: { extras: true } },
        user: { select: { id: true, name: true } },
        customer: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async findReadyToPay() {
    return prisma.order.findMany({
      where: { status: 'READY', paymentStatus: 'PENDING' },
      include: {
        items: { include: { extras: true } },
        user: { select: { id: true, name: true } },
        customer: true,
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findById(id: string) {
    return prisma.order.findUnique({
      where: { id },
      include: {
        items: { include: { extras: true } },
        payments: true,
        user: { select: { id: true, name: true } },
        customer: true,
        delivery: true,
      },
    });
  }

  async create(data: CreateOrderData) {
    const itemsSubtotal = data.items.reduce((sum, item) => {
      const extrasTotal = (item.extras || []).reduce((eSum, e) => eSum + e.price * e.quantity, 0);
      return sum + (item.unitPrice + extrasTotal) * item.quantity;
    }, 0);
    const total = Math.max(0, itemsSubtotal - (data.discount || 0) + (data.serviceCharge || 0));

    return prisma.order.create({
      data: {
        subtotal: itemsSubtotal,
        discount: data.discount || 0,
        serviceCharge: data.serviceCharge || 0,
        serviceChargePercentage: data.serviceChargePercentage,
        orderType: data.orderType || 'DINE_IN',
        total,
        notes: data.notes,
        customerId: data.customerId,
        deliveryId: data.deliveryId,
        tableId: data.tableId,
        paymentMethod: data.paymentMethod,
        estimatedTime: data.estimatedTime,
        userId: data.userId,
        shiftId: data.shiftId,
        status: 'PENDING',
        items: {
          create: data.items.map((item) => ({
            productId: item.productId,
            productName: item.productName,
            variantName: item.variantName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            totalPrice: (item.unitPrice + (item.extras || []).reduce((s, e) => s + e.price * e.quantity, 0)) * item.quantity,
            notes: item.notes,
            extras: item.extras ? { create: item.extras } : undefined,
          })),
        },
      },
      include: {
        items: { include: { extras: true } },
        user: { select: { id: true, name: true } },
        customer: true,
      },
    });
  }

  async updateStatus(id: string, status: OrderStatus, estimatedTime?: number) {
    const data: any = { status };
    if (estimatedTime !== undefined) data.estimatedTime = estimatedTime;
    if (status === 'DELIVERED') data.paidAt = new Date();

    return prisma.order.update({
      where: { id },
      data,
      include: { items: { include: { extras: true } }, customer: true },
    });
  }

  async pay(id: string, paymentData: {
    method: 'CASH' | 'CARD' | 'TRANSFER' | 'NEQUI';
    amountReceived?: number;
    serviceCharge: number;
    serviceChargePercentage?: number;
    cardSurcharge: number;
    cardSurchargePercentage?: number;
    total: number;
    shiftId?: string | null;
  }) {
    return prisma.$transaction(async (tx) => {
      await tx.payment.create({
        data: {
          orderId: id,
          method: paymentData.method,
          amount: paymentData.total,
          status: 'PAID',
        },
      });

      return tx.order.update({
        where: { id },
        data: {
          paymentMethod: paymentData.method,
          paymentStatus: 'PAID',
          serviceCharge: paymentData.serviceCharge,
          serviceChargePercentage: paymentData.serviceChargePercentage,
          cardSurcharge: paymentData.cardSurcharge,
          cardSurchargePercentage: paymentData.cardSurchargePercentage,
          total: paymentData.total,
          status: 'DELIVERED',
          paidAt: new Date(),
          shiftId: paymentData.shiftId,
        },
        include: { items: { include: { extras: true } }, customer: true },
      });
    });
  }

  async findPaidOrdersByDate(start: Date, end: Date) {
    return prisma.order.findMany({
      where: { createdAt: { gte: start, lt: end }, paymentStatus: 'PAID' },
    });
  }

  async countCancelledOrders(shiftId: string) {
    return prisma.order.count({ where: { shiftId, status: 'CANCELLED' } });
  }

  async getTodayStats(today: Date, tomorrow: Date) {
    const [orders, totalOrders, totalSales, totalItems] = await Promise.all([
      prisma.order.findMany({
        where: { createdAt: { gte: today, lt: tomorrow } },
        include: { items: true },
      }),
      prisma.order.count({ where: { createdAt: { gte: today, lt: tomorrow } } }),
      prisma.order.aggregate({ where: { createdAt: { gte: today, lt: tomorrow } }, _sum: { total: true } }),
      prisma.orderItem.aggregate({ where: { order: { createdAt: { gte: today, lt: tomorrow } } }, _sum: { quantity: true } }),
    ]);
    return { orders, totalOrders, totalSales, totalItems };
  }

  async getPeriodOrders(startDate: Date, numDays: number) {
    return prisma.order.findMany({
      where: { createdAt: { gte: startDate } },
      orderBy: { createdAt: 'asc' },
    });
  }
}

export const ordersRepository = new OrdersRepository();