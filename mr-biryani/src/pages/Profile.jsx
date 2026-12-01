import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { 
  UserRound, 
  ClipboardList, 
  CalendarDays, 
  LogOut, 
  ShoppingBag, 
  Clock, 
  Phone, 
  Mail, 
  ShieldCheck, 
  UtensilsCrossed, 
  CheckCircle2, 
  XCircle, 
  Sparkles, 
  RefreshCw,
  ChevronRight,
  AlertCircle
} from 'lucide-react'
import ProtectedRoute from '../components/ProtectedRoute'
import { useAuth } from '../auth/AuthContext'
import { useBranchContext } from '../context/BranchContext'
import { api, ApiError } from '../api/client'
import { addToCart } from '../utils/cart'

const STATUS_COLORS = {
  PLACED: 'border-amber-500/40 bg-amber-500/10 text-amber-800',
  ACCEPTED: 'border-blue-500/40 bg-blue-500/10 text-blue-800',
  PREPARING: 'border-purple-500/40 bg-purple-500/10 text-purple-800',
  READY: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800',
  SERVED: 'border-green-500/40 bg-green-500/10 text-green-800',
  COMPLETED: 'border-neutral-500/40 bg-neutral-500/10 text-[#52665A]',
  CANCELLED: 'border-red-500/40 bg-red-500/10 text-red-800',
  REQUESTED: 'border-amber-500/40 bg-amber-500/10 text-amber-800',
  CONFIRMED: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800',
  CHECKED_IN: 'border-blue-500/40 bg-blue-500/10 text-blue-800',
}

