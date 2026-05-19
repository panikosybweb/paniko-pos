export const UserRole = {
  ADMIN: 'ADMIN',
  CASHIER: 'CASHIER',
  KITCHEN: 'KITCHEN',
  DELIVERY: 'DELIVERY',
} as const;
export type UserRole = typeof UserRole[keyof typeof UserRole];

export const OrderStatus = {
  PENDING: 'PENDING',
  PREPARING: 'PREPARING',
  READY: 'READY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
} as const;
export type OrderStatus = typeof OrderStatus[keyof typeof OrderStatus];

export const OrderType = {
  DINE_IN: 'DINE_IN',
  TAKEAWAY: 'TAKEAWAY',
  DELIVERY: 'DELIVERY',
} as const;
export type OrderType = typeof OrderType[keyof typeof OrderType];

export const PaymentMethod = {
  CASH: 'CASH',
  CARD: 'CARD',
  TRANSFER: 'TRANSFER',
  NEQUI: 'NEQUI',
} as const;
export type PaymentMethod = typeof PaymentMethod[keyof typeof PaymentMethod];

export const PaymentStatus = {
  PENDING: 'PENDING',
  PAID: 'PAID',
  REFUNDED: 'REFUNDED',
} as const;
export type PaymentStatus = typeof PaymentStatus[keyof typeof PaymentStatus];

export const TableStatus = {
  FREE: 'FREE',
  OCCUPIED: 'OCCUPIED',
  WAITING_BILL: 'WAITING_BILL',
  RESERVED: 'RESERVED',
} as const;
export type TableStatus = typeof TableStatus[keyof typeof TableStatus];

export const ShiftStatus = {
  OPEN: 'OPEN',
  CLOSED: 'CLOSED',
} as const;
export type ShiftStatus = typeof ShiftStatus[keyof typeof ShiftStatus];

export const InventoryMovementType = {
  IN: 'IN',
  OUT: 'OUT',
  ADJUSTMENT: 'ADJUSTMENT',
  PURCHASE: 'PURCHASE',
  LOSS: 'LOSS',
  CORRECTION: 'CORRECTION',
} as const;
export type InventoryMovementType = typeof InventoryMovementType[keyof typeof InventoryMovementType];

export const AlertLevel = {
  LOW: 'LOW',
  OUT: 'OUT',
  CRITICAL: 'CRITICAL',
} as const;
export type AlertLevel = typeof AlertLevel[keyof typeof AlertLevel];

export namespace Prisma {
  export type OrderWhereInput = Record<string, any>;
  export type OrderUpdateInput = Record<string, any>;
}