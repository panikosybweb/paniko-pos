'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { motion, AnimatePresence } from 'framer-motion';
import { DollarSign, TrendingUp, CreditCard, Smartphone, Building2, Receipt, Lock, Unlock, Printer, AlertTriangle, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CloseSummary {
  summary: { CASH: number; CARD: number; TRANSFER: number; NEQUI: number };
  serviceTotal: number;
  totalSales: number;
  totalOrders: number;
  paymentMethods: { CASH: number; CARD: number; TRANSFER: number; NEQUI: number };
}

interface DailyCloseData {
  id: string; date: string;
  cashTotal: number; cardTotal: number; transferTotal: number; nequiTotal: number;
  serviceChargeTotal: number; totalSales: number; totalOrders: number;
  openedAt: string; closedAt?: string;
  openedBy: string; closedBy?: string;
  notes?: string;
  opener: { id: string; name: string };
  closer?: { id: string; name: string };
}

export default function CloseoutPage() {
  const [summary, setSummary] = useState<CloseSummary | null>(null);
  const [closeData, setCloseData] = useState<DailyCloseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [closeNotes, setCloseNotes] = useState('');

  const fetchData = useCallback(async () => {
    try {
      const [summaryData, close] = await Promise.all([
        api.get<CloseSummary>('/orders/daily-close/summary'),
        api.get<DailyCloseData>('/orders/daily-close/current'),
      ]);
      setSummary(summaryData);
      setCloseData(close);
    } catch { setError('Error al cargar datos'); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleClose = async () => {
    setClosing(true);
    try {
      const updated = await api.post<DailyCloseData>('/orders/daily-close/close', { notes: closeNotes || undefined });
      setCloseData(updated);
      setShowConfirm(false);
      setSuccess('Cierre de caja completado');
      setTimeout(() => setSuccess(''), 4000);
    } catch (e: any) {
      setError(e?.message || 'Error al cerrar caja');
    }
    setClosing(false);
  };

  const handlePrint = () => {
    if (!closeData) return;
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(`
      <html><head><meta charset="utf-8"><title>Cierre de Caja - PANIKO</title>
      <style>
        body { font-family: 'Courier New', monospace; width: 80mm; margin: 0 auto; padding: 8px; font-size: 11px; color: #000; }
        h1 { text-align: center; font-size: 18px; font-weight: 900; margin-bottom: 2px; }
        .sub { text-align: center; font-size: 9px; color: #666; margin-bottom: 8px; }
        .divider { border-top: 1px dashed #000; margin: 6px 0; }
        .row { display: flex; justify-content: space-between; padding: 2px 0; font-size: 10px; }
        .row.total { font-size: 16px; font-weight: 900; border-top: 2px solid #000; padding-top: 4px; margin-top: 4px; }
        .label { font-weight: bold; }
        .footer { text-align: center; margin-top: 8px; font-size: 10px; color: #666; }
        @page { margin: 0; size: 80mm auto; }
      </style></head><body>
      <h1>PANIKO</h1>
      <div class="sub">Sandwich y Boneless</div>
      <div class="sub">CIERRE DE CAJA</div>
      <div class="sub">${new Date(closeData.date).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
      <div class="divider"></div>
      <div class="row"><span class="label">Abierto por</span><span>${closeData.opener?.name || '-'}</span></div>
      <div class="row"><span class="label">Apertura</span><span>${new Date(closeData.openedAt).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}</span></div>
      ${closeData.closedAt ? `<div class="row"><span class="label">Cerrado por</span><span>${closeData.closer?.name || '-'}</span></div>
      <div class="row"><span class="label">Cierre</span><span>${new Date(closeData.closedAt).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}</span></div>` : ''}
      <div class="divider"></div>
      <div class="row"><span class="label">Efectivo</span><span>$${closeData.cashTotal.toLocaleString('es-CO')}</span></div>
      <div class="row"><span class="label">Tarjeta</span><span>$${closeData.cardTotal.toLocaleString('es-CO')}</span></div>
      <div class="row"><span class="label">Transferencia</span><span>$${closeData.transferTotal.toLocaleString('es-CO')}</span></div>
      <div class="row"><span class="label">Nequi</span><span>$${closeData.nequiTotal.toLocaleString('es-CO')}</span></div>
      <div class="row"><span class="label">Servicio</span><span>$${closeData.serviceChargeTotal.toLocaleString('es-CO')}</span></div>
      <div class="divider"></div>
      <div class="row"><span class="label">Órdenes</span><span>${closeData.totalOrders}</span></div>
      <div class="row total"><span>TOTAL VENTAS</span><span>$${closeData.totalSales.toLocaleString('es-CO')}</span></div>
      ${closeData.notes ? `<div class="divider"></div><div style="font-size:10px;color:#555;">📝 ${closeData.notes}</div>` : ''}
      <div class="footer">PANIKO POS — Cierre de Caja<br>¡Gracias por tu trabajo! 🔥</div>
      <script>window.print();window.close();</script>
      </body></html>
    `);
    w.document.close();
  };

  if (loading) return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-paniko flex items-center justify-center animate-pulse">
          <Receipt size={24} className="text-white" />
        </div>
        <p className="text-paniko-muted text-sm animate-pulse">Cargando cierre...</p>
      </div>
    </div>
  );

  const isClosed = !!closeData?.closedAt;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-2xl mx-auto p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-paniko flex items-center justify-center">
              <Receipt size={20} className="text-white" />
            </div>
            <div>
              <h1 className="text-xl font-black text-black">Cierre de Caja</h1>
              <p className="text-sm text-gray-500">{new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
            </div>
          </div>
          <div className={cn('flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-bold', isClosed ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600')}>
            {isClosed ? <Lock size={14} /> : <Unlock size={14} />}
            {isClosed ? 'Cerrado' : 'Abierto'}
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center gap-2 text-sm text-red-600 mb-4">
            <AlertTriangle size={16} /> {error}
            <button onClick={() => setError('')} className="ml-auto text-red-400 hover:text-red-600">Cerrar</button>
          </div>
        )}

        {success && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="bg-green-50 border border-green-200 rounded-xl px-4 py-3 flex items-center gap-2 text-sm text-green-700 font-medium mb-4">
            <Check size={16} /> {success}
          </motion.div>
        )}

        {/* Info Card */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 mb-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-500">Abierto por</span>
              <p className="font-bold text-black">{closeData?.opener?.name || '-'}</p>
            </div>
            <div>
              <span className="text-gray-500">Apertura</span>
              <p className="font-bold text-black">{closeData?.openedAt ? new Date(closeData.openedAt).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }) : '-'}</p>
            </div>
            {isClosed && (
              <>
                <div>
                  <span className="text-gray-500">Cerrado por</span>
                  <p className="font-bold text-black">{closeData?.closer?.name || '-'}</p>
                </div>
                <div>
                  <span className="text-gray-500">Cierre</span>
                  <p className="font-bold text-black">{closeData?.closedAt ? new Date(closeData.closedAt).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }) : '-'}</p>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Payment Methods */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-white rounded-2xl border border-gray-200 p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center">
                <DollarSign size={16} className="text-green-600" />
              </div>
              <span className="text-sm font-bold text-gray-600">Efectivo</span>
            </div>
            <p className="text-2xl font-black text-black">${(summary?.summary.CASH || 0).toLocaleString('es-CO')}</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200 p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                <CreditCard size={16} className="text-blue-600" />
              </div>
              <span className="text-sm font-bold text-gray-600">Tarjeta</span>
            </div>
            <p className="text-2xl font-black text-black">${(summary?.summary.CARD || 0).toLocaleString('es-CO')}</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200 p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center">
                <Building2 size={16} className="text-purple-600" />
              </div>
              <span className="text-sm font-bold text-gray-600">Transferencia</span>
            </div>
            <p className="text-2xl font-black text-black">${(summary?.summary.TRANSFER || 0).toLocaleString('es-CO')}</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200 p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-lg bg-pink-100 flex items-center justify-center">
                <Smartphone size={16} className="text-pink-600" />
              </div>
              <span className="text-sm font-bold text-gray-600">Nequi</span>
            </div>
            <p className="text-2xl font-black text-black">${(summary?.summary.NEQUI || 0).toLocaleString('es-CO')}</p>
          </div>
        </div>

        {/* Service Charge */}
        <div className="bg-white rounded-2xl border border-gray-200 p-4 mb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp size={16} className="text-paniko" />
              <span className="font-bold text-gray-600">Servicio Voluntario</span>
            </div>
            <span className="text-lg font-black text-paniko">${(summary?.serviceTotal || 0).toLocaleString('es-CO')}</span>
          </div>
        </div>

        {/* Totals */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-gray-500">Órdenes pagadas</span>
            <span className="font-bold">{summary?.totalOrders || 0}</span>
          </div>
          <div className="flex items-center justify-between pt-3 border-t-2 border-black">
            <span className="text-xl font-black text-black">TOTAL VENTAS</span>
            <span className="text-2xl font-black text-paniko">${(summary?.totalSales || 0).toLocaleString('es-CO')}</span>
          </div>
        </div>

        {/* Actions */}
        {!isClosed ? (
          <div className="flex gap-3">
            <button onClick={() => setShowConfirm(true)} className="flex-1 bg-paniko text-white py-3.5 rounded-xl font-black text-base hover:bg-paniko-light transition-all active:scale-[0.98] flex items-center justify-center gap-2">
              <Lock size={18} /> Cerrar Caja
            </button>
          </div>
        ) : (
          <div className="flex gap-3">
            <button onClick={handlePrint} className="flex-1 bg-paniko text-white py-3.5 rounded-xl font-black text-base hover:bg-paniko-light transition-all active:scale-[0.98] flex items-center justify-center gap-2">
              <Printer size={18} /> Imprimir Cierre
            </button>
          </div>
        )}

        {/* Confirm Close Modal */}
        <AnimatePresence>
          {showConfirm && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
              <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }} className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl" onClick={e => e.stopPropagation()}>
                <Lock size={36} className="mx-auto text-paniko mb-3" />
                <h3 className="font-black text-lg text-black text-center mb-1">¿Cerrar Caja?</h3>
                <p className="text-sm text-gray-500 text-center mb-4">Se cerrará el turno actual y se guardará el resumen de ventas.</p>
                <textarea value={closeNotes} onChange={e => setCloseNotes(e.target.value)} placeholder="Notas del cierre (opcional)" className="w-full px-3 py-2 bg-gray-100 rounded-lg text-sm outline-none mb-4 resize-none h-20" />
                <div className="flex gap-2">
                  <button onClick={() => setShowConfirm(false)} className="flex-1 py-2.5 rounded-xl bg-gray-100 text-gray-600 font-bold text-sm">Cancelar</button>
                  <button onClick={handleClose} disabled={closing} className="flex-1 py-2.5 rounded-xl bg-paniko text-white font-bold text-sm disabled:opacity-50 flex items-center justify-center gap-2">
                    {closing ? 'Cerrando...' : 'Cerrar Caja'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
