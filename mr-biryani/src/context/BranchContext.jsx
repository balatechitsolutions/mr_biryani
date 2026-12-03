import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import BRAND from '../config/brand'
import { ApiError } from '../api/client'
import { branchApi } from '../api/staff'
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

export function BranchProvider({ children }) {
  const { status, user, isStaff } = useAuth()
  const [branches, setBranches] = useState([])
  const [accessibleBranches, setAccessibleBranches] = useState([])
  const [loadedScope, setLoadedScope] = useState(null)
  const requestVersion = useRef(0)
  const [branchId, setBranchId] = useState(() => readPersistedBranchId())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [branchNotice, setBranchNotice] = useState('')
  const [branchVersion, setBranchVersion] = useState(0)

  const staffScope = status === 'authenticated' && isStaff
  const scope = staffScope ? user?.id : status

  const applyAccessibleBranches = useCallback((permitted) => {
    setAccessibleBranches(permitted)
    setLoadedScope(scope)
    setBranchId((current) => {
      const persisted = current || readPersistedBranchId()
      const valid = permitted.find((branch) => branch.id === persisted)?.id ?? permitted[0]?.id ?? ''
      persistBranchId(valid)
      if (valid && !getCartBranch()) setCartBranch(valid)
      return valid
    })
  }, [scope])

  const refreshBranches = useCallback(async () => {
    const version = ++requestVersion.current
    setLoading(true)
    setError('')
    try {
      const [raw, access] = await Promise.all([
        branchApi.list(),
        staffScope ? branchApi.accessible() : Promise.resolve(null),
      ])
      if (version !== requestVersion.current) return
      const list = Array.isArray(raw) ? raw.map(enrichBranch) : []
      setBranches(list)
      applyAccessibleBranches(access ? access.map(enrichBranch) : list)
    } catch (err) {
      if (version !== requestVersion.current) return
      setBranches([])
      applyAccessibleBranches([])
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not load physical shop locations from the server.'
      )
    } finally {
      if (version === requestVersion.current) setLoading(false)
    }
  }, [staffScope, applyAccessibleBranches])

  useEffect(() => {
    if (status === 'loading') return
    let active = true
    Promise.resolve().then(() => {
      if (active) refreshBranches()
    })
    return () => {
      active = false
      requestVersion.current += 1
    }
  }, [status, refreshBranches])

  const visibleBranches = useMemo(
    () => loadedScope === scope ? accessibleBranches : [],
    [loadedScope, scope, accessibleBranches]
  )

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
    async (deniedId) => {
      if (!deniedId || !staffScope) return
      const version = requestVersion.current
      try {
        const allowed = await branchApi.accessible()
        if (version !== requestVersion.current) return
        const branch = allowed.find((item) => item.id === deniedId)
        const previous = visibleBranches.find((item) => item.id === deniedId)
        if (branch && previous && branch.permissions.join() === previous.permissions.join()) return
        applyAccessibleBranches(allowed.map(enrichBranch))
        if (!branch) setError('Your outlet access has changed.')
      } catch {
        // Retain the existing selection when the access check itself is unavailable.
      }
    },
    [staffScope, visibleBranches, applyAccessibleBranches]
  )

  const selectedBranch = visibleBranches.find((b) => b.id === branchId) || null

  const value = useMemo(
    () => ({
      branches,
      accessibleBranches: visibleBranches,
      branchId: selectedBranch?.id || '',
      selectedBranch,
      hasMultipleBranches: visibleBranches.length > 1,
      loading: loading || loadedScope !== scope,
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
      selectedBranch,
      loading,
      loadedScope,
      scope,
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
