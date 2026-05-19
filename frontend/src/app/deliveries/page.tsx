'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Truck, MapPin, Phone, Clock, CheckCircle, Circle,
  History, Package,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/store/auth';
import { api } from '@/lib/api';
import { Delivery } from '@/types';
import { Sidebar } from '@/components/layout/Sidebar';
import { formatDate, getStatusColor } from '@/lib/utils';

type ViewTab = 'active' | 'history';

export default function DeliveriesPage() {
  const router = useRouter();
  const { user, loading: authLoading, loadUser } = useAuth();

  const [activeDeliveries, setActiveDeliveries] = useState<Delivery[]>([]);
  const [allDeliveries, setAllDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);

  const [view, setView] = useState<ViewTab>('active');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/auth');
      return;
    }
    fetchData();
  }, [user, authLoading, router]);

  const fetchData = async () => {
    try {
      const [active, all] = await Promise.all([
        api.get<Delivery[]>('/deliveries/active'),
        api.get<Delivery[]>('/deliveries'),
      ]);
      setActiveDeliveries(active);
      setAllDeliveries(all);
    } catch {
      toast.error('Error al cargar domicilios');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = useCallback(async (deliveryId: string, status: string) => {
    setUpdatingId(deliveryId);
    try {
      await api.put(`/deliveries/${deliveryId}`, { status });
      toast.success(`Estado del domicilio actualizado a ${status}`);
      fetchData();
    } catch {
      toast.error('Error al actualizar domicilio');
    } finally {
      setUpdatingId(null);
    }
  }, []);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.06 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } },
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-paniko flex items-center justify-center animate-pulse-glow">
            <span className="text-gray-900 font-black text-lg">P</span>
          </div>
          <p className="text-gray-500 text-sm animate-pulse">Cargando domicilios...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-white">
      <Sidebar />
      <main className="flex-1 overflow-auto ml-64">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="p-8 space-y-8"
        >
          <motion.div variants={itemVariants} className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center gap-3">
                <Truck className="w-7 h-7 text-paniko" />
                Domicilios
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Rastrea y gestiona pedidos a domicilio
              </p>
            </div>
            <div className="flex items-center gap-2 bg-white rounded-xl p-1 border border-gray-200/50">
              <button
                onClick={() => setView('active')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 flex items-center gap-2 ${
                  view === 'active'
                    ? 'bg-paniko text-gray-900 shadow-sm'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                <Truck className="w-4 h-4" />
                Activos
              </button>
              <button
                onClick={() => setView('history')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 flex items-center gap-2 ${
                  view === 'history'
                    ? 'bg-paniko text-gray-900 shadow-sm'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                <History className="w-4 h-4" />
                Historial
              </button>
            </div>
          </motion.div>

          {view === 'active' && (
            <>
              <motion.div variants={itemVariants} className="flex items-center gap-2 text-gray-500 text-sm">
                <Package className="w-4 h-4" />
                <span>{activeDeliveries.length} {activeDeliveries.length !== 1 ? 'domicilios activos' : 'domicilio activo'}</span>
              </motion.div>

              {activeDeliveries.length === 0 ? (
                <motion.div variants={itemVariants} className="bg-white rounded-2xl border border-gray-200/50 shadow-sm p-12 text-center">
                  <Truck className="w-12 h-12 text-gray-500/30 mx-auto mb-4" />
                  <p className="text-gray-500 text-sm">Sin domicilios activos</p>
                </motion.div>
              ) : (
                <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {activeDeliveries.map((delivery) => (
                    <motion.div
                      key={delivery.id}
                      layout
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.3 }}
                      className="bg-white rounded-2xl border border-gray-200/50 shadow-sm p-6 hover:border-paniko transition-all duration-300"
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                            <Truck className="w-5 h-5 text-paniko" />
                          </div>
                          <div>
                            <p className="text-base font-semibold text-gray-900">
                              {delivery.customer.name}
                            </p>
                            <span className={`badge ${getStatusColor(delivery.status)} mt-1`}>
                              {delivery.status}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3 mb-5">
                        <div className="flex items-start gap-3">
                          <MapPin className="w-4 h-4 text-gray-500 mt-0.5 shrink-0" />
                          <div>
                            <p className="text-sm text-gray-900">{delivery.address}</p>
                            {delivery.customer.address && delivery.customer.address !== delivery.address && (
                              <p className="text-xs text-gray-500 mt-0.5">
                                Dirección registrada: {delivery.customer.address}
                              </p>
                            )}
                          </div>
                        </div>
                        {delivery.phone && (
                          <div className="flex items-center gap-3">
                            <Phone className="w-4 h-4 text-gray-500 shrink-0" />
                            <span className="text-sm text-gray-900 font-mono">{delivery.phone}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-3">
                          <Clock className="w-4 h-4 text-gray-500 shrink-0" />
                          <span className="text-sm text-gray-500">
                            {formatDate(delivery.createdAt)}
                          </span>
                        </div>
                        {delivery.estimatedTime && (
                          <div className="flex items-center gap-3">
                            <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                            <span className="text-sm text-amber-400 font-medium">
                              Est. {delivery.estimatedTime} min
                            </span>
                          </div>
                        )}
                      </div>

                      {delivery.instructions && (
                        <div className="mb-5 p-3 rounded-xl bg-gray-50 border border-gray-200/30">
                          <p className="text-xs text-gray-500 mb-1">Instrucciones</p>
                          <p className="text-sm text-gray-900 italic">
                            "{delivery.instructions}"
                          </p>
                        </div>
                      )}

                      <div className="flex gap-2 pt-4 border-t border-gray-200/30">
                        {delivery.status === 'PREPARING' && (
                          <button
                            onClick={() => handleStatusUpdate(delivery.id, 'READY')}
                            disabled={updatingId === delivery.id}
                            className="flex-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-emerald-500/20 active:scale-[0.98] transition-all duration-200 disabled:opacity-50 flex items-center justify-center gap-2"
                          >
                            {updatingId === delivery.id ? (
                              <div className="w-4 h-4 rounded-full border-2 border-emerald-400/30 border-t-emerald-400 animate-spin" />
                            ) : (
                              <CheckCircle className="w-4 h-4" />
                            )}
                            Listo
                          </button>
                        )}
                        {delivery.status === 'READY' && (
                          <button
                            onClick={() => handleStatusUpdate(delivery.id, 'DELIVERED')}
                            disabled={updatingId === delivery.id}
                            className="flex-1 bg-purple-500/10 text-purple-400 border border-purple-500/30 px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-purple-500/20 active:scale-[0.98] transition-all duration-200 disabled:opacity-50 flex items-center justify-center gap-2"
                          >
                            {updatingId === delivery.id ? (
                              <div className="w-4 h-4 rounded-full border-2 border-purple-400/30 border-t-purple-400 animate-spin" />
                            ) : (
                              <CheckCircle className="w-4 h-4" />
                            )}
                            Entregado
                          </button>
                        )}
                        {delivery.status === 'PENDING' && (
                          <button
                            onClick={() => handleStatusUpdate(delivery.id, 'PREPARING')}
                            disabled={updatingId === delivery.id}
                            className="flex-1 bg-blue-500/10 text-blue-400 border border-blue-500/30 px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-500/20 active:scale-[0.98] transition-all duration-200 disabled:opacity-50 flex items-center justify-center gap-2"
                          >
                            {updatingId === delivery.id ? (
                              <div className="w-4 h-4 rounded-full border-2 border-blue-400/30 border-t-blue-400 animate-spin" />
                            ) : (
                              <Circle className="w-4 h-4" />
                            )}
                            Preparando
                          </button>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </>
          )}

          {view === 'history' && (
            <motion.div variants={itemVariants}>
              <div className="bg-white rounded-2xl border border-gray-200/50 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-gray-50">
                        {['Cliente', 'Dirección', 'Teléfono', 'Estado', 'Fecha', 'Entregado'].map(
                          (header) => (
                            <th
                              key={header}
                              className="px-5 py-3.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider"
                            >
                              {header}
                            </th>
                          )
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200/30">
                      {allDeliveries.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-5 py-12 text-center text-sm text-gray-500">
                            Sin historial de domicilios
                          </td>
                        </tr>
                      ) : (
                        allDeliveries.map((delivery) => (
                          <tr
                            key={delivery.id}
                            className="hover:bg-gray-50 transition-colors duration-150"
                          >
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-lg bg-purple-50 flex items-center justify-center">
                                  <Truck className="w-4 h-4 text-paniko" />
                                </div>
                                <span className="text-sm font-medium text-gray-900">
                                  {delivery.customer.name}
                                </span>
                              </div>
                            </td>
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                                <span className="text-sm text-gray-900 truncate max-w-[250px]">
                                  {delivery.address}
                                </span>
                              </div>
                            </td>
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-1.5">
                                <Phone className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                                <span className="text-sm text-gray-900 font-mono">
                                  {delivery.phone || '-'}
                                </span>
                              </div>
                            </td>
                            <td className="px-5 py-4">
                              <span className={`badge ${getStatusColor(delivery.status)}`}>
                                {delivery.status}
                              </span>
                            </td>
                            <td className="px-5 py-4 text-sm text-gray-500 font-mono">
                              {formatDate(delivery.createdAt)}
                            </td>
                            <td className="px-5 py-4 text-sm text-gray-500 font-mono">
                              {delivery.deliveredAt
                                ? formatDate(delivery.deliveredAt)
                                : '-'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}
        </motion.div>
      </main>
    </div>
  );
}
