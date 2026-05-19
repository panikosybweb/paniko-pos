export type UserRole = 'ADMIN' | 'CASHIER' | 'KITCHEN' | 'DELIVERY';
export type OrderStatus = 'PENDING' | 'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED';
export type OrderType = 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
export type PaymentMethod = 'CASH' | 'CARD' | 'TRANSFER' | 'NEQUI';
export type PaymentStatus = 'PENDING' | 'PAID' | 'REFUNDED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  pinCode?: string;
  active: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon?: string;
  color?: string;
  active: boolean;
  sortOrder: number;
  _count?: { products: number };
}

export interface ProductVariant {
  id: string;
  name: string;
  price: number;
  active: boolean;
  productId: string;
}

export interface ProductExtra {
  id: string;
  name: string;
  price: number;
  active: boolean;
  productId: string;
}

export interface Ingredient {
  id: string;
  name: string;
  stock: number;
  minStock: number;
  unit: string;
  cost: number;
  active: boolean;
  supplierId?: string;
  categoryId?: string;
  supplier?: Supplier;
  category?: IngredientCategory;
  _count?: { products: number };
  movements?: InventoryMovement[];
}

export interface IngredientCategory {
  id: string;
  name: string;
  slug: string;
  color?: string;
  sortOrder: number;
  active: boolean;
  _count?: { ingredients: number };
}

export interface Supplier {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  active: boolean;
  _count?: { ingredients: number };
}

export interface Recipe {
  id: string;
  productId: string;
  ingredientId: string;
  quantity: number;
  unit: string;
  active: boolean;
  ingredient: Ingredient;
}

export interface InventoryMovement {
  id: string;
  type: 'IN' | 'OUT' | 'ADJUSTMENT' | 'PURCHASE' | 'LOSS' | 'CORRECTION';
  quantity: number;
  previousStock: number;
  newStock: number;
  description?: string;
  ingredientId: string;
  userId: string;
  createdAt: string;
  ingredient?: Ingredient;
  user?: { id: string; name: string };
}

export interface InventoryAlert {
  id: string;
  ingredientId: string;
  level: 'LOW' | 'OUT' | 'CRITICAL';
  message?: string;
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  createdAt: string;
  ingredient?: Ingredient;
}

export interface InventorySummary {
  totalIngredients: number;
  totalValue: number;
  lowStock: number;
  outOfStock: number;
  goodStock: number;
  alerts: Ingredient[];
}

export interface ProductIngredient {
  id: string;
  quantity: number;
  productId: string;
  ingredientId: string;
  ingredient: Ingredient;
}

export interface Product {
  id: string;
  name: string;
  description?: string;
  price: number;
  cost: number;
  image?: string;
  active: boolean;
  isAvailable: boolean;
  categoryId: string;
  category: Category;
  variants: ProductVariant[];
  extras: ProductExtra[];
  recipes: Recipe[];
}

export interface OrderItemExtra {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  variantName?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  notes?: string;
  extras: OrderItemExtra[];
}

export interface Order {
  id: string;
  status: OrderStatus;
  orderType: OrderType;
  subtotal: number;
  discount: number;
  serviceCharge: number;
  serviceChargePercentage?: number;
  total: number;
  paymentMethod?: PaymentMethod;
  paymentStatus: PaymentStatus;
  notes?: string;
  customerId?: string;
  userId: string;
  deliveryId?: string;
  estimatedTime?: number;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
  user: { id: string; name: string };
  customer?: Customer;
  delivery?: Delivery;
  items: OrderItem[];
  payments: Payment[];
}

export interface DailyClose {
  id: string;
  date: string;
  cashTotal: number;
  cardTotal: number;
  transferTotal: number;
  nequiTotal: number;
  serviceChargeTotal: number;
  totalSales: number;
  totalOrders: number;
  openedAt: string;
  closedAt?: string;
  openedBy: string;
  closedBy?: string;
  notes?: string;
  opener: { id: string; name: string };
  closer?: { id: string; name: string };
}

export interface Payment {
  id: string;
  orderId: string;
  method: PaymentMethod;
  amount: number;
  reference?: string;
  status: PaymentStatus;
  createdAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  points: number;
  visits: number;
  totalSpent: number;
  notes?: string;
  createdAt: string;
  orders?: Order[];
  deliveries?: Delivery[];
}

export interface Delivery {
  id: string;
  customerId: string;
  address: string;
  phone?: string;
  instructions?: string;
  status: OrderStatus;
  estimatedTime?: number;
  deliveredAt?: string;
  createdAt: string;
  customer: Customer;
  order?: Order;
}

export interface DashboardData {
  todayOrders: number;
  todaySales: number;
  weekSales: number;
  monthSales: number;
  averageTicket: number;
  activeOrders: number;
  serviceTotal: number;
  topProducts: { productName: string; _sum: { quantity: number; totalPrice: number } }[];
  recentActivity: { id: string; action: string; details?: string; user: { name: string }; createdAt: string }[];
}
