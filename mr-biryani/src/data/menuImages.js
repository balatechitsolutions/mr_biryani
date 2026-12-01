const base = 'https://images.unsplash.com'

export const MENU_IMAGES = {
  dosa: `${base}/photo-1791209135209-5fe1e8295b47?auto=format&fit=crop&w=700&q=85`,
  idli: `${base}/photo-1741376509253-221ac18fac0f?auto=format&fit=crop&w=700&q=85`,
  vegetarianMeal: `${base}/photo-1794468507075-7a1e7801c89e?auto=format&fit=crop&w=700&q=85`,
  starters: `${base}/photo-1775717427684-75b886ebbfc9?auto=format&fit=crop&w=700&q=85`,
  chaat: `${base}/photo-1614435842039-e842b002c342?auto=format&fit=crop&w=700&q=85`,
  beverage: `${base}/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=700&q=85`,
}

export const getMenuImage = (categoryName = '', itemName = '') => {
  const category = categoryName.toLowerCase()
  const item = itemName.toLowerCase()
  const label = `${category} ${item}`

  if (/dosa|uttapam/.test(item) || /dosa/.test(category)) return MENU_IMAGES.dosa
  if (/idli/.test(item)) return MENU_IMAGES.idli
  if (/pani puri|dahi puri|chaat/.test(label)) return MENU_IMAGES.chaat
  if (/coffee|tea|milkshake|beverage/.test(label)) return MENU_IMAGES.beverage
  if (/starter|paneer|gobi|vada/.test(label)) return MENU_IMAGES.starters
  if (/meal|rice|biryani/.test(label)) return MENU_IMAGES.vegetarianMeal
  if (/breakfast/.test(category)) return MENU_IMAGES.idli

  return MENU_IMAGES.vegetarianMeal
}
