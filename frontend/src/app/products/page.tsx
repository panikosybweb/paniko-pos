'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Package, Plus, Search, Filter, Edit2, Trash2, TrendingUp,
  X, Save, AlertTriangle, Tag, ArrowRight, PlusCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/store/auth';
import { api } from '@/lib/api';
import { Product, Category, Recipe, Ingredient } from '@/types';
import { Sidebar } from '@/components/layout/Sidebar';
import { Modal } from '@/components/ui/Modal';
import { StatCard } from '@/components/ui/StatCard';
import { formatCurrency } from '@/lib/utils';

interface ProductForm {
  name: string;
  description: string;
  price: string;
  cost: string;
  categoryId: string;
  image: string;
}

interface VariantForm { name: string; price: string; }
interface ExtraForm { name: string; price: string; }

const emptyProductForm: ProductForm = { name: '', description: '', price: '', cost: '0', categoryId: '', image: '' };

export default function ProductsPage() {
  const router = useRouter();
  const { user, loading: authLoading, loadUser } = useAuth();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [allIngredients, setAllIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyProductForm);
  const [saving, setSaving] = useState(false);
  const [variants, setVariants] = useState<VariantForm[]>([]);
  const [extras, setExtras] = useState<ExtraForm[]>([]);
  const [deleteConfirm, setDeleteConfirm] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [recipesOpen, setRecipesOpen] = useState(false);
  const [productRecipes, setProductRecipes] = useState<Recipe[]>([]);
  const [recipeForm, setRecipeForm] = useState({ ingredientId: '', quantity: '', unit: 'units' });
  const [recipeSaving, setRecipeSaving] = useState(false);

  useEffect(() => { loadUser(); }, [loadUser]);
  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.replace('/auth'); return; }
    fetchData();
  }, [user, authLoading, router]);

  const fetchData = async () => {
    try {
      const [productsData, categoriesData, ingredientsData] = await Promise.all([
        api.get<Product[]>('/products'),
        api.get<Category[]>('/categories'),
        api.get<Ingredient[]>('/inventory/all'),
      ]);
      setProducts(productsData);
      setCategories(categoriesData.filter((c) => c.active));
      setAllIngredients(ingredientsData);
    } catch { toast.error('Error al cargar productos'); }
    finally { setLoading(false); }
  };

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesSearch = !search || p.name.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = !categoryFilter || p.categoryId === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [products, search, categoryFilter]);

  const totalProducts = products.length;
  const activeProducts = products.filter((p) => p.active).length;
  const averagePrice = products.length ? products.reduce((sum, p) => sum + p.price, 0) / products.length : 0;

  const openAddModal = () => {
    setEditingProduct(null);
    setForm(emptyProductForm);
    setVariants([]);
    setExtras([]);
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      description: product.description || '',
      price: String(product.price),
      cost: String(product.cost),
      categoryId: product.categoryId,
      image: product.image || '',
    });
    setVariants(product.variants.map((v) => ({ name: v.name, price: String(v.price) })));
    setExtras(product.extras.map((e) => ({ name: e.name, price: String(e.price) })));
    setModalOpen(true);
  };

  const handleSave = useCallback(async () => {
    if (!form.name || !form.price || !form.categoryId) { toast.error('Completa nombre, precio y categoría'); return; }
    setSaving(true);
    try {
      const body = {
        name: form.name,
        description: form.description,
        price: parseFloat(form.price),
        cost: parseFloat(form.cost) || 0,
        categoryId: form.categoryId,
        image: form.image || undefined,
        variants: variants.filter((v) => v.name && v.price).map((v) => ({ name: v.name, price: parseFloat(v.price) })),
        extras: extras.filter((e) => e.name && e.price).map((e) => ({ name: e.name, price: parseFloat(e.price) })),
      };
      if (editingProduct) {
        await api.put(`/products/${editingProduct.id}`, body);
        toast.success('Producto actualizado');
      } else {
        await api.post('/products', body);
        toast.success('Producto creado');
      }
      setModalOpen(false);
      fetchData();
    } catch { toast.error('Error al guardar producto'); }
    finally { setSaving(false); }
  }, [form, variants, extras, editingProduct]);

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    setDeleting(true);
    try {
      await api.delete(`/products/${deleteConfirm.id}`);
      toast.success('Producto eliminado');
      setDeleteConfirm(null);
      fetchData();
    } catch { toast.error('Error al eliminar producto'); }
    finally { setDeleting(false); }
  };

  const openRecipes = async (product: Product) => {
    setEditingProduct(product);
    setRecipesOpen(true);
    try {
      const full = await api.get<Product>(`/products/${product.id}`);
      setProductRecipes(full.recipes || []);
    } catch { setProductRecipes([]); }
  };

  const handleAddRecipe = async () => {
    if (!recipeForm.ingredientId || !recipeForm.quantity) { toast.error('Completa los campos'); return; }
    setRecipeSaving(true);
    try {
      await api.post(`/products/${editingProduct?.id}/recipes`, {
        ingredientId: recipeForm.ingredientId,
        quantity: parseFloat(recipeForm.quantity),
        unit: recipeForm.unit || 'units',
      });
      toast.success('Ingrediente agregado');
      const full = await api.get<Product>(`/products/${editingProduct?.id}`);
      setProductRecipes(full.recipes || []);
      setRecipeForm({ ingredientId: '', quantity: '', unit: 'units' });
    } catch { toast.error('Error al agregar ingrediente'); }
    finally { setRecipeSaving(false); }
  };

  const handleRemoveRecipe = async (recipeId: string) => {
    try {
      await api.delete(`/products/${editingProduct?.id}/recipes/${recipeId}`);
      const full = await api.get<Product>(`/products/${editingProduct?.id}`);
      setProductRecipes(full.recipes || []);
    } catch { toast.error('Error al remover'); }
  };

  const addVariant = () => setVariants([...variants, { name: '', price: '' }]);
  const removeVariant = (i: number) => setVariants(variants.filter((_, idx) => idx !== i));
  const updateVariant = (i: number, field: keyof VariantForm, value: string) => {
    const copy = [...variants]; copy[i] = { ...copy[i], [field]: value }; setVariants(copy);
  };
  const addExtra = () => setExtras([...extras, { name: '', price: '' }]);
  const removeExtra = (i: number) => setExtras(extras.filter((_, idx) => idx !== i));
  const updateExtra = (i: number, field: keyof ExtraForm, value: string) => {
    const copy = [...extras]; copy[i] = { ...copy[i], [field]: value }; setExtras(copy);
  };

  const containerVariants = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.06 } } };
  const itemVariants = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } } };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-paniko flex items-center justify-center animate-pulse-glow">
            <span className="text-white font-black text-lg">P</span>
          </div>
          <p className="text-gray-500 text-sm animate-pulse">Cargando productos...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-white">
      <Sidebar />
      <main className="flex-1 overflow-auto ml-64">
        <motion.div variants={containerVariants} initial="hidden" animate="visible" className="p-8 space-y-8">

          <motion.div variants={itemVariants} className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center gap-3">
                <Package className="w-7 h-7 text-paniko" />
                Productos
              </h1>
              <p className="text-sm text-gray-500 mt-1">Gestiona tu menú — {activeProducts} productos activos</p>
            </div>
            <button onClick={openAddModal} className="btn-primary flex items-center gap-2">
              <Plus className="w-4 h-4" />
              Agregar Producto
            </button>
          </motion.div>

          <motion.div variants={itemVariants} className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <StatCard icon={Package} label="Total Productos" value={totalProducts} />
            <StatCard icon={Tag} label="Productos Activos" value={activeProducts} />
            <StatCard icon={TrendingUp} label="Precio Promedio" value={formatCurrency(averagePrice)} />
          </motion.div>

          <motion.div variants={itemVariants} className="flex items-center gap-4 flex-wrap">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input type="text" placeholder="Buscar productos..." value={search} onChange={e => setSearch(e.target.value)} className="input-premium pl-10" />
            </div>
            <div className="relative min-w-[180px]">
              <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
              <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="input-premium pl-10 appearance-none cursor-pointer">
                <option value="">Todas las Categorías</option>
                {categories.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
              </select>
            </div>
          </motion.div>

          <motion.div variants={itemVariants}>
            <div className="bg-white rounded-2xl border border-gray-200/50 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-50">
                      {['Nombre', 'Categoría', 'Precio', 'Costo', 'Margen', 'Recetas', 'Estado', 'Acciones'].map(h => (
                        <th key={h} className="px-4 py-3.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredProducts.length === 0 ? (
                      <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-gray-500">
                        {search || categoryFilter ? 'Sin resultados' : 'Sin productos registrados'}
                      </td></tr>
                    ) : filteredProducts.map((product) => {
                      const margin = product.price > 0 ? ((product.price - product.cost) / product.price) * 100 : 0;
                      const recipeCount = product.recipes?.length || 0;
                      return (
                        <tr key={product.id} className="hover:bg-gray-50/50 transition-colors group">
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-lg bg-purple-50 flex items-center justify-center">
                                <Package className="w-4 h-4 text-paniko" />
                              </div>
                              <div>
                                <p className="text-sm font-medium text-gray-900">{product.name}</p>
                                {product.description && <p className="text-xs text-gray-400 truncate max-w-[180px]">{product.description}</p>}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-sm text-gray-900">
                            <span className="badge bg-purple-50 text-paniko border-purple-200">{product.category?.name}</span>
                          </td>
                          <td className="px-4 py-3.5 text-sm font-mono text-gray-900">{formatCurrency(product.price)}</td>
                          <td className="px-4 py-3.5 text-sm font-mono text-gray-500">{formatCurrency(product.cost)}</td>
                          <td className="px-4 py-3.5">
                            <span className={`text-sm font-mono ${margin >= 50 ? 'text-emerald-500' : margin >= 25 ? 'text-amber-500' : 'text-red-500'}`}>
                              {margin.toFixed(1)}%
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className={`text-sm font-mono ${recipeCount > 0 ? 'text-paniko' : 'text-gray-400'}`}>{recipeCount}</span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className={`badge ${product.active ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-red-50 text-red-600 border-red-200'}`}>
                              {product.active ? 'Activo' : 'Inactivo'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button onClick={() => openRecipes(product)} title="Recetas" className="p-1.5 rounded-lg text-gray-400 hover:bg-purple-50 hover:text-paniko transition-all">
                                <ArrowRight className="w-4 h-4" />
                              </button>
                              <button onClick={(e) => { e.stopPropagation(); openEditModal(product); }} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 transition-all">
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button onClick={(e) => { e.stopPropagation(); setDeleteConfirm(product); }} className="p-1.5 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-500 transition-all">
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

      {/* PRODUCT MODAL */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingProduct ? 'Editar Producto' : 'Nuevo Producto'} size="xl">
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-500 mb-1.5">Nombre</label>
              <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="input-premium" placeholder="Nombre del producto" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-500 mb-1.5">Descripción</label>
              <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={2} className="input-premium resize-none" placeholder="Descripción..." />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1.5">Precio</label>
              <input type="number" step="0.01" min="0" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} className="input-premium" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1.5">Costo</label>
              <input type="number" step="0.01" min="0" value={form.cost} onChange={e => setForm({ ...form, cost: e.target.value })} className="input-premium" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1.5">Categoría</label>
              <select value={form.categoryId} onChange={e => setForm({ ...form, categoryId: e.target.value })} className="input-premium appearance-none cursor-pointer">
                <option value="">Seleccionar categoría</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500 mb-1.5">Imagen</label>
              <div className="flex items-center gap-2">
                <input value={form.image} onChange={e => setForm({ ...form, image: e.target.value })} className="input-premium flex-1" placeholder="URL de imagen" />
                <label className="btn-secondary text-xs py-2 px-3 flex items-center gap-1 cursor-pointer">
                  <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = (ev) => {
                      const base64 = ev.target?.result as string;
                      setForm({ ...form, image: base64 });
                    };
                    reader.readAsDataURL(file);
                  }} />
                  <Plus className="w-4 h-4" />Archivo
                </label>
              </div>
              {form.image && form.image.startsWith('data:') && (
                <p className="text-xs text-green-600 mt-1">Imagen local cargada ✓</p>
              )}
            </div>
          </div>

          <div className="border-t border-gray-100 pt-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-700">Variantes</h3>
              <button onClick={addVariant} className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1">
                <Plus className="w-3.5 h-3.5" />Agregar
              </button>
            </div>
            {variants.length === 0 ? <p className="text-xs text-gray-400 py-2">Sin variantes</p> : variants.map((v, i) => (
              <div key={i} className="flex items-center gap-2 mb-2">
                <input value={v.name} onChange={e => updateVariant(i, 'name', e.target.value)} className="input-premium flex-1" placeholder="Nombre" />
                <input type="number" step="0.01" min="0" value={v.price} onChange={e => updateVariant(i, 'price', e.target.value)} className="input-premium w-28" placeholder="Precio" />
                <button onClick={() => removeVariant(i)} className="p-1.5 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-500 transition-all"><X className="w-4 h-4" /></button>
              </div>
            ))}
          </div>

          <div className="border-t border-gray-100 pt-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-700">Extras</h3>
              <button onClick={addExtra} className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1">
                <Plus className="w-3.5 h-3.5" />Agregar
              </button>
            </div>
            {extras.length === 0 ? <p className="text-xs text-gray-400 py-2">Sin extras</p> : extras.map((e, i) => (
              <div key={i} className="flex items-center gap-2 mb-2">
                <input value={e.name} onChange={e => updateExtra(i, 'name', e.target.value)} className="input-premium flex-1" placeholder="Nombre" />
                <input type="number" step="0.01" min="0" value={e.price} onChange={e => updateExtra(i, 'price', e.target.value)} className="input-premium w-28" placeholder="Precio" />
                <button onClick={() => removeExtra(i)} className="p-1.5 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-500 transition-all"><X className="w-4 h-4" /></button>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
            <button onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
            <button onClick={handleSave} disabled={saving} className="btn-primary flex items-center gap-2">
              {saving ? <><div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />Guardando...</> : <><Save className="w-4 h-4" />{editingProduct ? 'Actualizar' : 'Guardar'}</>}
            </button>
          </div>
        </div>
      </Modal>

      {/* RECIPES MODAL */}
      <Modal open={recipesOpen} onClose={() => setRecipesOpen(false)} title={`Recetas — ${editingProduct?.name}`} size="md">
        <div className="space-y-4">
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Ingredientes de la receta</p>
            {productRecipes.length === 0 ? (
              <div className="py-6 text-center">
                <PlusCircle className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                <p className="text-sm text-gray-400">No hay ingredientes en esta receta</p>
                <p className="text-xs text-gray-400 mt-1">Agrega insumos para vincular el stock</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {productRecipes.map(r => (
                  <div key={r.id} className="flex items-center justify-between p-3 rounded-xl bg-gray-50/50 border border-gray-100">
                    <div className="flex items-center gap-2">
                      <Package className="w-4 h-4 text-paniko" />
                      <span className="text-sm font-medium text-gray-800">{r.ingredient?.name}</span>
                      <span className="text-xs text-gray-400">({r.ingredient?.stock} {r.ingredient?.unit} disponibles)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-paniko">{r.quantity} {r.unit}</span>
                      <button onClick={() => handleRemoveRecipe(r.id)} className="p-1 rounded text-gray-400 hover:bg-red-50 hover:text-red-500 transition-all">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-gray-100 pt-4">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Agregar ingrediente</p>
            <div className="flex gap-2">
              <select value={recipeForm.ingredientId} onChange={e => setRecipeForm({ ...recipeForm, ingredientId: e.target.value })} className="input-premium flex-1">
                <option value="">Seleccionar insumo...</option>
                {allIngredients.filter(i => i.active).map(i => <option key={i.id} value={i.id}>{i.name} ({i.stock} {i.unit})</option>)}
              </select>
              <input type="number" step="0.01" min="0" value={recipeForm.quantity} onChange={e => setRecipeForm({ ...recipeForm, quantity: e.target.value })} className="input-premium w-24" placeholder="Cant." />
              <button onClick={handleAddRecipe} disabled={recipeSaving} className="btn-primary px-3">
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {/* DELETE MODAL */}
      <Modal open={!!deleteConfirm} onClose={() => setDeleteConfirm(null)} title="Eliminar Producto" size="sm">
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/20">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
            <p className="text-sm text-red-300">¿Eliminar <strong>{deleteConfirm?.name}</strong>? Esta acción lo desactivará.</p>
          </div>
          <div className="flex items-center justify-end gap-3">
            <button onClick={() => setDeleteConfirm(null)} className="btn-secondary">Cancelar</button>
            <button onClick={handleDelete} disabled={deleting} className="bg-red-500 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-red-600 active:scale-[0.98] transition-all flex items-center gap-2">
              {deleting ? <><div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />Eliminando...</> : <><Trash2 className="w-4 h-4" />Eliminar</>}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}