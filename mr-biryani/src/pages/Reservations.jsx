import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { CalendarDays, Clock3, Users, CheckCircle2, MapPin } from 'lucide-react'
import ProtectedRoute from '../components/ProtectedRoute'
import BRAND from '../config/brand'
import { useAuth } from '../auth/AuthContext'
import { useBranchContext } from '../context/BranchContext'
import { api, ApiError } from '../api/client'

const STATUS_LABEL = {
  REQUESTED: 'Requested',
  CONFIRMED: 'Confirmed',
  CHECKED_IN: 'Checked in',
  CANCELLED: 'Cancelled',
}
const timeOf = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '')

function ReservationsContent() {
  const { user, hasPermission, isStaff } = useAuth()
  const {
    branches,
    accessibleBranches,
    branchId,
    selectedBranch,
    hasMultipleBranches,
    selectBranch,
    error: branchError,
  } = useBranchContext()
  const t = BRAND.theme

  const canReserve = hasPermission('reservations.manage_own') || hasPermission('reservations.create')
  const [tables, setTables] = useState([])
  const [mine, setMine] = useState([])
  const [form, setForm] = useState({ date: '', time: '19:00', guests: '2', tableId: '', notes: '' })
  const [saved, setSaved] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const reload = useCallback(() => {
    api.get('/api/v1/reservations/mine').then(setMine).catch(() => setMine([]))
  }, [])

  const loadTables = useCallback(
    (targetBranchId, dateVal = form.date, timeVal = form.time) => {
      if (!targetBranchId) {
        setTables([])
        return
      }
      let query = ''
      if (dateVal && timeVal) {
        const dt = new Date(`${dateVal}T${timeVal}:00`)
        if (!Number.isNaN(dt.getTime())) {
          query = `?at=${encodeURIComponent(dt.toISOString())}`
        }
      }
      api
        .get(`/api/v1/branches/${targetBranchId}/tables${query}`)
        .then((res) => {
          const list = Array.isArray(res) ? res : res?.data || []
          setTables(list)
        })
        .catch(() => setTables([]))
    },
    [form.date, form.time]
  )

  useEffect(() => {
    reload()
  }, [reload])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (!active) return
      setForm((f) => ({ ...f, tableId: '' }))
      setTables([])
      setSaved(null)
      setError('')
      if (branchId) {
        loadTables(branchId, form.date, form.time)
      }
    })
    return () => {
      active = false
    }
  }, [branchId, form.date, form.time, loadTables])

  const change = (e) => {
    const { name, value } = e.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  const branchNameById = useMemo(
    () => Object.fromEntries(branches.map((b) => [b.id, b.name])),
    [branches]
  )

  const visibleReservations = useMemo(() => {
    if (!Array.isArray(mine)) return []
    const restaurantBranchIds = new Set(branches.map((b) => b.id))
    const scoped = restaurantBranchIds.size > 0
      ? mine.filter((r) => restaurantBranchIds.has(r.branchId))
      : mine
    if (hasMultipleBranches && branchId) {
      return scoped.filter((r) => r.branchId === branchId)
    }
    return scoped
  }, [mine, branches, hasMultipleBranches, branchId])

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!branchId) {
      setError('Select a physical shop first.')
      return
    }
    const startsAt = new Date(`${form.date}T${form.time}:00`)
    if (Number.isNaN(startsAt.getTime()) || startsAt <= new Date()) {
      setError('Choose a date and time in the future.')
      return
    }
    setBusy(true)
    try {
      const reservation = await api.post(`/api/v1/branches/${branchId}/reservations`, {
        partySize: Number(form.guests),
        startsAt: startsAt.toISOString(),
        notes: form.notes || undefined,
        guestName: user?.fullName,
        tableId: form.tableId || undefined,
      })
      setSaved(reservation)
      reload()
      loadTables(branchId)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send the reservation request.')
    } finally {
      setBusy(false)
    }
  }

  const cancel = async (id) => {
    try {
      await api.post(`/api/v1/reservations/${id}/cancel`)
      reload()
      loadTables(branchId)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not cancel the reservation.')
    }
  }

  if (!canReserve) {
    return <Navigate to={isStaff ? '/dashboard' : '/'} replace />
  }

  const colorSchemeClass = t.isDark ? '[color-scheme:dark]' : '[color-scheme:light]'

  return (
    <main className={`min-h-screen px-4 py-16 sm:px-6 ${t.pageBg}`}>
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[.9fr_1.1fr] lg:items-start">
        <section>
          <p className={`text-xs font-bold uppercase tracking-[3px] ${t.accentText}`}>A table is waiting</p>
          <h1 className="mt-4 font-serif text-4xl font-bold sm:text-5xl">
            Reserve Your <span className={t.accentText}>Table</span>
          </h1>
          <p className={`mt-5 max-w-lg leading-8 ${t.textMuted}`}>
            Send a request and track it here. Staff confirm each reservation.
          </p>
          <div className={`mt-8 space-y-4 text-sm ${t.textSecondary}`}>
            <p className="flex items-center gap-3"><CalendarDays className={t.accentText} /> Pick a date within the next 120 days</p>
            <p className="flex items-center gap-3"><Clock3 className={t.accentText} /> Choose a convenient time</p>
            <p className="flex items-center gap-3"><Users className={t.accentText} /> Tell us how many guests to expect</p>
          </div>

          <h2 className="mt-12 font-serif text-2xl font-bold">
            My <span className={t.accentText}>reservations</span>
          </h2>
          {visibleReservations.length === 0 ? (
            <p className={`mt-4 text-sm ${t.textSubtle}`}>
              {selectedBranch ? `No reservations yet at ${selectedBranch.name}.` : 'No reservations yet.'}
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {visibleReservations.map((r) => (
                <li key={r.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm ${t.card}`}>
                  <div>
                    <p className={`font-semibold ${t.textPrimary}`}>
                      {new Date(r.startsAt).toLocaleString()} · {r.partySize} guests
                    </p>
                    {branchNameById[r.branchId] && (
                      <p className={`mt-0.5 text-xs ${t.textMuted}`}>{branchNameById[r.branchId]}</p>
                    )}
                    {r.tableLabel ? (
                      <span className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${t.badgePill}`}>
                        Table: {r.tableLabel}
                      </span>
                    ) : (
                      <span className={`mt-1 inline-flex items-center text-xs ${t.textMuted}`}>
                        Table: Auto-allocated on arrival
                      </span>
                    )}
                  </div>
                  <span className="flex items-center gap-3">
                    <span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${t.badgePill}`}>
                      {STATUS_LABEL[r.status] || r.status}
                    </span>
                    {(r.status === 'REQUESTED' || r.status === 'CONFIRMED') && (
                      <button
                        onClick={() => cancel(r.id)}
                        className="rounded border border-red-500/30 bg-red-500/10 px-2 py-1 text-xs font-medium text-red-500 hover:bg-red-500/20"
                      >
                        Cancel
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`rounded-2xl border p-6 sm:p-9 ${t.panel}`}>
          {saved ? (
            <div className="py-10 text-center">
              <CheckCircle2 size={48} className={`mx-auto ${t.accentText}`} />
              <h2 className="mt-5 font-serif text-2xl font-bold">Request received</h2>
              <p className={`mt-3 text-sm leading-6 ${t.textMuted}`}>
                Reference <strong className={t.textPrimary}>{saved.id.slice(0, 8).toUpperCase()}</strong> · Status{' '}
                {STATUS_LABEL[saved.status] || saved.status}
              </p>
              {saved.tableLabel && (
                <p className={`mt-2 text-xs font-semibold ${t.accentText}`}>
                  Reserved Dining Table: {saved.tableLabel}
                </p>
              )}
              <button onClick={() => setSaved(null)} className={`mt-7 px-5 py-3 ${t.buttonPrimary}`}>
                Make another request
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5">
              <h2 className="font-serif text-2xl font-bold">Reservation details</h2>
              {(branchError || error) && (
                <p role="alert" className={`rounded-lg border p-3 text-sm ${t.noticeError}`}>
                  {branchError || error}
                </p>
              )}

              {hasMultipleBranches ? (
                <label className={`block text-sm ${t.textSecondary}`}>
                  Physical Shop
                  <select
                    required
                    name="branchId"
                    value={branchId}
                    onChange={(e) => selectBranch(e.target.value)}
                    className={`${t.fieldLg} mt-2 ${t.selectOption}`}
                  >
                    <option value="">Choose a branch</option>
                    {accessibleBranches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : selectedBranch ? (
                <div className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${t.badgePill}`}>
                  <MapPin size={15} className="shrink-0" />
                  <span>
                    Booking at <strong>{selectedBranch.name}</strong>
                  </span>
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className={`text-sm ${t.textSecondary}`}>
                  Date
                  <input
                    required
                    type="date"
                    name="date"
                    min={new Date().toISOString().slice(0, 10)}
                    value={form.date}
                    onChange={change}
                    className={`${t.fieldLg} mt-2 ${colorSchemeClass}`}
                  />
                </label>
                <label className={`text-sm ${t.textSecondary}`}>
                  Time
                  <input
                    required
                    type="time"
                    name="time"
                    value={form.time}
                    onChange={change}
                    className={`${t.fieldLg} mt-2 ${colorSchemeClass}`}
                  />
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={`text-sm ${t.textSecondary}`}>
                  Guests
                  <select name="guests" value={form.guests} onChange={change} className={`${t.fieldLg} mt-2 ${t.selectOption}`}>
                    {Array.from({ length: 20 }, (_, i) => String(i + 1)).map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <label className={`text-sm ${t.textSecondary}`}>
                  Preferred Table (Optional)
                  <select name="tableId" value={form.tableId} onChange={change} className={`${t.fieldLg} mt-2 ${t.selectOption}`}>
                    <option value="">Any Available Table (Automatic)</option>
                    {tables.map((tbl) => {
                      const isConflict = Boolean(tbl.is_slot_reserved)
                      const isAvail = !isConflict
                      return (
                        <option key={tbl.id} value={tbl.id} disabled={!isAvail}>
                          {tbl.label} ({tbl.capacity} seats) ·{' '}
                          {isAvail ? 'Available' : `Booked (${timeOf(tbl.slot_starts_at)} · 45m slot buffer)`}
                        </option>
                      )
                    })}
                  </select>
                </label>
              </div>
              <label className={`block text-sm ${t.textSecondary}`}>
                Special requests
                <textarea name="notes" rows={3} maxLength={500} value={form.notes} onChange={change} className={`${t.fieldLg} mt-2`} />
              </label>
              <button disabled={busy || !branchId} className={`w-full rounded-xl px-5 py-4 font-bold transition disabled:opacity-50 ${t.buttonPrimary}`}>
                {busy ? 'Sending…' : 'Request reservation'}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  )
}

export default function Reservations() {
  return (
    <ProtectedRoute anyOf={['reservations.manage_own', 'reservations.create']}>
      <ReservationsContent />
    </ProtectedRoute>
  )
}
