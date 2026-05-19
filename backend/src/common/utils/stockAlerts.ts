import { prisma } from './prisma';
import { getIO } from '../../app';

export interface StockAlertResult {
  ingredientId: string;
  name: string;
  level: 'LOW' | 'OUT' | 'CRITICAL';
  stock: number;
  minStock: number;
  unit: string;
}

export async function checkAndEmitStockAlert(
  ingredientId: string,
  newStock: number,
  previousStock: number,
  tx?: any
): Promise<StockAlertResult | null> {
  const db = tx || prisma;
  const ingredient = await db.ingredient.findUnique({ where: { id: ingredientId } });
  if (!ingredient) return null;

  const wasFine = previousStock > ingredient.minStock;
  const isLow = newStock > 0 && newStock <= ingredient.minStock;
  const isOut = newStock <= 0;

  if (!wasFine && !isOut) return null;

  const level: 'LOW' | 'OUT' | 'CRITICAL' =
    isOut ? 'OUT'
    : newStock <= ingredient.minStock * 0.5 ? 'CRITICAL'
    : 'LOW';

  await db.inventoryAlert.create({
    data: {
      ingredientId,
      level,
      message: isOut
        ? `${ingredient.name} se agotó completamente`
        : `${ingredient.name} stock bajo: ${newStock.toFixed(2)} ${ingredient.unit} (mínimo: ${ingredient.minStock})`,
    },
  });

  const alert: StockAlertResult = {
    ingredientId,
    name: ingredient.name,
    level,
    stock: newStock,
    minStock: ingredient.minStock,
    unit: ingredient.unit,
  };

  try { getIO().emit('inventory:alert', { ...alert, timestamp: new Date().toISOString() }); } catch {}

  return alert;
}