import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck, RotateCcw, Check, AlertCircle, CheckCircle2, ArrowLeft, Lock } from 'lucide-react'
import { ApiError } from '../api/client'
import { adminApi } from '../api/staff'
import { useAuth } from '../auth/AuthContext'

const ADMIN_REQUIRED = new Set(['roles.manage', 'roles.permissions.update', 'users.manage', 'permissions.manage'])

const ADMIN_ONLY = new Set([
  'users.manage', 'roles.manage', 'roles.permissions.update', 'permissions.manage',
  'settings.manage', 'integrations.manage', 'security.manage',
  'chat.knowledge.read', 'chat.knowledge.manage', 'chat.knowledge.publish'
])

const CUSTOMER_MODULE = new Set([
  'customer.profile.read_own', 'customer.profile.update_own',
  'orders.create_own', 'orders.read_own', 'orders.track_own',
  'reservations.manage_own', 'bills.read_own', 'payments.pay_own', 'recommendations.read'
])

// These catalogue entries have no independent server-side action or access check.
const RESERVED_PERMISSIONS = new Set([
  'billing.reprint', 'billing.split', 'bills.read_own',
  'customer.profile.read_own', 'customer.profile.update_own',
  'discounts.apply', 'discounts.approve', 'floor.read', 'floor.supervise',
  'integrations.manage', 'inventory.purchase.manage', 'kitchen.orders.coordinate',
  'orders.cancel.approve', 'orders.send_to_kitchen', 'orders.track_own',
  'payments.pay_own', 'payments.read', 'payments.reconcile',
  'profile.read_own', 'profile.update_own', 'recommendations.read',
  'reports.export', 'reports.inventory.read', 'reports.revenue.read',
  'reports.staff_performance.read', 'reservations.update', 'security.manage',
  'service.status.read', 'service.status.update', 'settings.manage',
  'staff.assign_responsibility', 'tables.transfer',
])

const ACTION_LABELS = {
  'orders.read': 'View outlet orders',
  'orders.update': 'Change order status',
  'orders.create': 'Create outlet orders',
  'orders.cancel': 'Cancel outlet orders',
  'tables.read': 'View outlet tables',
  'tables.allocate': 'Manage outlet tables',
  'staff.read': 'View outlet staff',
  'staff.update': 'Change staff roles at an outlet',
  'staff.create': 'Create staff accounts',
  'staff.disable': 'Remove staff access from an outlet',
  'reports.sales.read': 'View outlet sales reports',
  'menu.read': 'Show menu features in staff screens',
}

const card = 'rounded-2xl border border-white/10 bg-[#111010] p-5 shadow-lg'

