import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu as MenuIcon, X, ShoppingBag, UserRound, LogOut, ShoppingCart } from 'lucide-react'
import Brand from './Brand'
import BranchSelector from './BranchSelector'
import BRAND from '../config/brand'
import { useAuth } from '../auth/AuthContext'
import { getCart } from '../utils/cart'

const navLinks = [
  ['Home', '/'],
  ['Menu', '/menu'],
  ['About', '/about'],
  ['Gallery', '/gallery'],
  ['Branches', '/branches'],
  ['Contact', '/contact'],
  ['Reviews', '/reviews'],
  ['Reserve a Table', '/reservations'],
]

function Navbar() {
  const [open, setOpen] = useState(false)
  const [count, setCount] = useState(() => getCart().reduce((n, x) => n + x.quantity, 0))
  const [scrolled, setScrolled] = useState(false)
  const location = useLocation()
  const { status, user, hasPermission, isStaff, logout } = useAuth()
  const t = BRAND.theme

  useEffect(() => {
    const refresh = () => {
      setCount(getCart().reduce((n, x) => n + x.quantity, 0))
      setScrolled(window.scrollY > 12)
    }
    refresh()
    window.addEventListener('scroll', refresh)
    window.addEventListener('storage', refresh)
    window.addEventListener('cart-updated', refresh)
    return () => {
      window.removeEventListener('scroll', refresh)
      window.removeEventListener('storage', refresh)
      window.removeEventListener('cart-updated', refresh)
    }
  }, [location.pathname])

  const signOut = async () => {
    setOpen(false)
    await logout()
  }

  const isAuthed = status === 'authenticated'
  const firstName = user?.fullName?.split(' ')[0]
  const canReserve = !isAuthed || hasPermission('reservations.manage_own') || hasPermission('reservations.create')
  const visibleNavLinks = navLinks.filter(([, path]) => path !== '/reservations' || canReserve)

  const accountLinks = (
    <>
      {isAuthed && <Link to="/dashboard" className={`text-sm font-semibold ${t.accentText}`}>Dashboard</Link>}
      {hasPermission('roles.manage') && <Link to="/admin" className={`text-sm font-semibold ${t.accentText}`}>Admin</Link>}
      {isAuthed ? (
        <>
          <Link to="/profile" className={`flex items-center gap-2 text-sm ${t.navbarLinkIdle}`}><UserRound size={17} />{firstName}</Link>
          <button onClick={signOut} aria-label="Sign out" className={`p-2 ${t.textMuted} hover:text-red-500`}><LogOut size={17} /></button>
        </>
      ) : (
        <Link to="/login" className={`flex items-center gap-2 text-sm ${t.navbarLinkIdle}`}><UserRound size={17} />Login</Link>
      )}
    </>
  )

  return (
    <header className={`sticky top-0 z-50 ${t.navbarBg} ${scrolled ? 'shadow-lg shadow-black/20' : ''}`}>
      <nav className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-8" aria-label="Main navigation">
        <Brand to="/" compact={scrolled} showText tone={BRAND.tone} className="shrink-0" />
        <div className="hidden items-center gap-5 xl:flex">
          {visibleNavLinks.map(([name, path]) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                `text-sm font-semibold transition ${isActive ? t.navbarLinkActive : t.navbarLinkIdle}`
              }
            >
              {name}
            </NavLink>
          ))}
        </div>
        <div className="hidden items-center gap-3 lg:flex">
          <BranchSelector compact />
          <Link to="/order" aria-label={`Cart with ${count} items`} className={`relative p-2 ${t.navbarLinkIdle}`}>
            <ShoppingBag size={21} />
            {count > 0 && (
              <span className={`absolute -right-1 -top-1 rounded-full px-1.5 text-xs font-bold ${t.accentBg}`}>
                {count}
              </span>
            )}
          </Link>
          {isStaff && <span className={`text-xs font-semibold uppercase tracking-wider ${t.accentText}`}>Staff</span>}
          {accountLinks}
          <Link
            to="/menu"
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider shadow-md transition-all hover:brightness-110 active:scale-95 ${t.ctaGradient}`}
          >
            <ShoppingCart size={15} className="stroke-[2.5]" />
            <span>Order Now</span>
          </Link>
        </div>
        <button
          onClick={() => setOpen((v) => !v)}
          className={`rounded-lg border p-2 lg:hidden ${t.borderAccent} ${t.accentText}`}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
        >
          {open ? <X size={24} /> : <MenuIcon size={24} />}
        </button>
      </nav>
      <div className={`grid overflow-hidden transition-all lg:hidden ${t.mobileMenuBg} ${open ? `grid-rows-[1fr] border-t ${t.borderDivider}` : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden">
          <div className="flex flex-col gap-1 px-5 py-5">
            <div className="px-4 pb-2">
              <BranchSelector compact className="w-full" />
            </div>
            {visibleNavLinks.map(([name, path]) => (
              <NavLink
                key={path}
                to={path}
                end={path === '/'}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-4 py-3 text-sm font-semibold ${isActive ? t.mobileNavActive : t.textSecondary}`
                }
              >
                {name}
              </NavLink>
            ))}
            <Link to="/order" onClick={() => setOpen(false)} className={`flex items-center gap-2 px-4 py-3 text-sm ${t.textSecondary}`}>
              <ShoppingBag size={17} />Cart ({count})
            </Link>
            {hasPermission('roles.manage') && (
              <Link to="/admin" onClick={() => setOpen(false)} className={`px-4 py-3 text-sm ${t.accentText}`}>
                Admin dashboard
              </Link>
            )}
            {isAuthed ? (
              <>
                <Link to="/profile" onClick={() => setOpen(false)} className={`px-4 py-3 text-sm ${t.textSecondary}`}>
                  My account · {user.fullName}
                </Link>
                <button onClick={signOut} className="px-4 py-3 text-left text-sm text-red-500">Sign out</button>
              </>
            ) : (
              <Link to="/login" onClick={() => setOpen(false)} className={`px-4 py-3 text-sm ${t.textSecondary}`}>
                Login / Register
              </Link>
            )}
            <Link
              to="/menu"
              onClick={() => setOpen(false)}
              className={`mt-2 flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold uppercase tracking-wider shadow-lg transition hover:brightness-110 active:scale-95 ${t.ctaGradient}`}
            >
              <ShoppingCart size={17} className="stroke-[2.5]" />
              <span>Order Now</span>
            </Link>
          </div>
        </div>
      </div>
    </header>
  )
}

export default Navbar
