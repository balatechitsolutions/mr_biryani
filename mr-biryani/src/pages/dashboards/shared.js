import BRAND from '../../config/brand'
import { ApiError } from '../../api/client'
import { useBranchContext } from '../../context/BranchContext'

// Shared helpers for the role dashboards (no components here; see ui.jsx).
// Each dashboard calls only the APIs its role may use; the server checks every request again.

export const today = () => new Date().toISOString().slice(0, 10)
export const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
export const money = (v) => Number(v ?? 0).toFixed(2)
export const errorText = (err, fallback) => (err instanceof ApiError ? err.message : fallback)
export const shortId = (id) => `#${String(id).slice(0, 8).toUpperCase()}`
export const timeOf = (iso) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

export const card = BRAND.theme.card
export const button = BRAND.theme.buttonPrimary
export const ghost = BRAND.theme.buttonGhost
export const field = BRAND.theme.field

// Order flow used by the kitchen and floor staff. Note: COMPLETED is NOT a kitchen action;
// orders are completed only upon payment settlement at the Cashier till.
export const ORDER_NEXT = {
  PLACED: { to: 'ACCEPTED', label: 'Accept' },
  ACCEPTED: { to: 'PREPARING', label: 'Start preparing' },
  PREPARING: { to: 'READY', label: 'Mark ready' },
  READY: { to: 'SERVED', label: 'Mark served' },
}

export const TABLE_STATUSES = ['AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING']

export const DEFAULT_POS_MENU = (BRAND.defaultMenu || []).map(({ name, items }) => ({
  category: name,
  items: items.map((item) => ({ ...item, category: name })),
}))

export function useBranch() {
  return useBranchContext()
}
