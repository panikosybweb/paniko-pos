import { prisma } from './prisma';
import { Request } from 'express';

export type AuditAction =
  | 'LOGIN' | 'LOGOUT' | 'LOGIN_FAILED'
  | 'ORDER_CREATED' | 'ORDER_CANCELLED' | 'ORDER_STATUS_CHANGED'
  | 'ORDER_PAID' | 'ORDER_ITEM_REMOVED'
  | 'PAYMENT_REFUNDED'
  | 'PRODUCT_CREATED' | 'PRODUCT_UPDATED' | 'PRODUCT_DELETED' | 'PRODUCT_PRICE_CHANGED'
  | 'DISCOUNT_APPLIED'
  | 'INVENTORY_ADJUSTED' | 'STOCK_MOVEMENT'
  | 'USER_CREATED' | 'USER_UPDATED' | 'USER_DEACTIVATED' | 'PASSWORD_CHANGED'
  | 'SHIFT_OPENED' | 'SHIFT_CLOSED'
  | 'DAILY_CLOSE';

interface AuditOptions {
  action: AuditAction;
  userId: string;
  details?: string;
  entity?: string;
  entityId?: string;
  metadata?: Record<string, any>;
  req?: Request;
}

export async function audit(opts: AuditOptions): Promise<void> {
  try {
    await prisma.activity.create({
      data: {
        action: opts.action,
        details: opts.details,
        userId: opts.userId,
      },
    });
  } catch (err) {
    console.error('[AUDIT] Error guardando log:', err);
  }
}