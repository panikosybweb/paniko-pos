import { writeFileSync, unlinkSync } from 'fs';
import { execSync } from 'child_process';

const PRINTER_NAME = 'CITIZEN CT-S310II';
const TEMP_FILE = 'C:\\paniko\\backend\\print_temp.txt';

let isPrinting = false;
let isDrawerOpening = false;

const ESC = '\x1B';
const GS = '\x1D';
const WIDTH = 32;

function buildReceiptText(data: {
  orderNumber: string;
  items: Array<{
    name: string;
    quantity: number;
    unitPrice: number;
    variantName?: string;
    extras?: Array<{ name: string; price: number; quantity?: number }>;
    notes?: string;
  }>;
  subtotal: number;
  serviceCharge: number;
  cardSurcharge: number;
  discount: number;
  total: number;
  paymentMethod: string;
  amountReceived?: number;
  change?: number;
  date: string;
  time: string;
  customerName?: string;
  customerPhone?: string;
  notes?: string;
  orderType: string;
}): Buffer {
  const fmt = (n: number) => '$' + Math.round(n).toLocaleString('es-CO').slice(0, 10);

  const orderTypeLabel: Record<string, string> = {
    DINE_IN: 'Comer aqui',
    TAKEAWAY: 'Para llevar',
    DELIVERY: 'Domicilio',
  };

  const payMethodLabel: Record<string, string> = {
    CASH: 'Efectivo',
    CARD: 'Tarjeta',
    TRANSFER: 'Transf',
    NEQUI: 'Nequi',
  };

  const line = (left: string, right: string): string => {
    const l = left.slice(0, 16);
    const r = right.slice(0, 12);
    return l.padEnd(WIDTH - r.length, ' ').slice(0, WIDTH) + r;
  };

  const center = (text: string): string => {
    const t = text.slice(0, WIDTH);
    const spaces = Math.max(0, Math.floor((WIDTH - t.length) / 2));
    return ' '.repeat(spaces) + t;
  };

  const sep = '================================';

  let out = '';

  out += ESC + '@';
  out += ESC + 'a' + '\x01';
  out += sep + '\n';
  out += center('PANIKO') + '\n';
  out += center('Sandwich y Boneless') + '\n';
  out += ESC + 'a' + '\x00';

  out += sep + '\n';
  out += `#${data.orderNumber.slice(-6)}  ${data.date}\n`;
  out += `${orderTypeLabel[data.orderType] || data.orderType} | ${payMethodLabel[data.paymentMethod] || data.paymentMethod}\n`;
  out += sep + '\n';

  for (const item of data.items) {
    const lineTotal = item.unitPrice * item.quantity + (item.extras || []).reduce((s, e) => s + e.price * (e.quantity || 1), 0);
    const name = item.name.slice(0, 24);
    out += `${item.quantity}x ${name}\n`;
    out += ' '.repeat(23) + fmt(lineTotal) + '\n';

    if (item.variantName) {
      out += `   (${item.variantName.slice(0, 18)})\n`;
    }
    if (item.notes) {
      out += `   *${item.notes.slice(0, 24)}\n`;
    }
  }

  out += sep + '\n';
  out += line('Subtotal:', fmt(data.subtotal)) + '\n';
  if (data.discount > 0) out += line('Descuento:', '-' + fmt(data.discount)) + '\n';
  if (data.serviceCharge > 0) out += line('Servicio:', fmt(data.serviceCharge)) + '\n';
  if (data.cardSurcharge > 0) out += line('Recargo:', fmt(data.cardSurcharge)) + '\n';
  out += sep + '\n';
  out += line('TOTAL:', fmt(data.total)) + '\n';
  if (data.amountReceived && data.amountReceived > 0) out += line('Recibido:', fmt(data.amountReceived)) + '\n';
  if (data.change && data.change > 0) out += line('Cambio:', fmt(data.change)) + '\n';
  out += sep + '\n';

  out += ESC + 'a' + '\x01';
  out += center('GRACIAS POR SU VISITA!') + '\n';
  out += ESC + 'a' + '\x00';

  out += '\n';
  out += GS + 'V' + '\x00';

  return Buffer.from(out, 'latin1');
}

export async function printReceipt(data: {
  orderNumber: string;
  items: Array<{
    name: string;
    quantity: number;
    unitPrice: number;
    variantName?: string;
    extras?: Array<{ name: string; price: number; quantity?: number }>;
    notes?: string;
  }>;
  subtotal: number;
  serviceCharge: number;
  cardSurcharge: number;
  discount: number;
  total: number;
  paymentMethod: string;
  amountReceived?: number;
  change?: number;
  date: string;
  time: string;
  customerName?: string;
  customerPhone?: string;
  notes?: string;
  orderType: string;
}): Promise<{ success: boolean; error?: string }> {
  if (isPrinting) {
    return { success: false, error: 'Impresora ocupada' };
  }
  try {
    isPrinting = true;
    const buffer = buildReceiptText(data);
    writeFileSync(TEMP_FILE, buffer);

    execSync(`powershell -Command "Get-Content '${TEMP_FILE}' -Encoding Byte | Out-Printer -Name '${PRINTER_NAME}'"`, { stdio: 'ignore' });

    try { unlinkSync(TEMP_FILE); } catch {}
    return { success: true };
  } catch (error: any) {
    console.log('[Printer] Print error:', error?.message || error);
    try { unlinkSync(TEMP_FILE); } catch {}
    return { success: false, error: error?.message || 'Error al imprimir' };
  } finally {
    isPrinting = false;
  }
}

export async function openCashDrawer(): Promise<{ success: boolean; error?: string }> {
  if (isDrawerOpening) {
    return { success: false, error: 'Cajón ya abierto' };
  }
  try {
    isDrawerOpening = true;
    const kick = Buffer.from([0x1B, 0x70, 0x00, 0x19, 0xFA]);
    writeFileSync(TEMP_FILE, kick);
    execSync(`powershell -Command "Get-Content '${TEMP_FILE}' -Encoding Byte | Out-Printer -Name '${PRINTER_NAME}'"`, { stdio: 'ignore' });
    try { unlinkSync(TEMP_FILE); } catch {}
    return { success: true };
  } catch (error: any) {
    console.log('[Printer] Cash drawer error:', error?.message || error);
    try { unlinkSync(TEMP_FILE); } catch {}
    return { success: false, error: error?.message || 'Error al abrir caja' };
  } finally {
    isDrawerOpening = false;
  }
}

export async function printAndOpenDrawer(data: Parameters<typeof printReceipt>[0]): Promise<{ success: boolean; error?: string }> {
  const printResult = await printReceipt(data);
  if (printResult.success) {
    await openCashDrawer();
  }
  return printResult;
}

export async function connectPrinter(): Promise<boolean> {
  try {
    execSync(`powershell -Command "Get-Printer -Name '${PRINTER_NAME}'"`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}