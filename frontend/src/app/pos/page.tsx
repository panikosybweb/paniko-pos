'use client';

import { useState, useEffect, useCallback, useReducer, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useSocket } from '@/hooks/useSocket';
import { useAuth } from '@/store/auth';
import { printTicket, storeTicketData } from '@/lib/ticket';
import { playOrderSound, playSuccessSound } from '@/lib/sounds';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Plus, Minus, Trash2, ShoppingCart, ChefHat, TrendingUp, CreditCard, X, Check, Printer, AlertTriangle, User, Package, DollarSign, Clock, UtensilsCrossed, ArrowLeft, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

type OrderStatus = 'PENDING' | 'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED';
type PaymentMethod = 'CASH' | 'CARD' | 'TRANSFER' | 'NEQUI';
type OrderType = 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
type PosMode = 'new-order' | 'to-pay' | 'active';

interface ProductExtra {
  id: string; name: string; price: number; active: boolean; productId: string;
}
interface ProductVariant {
  id: string; name: string; price: number; active: boolean; productId: string;
}
interface Product {
  id: string; name: string; description?: string; price: number; cost: number;
  image?: string; active: boolean; categoryId: string;
  category: { id: string; name: string; slug: string };
  variants: ProductVariant[]; extras: ProductExtra[];
}

interface Category {
  id: string; name: string; slug: string; icon?: string;
}

interface CartExtra { name: string; price: number; quantity: number; }
interface CartItem {
  cartKey: string;
  productId: string; productName: string; variantName?: string;
  quantity: number; unitPrice: number; notes: string;
  extras: CartExtra[];
  isCombo?: boolean;
  comboDetails?: string;
}

interface OrderItemData {
  id: string; productId: string; productName: string; variantName?: string;
  quantity: number; unitPrice: number; totalPrice: number;
  notes?: string; extras: { id: string; name: string; price: number; quantity: number }[];
}

interface OrderData {
  id: string; status: OrderStatus; orderType: OrderType;
  subtotal: number; discount: number; serviceCharge: number;
  total: number; paymentMethod?: string; paymentStatus: string;
  notes?: string; createdAt: string; updatedAt: string;
  user: { id: string; name: string }; customer?: { id: string; name: string; phone?: string; address?: string };
  delivery?: { id: string; address?: string; phone?: string };
  items: OrderItemData[]; change?: number;
}

interface CartState { items: CartItem[]; }
type CartAction =
  | { type: 'ADD_ITEM'; payload: CartItem }
  | { type: 'REMOVE_ITEM'; payload: string }
  | { type: 'UPDATE_QTY'; payload: { cartKey: string; quantity: number } }
  | { type: 'UPDATE_NOTES'; payload: { cartKey: string; notes: string } }
  | { type: 'CLEAR' }
  | { type: 'RESTORE'; payload: CartItem[] };

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'ADD_ITEM': {
      const existing = state.items.find(i => i.cartKey === action.payload.cartKey);
      if (existing) {
        return { items: state.items.map(i => i.cartKey === action.payload.cartKey ? { ...i, quantity: i.quantity + 1 } : i) };
      }
      return { items: [...state.items, action.payload] };
    }
    case 'REMOVE_ITEM': return { items: state.items.filter(i => i.cartKey !== action.payload) };
    case 'UPDATE_QTY': return {
      items: state.items.map(i => i.cartKey === action.payload.cartKey ? { ...i, quantity: Math.max(1, action.payload.quantity) } : i),
    };
    case 'UPDATE_NOTES': return {
      items: state.items.map(i => i.cartKey === action.payload.cartKey ? { ...i, notes: action.payload.notes } : i),
    };
    case 'CLEAR': return { items: [] };
    case 'RESTORE': return { items: action.payload };
    default: return state;
  }
}

const payMethodList: { key: PaymentMethod; label: string; icon: string }[] = [
  { key: 'CASH', label: 'Efectivo', icon: '💰' },
  { key: 'CARD', label: 'Tarjeta', icon: '💳' },
  { key: 'TRANSFER', label: 'Transferencia', icon: '🏦' },
  { key: 'NEQUI', label: 'Nequi', icon: '📱' },
];

export default function PosPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white flex items-center justify-center"><div className="w-12 h-12 rounded-xl bg-paniko flex items-center justify-center animate-pulse"><ShoppingCart size={24} className="text-white" /></div></div>}>
      <PosPageContent />
    </Suspense>
  );
}

function PosPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tableIdFromUrl = searchParams.get('tableId');
  const tableNumFromUrl = searchParams.get('tableNum');
  const token = useAuth((s) => s.token);
  const authLoading = useAuth((s) => s.loading);

  useEffect(() => {
    if (!authLoading && !token) router.replace('/auth');
  }, [authLoading, token, router]);

  const [mode, setMode] = useState<PosMode>('new-order');
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [activeCat, setActiveCat] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [cart, dispatch] = useReducer(cartReducer, { items: [] });
  const [discount, setDiscount] = useState(0);
  const [discountType, setDiscountType] = useState<'amount' | 'percent'>('amount');
  const [orderType, setOrderType] = useState<OrderType>('DINE_IN');
  const [orderNotes, setOrderNotes] = useState('');
  const [customerQuery, setCustomerQuery] = useState('');
  const [customers, setCustomers] = useState<any[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [currentTableId, setCurrentTableId] = useState(tableIdFromUrl || '');
  const [currentTableNum, setCurrentTableNum] = useState(tableNumFromUrl || '');
  const [readyOrders, setReadyOrders] = useState<OrderData[]>([]);
  const [activeOrders, setActiveOrders] = useState<OrderData[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<OrderData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [variantModal, setVariantModal] = useState<Product | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [selectedExtras, setSelectedExtras] = useState<ProductExtra[]>([]);
  const [itemNotes, setItemNotes] = useState('');
  const [comboEnabled, setComboEnabled] = useState(false);
  const COMBO_PRICE = 8000;
  const [payModal, setPayModal] = useState<OrderData | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('CASH');
  const [cashReceived, setCashReceived] = useState(0);
  const [cardSurchargeEnabled, setCardSurchargeEnabled] = useState(false);
  const CARD_SURCHARGE_PERCENT = 5;
  const [serviceModal, setServiceModal] = useState<{ order: OrderData; method: PaymentMethod } | null>(null);
  const [servicePercent, setServicePercent] = useState(10);
  const [serviceEnabled, setServiceEnabled] = useState(true);
  const [printModal, setPrintModal] = useState<OrderData | null>(null);
  const [changeAmount, setChangeAmount] = useState(0);
  const socket = useSocket();

  // --- Data Fetching ---
  const fetchData = useCallback(async () => {
    try {
      const [catRes, prodRes] = await Promise.all([
        api.get<Category[]>('/categories'),
        api.get<Product[]>('/products?active=true'),
      ]);
      setCategories(catRes);
      setProducts(prodRes);
    } catch { setError('Error al cargar datos'); }
  }, []);

  const fetchReadyOrders = useCallback(async () => {
    try {
      const data = await api.get<OrderData[]>('/orders/ready-to-pay');
      setReadyOrders(data);
    } catch {}
  }, []);

  const fetchActiveOrders = useCallback(async () => {
    try {
      const data = await api.get<OrderData[]>('/orders/active');
      setActiveOrders(data);
    } catch {}
  }, []);

  useEffect(() => { fetchData(); setLoading(false); }, [fetchData]);
  useEffect(() => { if (mode === 'to-pay') fetchReadyOrders(); }, [mode, fetchReadyOrders]);
  useEffect(() => { if (mode === 'active') fetchActiveOrders(); }, [mode, fetchActiveOrders]);

  useEffect(() => {
    if (!socket) return;
    const h = () => { fetchReadyOrders(); fetchActiveOrders(); };
    socket.on('order:status', h);
    return () => { socket.off('order:status', h); };
  }, [socket, fetchReadyOrders, fetchActiveOrders]);

  // --- Customer Search ---
  useEffect(() => {
    if (customerQuery.length < 2) { setCustomers([]); return; }
    const t = setTimeout(async () => {
      try {
        const data = await api.get<any[]>(`/customers?search=${customerQuery}`);
        setCustomers(data || []);
      } catch {}
    }, 300);
    return () => clearTimeout(t);
  }, [customerQuery]);

  // --- Cart Persistence ---
  useEffect(() => {
    const saved = sessionStorage.getItem('pos_cart');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.items && Array.isArray(parsed.items)) {
          dispatch({ type: 'RESTORE', payload: parsed.items });
        }
      } catch {}
    }
  }, []);

  useEffect(() => {
    if (cart.items.length > 0) {
      sessionStorage.setItem('pos_cart', JSON.stringify(cart));
    }
  }, [cart]);
  const filteredProducts = products.filter(p => {
    if (!p.active) return false;
    if (search) return p.name.toLowerCase().includes(search.toLowerCase());
    if (activeCat !== 'all') return p.categoryId === activeCat;
    return true;
  });

  const cartSubtotal = cart.items.reduce((sum, i) => {
    const extrasTotal = i.extras.reduce((s, e) => s + e.price * e.quantity, 0);
    return sum + (i.unitPrice + extrasTotal) * i.quantity;
  }, 0);
  const discVal = discountType === 'percent' ? cartSubtotal * (discount / 100) : discount;
  const cartTotal = Math.max(0, cartSubtotal - discVal);

  const addToCart = (product: Product) => {
    if (product.variants.length > 0 || product.category?.slug === 'sandwiches') {
      setVariantModal(product);
      setSelectedVariant(null);
      setSelectedExtras([]);
      setItemNotes('');
      setComboEnabled(false);
      return;
    }
    const extrasTotal = product.extras.filter(e => selectedExtras.find(s => s.id === e.id)).reduce((s, e) => s + e.price, 0);
    const key = `${product.id}__${selectedExtras.map(e => e.id).sort().join(',')}`;
    dispatch({ type: 'ADD_ITEM', payload: {
      cartKey: key, productId: product.id, productName: product.name,
      quantity: 1, unitPrice: product.price + extrasTotal, notes: '', extras: [],
    }});
    playOrderSound();
  };

  const confirmVariant = () => {
    if (!variantModal) return;
    const comboUpsell = comboEnabled ? COMBO_PRICE : 0;
    const price = selectedVariant ? selectedVariant.price : variantModal.price;
    const extrasList = selectedExtras.map(e => ({ name: e.name, price: e.price, quantity: 1 }));
    const extrasPrice = extrasList.reduce((s, e) => s + e.price, 0);
    const key = `${variantModal.id}_${selectedVariant?.id || ''}_${selectedExtras.map(e => e.id).sort().join(',')}_${comboEnabled ? 'combo' : ''}`;
    const comboNotes = comboEnabled ? '🎯 HAZLO COMBO: Papas + Bebida' : '';
    dispatch({ type: 'ADD_ITEM', payload: {
      cartKey: key, productId: variantModal.id, productName: variantModal.name,
      variantName: selectedVariant?.name, quantity: 1, unitPrice: price + extrasPrice + comboUpsell, notes: [itemNotes, comboNotes].filter(Boolean).join(' | '), extras: extrasList,
      isCombo: comboEnabled,
      comboDetails: comboEnabled ? 'Papas francesas + Limonada refill o Coca Cola mini' : undefined,
    }});
    playOrderSound();
    setVariantModal(null);
  };

  const submitOrder = async () => {
    if (cart.items.length === 0) return;
    try {
      const body: any = {
        items: cart.items.map(i => ({
          productId: i.productId, productName: i.productName, variantName: i.variantName,
          quantity: i.quantity, unitPrice: i.unitPrice, notes: i.notes || undefined,
          extras: i.extras.length > 0 ? i.extras : undefined,
        })),
        discount: discVal,
        orderType,
        notes: (currentTableNum ? `Mesa ${currentTableNum}` : '') + (orderNotes ? ` - ${orderNotes}` : '') || undefined,
        customerId: selectedCustomer?.id || undefined,
        tableId: currentTableId || undefined,
      };
      await api.post('/orders', body);
      dispatch({ type: 'CLEAR' });
      sessionStorage.removeItem('pos_cart');
      setDiscount(0);
      setOrderNotes('');
      setSelectedCustomer(null);
      setCurrentTableId('');
      setCurrentTableNum('');
      setCustomerQuery('');
      setSuccessMsg('Orden enviada a cocina');
      playSuccessSound();
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch { setError('Error al crear orden'); }
  };

  // --- Payment ---
  const openPayModal = (order: OrderData) => {
    setCardSurchargeEnabled(false);
    setServiceModal({ order, method: 'CASH' });
  };

  const handleServiceResponse = (addService: boolean) => {
    if (!serviceModal) return;
    if (addService) {
      setPayModal(serviceModal.order);
      setPayMethod(serviceModal.method);
    } else {
      setPayModal(serviceModal.order);
      setPayMethod(serviceModal.method);
      setServiceEnabled(false);
    }
    setServiceModal(null);
  };

  const processPayment = async () => {
    if (!payModal) return;
    try {
      const svcCharge = serviceEnabled
        ? Math.round(payModal.subtotal * (servicePercent / 100))
        : 0;
      const cardSurcharge = payMethod === 'CARD' && cardSurchargeEnabled
        ? Math.round((payModal.subtotal - payModal.discount + svcCharge) * CARD_SURCHARGE_PERCENT / 100)
        : 0;
      const body: any = {
        method: payMethod,
        serviceCharge: svcCharge,
        serviceChargePercentage: serviceEnabled ? servicePercent : undefined,
        cardSurcharge: cardSurcharge,
        cardSurchargePercentage: payMethod === 'CARD' && cardSurchargeEnabled ? CARD_SURCHARGE_PERCENT : undefined,
      };
      if (payMethod === 'CASH' && cashReceived > 0) body.amountReceived = cashReceived;

      const paid = await api.post<any>(`/orders/${payModal.id}/pay`, body);

      const cardSurchargeAmt = payMethod === 'CARD' && cardSurchargeEnabled
        ? Math.round((payModal.subtotal - payModal.discount + svcCharge) * CARD_SURCHARGE_PERCENT / 100)
        : 0;
      const ticketData = {
        orderNumber: paid.id.slice(-6).toUpperCase(),
        orderType: paid.orderType || 'DINE_IN',
        items: paid.items.map((i: any) => ({
          name: i.productName, productName: i.productName,
          quantity: i.quantity, unitPrice: i.unitPrice,
          variantName: i.variantName, extras: i.extras,
          notes: i.notes,
        })),
        subtotal: paid.subtotal, serviceCharge: svcCharge,
        serviceChargePercentage: serviceEnabled ? servicePercent : undefined,
        cardSurcharge: cardSurchargeAmt,
        cardSurchargePercentage: payMethod === 'CARD' && cardSurchargeEnabled ? CARD_SURCHARGE_PERCENT : undefined,
        discount: paid.discount, total: paid.total,
        paymentMethod: payMethod, amountReceived: cashReceived || 0,
        change: paid.change || 0,
        date: new Date().toLocaleDateString('es-CO'),
        time: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
        notes: paid.notes,
        customerName: paid.customer?.name,
        customerPhone: paid.customer?.phone,
      };

      storeTicketData(paid.id, ticketData);
      setChangeAmount(paid.change || 0);
      setPrintModal(paid);
      setPayModal(null);
      playSuccessSound();
      fetchReadyOrders();
    } catch (e: any) {
      setError(e?.message || 'Error al procesar pago');
    }
  };

  const handlePrint = async () => {
    if (!printModal) return;
    const paid = printModal;
    const svcCharge = serviceEnabled ? Math.round(paid.subtotal * (servicePercent / 100)) : 0;
    const cardSurchargeAmt = payMethod === 'CARD' && cardSurchargeEnabled
      ? Math.round((paid.subtotal - paid.discount + svcCharge) * CARD_SURCHARGE_PERCENT / 100)
      : 0;

    try {
      await api.print({
        orderId: paid.id,
        orderType: paid.orderType || 'DINE_IN',
        items: paid.items.map(i => ({
          name: i.productName,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          variantName: i.variantName,
          notes: i.notes,
        })),
        subtotal: paid.subtotal,
        serviceCharge: svcCharge,
        cardSurcharge: cardSurchargeAmt,
        discount: paid.discount,
        total: paid.total,
        paymentMethod: payMethod,
        amountReceived: cashReceived || 0,
        change: changeAmount,
        date: new Date().toLocaleDateString('es-CO'),
        time: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
        customerName: paid.customer?.name,
        customerPhone: paid.customer?.phone,
        notes: paid.notes,
      });
    } catch (err) {
      console.error('Print error:', err);
    }
  };

  const cashQuickAmounts = [0, 5000, 10000, 20000, 50000, 100000];

  // --- Rendering ---
  if (authLoading) return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <div className="w-12 h-12 rounded-xl bg-paniko flex items-center justify-center animate-pulse">
        <ShoppingCart size={24} className="text-white" />
      </div>
    </div>
  );
  if (!token) return null;

  if (loading) return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-paniko flex items-center justify-center animate-pulse">
          <ShoppingCart size={24} className="text-white" />
        </div>
        <p className="text-paniko-muted text-sm animate-pulse">Cargando POS...</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-paniko flex items-center justify-center">
            <ShoppingCart size={18} className="text-white" />
          </div>
          <h1 className="text-lg font-bold text-black">PANIKO POS</h1>
        </div>
        <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
          <button onClick={() => setMode('new-order')} className={cn('px-4 py-2 rounded-md text-sm font-semibold transition-all', mode === 'new-order' ? 'bg-white text-black shadow-sm' : 'text-gray-500 hover:text-black')}>
            <UtensilsCrossed size={16} className="inline mr-1.5" />Nueva Orden
          </button>
          <button onClick={() => setMode('to-pay')} className={cn('px-4 py-2 rounded-md text-sm font-semibold transition-all relative', mode === 'to-pay' ? 'bg-white text-black shadow-sm' : 'text-gray-500 hover:text-black')}>
            <DollarSign size={16} className="inline mr-1.5" />Cobrar
            {readyOrders.length > 0 && <span className="absolute -top-1 -right-1 w-5 h-5 bg-green-500 text-white text-xs font-bold rounded-full flex items-center justify-center">{readyOrders.length}</span>}
          </button>
          <button onClick={() => setMode('active')} className={cn('px-4 py-2 rounded-md text-sm font-semibold transition-all', mode === 'active' ? 'bg-white text-black shadow-sm' : 'text-gray-500 hover:text-black')}>
            <Clock size={16} className="inline mr-1.5" />Activas
          </button>
        </div>
      </div>

      {/* Success / Error */}
      <AnimatePresence>
        {successMsg && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="bg-green-50 border-b border-green-200 px-4 py-2.5 flex items-center gap-2 text-green-700 text-sm font-medium">
            <Check size={16} /> {successMsg}
          </motion.div>
        )}
        {error && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="bg-red-50 border-b border-red-200 px-4 py-2.5 flex items-center gap-2 text-red-600 text-sm font-medium">
            <AlertTriangle size={16} /> {error}
            <button onClick={() => setError('')} className="ml-auto text-red-400 hover:text-red-600">Cerrar</button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================ MODE: NEW ORDER ================ */}
      {mode === 'new-order' && (
        <div className="flex flex-1 overflow-hidden">
          {/* Left: Products */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Search + Categories */}
            <div className="bg-white border-b border-gray-100 px-4 py-3 space-y-3">
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar producto..." className="w-full pl-9 pr-4 py-2 bg-gray-100 rounded-lg text-sm border-0 focus:ring-2 focus:ring-paniko/20 focus:bg-white outline-none" />
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                <button onClick={() => setActiveCat('all')} className={cn('px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all', activeCat === 'all' ? 'bg-paniko text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200')}>Todos</button>
                {categories.filter(c => true).map(c => (
                  <button key={c.id} onClick={() => setActiveCat(c.id)} className={cn('px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all', activeCat === c.id ? 'bg-paniko text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200')}>{c.name}</button>
                ))}
              </div>
            </div>

            {/* Product Grid */}
            <div className="flex-1 overflow-y-auto p-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                {filteredProducts.map(p => (
                  <motion.button key={p.id} whileTap={{ scale: 0.95 }} onClick={() => addToCart(p)}
                    className="bg-white border border-gray-200 rounded-xl p-3.5 text-left hover:border-paniko/30 hover:shadow-sm transition-all active:scale-[0.98]"
                  >
                    <div className="w-full aspect-square rounded-lg bg-purple-50 flex items-center justify-center mb-2.5">
                      <Package size={28} className="text-paniko/40" />
                    </div>
                    <p className="font-bold text-sm text-black leading-tight">{p.name}</p>
                    {p.description && <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{p.description}</p>}
                    <p className="text-paniko font-black text-sm mt-1">${p.price.toLocaleString('es-CO')}</p>
                    {p.variants.length > 0 && <p className="text-[10px] text-gray-400 font-medium mt-0.5">{p.variants.length} variante(s)</p>}
                  </motion.button>
                ))}
                {filteredProducts.length === 0 && (
                  <div className="col-span-full flex flex-col items-center justify-center py-16 text-gray-400">
                    <Package size={40} />
                    <p className="text-sm font-medium mt-2">Sin productos</p>
                    <p className="text-xs">Crea productos desde el menu Productos</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: Cart */}
          <div className="w-[420px] bg-gray-50 border-l border-gray-200 flex flex-col shrink-0">
            <div className="p-4 border-b border-gray-200 bg-white">
              <div className="flex items-center gap-2 mb-3">
                <ShoppingCart size={16} className="text-paniko" />
                <span className="font-bold text-sm text-black">Carrito ({cart.items.length})</span>
                {currentTableNum && <span className="ml-auto text-xs bg-paniko/10 text-paniko px-2 py-0.5 rounded-full font-bold">Mesa {currentTableNum}</span>}
              </div>
              {/* Order Type */}
              <div className="flex gap-1.5">
                {([['DINE_IN', 'Comer aqui'], ['TAKEAWAY', 'Para llevar'], ['DELIVERY', 'Domicilio']] as const).map(([k, l]) => (
                  <button key={k} onClick={() => setOrderType(k)} className={cn('flex-1 py-1.5 rounded-lg text-xs font-bold transition-all', orderType === k ? 'bg-paniko text-white' : 'bg-gray-100 text-gray-500')}>{l}</button>
                ))}
              </div>
            </div>

            {/* Cart Items */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              <AnimatePresence>
                {cart.items.map(item => {
                  const lineTotal = (item.unitPrice) * item.quantity;
                  return (
                    <motion.div key={item.cartKey} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 100 }} className="bg-white border border-gray-200 rounded-xl p-3">
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-sm text-black truncate">{item.productName}</p>
                          {item.variantName && <p className="text-xs text-gray-500">{item.variantName}</p>}
                          {item.isCombo && <p className="text-xs text-amber-600 font-bold">🎯 Combo: Papas + Bebida</p>}
                          {item.extras.length > 0 && <p className="text-xs text-gray-400 truncate">+ {item.extras.map(e => e.name).join(', ')}</p>}
                        </div>
                        <button onClick={() => dispatch({ type: 'REMOVE_ITEM', payload: item.cartKey })} className="text-gray-300 hover:text-red-400 ml-2"><Trash2 size={14} /></button>
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center gap-1.5 bg-gray-100 rounded-lg p-0.5">
                          <button onClick={() => dispatch({ type: 'UPDATE_QTY', payload: { cartKey: item.cartKey, quantity: item.quantity - 1 } })} className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-gray-200 text-gray-600"><Minus size={14} /></button>
                          <span className="w-8 text-center text-sm font-bold text-black">{item.quantity}</span>
                          <button onClick={() => dispatch({ type: 'UPDATE_QTY', payload: { cartKey: item.cartKey, quantity: item.quantity + 1 } })} className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-gray-200 text-gray-600"><Plus size={14} /></button>
                        </div>
                        <span className="font-black text-sm text-black">${lineTotal.toLocaleString('es-CO')}</span>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
              {cart.items.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                  <ShoppingCart size={32} />
                  <p className="text-sm font-medium mt-2">Carrito vacio</p>
                  <p className="text-xs">Selecciona productos</p>
                </div>
              )}
            </div>

            {/* Cart Footer */}
            <div className="bg-white border-t border-gray-200 p-4 space-y-3">
              {/* Discount */}
              <div className="flex items-center gap-2">
                <input value={discount} onChange={e => setDiscount(Number(e.target.value) || 0)} type="number" min="0" placeholder="Descuento" className="w-full px-3 py-1.5 bg-gray-100 rounded-lg text-sm outline-none focus:ring-2 focus:ring-paniko/20" />
                <button onClick={() => setDiscountType(d => d === 'amount' ? 'percent' : 'amount')} className={cn('px-2.5 py-1.5 rounded-lg text-xs font-bold', discountType === 'percent' ? 'bg-paniko text-white' : 'bg-gray-100 text-gray-600')}>%</button>
              </div>

              {/* Customer */}
              <div className="relative">
                <div className="flex items-center gap-1.5">
                  <User size={14} className="text-gray-400" />
                  <input value={customerQuery} onChange={e => setCustomerQuery(e.target.value)} placeholder="Buscar cliente..." className="flex-1 px-2 py-1.5 bg-gray-100 rounded-lg text-sm outline-none" />
                  {selectedCustomer && <button onClick={() => { setSelectedCustomer(null); setCustomerQuery(''); }} className="text-gray-400 hover:text-red-400 text-xs">Quitar</button>}
                </div>
                {customers.length > 0 && (
                  <div className="absolute top-full left-0 right-0 bg-white border border-gray-200 rounded-lg shadow-lg mt-1 z-10 max-h-32 overflow-y-auto">
                    {customers.map(c => (
                      <button key={c.id} onClick={() => { setSelectedCustomer(c); setCustomerQuery(c.name); setCustomers([]); }} className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50">{c.name} {c.phone && <span className="text-gray-400"> - {c.phone}</span>}</button>
                    ))}
                  </div>
                )}
              </div>

              {/* Notes */}
              <input value={orderNotes} onChange={e => setOrderNotes(e.target.value)} placeholder="Notas (mesa #, etc)" className="w-full px-3 py-1.5 bg-gray-100 rounded-lg text-sm outline-none" />

              {/* Totals */}
              <div className="space-y-1 text-sm">
                <div className="flex justify-between text-gray-500"><span>Subtotal</span><span>${cartSubtotal.toLocaleString('es-CO')}</span></div>
                {discVal > 0 && <div className="flex justify-between text-red-500"><span>Descuento</span><span>-${discVal.toLocaleString('es-CO')}</span></div>}
                <div className="flex justify-between text-lg font-black text-black pt-1 border-t border-gray-200"><span>Total</span><span>${cartTotal.toLocaleString('es-CO')}</span></div>
              </div>

              {/* Submit */}
              <button onClick={submitOrder} disabled={cart.items.length === 0} className={cn('w-full py-3 rounded-xl font-black text-base transition-all flex items-center justify-center gap-2', cart.items.length > 0 ? 'bg-paniko text-white hover:bg-paniko-light active:scale-[0.98]' : 'bg-gray-200 text-gray-400 cursor-not-allowed')}>
                <ChefHat size={18} /> Enviar a Cocina
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================ MODE: TO PAY ================ */}
      {mode === 'to-pay' && (
        <div className="flex-1 overflow-y-auto p-6">
          <h2 className="text-xl font-black text-black mb-4">Ordenes Listas para Cobrar</h2>
          {readyOrders.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-gray-400">
              <Check size={48} />
              <p className="text-base font-medium mt-3">Sin ordenes listas</p>
              <p className="text-sm">Espera a que cocina marque las ordenes como listas</p>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {readyOrders.map(order => (
              <motion.div key={order.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-white border border-gray-200 rounded-2xl p-5 hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-3xl font-black text-black">#{order.id.slice(-6).toUpperCase()}</span>
                  <span className="bg-green-100 text-green-700 text-xs font-bold px-2.5 py-1 rounded-full">Listo</span>
                </div>
                <div className="space-y-1.5 mb-4">
                  {order.items.map(item => (
                    <div key={item.id} className="flex items-center gap-2 text-sm">
                      <span className="font-bold text-paniko">{item.quantity}x</span>
                      <span className="text-gray-700">{item.productName}</span>
                      {item.variantName && <span className="text-gray-400">({item.variantName})</span>}
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xl font-black text-black">${order.total.toLocaleString('es-CO')}</span>
                  <button onClick={() => openPayModal(order)} className="bg-paniko text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-paniko-light transition-all active:scale-[0.98]">Cobrar</button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* ================ MODE: ACTIVE ================ */}
      {mode === 'active' && (
        <div className="flex-1 overflow-y-auto p-6">
          <h2 className="text-xl font-black text-black mb-4">Ordenes Activas</h2>
          {activeOrders.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-gray-400">
              <Clock size={48} />
              <p className="text-base font-medium mt-3">Sin ordenes activas</p>
            </div>
          )}
          <div className="space-y-3">
            {activeOrders.map(order => {
              const elapsed = Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 1000);
              const mins = Math.floor(elapsed / 60);
              return (
                <div key={order.id} className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <span className="text-2xl font-black text-black">#{order.id.slice(-6).toUpperCase()}</span>
                    <span className={cn('px-2.5 py-1 rounded-full text-xs font-bold', order.status === 'PENDING' ? 'bg-yellow-100 text-yellow-700' : 'bg-orange-100 text-orange-700')}>
                      {order.status === 'PENDING' ? 'Pendiente' : 'Preparando'}
                    </span>
                    <span className="text-sm text-gray-500 font-mono">{String(mins).padStart(2, '0')}m</span>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-sm">${order.total.toLocaleString('es-CO')}</p>
                    <p className="text-xs text-gray-400">{order.items.length} producto(s)</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================ VARIANT MODAL ================ */}
      <AnimatePresence>
        {variantModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setVariantModal(null)}>
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }} className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl" onClick={e => e.stopPropagation()}>
              <h3 className="font-black text-lg text-black mb-4">{variantModal.name}</h3>
              {variantModal.variants.length > 0 && (
                <div className="mb-4">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Variante</p>
                  {variantModal.variants.map(v => (
                    <button key={v.id} onClick={() => setSelectedVariant(v)} className={cn('w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-all mb-1', selectedVariant?.id === v.id ? 'bg-paniko text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200')}>
                      {v.name} - <span className="font-bold">${v.price.toLocaleString('es-CO')}</span>
                    </button>
                  ))}
                </div>
              )}
              {variantModal.extras.length > 0 && (
                <div className="mb-4">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Extras</p>
                  {variantModal.extras.map(e => (
                    <label key={e.id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-gray-50 mb-1 cursor-pointer">
                      <span className="text-sm text-gray-700">{e.name} <span className="text-gray-400">+${e.price.toLocaleString('es-CO')}</span></span>
                      <input type="checkbox" checked={!!selectedExtras.find(s => s.id === e.id)} onChange={() => setSelectedExtras(prev => prev.find(s => s.id === e.id) ? prev.filter(s => s.id !== e.id) : [...prev, e])} className="accent-paniko" />
                    </label>
                  ))}
                </div>
              )}
              <input value={itemNotes} onChange={e => setItemNotes(e.target.value)} placeholder="Notas (opcional)" className="w-full px-3 py-2 bg-gray-100 rounded-lg text-sm outline-none mb-4" />
              {variantModal.category?.slug === 'sandwiches' && (
                <div className="mb-4">
                  <label className="flex items-center gap-3 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer hover:bg-amber-100/50 transition-all">
                    <input type="checkbox" checked={comboEnabled} onChange={() => setComboEnabled(!comboEnabled)} className="accent-paniko w-4 h-4" />
                    <div>
                      <span className="font-bold text-sm text-amber-800">Hazlo Combo +$8,000</span>
                      <p className="text-xs text-amber-600">Papas francesas + Limonada refill o Coca Cola mini</p>
                    </div>
                    <span className="ml-auto font-black text-sm text-amber-700">+$8,000</span>
                  </label>
                </div>
              )}
              <div className="flex gap-2">
                <button onClick={() => setVariantModal(null)} className="flex-1 py-2.5 rounded-xl bg-gray-100 text-gray-600 font-bold text-sm">Cancelar</button>
                <button onClick={confirmVariant} disabled={variantModal.variants.length > 0 && !selectedVariant} className="flex-1 py-2.5 rounded-xl bg-paniko text-white font-bold text-sm disabled:opacity-50">Agregar</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================ SERVICE CHARGE MODAL ================ */}
      <AnimatePresence>
        {serviceModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }} className="bg-white rounded-2xl p-6 max-w-xs w-full shadow-2xl text-center">
              <DollarSign size={40} className="mx-auto text-paniko mb-3" />
              <h3 className="font-black text-lg text-black mb-1">Â¿Servicio Voluntario?</h3>
              <p className="text-sm text-gray-500 mb-4">Â¿Deseas agregar el servicio voluntario del {servicePercent}%?</p>
              <div className="flex items-center justify-center gap-2 mb-4">
                <button onClick={() => setServicePercent(Math.max(5, servicePercent - 5))} className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-600 font-bold hover:bg-gray-200">-</button>
                <span className="text-2xl font-black text-paniko w-16 text-center">{servicePercent}%</span>
                <button onClick={() => setServicePercent(Math.min(25, servicePercent + 5))} className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-600 font-bold hover:bg-gray-200">+</button>
              </div>
              <div className="flex gap-2">
                <button onClick={() => handleServiceResponse(false)} className="flex-1 py-2.5 rounded-xl bg-gray-100 text-gray-600 font-bold text-sm">No</button>
                <button onClick={() => handleServiceResponse(true)} className="flex-1 py-2.5 rounded-xl bg-paniko text-white font-bold text-sm">Si</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================ PAYMENT MODAL ================ */}
      <AnimatePresence>
        {payModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }} className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl">
              <h3 className="font-black text-lg text-black mb-1">Cobrar #{payModal.id.slice(-6).toUpperCase()}</h3>
              <p className="text-sm text-gray-500 mb-4">Selecciona metodo de pago</p>

              <div className="grid grid-cols-2 gap-2 mb-4">
                {payMethodList.map(pm => (
                  <button key={pm.key} onClick={() => setPayMethod(pm.key)} className={cn('flex items-center gap-2 px-3 py-3 rounded-xl border-2 text-sm font-bold transition-all', payMethod === pm.key ? 'border-paniko bg-purple-50 text-paniko' : 'border-gray-200 text-gray-600 hover:border-gray-300')}>
                    <span className="text-lg">{pm.icon}</span> {pm.label}
                  </button>
                ))}
              </div>

              {/* Card surcharge */}
              {payMethod === 'CARD' && (
                <div className="mb-4">
                  <label className="flex items-center gap-3 px-4 py-3 rounded-xl bg-blue-50 border border-blue-200 cursor-pointer hover:bg-blue-100/50 transition-all">
                    <input type="checkbox" checked={cardSurchargeEnabled} onChange={() => setCardSurchargeEnabled(!cardSurchargeEnabled)} className="accent-paniko w-4 h-4" />
                    <div>
                      <span className="font-bold text-sm text-blue-800">Recargo por tarjeta ({CARD_SURCHARGE_PERCENT}%)</span>
                      <p className="text-xs text-blue-600">El datáfono cobra esta comisión</p>
                    </div>
                    <span className="ml-auto font-black text-sm text-blue-700">+{CARD_SURCHARGE_PERCENT}%</span>
                  </label>
                </div>
              )}

              {/* Cash specific */}
              {payMethod === 'CASH' && (
                <div className="mb-4">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1 block">Recibido</label>
                  <input value={cashReceived || ''} onChange={e => setCashReceived(Number(e.target.value) || 0)} type="number" className="w-full px-3 py-2.5 bg-gray-100 rounded-lg text-lg font-bold text-black outline-none focus:ring-2 focus:ring-paniko/20" placeholder="$0" />
                  <div className="flex gap-1.5 mt-2 flex-wrap">
                    {cashQuickAmounts.map(a => (
                      <button key={a} onClick={() => setCashReceived(a)} className={cn('px-3 py-1 rounded-lg text-xs font-bold transition-all', cashReceived === a ? 'bg-paniko text-white' : 'bg-gray-100 text-gray-600')}>{a === 0 ? 'Exacto' : `$${(a / 1000).toFixed(0)}k`}</button>
                    ))}
                  </div>
                  {cashReceived > 0 && cashReceived >= payModal.total && (
                    <p className="text-sm text-green-600 font-bold mt-2">Cambio: ${(cashReceived - payModal.total).toLocaleString('es-CO')}</p>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between mb-1 p-3 bg-gray-50 rounded-xl">
                <span className="font-bold text-gray-600">Total a pagar</span>
                <span className="text-xl font-black text-black">${(() => {
                  const base = payModal.subtotal - payModal.discount;
                  const svc = serviceEnabled ? Math.round(payModal.subtotal * servicePercent / 100) : 0;
                  const surc = (payMethod === 'CARD' && cardSurchargeEnabled) ? Math.round((payModal.subtotal - payModal.discount + svc) * CARD_SURCHARGE_PERCENT / 100) : 0;
                  return (base + svc + surc).toLocaleString('es-CO');
                })()}</span>
              </div>
              {payMethod === 'CARD' && cardSurchargeEnabled && (
                <p className="text-xs text-blue-600 text-right mb-4 px-1">Incluye recargo {CARD_SURCHARGE_PERCENT}% por tarjeta</p>
              )}

              <div className="flex gap-2">
                <button onClick={() => { setPayModal(null); setServiceEnabled(true); setCardSurchargeEnabled(false); }} className="flex-1 py-2.5 rounded-xl bg-gray-100 text-gray-600 font-bold text-sm">Cancelar</button>
                <button onClick={processPayment} className="flex-1 py-2.5 rounded-xl bg-green-600 text-white font-bold text-sm hover:bg-green-500 transition-all">Pagar ${(() => {
                  const base = payModal.subtotal - payModal.discount;
                  const svc = serviceEnabled ? Math.round(payModal.subtotal * servicePercent / 100) : 0;
                  const surc = (payMethod === 'CARD' && cardSurchargeEnabled) ? Math.round((payModal.subtotal - payModal.discount + svc) * CARD_SURCHARGE_PERCENT / 100) : 0;
                  return (base + svc + surc).toLocaleString('es-CO');
                })()}</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================ PRINT MODAL ================ */}
      <AnimatePresence>
        {printModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }} className="bg-white rounded-2xl p-8 max-w-sm w-full shadow-2xl text-center">
              <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
                <Check size={32} className="text-green-600" />
              </div>
              <h3 className="font-black text-xl text-black">Pago Exitoso</h3>
              <p className="text-gray-500 text-sm mt-1">Orden #{printModal.id.slice(-6).toUpperCase()}</p>
              <p className="text-3xl font-black text-paniko mt-3">${printModal.total.toLocaleString('es-CO')}</p>
              {changeAmount > 0 && <p className="text-green-600 font-bold text-sm mt-1">Cambio: ${changeAmount.toLocaleString('es-CO')}</p>}

              <div className="flex gap-2 mt-6">
                <button onClick={() => { setPrintModal(null); setServiceEnabled(true); setCashReceived(0); }} className="flex-1 py-2.5 rounded-xl bg-gray-100 text-gray-600 font-bold text-sm">Cerrar</button>
                <button onClick={handlePrint} className="flex-1 py-2.5 rounded-xl bg-paniko text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-paniko-light transition-all">
                  <Printer size={16} /> Imprimir Ticket
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