function ProfileContent() {
  const { user, roles, isStaff, logout, hasPermission } = useAuth()
  const { branches, branchId, hasMultipleBranches } = useBranchContext()
  const navigate = useNavigate()

  const canReserve = hasPermission('reservations.manage_own') || hasPermission('reservations.create')
  const canViewOrders = hasPermission('orders.read_own') || hasPermission('orders.read')
  const canOrder = hasPermission('orders.create_own') || hasPermission('orders.create')

  const [activeTab, setActiveTab] = useState('overview')
  const [orders, setOrders] = useState([])
  const [reservations, setReservations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')
  const [cancellingId, setCancellingId] = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const calls = []
      if (canViewOrders) calls.push(api.get('/api/v1/orders').catch(() => []))
      else calls.push(Promise.resolve([]))

      if (canReserve) calls.push(api.get('/api/v1/reservations/mine').catch(() => []))
      else calls.push(Promise.resolve([]))

      const [orderList, resList] = await Promise.all(calls)
      const restaurantBranchIds = new Set(branches.map((b) => b.id))
      const rawOrders = Array.isArray(orderList) ? orderList : []
      const rawRes = Array.isArray(resList) ? resList : []
      const ownOrders = restaurantBranchIds.size > 0
        ? rawOrders.filter((o) => restaurantBranchIds.has(o.branchId))
        : rawOrders
      const ownRes = restaurantBranchIds.size > 0
        ? rawRes.filter((r) => restaurantBranchIds.has(r.branchId))
        : rawRes
      setOrders(hasMultipleBranches && branchId ? ownOrders.filter((o) => o.branchId === branchId) : ownOrders)
      setReservations(hasMultipleBranches && branchId ? ownRes.filter((r) => r.branchId === branchId) : ownRes)
    } catch {
      setError('Could not load some account data. Pull to refresh.')
    } finally {
      setLoading(false)
    }
  }, [canViewOrders, canReserve, branches, branchId, hasMultipleBranches])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData()
  }, [loadData])

  // Order stats
  const totalSpent = useMemo(
    () => orders.reduce((sum, o) => sum + Number(o.total || 0), 0),
    [orders]
  )

  const activeOrders = useMemo(
    () => orders.filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.status)),
    [orders]
  )

  const activeReservations = useMemo(
    () => reservations.filter((r) => !['CANCELLED', 'CHECKED_IN'].includes(r.status)),
    [reservations]
  )

  const handleCancelReservation = async (id) => {
    if (!window.confirm('Are you sure you want to cancel this reservation?')) return
    setCancellingId(id)
    setError('')
    setActionSuccess('')
    try {
      await api.post(`/api/v1/reservations/${id}/cancel`)
      setActionSuccess('Reservation cancelled successfully.')
      await loadData()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not cancel reservation.')
    } finally {
      setCancellingId(null)
    }
  }

  const handleReorder = (order) => {
    if (!order.items?.length) return
    const targetBranch = order.branchId || branchId
    order.items.forEach((item) => {
      addToCart({
        id: item.menuItemId,
        name: item.name,
        price: Number(item.lineSubtotal) / Number(item.quantity),
      }, targetBranch)
    })
    navigate(targetBranch ? `/order?branchId=${targetBranch}` : '/order')
  }

  const userInitial = (user?.fullName || 'U').charAt(0).toUpperCase()
  const roleDisplay = roles.includes('CUSTOMER')
    ? 'Customer'
    : roles.map((r) => r.charAt(0) + r.slice(1).toLowerCase()).join(', ')

  const profileTabs = useMemo(() => {
    const list = [['overview', 'Overview & Highlights', UserRound]]
    if (canViewOrders) {
      list.push(['orders', `Order History (${orders.length})`, ClipboardList])
    }
    if (canReserve) {
      list.push(['reservations', `Table Bookings (${reservations.length})`, CalendarDays])
    }
    list.push(['actions', 'Account & Quick Actions', Sparkles])
    return list
  }, [canViewOrders, canReserve, orders.length, reservations.length])

  const effectiveTab = profileTabs.some(([id]) => id === activeTab) ? activeTab : 'overview'

  return (
    <main className="min-h-screen bg-[#F3F7F3] px-4 py-8 text-[#24352A] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        
        {/* Profile Hero Header Card */}
        <section className="relative overflow-hidden rounded-3xl border border-[#166534]/30 bg-gradient-to-r from-[#F3F7F3] via-[#F3F7F3] to-[#F3F7F3] p-6 sm:p-8 shadow-2xl">
          <div className="absolute right-0 top-0 h-64 w-64 rounded-full bg-[#DCFCE7]/10 blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className="relative">
                <div className="flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#166534] to-[#F3E5AB] text-white font-serif text-3xl sm:text-4xl font-bold shadow-lg shadow-[#166534]/20">
                  {userInitial}
                </div>
                <div className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-black border-2 border-[#D7E2D9]">
                  <ShieldCheck size={16} />
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#24352A]">
                    {user?.fullName}
                  </h1>
                  <span className="rounded-full border border-[#166534]/40 bg-[#DCFCE7]/15 px-3 py-0.5 text-xs font-bold text-[#166534]">
                    {roleDisplay}
                  </span>
                </div>

                <p className="mt-1 flex items-center gap-2 text-sm text-[#52665A]">
                  <Mail size={14} className="text-[#166534]" />
                  <span>{user?.email}</span>
                </p>

                {user?.phone && (
                  <p className="mt-0.5 flex items-center gap-2 text-sm text-[#52665A]">
                    <Phone size={14} className="text-[#166534]" />
                    <span>{user?.phone}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {isStaff && (
                <Link
                  to="/dashboard"
                  className="flex items-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-bold text-white shadow-md hover:bg-[#14532D] transition"
                >
                  <UtensilsCrossed size={16} />
                  <span>Staff Terminal</span>
                </Link>
              )}
              <button
                onClick={logout}
                className="flex items-center gap-2 rounded-xl border border-[#D7E2D9] bg-[#E8F0E9] px-4 py-2.5 text-sm font-semibold text-[#52665A] hover:border-red-400 hover:bg-red-500/10 hover:text-red-800 transition"
              >
                <LogOut size={16} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 border-t border-[#D7E2D9] pt-6">
            <div className="rounded-xl bg-[#E8F0E9] p-3.5 border border-[#D7E2D9]">
              <p className="text-xs uppercase tracking-wider text-[#52665A] font-medium">Total Orders</p>
              <p className="mt-1 text-2xl font-bold text-[#166534]">{orders.length}</p>
            </div>
            <div className="rounded-xl bg-[#E8F0E9] p-3.5 border border-[#D7E2D9]">
              <p className="text-xs uppercase tracking-wider text-[#52665A] font-medium">Total Spent</p>
              <p className="mt-1 text-2xl font-bold text-[#24352A]">₹{totalSpent.toFixed(2)}</p>
            </div>
            <div className="rounded-xl bg-[#E8F0E9] p-3.5 border border-[#D7E2D9]">
              <p className="text-xs uppercase tracking-wider text-[#52665A] font-medium">Active Bookings</p>
              <p className="mt-1 text-2xl font-bold text-emerald-800">{activeReservations.length}</p>
            </div>
            <div className="rounded-xl bg-[#E8F0E9] p-3.5 border border-[#D7E2D9]">
              <p className="text-xs uppercase tracking-wider text-[#52665A] font-medium">Club Tier</p>
              <p className="mt-1 flex items-center gap-1.5 text-lg font-bold text-[#166534]">
                <Sparkles size={16} /> Gold Member
              </p>
            </div>
          </div>
        </section>

        {/* Feedback Notices */}
        {error && (
          <div className="flex items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-800">
            <AlertCircle size={18} className="shrink-0 text-red-800" />
            <span>{error}</span>
          </div>
        )}
        {actionSuccess && (
          <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-800">
            <CheckCircle2 size={18} className="shrink-0 text-emerald-800" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex border-b border-[#D7E2D9] gap-2 sm:gap-4 overflow-x-auto pb-1">
          {profileTabs.map(([id, label, Icon]) => {
            const isActive = effectiveTab === id
            return (
              <button
                key={id}
                onClick={() => { setActiveTab(id); setError(''); setActionSuccess('') }}
                className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-all ${
                  isActive
                    ? 'border-[#166534] text-[#166534]'
                    : 'border-transparent text-[#52665A] hover:text-[#24352A]'
                }`}
              >
                <Icon size={17} />
                <span>{label}</span>
              </button>
            )
          })}
        </div>

        {/* TAB 1: OVERVIEW */}
        {effectiveTab === 'overview' && (
          <div className="space-y-8">
            {/* Active Orders Tracker */}
            {activeOrders.length > 0 && (
              <section className="space-y-4">
                <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-[#24352A]">
                  <Clock size={20} className="text-[#166534]" />
                  <span>Orders in Progress</span>
                </h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {activeOrders.map((order) => (
                    <div
                      key={order.id}
                      className="rounded-2xl border border-[#166534]/40 bg-[#F3F7F3] p-5 shadow-lg"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-bold text-base">Order #{order.id.slice(0, 8).toUpperCase()}</p>
                          <p className="text-xs text-[#52665A] mt-0.5">
                            Placed {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                        <span className={`rounded-full border px-3 py-0.5 text-xs font-bold uppercase tracking-wider ${STATUS_COLORS[order.status] || ''}`}>
                          {order.status}
                        </span>
                      </div>

                      <div className="mt-4 space-y-1.5 border-t border-[#D7E2D9] pt-3 text-sm text-[#52665A]">
                        {order.items.map((i) => (
                          <div key={i.menuItemId + i.name} className="flex justify-between">
                            <span>{i.name} × {i.quantity}</span>
                            <span>₹{i.lineSubtotal}</span>
                          </div>
                        ))}
                      </div>

                      <div className="mt-4 flex justify-between items-center border-t border-[#D7E2D9] pt-3">
                        <span className="text-sm font-bold">Total: ₹{order.total}</span>
                        <Link
                          to="/order"
                          className="text-xs font-semibold text-[#166534] hover:underline flex items-center gap-1"
                        >
                          View Ticket <ChevronRight size={14} />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Quick Actions Grid */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {(canOrder || !user) && (
                <Link
                  to="/menu"
                  className="group rounded-2xl border border-[#D7E2D9] bg-[#F3F7F3] p-6 transition-all hover:border-[#166534]/40 hover:-translate-y-1 shadow-lg"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#166534]/10 text-[#166534] group-hover:bg-[#14532D] group-hover:text-white transition-colors">
                    <UtensilsCrossed size={24} />
                  </div>
                  <h3 className="mt-4 font-serif text-lg font-bold text-[#24352A]">Order Vegetarian Food</h3>
                  <p className="mt-1 text-xs text-[#52665A]">Fresh dosas, vegetarian starters and desserts.</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#166534]">
                    Explore Menu â†’
                  </span>
                </Link>
              )}

              {canReserve && (
                <Link
                  to="/reservations"
                  className="group rounded-2xl border border-[#D7E2D9] bg-[#F3F7F3] p-6 transition-all hover:border-[#166534]/40 hover:-translate-y-1 shadow-lg"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#166534]/10 text-[#166534] group-hover:bg-[#14532D] group-hover:text-white transition-colors">
                    <CalendarDays size={24} />
                  </div>
                  <h3 className="mt-4 font-serif text-lg font-bold text-[#24352A]">Book a Dining Table</h3>
                  <p className="mt-1 text-xs text-[#52665A]">Reserve a table for your family, party, or business lunch.</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#166534]">
                    Reserve Now â†’
                  </span>
                </Link>
              )}

              {isStaff ? (
                <Link
                  to="/dashboard"
                  className="group rounded-2xl border border-[#D7E2D9] bg-[#F3F7F3] p-6 transition-all hover:border-[#166534]/40 hover:-translate-y-1 shadow-lg"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#166534]/10 text-[#166534] group-hover:bg-[#14532D] group-hover:text-white transition-colors">
                    <ShieldCheck size={24} />
                  </div>
                  <h3 className="mt-4 font-serif text-lg font-bold text-[#24352A]">Staff Workspace</h3>
                  <p className="mt-1 text-xs text-[#52665A]">Open your role dashboard to manage operations and services.</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#166534]">
                    Open Dashboard â†’
                  </span>
                </Link>
              ) : (
                <Link
                  to="/reviews"
                  className="group rounded-2xl border border-[#D7E2D9] bg-[#F3F7F3] p-6 transition-all hover:border-[#166534]/40 hover:-translate-y-1 shadow-lg"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#166534]/10 text-[#166534] group-hover:bg-[#14532D] group-hover:text-white transition-colors">
                    <Sparkles size={24} />
                  </div>
                  <h3 className="mt-4 font-serif text-lg font-bold text-[#24352A]">Share Your Review</h3>
                  <p className="mt-1 text-xs text-[#52665A]">Tell us about your experience and vegetarian dining experience.</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#166534]">
                    Write Review â†’
                  </span>
                </Link>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: ORDER HISTORY */}
        {effectiveTab === 'orders' && canViewOrders && (
          <section className="space-y-4">
            {loading ? (
              <p className="text-center py-12 text-[#52665A]">Loading your orders…</p>
            ) : orders.length === 0 ? (
              <div className="rounded-2xl border border-[#D7E2D9] bg-[#F3F7F3] p-12 text-center">
                <ShoppingBag size={48} className="mx-auto text-[#166534]" />
                <h3 className="mt-4 font-serif text-xl font-bold">No orders placed yet</h3>
                <p className="mt-2 text-sm text-[#52665A]">Satisfy your cravings with our signature vegetarian specialties.</p>
                <Link
                  to="/menu"
                  className="mt-6 inline-flex rounded-xl bg-[#166534] px-6 py-3 font-bold text-white hover:bg-[#14532D] transition shadow-md"
                >
                  Browse Menu
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => (
                  <article
                    key={order.id}
                    className="rounded-2xl border border-[#D7E2D9] bg-[#F3F7F3] p-5 sm:p-6 transition hover:border-[#D7E2D9] shadow-md"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-lg text-[#24352A]">
                            Order #{order.id.slice(0, 8).toUpperCase()}
                          </p>
                          <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${STATUS_COLORS[order.status] || ''}`}>
                            {order.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#52665A]">
                          {new Date(order.createdAt).toLocaleDateString([], {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>

                      <button
                        onClick={() => handleReorder(order)}
                        className="flex items-center gap-1.5 rounded-xl border border-[#166534]/40 bg-[#166534]/10 px-4 py-2 text-xs font-bold text-[#166534] hover:bg-[#14532D] hover:text-white transition"
                      >
                        <RefreshCw size={14} />
                        <span>Order Again</span>
                      </button>
                    </div>

                    <div className="mt-4 space-y-2 border-t border-[#D7E2D9] pt-4 text-sm text-[#52665A]">
                      {order.items.map((item) => (
                        <div key={item.menuItemId + item.name} className="flex justify-between">
                          <span>{item.name} × {item.quantity}</span>
                          <span className="font-medium text-[#24352A]">₹{item.lineSubtotal}</span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 flex justify-between items-center border-t border-[#D7E2D9] pt-4 font-bold">
                      <span className="text-[#52665A]">Total (inclusive of tax)</span>
                      <span className="text-lg text-[#166534]">₹{order.total}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: RESERVATIONS */}
        {effectiveTab === 'reservations' && canReserve && (
          <section className="space-y-4">
            {loading ? (
              <p className="text-center py-12 text-[#52665A]">Loading your reservations…</p>
            ) : reservations.length === 0 ? (
              <div className="rounded-2xl border border-[#D7E2D9] bg-[#F3F7F3] p-12 text-center">
                <CalendarDays size={48} className="mx-auto text-[#166534]" />
                <h3 className="mt-4 font-serif text-xl font-bold">No reservations made</h3>
                <p className="mt-2 text-sm text-[#52665A]">Planning a lunch or dinner? Reserve your table in seconds.</p>
                <Link
                  to="/reservations"
                  className="mt-6 inline-flex rounded-xl bg-[#166534] px-6 py-3 font-bold text-white hover:bg-[#14532D] transition shadow-md"
                >
                  Book a Table
                </Link>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {reservations.map((r) => {
                  const isUpcoming = ['REQUESTED', 'CONFIRMED'].includes(r.status)
                  return (
                    <article
                      key={r.id}
                      className="rounded-2xl border border-[#D7E2D9] bg-[#F3F7F3] p-5 shadow-md flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex justify-between items-start">
                          <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${STATUS_COLORS[r.status] || ''}`}>
                            {r.status}
                          </span>
                          <span className="text-xs text-[#52665A] font-mono">
                            #{r.id.slice(0, 8).toUpperCase()}
                          </span>
                        </div>

                        <div className="mt-4 space-y-2">
                          <p className="flex items-center gap-2 text-base font-bold text-[#24352A]">
                            <Clock size={16} className="text-[#166534]" />
                            <span>{new Date(r.startsAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
                          </p>
                          <p className="flex items-center gap-2 text-sm text-[#52665A]">
                            <UserRound size={16} className="text-[#166534]" />
                            <span>Party of {r.partySize} {r.partySize === 1 ? 'Guest' : 'Guests'}</span>
                          </p>
                          {r.notes && (
                            <p className="text-xs text-[#52665A] italic bg-[#E8F0E9] p-2 rounded-lg mt-2">
                              â€œ{r.notes}â€
                            </p>
                          )}
                        </div>
                      </div>

                      {isUpcoming && (
                        <div className="mt-5 border-t border-[#D7E2D9] pt-3">
                          <button
                            disabled={cancellingId === r.id}
                            onClick={() => handleCancelReservation(r.id)}
                            className="flex items-center gap-1.5 text-xs font-semibold text-red-800 hover:text-red-800 transition"
                          >
                            <XCircle size={15} />
                            <span>{cancellingId === r.id ? 'Cancelling…' : 'Cancel Reservation'}</span>
                          </button>
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 4: ACCOUNT & QUICK ACTIONS */}
        {effectiveTab === 'actions' && (
          <section className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-[#D7E2D9] bg-[#F3F7F3] p-6 shadow-lg space-y-4">
              <h3 className="font-serif text-xl font-bold text-[#24352A] flex items-center gap-2">
                <UserRound size={20} className="text-[#166534]" />
                <span>Account Information</span>
              </h3>
              
              <div className="space-y-3 pt-2 text-sm">
                <div>
                  <p className="text-xs text-[#52665A] font-medium uppercase">Full Name</p>
                  <p className="font-semibold text-[#24352A] mt-0.5">{user?.fullName}</p>
                </div>
                <div>
                  <p className="text-xs text-[#52665A] font-medium uppercase">Email Address</p>
                  <p className="font-semibold text-[#24352A] mt-0.5">{user?.email}</p>
                </div>
                <div>
                  <p className="text-xs text-[#52665A] font-medium uppercase">Mobile Phone</p>
                  <p className="font-semibold text-[#24352A] mt-0.5">{user?.phone || 'Not provided'}</p>
                </div>
                <div>
                  <p className="text-xs text-[#52665A] font-medium uppercase">Assigned Roles</p>
                  <p className="font-semibold text-[#166534] mt-0.5">{roleDisplay}</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#D7E2D9] bg-[#F3F7F3] p-6 shadow-lg space-y-4 flex flex-col justify-between">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#24352A] flex items-center gap-2">
                  <ShieldCheck size={20} className="text-[#166534]" />
                  <span>Security & Session</span>
                </h3>
                <p className="mt-2 text-xs text-[#52665A] leading-relaxed">
                  Your session is protected with secure HTTP-only cookie authentication and automatic token rotation.
                </p>

                <div className="mt-4 rounded-xl border border-[#D7E2D9] bg-[#E8F0E9] p-4 text-xs text-[#52665A] space-y-2">
                  <p className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-emerald-800" />
                    <span>Role-Based Access Control verified</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-emerald-800" />
                    <span>Cross-Site Request Forgery protected</span>
                  </p>
                </div>
              </div>

              <button
                onClick={logout}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 py-3.5 text-sm font-bold text-red-800 hover:bg-red-500/20 transition"
              >
                <LogOut size={17} />
                <span>Sign Out of Account</span>
              </button>
            </div>
          </section>
        )}

      </div>
    </main>
  )
}

export default function Profile() {
  return (
    <ProtectedRoute>
      <ProfileContent />
    </ProtectedRoute>
  )
}
