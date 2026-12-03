import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import BRAND from '../../config/brand'
import { useAuth } from '../../auth/AuthContext'
import { useBranchContext } from '../../context/BranchContext'
import { api } from '../../api/client'
import { card, button, ghost, money, errorText, shortId, timeOf } from './shared'
import { Message, Shell, Kpis, Section, Empty } from './ui'

const ACTIONS = [
  ['Order online', '/order', 'Pick dishes and place an order.'],
  ['Browse the menu', '/menu', 'See every dish and price.'],
  ['Reserve a table', '/reservations', 'Book a table for your group.'],
  ['My orders', '/orders', 'Track your orders and bills.'],
  ['Share a review', '/reviews', 'Tell us about your visit.'],
  ['Profile', '/profile', 'Update your details.'],
]

// Customer: my orders, my reservations and quick actions.
export default function CustomerDashboard() {
  const { user, hasPermission } = useAuth()
  const { branches, branchId, hasMultipleBranches, selectedBranch } = useBranchContext()
  const [orders, setOrders] = useState([])
  const [reservations, setReservations] = useState([])
  const [error, setError] = useState('')
  const t = BRAND.theme

  const canReserve = hasPermission('reservations.manage_own') || hasPermission('reservations.create')

  useEffect(() => {
    const promises = [api.get('/api/v1/orders')]
    if (canReserve) promises.push(api.get('/api/v1/reservations/mine'))
    Promise.all(promises)
      .then(([o, r]) => {
        setOrders(Array.isArray(o) ? o : [])
        if (r) setReservations(Array.isArray(r) ? r : [])
      })
      .catch((err) => setError(errorText(err, 'Could not load your activity.')))
  }, [canReserve])

  const restaurantBranchIds = useMemo(() => new Set(branches.map((b) => b.id)), [branches])

  const scopedOrders = useMemo(() => {
    const ownRestaurant = restaurantBranchIds.size > 0
      ? orders.filter((o) => restaurantBranchIds.has(o.branchId))
      : orders
    return hasMultipleBranches && branchId
      ? ownRestaurant.filter((o) => o.branchId === branchId)
      : ownRestaurant
  }, [orders, restaurantBranchIds, hasMultipleBranches, branchId])

  const scopedReservations = useMemo(() => {
    const ownRestaurant = restaurantBranchIds.size > 0
      ? reservations.filter((r) => restaurantBranchIds.has(r.branchId))
      : reservations
    return hasMultipleBranches && branchId
      ? ownRestaurant.filter((r) => r.branchId === branchId)
      : ownRestaurant
  }, [reservations, restaurantBranchIds, hasMultipleBranches, branchId])

  const active = scopedOrders.filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.status))

  const kpis = [
    ['Active orders', active.length],
    ['Orders placed', scopedOrders.length],
  ]
  if (canReserve) {
    kpis.push(['Reservations', scopedReservations.filter((r) => r.status !== 'CANCELLED').length])
  }

  const actions = ACTIONS.filter(([, to]) => to !== '/reservations' || canReserve)

  return (
    <Shell
      eyebrow={selectedBranch ? `Your account · ${selectedBranch.name}` : 'Your account'}
      title={`Welcome, ${user?.fullName ?? 'guest'}`}
    >
      <Message text={error} />
      <Kpis items={kpis} />

      <Section title="Quick actions">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {actions.map(([label, to, hint]) => (
            <Link key={to} to={to} className={`${card} block transition hover:border-current`}>
              <p className={`font-bold ${t.accentText}`}>{label}</p>
              <p className={`mt-1 text-sm ${t.textMuted}`}>{hint}</p>
            </Link>
          ))}
        </div>
      </Section>

      <div className={`grid gap-8 ${canReserve ? 'lg:grid-cols-2' : 'lg:grid-cols-1'}`}>
        <Section title="Recent orders">
          {scopedOrders.slice(0, 5).map((o) => (
            <div key={o.id} className={`${card} flex justify-between`}>
              <span>{shortId(o.id)} · ₹{money(o.total)}</span>
              <span className={t.accentText}>{o.status}</span>
            </div>
          ))}
          {scopedOrders.length === 0 ? <Empty>No orders yet.</Empty> : null}
          <Link to="/orders" className={ghost}>All orders</Link>
        </Section>

        {canReserve && (
          <Section title="Upcoming reservations">
            {scopedReservations.slice(0, 5).map((r) => (
              <div key={r.id} className={`${card} flex justify-between`}>
                <span>{timeOf(r.startsAt)} · {r.partySize} guests</span>
                <span className={t.accentText}>{r.status}</span>
              </div>
            ))}
            {scopedReservations.length === 0 ? <Empty>No reservations yet.</Empty> : null}
            <Link to="/reservations" className={button}>Reserve a table</Link>
          </Section>
        )}
      </div>
    </Shell>
  )
}
