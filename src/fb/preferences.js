import { reactive, watch } from 'vue'
import { LOCALES } from '../i18n'
import { ODDS_FORMATS } from '../utils/odds'

const key = 'sport-h5-fb-preferences'
let saved
try { saved = JSON.parse(localStorage.getItem(key)) } catch { /* Storage may be unavailable. */ }

export const preferences = reactive({
  lang: LOCALES.find(l => l.value === saved?.lang)?.value ?? 'zh',
  format: ODDS_FORMATS.find(f => f.value === saved?.format)?.value ?? 'eu',
  dark: saved?.dark === true,
  favorites: Array.isArray(saved?.favorites) ? saved.favorites.filter(Number.isSafeInteger) : [],
})
watch(preferences, value => {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* In-memory preferences remain usable. */ }
})
export function favorite(id) {
  const list = preferences.favorites
  const i = list.indexOf(id)
  if (i < 0) list.push(id)
  else list.splice(i, 1)
}
