import { Link } from 'react-router-dom'
import BRAND from '../../config/brand'
import BranchSelector from '../../components/BranchSelector'
import { card, ghost } from './shared'

// Layout pieces shared by the role dashboards.

export function Message({ text, tone = 'error' }) {
  if (!text) return null
  const colours = tone === 'error' ? BRAND.theme.noticeError : BRAND.theme.noticeOk
  return <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-lg border px-3 py-2 text-sm ${colours}`}>{text}</p>
}

export function Shell({ eyebrow, title, links = [], showBranchSelector = true, children }) {
  const t = BRAND.theme
  return (
    <main className={`min-h-screen px-4 py-10 sm:px-6 ${t.pageBg}`}>
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={`text-xs font-bold uppercase tracking-[3px] ${t.accentText}`}>{eyebrow}</p>
            <h1 className="mt-2 font-serif text-3xl font-bold">{title}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {showBranchSelector ? <BranchSelector showSingleBadge /> : null}
            {links.length > 0 ? (
              <nav className="flex flex-wrap gap-2" aria-label="Quick links">
                {links.map(([label, to]) => <Link key={to} to={to} className={ghost}>{label}</Link>)}
              </nav>
            ) : null}
          </div>
        </header>
        {children}
      </div>
    </main>
  )
}

export function Kpis({ items }) {
  const t = BRAND.theme
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className={card}>
          <p className={`text-xs uppercase tracking-wider ${t.textMuted}`}>{label}</p>
          <p className={`mt-2 text-2xl font-bold ${t.accentText}`}>{value}</p>
        </div>
      ))}
    </div>
  )
}

export function Section({ title, children, className = '' }) {
  return (
    <section className={`space-y-3 ${className}`}>
      <h2 className="font-serif text-xl font-bold">{title}</h2>
      {children}
    </section>
  )
}

export function Empty({ children }) {
  return <p className={BRAND.theme.textMuted}>{children}</p>
}

export { default as Pagination } from '../../components/Pagination'
export { default as CreateOrderModal } from '../../components/CreateOrderModal'
