import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ClipboardList,
  RefreshCw,
  ShoppingBag,
  ArrowLeft,
  Search,
  X,
  Plus,
  Filter,
  CheckCircle2,
} from 'lucide-react'
import ProtectedRoute from '../components/ProtectedRoute'
import Pagination from '../components/Pagination'
import CreateOrderModal from '../components/CreateOrderModal'
import BranchSelector from '../components/BranchSelector'
import BRAND from '../config/brand'
import { useAuth } from '../auth/AuthContext'
import { useBranchContext } from '../context/BranchContext'
import { api, ApiError } from '../api/client'
import { ordersApi } from '../api/staff'

const STATUS_STYLES_DARK = {
  PLACED: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  ACCEPTED: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
  PREPARING: 'border-purple-500/40 bg-purple-500/10 text-purple-300',
  READY: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  SERVED: 'border-green-500/40 bg-green-500/10 text-green-300',
  COMPLETED: 'border-neutral-500/40 bg-neutral-500/10 text-neutral-300',
  CANCELLED: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
}

const STATUS_STYLES_LIGHT = {
  PLACED: 'border-amber-500/40 bg-amber-500/10 text-amber-800',
  ACCEPTED: 'border-sky-500/40 bg-sky-500/10 text-sky-800',
  PREPARING: 'border-purple-500/40 bg-purple-500/10 text-purple-800',
  READY: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800',
  SERVED: 'border-green-500/40 bg-green-500/10 text-green-800',
  COMPLETED: 'border-neutral-500/40 bg-neutral-500/10 text-[#52665A]',
  CANCELLED: 'border-rose-500/40 bg-rose-500/10 text-rose-800',
}

const ALL_STATUSES = [
  'ALL',
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'READY',
  'SERVED',
  'COMPLETED',
  'CANCELLED',
]

