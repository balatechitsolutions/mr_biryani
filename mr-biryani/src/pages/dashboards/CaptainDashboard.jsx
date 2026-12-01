import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Search, X, Utensils, CheckCircle2 } from 'lucide-react'
import { ApiError } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { floorApi, ordersApi, receptionApi } from '../../api/staff'
import {
  useBranch,
  card,
  button,
  ghost,
  ORDER_NEXT,
  TABLE_STATUSES,
  today,
  errorText,
  shortId,
  timeOf,
} from './shared'
import { Message, Shell, Kpis, Section, Empty, Pagination, CreateOrderModal } from './ui'

// Captain: watches the floor, keeps orders moving to the kitchen and serving, and seats today's guests.
export default function CaptainDashboard() {
  const { hasPermission } = useAuth()
  const { branchId, error: branchError, reportBranchDenied } = useBranch()
  const [tables, setTables] = useState([])
  const [orders, setOrders] = useState([])
  const [reservations, setReservations] = useState([])
  const [waiters, setWaiters] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // Orders Search & Filter & Pagination state
  const [orderSearch, setOrderSearch] = useState('')
  const [orderFilter, setOrderFilter] = useState('ALL') // ALL | KITCHEN | READY | SERVED
  const [orderPage, setOrderPage] = useState(1)
  const pageSize = 6

  // Create Order Modal state
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [selectedTableId, setSelectedTableId] = useState('')

  const canAssign = hasPermission('tables.assign') || hasPermission('floor.assign_waiter')

  const load = useCallback(async () => {
    if (!branchId) return
    try {
      const [t, o, r, w] = await Promise.all([
        floorApi.tables(branchId),
        ordersApi.list(branchId),
        receptionApi.day(branchId, today()),
        canAssign ? floorApi.waiters(branchId) : Promise.resolve([]),
      ])
      setTables(Array.isArray(t) ? t : [])
      setOrders(Array.isArray(o) ? o : [])
      setReservations(Array.isArray(r) ? r : [])
      setWaiters(Array.isArray(w) ? w : [])
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 403)) {
        reportBranchDenied?.(branchId)
      }
      setError(errorText(err, 'Could not load the floor.'))
    }
  }, [branchId, canAssign, reportBranchDenied])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
    const id = setInterval(load, 15000)
    return () => clearInterval(id)
  }, [load])

  const act = async (fn) => {
    setError('')
    try {
      await fn()
      await load()
    } catch (err) {
      setError(errorText(err, 'That change could not be saved.'))
    }
  }

  const occupied = tables.filter((t) => t.status === 'OCCUPIED').length
  const cleaning = tables.filter((t) => t.status === 'CLEANING').length
  const available = tables.filter((t) => t.status === 'AVAILABLE').length
  const waitingKitchen = orders.filter((o) => ['PLACED', 'ACCEPTED', 'PREPARING'].includes(o.status)).length
  const readyToServe = orders.filter((o) => o.status === 'READY').length
  const servedCount = orders.filter((o) => o.status === 'SERVED').length

  const kpis = [
    ['Occupied Tables', `${occupied} / ${tables.length}`],
    ['Cleaning / Turnover', cleaning],
    ['Available for Seating', available],
    ['Orders in kitchen', waitingKitchen],
    ['Ready to serve', readyToServe],
  ]
  if (hasPermission('reservations.read')) {
    kpis.push(['Guests expected today', reservations.filter((r) => r.status !== 'CANCELLED').length])
  }

  // Filter orders
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderFilter === 'READY' && o.status !== 'READY') return false
      if (orderFilter === 'KITCHEN' && !['PLACED', 'ACCEPTED', 'PREPARING'].includes(o.status)) return false
      if (orderFilter === 'SERVED' && o.status !== 'SERVED') return false

      if (orderSearch.trim()) {
        const query = orderSearch.trim().toLowerCase()
        const idMatch = (o.id || '').toLowerCase().includes(query)
        const tableMatch =
          (o.tableId || '').toLowerCase().includes(query) || (o.tableLabel || '').toLowerCase().includes(query)
        const statusMatch = (o.status || '').toLowerCase().includes(query)
        const itemMatch = (o.items || []).some((i) => (i.name || '').toLowerCase().includes(query))
        if (!idMatch && !tableMatch && !statusMatch && !itemMatch) return false
      }
      return true
    })
  }, [orders, orderFilter, orderSearch])

  useEffect(() => {
    setOrderPage(1)
  }, [orderFilter, orderSearch])

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize))
  const pagedOrders = useMemo(() => {
    const start = (orderPage - 1) * pageSize
    return filteredOrders.slice(start, start + pageSize)
  }, [filteredOrders, orderPage, pageSize])

  const handleOrderCreated = (created) => {
    setNotice(`Order #${shortId(created?.id || '')} placed successfully!`)
    load()
    setTimeout(() => setNotice(''), 5000)
  }

  const openCreateForTable = (tId) => {
    setSelectedTableId(tId)
    setShowCreateModal(true)
  }

  return (
    <Shell
      eyebrow="Captain"
      title="Floor & Operations Dashboard"
      links={[
        ['All Orders', '/orders'],
        ['Menu', '/menu'],
      ]}
    >
      <Message text={branchError || error} />
      {notice && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-100 p-3 text-xs text-emerald-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-800" />
            <span>{notice}</span>
          </div>
          <button onClick={() => setNotice('')} className="text-emerald-800 hover:text-[#24352A]">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Action Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D7E2D9] bg-[#F3F7F3] p-4">
        <div>
          <p className="text-sm font-bold text-[#24352A]">Captain Floor Supervision</p>
          <p className="text-xs text-[#52665A]">
            Monitor table turnaround, waiter assignments, expedite kitchen tickets, or log new walk-in orders.
          </p>
        </div>
        {hasPermission('orders.create') && (
          <button
            onClick={() => openCreateForTable('')}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#166534] to-[#166534] px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-[#166534]/20 transition hover:brightness-110 active:scale-95"
          >
            <Plus size={16} />
            <span>Create New Order</span>
          </button>
        )}
      </div>

      <Kpis items={kpis} />

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Left Column: Floor Tables */}
        <Section title="Floor Tables & Turnaround Supervision">
          <div className="grid gap-3 sm:grid-cols-2">
            {tables.map((t) => {
              const isCleaning = t.status === 'CLEANING'
              const isOccupied = t.status === 'OCCUPIED'
              const isAvailable = t.status === 'AVAILABLE'
              return (
                <div key={t.id} className={card}>
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-bold text-[#24352A]">
                        {t.label}{' '}
                        <span className="text-sm font-normal text-[#52665A]">
                          · {t.capacity} seats
                        </span>
                      </p>
                      <p
                        className={`text-xs font-semibold mt-0.5 ${
                          isAvailable
                            ? 'text-emerald-800'
                            : isCleaning
                            ? 'text-rose-800'
                            : isOccupied
                            ? 'text-[#166534]'
                            : 'text-purple-800'
                        }`}
                      >
                        {isCleaning ? '🧹 Being Cleaned' : t.status}
                      </p>
                    </div>

                    {hasPermission('orders.create') && (
                      <button
                        onClick={() => openCreateForTable(t.id)}
                        className="p-1.5 rounded-lg border border-[#D7E2D9] text-[#52665A] hover:text-[#24352A] hover:border-[#166534]"
                        title={`Take order for table ${t.label}`}
                      >
                        <Plus size={13} />
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#52665A]">
                    {t.waiter ? `Waiter: ${t.waiter}` : 'No waiter assigned'}
                  </p>

                  {/* Upcoming Particular Time Reservation info */}
                  {t.reservation_time && (
                    <div className="mt-2 rounded-lg border border-[#166534]/30 bg-[#DCFCE7]/10 px-2.5 py-1 text-[11px] text-[#166534] font-medium">
                      🕒 Booking at {timeOf(t.reservation_time)} ({t.reservation_guest || 'Guest'}) · Free for remaining time
                    </div>
                  )}

                  {/* Captain Table Status Controls: Available, Occupied, Cleaning */}
                  <div className="mt-3 border-t border-[#D7E2D9] pt-2">
                    <span className="text-[10px] text-[#52665A] uppercase font-semibold block mb-1.5">
                      Change Table Status:
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        className={`rounded-lg py-1.5 text-xs font-semibold transition active:scale-95 ${
                          isAvailable
                            ? 'bg-emerald-500/20 text-emerald-800 border border-emerald-500/40'
                            : 'border border-[#D7E2D9] bg-[#E8F0E9] text-[#52665A] hover:bg-[#E8F0E9]'
                        }`}
                        disabled={isAvailable}
                        onClick={() => act(() => floorApi.setTableStatus(branchId, t.id, 'AVAILABLE'))}
                        title="Mark table clean and ready for guests"
                      >
                        ✓ Ready
                      </button>

                      <button
                        className={`rounded-lg py-1.5 text-xs font-semibold transition active:scale-95 ${
                          isOccupied
                            ? 'bg-amber-500/20 text-[#166534] border border-[#166534]/40'
                            : 'border border-[#D7E2D9] bg-[#E8F0E9] text-[#52665A] hover:bg-[#E8F0E9]'
                        }`}
                        disabled={isOccupied}
                        onClick={() => act(() => floorApi.setTableStatus(branchId, t.id, 'OCCUPIED'))}
                        title="Mark table as occupied"
                      >
                        🍽️ Seated
                      </button>

                      <button
                        className={`rounded-lg py-1.5 text-xs font-semibold transition active:scale-95 ${
                          isCleaning
                            ? 'bg-rose-500/20 text-rose-800 border border-rose-500/40'
                            : 'border border-[#D7E2D9] bg-[#E8F0E9] text-[#52665A] hover:bg-[#E8F0E9]'
                        }`}
                        disabled={isCleaning}
                        onClick={() => act(() => floorApi.setTableStatus(branchId, t.id, 'CLEANING'))}
                        title="Send busboy to clean and reset table"
                      >
                        🧹 Cleaning
                      </button>
                    </div>
                  </div>

                  {canAssign && waiters.length > 0 ? (
                    <div className="mt-2 border-t border-[#D7E2D9] pt-2 flex flex-wrap gap-1">
                      <span className="text-[10px] text-[#52665A] uppercase font-semibold w-full">
                        Assign Waiter:
                      </span>
                      {waiters.map((w) => (
                        <button
                          key={w.user_id}
                          className={`rounded px-2 py-0.5 text-[11px] font-medium transition ${
                            t.waiter_user_id === w.user_id
                              ? 'bg-[#166534] text-white font-bold'
                              : 'border border-[#D7E2D9] bg-[#E8F0E9] text-[#52665A] hover:border-[#166534]/40 hover:text-[#24352A]'
                          }`}
                          onClick={() => act(() => floorApi.assignWaiter(branchId, t.id, w.user_id))}
                        >
                          {w.full_name}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
          {tables.length === 0 ? <Empty>No tables set up yet.</Empty> : null}
        </Section>

        {/* Right Column: Orders to Supervise with Search, Filter & Pagination */}
        <Section title="Orders to supervise">
          <div className="space-y-3">
            {/* Search and Filters Bar */}
            <div className="space-y-2 rounded-xl border border-[#D7E2D9] bg-[#F3F7F3] p-3">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-2.5 text-[#52665A]" />
                <input
                  type="text"
                  placeholder="Search order #, table, dish..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="w-full rounded-lg border border-[#D7E2D9] bg-[#F3F7F3] pl-8 pr-7 py-1.5 text-xs text-[#24352A] placeholder-neutral-500 outline-none focus:border-[#166534]"
                />
                {orderSearch && (
                  <button
                    onClick={() => setOrderSearch('')}
                    className="absolute right-2.5 top-2 text-[#52665A] hover:text-[#24352A]"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              {/* Filter Chips */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {[
                  ['ALL', `All (${orders.length})`],
                  ['KITCHEN', `🍳 Kitchen (${waitingKitchen})`],
                  ['READY', `âš¡ Ready (${readyToServe})`],
                  ['SERVED', `🍽️ Served (${servedCount})`],
                ].map(([f, label]) => (
                  <button
                    key={f}
                    onClick={() => setOrderFilter(f)}
                    className={`px-2.5 py-1 rounded-lg font-medium transition ${
                      orderFilter === f
                        ? 'bg-[#166534] text-white font-bold'
                        : 'border border-[#D7E2D9] bg-[#E8F0E9] text-[#52665A] hover:text-[#24352A]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Orders Cards */}
            {pagedOrders.map((o) => {
              const step = ORDER_NEXT[o.status]
              const isServed = o.status === 'SERVED'
              return (
                <div key={o.id} className={card}>
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-bold text-[#24352A]">{shortId(o.id)}</p>
                      {o.tableLabel || o.tableId ? (
                        <span className="text-xs text-[#166534] font-medium">
                          Table: {o.tableLabel || String(o.tableId).slice(0, 8).toUpperCase()}
                        </span>
                      ) : (
                        <span className="text-xs text-emerald-800 font-medium">
                          Counter / Takeaway
                        </span>
                      )}
                    </div>
                    <span className="rounded-full border border-[#166534]/40 bg-[#DCFCE7]/10 px-2.5 py-0.5 text-xs font-bold text-[#166534]">
                      {o.status}
                    </span>
                  </div>

                  <ul className="mt-2 text-xs text-[#52665A] space-y-0.5 border-t border-[#D7E2D9] pt-2">
                    {(o.items || []).map((i, idx) => (
                      <li key={i.name + idx} className="flex justify-between">
                        <span>
                          {i.quantity} × {i.name}
                        </span>
                        {i.notes && (
                          <span className="text-amber-800/80 italic text-[11px]">
                            ({i.notes})
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>

                  {step && hasPermission('orders.update') ? (
                    <button
                      className={`${button} mt-3 w-full py-1.5 text-xs`}
                      onClick={() => act(() => ordersApi.setStatus(o.id, step.to))}
                    >
                      {step.label}
                    </button>
                  ) : null}

                  {isServed && (
                    <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-800">
                      <span>🍽️ Food Served</span>
                      <span className="text-[#52665A]">· Awaiting Bill (Cashier)</span>
                    </div>
                  )}
                </div>
              )
            })}

            {orders.length > 0 && filteredOrders.length === 0 && (
              <p className="text-xs text-[#52665A] text-center py-6">
                No orders match your filter/search criteria.
              </p>
            )}

            {orders.length === 0 ? <Empty>No open orders.</Empty> : null}

            {/* Pagination Controls */}
            <Pagination
              currentPage={orderPage}
              totalPages={totalPages}
              totalItems={filteredOrders.length}
              pageSize={pageSize}
              onPageChange={setOrderPage}
            />
          </div>
        </Section>

        {hasPermission('reservations.read') && (
          <Section title="Today's reservations (Read Only)" className="lg:col-span-2">
            {reservations.map((r) => (
              <div key={r.id} className={`${card} flex flex-wrap items-center justify-between gap-3`}>
                <div>
                  <p className="font-semibold text-[#24352A]">
                    {timeOf(r.startsAt)} · {r.partySize} guests · {r.guestName ?? 'Guest'}
                  </p>
                  {r.tableLabel ? (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-[#166534]/40 bg-[#DCFCE7]/10 px-2 py-0.5 text-xs font-semibold text-[#166534]">
                      🍽️ Table: {r.tableLabel}
                    </span>
                  ) : (
                    <span className="mt-1 inline-flex items-center text-xs text-[#52665A]">
                      Table: Unassigned / Front Desk
                    </span>
                  )}
                </div>
                <span className="rounded-full border border-[#D7E2D9] bg-[#E8F0E9] px-3 py-1 text-xs font-bold text-[#166534]">
                  {r.status}
                </span>
              </div>
            ))}
            {reservations.length === 0 ? <Empty>No reservations scheduled for today.</Empty> : null}
          </Section>
        )}
      </div>

      {/* Create Order Modal */}
      <CreateOrderModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        branchId={branchId}
        initialTableId={selectedTableId}
        onSuccess={handleOrderCreated}
      />
    </Shell>
  )
}
