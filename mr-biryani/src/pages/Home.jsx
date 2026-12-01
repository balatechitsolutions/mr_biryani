import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import {
  ShoppingCart,
  Star,
  Gem,
  Flame,
  MapPin,
  MenuSquare,
  Sparkles,
  Check,
  ChefHat,
  Smile,
  ThumbsUp,
  ArrowRight,
  ShoppingBag,
  ArrowLeft,
  CalendarDays,
  Utensils,
  Search,
  X,
} from 'lucide-react'
import { addToCart, getCart } from '../utils/cart'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { useBranchContext } from '../context/BranchContext'
import { MotionStyles, Reveal, SafeImg } from '../components/Motion'
import { DEFAULT_MENU } from '../data/menuData'
import { getMenuImage, MENU_IMAGES } from '../data/menuImages'

/* ---------- DATA & IMAGES ---------- */

const base = 'https://images.unsplash.com'
const IMG = {
  bg: `${base}/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=1920&q=80`,
  hero: MENU_IMAGES.vegetarianMeal,
  menuBg: `${base}/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=1920&q=80`,
  aboutMain: MENU_IMAGES.vegetarianMeal,
}

const specialties = [
  { name: 'Masala Dosa', image: getMenuImage('', 'Masala Dosa') },
  { name: 'Thatte Idli', image: getMenuImage('', 'Thatte Idli') },
  { name: 'Kailasam Special', image: getMenuImage('', 'Kailasam Special') },
  { name: 'Set Dosa', image: getMenuImage('', 'Set Dosa') },
]

const highlights = [
  'Authentic Vegetarian Taste & Traditional Spices',
  'Generous Portions for Family & Friends',
  'Great Value for Money & Fresh Quality',
  'Warm & Friendly Casual Dining Ambience',
]

const promises = [
  {
    icon: ChefHat,
    title: 'Authentic\nTaste',
    description: 'Slow-cooked traditional recipes using freshly ground spices.',
  },
  {
    icon: ThumbsUp,
    title: 'Quality\nFood',
    description: 'Fresh vegetables, quality grains and aromatic spices.',
  },
  {
    icon: Smile,
    title: 'Happy\nCustomers',
    description: 'Over 5,000+ 5-star reviews from satisfied food lovers.',
  },
]

