import { Link } from 'react-router-dom'
import { Loader2 } from 'lucide-react'

/* Save as src/components/Button.jsx
   Same props as before (to, variant, size, type, className, onClick, disabled)
   plus: href (external / tel: / mailto:), loading, fullWidth, shine. */

const variants = {
  primary:
    'bg-[#F3F7F3] text-[#24352A] hover:bg-[#F3F7F3] hover:shadow-lg hover:shadow-[#24352A]/40',

  secondary:
    'border border-[#166534] bg-[#F3F7F3] text-[#166534] hover:bg-[#14532D] hover:text-white hover:shadow-lg hover:shadow-[#166534]/25',

  gold:
    'bg-[#166534] bg-[length:200%_auto] text-white hover:bg-right hover:shadow-lg hover:shadow-[#166534]/30',

  spice:
    'bg-[#166534] bg-[length:200%_auto] text-white font-bold hover:bg-right hover:shadow-lg hover:shadow-[#166534]/30',

  outline:
    'border border-[#D7E2D9] bg-[#F3F7F3]/60 text-[#24352A] backdrop-blur hover:border-[#166534] hover:text-[#166534]',

  ghost:
    'text-[#52665A] hover:bg-[#E8F0E9] hover:text-[#166534]',

  dark:
    'bg-[#F3F7F3] text-[#24352A] hover:bg-[#F3F7F3] hover:text-[#166534]',
}

const sizes = {
  sm: 'px-4 py-2 text-sm',
  md: 'px-6 py-3 text-base',
  lg: 'px-8 py-4 text-lg',
}

/* Variants where a light sweep looks good */
const shineVariants = ['gold', 'spice', 'primary', 'secondary']

function Button({
  children,
  variant = 'primary',
  size = 'md',
  to,
  href,
  type = 'button',
  className = '',
  onClick,
  disabled = false,
  loading = false,
  fullWidth = false,
  shine = true,
  ...rest
}) {
  const inactive = disabled || loading

  const styles = [
    'group relative isolate inline-flex items-center justify-center gap-2 overflow-hidden',
    'rounded-xl font-semibold',
    'transition-all duration-300 ease-out',
    'hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97]',
    'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#166534]',
    inactive ? 'pointer-events-none opacity-60' : '',
    fullWidth ? 'w-full' : '',
    variants[variant] || variants.primary,
    sizes[size] || sizes.md,
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const content = (
    <>
      {shine && shineVariants.includes(variant) && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -left-full z-0 w-1/2 -skew-x-12 bg-[#E8F0E9] transition-all duration-700 ease-out group-hover:left-[150%]"
        />
      )}

      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {loading && <Loader2 size={18} className="animate-spin" />}
        {children}
      </span>
    </>
  )

  /* A link that is disabled must not navigate */
  const blockIfInactive = (event) => {
    if (inactive) {
      event.preventDefault()
      return
    }
    if (onClick) onClick(event)
  }

  if (to) {
    return (
      <Link
        to={to}
        className={styles}
        onClick={blockIfInactive}
        aria-disabled={inactive || undefined}
        tabIndex={inactive ? -1 : undefined}
        {...rest}
      >
        {content}
      </Link>
    )
  }

  if (href) {
    const isWeb = /^https?:/i.test(href)
    return (
      <a
        href={href}
        className={styles}
        onClick={blockIfInactive}
        aria-disabled={inactive || undefined}
        tabIndex={inactive ? -1 : undefined}
        {...(isWeb ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        {...rest}
      >
        {content}
      </a>
    )
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={inactive}
      aria-busy={loading || undefined}
      className={styles}
      {...rest}
    >
      {content}
    </button>
  )
}

export default Button
