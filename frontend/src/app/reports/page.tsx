'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart3, TrendingUp, Download, Calendar, DollarSign, ShoppingCart, PieChart as PieChartIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { useAuth } from '@/store/auth';
import { api } from '@/lib/api';
import { Sidebar } from '@/components/layout/Sidebar';
import { StatCard } from '@/components/ui/StatCard';
import { formatCurrency } from '@/lib/utils';

interface DailySale {
  date: string;
  total: number;
  orders: number;
}

interface ProductSale {
  id: string;
  name: string;
  quantity: number;
  total: number;
}

interface PaymentMethodBreakdown {
  method: string;
  total: number;
  count: number;
}

interface SalesReport {
  totalSales: number;
  totalOrders: number;
  itemsSold: number;
  averageTicket: number;
  dailySales: DailySale[];
  paymentMethods: PaymentMethodBreakdown[];
}

interface ProductsReport {
  topProducts: ProductSale[];
  paymentMethods: PaymentMethodBreakdown[];
}

interface ProductsReport {
  topProducts: ProductSale[];
  paymentMethods: PaymentMethodBreakdown[];
}

type Preset = 'today' | '7days' | '30days' | 'month' | 'custom';

const COLORS = ['#8003B0', '#A855F7', '#C084FC', '#D8B4FE', '#E9D5FF', '#F3E8FF'];
const PIE_COLORS = ['#8003B0', '#0EA5E9', '#10B981', '#F59E0B'];

function getDateRange(preset: Preset): { startDate: string; endDate: string } {
  const now = new Date();
  const end = now.toISOString().split('T')[0];

  switch (preset) {
    case 'today':
      return { startDate: end, endDate: end };
    case '7days': {
      const d = new Date(now);
      d.setDate(d.getDate() - 7);
      return { startDate: d.toISOString().split('T')[0], endDate: end };
    }
    case '30days': {
      const d = new Date(now);
      d.setDate(d.getDate() - 30);
      return { startDate: d.toISOString().split('T')[0], endDate: end };
    }
    case 'month': {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return { startDate: startOfMonth.toISOString().split('T')[0], endDate: endOfMonth.toISOString().split('T')[0] };
    }
    default:
      return { startDate: end, endDate: end };
  }
}