export default function Home({ initialSection }) {
  const navigate = useNavigate()
  const { user, hasPermission } = useAuth()
  const [searchParams] = useSearchParams()
  const tableId = searchParams.get('tableId')
  const urlBranchId = searchParams.get('branchId')
  const { branchId: activeBranchId } = useBranchContext()
  const branchId = urlBranchId || activeBranchId

  // Menu State
  const menuRef = useRef(null)
  const [menuInView, setMenuInView] = useState(false)
  const [menu, setMenu] = useState(DEFAULT_MENU)
  const [activeCategory, setActiveCategory] = useState(DEFAULT_MENU[0].name)
  const [menuSearch, setMenuSearch] = useState('')
  const [loadError, setLoadError] = useState('')
  const [cart, setCart] = useState(() => getCart())
  const [recentlyAddedId, setRecentlyAddedId] = useState(null)
  const [cartBarCollapsed, setCartBarCollapsed] = useState(false)

  // Track if Menu Section is in viewport so cart bar only appears in Menu section
  useEffect(() => {
    const el = menuRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        setMenuInView(entry.isIntersecting)
      },
      { threshold: 0.05, rootMargin: '-60px 0px -60px 0px' }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Smooth scroll to initial section if specified
  useEffect(() => {
    if (initialSection) {
      const timer = setTimeout(() => {
        const el = document.getElementById(initialSection)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' })
        }
      }, 100)
      return () => clearTimeout(timer)
    }
  }, [initialSection])

  // Fetch Menu from API (updates live from database)
  useEffect(() => {
    api.get('/api/v1/menu')
      .then((data) => {
        const categories = data?.categories || []
        if (categories.length > 0) {
          setMenu(categories)
          setActiveCategory((curr) => {
            const exists = categories.some((c) => c.name === curr)
            return exists ? curr : categories[0].name
          })
          setLoadError('')
        }
      })
      .catch((err) => {
        // Log softly without blocking the rendered fallback menu
        console.warn('Live menu sync notice:', err)
      })
  }, [])

  // Sync Cart
  useEffect(() => {
    const handleCartSync = () => setCart(getCart())
    window.addEventListener('cart-updated', handleCartSync)
    window.addEventListener('storage', handleCartSync)
    return () => {
      window.removeEventListener('cart-updated', handleCartSync)
      window.removeEventListener('storage', handleCartSync)
    }
  }, [])

  const categories = useMemo(() => menu.map((c) => c.name), [menu])

  // Filter menu items
  const filteredItems = useMemo(() => {
    const category = menu.find((c) => c.name === activeCategory)
    let items = (category?.items || []).map((item) => ({
      id: item.id,
      name: item.name,
      subtitle: item.description || '',
      price: item.price,
      image: getMenuImage(activeCategory, item.name),
      category: activeCategory,
      available: item.available,
    }))

    if (menuSearch.trim()) {
      const q = menuSearch.toLowerCase()
      // If searching, search across all categories
      const allItems = menu.flatMap((c) =>
        (c.items || []).map((item) => ({
          id: item.id,
          name: item.name,
          subtitle: item.description || '',
          price: item.price,
          image: getMenuImage(c.name, item.name),
          category: c.name,
          available: item.available,
        }))
      )
      items = allItems.filter(
        (i) => i.name.toLowerCase().includes(q) || i.subtitle.toLowerCase().includes(q)
      )
    }

    return items
  }, [menu, activeCategory, menuSearch])

  const totalCartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart])
  const totalCartPrice = useMemo(
    () => cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0),
    [cart]
  )

  const getItemCartQty = (id) => cart.find((x) => x.id === id)?.quantity || 0

  const handleAddToCart = (item) => {
    addToCart({ id: item.id, name: item.name, price: item.price }, branchId)
    setRecentlyAddedId(item.id)
    setCartBarCollapsed(false)
    setTimeout(() => {
      setRecentlyAddedId((curr) => (curr === item.id ? null : curr))
    }, 1200)
  }

  const proceedToOrder = () => {
    if (tableId && branchId && hasPermission('orders.create')) {
      navigate(`/order?tableId=${tableId}&branchId=${branchId}`)
    } else {
      navigate('/order')
    }
  }

  const scrollToSection = (id) => {
    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <main
      className="min-h-screen font-sans relative text-[#24352A]"
      style={{
        backgroundImage: `url('${IMG.bg}')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
      }}
    >
      <MotionStyles />

      {/* Global dark overlay for contrast */}
      <div className="absolute inset-0 bg-[#F3F7F3]/95 z-0" />

      {/* Custom Styles */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Dancing+Script:wght@700&family=Montserrat:ital,wght@0,400;0,600;0,700;0,800;0,900;1,800&display=swap');
        .font-script { font-family: 'Dancing Script', cursive; }
        .font-display { font-family: 'Montserrat', sans-serif; }
      `}</style>

      {/* ======================================================== */}
      {/* 1. HERO SECTION                                         */}
      {/* ======================================================== */}
      <section id="home" className="relative w-full overflow-hidden pt-8 pb-16 lg:pb-24 z-10">
        <div className="max-w-7xl mx-auto px-6 lg:px-12 pt-8 lg:pt-12 flex flex-col lg:flex-row items-center relative z-10">
          
          {/* Left Text Content */}
          <div className="w-full lg:w-1/2 flex flex-col items-start pt-6 lg:pt-12">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#166534]/40 bg-[#DCFCE7]/10 px-4 py-1.5 mb-6 backdrop-blur-md">
              <Sparkles className="text-[#166534] w-4 h-4" fill="#D4A63A" />
              <span className="font-display font-bold text-xs tracking-[0.2em] uppercase text-[#166534]">
                Pure Vegetarian Restaurant
              </span>
            </div>

            <div className="flex flex-col items-start leading-none mb-3">
              <div className="flex items-baseline gap-3">
                <span className="font-script text-[#166534] text-4xl md:text-6xl drop-shadow-md">
                  Veg
                </span>
                <span className="font-display font-extrabold text-[#166534] text-3xl sm:text-5xl md:text-6xl tracking-tight drop-shadow-md">
                  KAILASAM
                </span>
              </div>
              <h1 className="font-display font-black text-[#24352A] text-3xl md:text-[2.75rem] tracking-tight mt-4 uppercase drop-shadow-lg">
                Pure Vegetarian Restaurant
              </h1>
            </div>

            <p className="font-display font-bold text-[#166534] text-xl md:text-2xl mt-4 drop-shadow-md">
              Authentic. Spicy. Unforgettable.
            </p>
            <p className="font-display text-[#475569] font-medium text-sm md:text-base max-w-lg mt-3 leading-relaxed drop-shadow-md">
              Enjoy pure vegetarian South Indian, North Indian and Indo-Chinese dishes in BTM 1st Stage, Bengaluru.
            </p>

            {/* Hero Quick Navigation Action Buttons */}
            <div className="flex flex-wrap gap-4 mt-8">
              <button
                onClick={() => scrollToSection('menu')}
                className="bg-[#166534] hover:bg-[#14532D] text-white font-display font-bold py-3.5 px-7 rounded-xl flex items-center gap-2.5 transition-all shadow-lg shadow-[#166534]/25 active:scale-95"
              >
                <ShoppingCart className="w-5 h-5" />
                <span>Order Now</span>
              </button>

              <button
                onClick={() => scrollToSection('menu')}
                className="bg-[#E8F0E9] border border-[#166534]/60 hover:bg-[#DCFCE7]/20 text-[#166534] font-display font-bold py-3.5 px-6 rounded-xl flex items-center gap-2 transition-all backdrop-blur-md active:scale-95"
              >
                <MenuSquare className="w-5 h-5" />
                <span>Explore Menu</span>
              </button>

              <button
                onClick={() => scrollToSection('about')}
                className="rounded-xl border border-[#D7E2D9] bg-[#E8F0E9] hover:bg-[#E8F0E9] text-[#24352A] font-display font-semibold py-3.5 px-5 flex items-center gap-2 transition-all backdrop-blur-md active:scale-95"
              >
                <Utensils className="w-4 h-4 text-[#166534]" />
                <span>Our Story</span>
              </button>
            </div>
          </div>

          {/* Right Hero Image */}
          <div className="w-full lg:w-1/2 mt-12 lg:mt-0 relative flex justify-center lg:justify-end">
            <div className="relative w-[300px] h-[300px] md:w-[480px] md:h-[480px]">
              <div className="absolute inset-0 bg-[#DCFCE7]/20 rounded-full blur-[90px]" />
              <img
                src={IMG.hero}
                alt="Restaurant food illustration"
                className="relative w-full h-full object-cover rounded-full shadow-2xl border-4 border-[#D7E2D9]/60 transition-transform duration-700 hover:rotate-3"
                style={{
                  maskImage: 'radial-gradient(circle, black 65%, transparent 100%)',
                  WebkitMaskImage: 'radial-gradient(circle, black 65%, transparent 100%)',
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* --- FEATURES BANNER --- */}
      <section className="relative bg-[#F3F7F3] w-full py-6 px-4 border-y border-[#166534]/30 z-20 shadow-xl backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-center md:justify-between items-center gap-6 md:gap-4 divide-y md:divide-y-0 md:divide-x divide-white/10">
          <div className="flex items-center gap-4 w-full md:w-auto justify-center px-4 pt-4 md:pt-0">
            <Star className="text-[#166534] w-9 h-9" fill="#D4A63A" />
            <div className="font-display text-[#24352A]">
              <p className="font-bold text-base leading-tight">4.5+ Rating</p>
              <p className="text-xs text-[#52665A]">(5k+ Happy Reviews)</p>
            </div>
          </div>

          <div className="flex items-center gap-4 w-full md:w-auto justify-center px-4 pt-4 md:pt-0">
            <Gem className="text-[#166534] w-9 h-9" />
            <p className="font-display font-bold text-base text-[#24352A] leading-tight">
              Generous<br />Portions
            </p>
          </div>

          <div className="flex items-center gap-4 w-full md:w-auto justify-center px-4 pt-4 md:pt-0">
            <Flame className="text-[#166534] w-9 h-9" fill="#D4A63A" />
            <p className="font-display font-bold text-base text-[#24352A] leading-tight">
              Authentic<br />Vegetarian Taste
            </p>
          </div>

          <div className="flex items-center gap-4 w-full md:w-auto justify-center px-4 pt-4 md:pt-0">
            <MapPin className="text-[#166534] w-9 h-9" />
            <p className="font-display font-bold text-base text-[#24352A] leading-tight">
              BTM 1st Stage,<br />Bengaluru
            </p>
          </div>
        </div>
      </section>

      {/* --- OUR SPECIALTIES GRID --- */}
      <section className="relative py-16 px-6 z-10 bg-gradient-to-t from-[#F3F7F3] to-transparent">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-center gap-6 mb-12">
            <div className="h-[2px] w-16 md:w-32 bg-gradient-to-l from-[#DCFCE7] to-transparent" />
            <h2 className="font-serif font-bold text-[#24352A] text-2xl md:text-3xl tracking-wide drop-shadow-md">
              Chef Specialties
            </h2>
            <div className="h-[2px] w-16 md:w-32 bg-gradient-to-r from-[#DCFCE7] to-transparent" />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 md:gap-10">
            {specialties.map((item, i) => (
              <div
                key={i}
                onClick={() => {
                  scrollToSection('menu')
                  const match = categories.find((c) => /breakfast|dosa/i.test(c))
                  if (match) setActiveCategory(match)
                }}
                className="flex flex-col items-center text-center group cursor-pointer"
              >
                <div className="relative w-36 h-36 md:w-48 md:h-48 rounded-full p-1 bg-gradient-to-b from-[#DCFCE7]/40 to-[#F3F7F3]/80 transition-transform duration-300 group-hover:scale-105 shadow-xl">
                  <img
                    src={item.image}
                    alt={item.name.replace('\n', ' ')}
                    className="w-full h-full object-cover rounded-full border-2 border-[#D7E2D9]"
                  />
                </div>
                <h3 className="font-display font-bold text-[#24352A] text-sm md:text-base mt-4 whitespace-pre-line group-hover:text-[#166534] transition-colors drop-shadow-md">
                  {item.name}
                </h3>
                <span className="mt-1 text-xs text-[#166534] font-semibold opacity-0 group-hover:opacity-100 transition-opacity">
                  View in Menu &rarr;
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 2. MENU SECTION                                          */}
      {/* ======================================================== */}
      <section
        id="menu"
        ref={menuRef}
        className={`relative pt-16 px-4 sm:px-6 lg:px-8 z-10 border-t border-[#D7E2D9] bg-[#F3F7F3]/90 backdrop-blur-md transition-all duration-300 ${
          totalCartCount > 0 && menuInView ? 'pb-36 sm:pb-44' : 'pb-16'
        }`}
      >
        <div className="max-w-7xl mx-auto">
          {/* Menu Section Header */}
          <Reveal>
            <div className="text-center max-w-3xl mx-auto mb-10">
              <span className="text-xs font-bold uppercase tracking-[4px] text-[#166534]">
                FRESHLY PREPARED
              </span>
              <h2 className="mt-2 font-serif text-3xl sm:text-5xl font-bold text-[#24352A] drop-shadow-md">
                {tableId ? 'Dining Table Menu' : 'Our Authentic Menu'}
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#52665A]">
                {tableId
                  ? 'Select delicacies to send directly to the kitchen ticket for your table.'
                  : 'Explore vegetarian breakfast, meals, starters and refreshing beverages.'}
              </p>

              {/* Decorative Divider */}
              <div className="flex items-center justify-center gap-3 my-6 opacity-90">
                <span className="h-[1px] w-20 bg-[#DCFCE7]" />
                <div className="flex gap-1.5 items-center">
                  <span className="h-1.5 w-1.5 rounded-full border border-[#166534]" />
                  <span className="h-2.5 w-2.5 rotate-45 border border-[#166534] bg-[#DCFCE7]" />
                  <span className="h-1.5 w-1.5 rounded-full border border-[#166534]" />
                </div>
                <span className="h-[1px] w-20 bg-[#DCFCE7]" />
              </div>
            </div>
          </Reveal>

          {/* Table ticket indicator if tableId is present in query parameters */}
          {tableId && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#166534]/40 bg-[#F3F7F3] p-4 shadow-xl">
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <p className="text-sm font-semibold text-[#24352A]">
                  Active Table Ticket: <span className="text-[#166534] font-mono">#{tableId.slice(0, 8).toUpperCase()}</span>
                </p>
              </div>
              <button
                onClick={() => navigate('/dashboard')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#166534] hover:text-[#24352A] transition-colors"
              >
                <ArrowLeft size={14} /> Back to Dashboard
              </button>
            </div>
          )}

          {/* Search & Category Pills */}
          <div className="space-y-4 mb-8 max-w-4xl mx-auto">
            {/* Search Box */}
            <div className="relative max-w-md mx-auto">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52665A]" />
              <input
                className="w-full rounded-xl border border-[#D7E2D9] bg-[#E8F0E9] py-2.5 pl-10 pr-10 text-sm text-[#24352A] placeholder-neutral-400 outline-none backdrop-blur-md focus:border-[#166534]"
                placeholder="Search dosas, starters, special dishes..."
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
              />
              {menuSearch ? (
                <button
                  onClick={() => setMenuSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#52665A] hover:text-[#24352A]"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>

            {/* Category Filter Pills (when not searching) */}
            {!menuSearch.trim() && (
              <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
                {categories.map((category) => {
                  const isActive = activeCategory === category
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setActiveCategory(category)}
                      className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 backdrop-blur-sm ${
                        isActive
                          ? 'bg-[#166534] text-white font-bold shadow-lg shadow-[#166534]/25 scale-105'
                          : 'border border-[#D7E2D9] bg-[#E8F0E9] text-[#52665A] hover:border-[#166534]/50 hover:text-[#24352A]'
                      }`}
                    >
                      {category}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {loadError && (
            <p role="alert" className="mx-auto my-6 max-w-md rounded-xl bg-red-500/15 p-3 text-center text-sm text-red-800 border border-red-500/30">
              {loadError}
            </p>
          )}

          {/* Dish Cards Grid */}
          <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-7">
            {filteredItems.map((item, i) => {
              const qtyInCart = getItemCartQty(item.id)
              const isJustAdded = recentlyAddedId === item.id

              return (
                <Reveal key={item.id} delay={Math.min(i * 40, 300)}>
                  <article className="rounded-2xl border border-[#D7E2D9] bg-white p-4 flex flex-col items-start text-left transition-all duration-300 hover:-translate-y-1.5 hover:border-[#166534]/50 hover:shadow-2xl hover:shadow-black/70 h-full relative group">
                    {qtyInCart > 0 && (
                      <span className="absolute top-3 right-3 z-10 rounded-full bg-[#E8F0E9] px-2.5 py-0.5 text-xs font-bold text-[#166534] shadow-md border border-[#166534]/40">
                        {qtyInCart} in ticket
                      </span>
                    )}

                    <div className="w-full aspect-[4/3] rounded-xl overflow-hidden mb-3.5 bg-[#E8F0E9] shadow-inner">
                      <SafeImg
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        loading="lazy"
                      />
                    </div>

                    <div className="flex flex-col flex-1 w-full justify-between items-center">
                      <div className="mb-2">
                        <h3 className="font-serif font-bold text-[#24352A] text-sm sm:text-base leading-snug mb-1 line-clamp-1">
                          {item.name}
                        </h3>
                        {item.subtitle ? (
                          <p className="text-[#52665A] text-xs font-medium line-clamp-2">
                            {item.subtitle}
                          </p>
                        ) : null}
                      </div>

                      <p className="font-mono font-bold text-lg text-[#166534] mb-3">
                        ₹{item.price}
                      </p>

                      <button
                        type="button"
                        disabled={!item.available}
                        onClick={() => handleAddToCart(item)}
                        className={`font-bold text-xs sm:text-sm px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl transition-all w-max mt-auto shadow-sm flex items-center justify-center gap-1.5 active:scale-95 ${
                          !item.available
                            ? 'bg-[#E8F0E9] text-[#52665A] cursor-not-allowed border border-[#D7E2D9]'
                            : isJustAdded
                            ? 'bg-emerald-600 text-white shadow-emerald-500/20'
                            : 'bg-[#166534] hover:bg-[#14532D] text-white shadow-md hover:shadow-lg hover:shadow-[#166534]/20'
                        }`}
                      >
                        {isJustAdded ? (
                          <>
                            <Check size={16} /> Added!
                          </>
                        ) : !item.available ? (
                          'Unavailable'
                        ) : tableId ? (
                          'Add to Ticket +'
                        ) : (
                          'Add +'
                        )}
                      </button>
                    </div>
                  </article>
                </Reveal>
              )
            })}
          </div>

          {filteredItems.length === 0 && (
            <div className="py-12 text-center text-[#52665A]">
              No dishes found matching your search.
            </div>
          )}

          {/* --- FLOATING CART BAR: EXCLUSIVELY SHOWN IN MENU SECTION --- */}
          {totalCartCount > 0 && menuInView && (
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-[94%] max-w-xl transition-all duration-300">
              {cartBarCollapsed ? (
                /* Collapsed Compact Pill to give 100% full card visibility */
                <div className="flex justify-center sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setCartBarCollapsed(false)}
                    className="flex items-center gap-2 rounded-full border border-[#166534]/70 bg-[#F3F7F3]/95 px-4 py-2.5 text-xs font-bold text-[#24352A] shadow-2xl backdrop-blur-xl transition hover:scale-105 active:scale-95 ring-1 ring-[#166534]/30"
                  >
                    <ShoppingBag className="h-4 w-4 text-[#166534]" />
                    <span>{totalCartCount} in ticket (₹{totalCartPrice.toFixed(2)})</span>
                    <span className="rounded-full bg-[#166534] px-2 py-0.5 text-[10px] text-white font-extrabold">&uarr; View Ticket</span>
                  </button>
                </div>
              ) : (
                /* Sleek & Compact Floating Cart Bar with Guaranteed Spacing */
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#166534]/50 bg-[#F3F7F3]/95 p-3 sm:p-3.5 shadow-2xl backdrop-blur-xl ring-1 ring-[#166534]/25">
                  <div className="flex items-center gap-2.5 pl-1">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#166534] text-white font-bold shadow-md">
                      <ShoppingBag size={18} />
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-[#24352A] flex items-center gap-1.5">
                        <span>{totalCartCount} {totalCartCount === 1 ? 'item' : 'items'}</span>
                        {tableId && (
                          <span className="rounded bg-[#DCFCE7]/20 px-1.5 py-0.5 text-[10px] text-[#166534] font-semibold">
                            #{tableId.slice(0, 6).toUpperCase()}
                          </span>
                        )}
                      </p>
                      <p className="text-xs font-semibold text-[#166534]">₹{totalCartPrice.toFixed(2)} total</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={proceedToOrder}
                      className="flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 sm:px-5 sm:py-2.5 text-xs sm:text-sm font-bold text-white transition-all hover:bg-[#14532D] hover:scale-105 active:scale-95 shadow-md shadow-[#166534]/20"
                    >
                      <span>{tableId ? 'Review Ticket' : 'Checkout'}</span>
                      <ArrowRight size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCartBarCollapsed(true)}
                      className="rounded-lg p-1.5 text-[#52665A] hover:text-[#24352A] transition"
                      title="Minimize cart bar to view cards"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ======================================================== */}
      {/* 3. ABOUT US SECTION                                      */}
      {/* ======================================================== */}
      <section id="about" className="relative py-20 px-5 sm:px-8 lg:px-12 z-10 border-t border-[#D7E2D9] bg-[#F3F7F3]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto">
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
            
            {/* Left Column: Story Content */}
            <Reveal className="flex flex-col items-start max-w-xl">
              <span className="text-xs font-bold uppercase tracking-[4px] text-[#166534]">
                THE HERITAGE
              </span>
              <h2 className="font-serif text-4xl sm:text-5xl font-bold tracking-wide mt-2 mb-2 drop-shadow-md text-[#24352A]">
                About Kailasam
              </h2>
              <h3 className="text-lg sm:text-xl font-semibold text-[#166534] mb-4">
                Pure Vegetarian Restaurant
              </h3>

              {/* Decorative Divider */}
              <div className="flex items-center gap-2 mb-6 opacity-90">
                <span className="h-[2px] w-12 bg-[#DCFCE7]" />
                <div className="flex gap-1">
                  <span className="h-2 w-2 rounded-full border border-[#166534]" />
                  <span className="h-2 w-2 rounded-full border border-[#166534]" />
                </div>
                <span className="h-[2px] w-12 bg-[#DCFCE7]" />
              </div>

              <p className="mb-4 text-base leading-relaxed text-[#52665A]">
                Kailasam is a pure vegetarian restaurant in BTM 1st Stage, Bengaluru, serving a variety of vegetarian cuisines.
              </p>
              <p className="mb-6 text-sm leading-relaxed text-[#52665A]">
                Explore traditional breakfast dishes, vegetarian meals, starters and beverages.
              </p>

              {/* Highlights List */}
              <div className="space-y-3.5 mb-8 w-full">
                {highlights.map((item, i) => (
                  <Reveal key={item} delay={100 + i * 80}>
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#166534] text-white shadow-sm font-bold">
                        <Check size={14} strokeWidth={3.5} />
                      </div>
                      <span className="text-sm sm:text-base font-semibold text-[#52665A]">
                        {item}
                      </span>
                    </div>
                  </Reveal>
                ))}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3">
                {(!user || hasPermission('reservations.manage_own') || hasPermission('reservations.create')) && (
                  <Link
                    to="/reservations"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#166534] px-6 py-3 text-sm font-bold text-white transition duration-300 hover:bg-[#14532D] hover:shadow-lg hover:shadow-[#166534]/20 active:scale-95"
                  >
                    <CalendarDays size={16} />
                    <span>Reserve a Table</span>
                  </Link>
                )}
                <button
                  onClick={() => scrollToSection('menu')}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D7E2D9] bg-[#E8F0E9] px-6 py-3 text-sm font-semibold text-[#52665A] hover:bg-[#E8F0E9] active:scale-95"
                >
                  <span>Explore Menu</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </Reveal>

            {/* Right Column: Visual Brand & Promises */}
            <Reveal className="flex flex-col gap-6">
              <div className="relative rounded-3xl overflow-hidden border border-[#166534]/30 shadow-2xl">
                <SafeImg
                  src={IMG.aboutMain}
                  alt="Kailasam restaurant illustration"
                  className="w-full h-72 sm:h-80 object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-6">
                  <div>
                    <p className="font-serif text-lg font-bold text-white">Heirloom Recipes, Authentic Soul</p>
                    <p className="text-xs text-white">Slow-cooked in traditional handis every day</p>
                  </div>
                </div>
              </div>

              {/* Promises Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {promises.map((p, idx) => {
                  const Icon = p.icon
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl border border-[#D7E2D9] bg-[#F3F7F3] p-4 text-center flex flex-col items-center justify-between"
                    >
                      <div className="h-10 w-10 rounded-full bg-[#DCFCE7]/15 text-[#166534] flex items-center justify-center mb-2">
                        <Icon size={20} />
                      </div>
                      <h4 className="font-serif font-bold text-[#24352A] text-sm whitespace-pre-line mb-1">
                        {p.title}
                      </h4>
                      <p className="text-[11px] text-[#52665A]">
                        {p.description}
                      </p>
                    </div>
                  )
                })}
              </div>
            </Reveal>

          </div>
        </div>
      </section>
    </main>
  )
}
