'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { playOrderSound, playSuccessSound } from '@/lib/sounds';
import { Search, Plus, Minus, Trash2, ShoppingCart, ChefHat, Check, Package, AlertTriangle, X, ArrowLeft, Coffee } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Product {
  id: string; name: string; description?: string; price: number;
  category: { id: string; name: string };
}
interface Table {
  id: string; number: number; capacity: number; status: string;
}
interface CartItem {
  productId: string; productName: string; quantity: number; unitPrice: number; notes: string;
}

export default function PedidosPage() {
  const router = useRouter();
  const token = useAuth(s => s.token);
  const user = useAuth(s => s.user);
  const loading = useAuth(s => s.loading);
  const loadUser = useAuth(s => s.loadUser);

  const [products, setProducts] = useState<Product[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [notes, setNotes] = useState('');
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [dataLoading, setDataLoading] = useState(true);
  const [showCart, setShowCart] = useState(false);
  const [search, setSearch] = useState('');
  const [activeCat, setActiveCat] = useState('all');

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  useEffect(() => {
    if (!loading && !token) router.replace('/auth');
  }, [loading, token, router]);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      api.get<Product[]>('/products?active=true'),
      api.get<Table[]>('/tables'),
    ]).then(([p, t]) => {
      setProducts(p);
      setTables(t);
      setDataLoading(false);
    }).catch(() => {
      setDataLoading(false);
      setError('Error al cargar productos y mesas. Intenta de nuevo.');
    });
  }, [token]);

  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(i => i.productId === product.id);
      if (existing) {
        return prev.map(i => i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { productId: product.id, productName: product.name, quantity: 1, unitPrice: product.price, notes: '' }];
    });
    playOrderSound();
  };

  const updateQty = (productId: string, delta: number) => {
    setCart(prev => prev.map(i => {
      if (i.productId !== productId) return i;
      const qty = i.quantity + delta;
      return qty <= 0 ? null : { ...i, quantity: qty };
    }).filter(Boolean) as CartItem[]);
  };

  const removeItem = (productId: string) => {
    setCart(prev => prev.filter(i => i.productId !== productId));
  };

  const getCartQty = (productId: string) => cart.find(i => i.productId === productId)?.quantity || 0;

  const total = cart.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);

  const categories = Array.from(new Set(products.map(p => p.category.name)));

  const filteredProducts = products.filter(p => {
    if (search) return p.name.toLowerCase().includes(search.toLowerCase());
    if (activeCat !== 'all') return p.category.name === activeCat;
    return true;
  });

  const submitOrder = async () => {
    if (cart.length === 0) return;
    try {
      await api.post('/orders', {
        items: cart.map(i => ({
          productId: i.productId,
          productName: i.productName,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          notes: i.notes || undefined,
        })),
        orderType: 'DINE_IN',
        notes: selectedTable ? `Mesa ${selectedTable.number}` : notes || undefined,
        tableId: selectedTable?.id || undefined,
      });
      setCart([]);
      setNotes('');
      setShowCart(false);
      setSuccess(`Orden enviada${selectedTable ? ` - Mesa ${selectedTable.number}` : ''}`);
      playSuccessSound();
      setTimeout(() => setSuccess(''), 3000);
    } catch {
      setError('Error al enviar orden');
      setTimeout(() => setError(''), 3000);
    }
  };

  if (loading || dataLoading) return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <div className="w-12 h-12 rounded-xl bg-paniko flex items-center justify-center animate-pulse">
        <ShoppingCart size={24} className="text-white" />
      </div>
    </div>
  );
  if (!token) return null;

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="p-1 -ml-1 text-gray-400 hover:text-black">
            <ArrowLeft size={20} />
          </button>
          <div className="w-9 h-9 rounded-lg bg-paniko flex items-center justify-center">
            <Coffee size={18} className="text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-black">Tomar Pedido</h1>
            {user && <p className="text-xs text-gray-400">{user.name}</p>}
          </div>
        </div>
        {selectedTable && (
          <span className="text-xs bg-paniko/10 text-paniko px-3 py-1 rounded-full font-bold">Mesa {selectedTable.number}</span>
        )}
      </div>

      <AnimatePresence>
        {success && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="bg-green-50 border-b border-green-200 px-4 py-2.5 flex items-center gap-2 text-green-700 text-sm font-medium">
            <Check size={16} /> {success}
          </motion.div>
        )}
        {error && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="bg-red-50 border-b border-red-200 px-4 py-2.5 flex items-center gap-2 text-red-600 text-sm font-medium">
            <AlertTriangle size={16} /> {error}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="bg-white border-b border-gray-100 px-4 py-2.5 overflow-x-auto scrollbar-none">
        <div className="flex gap-1.5">
          <button onClick={() => setSelectedTable(null)} className={cn('px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all', !selectedTable ? 'bg-paniko text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200')}>Sin mesa</button>
          {tables.map(t => (
            <button key={t.id} onClick={() => setSelectedTable(t)} className={cn('px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all', selectedTable?.id === t.id ? 'bg-paniko text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200')}>
              Mesa {t.number}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border-b border-gray-100 px-4 py-3 space-y-3">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar producto..." className="w-full pl-9 pr-4 py-2 bg-gray-100 rounded-lg text-sm border-0 focus:ring-2 focus:ring-paniko/20 focus:bg-white outline-none" />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <button onClick={() => setActiveCat('all')} className={cn('px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all', activeCat === 'all' ? 'bg-paniko text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200')}>Todos</button>
          {categories.map(c => (
            <button key={c} onClick={() => setActiveCat(c)} className={cn('px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all', activeCat === c ? 'bg-paniko text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200')}>{c}</button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 pb-32">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {filteredProducts.map(p => {
            const qty = getCartQty(p.id);
            return (
              <motion.button key={p.id} whileTap={{ scale: 0.95 }} onClick={() => addToCart(p)}
                className={cn('bg-white border rounded-xl p-3.5 text-left hover:border-paniko/30 hover:shadow-sm transition-all active:scale-[0.98] relative', qty > 0 ? 'border-paniko/40 bg-purple-50/50' : 'border-gray-200')}
              >
                {qty > 0 && (
                  <span className="absolute top-2 right-2 w-5 h-5 bg-paniko text-white text-[10px] font-bold rounded-full flex items-center justify-center">{qty}</span>
                )}
                <div className="w-full aspect-square rounded-lg bg-purple-50 flex items-center justify-center mb-2.5">
                  <Package size={28} className="text-paniko/40" />
                </div>
                <p className="font-bold text-sm text-black leading-tight">{p.name}</p>
                {p.description && <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{p.description}</p>}
                <p className="text-paniko font-black text-sm mt-1">${p.price.toLocaleString('es-CO')}</p>
              </motion.button>
            );
          })}
          {filteredProducts.length === 0 && (
            <div className="col-span-full flex flex-col items-center justify-center py-16 text-gray-400">
              <Package size={40} />
              <p className="text-sm font-medium mt-2">Sin productos</p>
            </div>
          )}
        </div>
      </div>

      {cartCount > 0 && (
        <motion.div initial={{ y: 100 }} animate={{ y: 0 }} className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 z-20">
          <button onClick={() => setShowCart(true)} className="w-full py-3 rounded-xl bg-paniko text-white font-black text-base flex items-center justify-center gap-2 active:scale-[0.98] transition-all">
            <ShoppingCart size={20} /> {cartCount} items — ${total.toLocaleString('es-CO')}
          </button>
        </motion.div>
      )}

      <AnimatePresence>
        {showCart && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 flex flex-col">
            <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 300 }} className="bg-white rounded-t-2xl shadow-2xl flex flex-col mt-auto max-h-[85vh]">
              <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                <div>
                  <h2 className="font-black text-lg text-black">Tu Pedido</h2>
                  {selectedTable && <p className="text-xs text-gray-400">Mesa {selectedTable.number}</p>}
                </div>
                <button onClick={() => setShowCart(false)} className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 hover:bg-gray-200">
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2">
                {cart.map(item => (
                  <motion.div key={item.productId} layout className="flex items-center gap-3 py-3 border-b border-gray-50 last:border-0">
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm text-black truncate">{item.productName}</p>
                      <p className="text-xs text-gray-400">${item.unitPrice.toLocaleString('es-CO')} c/u</p>
                    </div>
                    <div className="flex items-center gap-1.5 bg-gray-100 rounded-lg p-0.5">
                      <button onClick={() => updateQty(item.productId, -1)} className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-gray-200 text-gray-600"><Minus size={14} /></button>
                      <span className="w-6 text-center text-sm font-bold text-black">{item.quantity}</span>
                      <button onClick={() => updateQty(item.productId, 1)} className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-gray-200 text-gray-600"><Plus size={14} /></button>
                    </div>
                    <span className="font-black text-sm text-black w-20 text-right">${(item.unitPrice * item.quantity).toLocaleString('es-CO')}</span>
                    <button onClick={() => removeItem(item.productId)} className="text-gray-300 hover:text-red-400 ml-1"><Trash2 size={14} /></button>
                  </motion.div>
                ))}
                {cart.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-10 text-gray-400">
                    <ShoppingCart size={32} />
                    <p className="text-sm font-medium mt-2">Carrito vacio</p>
                  </div>
                )}
              </div>

              <div className="border-t border-gray-200 px-5 py-4 space-y-3 bg-white">
                <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Notas para cocina..." className="w-full px-3 py-2 bg-gray-100 rounded-lg text-sm outline-none focus:ring-2 focus:ring-paniko/20" />
                <div className="flex items-center justify-between py-1">
                  <span className="font-bold text-gray-500">Total</span>
                  <span className="text-2xl font-black text-black">${total.toLocaleString('es-CO')}</span>
                </div>
                <button onClick={submitOrder} disabled={cart.length === 0} className="w-full py-3 rounded-xl bg-paniko text-white font-black text-base disabled:opacity-40 active:scale-[0.98] transition-all flex items-center justify-center gap-2">
                  <ChefHat size={18} /> Enviar a Cocina
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}