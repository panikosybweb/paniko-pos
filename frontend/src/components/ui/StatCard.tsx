'use client';

import { type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  trend?: {
    value: number;
    positive: boolean;
  };
  className?: string;
}

export function StatCard({ icon: Icon, label, value, trend, className }: StatCardProps) {
  return (
    <div className={cn('card-premium p-5 flex items-start gap-4 group hover:border-paniko/30 transition-all duration-300', className)}>
      <div className="w-12 h-12 rounded-xl bg-paniko/10 flex items-center justify-center shrink-0 group-hover:bg-paniko/20 transition-colors duration-300">
        <Icon className="w-6 h-6 text-paniko" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-paniko-muted mb-1">{label}</p>
        <p className="text-2xl font-bold text-paniko-text tracking-tight">{value}</p>
        {trend && (
          <div className="flex items-center gap-1 mt-2">
            <span
              className={cn(
                'text-xs font-medium',
                trend.positive ? 'text-emerald-400' : 'text-red-400'
              )}
            >
              {trend.positive ? '+' : ''}{trend.value}%
            </span>
            <span className="text-xs text-paniko-muted">vs mes anterior</span>
          </div>
        )}
      </div>
    </div>
  );
}
