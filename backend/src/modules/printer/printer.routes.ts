import { Router, Request, Response } from 'express';
import { asyncHandler } from '../../common/utils/asyncHandler';
import { authenticate, authorize } from '../../common/middleware/auth';
import { UserRole } from '../../common/utils/enums';
import { printReceipt, openCashDrawer, printAndOpenDrawer } from '../../common/utils/printer';

const router = Router();

router.use(authenticate);

router.post('/print-ticket', asyncHandler(async (req: Request, res: Response) => {
  const { orderId, orderType, items, subtotal, serviceCharge, cardSurcharge, discount, total, paymentMethod, amountReceived, change, date, time, customerName, customerPhone, notes } = req.body;

  if (!items || !Array.isArray(items) || items.length === 0) {
    res.status(400).json({ success: false, error: 'Items requeridos' });
    return;
  }

  const result = await printReceipt({
    orderNumber: orderId || '000000',
    orderType: orderType || 'DINE_IN',
    items,
    subtotal: subtotal || 0,
    serviceCharge: serviceCharge || 0,
    cardSurcharge: cardSurcharge || 0,
    discount: discount || 0,
    total: total || 0,
    paymentMethod: paymentMethod || 'CASH',
    amountReceived,
    change,
    date: date || new Date().toLocaleDateString('es-CO'),
    time: time || new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
    customerName,
    customerPhone,
    notes,
  });

  res.json(result);
}));

router.post('/open-drawer', asyncHandler(async (_req: Request, res: Response) => {
  const result = await openCashDrawer();
  res.json(result);
}));

router.post('/print-and-open', asyncHandler(async (req: Request, res: Response) => {
  const { orderId, orderType, items, subtotal, serviceCharge, cardSurcharge, discount, total, paymentMethod, amountReceived, change, date, time, customerName, customerPhone, notes } = req.body;

  const result = await printAndOpenDrawer({
    orderNumber: orderId || '000000',
    orderType: orderType || 'DINE_IN',
    items,
    subtotal: subtotal || 0,
    serviceCharge: serviceCharge || 0,
    cardSurcharge: cardSurcharge || 0,
    discount: discount || 0,
    total: total || 0,
    paymentMethod: paymentMethod || 'CASH',
    amountReceived,
    change,
    date: date || new Date().toLocaleDateString('es-CO'),
    time: time || new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
    customerName,
    customerPhone,
    notes,
  });

  res.json(result);
}));

router.get('/printer-status', asyncHandler(async (_req: Request, res: Response) => {
  const { connectPrinter } = await import('../../common/utils/printer');
  const connected = await connectPrinter();
  res.json({ success: true, printerConnected: connected });
}));

export default router;