export default function Admin() {
  const { refreshPermissions, hasPermission } = useAuth()
  const [roles, setRoles] = useState([])
  const [catalogue, setCatalogue] = useState([])
  const [selected, setSelected] = useState(null)
  const [draft, setDraft] = useState(new Set())
  const [filter, setFilter] = useState('')
  const [showReserved, setShowReserved] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const canEdit = hasPermission('roles.permissions.update')

  const loadData = useCallback(async () => {
    setError('')
    try {
      const [r, p] = await Promise.all([adminApi.roles(), adminApi.permissions()])
      const roleList = Array.isArray(r) ? r : []
      setRoles(roleList)
      setCatalogue(Array.isArray(p) ? p : [])
      if (roleList.length > 0) {
        setSelected(roleList[0].code)
        setDraft(new Set(roleList[0].permissions || []))
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load roles and permissions.')
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData()
  }, [loadData])

  const role = useMemo(() => roles.find((r) => r.code === selected), [roles, selected])

  const selectRole = (code) => {
    if (busy || code === selected) return
    if (dirty && !window.confirm('Discard unsaved permission changes?')) return
    setFilter('')
    const target = roles.find((r) => r.code === code)
    setSelected(code)
    setDraft(new Set(target?.permissions || []))
    setNotice('')
    setError('')
  }

  // Permission eligibility check per role
  const isKeyEligible = useCallback((key, roleCode) => {
    if (!roleCode) return false
    if (roleCode === 'ADMIN') return !CUSTOMER_MODULE.has(key)
    if (roleCode === 'CUSTOMER') {
      return CUSTOMER_MODULE.has(key) || key === 'menu.read'
    }
    // Staff roles: cannot have Admin-only keys or Customer self-service keys
    if (ADMIN_ONLY.has(key)) return false
    if (CUSTOMER_MODULE.has(key)) return false
    return true
  }, [])

  const isKeyLocked = useCallback((key, roleCode) => {
    if (roleCode === 'ADMIN' && ADMIN_REQUIRED.has(key)) return true
    return false
  }, [])

  const groups = useMemo(() => {
    const byModule = {}
    const query = filter.trim().toLowerCase()
    for (const p of catalogue) {
      if (!showReserved && RESERVED_PERMISSIONS.has(p.key)) continue
      const searchable = [p.key, p.module, ACTION_LABELS[p.key], p.description].join(' ').toLowerCase()
      if (query && !searchable.includes(query)) {
        continue
      }
      ;(byModule[p.module] ??= []).push(p)
    }
    return Object.entries(byModule).sort(([a], [b]) => a.localeCompare(b))
  }, [catalogue, filter, showReserved])

  const toggle = (key) => {
    if (busy || !canEdit || isKeyLocked(key, selected)) return
    if (!isKeyEligible(key, selected)) return

    setDraft((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const discardChanges = () => {
    setDraft(new Set(role.permissions))
    setNotice('')
    setError('')
  }

  const save = async () => {
    if (!selected || !role || !canEdit || busy || !canSave) return
    const cleanup = invalidKeys.length ? `\n\nRemove incompatible saved permissions: ${invalidKeys.join(', ')}.` : ''
    if (!window.confirm(`Apply these permissions to everyone with the ${role.name} role?${cleanup}`)) return
    setError('')
    setNotice('')
    setBusy(true)

    try {
      const response = await adminApi.updateRolePermissions(selected, eligibleKeys)
      const updatedKeys = response?.permissions
      if (!Array.isArray(updatedKeys)) {
        throw new Error('The server did not confirm which permissions were saved. Reload to check the saved settings.')
      }

      setRoles((current) =>
        current.map((r) => (r.code === selected ? { ...r, permissions: updatedKeys } : r))
      )
      setDraft(new Set(updatedKeys))
      setNotice(`Saved for ${role.name}. The server applies these permissions on the next protected request.`)

      // Refresh current user permissions in case admin's own permissions changed
      if (refreshPermissions) {
        await refreshPermissions().catch(() => {})
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The permissions could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  const rolePermissions = role?.permissions || []
  const eligibleKeys = [...draft].filter((key) => isKeyEligible(key, selected))
  const invalidKeys = [...draft].filter((key) => !isKeyEligible(key, selected))
  const dirty = Boolean(
    role && (draft.size !== rolePermissions.length || rolePermissions.some((p) => !draft.has(p)))
  )

  const canSave = dirty || invalidKeys.length > 0

  return (
    <main className="min-h-screen bg-[#080808] px-4 py-10 text-white sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#D4A63A]" />
              <p className="text-xs font-bold uppercase tracking-[2px] text-[#D4A63A]">Access Control & Governance</p>
            </div>
            <h1 className="mt-1 font-serif text-3xl font-bold sm:text-4xl">
              Role & <span className="text-[#D4A63A]">Permissions Console</span>
            </h1>
            <p className="mt-1 text-xs text-neutral-400">
              Choose a role, check the actions it can perform, then click Save changes. These settings apply to everyone with that role.
            </p>
          </div>

          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-neutral-200 transition hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft size={14} />
            <span>Back to Admin console</span>
          </Link>
        </div>

        <div className={card}>
          <p className="text-sm"><strong>Change one person’s role</strong> in <Link to="/dashboard" className="text-[#E0B246] underline">Admin console</Link> → Outlets → Open outlet → Staff &amp; Approvals. For manager access, go to Managers → Edit outlet assignments.</p>
          {!canEdit && <p className="mt-2 text-sm text-neutral-400">Your account can view role permissions.</p>}
        </div>

        {/* Notices & Errors */}
        {error && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-950/20 p-4 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
            <div>
              <p className="font-bold">Roles and permissions error</p>
              <p className="mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {notice && (
          <div role="status" className="flex items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-4 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
            <p className="font-medium">{notice}</p>
          </div>
        )}

        {/* Main Grid: Left = Roles, Right = Permissions Matrix */}
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          {/* Roles Selector Sidebar */}
          <aside className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-400">Restaurant Roles</h2>
              <span className="text-xs text-neutral-500">{roles.length} roles</span>
            </div>

            <div className="space-y-1.5">
              {roles.map((r) => {
                const isCurrent = selected === r.code
                const count = (r.permissions || []).length
                return (
                  <button
                    key={r.code}
                    type="button"
                    aria-pressed={isCurrent}
                    disabled={busy}
                    onClick={() => selectRole(r.code)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left transition ${
                      isCurrent
                        ? 'border-[#D4A63A] bg-gradient-to-r from-[#D4A63A]/15 to-[#D4A63A]/5 text-white font-bold shadow-md shadow-[#D4A63A]/10'
                        : 'border-white/10 bg-[#111010] text-neutral-300 hover:border-white/20 hover:text-white'
                    }`}
                  >
                    <div>
                      <p className="text-sm">{r.name}</p>
                      <p className="text-[11px] font-mono text-neutral-400">{r.code}</p>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      isCurrent ? 'bg-[#D4A63A] text-black' : 'bg-white/10 text-neutral-300'
                    }`}>
                      {count}
                    </span>
                  </button>
                )
              })}
            </div>
          </aside>

          {/* Permissions Matrix */}
          {role ? (
            <section className="space-y-5">
              {/* Role Action Bar */}
              <div className={`${card} flex flex-wrap items-center justify-between gap-4`}>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-bold text-white">{role.name}</h2>
                    <span className="rounded-full border border-[#D4A63A]/40 bg-[#D4A63A]/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#E0B246]">
                      {role.code}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-neutral-400">
                    <span className="font-bold text-[#E0B246]">{draft.size}</span> of {catalogue.length} total permissions enabled
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={discardChanges}
                    disabled={!dirty || busy}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-neutral-300 disabled:opacity-40"
                  >
                    <RotateCcw size={13} />
                    <span>Discard edits</span>
                  </button>

                  <button
                    type="button"
                    onClick={save}
                    disabled={!canEdit || !canSave || busy}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E0B246] to-[#C39327] px-4 py-2 text-xs font-bold text-black shadow-lg shadow-[#D4A63A]/20 transition hover:brightness-110 active:scale-95 disabled:opacity-40"
                  >
                    <Check size={14} className="stroke-[3]" />
                    <span>{busy ? 'Saving Changes…' : 'Save Changes'}</span>
                  </button>
                </div>
              </div>

              {/* Search filter input */}
              <input
                className="w-full rounded-xl border border-white/10 bg-[#100f0e] px-4 py-2.5 text-xs text-white placeholder-neutral-500 outline-none focus:border-[#D4A63A] transition"
                placeholder="Search permission keys or module (e.g. orders, reservations, billing, tables)..."
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                aria-label="Filter permission keys"
              />

              <label className="flex items-center gap-2 text-sm text-neutral-300">
                <input type="checkbox" checked={showReserved} onChange={(event) => setShowReserved(event.target.checked)} />
                Show permissions without a server-side action
              </label>
              {invalidKeys.length > 0 && (
                <p className="text-sm text-amber-300">
                  {role.name} has incompatible permissions ({invalidKeys.join(', ')}). Saving removes them from this role.
                </p>
              )}
              {dirty && <p role="status" className="text-sm text-[#E0B246]">Unsaved changes</p>}
              {groups.length === 0 && <p className="text-sm text-neutral-400">No permissions match your search.</p>}
              {/* Module Groups */}
              <div className="space-y-4">
                {groups.map(([module, keys]) => (
                  <div key={module} className={card}>
                    <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#D4A63A]">
                        {module} Module
                      </p>
                      <span className="text-[11px] text-neutral-500">
                        {keys.filter((k) => draft.has(k.key)).length} / {keys.length} active
                      </span>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {keys.map((p) => {
                        const isGranted = draft.has(p.key)
                        const eligible = isKeyEligible(p.key, selected)
                        const locked = isKeyLocked(p.key, selected)

                        let badgeText = ''
                        let badgeColor = ''

                        if (locked) {
                          badgeText = 'System Required'
                          badgeColor = 'text-amber-400 bg-amber-400/10 border-amber-400/20'
                        } else if (ADMIN_ONLY.has(p.key) && selected !== 'ADMIN') {
                          badgeText = 'Admin Only'
                          badgeColor = 'text-neutral-500 bg-neutral-800 border-neutral-700'
                        } else if (CUSTOMER_MODULE.has(p.key) && selected !== 'CUSTOMER') {
                          badgeText = 'Customer Only'
                          badgeColor = 'text-neutral-500 bg-neutral-800 border-neutral-700'
                        }

                        return (
                          <label
                            key={p.key}
                            className={`flex items-start gap-2.5 rounded-xl border p-2.5 transition select-none ${
                              !eligible
                                ? 'border-white/5 bg-white/[0.02] opacity-40 cursor-not-allowed'
                                : locked
                                ? 'border-amber-500/20 bg-amber-500/5 cursor-default'
                                : isGranted
                                ? 'border-[#D4A63A]/40 bg-[#D4A63A]/10 cursor-pointer hover:border-[#D4A63A]'
                                : 'border-white/5 bg-black/40 cursor-pointer hover:border-white/20'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isGranted}
                              disabled={!canEdit || busy || !eligible || locked}
                              onChange={() => toggle(p.key)}
                              className="mt-0.5 rounded accent-[#D4A63A] cursor-pointer"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={`font-mono text-xs ${isGranted ? 'font-bold text-white' : 'text-neutral-300'}`}>
                                  {ACTION_LABELS[p.key] || p.description || p.key}
                                </span>
                                {badgeText && (
                                  <span className={`rounded px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider border ${badgeColor} inline-flex items-center gap-0.5`}>
                                    {locked && <Lock size={9} />}
                                    <span>{badgeText}</span>
                                  </span>
                                )}
                              </div>
                              {RESERVED_PERMISSIONS.has(p.key) && (
                                <p className="mt-1 text-xs text-amber-300">No independent server-side action.</p>
                              )}
                              {(p.description || ACTION_LABELS[p.key]) && (
                                <p className="mt-0.5 text-[11px] text-neutral-400 line-clamp-1">
                                  {p.key}
                                </p>
                              )}
                            </div>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : (
            <div className="py-20 text-center text-sm text-neutral-400">{error ? <button type="button" onClick={loadData} className="underline">Try again</button> : 'Loading roles and permissions…'}</div>
          )}
        </div>
      </div>
    </main>
  )
}
