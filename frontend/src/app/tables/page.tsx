'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/store/auth';
import { api } from '@/lib/api';
import { useSocket } from '@/hooks/useSocket';
import { cn } from '@/lib/utils';
import { Sidebar } from '@/components/layout/Sidebar';
import { Clock, Users, UtensilsCrossed, DollarSign, Coffee, Plus, X, ChevronRight } from 'lucide-react';

interface OrderItem {
  id: string; productName: string; quantity: number; variantName?: string; extras: { name: string }[];
}

interface CurrentOrder {
  id: string; status: string; orderType: string; subtotal: number; total: number;
  notes?: string; createdAt: string;
  items: OrderItem[];
  user: { name: string }; customer?: { name: string };
}

interface TableData {
  id: string; number: number; capacity: number; status: string;
  x: number; y: number; shape: string;
  currentOrder: CurrentOrder | null; orderCount: number;
}

const statusColors: Record<string, { bg: string; text: string; label: string }> = {
  FREE:         { bg: 'bg-green-100 border-green-300', text: 'text-green-700', label: 'Libre' },
  OCCUPIED:     { bg: 'bg-red-100 border-red-300', text: 'text-red-700', label: 'Ocupada' },
  WAITING_BILL: { bg: 'bg-amber-100 border-amber-300', text: 'text-amber-700', label: 'Esperando Cuenta' },
  RESERVED:     { bg: 'bg-blue-100 border-blue-300', text: 'text-blue-700', label: 'Reservada' },
};

