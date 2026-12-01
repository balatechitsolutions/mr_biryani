import { Clock, MapPin, Phone, Check, ArrowRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import BRAND from '../config/brand'
import { useBranchContext } from '../context/BranchContext'
import { BRANCHES } from '../data/branches'

export default function Branches() {
  const navigate = useNavigate()
  const { branches, branchId, selectBranch, error } = useBranchContext()
  const t = BRAND.theme

  // Prefer live branches fetched from the backend API (enriched with static display details),
  // falling back to static branch listings when the API is unreachable or missing shop rows.
  const displayBranches = (() => {
    if (!branches || branches.length === 0) return BRANCHES
    const liveIds = new Set(branches.map((b) => b.code?.toLowerCase()))
    const unmatchedStatic = BRANCHES.filter(
      (sb) =>
        !branches.some(
          (lb) =>
            lb.id === sb.id ||
            (lb.code && lb.code.toLowerCase() === sb.id.toLowerCase()) ||
            lb.name.toLowerCase().includes(sb.name.toLowerCase()) ||
            sb.name.toLowerCase().includes(lb.name.toLowerCase())
        ) && !liveIds.has(sb.id.toLowerCase())
    )
    return [
      ...branches.map((b) => ({ ...b, isLiveApi: true })),
      ...unmatchedStatic.map((b) => ({ ...b, isLiveApi: false })),
    ]
  })()

  return (
    <main className={`min-h-screen px-4 py-16 sm:px-6 ${t.pageBg}`}>
      <div className="mx-auto max-w-6xl">
        <p className={`text-xs font-bold uppercase tracking-[3px] ${t.accentText}`}>{BRAND.contact.citySubtitle}</p>
        <h1 className="mt-3 font-serif text-4xl font-bold">
          Our <span className={t.accentText}>branches</span>
        </h1>
        <p className={`mt-4 max-w-2xl ${t.textMuted}`}>
          Dine in, take away or order home delivery. Call the branch before you visit to confirm timings.
        </p>

        {error && (
          <p role="status" className={`mt-4 rounded-xl border px-4 py-3 text-sm ${t.noticeError}`}>
            {error} Showing saved branch directory below.
          </p>
        )}

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {displayBranches.map((b) => {
            const isSelected = b.isLiveApi && b.id === branchId
            return (
              <article
                key={b.id}
                className={`flex flex-col rounded-2xl border p-6 transition ${
                  isSelected ? `${t.borderAccent} ring-1 ring-current` : t.borderAccent
                } ${t.surfaceBg}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className={`font-serif text-2xl font-bold ${t.textPrimary}`}>{b.name}</h2>
                    {b.area ? <p className={`mt-1 text-sm ${t.accentText}`}>{b.area}</p> : null}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {b.isLiveApi ? (
                      <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${t.badgePill}`}>
                        {isSelected ? 'Selected Shop' : 'Online Ordering'}
                      </span>
                    ) : (
                      <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase ${t.badgeMuted}`}>
                        Directory Listing
                      </span>
                    )}
                  </div>
                </div>

                {b.cuisine ? <p className={`mt-2 text-sm ${t.textMuted}`}>{b.cuisine}</p> : null}

                <ul className={`mt-5 space-y-3 text-sm ${t.textSecondary}`}>
                  {b.address ? (
                    <li className="flex gap-3">
                      <MapPin size={18} className={`mt-0.5 shrink-0 ${t.accentText}`} />
                      <span>{b.address}</span>
                    </li>
                  ) : null}
                  {b.hours ? (
                    <li className="flex gap-3">
                      <Clock size={18} className={`mt-0.5 shrink-0 ${t.accentText}`} />
                      <span>{b.hours}</span>
                    </li>
                  ) : null}
                  {b.phone ? (
                    <li className="flex gap-3">
                      <Phone size={18} className={`mt-0.5 shrink-0 ${t.accentText}`} />
                      <a href={`tel:${b.phone}`} className={t.accentHover}>{b.phoneDisplay}</a>
                    </li>
                  ) : null}
                </ul>

                {Array.isArray(b.highlights) && b.highlights.length > 0 ? (
                  <ul className={`mt-5 grid gap-2 text-sm sm:grid-cols-2 ${t.textSecondary}`}>
                    {b.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-2">
                        <Check size={15} className={`shrink-0 ${t.accentText}`} />
                        {h}
                      </li>
                    ))}
                  </ul>
                ) : null}

                <div className="mt-6 flex flex-wrap gap-3 pt-2">
                  {b.isLiveApi && (
                    <button
                      type="button"
                      onClick={() => {
                        selectBranch(b.id)
                        navigate('/order')
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold ${t.buttonPrimary}`}
                    >
                      Order from here <ArrowRight size={15} />
                    </button>
                  )}
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.mapQuery || `${BRAND.shortName} ${b.name} Bengaluru`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className={`rounded-xl border px-4 py-2 text-sm font-bold ${t.borderAccent} ${t.accentText}`}
                  >
                    Open in Maps
                  </a>
                  {b.phone ? (
                    <a href={`tel:${b.phone}`} className={`rounded-xl px-4 py-2 text-sm font-bold ${t.buttonGhost}`}>
                      Call branch
                    </a>
                  ) : null}
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </main>
  )
}
