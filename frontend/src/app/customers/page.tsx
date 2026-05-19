'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users, Phone, Mail, MapPin, Star, TrendingUp, Plus,
  Search, X, Save, ShoppingCart, Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/store/auth';
import { api } from '@/lib/api';
import { Customer, Order, Delivery } from '@/types';
import { Sidebar } from '@/components/layout/Sidebar';
import { Modal } from '@/components/ui/Modal';
import { StatCard } from '@/components/ui/StatCard';
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils';

interface CustomerForm {
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
}

const emptyCustomerForm: CustomerForm = {
  name: '',
  phone: '',
  email: '',
  address: '',
  notes: '',
};

export default function CustomersPage() {
  const router = useRouter();
  const { user, loading: authLoading, loadUser } = useAuth();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [form, setForm] = useState<CustomerForm>(emptyCustomerForm);
  const [saving, setSaving] = useState(false);

  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [customerDeliveries, setCustomerDeliveries] = useState<Delivery[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/auth');
      return;
    }
    fetchCustomers();
  }, [user, authLoading, router]);

  const fetchCustomers = async () => {
    try {
      const data = await api.get<Customer[]>('/customers');
      setCustomers(data);
    } catch {
      toast.error('Error al cargar clientes');
    } finally {
      setLoading(false);
    }
  };

  const filteredCustomers = useMemo(() => {
    if (!search) return customers;
    const q = search.toLowerCase();
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q))
    );
  }, [customers, search]);

  const totalCustomers = customers.length;
  const totalRevenue = customers.reduce((sum, c) => sum + c.totalSpent, 0);
  const averageSpend = customers.length ? totalRevenue / customers.length : 0;

  const openAddModal = () => {
    setForm(emptyCustomerForm);
    setAddModalOpen(true);
  };

  const handleSave = useCallback(async () => {
    if (!form.name) {
      toast.error('Ingresa un nombre');
      return;
    }
    setSaving(true);
    try {
      await api.post('/customers', {
        name: form.name,
        phone: form.phone || undefined,
        email: form.email || undefined,
        address: form.address || undefined,
        notes: form.notes || undefined,
      });
      toast.success('Cliente creado');
      setAddModalOpen(false);
      fetchCustomers();
    } catch {
      toast.error('Error al guardar cliente');
    } finally {
      setSaving(false);
    }
  }, [form]);

  const openCustomerDetail = async (customer: Customer) => {
    setSelectedCustomer(customer);
    setDetailModalOpen(true);
    setDetailLoading(true);
    try {
      const [orders, deliveries] = await Promise.all([
        api.get<Order[]>(`/customers/${customer.id}/orders`),
        api.get<Delivery[]>(`/customers/${customer.id}/deliveries`),
      ]);
      setCustomerOrders(orders);
      setCustomerDeliveries(deliveries);
    } catch {
      toast.error('Error al cargar detalles del cliente');
      setCustomerOrders([]);
      setCustomerDeliveries([]);
    } finally {
      setDetailLoading(false);
    }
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

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-paniko flex items-center justify-center animate-pulse-glow">
            <span className="text-gray-900 font-black text-lg">P</span>
          </div>
          <p className="text-gray-500 text-sm animate-pulse">Cargando clientes...</p>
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
                <Users className="w-7 h-7 text-paniko" />
                Clientes
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Gestiona tu base de clientes
              </p>
            </div>
            <button onClick={openAddModal} className="btn-primary flex items-center gap-2">
              <Plus className="w-4 h-4" />
              Agregar Cliente
            </button>
          </motion.div>

          <motion.div variants={itemVariants} className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <StatCard icon={Users} label="Total Clientes" value={totalCustomers} />
            <StatCard icon={TrendingUp} label="Ingresos Totales" value={formatCurrency(totalRevenue)} />
            <StatCard icon={Star} label="Gasto Promedio" value={formatCurrency(averageSpend)} />
          </motion.div>

          <motion.div variants={itemVariants} className="relative max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text"
              placeholder="Buscar por nombre, teléfono o correo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-premium pl-10"
            />
          </motion.div>

          <motion.div variants={itemVariants}>
            <div className="bg-white rounded-2xl border border-gray-200/50 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-50">
                      {['Nombre', 'Teléfono', 'Correo', 'Visitas', 'Total Gastado', 'Puntos', 'Acciones'].map(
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
                    {filteredCustomers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-5 py-12 text-center text-sm text-gray-500">
                          {search ? 'Ningún cliente coincide con tu búsqueda' : 'Aún no hay clientes. Haz clic en "Agregar Cliente" para crear uno.'}
                        </td>
                      </tr>
                    ) : (
                      filteredCustomers.map((customer) => (
                        <tr
                          key={customer.id}
                          className="hover:bg-gray-100 transition-colors duration-150 cursor-pointer"
                          onClick={() => openCustomerDetail(customer)}
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                                <Users className="w-5 h-5 text-paniko" />
                              </div>
                              <div>
                                <p className="text-sm font-medium text-gray-900">
                                  {customer.name}
                                </p>
                                {customer.notes && (
                                  <p className="text-xs text-gray-500 truncate max-w-[200px]">
                                    {customer.notes}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-1.5">
                              <Phone className="w-3.5 h-3.5 text-gray-500" />
                              <span className="text-sm text-gray-900 font-mono">
                                {customer.phone || '-'}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5 text-gray-500" />
                              <span className="text-sm text-gray-900">
                                {customer.email || '-'}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-sm text-gray-900 font-mono">
                            {customer.visits}
                          </td>
                          <td className="px-5 py-4 text-sm font-mono text-emerald-400 font-semibold">
                            {formatCurrency(customer.totalSpent)}
                          </td>
                          <td className="px-5 py-4">
                            <span className="badge bg-purple-50 text-paniko border-purple-200">
                              <Star className="w-3 h-3 mr-1 inline" />
                              {customer.points}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                openCustomerDetail(customer);
                              }}
                              className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900 transition-all duration-200"
                            >
                              <Users className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </main>

      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Agregar Cliente"
        size="md"
      >
        <div className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1.5">Nombre</label>
            <input
              type="text"
              placeholder="Nombre del cliente"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="input-premium"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1.5">Teléfono</label>
              <input
                type="text"
                placeholder="+57 300 123 4567"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input-premium"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1.5">Correo</label>
              <input
                type="email"
                placeholder="customer@example.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input-premium"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1.5">Dirección</label>
            <input
              type="text"
              placeholder="Dirección de entrega"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="input-premium"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1.5">Notas</label>
            <textarea
              placeholder="Notas sobre este cliente..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              rows={3}
              className="input-premium resize-none"
            />
          </div>
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200/30">
            <button onClick={() => setAddModalOpen(false)} className="btn-secondary">
              Cancelar
            </button>
            <button onClick={handleSave} disabled={saving} className="btn-primary flex items-center gap-2">
              {saving ? (
                <>
                  <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Guardando...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Guardar
                </>
              )}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title={selectedCustomer?.name || 'Detalles del Cliente'}
        size="xl"
      >
        {selectedCustomer && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200/30">
                <div className="flex items-center gap-2 text-gray-500 text-xs mb-1">
                  <Phone className="w-3.5 h-3.5" />
                  Teléfono
                </div>
                <p className="text-sm text-gray-900 font-mono">
                  {selectedCustomer.phone || 'No registrado'}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200/30">
                <div className="flex items-center gap-2 text-gray-500 text-xs mb-1">
                  <Mail className="w-3.5 h-3.5" />
                  Correo
                </div>
                <p className="text-sm text-gray-900">
                  {selectedCustomer.email || 'No registrado'}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200/30">
                <div className="flex items-center gap-2 text-gray-500 text-xs mb-1">
                  <MapPin className="w-3.5 h-3.5" />
                  Dirección
                </div>
                <p className="text-sm text-gray-900">
                  {selectedCustomer.address || 'No registrado'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="text-center p-4 rounded-xl bg-purple-50 border border-purple-200">
                <p className="text-2xl font-bold text-paniko">{selectedCustomer.visits}</p>
                <p className="text-xs text-gray-500 mt-1">Total Visitas</p>
              </div>
              <div className="text-center p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <p className="text-2xl font-bold text-emerald-400">{formatCurrency(selectedCustomer.totalSpent)}</p>
                <p className="text-xs text-gray-500 mt-1">Total Gastado</p>
              </div>
              <div className="text-center p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
                <p className="text-2xl font-bold text-amber-400">{selectedCustomer.points}</p>
                <p className="text-xs text-gray-500 mt-1">Puntos de Fidelidad</p>
              </div>
            </div>

            <div>
              <h3 className="text-base font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-paniko" />
                Historial de Pedidos
              </h3>
              {detailLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="w-6 h-6 rounded-full border-2 border-paniko/30 border-t-paniko animate-spin" />
                </div>
              ) : customerOrders.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-6">Sin pedidos aún.</p>
              ) : (
                <div className="space-y-2">
                  {customerOrders.map((order) => (
                    <div
                      key={order.id}
                      className="flex items-center justify-between p-4 rounded-xl bg-gray-50 border border-gray-200/30"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm font-medium text-gray-900">
                            Pedido #{order.id.slice(0, 8)}
                          </span>
                          <span className={`badge ${getStatusColor(order.status)}`}>
                            {order.status}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500">
                          {order.items.length} ítems — {formatDate(order.createdAt)}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-emerald-400 font-mono shrink-0 ml-4">
                        {formatCurrency(order.total)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-base font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <Truck className="w-4 h-4 text-paniko" />
                Historial de Domicilios
              </h3>
              {detailLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="w-6 h-6 rounded-full border-2 border-paniko/30 border-t-paniko animate-spin" />
                </div>
              ) : customerDeliveries.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-6">Sin domicilios aún.</p>
              ) : (
                <div className="space-y-2">
                  {customerDeliveries.map((delivery) => (
                    <div
                      key={delivery.id}
                      className="flex items-center justify-between p-4 rounded-xl bg-gray-50 border border-gray-200/30"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm font-medium text-gray-900">
                            Domicilio a {delivery.address}
                          </span>
                          <span className={`badge ${getStatusColor(delivery.status)}`}>
                            {delivery.status}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500">
                          {delivery.phone && (
                            <span className="mr-3">{delivery.phone}</span>
                          )}
                          {formatDate(delivery.createdAt)}
                        </p>
                        {delivery.instructions && (
                          <p className="text-xs text-gray-500/60 mt-0.5 italic">
                            "{delivery.instructions}"
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedCustomer.notes && (
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200/30">
                <p className="text-xs text-gray-500 mb-1">Notas</p>
                <p className="text-sm text-gray-900">{selectedCustomer.notes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
