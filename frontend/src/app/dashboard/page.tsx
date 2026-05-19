'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  LayoutDashboard, ShoppingCart, TrendingUp, DollarSign, Clock, Star,
  AlertTriangle, Package, Bell, BellOff, ChevronRight,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { useAuth } from '@/store/auth';
import { api } from '@/lib/api';
import { DashboardData, InventoryAlert, Ingredient } from '@/types';
import { Sidebar } from '@/components/layout/Sidebar';
import { StatCard } from '@/components/ui/StatCard';
import { formatCurrency, formatDate } from '@/lib/utils';

interface PeriodSales { date: string; total: number; orders: number; }

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading: authLoading, loadUser } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [periodSales, setPeriodSales] = useState<PeriodSales[]>([]);
  const [alerts, setAlerts] = useState<InventoryAlert[]>([]);
  const [lowStockItems, setLowStockItems] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadUser(); }, [loadUser]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.replace('/auth'); return; }
    if (user.role !== 'ADMIN') { router.replace('/pos'); return; }
    fetchData();
  }, [user, authLoading, router]);

  const fetchData = async () => {
    try {
      const [dashboard, sales, alertData] = await Promise.all([
        api.get<DashboardData>('/reports/dashboard'),
        api.get<PeriodSales[]>('/orders/stats/period', { days: '7' }),
        api.get<InventoryAlert[]>('/inventory/alerts/all'),
      ]);
      setData(dashboard);
      setPeriodSales(sales);
      setAlerts(alertData);

      const summary = await api.get<{ alerts: Ingredient[] }>('/inventory/summary');
      setLowStockItems(summary.alerts || []);
    } catch {} finally { setLoading(false); }
  };

  const handleAckAlert = async (id: string) => {
    try { await api.put(`/inventory/alerts/${id}/acknowledge`); fetchData(); } catch {}
  };

  const handleAckAll = async () => {
    try { await api.put('/inventory/alerts/acknowledge-all'); fetchData(); } catch {}
  };

  if (authLoading || loading || !data) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-paniko flex items-center justify-center animate-pulse-glow">
            <span className="text-white font-black text-lg">P</span>
          </div>
          <p className="text-gray-500 text-sm animate-pulse">Cargando dashboard...</p>
        </div>
      </div>
    );
  }

  const containerVariants = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.08 } } };
  const itemVariants = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } } };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-white/80 backdrop-blur-xl border border-gray-200/50 rounded-xl px-4 py-3 shadow-md">
        <p className="text-sm text-gray-500 mb-1">{label}</p>
        {payload.map((p: any, i: number) => (
          <p key={i} className="text-sm font-semibold text-gray-900">
            {p.name === 'total' ? formatCurrency(p.value) : p.value}
          </p>
        ))}
      </div>
    );
  };

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      <main className="flex-1 overflow-auto ml-64">
        <motion.div variants={containerVariants} initial="hidden" animate="visible" className="p-8 space-y-6">

          <motion.div variants={itemVariants} className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center gap-3">
                <LayoutDashboard className="w-7 h-7 text-paniko" />
                Dashboard
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                {user ? `Bienvenido, ${user.name} — resumen de tu restaurante` : 'Cargando...'}
              </p>
            </div>
            <div className="bg-white/80 backdrop-blur-xl border border-gray-200/50 px-4 py-2 rounded-xl flex items-center gap-2">
              <Clock className="w-4 h-4 text-paniko" />
              <span className="text-xs text-gray-500 font-mono">
                {new Date().toLocaleDateString('es-CO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </span>
            </div>
          </motion.div>

          {/* ALERTS BANNER */}
          {alerts.length > 0 && (
            <motion.div variants={itemVariants}>
              <div className="bg-red-50 border border-red-200 rounded-2xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-red-500" />
                    <span className="font-bold text-red-700">{alerts.length} alerta{alerts.length > 1 ? 's' : ''} de inventario</span>
                  </div>
                  <button onClick={handleAckAll} className="btn-secondary text-xs flex items-center gap-1.5">
                    <BellOff className="w-3.5 h-3.5" />
                    Silenciar todo
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {alerts.slice(0, 5).map(a => (
                    <div key={a.id} className="flex items-center gap-2 bg-white rounded-xl px-3 py-1.5 border border-red-200">
                      <Package className="w-3.5 h-3.5 text-red-400" />
                      <span className="text-sm font-medium text-red-700">{a.ingredient?.name}</span>
                      <button onClick={() => handleAckAlert(a.id)} className="text-red-300 hover:text-red-600 transition-colors">
                        <Bell className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {alerts.length > 5 && <span className="text-sm text-red-500 self-center">+{alerts.length - 5} más</span>}
                </div>
              </div>
            </motion.div>
          )}

          <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard icon={ShoppingCart} label="Pedidos Hoy" value={data.todayOrders} />
            <StatCard icon={DollarSign} label="Ventas Hoy" value={formatCurrency(data.todaySales)} />
            <StatCard icon={TrendingUp} label="Ticket Promedio" value={formatCurrency(data.averageTicket)} />
            <StatCard icon={Clock} label="Pedidos Activos" value={data.activeOrders} />
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <motion.div variants={itemVariants} className="bg-white rounded-2xl border border-gray-200/50 shadow-sm p-6">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                    <Star className="w-5 h-5 text-paniko" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-gray-900">Productos Más Vendidos</h2>
                    <p className="text-xs text-gray-500">Top productos</p>
                  </div>
                </div>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.topProducts} margin={{ top: 5, right: 5, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E5EA" vertical={false} />
                    <XAxis dataKey="productName" tick={{ fill: '#86868B', fontSize: 10 }} axisLine={{ stroke: '#E5E5EA' }} tickLine={false} />
                    <YAxis tick={{ fill: '#86868B', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: '#F5F5F7' }} />
                    <Bar dataKey="_sum.quantity" name="Cantidad" fill="#8003B0" radius={[6, 6, 0, 0]} barSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </motion.div>

            <motion.div variants={itemVariants} className="bg-white rounded-2xl border border-gray-200/50 shadow-sm p-6">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-paniko" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-gray-900">Ventas 7 Días</h2>
                    <p className="text-xs text-gray-500">Tendencia</p>
                  </div>
                </div>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={periodSales} margin={{ top: 5, right: 5, left: -10, bottom: 5 }}>
                    <defs>
                      <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#8003B0" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="#8003B0" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E5EA" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: '#86868B', fontSize: 10 }} axisLine={{ stroke: '#E5E5EA' }} tickLine={false}
                      tickFormatter={v => new Date(v).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric' })} />
                    <YAxis tick={{ fill: '#86868B', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                    <Tooltip content={<CustomTooltip />} />
                    <Area type="monotone" dataKey="total" name="total" stroke="#8003B0" strokeWidth={2} fill="url(#salesGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </motion.div>
          </div>

          {/* LOW STOCK SECTION */}
          {lowStockItems.length > 0 && (
            <motion.div variants={itemVariants}>
              <div className="bg-white rounded-2xl border border-amber-200/50 shadow-sm p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                      <AlertTriangle className="w-5 h-5 text-amber-500" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-gray-900">Stock Bajo</h2>
                      <p className="text-xs text-gray-500">Insumos que necesitan reposición</p>
                    </div>
                  </div>
                  <button onClick={() => router.push('/inventory')} className="btn-secondary text-xs flex items-center gap-1.5">
                    Ver inventario <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {lowStockItems.slice(0, 10).map(item => (
                    <div key={item.id} className="bg-amber-50/50 rounded-xl p-3 border border-amber-100">
                      <p className="text-sm font-medium text-gray-900 truncate">{item.name}</p>
                      <div className="flex items-center justify-between mt-1">
                        <span className={`text-lg font-bold font-mono ${item.stock === 0 ? 'text-red-500' : 'text-amber-500'}`}>
                          {item.stock}
                        </span>
                        <span className="text-xs text-gray-400">{item.unit}</span>
                      </div>
                      <div className="w-full bg-amber-200 rounded-full h-1.5 mt-1.5">
                        <div className={`h-1.5 rounded-full ${item.stock === 0 ? 'bg-red-500' : 'bg-amber-400'}`}
                          style={{ width: `${Math.min(100, (item.stock / (item.minStock || 1)) * 100)}%` }} />
                      </div>
                      <p className="text-xs text-gray-400 mt-1">Mín: {item.minStock}</p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* RECENT ACTIVITY */}
          <motion.div variants={itemVariants} className="bg-white rounded-2xl border border-gray-200/50 shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                  <Clock className="w-5 h-5 text-paniko" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900">Actividad Reciente</h2>
                  <p className="text-xs text-gray-500">Últimas acciones</p>
                </div>
              </div>
            </div>
            <div className="space-y-1 max-h-64 overflow-y-auto">
              {data.recentActivity.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-6">Sin actividad reciente</p>
              ) : data.recentActivity.map((activity, i) => (
                <motion.div key={activity.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-50/50 transition-colors group">
                  <div className="w-8 h-8 rounded-lg bg-purple-50 flex items-center justify-center shrink-0">
                    <span className="text-xs font-bold text-paniko uppercase">{activity.user.name.charAt(0)}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-900">
                      <span className="font-medium">{activity.user.name}</span>
                      {' '}<span className="text-gray-600">{activity.action}</span>
                    </p>
                    {activity.details && <p className="text-xs text-gray-400 truncate">{activity.details}</p>}
                  </div>
                  <span className="text-xs text-gray-400 shrink-0 font-mono">{formatDate(activity.createdAt)}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>

        </motion.div>
      </main>
    </div>
  );
}