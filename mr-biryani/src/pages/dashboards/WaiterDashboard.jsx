import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Search, X, Utensils, RefreshCw, CheckCircle2 } from 'lucide-react'
import { ApiError } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { floorApi, ordersApi } from '../../api/staff'
import {
  useBranch,
  card,
  button,
  ghost,
  ORDER_NEXT,
  errorText,
  shortId,
} from './shared'
import { Message, Shell, Kpis, Section, Empty, Pagination, CreateOrderModal } from './ui'

export default function WaiterDashboard() {
  const { user, hasPermission } = useAuth()
  const { branchId, error: branchError, reportBranchDenied } = useBranch()

  const [tables, setTables] = useState([])
  const [orders, setOrders] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // Orders Search & Filter & Pagination state
  const [orderSearch, setOrderSearch] = useState('')
  const [orderFilter, setOrderFilter] = useState('ALL') // ALL | READY | KITCHEN | SERVED
  const [orderPage, setOrderPage] = useState(1)
  const pageSize = 6

  // Create Order Modal
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [activeTableId, setActiveTableId] = useState('')

  const load = useCallback(async () => {
    if (!branchId) return
    setError('')
    try {
      const [t, o] = await Promise.all([floorApi.tables(branchId), ordersApi.list(branchId)])
      setTables(Array.isArray(t) ? t : [])
      setOrders(Array.isArray(o) ? o : [])
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 403)) {
        reportBranchDenied?.(branchId)
      }
      setError(errorText(err, 'Could not load your dashboard.'))
    }
  }, [branchId, reportBranchDenied])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
    const id = setInterval(load, 15000)
    return () => clearInterval(id)
  }, [load])

  const mine = tables.filter((t) => t.waiter_user_id && t.waiter_user_id === user?.id)
  const readyCount = orders.filter((o) => o.status === 'READY').length
  const kitchenCount = orders.filter((o) => ['PLACED', 'ACCEPTED', 'PREPARING'].includes(o.status)).length
  const servedCount = orders.filter((o) => o.status === 'SERVED').length

  const advance = async (order) => {
    setError('')
    try {
      await ordersApi.setStatus(order.id, ORDER_NEXT[order.status].to)
      await load()
    } catch (err) {
      setError(errorText(err, 'Could not update the order.'))
    }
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
        const tableMatch = (o.tableId || '').toLowerCase().includes(query) || (o.tableLabel || '').toLowerCase().includes(query)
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
    setActiveTableId(tId)
    setShowCreateModal(true)
  }

  return (
    <Shell
      eyebrow="Waiter Terminal"
      title={`Hello, ${user?.fullName ?? 'there'}`}
      links={[
        ['All Orders', '/orders'],
        ['Menu', '/menu'],
      ]}
    >
      <Message text={branchError || error} />
      {notice && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-400" />
            <span>{notice}</span>
          </div>
          <button onClick={() => setNotice('')} className="text-emerald-400 hover:text-white">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Action Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#141210] p-4">
        <div>
          <p className="text-sm font-bold text-white">Floor & Dining Operations</p>
          <p className="text-xs text-neutral-400">
            Create table tickets, take orders, and advance prepared dishes to guests.
          </p>
        </div>
        {hasPermission('orders.create') && (
          <button
            onClick={() => openCreateForTable('')}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#E0B246] to-[#C39327] px-4 py-2.5 text-xs font-bold text-black shadow-lg shadow-[#D4A63A]/20 transition hover:brightness-110 active:scale-95"
          >
            <Plus size={16} />
            <span>Take New Order</span>
          </button>
        )}
      </div>

      <Kpis
        items={[
          ['My tables', mine.length],
          ['Open orders', orders.length],
          ['Ready to serve', readyCount],
          ['Occupied tables', tables.filter((t) => t.status === 'OCCUPIED').length],
        ]}
      />

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Left Column: My Assigned Tables */}
        <Section title="My tables">
          <div className="space-y-3">
            {mine.map((t) => (
              <div key={t.id} className={card}>
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-bold text-white">
                      {t.label}{' '}
                      <span className="text-sm font-normal text-neutral-400">
                        · {t.capacity} seats
                      </span>
                    </p>
                    <p className="text-sm text-[#D4A63A] font-semibold mt-0.5">{t.status}</p>
                  </div>

                  {hasPermission('orders.create') && (
                    <button
                      className={`${button} text-xs py-1.5 px-3 flex items-center gap-1.5`}
                      onClick={() => openCreateForTable(t.id)}
                    >
                      <Plus size={13} />
                      <span>Take Order</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
            {mine.length === 0 ? (
              <Empty>No tables are assigned to you yet. Ask the captain to assign one.</Empty>
            ) : null}
          </div>
        </Section>

        {/* Right Column: Orders with Search, Filter & Pagination */}
        <Section title="Orders to move along">
          <div className="space-y-3">
            {/* Search and Filters Bar */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#141210] p-3">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-2.5 text-neutral-400" />
                <input
                  type="text"
                  placeholder="Search by order #, table, dish..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#0A0A0A] pl-8 pr-7 py-1.5 text-xs text-white placeholder-neutral-500 outline-none focus:border-[#D4A63A]"
                />
                {orderSearch && (
                  <button
                    onClick={() => setOrderSearch('')}
                    className="absolute right-2.5 top-2 text-neutral-400 hover:text-white"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              {/* Filter Chips */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {[
                  ['ALL', `All (${orders.length})`],
                  ['READY', `⚡ Ready (${readyCount})`],
                  ['KITCHEN', `🍳 Kitchen (${kitchenCount})`],
                  ['SERVED', `🍽️ Served (${servedCount})`],
                ].map(([f, label]) => (
                  <button
                    key={f}
                    onClick={() => setOrderFilter(f)}
                    className={`px-2.5 py-1 rounded-lg font-medium transition ${
                      orderFilter === f
                        ? 'bg-[#D4A63A] text-black font-bold'
                        : 'border border-white/10 bg-white/5 text-neutral-300 hover:text-white'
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
                      <p className="font-bold text-white">{shortId(o.id)}</p>
                      {o.tableLabel || o.tableId ? (
                        <span className="text-xs text-[#E0B246] font-medium">
                          Table: {o.tableLabel || String(o.tableId).slice(0, 8).toUpperCase()}
                        </span>
                      ) : (
                        <span className="text-xs text-emerald-400 font-medium">
                          Counter / Takeaway
                        </span>
                      )}
                    </div>
                    <span className="rounded-full border border-[#D4A63A]/40 bg-[#D4A63A]/10 px-2.5 py-0.5 text-xs font-bold text-[#D4A63A]">
                      {o.status}
                    </span>
                  </div>

                  <ul className="mt-2 text-xs text-neutral-200 space-y-0.5 border-t border-white/5 pt-2">
                    {(o.items || []).map((i, idx) => (
                      <li key={i.name + idx} className="flex justify-between">
                        <span>
                          {i.quantity} × {i.name}
                        </span>
                        {i.notes && (
                          <span className="text-amber-300/80 italic text-[11px]">
                            ({i.notes})
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>

                  {step && hasPermission('orders.update') ? (
                    <button
                      className={`${button} mt-3 w-full py-1.5 text-xs flex items-center justify-center gap-1.5`}
                      onClick={() => advance(o)}
                    >
                      <CheckCircle2 size={13} />
                      <span>{step.label}</span>
                    </button>
                  ) : null}

                  {isServed && (
                    <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300">
                      <span>🍽️ Food Served</span>
                      <span className="text-neutral-400">· Awaiting Bill (Cashier)</span>
                    </div>
                  )}
                </div>
              )
            })}

            {orders.length > 0 && filteredOrders.length === 0 && (
              <p className="text-xs text-neutral-400 text-center py-6">
                No orders match your filter/search criteria.
              </p>
            )}

            {orders.length === 0 ? <Empty>No open orders right now.</Empty> : null}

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
      </div>

      {/* Create Order Modal */}
      <CreateOrderModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        branchId={branchId}
        initialTableId={activeTableId}
        onSuccess={handleOrderCreated}
      />
    </Shell>
  )
}