export default function TablesPage() {
  const router = useRouter();
  const { user, loading: authLoading, loadUser } = useAuth();
  const [tables, setTables] = useState<TableData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTable, setSelectedTable] = useState<TableData | null>(null);
  const socket = useSocket();

  useEffect(() => { loadUser(); }, [loadUser]);

  const fetchTables = useCallback(async () => {
    try {
      const data = await api.get<TableData[]>('/tables');
      setTables(data);
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.replace('/auth'); return; }
    fetchTables();
  }, [user, authLoading, router, fetchTables]);

  useEffect(() => {
    if (!socket) return;
    const h = () => fetchTables();
    socket.on('order:new', h);
    socket.on('order:status', h);
    return () => { socket.off('order:new', h); socket.off('order:status', h); };
  }, [socket, fetchTables]);

  const handleReserve = async (table: TableData) => {
    await api.put(`/tables/${table.id}/reserve`, {});
    fetchTables();
  };

  const handleFree = async (table: TableData) => {
    await api.put(`/tables/${table.id}/free`, {});
    fetchTables();
  };

  const goToPos = (table?: TableData) => {
    if (table?.currentOrder) {
      router.push(`/pos?orderId=${table.currentOrder.id}&tableId=${table.id}`);
    } else {
      router.push(`/pos?tableId=${table?.id || ''}&tableNum=${table?.number || ''}`);
    }
  };

  if (authLoading || loading) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-paniko flex items-center justify-center animate-pulse">
          <Coffee size={20} className="text-white" />
        </div>
        <p className="text-gray-500 text-sm animate-pulse">Cargando mesas...</p>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      <main className="flex-1 overflow-auto ml-64">
        <div className="p-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center gap-3">
                <Coffee className="w-7 h-7 text-paniko" />
                Mesas
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                {tables.filter(t => t.status === 'OCCUPIED' || t.status === 'WAITING_BILL').length} ocupadas · {tables.filter(t => t.status === 'FREE').length} libres
              </p>
            </div>
            <button onClick={() => goToPos()} className="btn-primary flex items-center gap-2">
              <Plus className="w-4 h-4" /> Nueva Orden
            </button>
          </div>

          <div className="relative bg-white rounded-2xl border border-gray-200/50 shadow-sm p-8 min-h-[600px]">
            {/* Restaurant Layout */}
            <div className="absolute top-0 left-0 right-0 h-12 bg-gray-100/50 rounded-t-2xl border-b border-gray-200 flex items-center justify-center text-xs text-gray-400 uppercase tracking-wider font-medium">
              Barra / Cocina
            </div>

            {/* Tables Grid */}
            <div className="mt-16 grid grid-cols-4 gap-6">
              {tables.map(table => {
                const status = statusColors[table.status] || statusColors.FREE;
                const isBar = table.number >= 100;
                const Icon = isBar ? Coffee : UtensilsCrossed;

                return (
                  <motion.button
                    key={table.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setSelectedTable(table)}
                    className={cn(
                      'relative rounded-2xl border-2 p-5 text-left transition-all hover:shadow-lg',
                      isBar ? 'bg-indigo-50 border-indigo-200' : status.bg,
                    )}
                  >
                    {/* Table Number */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        {isBar ? (
                          <Coffee size={20} className="text-indigo-500" />
                        ) : null}
                        <span className={cn('text-3xl font-black', isBar ? 'text-indigo-700' : 'text-gray-900')}>
                          {isBar ? 'Barra' : `M${table.number}`}
                        </span>
                      </div>
                      <span className={cn('px-2.5 py-0.5 rounded-full text-xs font-bold', isBar ? 'text-indigo-700 bg-white/80' : status.text, 'bg-white/80')}>
                        {status.label}
                      </span>
                    </div>

                    {/* Capacity */}
                    <div className="flex items-center gap-1.5 text-sm text-gray-500 mb-2">
                      <Users size={14} />
                      <span>{table.capacity} pers.</span>
                    </div>

                    {/* Current Order Info */}
                    {table.currentOrder && (
                      <div className="mt-2 pt-3 border-t border-gray-200/60">
                        <div className="flex items-center gap-1.5 text-sm font-medium text-gray-700 mb-1">
                          <DollarSign size={14} className="text-paniko" />
                          ${table.currentOrder.total.toLocaleString('es-CO')}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {table.currentOrder.items.slice(0, 3).map((item, i) => (
                            <span key={i} className="text-xs bg-white/60 px-2 py-0.5 rounded-full text-gray-600">
                              {item.quantity}x {item.productName}
                            </span>
                          ))}
                          {table.currentOrder.items.length > 3 && (
                            <span className="text-xs text-gray-400">+{table.currentOrder.items.length - 3} más</span>
                          )}
                        </div>
                      </div>
                    )}
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>
      </main>

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedTable && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setSelectedTable(null)}>
            <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }} className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-paniko/10 flex items-center justify-center">
                    {selectedTable.number >= 100 ? <Coffee className="w-6 h-6 text-paniko" /> : <UtensilsCrossed className="w-6 h-6 text-paniko" />}
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-gray-900">{selectedTable.number >= 100 ? 'Barra' : `Mesa ${selectedTable.number}`}</h3>
                    <p className="text-sm text-gray-500">{selectedTable.capacity} personas</p>
                  </div>
                </div>
                <button onClick={() => setSelectedTable(null)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-400">
                  <X size={20} />
                </button>
              </div>

              <div className={cn('rounded-xl px-4 py-2.5 mb-4 text-sm font-bold', statusColors[selectedTable.status]?.bg, statusColors[selectedTable.status]?.text)}>
                {statusColors[selectedTable.status]?.label}
              </div>

              {selectedTable.currentOrder ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">Orden:</span>
                    <span className="font-mono font-bold">#{selectedTable.currentOrder.id.slice(-6).toUpperCase()}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">Mesero:</span>
                    <span>{selectedTable.currentOrder.user.name}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">Tiempo:</span>
                    <span className="font-mono">{Math.floor((Date.now() - new Date(selectedTable.currentOrder.createdAt).getTime()) / 60000)}m</span>
                  </div>

                  <div className="border-t border-gray-200 pt-3">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Productos</p>
                    {selectedTable.currentOrder.items.map((item, i) => (
                      <div key={i} className="flex items-center gap-2 py-1 text-sm">
                        <span className="font-bold text-paniko">{item.quantity}x</span>
                        <span className="text-gray-700">{item.productName}</span>
                        {item.variantName && <span className="text-gray-400">({item.variantName})</span>}
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-gray-200 pt-3 flex items-center justify-between">
                    <span className="font-bold text-gray-700">Total</span>
                    <span className="text-xl font-black text-paniko">${selectedTable.currentOrder.total.toLocaleString('es-CO')}</span>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-400 text-center py-4">Sin orden activa en esta mesa</p>
              )}

              <div className="flex gap-2 mt-6 pt-4 border-t border-gray-200">
                {selectedTable.status === 'RESERVED' && (
                  <button onClick={() => { handleFree(selectedTable); setSelectedTable(null); }} className="flex-1 py-2.5 rounded-xl bg-gray-100 text-gray-600 font-bold text-sm hover:bg-gray-200">
                    Liberar Mesa
                  </button>
                )}
                {selectedTable.status === 'FREE' && (
                  <button onClick={() => { handleReserve(selectedTable); setSelectedTable(null); }} className="flex-1 py-2.5 rounded-xl bg-blue-100 text-blue-600 font-bold text-sm hover:bg-blue-200">
                    Reservar
                  </button>
                )}
                <button onClick={() => { goToPos(selectedTable); setSelectedTable(null); }} className="flex-1 py-2.5 rounded-xl bg-paniko text-white font-bold text-sm hover:bg-paniko-light flex items-center justify-center gap-1">
                  <UtensilsCrossed size={16} />
                  {selectedTable.currentOrder ? 'Ver Orden' : 'Nueva Orden'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
