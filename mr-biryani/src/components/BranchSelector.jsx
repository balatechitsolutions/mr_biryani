import { MapPin } from 'lucide-react'
import BRAND from '../config/brand'
import { useBranchContext } from '../context/BranchContext'

/**
 * Displays a physical shop selector when multiple branches are accessible,
 * or an optional read-only shop pill when only a single shop is available.
 */
export default function BranchSelector({
  compact = false,
  showSingleBadge = false,
  label = 'Shop',
  className = '',
}) {
  const {
    accessibleBranches,
    branchId,
    selectedBranch,
    hasMultipleBranches,
    loading,
    selectBranch,
  } = useBranchContext()

  const theme = BRAND.theme

  if (loading && accessibleBranches.length === 0) {
    return null
  }

  if (!hasMultipleBranches) {
    if (!showSingleBadge || !selectedBranch) return null
    return (
      <div
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${theme.badgePill} ${className}`}
        title={selectedBranch.name}
      >
        <MapPin size={13} className="shrink-0" />
        <span className="truncate max-w-[180px]">{selectedBranch.name}</span>
      </div>
    )
  }

  return (
    <label className={`inline-flex items-center gap-2 ${className}`}>
      {!compact && (
        <span className={`text-xs font-semibold uppercase tracking-wider ${theme.textMuted}`}>
          {label}
        </span>
      )}
      <div
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${theme.borderAccent} ${theme.surfaceBg} ${theme.textPrimary}`}
      >
        <MapPin size={13} className={`shrink-0 ${theme.accentText}`} />
        <select
          aria-label="Select physical shop"
          value={branchId}
          onChange={(e) => selectBranch(e.target.value)}
          className={`bg-transparent text-xs font-semibold outline-none cursor-pointer ${theme.textPrimary} ${theme.selectOption}`}
        >
          {accessibleBranches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>
    </label>
  )
}
