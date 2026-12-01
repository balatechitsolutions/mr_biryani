import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, RefreshCw } from 'lucide-react'
import BRAND from '../../config/brand'
import { ApiError } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { floorApi, managerApi, feedbackApi, ordersApi, receptionApi } from '../../api/staff'
import {
  useBranch,
  card,
  button,
  ghost,
  field,
  money,
  daysAgo,
  today,
  errorText,
  shortId,
  timeOf,
  ORDER_NEXT,
} from './shared'
import { Message, Shell, Kpis, Section, Empty, CreateOrderModal } from './ui'

const ORDER_FILTERS = ['ALL', 'ACTIVE', 'PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED', 'COMPLETED', 'CANCELLED']

// Admin: multi-shop oversight — orders, reservations, billing, staff, approvals, and reports per selected branch.
export default function AdminDashboard() {
  const { hasPermission } = useAuth()
  const { branchId, selectedBranch, error: branchError, reportBranchDenied } = useBranch()
  const t = BRAND.theme
  const [tab, setTab] = useState('overview')
  const [orderFilter, setOrderFilter] = useState('ALL')
  const [showCreateOrder, setShowCreateOrder] = useState(false)
  const [data, setData] = useState({
    staff: [],
    tables: [],
    orders: [],
    bills: [],
    reservations: [],
    expenses: [],
    reviews: [],
    enquiries: [],
    sales: null,
  })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [showStaffForm, setShowStaffForm] = useState(false)
  const [staffForm, setStaffForm] = useState({ fullName: '', email: '', phone: '', password: '', role: 'WAITER' })

  const load = useCallback(async () => {
    if (!branchId) return
    setError('')
    try {
      const [staff, tables, orders, bills, reservations, expenses, reviews, enquiries, sales] = await Promise.all([
        hasPermission('staff.read') ? floorApi.staff(branchId) : Promise.resolve([]),
        hasPermission('tables.read') ? floorApi.tables(branchId) : Promise.resolve([]),
        hasPermission('orders.read') ? ordersApi.list(branchId) : Promise.resolve([]),
        hasPermission('billing.read') ? ordersApi.bills(branchId) : Promise.resolve([]),
        hasPermission('reservations.read') ? receptionApi.day(branchId, today()) : Promise.resolve([]),
        hasPermission('expenses.read') ? managerApi.expenses(branchId) : Promise.resolve([]),
        hasPermission('feedback.read') || hasPermission('feedback.moderate') ? feedbackApi.reviews('PENDING') : Promise.resolve([]),
        hasPermission('feedback.read') ? feedbackApi.enquiries() : Promise.resolve([]),
        hasPermission('reports.sales.read') ? managerApi.sales(branchId, daysAgo(6), today()) : Promise.resolve(null),
      ])
      setData({
        staff: Array.isArray(staff) ? staff : [],
        tables: Array.isArray(tables) ? tables : [],
        orders: Array.isArray(orders) ? orders : [],
        bills: Array.isArray(bills) ? bills : [],
        reservations: Array.isArray(reservations) ? reservations : [],
        expenses: Array.isArray(expenses) ? expenses : [],
        reviews: Array.isArray(reviews) ? reviews : [],
        enquiries: Array.isArray(enquiries) ? enquiries : [],
        sales,
      })
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 403)) {
        reportBranchDenied?.(branchId)
      }
      setError(errorText(err, 'Could not load the dashboard.'))
    }
  }, [branchId, hasPermission, reportBranchDenied])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load])

  const act = async (fn, ok) => {
    setError('')
    setNotice('')
    try {
      await fn()
      setNotice(ok)
      await load()
    } catch (err) {
      setError(errorText(err, 'That change could not be saved.'))
    }
  }

  const submitStaff = async (e) => {
    e.preventDefault()
    setError('')
    setNotice('')
    try {
      await managerApi.createStaff(branchId, staffForm)
      setNotice('Staff member created successfully.')
      setShowStaffForm(false)
      setStaffForm({ fullName: '', email: '', phone: '', password: '', role: 'WAITER' })
      await load()
    } catch (err) {
      setError(errorText(err, 'Could not create staff.'))
    }
  }

  const pendingExpenses = data.expenses.filter((e) => e.status === 'PENDING')
  const byRole = data.staff.reduce((acc, s) => ({ ...acc, [s.role]: (acc[s.role] || 0) + 1 }), {})
  const activeOrders = useMemo(
    () => data.orders.filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.status)),
    [data.orders]
  )
  const filteredOrders = useMemo(() => {
    if (orderFilter === 'ALL') return data.orders
    if (orderFilter === 'ACTIVE') return activeOrders
    return data.orders.filter((o) => o.status === orderFilter)
  }, [data.orders, activeOrders, orderFilter])

  const openBills = useMemo(() => data.bills.filter((b) => b.status === 'OPEN'), [data.bills])
  const paidBills = useMemo(() => data.bills.filter((b) => b.status === 'PAID'), [data.bills])

  const links = useMemo(() => {
    const list = []
    if (hasPermission('roles.manage')) list.push(['Roles & permissions', '/admin'])
    if (hasPermission('orders.read')) list.push(['Order register', '/orders'])
    list.push(['Branches', '/branches'])
    list.push(['Menu', '/menu'])
    return list
  }, [hasPermission])

  const kpiItems = useMemo(() => {
    const items = []
    if (hasPermission('orders.read')) items.push(['Active / Total orders', `${activeOrders.length} / ${data.orders.length}`])
    if (hasPermission('reservations.read')) items.push(['Today reservations', data.reservations.length])
    if (hasPermission('billing.read')) items.push(['Open / Paid bills', `${openBills.length} / ${paidBills.length}`])
    if (data.sales) items.push(['Net sales (7 days)', `₹${money(data.sales?.net)}`])
    if (hasPermission('staff.read')) items.push(['Staff accounts', data.staff.length])
    if (hasPermission('tables.read')) items.push(['Tables', data.tables.length])
    return items
  }, [hasPermission, activeOrders.length, data.orders.length, data.reservations.length, openBills.length, paidBills.length, data.sales, data.staff.length, data.tables.length])

  const availableTabs = useMemo(() => {
    const tabs = [['overview', 'Overview']]
    if (hasPermission('orders.read')) tabs.push(['orders', `Orders (${data.orders.length})`])
    if (hasPermission('reservations.read')) tabs.push(['reservations', `Reservations (${data.reservations.length})`])
    if (hasPermission('billing.read') || hasPermission('reports.sales.read')) tabs.push(['billing', `Billing & Sales (${data.bills.length})`])
    tabs.push(['operations', 'Staff & Approvals'])
    return tabs
  }, [hasPermission, data.orders.length, data.reservations.length, data.bills.length])

  const currentTab = availableTabs.some(([id]) => id === tab) ? tab : 'overview'
  const canUpdateOrder = hasPermission('orders.update')
  const canCancelOrder = hasPermission('orders.cancel') || hasPermission('orders.update')
  const canCreateOrder = hasPermission('orders.create')

  return (
    <Shell eyebrow={selectedBranch ? `Administrator · ${selectedBranch.name}` : 'Administrator'} title="Admin dashboard" links={links}>
      <Message text={branchError || error} />
      <Message text={notice} tone="ok" />
      {kpiItems.length > 0 && <Kpis items={kpiItems} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {availableTabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                currentTab === id ? t.chipActive : `border ${t.chipIdle}`
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canCreateOrder && branchId && (
            <button
              type="button"
              onClick={() => setShowCreateOrder(true)}
              className={`inline-flex items-center gap-1.5 ${button}`}
            >
              <Plus size={15} />
              <span>New Order</span>
            </button>
          )}
          <button
            type="button"
            onClick={load}
            className={`inline-flex items-center gap-1.5 ${ghost}`}
          >
            <RefreshCw size={14} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {(currentTab === 'overview' || currentTab === 'orders') && hasPermission('orders.read') && (
        <Section title={`Orders${selectedBranch ? ` — ${selectedBranch.name}` : ''}`}>
          <div className="flex flex-wrap gap-1.5">
            {ORDER_FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setOrderFilter(f)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  orderFilter === f ? t.chipActive : `border ${t.chipIdle}`
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {(currentTab === 'overview' ? filteredOrders.slice(0, 8) : filteredOrders).map((o) => {
              const next = ORDER_NEXT[o.status]
              const terminal = ['COMPLETED', 'CANCELLED'].includes(o.status)
              return (
                <div key={o.id} className={`${card} space-y-2.5`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-sm font-bold">
                        {shortId(o.id)} · ₹{money(o.total)}
                      </p>
                      <p className={`text-xs ${t.textMuted}`}>
                        {o.tableLabel ? `Table ${o.tableLabel}` : o.tableId ? `Table ${shortId(o.tableId)}` : 'Counter / Online'}
                        {o.channel ? ` · ${o.channel}` : ''}
                        {o.createdAt ? ` · ${timeOf(o.createdAt)}` : ''}
                      </p>
                    </div>
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${t.badgePill}`}>
                      {o.status}
                    </span>
                  </div>

                  {Array.isArray(o.items) && o.items.length > 0 && (
                    <p className={`text-xs ${t.textSecondary}`}>
                      {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </p>
                  )}

                  {!terminal && (canUpdateOrder || canCancelOrder) && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {canUpdateOrder && next && (
                        <button
                          type="button"
                          className={button}
                          onClick={() => act(() => ordersApi.setStatus(o.id, next.to), `Order ${shortId(o.id)} marked ${next.to}.`)}
                        >
                          {next.label}
                        </button>
                      )}
                      {canCancelOrder && (
                        <button
                          type="button"
                          className={ghost}
                          onClick={() => act(() => ordersApi.setStatus(o.id, 'CANCELLED'), `Order ${shortId(o.id)} cancelled.`)}
                        >
                          Cancel order
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          {filteredOrders.length === 0 ? (
            <Empty>No orders found for {selectedBranch?.name || 'this shop'}.</Empty>
          ) : null}
        </Section>
      )}

      {(currentTab === 'overview' || currentTab === 'reservations') && hasPermission('reservations.read') && (
        <Section title={`Today's reservations${selectedBranch ? ` — ${selectedBranch.name}` : ''}`}>
          <div className="grid gap-3 md:grid-cols-2">
            {data.reservations.map((r) => (
              <div key={r.id} className={`${card} flex flex-wrap items-center justify-between gap-3`}>
                <div>
                  <p className="font-bold">
                    {r.guestName || 'Guest'} · {r.partySize} guests
                  </p>
                  <p className={`text-xs ${t.textMuted}`}>
                    {timeOf(r.startsAt)} {r.tableLabel ? `· Table ${r.tableLabel}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${t.badgePill}`}>{r.status}</span>
                  {r.status === 'REQUESTED' && hasPermission('reservations.confirm') && (
                    <button
                      type="button"
                      className={button}
                      onClick={() => act(() => receptionApi.confirm(branchId, r.id), 'Reservation confirmed.')}
                    >
                      Confirm
                    </button>
                  )}
                  {r.status === 'CONFIRMED' && hasPermission('reservations.check_in') && (
                    <button
                      type="button"
                      className={button}
                      onClick={() => act(() => receptionApi.checkIn(branchId, r.id), 'Guest checked in.')}
                    >
                      Check in
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          {data.reservations.length === 0 ? <Empty>No reservations for today at this shop.</Empty> : null}
        </Section>
      )}

      {(currentTab === 'overview' || currentTab === 'billing') && (
        <div className="grid gap-8 lg:grid-cols-2">
          {hasPermission('billing.read') && (
            <Section title={`Bills${selectedBranch ? ` — ${selectedBranch.name}` : ''}`}>
              {(currentTab === 'overview' ? data.bills.slice(0, 6) : data.bills).map((b) => (
                <div key={b.id} className={`${card} flex flex-wrap items-center justify-between gap-2`}>
                  <div>
                    <p className="font-mono text-sm font-bold">Bill {shortId(b.id)} · Order {shortId(b.orderId)}</p>
                    <p className={`text-xs ${t.textMuted}`}>
                      Total ₹{money(b.total)} · Paid ₹{money(b.paid)} · Due ₹{money(b.due)}
                    </p>
                  </div>
                  <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${t.badgePill}`}>
                    {b.status}
                  </span>
                </div>
              ))}
              {data.bills.length === 0 ? <Empty>No bills recorded for this shop yet.</Empty> : null}
            </Section>
          )}

          {data.sales && (
            <Section title="Sales, last 7 days">
              <div className={`${card} grid gap-3 sm:grid-cols-2`}>
                <div>
                  <p className={`text-xs ${t.textMuted}`}>Paid bills</p>
                  <p className="text-xl font-bold">{data.sales.bills}</p>
                </div>
                <div>
                  <p className={`text-xs ${t.textMuted}`}>Gross sales</p>
                  <p className="text-xl font-bold">₹{money(data.sales.gross)}</p>
                </div>
                <div>
                  <p className={`text-xs ${t.textMuted}`}>Refunds</p>
                  <p className="text-xl font-bold">₹{money(data.sales.refunds)}</p>
                </div>
                <div>
                  <p className={`text-xs ${t.textMuted}`}>Net sales</p>
                  <p className={`text-xl font-bold ${t.accentText}`}>₹{money(data.sales.net)}</p>
                </div>
              </div>
            </Section>
          )}
        </div>
      )}

      {(currentTab === 'overview' || currentTab === 'operations') && (
        <div className="grid gap-8 lg:grid-cols-2">
          {(hasPermission('staff.read') || hasPermission('staff.create')) && (
            <Section title="Staff by role">
              {hasPermission('staff.create') && !showStaffForm && (
                <div className="mb-4">
                  <button className={button} onClick={() => setShowStaffForm(true)}>+ Add Staff</button>
                </div>
              )}

              {showStaffForm && (
                <form onSubmit={submitStaff} className={`${card} mb-6 space-y-4`}>
                  <p className="font-bold">New Staff Member ({selectedBranch?.name || 'Selected Shop'})</p>
                  <input
                    required
                    placeholder="Full Name"
                    className={field}
                    value={staffForm.fullName}
                    onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
                  />
                  <input
                    required
                    type="email"
                    placeholder="Email Address"
                    className={field}
                    value={staffForm.email}
                    onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                  />
                  <input
                    required
                    type="tel"
                    placeholder="Mobile Number"
                    className={field}
                    value={staffForm.phone}
                    onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                  />
                  <input
                    required
                    minLength="10"
                    placeholder="Password (min 10 characters)"
                    className={field}
                    value={staffForm.password}
                    onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                  />
                  <select
                    className={`${field} ${t.selectOption}`}
                    value={staffForm.role}
                    onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                  >
                    <option value="ADMIN">Admin</option>
                    <option value="MANAGER">Manager</option>
                    <option value="CAPTAIN">Captain</option>
                    <option value="CASHIER">Cashier</option>
                    <option value="RECEPTIONIST">Receptionist</option>
                    <option value="WAITER">Waiter</option>
                  </select>
                  <div className="flex gap-2 pt-2">
                    <button type="submit" className={button}>Create Account</button>
                    <button type="button" className={ghost} onClick={() => setShowStaffForm(false)}>Cancel</button>
                  </div>
                </form>
              )}

              {Object.entries(byRole).map(([role, n]) => (
                <div key={role} className={`${card} flex justify-between`}>
                  <span>{role}</span>
                  <span className={t.accentText}>{n}</span>
                </div>
              ))}
              {data.staff.length === 0 && !showStaffForm ? (
                <Empty>No branch-assigned staff yet. Add staff above for {selectedBranch?.name || 'this shop'}.</Empty>
              ) : null}
            </Section>
          )}

          {(hasPermission('expenses.read') || hasPermission('expenses.approve')) && (
            <Section title="Expenses to approve">
              {pendingExpenses.map((e) => (
                <div key={e.id} className={`${card} space-y-2`}>
                  <p>{e.category} · ₹{money(e.amount)}</p>
                  <p className={`text-sm ${t.textMuted}`}>{e.description}</p>
                  {hasPermission('expenses.approve') ? (
                    <div className="flex gap-2">
                      <button className={button} onClick={() => act(() => managerApi.decideExpense(branchId, e.id, true), 'Expense approved.')}>
                        Approve
                      </button>
                      <button className={ghost} onClick={() => act(() => managerApi.decideExpense(branchId, e.id, false), 'Expense rejected.')}>
                        Reject
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
              {pendingExpenses.length === 0 ? <Empty>Nothing waiting for approval.</Empty> : null}
            </Section>
          )}

          {(hasPermission('feedback.read') || hasPermission('feedback.moderate')) && (
            <Section title="Reviews waiting for publishing">
              {data.reviews.map((r) => (
                <div key={r.id} className={`${card} space-y-2`}>
                  <p className="font-bold">{r.name} · {r.rating}★ · {r.category}</p>
                  <p className={`text-sm ${t.textSecondary}`}>{r.comment}</p>
                  {hasPermission('feedback.moderate') ? (
                    <div className="flex gap-2">
                      <button className={button} onClick={() => act(() => feedbackApi.decideReview(r.id, true), 'Review published.')}>
                        Publish
                      </button>
                      <button className={ghost} onClick={() => act(() => feedbackApi.decideReview(r.id, false), 'Review rejected.')}>
                        Reject
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
              {data.reviews.length === 0 ? <Empty>No reviews waiting.</Empty> : null}
            </Section>
          )}

          {hasPermission('feedback.read') && (
            <Section title="Latest website enquiries">
              {data.enquiries.slice(0, 6).map((e) => (
                <div key={e.id} className={card}>
                  <p className="font-bold">{e.name} · {e.email}</p>
                  <p className={`text-sm ${t.textSecondary}`}>{e.message}</p>
                </div>
              ))}
              {data.enquiries.length === 0 ? <Empty>No enquiries yet.</Empty> : null}
            </Section>
          )}
        </div>
      )}

      <CreateOrderModal
        key={branchId || 'admin-create'}
        isOpen={showCreateOrder}
        onClose={() => setShowCreateOrder(false)}
        branchId={branchId}
        onSuccess={(created) => {
          setNotice(`Order ${shortId(created?.id || '')} created for ${selectedBranch?.name || 'selected shop'}.`)
          load()
        }}
      />
    </Shell>
  )
}
