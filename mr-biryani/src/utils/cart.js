import BRAND from '../config/brand'

const CART_KEY = BRAND.storage.cartKey
const CART_BRANCH_KEY = `${CART_KEY}-branch`

export const getCartBranch = () => {
  try {
    return localStorage.getItem(CART_BRANCH_KEY) || ''
  } catch {
    return ''
  }
}

export const setCartBranch = (branchId) => {
  try {
    if (branchId) localStorage.setItem(CART_BRANCH_KEY, branchId)
    else localStorage.removeItem(CART_BRANCH_KEY)
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

export const getCart = () => {
  try {
    const raw = localStorage.getItem(CART_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export const saveCart = (cart) => {
  localStorage.setItem(CART_KEY, JSON.stringify(cart))
  window.dispatchEvent(new Event('cart-updated'))
}

export const clearCart = () => {
  saveCart([])
}

export const addToCart = (item, branchId) => {
  const existingBranch = getCartBranch()
  let cart = getCart()

  if (branchId && existingBranch && existingBranch !== branchId && cart.length > 0) {
    cart = []
  }
  if (branchId) {
    setCartBranch(branchId)
  }

  const found = cart.find((x) => x.id === item.id)

  const updated = found
    ? cart.map((x) =>
        x.id === item.id ? { ...x, quantity: x.quantity + 1 } : x
      )
    : [...cart, { ...item, quantity: 1 }]

  saveCart(updated)
  return updated
}
