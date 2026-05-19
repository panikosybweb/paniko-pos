'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '@/lib/api';
import { useSocket } from '@/hooks/useSocket';
import { playOrderSound, playNotificationSound } from '@/lib/sounds';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, ChefHat, Check, X, AlertTriangle } from 'lucide-react';

type OrderStatus = 'PENDING' | 'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED';

interface OrderItemExtra {
  id: string; name: string; price: number; quantity: number;
}

interface OrderItem {
  id: string; productName: string; variantName?: string;
  quantity: number; notes?: string; extras: OrderItemExtra[];
}

interface Order {
  id: string; status: OrderStatus;
  subtotal: number; discount: number; total: number;
  orderType: string; notes?: string;
  createdAt: string; updatedAt: string;
  user: { id: string; name: string };
  items: OrderItem[]; customer?: { name: string };
}

const statusColors: Record<string, string> = {
  PENDING: 'border-l-yellow-400 bg-yellow-400/10',
  PREPARING: 'border-l-orange-400 bg-orange-400/10',
  READY: 'border-l-green-400 bg-green-400/10',
};

const statusLabels: Record<string, string> = {
  PENDING: 'Pendiente',
  PREPARING: 'Preparando',
  READY: 'Listo',
  DELIVERED: 'Entregado',
  CANCELLED: 'Cancelado',
};

function ElapsedTimer({ createdAt, status }: { createdAt: string; status: string }) {
  const [elapsed, setElapsed] = useState(0);
  const start = new Date(createdAt).getTime();

  useEffect(() => {
    const tick = () => setElapsed(Math.floor((Date.now() - start) / 1000));
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [start]);

  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;
  const isUrgent = elapsed > 600;
  const isWarning = elapsed > 300 && elapsed <= 600;

  return (
    <span className={`font-mono text-2xl font-bold tabular-nums ${isUrgent ? 'text-red-400 animate-pulse' : isWarning ? 'text-yellow-400' : 'text-white/80'}`}>
      {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
    </span>
  );
}

function OrderCard({ order, onAction }: { order: Order; onAction: (id: string, action: string) => void }) {
  const orderNum = order.id.slice(-6).toUpperCase();

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.15 } }}
      className={`relative bg-zinc-900 border-l-4 ${statusColors[order.status] || 'border-l-zinc-700'} rounded-2xl p-5 shadow-2xl shadow-black/50 flex flex-col gap-3 min-h-[200px]`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-5xl font-black text-white tracking-tight">#{orderNum}</span>
          <span className={`px-3 py-1 rounded-full text-sm font-bold uppercase tracking-wider ${
            order.status === 'PENDING' ? 'bg-yellow-500/20 text-yellow-400' :
            order.status === 'PREPARING' ? 'bg-orange-500/20 text-orange-400' :
            'bg-green-500/20 text-green-400'
          }`}>
            {statusLabels[order.status]}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ElapsedTimer createdAt={order.createdAt} status={order.status} />
        </div>
      </div>

      {order.notes && (
        <div className="flex items-start gap-2 bg-zinc-800/50 rounded-xl px-4 py-2.5 border border-zinc-700/50">
          <AlertTriangle size={18} className="text-yellow-400 shrink-0 mt-0.5" />
          <span className="text-yellow-200/90 font-medium text-base">{order.notes}</span>
        </div>
      )}

      <div className="flex-1 space-y-1.5">
        {order.items.map((item) => (
          <div key={item.id} className="bg-zinc-800/60 rounded-xl px-4 py-3 border border-zinc-700/30">
            <div className="flex items-baseline gap-2">
              <span className="text-paniko font-black text-lg">{item.quantity}x</span>
              <span className="text-white font-bold text-lg">{item.productName}</span>
              {item.variantName && (
                <span className="text-zinc-400 text-base">({item.variantName})</span>
              )}
            </div>
            {item.extras && item.extras.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-1.5 ml-7">
                {item.extras.map((e, i) => (
                  <span key={i} className="text-xs font-semibold bg-zinc-700/60 text-zinc-300 px-2.5 py-0.5 rounded-full">
                    + {e.name}
                  </span>
                ))}
              </div>
            )}
            {item.notes && (
              <p className="text-sm text-yellow-300/70 ml-7 mt-0.5 font-medium">{item.notes}</p>
            )}
          </div>
        ))}
      </div>

      <div className="flex gap-2 mt-auto">
        {order.status === 'PENDING' && (
          <button onClick={() => onAction(order.id, 'start')} className="flex-1 bg-orange-500 hover:bg-orange-400 text-white font-bold text-lg py-3.5 rounded-xl transition-all active:scale-[0.98] shadow-lg shadow-orange-500/25">
            Iniciar Preparación
          </button>
        )}
        {order.status === 'PREPARING' && (
          <button onClick={() => onAction(order.id, 'complete')} className="flex-1 bg-green-500 hover:bg-green-400 text-white font-bold text-lg py-3.5 rounded-xl transition-all active:scale-[0.98] shadow-lg shadow-green-500/25">
            Marcar Listo
          </button>
        )}
        {order.status === 'READY' && (
          <button onClick={() => onAction(order.id, 'deliver')} className="flex-1 bg-blue-500 hover:bg-blue-400 text-white font-bold text-lg py-3.5 rounded-xl transition-all active:scale-[0.98] shadow-lg shadow-blue-500/25">
            Entregar
          </button>
        )}
      </div>
    </motion.div>
  );
}

