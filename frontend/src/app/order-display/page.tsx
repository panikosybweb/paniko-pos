'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { useSocket } from '@/hooks/useSocket';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, ChefHat, Check, UtensilsCrossed } from 'lucide-react';

interface OrderItem {
  id: string;
  productName: string;
  variantName?: string;
  quantity: number;
  extras: { name: string }[];
}

interface DisplayOrder {
  id: string;
  status: string;
  orderType: string;
  items: OrderItem[];
  createdAt: string;
  estimatedTime?: number;
}

const statusConfig: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  PENDING:    { label: 'EN COCINA', color: 'text-yellow-400', bg: 'bg-yellow-500/20', icon: ChefHat },
  PREPARING:  { label: 'PREPARANDO', color: 'text-orange-400', bg: 'bg-orange-500/20', icon: Clock },
  READY:      { label: 'LISTO', color: 'text-green-400', bg: 'bg-green-500/20', icon: Check },
  DELIVERED:  { label: 'ENTREGADO', color: 'text-blue-400', bg: 'bg-blue-500/20', icon: Check },
};

export default function OrderDisplayPage() {
  const [orders, setOrders] = useState<DisplayOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const socket = useSocket();

  const fetchOrders = useCallback(async () => {
    try {
      const data = await api.get<DisplayOrder[]>('/kitchen');
      setOrders(data.filter(o => o.status !== 'DELIVERED'));
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchOrders(); const iv = setInterval(fetchOrders, 5000); return () => clearInterval(iv); }, [fetchOrders]);

  useEffect(() => {
    if (!socket) return;
    const h = () => fetchOrders();
    socket.on('order:new', h);
    socket.on('order:status', h);
    return () => { socket.off('order:new', h); socket.off('order:status', h); };
  }, [socket, fetchOrders]);

  if (loading) return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="w-16 h-16 rounded-2xl bg-paniko flex items-center justify-center animate-pulse">
        <UtensilsCrossed size={32} className="text-white" />
      </div>
    </div>
  );

  const activeOrders = orders.filter(o => o.status === 'PENDING' || o.status === 'PREPARING');
  const readyOrders = orders.filter(o => o.status === 'READY');

  return (
    <div className="min-h-screen bg-black text-white p-6 select-none">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-paniko flex items-center justify-center">
            <UtensilsCrossed size={28} className="text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-black text-white tracking-tight">PANIKO</h1>
            <p className="text-zinc-500 text-sm font-medium uppercase tracking-wider">Estado de Órdenes</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <span className="text-zinc-500 text-sm font-medium">En vivo</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6 h-[calc(100vh-140px)]">
        {/* Active Orders */}
        <div className="flex flex-col gap-3 overflow-y-auto">
          <h2 className="text-xl font-bold text-yellow-400 uppercase flex items-center gap-2">
            <Clock size={20} /> En preparación
            <span className="ml-auto bg-yellow-500/20 text-yellow-400 text-sm font-bold px-3 py-1 rounded-full">{activeOrders.length}</span>
          </h2>
          <AnimatePresence mode="popLayout">
            {activeOrders.length === 0 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex-1 flex flex-col items-center justify-center text-zinc-600">
                <ChefHat size={64} />
                <p className="text-lg font-medium mt-4">Sin órdenes activas</p>
              </motion.div>
            )}
            {activeOrders.map(order => {
              const StatusIcon = statusConfig[order.status]?.icon || Clock;
              const elapsed = Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 60000);
              return (
                <motion.div
                  key={order.id}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className={`bg-zinc-900 rounded-2xl p-5 border-l-4 ${order.status === 'PENDING' ? 'border-l-yellow-500' : 'border-l-orange-500'} shadow-xl`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <span className="text-4xl font-black text-white">#{order.id.slice(-6).toUpperCase()}</span>
                      <span className={`px-3 py-1 rounded-full text-sm font-bold ${statusConfig[order.status]?.bg} ${statusConfig[order.status]?.color}`}>
                        {statusConfig[order.status]?.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-zinc-400">
                      <Clock size={16} />
                      <span className={`font-mono text-lg font-bold ${elapsed > 10 ? 'text-red-400' : elapsed > 5 ? 'text-yellow-400' : 'text-white/60'}`}>
                        {elapsed}m
                      </span>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {order.items.map(item => (
                      <div key={item.id} className="bg-zinc-800/50 rounded-xl px-4 py-2.5 flex items-center gap-3">
                        <span className="text-paniko font-black text-lg">{item.quantity}x</span>
                        <span className="text-white font-bold text-lg">{item.productName}</span>
                        {item.variantName && <span className="text-zinc-400">({item.variantName})</span>}
                        {item.extras.length > 0 && (
                          <span className="text-zinc-500 text-sm ml-auto">+{item.extras.map(e => e.name).join(', ')}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        {/* Ready Orders */}
        <div className="flex flex-col gap-3 overflow-y-auto">
          <h2 className="text-xl font-bold text-green-400 uppercase flex items-center gap-2">
            <Check size={20} /> Listos para entregar
            <span className="ml-auto bg-green-500/20 text-green-400 text-sm font-bold px-3 py-1 rounded-full">{readyOrders.length}</span>
          </h2>
          <AnimatePresence mode="popLayout">
            {readyOrders.length === 0 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex-1 flex flex-col items-center justify-center text-zinc-600">
                <Check size={64} />
                <p className="text-lg font-medium mt-4">Todo al día</p>
              </motion.div>
            )}
            {readyOrders.map(order => (
              <motion.div
                key={order.id}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="bg-zinc-900 rounded-2xl p-5 border-l-4 border-l-green-500 shadow-xl flex items-center gap-6"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="text-5xl font-black text-white">#{order.id.slice(-6).toUpperCase()}</span>
                    <span className="bg-green-500/20 text-green-400 px-4 py-1.5 rounded-full text-base font-bold">LISTO</span>
                  </div>
                  <div className="text-zinc-400 text-lg">
                    {order.items.length} producto(s)
                  </div>
                </div>
                <div className="text-6xl text-green-400 opacity-50">
                  <Check size={64} />
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
