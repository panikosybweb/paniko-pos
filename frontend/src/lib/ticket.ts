interface TicketItem {
  name: string;
  productName?: string;
  quantity: number;
  unitPrice: number;
  variantName?: string;
  extras?: { name: string; price: number; quantity: number }[];
  notes?: string;
}

interface TicketData {
  orderNumber: string;
  orderType: string;
  items: TicketItem[];
  subtotal: number;
  serviceCharge: number;
  serviceChargePercentage?: number;
  cardSurcharge?: number;
  cardSurchargePercentage?: number;
  discount: number;
  deliveryCost?: number;
  total: number;
  paymentMethod: string;
  amountReceived?: number;
  change?: number;
  date: string;
  time: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  notes?: string;
}

function fmt(n: number): string {
  return '$' + Math.round(n).toLocaleString('es-CO');
}

function loadImageAsBase64(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = reject;
    img.src = url;
  });
}

export async function printTicket(data: TicketData, preview = false) {
  try {
    await doPrint(data, preview);
  } catch {
    fallbackPrint(data, preview);
  }
}

function buildHtml(data: TicketData, logoB64?: string, preview?: boolean): string {
  const itemsHtml = data.items.map(item => {
    const lineTotal = item.unitPrice * item.quantity + (item.extras || []).reduce((s, e) => s + e.price * e.quantity, 0);
    const extrasHtml = (item.extras || []).map(e =>
      `    <div class="extra">+ ${e.name}${e.quantity > 1 ? ` x${e.quantity}` : ''}</div>`
    ).join('');
    const notesHtml = item.notes ? `    <div class="item-notes">📝 ${item.notes}</div>` : '';
    return `
      <div class="item">
        <div class="item-line">
          <span class="item-qty">${item.quantity}x</span>
          <span class="item-name">${item.productName || item.name}</span>
          <span class="item-price">${fmt(lineTotal)}</span>
        </div>
        ${item.variantName ? `<div class="item-variant">(${item.variantName})</div>` : ''}
        ${extrasHtml}
        ${notesHtml}
      </div>
    `;
  }).join('');

  const orderTypeLabel: Record<string, string> = {
    DINE_IN: 'Comer aquí',
    TAKEAWAY: 'Para llevar',
    DELIVERY: 'Domicilio',
  };

  const payMethodLabel: Record<string, string> = {
    CASH: 'Efectivo',
    CARD: 'Tarjeta',
    TRANSFER: 'Transferencia',
    NEQUI: 'Nequi',
  };

  const logoHtml = logoB64
    ? `<img src="${logoB64}" class="logo" />`
    : '<div class="logo-text">PANIKO</div>';

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>PANIKO - Ticket</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: 'Courier New', 'Lucida Console', monospace;
          width: 80mm;
          margin: 0 auto;
          padding: 0 1.5mm;
          background: #fff;
          color: #000;
          font-size: 11px;
          font-weight: 900;
          line-height: 1.25;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
          overflow-wrap: break-word;
          word-break: break-word;
        }
        .ticket { padding: 3px 0; }
        .logo { display: block; max-width: 120px; max-height: 32px; margin: 0 auto 2px; object-fit: contain; }
        .logo-text { text-align: center; font-size: 20px; font-weight: 900; letter-spacing: 3px; margin-bottom: 1px; }
        .subtitle { text-align: center; font-size: 9px; letter-spacing: 1px; color: #000; font-weight: 900; margin-bottom: 3px; text-transform: uppercase; }
        .divider { border: none; border-top: 2px solid #000; margin: 3px 0; }
        .divider-solid { border: none; border-top: 2px solid #000; margin: 3px 0; }
        .info-table { width: 100%; font-size: 10px; line-height: 1.4; }
        .info-table td { padding: 0; color: #000; font-weight: 900; }
        .info-table td:last-child { text-align: right; }
        .section-title { font-size: 9px; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; margin: 3px 0; }
        .item { margin-bottom: 2px; }
        .item-line { display: flex; justify-content: space-between; align-items: baseline; gap: 0; max-width: 80mm; overflow: hidden; }
        .item-qty { font-weight: 900; min-width: 18px; flex-shrink: 0; }
        .item-name { flex: 1; min-width: 0; padding: 0 2px; font-weight: 900; overflow-wrap: break-word; word-break: break-word; font-size: 11px; }
        .item-price { font-weight: 900; white-space: nowrap; flex-shrink: 0; }
        .item-variant { font-size: 10px; color: #000; font-weight: 900; padding-left: 22px; overflow-wrap: break-word; }
        .extra { font-size: 10px; color: #000; font-weight: 900; padding-left: 22px; }
        .item-notes { font-size: 9px; color: #000; font-weight: 900; font-style: italic; padding-left: 22px; }
        .totals { margin-top: 3px; }
        .total-line { display: flex; justify-content: space-between; font-size: 10px; font-weight: 900; padding: 1px 0; }
        .total-line.total { font-size: 16px; font-weight: 900; border-top: 3px solid #000; padding-top: 2px; margin-top: 1px; }
        .change-line { font-size: 11px; font-weight: 900; padding: 1px 0; }
        .footer { text-align: center; margin-top: 3px; }
        .footer .thanks { font-size: 10px; font-weight: 900; margin-bottom: 1px; }
        .footer .social { font-size: 9px; color: #000; font-weight: 900; }
        .footer .tagline { font-size: 9px; font-weight: 900; margin-top: 1px; }
        .customer-info { font-size: 10px; margin: 3px 0; padding: 3px; border: 2px solid #000; font-weight: 900; overflow-wrap: break-word; }
        .customer-info div { line-height: 1.3; }
        .notes-section { font-size: 10px; color: #000; font-weight: 900; margin: 3px 0; padding: 3px; border: 2px solid #000; }
        @page { margin: 0; size: 80mm auto; }
        @media print {
          body { margin: 0; padding: 0 1.5mm; }
          .ticket { padding: 2px 0; }
        }
      </style>
    </head>
      <body>
      <div class="ticket" style="max-width: 80mm; overflow: hidden;">
        ${logoHtml}
        <div class="subtitle">Sandwich y Boneless</div>
        <hr class="divider" />

        <table class="info-table">
          <tr><td># Pedido</td><td><strong>${data.orderNumber}</strong></td></tr>
          <tr><td>Fecha</td><td>${data.date}</td></tr>
          <tr><td>Hora</td><td>${data.time}</td></tr>
          <tr><td>Tipo</td><td>${orderTypeLabel[data.orderType] || data.orderType}</td></tr>
          <tr><td>Pago</td><td>${payMethodLabel[data.paymentMethod] || data.paymentMethod}</td></tr>
          ${data.change !== undefined && data.change > 0 ? `<tr><td>Cambio</td><td><strong>${fmt(data.change)}</strong></td></tr>` : ''}
        </table>

        <hr class="divider-solid" />

        <div class="section-title">Productos</div>
        ${itemsHtml}

        <hr class="divider" />

        <div class="totals">
          <div class="total-line"><span>Subtotal</span><span>${fmt(data.subtotal)}</span></div>
          ${data.serviceCharge > 0 ? `<div class="total-line"><span>Servicio${data.serviceChargePercentage ? ` (${data.serviceChargePercentage}%)` : ''}</span><span>${fmt(data.serviceCharge)}</span></div>` : ''}
          ${data.cardSurcharge && data.cardSurcharge > 0 ? `<div class="total-line"><span>Recargo tarjeta${data.cardSurchargePercentage ? ` (${data.cardSurchargePercentage}%)` : ''}</span><span>${fmt(data.cardSurcharge)}</span></div>` : ''}
          ${data.discount > 0 ? `<div class="total-line"><span>Descuento</span><span>-${fmt(data.discount)}</span></div>` : ''}
          ${data.deliveryCost ? `<div class="total-line"><span>Domicilio</span><span>${fmt(data.deliveryCost)}</span></div>` : ''}
          <div class="total-line total"><span>TOTAL</span><span>${fmt(data.total)}</span></div>
          ${data.amountReceived ? `<div class="total-line"><span>Recibido</span><span>${fmt(data.amountReceived)}</span></div>` : ''}
          ${data.change !== undefined ? `<div class="total-line change-line"><span>Cambio</span><span>${fmt(data.change)}</span></div>` : ''}
        </div>

        ${data.customerName ? `
          <hr class="divider" />
          <div class="section-title">Cliente</div>
          <div class="customer-info">
            <div>${data.customerName}</div>
            ${data.customerPhone ? `<div>📞 ${data.customerPhone}</div>` : ''}
            ${data.customerAddress ? `<div>📍 ${data.customerAddress}</div>` : ''}
          </div>
        ` : ''}

        ${data.notes ? `
          <hr class="divider" />
          <div class="notes-section">📝 ${data.notes}</div>
        ` : ''}

        <hr class="divider" />

        <div class="footer">
          <div class="thanks">¡Gracias por visitarnos! ❤️</div>
          <div class="social">Síguenos: @paniko</div>
          <div class="tagline">Vuelve pronto 🔥</div>
        </div>
      </div>
      ${!preview ? `<script>window.print();window.close();</script>` : ''}
    </body>
    </html>
  `;
}

async function doPrint(data: TicketData, preview: boolean) {
  const logoB64 = await loadImageAsBase64('/logo.png').catch(() => undefined);

  const html = buildHtml(data, logoB64);
  const w = window.open('', '_blank');
  if (!w) throw new Error('Popup blocked');
  w.document.write(html);
  w.document.close();
}

function fallbackPrint(data: TicketData, preview: boolean) {
  const html = buildHtml(data);
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(html);
  w.document.close();
}

export function reprintTicket(orderId: string) {
  const stored = sessionStorage.getItem(`ticket_${orderId}`);
  if (stored) {
    const data = JSON.parse(stored) as TicketData;
    printTicket(data);
  }
}

export function previewTicket(data: TicketData) {
  printTicket(data, true);
}

export function storeTicketData(orderId: string, data: TicketData) {
  sessionStorage.setItem(`ticket_${orderId}`, JSON.stringify(data));
}
