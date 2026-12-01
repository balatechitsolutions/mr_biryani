import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  X,
  Plus,
  Minus,
  Trash2,
  Search,
  Utensils,
  ShoppingBag,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react'
import { ordersApi, floorApi, menuApi } from '../api/staff'
import { DEFAULT_POS_MENU, money, errorText } from '../pages/dashboards/shared'

export default function CreateOrderModal({
  isOpen,
  onClose,
  branchId,
  onSuccess,
  initialTableId = '',
}) {
  const [orderType, setOrderType] = useState('DINE_IN') // DINE_IN | TAKEAWAY
  const [tableId, setTableId] = useState(initialTableId)
  const [customerName, setCustomerName] = useState('')
  const [orderNotes, setOrderNotes] = useState('')

  // Catalog & tables state
  const [tables, setTables] = useState([])
  const [menuCatalog, setMenuCatalog] = useState(DEFAULT_POS_MENU)
  const [selectedCategory, setSelectedCategory] = useState('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [cart, setCart] = useState({}) // { [menuItemId]: { id, name, price, quantity, notes } }

  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // Sync initialTableId when modal opens
  useEffect(() => {
    if (initialTableId) {
      setTableId(initialTableId)
      setOrderType('DINE_IN')
    }
  }, [initialTableId, isOpen])

  // Fetch tables and menu catalog on open
  const loadData = useCallback(async () => {
    if (!branchId || !isOpen) return
    setLoading(true)
    setError('')
    try {
      const [tableRes, menuRes] = await Promise.all([
        floorApi.tables(branchId).catch(() => []),
        menuApi.list().catch(() => null),
      ])
      setTables(Array.isArray(tableRes) ? tableRes : [])

      if (menuRes?.categories && Array.isArray(menuRes.categories) && menuRes.categories.length > 0) {
        setMenuCatalog(menuRes.categories)
      } else if (Array.isArray(menuRes) && menuRes.length > 0) {
        setMenuCatalog(menuRes)
      } else {
        setMenuCatalog(DEFAULT_POS_MENU)
      }
    } catch (err) {
      setError(errorText(err, 'Failed to load restaurant menu and tables.'))
    } finally {
      setLoading(false)
    }
  }, [branchId, isOpen])

  useEffect(() => {
    if (isOpen) {
      loadData()
    } else {
      // Reset state when closed
      setCart({})
      setError('')
      setSuccessMsg('')
      setSearchQuery('')
    }
  }, [isOpen, loadData])

  // Flattened items list
  const allMenuItems = useMemo(() => {
    const list = []
    menuCatalog.forEach((cat) => {
      const catName = cat.name || cat.category || 'Specialties'
      const items = cat.items || []
      items.forEach((item) => {
        list.push({
          ...item,
          categoryName: catName,
        })
      })
    })
    return list
  }, [menuCatalog])

  // Categories list
  const categories = useMemo(() => {
    const cats = ['ALL']
    menuCatalog.forEach((c) => {
      const name = c.name || c.category
      if (name && !cats.includes(name)) cats.push(name)
    })
    return cats
  }, [menuCatalog])

  // Filtered menu items
  const filteredItems = useMemo(() => {
    return allMenuItems.filter((item) => {
      const matchCat = selectedCategory === 'ALL' || item.categoryName === selectedCategory
      const query = searchQuery.trim().toLowerCase()
      const matchSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        (item.description && item.description.toLowerCase().includes(query))
      return matchCat && matchSearch
    })
  }, [allMenuItems, selectedCategory, searchQuery])

  // Cart operations
  const updateQuantity = (item, delta) => {
    setCart((prev) => {
      const current = prev[item.id]
      const newQty = (current ? current.quantity : 0) + delta
      if (newQty <= 0) {
        const copy = { ...prev }
        delete copy[item.id]
        return copy
      }
      return {
        ...prev,
        [item.id]: {
          id: item.id,
          name: item.name,
          price: Number(item.price),
          quantity: newQty,
          notes: current?.notes || '',
        },
      }
    })
  }

  const setItemNotes = (itemId, note) => {
    setCart((prev) => {
      if (!prev[itemId]) return prev
      return {
        ...prev,
        [itemId]: { ...prev[itemId], notes: note },
      }
    })
  }

  const cartList = Object.values(cart)
  const subtotal = cartList.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const tax = subtotal * 0.05
  const total = subtotal + tax

  // Submit order
  const handlePlaceOrder = async (e) => {
    if (e) e.preventDefault()
    setError('')
    setSuccessMsg('')

    if (cartList.length === 0) {
      setError('Please add at least one menu item to the order.')
      return
    }

    if (orderType === 'DINE_IN' && !tableId) {
      setError('Please select a dining table for dine-in orders.')
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        tableId: orderType === 'DINE_IN' ? tableId : null,
        items: cartList.map((item) => ({
          menuItemId: item.id,
          quantity: item.quantity,
          notes: item.notes ? item.notes.trim() : undefined,
        })),
        notes: [
          customerName ? `Customer: ${customerName.trim()}` : null,
          orderNotes ? orderNotes.trim() : null,
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
      }

      const res = await ordersApi.create(branchId, payload)
      const createdOrder = res?.data || res

      // If dine-in, mark table as OCCUPIED
      if (orderType === 'DINE_IN' && tableId) {
        await floorApi.setTableStatus(branchId, tableId, 'OCCUPIED').catch(() => null)
      }

      setSuccessMsg(`Order placed successfully! Order #${String(createdOrder?.id || '').slice(0, 8).toUpperCase()}`)

      if (onSuccess) {
        onSuccess(createdOrder)
      }

      setTimeout(() => {
        onClose()
      }, 1000)
    } catch (err) {
      setError(errorText(err, 'Could not create order. Please verify table and item availability.'))
    } finally {
      setSubmitting(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative flex flex-col w-full max-w-5xl max-h-[92vh] bg-[#F3F7F3] border border-[#166534]/30 rounded-2xl shadow-2xl overflow-hidden text-[#24352A]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#D7E2D9] bg-[#F3F7F3]">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-[#DCFCE7]/15 border border-[#166534]/30 text-[#166534]">
              <Sparkles size={18} />
            </div>
            <div>
              <h2 className="font-serif text-lg sm:text-xl font-bold text-[#24352A] flex items-center gap-2">
                Create New Order
                <span className="text-xs font-normal font-sans text-[#166534] bg-[#DCFCE7]/10 border border-[#166534]/30 px-2 py-0.5 rounded-full">
                  Staff Terminal
                </span>
              </h2>
              <p className="text-xs text-[#52665A]">
                Quick dining table ticketing & counter takeaway order generator
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-[#52665A] hover:text-[#24352A] hover:bg-[#E8F0E9] transition"
            title="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Alerts */}
        {error && (
          <div className="mx-5 mt-3 p-3 rounded-xl border border-rose-500/40 bg-rose-100 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {successMsg && (
          <div className="mx-5 mt-3 p-3 rounded-xl border border-emerald-500/40 bg-emerald-100 text-emerald-800 text-xs flex items-center gap-2">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Top Control Bar: Type & Table Selection */}
        <div className="px-5 py-3 border-b border-[#D7E2D9] bg-[#F3F7F3] flex flex-wrap items-center gap-4 text-xs">
          {/* Order Type Chips */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#E8F0E9] border border-[#D7E2D9]">
            <button
              type="button"
              onClick={() => setOrderType('DINE_IN')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                orderType === 'DINE_IN'
                  ? 'bg-[#166534] text-white shadow-sm'
                  : 'text-[#52665A] hover:text-[#24352A]'
              }`}
            >
              <Utensils size={14} />
              <span>Dine-In Table</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOrderType('TAKEAWAY')
                setTableId('')
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                orderType === 'TAKEAWAY'
                  ? 'bg-[#166534] text-white shadow-sm'
                  : 'text-[#52665A] hover:text-[#24352A]'
              }`}
            >
              <ShoppingBag size={14} />
              <span>Takeaway / Counter</span>
            </button>
          </div>

          {/* Table Selector (If Dine-In) */}
          {orderType === 'DINE_IN' && (
            <div className="flex items-center gap-2 min-w-[200px]">
              <label htmlFor="table-select" className="text-[#52665A] font-medium">Table:</label>
              <select
                id="table-select"
                value={tableId}
                onChange={(e) => setTableId(e.target.value)}
                className="flex-1 rounded-lg border border-[#D7E2D9] bg-[#F3F7F3] px-3 py-1.5 text-xs text-[#24352A] outline-none focus:border-[#166534]"
              >
                <option value="">-- Choose Dining Table --</option>
                {tables.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label} ({t.capacity} seats) · {t.status}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Customer / Guest Name */}
          <div className="flex items-center gap-2 flex-1 min-w-[180px]">
            <label htmlFor="customer-input" className="text-[#52665A] font-medium">Guest:</label>
            <input
              id="customer-input"
              type="text"
              placeholder="Guest Name / Mobile (Optional)"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="flex-1 rounded-lg border border-[#D7E2D9] bg-[#F3F7F3] px-3 py-1.5 text-xs text-[#24352A] placeholder-neutral-500 outline-none focus:border-[#166534]"
            />
          </div>
        </div>

        {/* Main Content: 2-Columns */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-hidden min-h-0">
          {/* Left Column: Menu Catalog Explorer (7 cols) */}
          <div className="md:col-span-7 flex flex-col border-b md:border-b-0 md:border-r border-[#D7E2D9] overflow-hidden min-h-[320px]">
            {/* Search and Category Filter */}
            <div className="p-3 border-b border-[#D7E2D9] bg-[#F3F7F3] space-y-2">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-2.5 text-[#52665A]" />
                <input
                  type="text"
                  placeholder="Search dosas, starters, drinks..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-[#D7E2D9] bg-[#F3F7F3] pl-8 pr-3 py-1.5 text-xs text-[#24352A] placeholder-neutral-500 outline-none focus:border-[#166534]"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-2 text-[#52665A] hover:text-[#24352A]"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-[11px]">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`whitespace-nowrap px-2.5 py-1 rounded-lg font-medium transition ${
                      selectedCategory === cat
                        ? 'bg-[#DCFCE7]/20 text-[#166534] border border-[#166534]/50 font-bold'
                        : 'border border-[#D7E2D9] bg-[#E8F0E9] text-[#52665A] hover:bg-[#E8F0E9] hover:text-[#24352A]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Dishes Grid */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {loading && (
                <div className="py-12 text-center text-xs text-[#52665A] space-y-2">
                  <RefreshCw size={18} className="mx-auto animate-spin text-[#166534]" />
                  <p>Loading dishes…</p>
                </div>
              )}

              {!loading && filteredItems.length === 0 && (
                <p className="py-10 text-center text-xs text-[#52665A]">
                  No dishes found matching your query.
                </p>
              )}

              {!loading &&
                filteredItems.map((dish) => {
                  const qty = cart[dish.id]?.quantity || 0
                  return (
                    <div
                      key={dish.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-[#D7E2D9] bg-[#F3F7F3] hover:border-[#166534]/30 transition"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-xs text-[#24352A] truncate">
                            {dish.name}
                          </span>
                          <span className="text-[10px] text-[#52665A] uppercase font-mono">
                            {dish.categoryName}
                          </span>
                        </div>
                        {dish.description && (
                          <p className="text-[11px] text-[#52665A] truncate mt-0.5">
                            {dish.description}
                          </p>
                        )}
                        <p className="text-xs font-bold text-[#166534] mt-0.5">
                          ₹{money(dish.price)}
                        </p>
                      </div>

                      {/* Add / Stepper */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {qty > 0 ? (
                          <div className="flex items-center gap-1.5 bg-[#E8F0E9] border border-[#166534]/40 rounded-lg p-0.5">
                            <button
                              onClick={() => updateQuantity(dish, -1)}
                              className="p-1 rounded text-[#52665A] hover:text-[#24352A] hover:bg-[#E8F0E9]"
                            >
                              <Minus size={12} />
                            </button>
                            <span className="text-xs font-bold px-1 text-[#166534] min-w-[16px] text-center">
                              {qty}
                            </span>
                            <button
                              onClick={() => updateQuantity(dish, 1)}
                              className="p-1 rounded text-[#52665A] hover:text-[#24352A] hover:bg-[#E8F0E9]"
                            >
                              <Plus size={12} />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => updateQuantity(dish, 1)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#166534]/40 bg-[#166534]/10 text-xs font-bold text-[#166534] hover:bg-[#14532D] hover:text-white transition"
                          >
                            <Plus size={12} />
                            <span>Add</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
            </div>
          </div>

          {/* Right Column: Order Summary & Cart (5 cols) */}
          <div className="md:col-span-5 flex flex-col bg-[#F3F7F3] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#D7E2D9] bg-[#F3F7F3] flex items-center justify-between">
              <span className="font-semibold text-xs text-[#24352A]">Order Summary</span>
              <span className="text-xs text-[#52665A]">
                {cartList.reduce((s, i) => s + i.quantity, 0)} items
              </span>
            </div>

            {/* Cart Items List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {cartList.length === 0 ? (
                <div className="py-16 text-center text-xs text-[#52665A] space-y-2">
                  <Utensils size={24} className="mx-auto text-[#52665A]" />
                  <p>Cart is empty</p>
                  <p className="text-[11px] text-[#52665A]">
                    Add dishes from the menu catalog on the left.
                  </p>
                </div>
              ) : (
                cartList.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl border border-[#D7E2D9] bg-[#F3F7F3] space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#24352A]">{item.name}</span>
                      <span className="font-bold text-[#166534]">
                        ₹{money(item.price * item.quantity)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[#52665A]">
                      <span>
                        {item.quantity} × ₹{money(item.price)}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => updateQuantity(item, -1)}
                          className="p-1 rounded text-[#52665A] hover:text-[#24352A] bg-[#E8F0E9]"
                        >
                          <Minus size={11} />
                        </button>
                        <span className="text-xs font-bold text-[#24352A] px-1">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item, 1)}
                          className="p-1 rounded text-[#52665A] hover:text-[#24352A] bg-[#E8F0E9]"
                        >
                          <Plus size={11} />
                        </button>
                        <button
                          onClick={() => updateQuantity(item, -item.quantity)}
                          className="p-1 ml-1 rounded text-rose-800 hover:text-rose-800 hover:bg-rose-100"
                          title="Remove item"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>

                    {/* Item customization note */}
                    <input
                      type="text"
                      placeholder="Special note (e.g. less spicy, extra raita)"
                      value={item.notes}
                      onChange={(e) => setItemNotes(item.id, e.target.value)}
                      className="w-full text-[11px] rounded bg-[#E8F0E9] border border-[#D7E2D9] px-2 py-1 text-[#52665A] placeholder-neutral-600 outline-none focus:border-[#166534]/40"
                    />
                  </div>
                ))
              )}
            </div>

            {/* Cart Billing & Footer */}
            <div className="p-4 border-t border-[#D7E2D9] bg-[#F3F7F3] space-y-2 text-xs">
              <div className="space-y-1 text-[#52665A]">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span className="text-[#24352A] font-medium">₹{money(subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>GST (5%):</span>
                  <span className="text-[#24352A] font-medium">₹{money(tax)}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-[#D7E2D9] text-sm font-bold text-[#166534]">
                  <span>Grand Total:</span>
                  <span>₹{money(total)}</span>
                </div>
              </div>

              {/* General Order Notes */}
              <input
                type="text"
                placeholder="Order remarks (e.g. priority ticket)..."
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                className="w-full text-xs rounded-lg border border-[#D7E2D9] bg-[#F3F7F3] px-2.5 py-1.5 text-[#24352A] placeholder-neutral-500 outline-none focus:border-[#166534]"
              />

              {/* Action Buttons */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 rounded-xl border border-[#D7E2D9] text-[#52665A] hover:bg-[#E8F0E9] font-semibold transition text-xs"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handlePlaceOrder}
                  disabled={submitting || cartList.length === 0}
                  className="flex-2 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#166534] to-[#166534] text-white font-bold text-xs shadow-lg shadow-[#166534]/20 hover:brightness-110 disabled:opacity-40 transition"
                >
                  {submitting ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      <span>Sending to Kitchen…</span>
                    </>
                  ) : (
                    <>
                      <Utensils size={14} />
                      <span>Confirm & Place Order</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
