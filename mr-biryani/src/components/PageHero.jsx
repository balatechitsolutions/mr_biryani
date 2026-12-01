import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

import Button from './Button'
import { MotionStyles } from './Motion'

/* Save as src/components/PageHero.jsx
   Same props as before, plus: icon (a lucide icon component, optional).
   No Tailwind config needed: animations come from Motion.jsx. */

function PageHero({
  eyebrow = 'Kailasam',
  title,
  highlight,
  subtitle,
  backgroundImage,
  breadcrumb = true,
  primaryButton,
  secondaryButton,
  compact = false,
  icon: Icon,
}) {
  return (
    <section
      className={`relative isolate flex items-center justify-center overflow-hidden bg-[#F3F7F3] px-5 text-center ${
        compact ? 'min-h-[220px] py-12' : 'min-h-[320px] py-16'
      }`}
    >
      <MotionStyles />

      {/* Background image with slow zoom */}
      {backgroundImage && (
        <>
          <div
            className="kenburns absolute inset-0 -z-20 bg-cover bg-center bg-no-repeat"
            style={{ backgroundImage: `url("${backgroundImage}")` }}
            aria-hidden="true"
          />
          <div className="absolute inset-0 -z-10 bg-white/90" aria-hidden="true" />
          <div
            className="absolute inset-0 -z-10 bg-gradient-to-t from-[#F3F7F3] via-transparent to-[#F3F7F3]/40"
            aria-hidden="true"
          />
        </>
      )}

      {/* Floating colour glows */}
      <div
        className="floaty pointer-events-none absolute -right-16 top-0 -z-10 h-72 w-72 rounded-full bg-orange-500/20 blur-[100px]"
        aria-hidden="true"
      />
      <div
        className="floaty pointer-events-none absolute -left-16 bottom-0 -z-10 h-64 w-64 rounded-full bg-fuchsia-600/20 blur-[100px]"
        style={{ animationDelay: '-3s' }}
        aria-hidden="true"
      />

      <div className="mx-auto max-w-4xl">
        <div
          className="rise-in mb-5 inline-flex items-center gap-2 rounded-full border border-[#166534]/40 bg-[#F3F7F3]/90 px-4 py-2 backdrop-blur"
        >
          {Icon && <Icon size={15} className="text-orange-800" />}
          <span className="text-xs font-bold uppercase tracking-[4px] text-[#166534] sm:text-sm">
            {eyebrow}
          </span>
        </div>

        <h1
          className="rise-in font-serif text-4xl font-bold leading-tight text-[#24352A] sm:text-5xl lg:text-6xl"
          style={{ animationDelay: '.15s' }}
        >
          {title}{' '}
          {highlight && <span className="text-shimmer">{highlight}</span>}
        </h1>

        {subtitle && (
          <p
            className="rise-in mx-auto mt-6 max-w-2xl text-sm leading-8 text-[#52665A] sm:text-lg"
            style={{ animationDelay: '.3s' }}
          >
            {subtitle}
          </p>
        )}

        {(primaryButton || secondaryButton) && (
          <div
            className="rise-in mt-8 flex flex-wrap justify-center gap-4"
            style={{ animationDelay: '.45s' }}
          >
            {primaryButton && (
              <span className="pulse-ring inline-flex rounded-lg">
                <Button to={primaryButton.to} variant="gold">
                  {primaryButton.label}
                  <ArrowRight size={18} />
                </Button>
              </span>
            )}

            {secondaryButton && (
              <Button to={secondaryButton.to} variant="outline">
                {secondaryButton.label}
              </Button>
            )}
          </div>
        )}

        {breadcrumb && (
          <nav
            aria-label="Breadcrumb"
            className="rise-in mt-8 flex items-center justify-center gap-3 text-sm text-[#52665A]"
            style={{ animationDelay: '.6s' }}
          >
            <Link to="/" className="transition hover:text-[#166534]">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="font-semibold text-[#166534]">
              {highlight || title}
            </span>
          </nav>
        )}
      </div>

      {/* Gold-to-colour edge line */}
      <div
        className="pointer-events-none absolute bottom-0 left-0 h-1 w-full bg-gradient-to-r from-orange-500 via-[#DCFCE7] to-fuchsia-500"
        aria-hidden="true"
      />
    </section>
  )
}

export default PageHero
