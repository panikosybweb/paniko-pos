import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';
export const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:4000';

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(date));
}

export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    PENDING: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    PREPARING: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    READY: 'bg-green-500/20 text-green-400 border-green-500/30',
    DELIVERED: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
    CANCELLED: 'bg-red-500/20 text-red-400 border-red-500/30',
    PAID: 'bg-green-500/20 text-green-400 border-green-500/30',
    REFUNDED: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
  };
  return colors[status] || 'bg-gray-500/20 text-gray-400 border-gray-500/30';
}
