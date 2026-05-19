'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  ChefHat,
  Boxes,
  Users,
  Truck,
  BarChart3,
  UserCog,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Coffee,
  ClipboardList,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/store/auth';

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/pos', label: 'POS', icon: ShoppingCart },
  { href: '/tables', label: 'Mesas', icon: Coffee },
  { href: '/pedidos', label: 'Pedidos', icon: ClipboardList },
  { href: '/products', label: 'Productos', icon: Package },
  { href: '/kitchen', label: 'Cocina', icon: ChefHat },
  { href: '/inventory', label: 'Inventario', icon: Boxes },
  { href: '/customers', label: 'Clientes', icon: Users },
  { href: '/deliveries', label: 'Domicilios', icon: Truck },
  { href: '/reports', label: 'Reportes', icon: BarChart3 },
  { href: '/users', label: 'Usuarios', icon: UserCog, adminOnly: true },
];

export function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const { user, logout } = useAuth();

  const isAdmin = user?.role === 'ADMIN';

  return (
    <aside
      className={cn(
        'fixed left-0 top-0 h-screen z-40 flex flex-col bg-white/90 backdrop-blur-2xl border-r border-paniko-border/50 transition-all duration-300',
        collapsed ? 'w-[72px]' : 'w-64'
      )}
    >
      <div className="flex items-center h-16 px-4 border-b border-paniko-border/30 shrink-0">
        <div className={cn('flex items-center gap-3', collapsed && 'justify-center w-full')}>
          <div className="w-8 h-8 rounded-lg bg-paniko flex items-center justify-center shrink-0">
            <span className="text-white font-black text-sm">P</span>
          </div>
          {!collapsed && (
            <span className="text-xl font-extrabold tracking-tight text-paniko-text">
              PANIKO
            </span>
          )}
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1 custom-scrollbar">
        {navItems.map((item) => {
          if (item.adminOnly && !isAdmin) return null;
          const Icon = item.icon;
          const isActive = pathname === item.href || pathname.startsWith(item.href + '/');

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group relative',
                isActive
                  ? 'bg-paniko/15 text-paniko'
                  : 'text-paniko-muted hover:bg-gray-50 hover:text-paniko-text'
              )}
            >
              {isActive && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 rounded-r-full bg-paniko" />
              )}
              <Icon className={cn('w-5 h-5 shrink-0', isActive && 'text-paniko')} />
              {!collapsed && <span>{item.label}</span>}
              {collapsed && (
                <div className="absolute left-full ml-2 px-2 py-1 bg-white border border-paniko-border rounded-lg text-xs text-paniko-text whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
                  {item.label}
                </div>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-paniko-border/30 p-2 space-y-1 shrink-0">
        {user && !collapsed && (
          <div className="px-3 py-2 mb-1">
            <p className="text-sm font-medium text-paniko-text truncate">{user.name}</p>
            <p className="text-xs text-paniko-muted truncate">{user.email}</p>
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="flex items-center justify-center w-full gap-3 px-3 py-2.5 rounded-xl text-sm text-paniko-muted hover:bg-gray-50 hover:text-paniko-text transition-all duration-200"
        >
          {collapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
          {!collapsed && <span>Colapsar</span>}
        </button>
        <button
          onClick={logout}
          className="flex items-center w-full gap-3 px-3 py-2.5 rounded-xl text-sm text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all duration-200"
        >
          <LogOut className="w-5 h-5 shrink-0" />
          {!collapsed && <span>Cerrar sesión</span>}
          {collapsed && (
            <div className="absolute left-full ml-2 px-2 py-1 bg-white border border-paniko-border rounded-lg text-xs text-red-400 whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
              Cerrar sesión
            </div>
          )}
        </button>
      </div>
    </aside>
  );
}
