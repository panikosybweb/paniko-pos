'use client';

import { type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react';

interface Column<T> {
  key: string;
  header: string;
  cell?: (item: T) => ReactNode;
  sortable?: boolean;
  className?: string;
}

interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (item: T) => string | number;
  sortColumn?: string;
  sortDirection?: 'asc' | 'desc';
  onSort?: (column: string) => void;
  loading?: boolean;
  emptyMessage?: string;
  className?: string;
}

export function Table<T>({
  columns,
  data,
  keyExtractor,
  sortColumn,
  sortDirection,
  onSort,
  loading,
  emptyMessage = 'No data available',
  className,
}: TableProps<T>) {
  return (
    <div className={cn('overflow-x-auto rounded-2xl border border-paniko-border/50', className)}>
      <table className="w-full">
        <thead>
          <tr className="bg-paniko-surface2/50">
            {columns.map((col) => (
              <th
                key={col.key}
                className={cn(
                  'px-5 py-3.5 text-left text-xs font-semibold text-paniko-muted uppercase tracking-wider',
                  col.sortable && 'cursor-pointer select-none hover:text-paniko-text transition-colors duration-200',
                  col.className
                )}
                onClick={() => {
                  if (col.sortable && onSort) onSort(col.key);
                }}
              >
                <div className="flex items-center gap-1.5">
                  {col.header}
                  {col.sortable && (
                    <span className="inline-flex flex-col">
                      {sortColumn === col.key ? (
                        sortDirection === 'asc' ? (
                          <ChevronUp className="w-3.5 h-3.5 text-paniko" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-paniko" />
                        )
                      ) : (
                        <ChevronsUpDown className="w-3.5 h-3.5 text-paniko-muted/50" />
                      )}
                    </span>
                  )}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-paniko-border/30">
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <tr key={`skeleton-${i}`}>
                {columns.map((col) => (
                  <td key={col.key} className="px-5 py-4">
                    <div className="h-4 bg-paniko-surface2 rounded animate-pulse w-3/4" />
                  </td>
                ))}
              </tr>
            ))
          ) : data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="px-5 py-12 text-center text-sm text-paniko-muted"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((item) => (
              <tr
                key={keyExtractor(item)}
                className="hover:bg-paniko-surface2/50 transition-colors duration-150"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn('px-5 py-4 text-sm text-paniko-text', col.className)}
                  >
                    {col.cell ? col.cell(item) : (item as any)[col.key] ?? '-'}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
