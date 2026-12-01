import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import BRAND from '../config/brand'
import { ApiError } from '../api/client'
import { branchApi, floorApi, managerApi, ordersApi, receptionApi } from '../api/staff'
import { useAuth } from '../auth/AuthContext'
import { clearCart, getCartBranch, setCartBranch } from '../utils/cart'

const BranchContext = createContext(null)

const normalizeKey = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')

const readPersistedBranchId = () => {
  try {
    return localStorage.getItem(BRAND.storage.branchKey) || ''
  } catch {
    return ''
  }
}

const persistBranchId = (branchId) => {
  try {
    if (branchId) localStorage.setItem(BRAND.storage.branchKey, branchId)
    else localStorage.removeItem(BRAND.storage.branchKey)
  } catch {
    // Ignore storage quota or private mode failures.
  }
}

function enrichBranch(branch) {
  const details = (BRAND.branchesFallback || []).find(
    (entry) =>
      normalizeKey(entry.id) === normalizeKey(branch.code) ||
      normalizeKey(entry.name) === normalizeKey(branch.name) ||
      normalizeKey(branch.name).includes(normalizeKey(entry.id))
  )
  return details ? { ...details, ...branch } : branch
}

async function probeStaffBranchAccess(branchList, hasPermission) {
  const probeFn = hasPermission('tables.read')
    ? (id) => floorApi.tables(id)
    : hasPermission('orders.read')
      ? (id) => ordersApi.list(id)
      : hasPermission('billing.read')
        ? (id) => ordersApi.bills(id)
        : hasPermission('reservations.read')
          ? (id) => receptionApi.day(id, new Date().toISOString().slice(0, 10))
          : hasPermission('inventory.read')
            ? (id) => managerApi.inventory(id)
            : hasPermission('expenses.read')
              ? (id) => managerApi.expenses(id)
              : null

  if (!probeFn) return branchList

  const checks = await Promise.all(
    branchList.map(async (branch) => {
      try {
        await probeFn(branch.id)
        return { branch, allowed: true, networkError: false }
      } catch (err) {
        if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
          return { branch, allowed: false, networkError: false }
        }
        return { branch, allowed: true, networkError: true }
      }
    })
  )

  const allowed = checks.filter((c) => c.allowed).map((c) => c.branch)
  return allowed.length > 0 ? allowed : branchList
}

export function BranchProvider({ children }) {
  const { status, user, isStaff, hasPermission } = useAuth()
  const [branches, setBranches] = useState([])
  const [accessibleBranches, setAccessibleBranches] = useState([])
  const [deniedBranchIds, setDeniedBranchIds] = useState([])
  const [branchId, setBranchId] = useState(() => readPersistedBranchId())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [branchNotice, setBranchNotice] = useState('')
  const [branchVersion, setBranchVersion] = useState(0)

  const isGlobalAdmin = hasPermission('roles.manage') || hasPermission('users.manage')

  const refreshBranches = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const raw = await branchApi.list()
      const list = Array.isArray(raw) ? raw.map(enrichBranch) : []
      setBranches(list)

      let permitted = list
      if (status === 'authenticated' && isStaff && !isGlobalAdmin && list.length > 1) {
        permitted = await probeStaffBranchAccess(list, hasPermission)
      }
      setAccessibleBranches(permitted)
      setDeniedBranchIds([])

      setBranchId((current) => {
        const persisted = current || readPersistedBranchId()
        const valid =
          permitted.length === 1
            ? permitted[0].id
            : permitted.some((b) => b.id === persisted)
              ? persisted
              : permitted[0]?.id || ''
        persistBranchId(valid)
        if (valid && !getCartBranch()) {
          setCartBranch(valid)
        }
        return valid
      })
    } catch (err) {
      setBranches([])
      setAccessibleBranches([])
      setBranchId('')
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not load physical shop locations from the server.'
      )
    } finally {
      setLoading(false)
    }
  }, [status, isStaff, isGlobalAdmin, hasPermission])

  useEffect(() => {
    if (status === 'loading') return
    let active = true
    Promise.resolve().then(() => {
      if (active) refreshBranches()
    })
    return () => {
      active = false
    }
  }, [status, user?.id, refreshBranches])

  const visibleBranches = useMemo(() => {
    const filtered = accessibleBranches.filter((b) => !deniedBranchIds.includes(b.id))
    return filtered.length > 0 ? filtered : accessibleBranches
  }, [accessibleBranches, deniedBranchIds])

  const selectBranch = useCallback(
    (nextId, { silent = false } = {}) => {
      if (!nextId) return
      const exists = visibleBranches.some((b) => b.id === nextId)
      if (!exists) return

      setBranchId((prev) => {
        if (prev === nextId) return prev
        const cartBranch = getCartBranch()
        if (prev || (cartBranch && cartBranch !== nextId)) {
          clearCart()
          if (!silent && prev) {
            const target = visibleBranches.find((b) => b.id === nextId)
            setBranchNotice(
              target
                ? `Switched physical shop to ${target.name}. Cart and shop data refreshed.`
                : 'Switched physical shop.'
            )
          }
        }
        setCartBranch(nextId)
        persistBranchId(nextId)
        setBranchVersion((v) => v + 1)
        return nextId
      })
    },
    [visibleBranches]
  )

  const reportBranchDenied = useCallback(
    (deniedId) => {
      if (!deniedId) return
      setDeniedBranchIds((prev) => (prev.includes(deniedId) ? prev : [...prev, deniedId]))
      const fallback = accessibleBranches.find((b) => b.id !== deniedId && !deniedBranchIds.includes(b.id))
      if (fallback) {
        selectBranch(fallback.id, { silent: true })
        setError(`You are not assigned to the selected shop. Switched to ${fallback.name}.`)
      } else {
        setError('You do not have access to this physical shop.')
      }
    },
    [accessibleBranches, deniedBranchIds, selectBranch]
  )

  const selectedBranch = useMemo(
    () => visibleBranches.find((b) => b.id === branchId) || branches.find((b) => b.id === branchId) || null,
    [visibleBranches, branches, branchId]
  )

  const value = useMemo(
    () => ({
      branches,
      accessibleBranches: visibleBranches,
      branchId,
      selectedBranch,
      hasMultipleBranches: visibleBranches.length > 1,
      loading,
      error,
      branchNotice,
      clearBranchNotice: () => setBranchNotice(''),
      branchVersion,
      selectBranch,
      refreshBranches,
      reportBranchDenied,
    }),
    [
      branches,
      visibleBranches,
      branchId,
      selectedBranch,
      loading,
      error,
      branchNotice,
      branchVersion,
      selectBranch,
      refreshBranches,
      reportBranchDenied,
    ]
  )

  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useBranchContext() {
  const ctx = useContext(BranchContext)
  if (!ctx) throw new Error('useBranchContext must be used inside BranchProvider')
  return ctx
}
