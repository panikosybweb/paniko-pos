'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Boxes, AlertTriangle, TrendingUp, TrendingDown, Plus, History,
  Search, X, Save, ArrowUpDown, CheckCircle, Bell, BellOff,
  Package, Truck, ChevronRight, Edit2, Trash2, AlertCircle,
  ArrowRight, MinusCircle, RefreshCw, Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/store/auth';
import { api } from '@/lib/api';
import {
  Ingredient, IngredientCategory, Supplier, Recipe,
  InventoryMovement, InventoryAlert, InventorySummary,
} from '@/types';
import { Sidebar } from '@/components/layout/Sidebar';
import { Modal } from '@/components/ui/Modal';
import { formatCurrency } from '@/lib/utils';

type FilterTab = 'all' | 'good' | 'low' | 'out';
type MovementFilter = 'IN' | 'OUT' | 'ADJUSTMENT' | 'PURCHASE' | 'LOSS' | 'CORRECTION';

interface IngredientForm {
  name: string;
  stock: string;
  minStock: string;
  unit: string;
  cost: string;
  categoryId: string;
  supplierId: string;
}

interface MovementForm {
  type: MovementFilter;
  quantity: string;
  description: string;
}

interface RecipeForm {
  ingredientId: string;
  quantity: string;
  unit: string;
}

const emptyForm: IngredientForm = {
  name: '', stock: '', minStock: '', unit: '', cost: '', categoryId: '', supplierId: '',
};
const emptyMovement: MovementForm = { type: 'IN', quantity: '', description: '' };
const emptyRecipe: RecipeForm = { ingredientId: '', quantity: '', unit: 'units' };

const STOCK_COLORS: Record<string, string> = {
  good: 'bg-emerald-50 text-emerald-600 border-emerald-200',
  low: 'bg-amber-50 text-amber-600 border-amber-200',
  out: 'bg-red-50 text-red-600 border-red-200',
};

const MOVEMENT_ICONS: Record<string, typeof TrendingUp> = {
  IN: TrendingUp, OUT: TrendingDown, ADJUSTMENT: ArrowUpDown,
  PURCHASE: Truck, LOSS: MinusCircle, CORRECTION: RefreshCw,
};

const MOVEMENT_COLORS: Record<string, string> = {
  IN: 'bg-emerald-500/10 text-emerald-500',
  OUT: 'bg-red-500/10 text-red-500',
  ADJUSTMENT: 'bg-blue-500/10 text-blue-500',
  PURCHASE: 'bg-purple-500/10 text-purple-500',
  LOSS: 'bg-orange-500/10 text-orange-500',
  CORRECTION: 'bg-cyan-500/10 text-cyan-500',
};

