import { ChevronLeft, ChevronRight } from 'lucide-react'

export default function Pagination({
  currentPage = 1,
  totalPages = 1,
  totalItems = 0,
  pageSize = 10,
  onPageChange,
  className = '',
}) {
  if (totalPages <= 1) return null

  const startItem = (currentPage - 1) * pageSize + 1
  const endItem = Math.min(currentPage * pageSize, totalItems)

  const getPages = () => {
    const pages = []
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else {
      if (currentPage <= 3) {
        pages.push(1, 2, 3, 4, '...', totalPages)
      } else if (currentPage >= totalPages - 2) {
        pages.push(1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages)
      } else {
        pages.push(1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages)
      }
    }
    return pages
  }

  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs ${className}`}>
      <span className="text-neutral-400">
        Showing <span className="font-semibold text-neutral-200">{startItem}</span> to{' '}
        <span className="font-semibold text-neutral-200">{endItem}</span> of{' '}
        <span className="font-semibold text-[#D4A63A]">{totalItems}</span> records
      </span>

      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#141210] px-2.5 py-1.5 text-neutral-300 transition hover:border-[#D4A63A]/40 hover:text-white disabled:opacity-30 disabled:pointer-events-none"
        >
          <ChevronLeft size={14} />
          <span>Prev</span>
        </button>

        {getPages().map((p, idx) =>
          p === '...' ? (
            <span key={`dots-${idx}`} className="px-2 text-neutral-500">
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => onPageChange(p)}
              className={`min-w-[32px] rounded-lg px-2.5 py-1.5 font-semibold transition ${
                currentPage === p
                  ? 'bg-[#D4A63A] text-black shadow-md shadow-[#D4A63A]/20'
                  : 'border border-white/10 bg-[#141210] text-neutral-300 hover:border-[#D4A63A]/40 hover:text-white'
              }`}
            >
              {p}
            </button>
          )
        )}

        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#141210] px-2.5 py-1.5 text-neutral-300 transition hover:border-[#D4A63A]/40 hover:text-white disabled:opacity-30 disabled:pointer-events-none"
        >
          <span>Next</span>
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  )
}
