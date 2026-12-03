import { DEFAULT_MENU } from '../data/menuData'
import { BRANCHES } from '../data/branches'

// Centralized branding configuration.
// Restaurant branches (e.g., mr-biryani, kailasam) customize this file, src/index.css,
// index.html, src/assets/brand/*, and customer-facing showcase pages while sharing all business logic.

export const BRAND = {
  restaurantCode: import.meta.env.VITE_RESTAURANT_CODE || 'MR_BIRYANI',
  name: 'Mr. BIRIYANI',
  shortName: 'Mr. Biriyani',
  tagline: 'House of Andhra Flavours',
  description:
    'Experience the authentic taste of Andhra and Hyderabadi cuisine. Fresh ingredients, aromatic spices and unforgettable biryani.',
  copyrightName: 'Mr. BIRIYANI',
  orderCtaText: 'Order Your Biryani',
  tone: 'dark',
  storage: {
    cartKey: 'mr-biriyani-cart',
    branchKey: 'mr-biryani-selected-branch',
  },
  contact: {
    citySubtitle: 'Find us in Bengaluru',
    address: 'BTM 1st Stage / Madiwala, Bengaluru, Karnataka, India.',
    phone: '+918884866644',
    phoneDisplay: '+91 88848 66644',
    email: 'Email details coming soon',
    hoursSummary: 'BTM Layout: 12:30 PM – 11:00 PM. All branch timings are on the Branches page.',
  },
  socials: [
    { name: 'Instagram', url: 'https://www.instagram.com/' },
    { name: 'Facebook', url: 'https://www.facebook.com/' },
    { name: 'YouTube', url: 'https://www.youtube.com/' },
  ],
  branchesFallback: BRANCHES,
  defaultMenu: DEFAULT_MENU,
  theme: {
    isDark: true,
    pageBg: 'bg-[#080808] text-white',
    surfaceBg: 'bg-[#111010]',
    surfaceAltBg: 'bg-[#141210]',
    card: 'rounded-xl border border-[#D4A63A]/20 bg-[#111010] p-4',
    cardStrong: 'rounded-2xl border border-white/10 bg-[#111010] p-5 shadow-lg',
    panel: 'rounded-2xl border border-[#D4A63A]/25 bg-[#111010]',
    borderAccent: 'border-[#D4A63A]/25',
    borderDivider: 'border-white/10',
    textPrimary: 'text-white',
    textSecondary: 'text-neutral-300',
    textMuted: 'text-neutral-400',
    textSubtle: 'text-neutral-500',
    accentText: 'text-[#D4A63A]',
    accentTextBright: 'text-[#E0B246]',
    accentHover: 'hover:text-[#E8BD57]',
    buttonPrimary:
      'rounded-lg bg-[#D4A63A] px-3 py-2 text-sm font-bold text-black hover:bg-[#E8BD57] disabled:opacity-40',
    buttonPrimaryLarge:
      'rounded-lg bg-[#D4A63A] py-3.5 font-bold text-black transition hover:bg-[#E8BD57] disabled:opacity-50',
    buttonGhost:
      'rounded-lg border border-white/15 px-3 py-2 text-sm text-neutral-200 hover:border-[#D4A63A] disabled:opacity-40',
    ctaGradient:
      'border border-[#D4A63A]/40 bg-gradient-to-r from-[#E0B246] to-[#C39327] text-black shadow-[#D4A63A]/20',
    field:
      'w-full rounded-lg border border-white/10 bg-[#080808] px-3 py-2 text-white outline-none focus:border-[#D4A63A]',
    fieldLg:
      'w-full rounded-xl border border-white/10 bg-[#080808] px-4 py-3 text-white outline-none focus:border-[#D4A63A]',
    fieldAuth:
      'w-full rounded-lg border border-white/10 bg-[#080808] px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-neutral-600 focus:border-[#D4A63A]',
    selectOption: '[&>option]:bg-[#111010]',
    badgePill: 'border-[#D4A63A]/30 bg-[#D4A63A]/10 text-[#E0B246]',
    badgeMuted: 'border-white/10 bg-white/5 text-neutral-300',
    navbarBg: 'border-b border-[#D4A63A]/20 bg-[#080808]/95 backdrop-blur-xl',
    navbarLinkIdle: 'text-neutral-300 hover:text-[#D4A63A]',
    navbarLinkActive: 'text-[#D4A63A]',
    mobileMenuBg: 'bg-[#101010]',
    mobileNavActive: 'bg-[#321010] text-[#D4A63A]',
    sidebarBg: 'bg-[#0d0c0b] border-r border-[#D4A63A]/20',
    navActive: 'bg-[#D4A63A] text-black shadow-md shadow-[#D4A63A]/20 font-bold',
    navIdle: 'text-neutral-300 hover:text-white hover:bg-white/5',
    cartCountBadge: 'bg-black/80 text-[#D4A63A]',
    footerBg: 'border-t border-[#D4A63A]/30 bg-[#080808] text-neutral-300',
    footerBar: 'bg-gradient-to-r from-[#321010] via-[#D4A63A] to-[#321010]',
    footerSocial:
      'border border-white/20 bg-[#111010] text-neutral-300 hover:border-[#D4A63A] hover:bg-[#D4A63A] hover:text-black',
    footerCopyrightBg: 'border-t border-white/10 bg-[#0D0B0B] text-neutral-500',
    noticeError: 'border-red-500/30 bg-red-500/10 text-red-200',
    noticeOk: 'border-green-500/30 bg-green-500/10 text-green-200',
    avatarBg: 'bg-[#D4A63A]/20 text-[#D4A63A]',
    modalBg: 'bg-[#111010] border border-[#D4A63A]/30 text-white',
    chipIdle: 'border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10',
    chipActive: 'bg-[#D4A63A] text-black font-bold',
  },
}

export default BRAND
