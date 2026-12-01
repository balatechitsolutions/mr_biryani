import { DEFAULT_MENU } from '../data/menuData'
import { BRANCHES } from '../data/branches'

// Centralized branding configuration for Kailasam Veg Restaurant.

export const BRAND = {
  restaurantCode: import.meta.env.VITE_RESTAURANT_CODE || 'KAILASAM',
  name: 'Kailasam',
  shortName: 'Kailasam',
  tagline: 'Pure Vegetarian South Indian Dining',
  description:
    'Experience South Indian, North Indian and Indo-Chinese vegetarian cuisine. Fresh ingredients, aromatic spices and delicious vegetarian food.',
  copyrightName: 'Kailasam',
  orderCtaText: 'Order Your Food',
  tone: 'light',
  storage: {
    cartKey: 'kailasam-cart',
    branchKey: 'kailasam-selected-branch',
  },
  contact: {
    citySubtitle: 'Find us in Bengaluru',
    address: 'BTM 1st Stage / Madiwala, Bengaluru, Karnataka, India.',
    phone: '+919019336604',
    phoneDisplay: '+91 90193 36604',
    email: 'Email details coming soon',
    hoursSummary: 'BTM Layout: 7:00 AM – midnight. All branch timings are on the Branches page.',
  },
  socials: [
    { name: 'Instagram', url: 'https://www.instagram.com/' },
    { name: 'Facebook', url: 'https://www.facebook.com/' },
    { name: 'YouTube', url: 'https://www.youtube.com/' },
  ],
  branchesFallback: BRANCHES,
  defaultMenu: DEFAULT_MENU,
  theme: {
    isDark: false,
    pageBg: 'bg-[#F3F7F3] text-[#24352A]',
    surfaceBg: 'bg-[#ffffff]',
    surfaceAltBg: 'bg-[#E8F0E9]',
    card: 'rounded-xl border border-[#166534]/20 bg-white p-4 shadow-sm',
    cardStrong: 'rounded-2xl border border-[#D7E2D9] bg-white p-5 shadow-sm',
    panel: 'rounded-2xl border border-[#D7E2D9] bg-white',
    borderAccent: 'border-[#166534]/25',
    borderDivider: 'border-[#D7E2D9]',
    textPrimary: 'text-[#24352A]',
    textSecondary: 'text-[#374B3F]',
    textMuted: 'text-[#52665A]',
    textSubtle: 'text-[#64756A]',
    accentText: 'text-[#166534]',
    accentTextBright: 'text-[#15803d]',
    accentHover: 'hover:text-[#14532D]',
    buttonPrimary:
      'rounded-lg bg-[#166534] px-3 py-2 text-sm font-bold text-white hover:bg-[#14532D] disabled:opacity-40',
    buttonPrimaryLarge:
      'rounded-lg bg-[#166534] py-3.5 font-bold text-white transition hover:bg-[#14532D] disabled:opacity-50',
    buttonGhost:
      'rounded-lg border border-[#D7E2D9] bg-[#F3F7F3] px-3 py-2 text-sm text-[#24352A] hover:border-[#166534] disabled:opacity-40',
    ctaGradient:
      'border border-[#166534]/40 bg-gradient-to-r from-[#166534] to-[#15803d] text-white shadow-[#166534]/20',
    field:
      'w-full rounded-lg border border-[#D7E2D9] bg-[#F3F7F3] px-3 py-2 text-[#24352A] outline-none focus:border-[#166534]',
    fieldLg:
      'w-full rounded-xl border border-[#D7E2D9] bg-[#F3F7F3] px-4 py-3 text-[#24352A] outline-none focus:border-[#166534]',
    fieldAuth:
      'w-full rounded-lg border border-[#D7E2D9] bg-[#F3F7F3] px-4 py-3.5 text-sm text-[#24352A] outline-none transition placeholder:text-[#64756A] focus:border-[#166534]',
    selectOption: '[&>option]:bg-white [&>option]:text-[#24352A]',
    badgePill: 'border-[#166534]/30 bg-[#DCFCE7] text-[#166534]',
    badgeMuted: 'border-[#D7E2D9] bg-[#E8F0E9] text-[#52665A]',
    navbarBg: 'border-b border-[#D7E2D9] bg-white/95 backdrop-blur-xl',
    navbarLinkIdle: 'text-[#374B3F] hover:text-[#166534]',
    navbarLinkActive: 'text-[#166534]',
    mobileMenuBg: 'bg-white',
    mobileNavActive: 'bg-[#DCFCE7] text-[#14532D]',
    sidebarBg: 'bg-[#F3F7F3] border-r border-[#166534]/20',
    navActive: 'bg-[#166534] text-white shadow-md shadow-[#166534]/20 font-bold',
    navIdle: 'text-[#374B3F] hover:text-[#14532D] hover:bg-[#DCFCE7]/60',
    cartCountBadge: 'bg-[#DCFCE7] text-[#166534]',
    footerBg: 'border-t border-[#166534]/30 bg-[#E7F1E8] text-[#52665A]',
    footerBar: 'bg-gradient-to-r from-[#E7F1E8] via-[#166534] to-[#E7F1E8]',
    footerSocial:
      'border border-[#D7E2D9] bg-white text-[#52665A] hover:border-[#166534] hover:bg-[#14532D] hover:text-white',
    footerCopyrightBg: 'border-t border-[#D7E2D9] bg-[#F3F7F3] text-[#52665A]',
    noticeError: 'border-red-500/30 bg-red-500/10 text-red-800',
    noticeOk: 'border-green-500/30 bg-green-500/10 text-green-800',
    avatarBg: 'bg-[#DCFCE7] text-[#166534]',
    modalBg: 'bg-white border border-[#D7E2D9] text-[#24352A]',
    chipIdle: 'border-[#D7E2D9] bg-[#F3F7F3] text-[#52665A] hover:bg-[#E8F0E9] hover:text-[#24352A]',
    chipActive: 'bg-[#166534] text-white font-bold shadow-md shadow-[#166534]/20',
  },
}

export default BRAND
