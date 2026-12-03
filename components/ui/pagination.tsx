'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PaginationMeta } from '@/lib/types';

interface PaginationProps {
  pagination: PaginationMeta;
  onPageChange: (page: number) => void;
  loading?: boolean;
  label?: string;
}

function getPageNumbers(current: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);
  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < totalPages - 1) pages.push('ellipsis');
  pages.push(totalPages);
  return pages;
}

export function PaginationControls({
  pagination,
  onPageChange,
  loading = false,
  label = 'items',
}: PaginationProps) {
  const { page, limit, total, total_pages, has_next, has_prev } = pagination;
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  const pageNumbers = getPageNumbers(page, total_pages);

  return (
    <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-3 border border-[#14212b]/15 bg-[#e8e8e1] px-4 py-3 text-xs">
      <div className="font-bold text-[#14212b]/70">
        {total === 0 ? (
          <span>Showing 0 {label}</span>
        ) : (
          <span>
            Showing <strong className="text-[#14212b]">{from}</strong>–
            <strong className="text-[#14212b]">{to}</strong> of{' '}
            <strong className="text-[#14212b]">{total}</strong> {label}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 flex-wrap justify-center">
        <button
          type="button"
          disabled={!has_prev || loading}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 border border-[#14212b]/20 bg-[#f5f5f1] px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-[#14212b] hover:bg-[#14212b] hover:text-[#e0ee56] disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
        >
          <ChevronLeft className="size-3.5" /> Prev
        </button>

        {pageNumbers.map((item, idx) =>
          item === 'ellipsis' ? (
            <span key={`e-${idx}`} className="px-1.5 text-[#14212b]/50 font-bold">
              ...
            </span>
          ) : (
            <button
              key={item}
              type="button"
              disabled={loading}
              onClick={() => onPageChange(item)}
              className={`min-w-8 border px-2.5 py-1.5 text-[11px] font-black transition-colors cursor-pointer disabled:pointer-events-none ${
                item === page
                  ? 'border-[#14212b] bg-[#14212b] text-[#e0ee56]'
                  : 'border-[#14212b]/20 bg-[#f5f5f1] text-[#14212b] hover:bg-[#14212b]/10'
              }`}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          disabled={!has_next || loading}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 border border-[#14212b]/20 bg-[#f5f5f1] px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-[#14212b] hover:bg-[#14212b] hover:text-[#e0ee56] disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
        >
          Next <ChevronRight className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
