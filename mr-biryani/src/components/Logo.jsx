import brand from '../assets/brand/kailasam-brand.svg'
import emblem from '../assets/brand/kailasam-emblem.svg'

export function LogoBadge({ className = '', title = 'Kailasam' }) {
  return <img src={emblem} alt={title} className={`block object-contain ${className}`} />
}

export function BrandLogo({ className = '', title = 'Kailasam Veg Restaurant' }) {
  return <img src={brand} alt={title} className={`block object-contain ${className}`} />
}

export default BrandLogo