export default function InventoryPage() {
  const router = useRouter();
  const { user, loadUser } = useAuth();

  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [alerts, setAlerts] = useState<InventoryAlert[]>([]);
  const [categories, setCategories] = useState<IngredientCategory[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);

  const [filter, setFilter] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<Ingredient | null>(null);
  const [form, setForm] = useState<IngredientForm>(emptyForm);
  const [saving, setSaving] = useState(false);

  const [movementOpen, setMovementOpen] = useState(false);
  const [movementTarget, setMovementTarget] = useState<Ingredient | null>(null);
  const [movementForm, setMovementForm] = useState<MovementForm>(emptyMovement);
  const [movementSaving, setMovementSaving] = useState(false);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyTarget, setHistoryTarget] = useState<Ingredient | null>(null);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [recipesOpen, setRecipesOpen] = useState(false);
  const [recipesTarget, setRecipesTarget] = useState<Ingredient | null>(null);
  const [productRecipes, setProductRecipes] = useState<Recipe[]>([]);
  const [allIngredients, setAllIngredients] = useState<Ingredient[]>([]);
  const [recipeForm, setRecipeForm] = useState<RecipeForm>(emptyRecipe);
  const [recipeSaving, setRecipeSaving] = useState(false);

  useEffect(() => { loadUser(); }, [loadUser]);
  useEffect(() => {
    if (!user) router.replace('/auth');
    else fetchData();
  }, [user, router]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [ingData, sumData, alertData, catData] = await Promise.all([
        api.get<Ingredient[]>('/inventory').catch(() => [] as Ingredient[]),
        api.get<InventorySummary>('/inventory/summary').catch(() => null as InventorySummary | null),
        api.get<InventoryAlert[]>('/inventory/alerts/all').catch(() => [] as InventoryAlert[]),
        api.get<IngredientCategory[]>('/inventory/categories').catch(() => [] as IngredientCategory[]),
      ]);
      setIngredients(ingData);
      setSummary(sumData);
      setAlerts(alertData);
      setCategories(catData);
      setSuppliers([]);
    } catch { toast.error('Error cargando inventario'); }
    finally { setLoading(false); }
  };

  const filtered = useMemo(() => {
    let list = [...ingredients];
    if (filter === 'low') list = list.filter(i => i.stock <= i.minStock && i.stock > 0);
    else if (filter === 'out') list = list.filter(i => i.stock === 0);
    else if (filter === 'good') list = list.filter(i => i.stock > i.minStock);
    if (search) list = list.filter(i => i.name.toLowerCase().includes(search.toLowerCase()));
    return list;
  }, [ingredients, filter, search]);

  const getStatus = (i: Ingredient) => {
    if (i.stock === 0) return 'out';
    if (i.stock <= i.minStock) return 'low';
    return 'good';
  };

  const openAdd = () => { setEditingIngredient(null); setForm(emptyForm); setAddModalOpen(true); };
  const openEdit = (i: Ingredient) => {
    setEditingIngredient(i);
    setForm({
      name: i.name, stock: String(i.stock), minStock: String(i.minStock),
      unit: i.unit, cost: String(i.cost), categoryId: i.categoryId || '', supplierId: i.supplierId || '',
    });
    setAddModalOpen(true);
  };

  const handleDelete = async (i: Ingredient) => {
    if (!confirm(`¿Eliminar "${i.name}"? Esta acción no se puede deshacer.`)) return;
    try {
      await api.delete(`/inventory/${i.id}`);
      toast.success('Eliminado correctamente');
      fetchData();
    } catch { toast.error('Error al eliminar'); }
  };

  const handleSave = useCallback(async () => {
    if (!form.name.trim()) { toast.error('Nombre requerido'); return; }
    setSaving(true);
    try {
      const body = {
        name: form.name.trim(),
        stock: parseFloat(form.stock) || 0,
        minStock: parseFloat(form.minStock) || 0,
        unit: form.unit || 'units',
        cost: parseFloat(form.cost) || 0,
        categoryId: form.categoryId || undefined,
        supplierId: form.supplierId || undefined,
      };
      if (editingIngredient) {
        await api.put(`/inventory/${editingIngredient.id}`, body);
        toast.success('Actualizado');
      } else {
        await api.post('/inventory', body);
        toast.success('Creado');
      }
      setAddModalOpen(false);
      fetchData();
    } catch { toast.error('Error al guardar'); }
    finally { setSaving(false); }
  }, [form, editingIngredient]);

  const openMovement = (i: Ingredient) => { setMovementTarget(i); setMovementForm(emptyMovement); setMovementOpen(true); };
  const handleMovement = useCallback(async () => {
    if (!movementTarget || !movementForm.quantity) { toast.error('Cantidad requerida'); return; }
    setMovementSaving(true);
    try {
      await api.post(`/inventory/${movementTarget.id}/movements`, {
        type: movementForm.type,
        quantity: parseFloat(movementForm.quantity),
        description: movementForm.description || undefined,
      });
      toast.success('Movimiento registrado');
      setMovementOpen(false);
      fetchData();
    } catch { toast.error('Error al registrar'); }
    finally { setMovementSaving(false); }
  }, [movementTarget, movementForm]);

  const openHistory = async (i: Ingredient) => {
    setHistoryTarget(i); setHistoryOpen(true); setHistoryLoading(true);
    try {
      const data = await api.get<InventoryMovement[]>(`/inventory/movements?ingredientId=${i.id}&limit=50`);
      setMovements(data);
    } catch { setMovements([]); }
    finally { setHistoryLoading(false); }
  };

  const openRecipes = async (i: Ingredient) => {
    setRecipesTarget(i); setRecipesOpen(true);
    try {
      const [recipes, all] = await Promise.all([
        api.get<Recipe[]>(`/inventory/${i.id}/recipes`),
        api.get<Ingredient[]>('/inventory/all'),
      ]);
      setProductRecipes(recipes);
      setAllIngredients(all.filter(ing => ing.id !== i.id));
    } catch { setProductRecipes([]); }
  };

  const handleAddRecipe = async () => {
    if (!recipeForm.ingredientId || !recipeForm.quantity) { toast.error('Completa los campos'); return; }
    setRecipeSaving(true);
    try {
      await api.post(`/inventory/${recipesTarget?.id}/recipes`, {
        ingredientId: recipeForm.ingredientId,
        quantity: parseFloat(recipeForm.quantity),
        unit: recipeForm.unit || 'units',
      });
      toast.success('Ingrediente agregado a receta');
      const recipes = await api.get<Recipe[]>(`/inventory/${recipesTarget?.id}/recipes`);
      setProductRecipes(recipes);
      setRecipeForm(emptyRecipe);
    } catch { toast.error('Error al agregar'); }
    finally { setRecipeSaving(false); }
  };

  const handleAckAlert = async (id: string) => {
    try {
      await api.put(`/inventory/alerts/${id}/acknowledge`);
      fetchData();
    } catch { toast.error('Error'); }
  };

  const handleAckAll = async () => {
    try {
      await api.put('/inventory/alerts/acknowledge-all');
      fetchData();
    } catch { toast.error('Error'); }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
  };
  const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } },
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-paniko flex items-center justify-center animate-pulse-glow">
            <span className="text-white font-black text-lg">P</span>
          </div>
          <p className="text-gray-500 text-sm animate-pulse">Cargando inventario...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      <main className="flex-1 overflow-auto ml-64">
        <motion.div variants={containerVariants} initial="hidden" animate="visible" className="p-6 space-y-5">

          {/* HEADER */}
          <motion.div variants={itemVariants} className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center gap-3">
                <Boxes className="w-7 h-7 text-paniko" />
                Inventario
              </h1>
              <p className="text-sm text-gray-500 mt-1">Ingredientes, stock y recetas</p>
            </div>
            <div className="flex items-center gap-3">
              {alerts.length > 0 && (
                <button onClick={handleAckAll} className="btn-secondary flex items-center gap-2 text-sm">
                  <BellOff className="w-4 h-4" />
                  Silenciar alertas
                </button>
              )}
              <button onClick={openAdd} className="btn-primary flex items-center gap-2">
                <Plus className="w-4 h-4" />
                Agregar insumo
              </button>
            </div>
          </motion.div>

          {/* ALERTS BANNER */}
          {alerts.length > 0 && (
            <motion.div variants={itemVariants}>
              <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <AlertTriangle className="w-5 h-5 text-red-500" />
                  <span className="font-semibold text-red-700">{alerts.length} alerta{alerts.length > 1 ? 's' : ''} de inventario</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {alerts.slice(0, 6).map(a => (
                    <div key={a.id} className="flex items-center gap-2 bg-white rounded-xl px-3 py-1.5 border border-red-200">
                      <span className="text-sm font-medium text-red-700">{a.ingredient?.name || 'Insumo'}</span>
                      <button onClick={() => handleAckAlert(a.id)} className="text-red-400 hover:text-red-600 transition-colors">
                        <CheckCircle className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {alerts.length > 6 && <span className="text-sm text-red-500 self-center">+{alerts.length - 6} mÃ¡s</span>}
                </div>
              </div>
            </motion.div>
          )}

          {/* SUMMARY CARDS */}
          <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-gray-200/50 p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center">
                  <Package className="w-5 h-5 text-paniko" />
                </div>
                <span className="text-sm font-medium text-gray-500">Total Insumos</span>
              </div>
              <p className="text-2xl font-extrabold text-gray-900">{summary?.totalIngredients || 0}</p>
              <p className="text-xs text-gray-400 mt-1">{ingredients.length} activos</p>
            </div>

            <div className="bg-white rounded-2xl border border-gray-200/50 p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-emerald-500" />
                </div>
                <span className="text-sm font-medium text-gray-500">Valor Stock</span>
              </div>
              <p className="text-2xl font-extrabold text-gray-900">{formatCurrency(summary?.totalValue || 0)}</p>
              <p className="text-xs text-gray-400 mt-1">Costo total</p>
            </div>

            <div className="bg-white rounded-2xl border border-gray-200/50 p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-amber-500" />
                </div>
                <span className="text-sm font-medium text-gray-500">Stock Bajo</span>
              </div>
              <p className="text-2xl font-extrabold text-amber-600">{summary?.lowStock || 0}</p>
              <p className="text-xs text-gray-400 mt-1">Necesitan reposiciÃ³n</p>
            </div>

            <div className="bg-white rounded-2xl border border-gray-200/50 p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center">
                  <AlertCircle className="w-5 h-5 text-red-500" />
                </div>
                <span className="text-sm font-medium text-gray-500">Agotados</span>
              </div>
              <p className="text-2xl font-extrabold text-red-600">{summary?.outOfStock || 0}</p>
              <p className="text-xs text-gray-400 mt-1">Stock cero</p>
            </div>
          </motion.div>

          {/* FILTER TABS + SEARCH */}
          <motion.div variants={itemVariants} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex bg-white rounded-xl p-1 border border-gray-200/50 shadow-sm">
              {(['all', 'good', 'low', 'out'] as FilterTab[]).map(tab => (
                <button key={tab} onClick={() => setFilter(tab)} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${filter === tab ? 'bg-paniko text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                  {tab === 'all' ? 'Todos' : tab === 'good' ? 'En Stock' : tab === 'low' ? 'Stock Bajo' : 'Agotados'}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input type="text" placeholder="Buscar insumo..." value={search} onChange={e => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:border-paniko focus:ring-1 focus:ring-paniko/30 transition-all" />
            </div>
          </motion.div>

          {/* TABLE */}
          <motion.div variants={itemVariants}>
            <div className="bg-white rounded-2xl border border-gray-200/50 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-50/50">
                      {['Insumo', 'Stock', 'Stock MÃ­n', 'Unidad', 'Costo/U', 'Valor Total', 'Estado', 'Acciones'].map(h => (
                        <th key={h} className="px-4 py-3.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-12 text-center text-sm text-gray-400">
                          {search ? 'Sin resultados' : 'Sin insumos registrados'}
                        </td>
                      </tr>
                    ) : filtered.map(ing => {
                      const status = getStatus(ing);
                      const totalValue = ing.stock * ing.cost;
                      return (
                        <tr key={ing.id} className="hover:bg-gray-50/50 transition-colors group">
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-lg bg-purple-50 flex items-center justify-center shrink-0">
                                <Package className="w-4 h-4 text-paniko" />
                              </div>
                              <div>
                                <p className="text-sm font-medium text-gray-900">{ing.name}</p>
                                {ing.category && <p className="text-xs text-gray-400">{ing.category.name}</p>}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className={`font-mono font-bold text-sm ${status === 'out' ? 'text-red-500' : status === 'low' ? 'text-amber-500' : 'text-emerald-600'}`}>
                              {ing.stock}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-sm text-gray-500 font-mono">{ing.minStock}</td>
                          <td className="px-4 py-3.5 text-sm text-gray-700">{ing.unit}</td>
                          <td className="px-4 py-3.5 text-sm text-gray-500 font-mono">{formatCurrency(ing.cost)}</td>
                          <td className="px-4 py-3.5 text-sm text-gray-500 font-mono">{formatCurrency(totalValue)}</td>
                          <td className="px-4 py-3.5">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${STOCK_COLORS[status]}`}>
                              {status === 'out' ? 'Agotado' : status === 'low' ? 'Stock Bajo' : 'En Stock'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button onClick={() => openRecipes(ing)} title="Recetas" className="p-1.5 rounded-lg text-gray-400 hover:bg-purple-50 hover:text-paniko transition-all">
                                <ArrowRight className="w-4 h-4" />
                              </button>
                              <button onClick={() => openMovement(ing)} title="Movimiento" className="p-1.5 rounded-lg text-gray-400 hover:bg-blue-50 hover:text-blue-600 transition-all">
                                <ArrowUpDown className="w-4 h-4" />
                              </button>
                              <button onClick={() => openHistory(ing)} title="Historial" className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 transition-all">
                                <History className="w-4 h-4" />
                              </button>
                              <button onClick={() => openEdit(ing)} title="Editar" className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 transition-all">
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button onClick={() => handleDelete(ing)} title="Eliminar" className="p-1.5 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600 transition-all">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>

        </motion.div>
      </main>

      {/* ADD/EDIT MODAL */}
      <Modal open={addModalOpen} onClose={() => setAddModalOpen(false)} title={editingIngredient ? 'Editar Insumo' : 'Nuevo Insumo'} size="md">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1.5">Nombre</label>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="input-premium" placeholder="Nombre del insumo" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1.5">Stock actual</label>
              <input type="number" step="0.01" min="0" value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })} className="input-premium" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1.5">Stock mÃ­nimo</label>
              <input type="number" step="0.01" min="0" value={form.minStock} onChange={e => setForm({ ...form, minStock: e.target.value })} className="input-premium" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1.5">Unidad</label>
              <input value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })} className="input-premium" placeholder="kg, L, unidades..." />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1.5">Costo por unidad</label>
              <input type="number" step="0.01" min="0" value={form.cost} onChange={e => setForm({ ...form, cost: e.target.value })} className="input-premium" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1.5">CategorÃ­a</label>
              <select value={form.categoryId} onChange={e => setForm({ ...form, categoryId: e.target.value })} className="input-premium">
                <option value="">Sin categorÃ­a</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1.5">Proveedor</label>
              <select value={form.supplierId} onChange={e => setForm({ ...form, supplierId: e.target.value })} className="input-premium">
                <option value="">Sin proveedor</option>
                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
            <button onClick={() => setAddModalOpen(false)} className="btn-secondary">Cancelar</button>
            <button onClick={handleSave} disabled={saving} className="btn-primary flex items-center gap-2">
              {saving ? <><div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />Guardando...</> : <><Save className="w-4 h-4" />{editingIngredient ? 'Actualizar' : 'Crear'}</>}
            </button>
          </div>
        </div>
      </Modal>

      {/* MOVEMENT MODAL */}
      <Modal open={movementOpen} onClose={() => setMovementOpen(false)} title={`Movimiento â€” ${movementTarget?.name}`} size="sm">
        <div className="space-y-4">
          <div className="bg-gray-50 rounded-xl p-3">
            <p className="text-xs text-gray-500 mb-1">Stock actual</p>
            <p className="text-xl font-bold font-mono text-gray-900">{movementTarget?.stock} {movementTarget?.unit}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1.5">Tipo de movimiento</label>
            <div className="grid grid-cols-3 gap-2">
              {(['IN', 'OUT', 'ADJUSTMENT'] as MovementFilter[]).map(type => {
                const Icon = MOVEMENT_ICONS[type] || ArrowUpDown;
                return (
                  <button key={type} onClick={() => setMovementForm({ ...movementForm, type })} className={`flex flex-col items-center gap-1 p-3 rounded-xl border text-sm font-medium transition-all ${movementForm.type === type ? `${MOVEMENT_COLORS[type]} border-current` : 'bg-gray-50 text-gray-500 border-gray-200 hover:border-gray-300'}`}>
                    <Icon className="w-4 h-4" />
                    {type === 'IN' ? 'Entrada' : type === 'OUT' ? 'Salida' : 'Ajuste'}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1.5">Cantidad</label>
            <input type="number" step="0.01" min="0" value={movementForm.quantity} onChange={e => setMovementForm({ ...movementForm, quantity: e.target.value })} className="input-premium" placeholder="0" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-500 mb-1.5">DescripciÃ³n (opcional)</label>
            <input value={movementForm.description} onChange={e => setMovementForm({ ...movementForm, description: e.target.value })} className="input-premium" placeholder="Motivo..." />
          </div>
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
            <button onClick={() => setMovementOpen(false)} className="btn-secondary">Cancelar</button>
            <button onClick={handleMovement} disabled={movementSaving} className="btn-primary flex items-center gap-2">
              {movementSaving ? <><div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />Registrando...</> : <><Save className="w-4 h-4" />Registrar</>}
            </button>
          </div>
        </div>
      </Modal>

      {/* HISTORY MODAL */}
      <Modal open={historyOpen} onClose={() => setHistoryOpen(false)} title={`Historial â€” ${historyTarget?.name}`} size="lg">
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {historyLoading ? (
            <div className="flex items-center justify-center py-8"><div className="w-6 h-6 rounded-full border-2 border-paniko/30 border-t-paniko animate-spin" /></div>
          ) : movements.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">Sin movimientos</p>
          ) : movements.map(m => {
            const Icon = MOVEMENT_ICONS[m.type] || ArrowUpDown;
            return (
              <div key={m.id} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50/50 border border-gray-100">
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${MOVEMENT_COLORS[m.type]}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900">
                    {m.type === 'IN' ? 'Entrada' : m.type === 'OUT' ? 'Salida' : m.type === 'ADJUSTMENT' ? 'Ajuste' : m.type === 'PURCHASE' ? 'Compra' : m.type === 'LOSS' ? 'PÃ©rdida' : 'CorrecciÃ³n'}
                    <span className="font-mono font-bold ml-2">{m.quantity > 0 ? '+' : ''}{m.quantity}</span>
                  </p>
                  {m.description && <p className="text-xs text-gray-500">{m.description}</p>}
                  <p className="text-xs text-gray-400 font-mono">Antes: {m.previousStock} â†’ DespuÃ©s: {m.newStock}</p>
                </div>
                <div className="text-xs text-gray-400 shrink-0">
                  <p>{new Date(m.createdAt).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}</p>
                  <p>{new Date(m.createdAt).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </div>
            );
          })}
        </div>
      </Modal>

      {/* RECIPES MODAL */}
      <Modal open={recipesOpen} onClose={() => setRecipesOpen(false)} title={`Recetas â€” ${recipesTarget?.name}`} size="md">
        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium text-gray-700 mb-2">Ingredientes en recetas</p>
            {productRecipes.length === 0 ? (
              <p className="text-sm text-gray-400 py-4 text-center">No hay ingredientes vinculados</p>
            ) : (
              <div className="space-y-2">
                {productRecipes.map(r => (
                  <div key={r.id} className="flex items-center justify-between p-3 rounded-xl bg-gray-50/50 border border-gray-100">
                    <div className="flex items-center gap-2">
                      <Package className="w-4 h-4 text-gray-400" />
                      <span className="text-sm font-medium text-gray-900">{r.ingredient?.name}</span>
                    </div>
                    <span className="font-mono text-sm font-semibold text-paniko">{r.quantity} {r.unit}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-gray-100 pt-4">
            <p className="text-sm font-medium text-gray-700 mb-2">Agregar ingrediente</p>
            <div className="flex gap-2">
              <select value={recipeForm.ingredientId} onChange={e => setRecipeForm({ ...recipeForm, ingredientId: e.target.value })} className="input-premium flex-1">
                <option value="">Seleccionar insumo...</option>
                {allIngredients.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>
              <input type="number" step="0.01" min="0" value={recipeForm.quantity} onChange={e => setRecipeForm({ ...recipeForm, quantity: e.target.value })} className="input-premium w-24" placeholder="Cant." />
              <button onClick={handleAddRecipe} disabled={recipeSaving} className="btn-primary px-3">
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}