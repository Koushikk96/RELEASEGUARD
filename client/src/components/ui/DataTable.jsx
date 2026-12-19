import { cn } from '../../utils/format.js';
import { Pagination } from './Pagination.jsx';

export function DataTable({
  columns,
  data,
  rowKey = (row) => row._id || row.id,
  onRowClick,
  meta,
  onPageChange,
  emptyState,
  className,
}) {
  if (!data || data.length === 0) {
    return emptyState || null;
  }

  return (
    <div
      className={cn(
        'bg-white border border-slate-200/90 rounded-xl shadow-xs overflow-hidden',
        className
      )}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    'px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap',
                    col.align === 'right' && 'text-right',
                    col.className
                  )}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((row, idx) => (
              <tr
                key={rowKey(row, idx)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  'transition-colors',
                  onRowClick ? 'hover:bg-indigo-50/40 cursor-pointer' : 'hover:bg-slate-50/70'
                )}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      'px-4 py-3.5 text-sm text-slate-700 align-middle',
                      col.align === 'right' && 'text-right',
                      col.cellClassName
                    )}
                  >
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {meta && onPageChange && <Pagination meta={meta} onPageChange={onPageChange} />}
    </div>
  );
}