export default function ReportsPage() {
  const router = useRouter();
  const { user, loading: authLoading, loadUser } = useAuth();

  const [preset, setPreset] = useState<Preset>('7days');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [salesReport, setSalesReport] = useState<SalesReport | null>(null);
  const [productsReport, setProductsReport] = useState<ProductsReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/auth');
      return;
    }
    fetchReports();
  }, [user, authLoading, router, preset, customStart, customEnd]);

  const getParams = useCallback(() => {
    if (preset === 'custom') {
      return { startDate: customStart || getDateRange('7days').startDate, endDate: customEnd || getDateRange('7days').endDate };
    }
    return getDateRange(preset);
  }, [preset, customStart, customEnd]);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const params = getParams();
      const [sales, products] = await Promise.all([
        api.get<SalesReport>('/reports/sales', params),
        api.get<ProductsReport>('/reports/products', params),
      ]);
      setSalesReport(sales);
      setProductsReport(products);
    } catch {
      toast.error('Error al cargar reportes');
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    const data = { salesReport, productsReport, period: getParams() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `paniko-report-${getParams().startDate}-to-${getParams().endDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Reporte exportado');
  };

  const presets: { value: Preset; label: string }[] = [
    { value: 'today', label: 'Hoy' },
    { value: '7days', label: '7 Días' },
    { value: '30days', label: '30 Días' },
    { value: 'month', label: 'Mes' },
    { value: 'custom', label: 'Personalizado' },
  ];

  const CustomTooltip = ({ active, payload, label, formatter }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-white/80 backdrop-blur-xl border border-gray-200/50 rounded-xl px-4 py-3 shadow-md">
        <p className="text-sm text-gray-500 mb-1">{label}</p>
        {payload.map((p: any, i: number) => (
          <p key={i} className="text-sm font-semibold text-gray-900">
            {formatter ? formatter(p.value) : p.value}
          </p>
        ))}
      </div>
    );
  };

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

  if (authLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-paniko flex items-center justify-center animate-pulse-glow">
            <span className="text-gray-900 font-black text-lg">P</span>
          </div>
          <p className="text-gray-500 text-sm animate-pulse">Cargando reportes...</p>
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
                <BarChart3 className="w-7 h-7 text-paniko" />
                Reportes y Análisis
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Rendimiento de ventas y análisis de productos
              </p>
            </div>
            <button onClick={handleExport} className="btn-secondary flex items-center gap-2">
              <Download className="w-4 h-4" />
              Exportar
            </button>
          </motion.div>

          <motion.div variants={itemVariants} className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1 bg-white rounded-xl p-1 border border-gray-200/50">
              {presets.map((p) => (
                <button
                  key={p.value}
                  onClick={() => setPreset(p.value)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    preset === p.value
                      ? 'bg-paniko text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {preset === 'custom' && (
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
                  <input
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="input-premium pl-10 w-40"
                  />
                </div>
                <span className="text-gray-500">a</span>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
                  <input
                    type="date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="input-premium pl-10 w-40"
                  />
                </div>
              </div>
            )}
          </motion.div>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 rounded-full border-2 border-paniko/30 border-t-paniko animate-spin" />
                <p className="text-gray-500 text-sm">Cargando datos del reporte...</p>
              </div>
            </div>
          ) : (
            <>
              <motion.div variants={itemVariants} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <StatCard
                  icon={DollarSign}
                  label="Ventas Totales"
                  value={formatCurrency(salesReport?.totalSales || 0)}
                />
                <StatCard
                  icon={ShoppingCart}
                  label="Pedidos Totales"
                  value={salesReport?.totalOrders || 0}
                />
                <StatCard
                  icon={BarChart3}
                  label="Productos Vendidos"
                  value={salesReport?.itemsSold || 0}
                />
                <StatCard
                  icon={TrendingUp}
                  label="Ticket Promedio"
                  value={formatCurrency(salesReport?.averageTicket || 0)}
                />
              </motion.div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <motion.div variants={itemVariants} className="bg-white rounded-2xl border border-gray-200/50 shadow-sm p-6">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                      <TrendingUp className="w-5 h-5 text-paniko" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-gray-900">Ventas Diarias</h2>
                      <p className="text-xs text-gray-500">Ingresos en el período seleccionado</p>
                    </div>
                  </div>
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={salesReport?.dailySales || []}
                        margin={{ top: 5, right: 5, left: -10, bottom: 5 }}
                      >
                        <defs>
                          <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#8003B0" stopOpacity={0.4} />
                            <stop offset="100%" stopColor="#8003B0" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#2A2A3A" vertical={false} />
                        <XAxis
                          dataKey="date"
                          tick={{ fill: '#8888A0', fontSize: 11 }}
                          axisLine={{ stroke: '#2A2A3A' }}
                          tickLine={false}
                          tickFormatter={(v) => {
                            const d = new Date(v);
                            return d.toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric' });
                          }}
                        />
                        <YAxis
                          tick={{ fill: '#8888A0', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                        />
                        <Tooltip
                          content={<CustomTooltip formatter={(v: number) => formatCurrency(v)} />}
                        />
                        <Area
                          type="monotone"
                          dataKey="total"
                          name="Ventas"
                          stroke="#8003B0"
                          strokeWidth={2}
                          fill="url(#salesGradient)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </motion.div>

                <motion.div variants={itemVariants} className="bg-white rounded-2xl border border-gray-200/50 shadow-sm p-6">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                      <BarChart3 className="w-5 h-5 text-paniko" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-gray-900">Productos Más Vendidos</h2>
                      <p className="text-xs text-gray-500">Más vendidos por cantidad</p>
                    </div>
                  </div>
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={productsReport?.topProducts || []}
                        margin={{ top: 5, right: 5, left: -10, bottom: 5 }}
                        layout="vertical"
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#2A2A3A" horizontal={false} />
                        <XAxis
                          type="number"
                          tick={{ fill: '#8888A0', fontSize: 11 }}
                          axisLine={{ stroke: '#2A2A3A' }}
                          tickLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          tick={{ fill: '#8888A0', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          width={120}
                        />
                        <Tooltip
                          content={<CustomTooltip />}
                          cursor={{ fill: '#1A1A26' }}
                        />
                        <Bar
                          dataKey="quantity"
                          name="Cantidad"
                          fill="#8003B0"
                          radius={[0, 6, 6, 0]}
                          barSize={20}
                        >
                          {(productsReport?.topProducts || []).map((_, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </motion.div>
              </div>

              <motion.div variants={itemVariants} className="bg-white rounded-2xl border border-gray-200/50 shadow-sm p-6">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                    <PieChartIcon className="w-5 h-5 text-paniko" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">Métodos de Pago</h2>
                    <p className="text-xs text-gray-500">Desglose por tipo de pago</p>
                  </div>
                </div>
                <div className="h-80 flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={productsReport?.paymentMethods || []}
                        cx="50%"
                        cy="50%"
                        innerRadius={80}
                        outerRadius={140}
                        paddingAngle={4}
                        dataKey="total"
                        nameKey="method"
                      >
                        {(productsReport?.paymentMethods || []).map((_, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={PIE_COLORS[index % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        content={<CustomTooltip formatter={(v: number) => formatCurrency(v)} />}
                      />
                      <Legend
                        formatter={(value) => (
                          <span className="text-gray-900 text-sm">{value}</span>
                        )}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </motion.div>
            </>
          )}
        </motion.div>
      </main>
    </div>
  );
}
