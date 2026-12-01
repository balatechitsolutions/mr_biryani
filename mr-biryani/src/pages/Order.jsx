import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, CheckCircle2, MapPin } from 'lucide-react'
import { getCart, saveCart } from '../utils/cart'
import { useAuth } from '../auth/AuthContext'
import { useBranchContext } from '../context/BranchContext'
import BRAND from '../config/brand'
import { api, ApiError, newIdempotencyKey } from '../api/client'

function Order() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const tableId = searchParams.get('tableId')
  const urlBranchId = searchParams.get('branchId')

  const { status, hasPermission } = useAuth()
  const {
    accessibleBranches,
    branchId,
    selectedBranch,
    hasMultipleBranches,
    selectBranch,
    error: branchError,
    branchNotice,
    clearBranchNotice,
  } = useBranchContext()

  const [cart, setCart] = useState(() => getCart())
  const [error, setError] = useState('')
  const [placed, setPlaced] = useState(null)
  const [busy, setBusy] = useState(false)
  const attemptKey = useRef(null)
  const t = BRAND.theme

  const isStaff = hasPermission('orders.create')
  const isCustomer = hasPermission('orders.create_own')

  useEffect(() => {
    if (urlBranchId && accessibleBranches.some((b) => b.id === urlBranchId) && urlBranchId !== branchId) {
      selectBranch(urlBranchId, { silent: true })
    }
  }, [urlBranchId, accessibleBranches, branchId, selectBranch])

  useEffect(() => {
    const syncCart = () => setCart(getCart())
    window.addEventListener('cart-updated', syncCart)
    window.addEventListener('storage', syncCart)
    return () => {
      window.removeEventListener('cart-updated', syncCart)
      window.removeEventListener('storage', syncCart)
    }
  }, [])

  useEffect(() => {
    attemptKey.current = null
    let active = true
    Promise.resolve().then(() => {
      if (!active) return
      setCart(getCart())
      setError('')
    })
    return () => {
      active = false
    }
  }, [branchId])

  const total = useMemo(() => cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0), [cart])

  const quantity = (item, delta) =>
    setCart((current) => {
      const next = current
        .map((x) => (x.id === item.id ? { ...x, quantity: x.quantity + delta } : x))
        .filter((x) => x.quantity > 0)
      saveCart(next)
      attemptKey.current = null
      return next
    })

  const handleBranchSelect = (nextId) => {
    clearBranchNotice()
    setPlaced(null)
    setError('')
    attemptKey.current = null
    selectBranch(nextId)
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')

    if (status !== 'authenticated' || (!isCustomer && !isStaff)) {
      navigate('/login', { state: { from: '/order' } })
      return
    }

    if (!cart.length) return setError('Your cart is empty.')
    const targetBranchId = branchId || accessibleBranches[0]?.id || ''
    if (!targetBranchId) return setError('Choose a physical shop location first.')

    if (isStaff && !tableId) {
      return setError('Table selection is missing. Please start over from the dashboard.')
    }

    attemptKey.current = attemptKey.current || newIdempotencyKey()
    setBusy(true)

    try {
      let order
      if (isStaff) {
        const cleanTableId =
          tableId && tableId !== 'null' && tableId !== 'undefined' && tableId.trim() !== '' ? tableId.trim() : null
        const response = await api.post(
          `/api/v1/branches/${targetBranchId}/orders`,
          {
            tableId: cleanTableId,
            items: cart.map((item) => ({
              menuItemId: item.id,
              quantity: item.quantity,
            })),
          },
          { 'Idempotency-Key': attemptKey.current }
        )
        order = response.data || response
      } else {
        const response = await api.post(
          '/api/v1/orders',
          {
            branchId: targetBranchId,
            items: cart.map((item) => ({ menuItemId: item.id, quantity: item.quantity })),
          },
          { 'Idempotency-Key': attemptKey.current }
        )
        order = response.data || response
      }

      saveCart([])
      setCart([])
      setPlaced(order)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not place the order. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const menuUrl = tableId && branchId ? `/menu?tableId=${tableId}&branchId=${branchId}` : '/menu'

  if (status === 'authenticated' && !isCustomer && !isStaff) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <main className={`min-h-screen ${t.pageBg}`}>
      <section className={`border-b ${t.borderDivider} ${t.surfaceAltBg} px-5 py-14 text-center relative overflow-hidden`}>
        {isStaff && tableId ? (
          <div className="relative z-10">
            <div className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold uppercase tracking-wider mb-3 ${t.badgePill}`}>
              <span>Staff Terminal</span>
              <span>•</span>
              <span>Table #{tableId.slice(0, 8).toUpperCase()}</span>
            </div>
            <h1 className="font-serif text-3xl font-bold sm:text-5xl">
              Kitchen <span className={t.accentText}>Ticket</span>
            </h1>
            <p className={`mt-2 text-sm ${t.textSecondary}`}>Items placed will route immediately to the kitchen display</p>
          </div>
        ) : (
          <div className="relative z-10">
            <ShoppingBag size={36} className={`mx-auto mb-3 ${t.accentText}`} />
            <h1 className="font-serif text-4xl font-bold sm:text-5xl">
              Your <span className={t.accentText}>Order</span>
            </h1>
            <p className={`mt-2 text-sm ${t.textMuted}`}>{BRAND.tagline}</p>
          </div>
        )}
      </section>

      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1.2fr_.8fr] lg:px-8">
        {branchNotice && (
          <div role="status" className={`lg:col-span-2 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${t.noticeOk}`}>
            <span>{branchNotice}</span>
            <button type="button" onClick={clearBranchNotice} className="text-xs font-bold underline">Dismiss</button>
          </div>
        )}

        {placed ? (
          <div className={`rounded-2xl border p-10 text-center lg:col-span-2 shadow-2xl ${t.panel}`}>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-500">
              <CheckCircle2 size={40} />
            </div>
            <h2 className="mt-5 font-serif text-3xl font-bold">
              {isStaff ? 'Order Sent to Kitchen!' : 'Order Placed Successfully!'}
            </h2>
            <p className={`mt-3 ${t.textSecondary}`}>
              {isStaff
                ? `Total: ₹${total.toFixed(2)} · Table #${tableId ? tableId.slice(0, 8).toUpperCase() : ''}`
                : `Reference: ${placed.id.slice(0, 8).toUpperCase()} · Status: ${placed.status} · Total: ₹${placed.total}`}
            </p>
            {selectedBranch && (
              <p className={`mt-1 text-xs font-semibold ${t.accentText}`}>Shop: {selectedBranch.name}</p>
            )}
            {!isStaff && (
              <p className={`mt-2 text-sm ${t.textMuted}`}>
                Payment will be collected by the restaurant at delivery or dine-in.
              </p>
            )}

            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link to={isStaff ? '/dashboard' : '/orders'} className={`rounded-xl px-6 py-3 font-bold shadow-lg ${t.buttonPrimary}`}>
                {isStaff ? 'Back to Dashboard' : 'View My Orders'}
              </Link>
              <Link to={menuUrl} className={`rounded-xl px-6 py-3 font-semibold ${t.buttonGhost}`}>
                {isStaff ? 'Take Another Order' : 'Explore More Dishes'}
              </Link>
            </div>
          </div>
        ) : (
          <>
            <section>
              <div className="mb-6 flex items-center justify-between">
                <h2 className="font-serif text-2xl font-bold">
                  Selected <span className={t.accentText}>items</span>
                </h2>
                {cart.length > 0 && (
                  <Link to={menuUrl} className={`text-sm font-semibold hover:underline ${t.accentText}`}>
                    + Add more dishes
                  </Link>
                )}
              </div>

              {cart.length === 0 ? (
                <div className={`rounded-2xl border p-12 text-center ${t.cardStrong}`}>
                  <ShoppingBag size={44} className={`mx-auto ${t.accentText}`} />
                  <h3 className="mt-4 text-xl font-bold">Your cart is empty</h3>
                  <p className={`mt-2 text-sm ${t.textMuted}`}>Add freshly prepared dishes from our menu.</p>
                  <Link to={menuUrl} className={`mt-6 inline-flex rounded-xl px-6 py-3 font-bold ${t.buttonPrimary}`}>
                    Browse Menu
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.map((item) => (
                    <article
                      key={item.id}
                      className={`flex items-center justify-between gap-4 rounded-xl border p-4 transition ${t.card}`}
                    >
                      <div>
                        <h3 className="font-bold text-base">{item.name}</h3>
                        <p className={`mt-1 text-sm font-semibold ${t.accentText}`}>₹{item.price} each</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => quantity(item, -1)}
                          aria-label={`Remove one ${item.name}`}
                          className={`rounded-lg border p-2 transition ${t.borderDivider}`}
                        >
                          <Minus size={15} />
                        </button>
                        <span className={`w-6 text-center font-bold ${t.textPrimary}`}>{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => quantity(item, 1)}
                          aria-label={`Add one ${item.name}`}
                          className={`rounded-lg p-2 transition ${t.accentBg}`}
                        >
                          <Plus size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => quantity(item, -item.quantity)}
                          aria-label={`Remove ${item.name}`}
                          className={`p-2 hover:text-red-500 transition ${t.textSubtle}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <aside className={`h-fit rounded-2xl border p-6 sm:p-7 shadow-xl ${t.panel}`}>
              <h2 className="font-serif text-2xl font-bold">{isStaff ? 'Ticket Summary' : 'Checkout'}</h2>

              {isStaff && tableId && (
                <div className={`mt-4 rounded-xl border p-3 text-xs space-y-1 ${t.badgePill}`}>
                  <p className="font-bold uppercase tracking-wide">Dine-In Order</p>
                  <p>
                    Table: <span className={`font-mono font-bold ${t.textPrimary}`}>#{tableId.slice(0, 8).toUpperCase()}</span>
                  </p>
                </div>
              )}

              <div className={`mt-5 space-y-2.5 border-b pb-4 text-sm ${t.borderDivider} ${t.textSecondary}`}>
                <div className="flex justify-between">
                  <span>Items count</span>
                  <span className={`font-semibold ${t.textPrimary}`}>{cart.reduce((s, x) => s + x.quantity, 0)} items</span>
                </div>
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className={`font-bold ${t.textPrimary}`}>₹{total.toFixed(2)}</span>
                </div>
              </div>

              {!isStaff && (
                <p className={`mb-4 pt-3 text-xs ${t.textMuted}`}>
                  Applicable taxes and service charges are calculated on placement.
                </p>
              )}

              {(branchError || error) && (
                <p role="alert" className={`my-4 rounded-xl border p-3 text-sm ${t.noticeError}`}>
                  {branchError || error}
                </p>
              )}

              <form onSubmit={submit} className="space-y-4 pt-2">
                {!isStaff && (
                  hasMultipleBranches ? (
                    <label className={`block text-sm font-semibold ${t.textSecondary}`}>
                      Physical Shop
                      <select
                        className={`${t.fieldLg} mt-2 ${t.selectOption}`}
                        value={branchId}
                        onChange={(e) => handleBranchSelect(e.target.value)}
                        required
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
                        Ordering from <strong>{selectedBranch.name}</strong>
                      </span>
                    </div>
                  ) : null
                )}

                <button
                  disabled={!cart.length || busy || !branchId}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl px-5 py-4 font-bold active:scale-[0.98] transition-all disabled:opacity-40 shadow-lg ${t.buttonPrimary}`}
                >
                  {busy ? 'Processing…' : isStaff ? 'Send to Kitchen' : 'Place Order'} <ArrowRight size={18} />
                </button>
              </form>
            </aside>
          </>
        )}
      </section>
    </main>
  )
}

export default Order