function OrderHistoryContent() {
  const { isStaff, hasPermission } = useAuth()
  const {
    branches,
    branchId,
    selectedBranch,
    hasMultipleBranches,
    error: branchError,
    reportBranchDenied,
  } = useBranchContext()
  const t = BRAND.theme
  const statusStyles = t.isDark ? STATUS_STYLES_DARK : STATUS_STYLES_LIGHT

  const [orders, setOrders] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')

  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(8)
  const [showCreateModal, setShowCreateModal] = useState(false)

  const canCreateOrder = isStaff || hasPermission('orders.create')

  const branchNameById = useMemo(
    () => Object.fromEntries(branches.map((b) => [b.id, b.name])),
    [branches]
  )

  const loadOrders = useCallback(async () => {
    if (isStaff && !branchId) return
    setLoading(true)
    setError('')
    setOrders(null)
    try {
      let list = []
      if (isStaff && hasPermission('orders.read')) {
        list = await ordersApi.list(branchId)
      } else if (hasPermission('orders.read_own')) {
        const allMine = await api.get('/api/v1/orders')
        const raw = Array.isArray(allMine) ? allMine : []
        const restaurantBranchIds = new Set(branches.map((b) => b.id))
        const ownRestaurant = restaurantBranchIds.size > 0
          ? raw.filter((o) => restaurantBranchIds.has(o.branchId))
          : raw
        list = hasMultipleBranches && branchId
          ? ownRestaurant.filter((o) => o.branchId === branchId)
          : ownRestaurant
      } else {
        try {
          list = await ordersApi.list(branchId)
        } catch {
          list = await api.get('/api/v1/orders')
        }
      }
      setOrders(Array.isArray(list) ? list : [])
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 403) && isStaff) {
        reportBranchDenied(branchId)
      }
      if (err instanceof ApiError && err.status === 403) {
        setError('Your current role does not have permission to view these order records. Please consult an Administrator.')
      } else {
        setError(err instanceof ApiError ? err.message : 'Could not load orders. Please try again.')
      }
      setOrders([])
    } finally {
      setLoading(false)
    }
  }, [isStaff, hasPermission, branchId, branches, hasMultipleBranches, reportBranchDenied])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadOrders()
    })
    return () => {
      active = false
    }
  }, [loadOrders])

  const filteredOrders = useMemo(() => {
    if (!orders) return []

    return orders.filter((o) => {
      if (filterType === 'DINE_IN' && !o.tableId) return false
      if (filterType === 'ONLINE' && o.tableId) return false
      if (filterType === 'ACTIVE' && ['COMPLETED', 'CANCELLED'].includes(o.status)) return false
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false

      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase()
        const orderIdMatch = (o.id || '').toLowerCase().includes(query)
        const tableMatch = (o.tableId || '').toLowerCase().includes(query) || (o.tableLabel || '').toLowerCase().includes(query)
        const statusMatch = (o.status || '').toLowerCase().includes(query)
        const notesMatch = (o.notes || '').toLowerCase().includes(query)
        const customerMatch = (o.customerName || '').toLowerCase().includes(query)
        const itemMatch = (o.items || []).some((item) => (item.name || '').toLowerCase().includes(query))

        if (!orderIdMatch && !tableMatch && !statusMatch && !notesMatch && !customerMatch && !itemMatch) {
          return false
        }
      }

      return true
    })
  }, [orders, filterType, statusFilter, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pagedOrders = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return filteredOrders.slice(start, start + pageSize)
  }, [filteredOrders, safePage, pageSize])

  const handleOrderCreated = (createdOrder) => {
    setNotice(`Order #${String(createdOrder?.id || '').slice(0, 8).toUpperCase()} created successfully!`)
    loadOrders()
    setTimeout(() => setNotice(''), 5000)
  }

  return (
    <main className={`min-h-screen px-4 py-12 sm:px-6 ${t.pageBg}`}>
      <div className="mx-auto max-w-5xl space-y-6">
        <div className={`flex flex-wrap items-center justify-between gap-4 border-b pb-5 ${t.borderDivider}`}>
          <div>
            <div className="flex items-center gap-2">
              <p className={`text-xs font-bold uppercase tracking-[3px] ${t.accentText}`}>Activity & Records</p>
              {isStaff && (
                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${t.badgePill}`}>
                  Staff Register
                </span>
              )}
            </div>
            <h1 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">
              Order <span className={t.accentText}>History</span>
            </h1>
            <p className={`mt-1 text-xs ${t.textMuted}`}>
              {isStaff
                ? `Overview of dining table tickets, walk-ins, and online orders${selectedBranch ? ` for ${selectedBranch.name}` : ''}.`
                : `Orders placed by your account${selectedBranch && hasMultipleBranches ? ` at ${selectedBranch.name}` : ''}.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <BranchSelector showSingleBadge />

            {canCreateOrder && (
              <button
                onClick={() => setShowCreateModal(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold shadow-md transition hover:brightness-110 active:scale-95 ${t.ctaGradient}`}
              >
                <Plus size={15} />
                <span>Create Order</span>
              </button>
            )}

            {isStaff && (
              <Link
                to="/dashboard"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${t.chipIdle}`}
              >
                <ArrowLeft size={14} />
                <span>Dashboard</span>
              </Link>
            )}

            <button
              onClick={loadOrders}
              disabled={loading}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50 ${t.borderAccent} ${t.surfaceAltBg} ${t.accentText}`}
              title="Refresh order register"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {notice && (
          <div className={`rounded-2xl border p-3.5 text-xs flex items-center justify-between gap-2 ${t.noticeOk}`}>
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} />
              <span className="font-semibold">{notice}</span>
            </div>
            <button onClick={() => setNotice('')} className="hover:opacity-75">
              <X size={14} />
            </button>
          </div>
        )}

        {(branchError || error) && (
          <div role="alert" className={`rounded-2xl border p-4 text-xs space-y-2 ${t.noticeError}`}>
            <p className="font-semibold">{branchError || error}</p>
            {isStaff && (
              <Link to="/dashboard" className={`inline-flex items-center gap-1 font-bold hover:underline ${t.accentText}`}>
                Return to your staff operations dashboard →
              </Link>
            )}
          </div>
        )}

        {orders && orders.length > 0 && (
          <div className={`space-y-3 rounded-2xl border p-4 ${t.cardStrong}`}>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[240px]">
                <Search size={15} className={`absolute left-3.5 top-3 ${t.textMuted}`} />
                <input
                  type="text"
                  placeholder="Search by Order ID, Dish name, Table #, Customer or Status..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value)
                    setPage(1)
                  }}
                  className={`${t.field} pl-10 pr-9 py-2.5 text-xs`}
                />
                {searchQuery && (
                  <button
                    onClick={() => {
                      setSearchQuery('')
                      setPage(1)
                    }}
                    className={`absolute right-3 top-2.5 ${t.textMuted}`}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Filter size={14} className={t.textMuted} />
                <span className={`text-xs ${t.textMuted}`}>Status:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value)
                    setPage(1)
                  }}
                  className={`rounded-xl border px-3 py-2 text-xs outline-none ${t.field} ${t.selectOption} w-auto`}
                >
                  {ALL_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st === 'ALL' ? 'All Statuses' : st}
                    </option>
                  ))}
                </select>
              </div>

              <div className={`flex items-center gap-1.5 shrink-0 text-xs ${t.textMuted}`}>
                <span>Per page:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value))
                    setPage(1)
                  }}
                  className={`rounded-xl border px-2.5 py-2 text-xs outline-none ${t.field} ${t.selectOption} w-auto`}
                >
                  <option value={8}>8</option>
                  <option value={15}>15</option>
                  <option value={25}>25</option>
                </select>
              </div>
            </div>

            <div className={`flex flex-wrap items-center gap-2 pt-1 border-t ${t.borderDivider}`}>
              {[
                ['ALL', `All Orders (${orders.length})`],
                ['DINE_IN', `Dine-in Tables (${orders.filter((o) => o.tableId).length})`],
                ['ONLINE', `Counter & Takeaway (${orders.filter((o) => !o.tableId).length})`],
                ['ACTIVE', `Active Tickets (${orders.filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.status)).length})`],
              ].map(([val, label]) => (
                <button
                  key={val}
                  onClick={() => {
                    setFilterType(val)
                    setPage(1)
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                    filterType === val ? t.chipActive : `border ${t.chipIdle}`
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {orders === null && !error && (
          <div className={`py-16 text-center text-sm space-y-2 ${t.textMuted}`}>
            <RefreshCw size={24} className={`mx-auto animate-spin ${t.accentText}`} />
            <p>Loading order history records…</p>
          </div>
        )}

        {orders?.length === 0 && (
          <div className={`rounded-2xl border p-10 text-center space-y-3 ${t.cardStrong}`}>
            <ClipboardList size={42} className={`mx-auto ${t.accentText}`} />
            <h2 className="text-xl font-bold">No orders found</h2>
            <p className={`mx-auto max-w-md text-xs ${t.textMuted}`}>
              {isStaff
                ? 'No tickets are logged in this shop register yet. New table tickets and walk-ins will appear here.'
                : 'You have not placed any orders yet for this shop. Explore our menu to get started!'}
            </p>
            {canCreateOrder ? (
              <button
                onClick={() => setShowCreateModal(true)}
                className={`mt-3 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold shadow-lg transition hover:brightness-110 ${t.ctaGradient}`}
              >
                <Plus size={15} />
                <span>Create New Order</span>
              </button>
            ) : (
              <Link
                to="/menu"
                className={`mt-3 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold shadow-lg transition hover:brightness-110 ${t.ctaGradient}`}
              >
                <ShoppingBag size={14} />
                <span>Explore Menu</span>
              </Link>
            )}
          </div>
        )}

        {orders?.length > 0 && filteredOrders.length === 0 && (
          <div className={`rounded-2xl border p-8 text-center text-xs space-y-2 ${t.cardStrong} ${t.textMuted}`}>
            <p>No orders match your search and filter criteria.</p>
            <button
              onClick={() => {
                setSearchQuery('')
                setFilterType('ALL')
                setStatusFilter('ALL')
                setPage(1)
              }}
              className={`hover:underline font-semibold ${t.accentText}`}
            >
              Clear filters and show all orders
            </button>
          </div>
        )}

        {pagedOrders.length > 0 && (
          <div className="space-y-4">
            {pagedOrders.map((order) => {
              const statusClass = statusStyles[order.status] || `border ${t.badgeMuted}`
              const isTableOrder = Boolean(order.tableId)
              const orderRef = (order.id || '').slice(0, 8).toUpperCase()

              return (
                <article
                  key={order.id}
                  className={`rounded-2xl border p-5 transition sm:p-6 space-y-4 ${t.cardStrong}`}
                >
                  <div className={`flex flex-wrap items-start justify-between gap-3 border-b pb-4 ${t.borderDivider}`}>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className={`font-mono text-sm font-bold ${t.textPrimary}`}>Order #{orderRef}</p>
                        {isTableOrder ? (
                          <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${t.badgePill}`}>
                            Table #{order.tableLabel || order.tableId.slice(0, 8).toUpperCase()}
                          </span>
                        ) : (
                          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-500">
                            Counter / Takeaway
                          </span>
                        )}
                        {order.channel && (
                          <span className={`rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${t.badgeMuted}`}>
                            {order.channel}
                          </span>
                        )}
                        {branchNameById[order.branchId] && (
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${t.badgeMuted}`}>
                            {branchNameById[order.branchId]}
                          </span>
                        )}
                      </div>
                      <p className={`mt-1 text-xs ${t.textMuted}`}>
                        {order.createdAt ? new Date(order.createdAt).toLocaleString() : 'Recent'}
                        {order.notes && <span className={`ml-2 italic ${t.textSecondary}`}>· {order.notes}</span>}
                      </p>
                    </div>

                    <span className={`rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider ${statusClass}`}>
                      {order.status}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {(order.items || []).map((item, idx) => (
                      <div key={(item.menuItemId || item.name) + idx} className={`flex justify-between gap-3 text-xs ${t.textSecondary}`}>
                        <div>
                          <span className={`font-semibold ${t.textPrimary}`}>{item.quantity}×</span> {item.name}
                          {item.notes && <span className="text-[11px] opacity-75 italic ml-2">({item.notes})</span>}
                        </div>
                        <span className="font-mono font-medium">
                          ₹{Number(item.lineSubtotal || item.unitPrice * item.quantity || 0).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className={`flex items-center justify-between border-t pt-3 text-sm ${t.borderDivider}`}>
                    <span className={`text-xs ${t.textMuted}`}>Total (incl. tax)</span>
                    <span className={`font-mono text-base font-bold ${t.accentTextBright}`}>
                      ₹{Number(order.total || 0).toFixed(2)}
                    </span>
                  </div>
                </article>
              )
            })}

            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={filteredOrders.length}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>

      <CreateOrderModal
        key={branchId || 'none'}
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        branchId={branchId}
        onSuccess={handleOrderCreated}
      />
    </main>
  )
}

export default function OrderHistory() {
  return (
    <ProtectedRoute anyOf={['orders.read_own', 'orders.read']}>
      <OrderHistoryContent />
    </ProtectedRoute>
  )
}