export default function KitchenPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [newOrderId, setNewOrderId] = useState<string | null>(null);
  const prevCountRef = useRef(0);
  const socket = useSocket();

  const fetchOrders = useCallback(async () => {
    try {
      const data = await api.get<Order[]>('/kitchen');
      setOrders(data);
      setLoading(false);
    } catch { setError('Error al cargar órdenes'); setLoading(false); }
  }, []);

  useEffect(() => { fetchOrders(); const iv = setInterval(fetchOrders, 8000); return () => clearInterval(iv); }, [fetchOrders]);

  useEffect(() => {
    if (!socket) return;
    const h = (o: Order) => {
      setOrders(prev => {
        const exists = prev.find(p => p.id === o.id);
        if (exists) return prev.map(p => p.id === o.id ? o : p);
        const c = prevCountRef.current;
        if (prev.length > 0 && prev.length === c) {
          setNewOrderId(o.id);
          playOrderSound();
          setTimeout(() => setNewOrderId(null), 3000);
        }
        return [...prev, o];
      });
    };
    socket.on('order:new', h);
    socket.on('order:status', h);
    return () => { socket.off('order:new', h); socket.off('order:status', h); };
  }, [socket]);

  useEffect(() => { prevCountRef.current = orders.length; }, [orders.length]);

  const handleAction = async (id: string, action: string) => {
    playNotificationSound();
    try {
      const endpoint = action === 'start' ? 'start' : action === 'complete' ? 'complete' : 'deliver';
      const data = await api.put<Order>(`/kitchen/${id}/${endpoint}`);
      setOrders(prev => prev.map(o => o.id === id ? data : o).filter(o => action !== 'deliver' || o.id !== id));
    } catch { setError('Error al actualizar'); }
  };

  const pendings = orders.filter(o => o.status === 'PENDING');
  const preparing = orders.filter(o => o.status === 'PREPARING');
  const readys = orders.filter(o => o.status === 'READY');

  if (loading) return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-16 h-16 rounded-2xl bg-paniko flex items-center justify-center animate-pulse">
          <ChefHat size={32} className="text-white" />
        </div>
        <p className="text-zinc-400 text-lg animate-pulse font-medium">Cargando cocina...</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-black text-white p-3 select-none">
      <style jsx global>{`
        @keyframes flash-border {
          0%, 100% { box-shadow: 0 0 0 0 rgba(168, 85, 247, 0); }
          50% { box-shadow: 0 0 30px 5px rgba(168, 85, 247, 0.5); }
        }
      `}</style>

      <div className="flex items-center justify-between mb-4 px-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-paniko flex items-center justify-center">
            <ChefHat size={22} className="text-white" />
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">PANIKO <span className="text-paniko">COCINA</span></h1>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-zinc-500 text-sm font-medium uppercase tracking-wider">{new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-zinc-500 text-sm font-medium">En vivo</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 mb-4 flex items-center gap-2">
          <X size={18} className="text-red-400" />
          <span className="text-red-300 font-medium">{error}</span>
          <button onClick={() => setError('')} className="ml-auto text-red-400 hover:text-red-300">Cerrar</button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 px-2 mb-1">
            <div className="w-3 h-3 rounded-full bg-yellow-400" />
            <h2 className="text-lg font-bold text-zinc-300 uppercase tracking-wider">Pendientes</h2>
            <span className="ml-auto bg-yellow-500/20 text-yellow-400 text-sm font-bold px-2.5 py-0.5 rounded-full">{pendings.length}</span>
          </div>
          <AnimatePresence mode="popLayout">
            {pendings.length === 0 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-zinc-900/50 rounded-2xl border-2 border-dashed border-zinc-800 p-8 flex flex-col items-center justify-center gap-2 text-zinc-600">
                <ChefHat size={32} />
                <p className="text-sm font-medium">Sin órdenes pendientes</p>
              </motion.div>
            )}
            {pendings.map(o => (
              <motion.div key={o.id} layout initial={o.id === newOrderId ? { scale: 0.8, opacity: 0 } : {}} animate={o.id === newOrderId ? { scale: 1, opacity: 1, transition: { type: 'spring', stiffness: 300, damping: 20 } } : {}} style={o.id === newOrderId ? { animation: 'flash-border 1.5s ease-in-out 3' } : {}}>
                <OrderCard order={o} onAction={handleAction} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 px-2 mb-1">
            <div className="w-3 h-3 rounded-full bg-orange-400" />
            <h2 className="text-lg font-bold text-zinc-300 uppercase tracking-wider">Preparando</h2>
            <span className="ml-auto bg-orange-500/20 text-orange-400 text-sm font-bold px-2.5 py-0.5 rounded-full">{preparing.length}</span>
          </div>
          <AnimatePresence mode="popLayout">
            {preparing.length === 0 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-zinc-900/50 rounded-2xl border-2 border-dashed border-zinc-800 p-8 flex flex-col items-center justify-center gap-2 text-zinc-600">
                <Clock size={32} />
                <p className="text-sm font-medium">Nada en preparación</p>
              </motion.div>
            )}
            {preparing.map(o => (
              <OrderCard key={o.id} order={o} onAction={handleAction} />
            ))}
          </AnimatePresence>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 px-2 mb-1">
            <div className="w-3 h-3 rounded-full bg-green-400" />
            <h2 className="text-lg font-bold text-zinc-300 uppercase tracking-wider">Listos</h2>
            <span className="ml-auto bg-green-500/20 text-green-400 text-sm font-bold px-2.5 py-0.5 rounded-full">{readys.length}</span>
          </div>
          <AnimatePresence mode="popLayout">
            {readys.length === 0 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-zinc-900/50 rounded-2xl border-2 border-dashed border-zinc-800 p-8 flex flex-col items-center justify-center gap-2 text-zinc-600">
                <Check size={32} />
                <p className="text-sm font-medium">Todo al día</p>
              </motion.div>
            )}
            {readys.map(o => (
              <OrderCard key={o.id} order={o} onAction={handleAction} />
            ))}
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-4 text-center text-zinc-700 text-xs font-mono">
        PANIKO KDS v1.0 — {orders.length} órdenes activas
      </div>
    </div>
  );
}
