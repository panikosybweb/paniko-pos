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
  const fmt = (n: number) => Math.round(n).toLocaleString('es-CO');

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

  const WIDTH = 32;
  const sep = '================================';

  const line = (left: string, right: string): string => {
    const l = left.slice(0, 16);
    const r = right.slice(0, 12);
    return l.padEnd(WIDTH - r.length, ' ') + r;
  };

  const center = (text: string): string => {
    const t = text.slice(0, WIDTH);
    const spaces = Math.max(0, Math.floor((WIDTH - t.length) / 2));
    return ' '.repeat(spaces) + t;
  };

  let out = '';

  // Reset printer and set centered alignment for header
  out += ESC + '@';
  out += ESC + 'a' + '\x01';
  out += sep + '\n';
  out += center('PANIKO') + '\n';
  out += center('Sandwich y Boneless') + '\n';
  out += ESC + 'a' + '\x00';

  out += sep + '\n';
  out += `#${data.orderNumber.slice(-6)}  ${data.date} ${data.time}\n`;
  out += `${orderTypeLabel[data.orderType] || data.orderType} | ${payMethodLabel[data.paymentMethod] || data.paymentMethod}\n`;
  out += sep + '\n';

  // Products - single line format: "2x Producto........$45,000"
  for (const item of data.items) {
    const lineTotal = item.unitPrice * item.quantity + (item.extras || []).reduce((s, e) => s + e.price * (e.quantity || 1), 0);
    const name = item.name.slice(0, 18);
    const qty = `${item.quantity}x`;
    const priceStr = `$${fmt(lineTotal)}`;
    const availableSpace = WIDTH - qty.length - 1 - priceStr.length;
    const dotsCount = Math.max(1, availableSpace - name.length);
    const dottedLine = name + '.'.repeat(dotsCount);
    out += qty + ' ' + dottedLine.slice(0, availableSpace) + priceStr + '\n';

    if (item.variantName) {
      out += '   (' + item.variantName.slice(0, 18) + ')\n';
    }
    if (item.notes) {
      out += '   *' + item.notes.slice(0, 26) + '\n';
    }
    if (item.extras && item.extras.length > 0) {
      for (const extra of item.extras) {
        const extraQty = extra.quantity && extra.quantity > 1 ? ` x${extra.quantity}` : '';
        out += '   + ' + extra.name.slice(0, 16) + extraQty + '\n';
      }
    }
  }

  out += sep + '\n';
  out += line('Subtotal:', '$' + fmt(data.subtotal)) + '\n';
  if (data.discount > 0) out += line('Descuento:', '-$' + fmt(data.discount)) + '\n';
  if (data.serviceCharge > 0) out += line('Servicio:', '$' + fmt(data.serviceCharge)) + '\n';
  if (data.cardSurcharge > 0) out += line('Recargo:', '$' + fmt(data.cardSurcharge)) + '\n';
  out += sep + '\n';
  out += line('TOTAL:', '$' + fmt(data.total)) + '\n';
  if (data.amountReceived && data.amountReceived > 0) out += line('Recibido:', '$' + fmt(data.amountReceived)) + '\n';
  if (data.change && data.change > 0) out += line('Cambio:', '$' + fmt(data.change)) + '\n';

  if (data.customerName) {
    out += sep + '\n';
    out += 'Cliente: ' + data.customerName.slice(0, 20) + '\n';
    if (data.customerPhone) out += 'Tel: ' + data.customerPhone.slice(0, 20) + '\n';
  }

  out += sep + '\n';
  out += ESC + 'a' + '\x01';
  out += center('GRACIAS POR SU VISITA!') + '\n';
  out += ESC + 'a' + '\x00';

  // Cut paper
  out += '\n' + GS + 'V' + '\x00';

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