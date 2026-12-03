import { Link } from 'react-router-dom'
import { siFacebook, siInstagram, siYoutube } from 'simple-icons/icons'
import { MapPin, Phone, Mail, Clock, ArrowRight } from 'lucide-react'
import Brand from './Brand'
import BRAND from '../config/brand'

const quickLinks = [
  { name: 'Home', path: '/' },
  { name: 'Our Menu', path: '/menu' },
  { name: 'About Us', path: '/about' },
  { name: 'Gallery', path: '/gallery' },
  { name: 'Our Branches', path: '/branches' },
  { name: 'Customer Reviews', path: '/reviews' },
  { name: 'Contact Us', path: '/contact' },
]

const SOCIAL_ICONS = {
  Instagram: siInstagram,
  Facebook: siFacebook,
  YouTube: siYoutube,
}

function SocialIcon({ icon }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
      <path d={icon.path} />
    </svg>
  )
}

function Footer() {
  const t = BRAND.theme

  return (
    <footer className={t.footerBg}>
      {/* Decorative top border */}
      <div className={`h-1 w-full ${t.footerBar}`} />

      {/* Main footer */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-5 py-14 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10 lg:px-8">
        <div>
          <Brand to="/" showText={true} tone={BRAND.tone} className="origin-left" />

          <p className={`mt-6 max-w-xs text-sm leading-7 ${t.textMuted}`}>
            {BRAND.description}
          </p>

          <div className="mt-7 flex gap-3">
            {BRAND.socials.map((social) => {
              const icon = SOCIAL_ICONS[social.name]
              if (!icon) return null
              return (
                <a
                  key={social.name}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.name}
                  className={`flex h-10 w-10 items-center justify-center rounded-full transition-all duration-300 hover:-translate-y-1 ${t.footerSocial}`}
                >
                  <SocialIcon icon={icon} />
                </a>
              )
            })}
          </div>
        </div>

        {/* Quick links */}
        <div>
          <h3 className={`mb-7 font-serif text-xl font-bold ${t.textPrimary}`}>Quick Links</h3>
          <ul className="space-y-4">
            {quickLinks.map((link) => (
              <li key={link.path}>
                <Link
                  to={link.path}
                  className={`group flex items-center gap-2 text-sm transition duration-300 hover:translate-x-1 ${t.textMuted} ${t.accentHover}`}
                >
                  <ArrowRight size={14} className={`${t.accentText} transition-transform group-hover:translate-x-1`} />
                  {link.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Contact information */}
        <div>
          <h3 className={`mb-7 font-serif text-xl font-bold ${t.textPrimary}`}>Contact Us</h3>
          <ul className="space-y-5 text-sm">
            <li className="flex items-start gap-3">
              <MapPin className={`mt-1 shrink-0 ${t.accentText}`} size={19} />
              <span className={`leading-6 ${t.textMuted}`}>{BRAND.contact.address}</span>
            </li>
            <li className="flex items-center gap-3">
              <Phone className={`shrink-0 ${t.accentText}`} size={18} />
              <span className={t.textMuted}>{BRAND.contact.phoneDisplay}</span>
            </li>
            <li className="flex items-center gap-3">
              <Mail className={`shrink-0 ${t.accentText}`} size={18} />
              <span className={t.textMuted}>{BRAND.contact.email}</span>
            </li>
          </ul>
        </div>

        {/* Opening hours */}
        <div>
          <h3 className={`mb-7 font-serif text-xl font-bold ${t.textPrimary}`}>Opening Hours</h3>
          <div className="flex items-start gap-3">
            <Clock className={`mt-1 shrink-0 ${t.accentText}`} size={20} />
            <div>
              <p className={`text-sm font-semibold ${t.textPrimary}`}>Restaurant Hours</p>
              <p className={`mt-2 text-sm leading-7 ${t.textMuted}`}>{BRAND.contact.hoursSummary}</p>
            </div>
          </div>

          <Link
            to="/order"
            className={`mt-7 inline-flex items-center gap-2 text-sm font-bold transition-all duration-300 hover:gap-4 ${t.accentText} ${t.accentHover}`}
          >
            {BRAND.orderCtaText}
            <ArrowRight size={17} />
          </Link>
        </div>
      </div>

      {/* Copyright section */}
      <div className={t.footerCopyrightBg}>
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 py-6 text-center text-xs sm:flex-row sm:text-left lg:px-8">
          <p>© {new Date().getFullYear()} {BRAND.copyrightName}. All Rights Reserved.</p>
          <div className="flex flex-wrap justify-center gap-5">
            <Link to="/login" className={`transition ${t.accentHover}`}>Login</Link>
            <Link to="/register" className={`transition ${t.accentHover}`}>Register</Link>
            <Link to="/contact" className={`transition ${t.accentHover}`}>Support</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Footer
