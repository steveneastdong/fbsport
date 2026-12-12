import { reactive, watch } from 'vue'
import { LOCALES } from '../i18n'
import { ODDS_FORMATS } from '../utils/odds'
import { readFeed } from './events.js'

const key = 'sport-h5-fb-preferences'
let saved
let migrated = false
try { saved = JSON.parse(localStorage.getItem(key)) } catch { /* Storage may be unavailable. */ }
try { migrated = !!localStorage.getItem(key + '-synced') } catch { /* No persistent storage. */ }

export const preferences = reactive({
  lang: LOCALES.find(l => l.value === saved?.lang)?.value ?? 'zh',
  format: ODDS_FORMATS.find(f => f.value === saved?.format)?.value ?? 'eu',
  dark: saved?.dark === true,
  favorites: Array.isArray(saved?.favorites) ? saved.favorites.filter(id=>Number.isSafeInteger(id) && id>0) : [],
})
watch(preferences, value => {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* In-memory preferences remain usable. */ }
})
export function favorite(id) {
  const ids = preferences.favorites
  preferences.favorites = ids.includes(id) ? ids.filter(n=>n!==id) : [...ids,id]
}

// Only transmit the fields edited here. Other tabs can change unrelated fields concurrently.
export const syncState = reactive({ status:'connecting' })
export function syncProfile() {
  let applying = false
  let pending = {}
  let busy = false
  let timer
  let stopped = false
  let first = true
  const controller = new AbortController()
  const current = () => ({ ...preferences, favorites:[...preferences.favorites] })
  const stopWatch = watch(current, (value, old) => {
    if (applying) return
    for (const k of ['lang','format','dark']) if (value[k] !== old[k]) pending[k] = value[k]
    const changes = [...new Set([...value.favorites,...old.favorites])].filter(id =>
      value.favorites.includes(id) !== old.favorites.includes(id))
    if (changes.length) pending.favorites = [...(pending.favorites || []),
      ...changes.map(id => ({id,on:value.favorites.includes(id)}))]
    syncState.status = 'connecting'
    schedule(150)
  }, {flush:'sync'})
  function schedule(delay) {
    clearTimeout(timer)
    if (!stopped) timer = setTimeout(sync,delay)
  }
  async function sync() {
    if (busy || stopped) return
    if (document.hidden && !Object.keys(pending).length) return schedule(5000)
    busy = true
    const patch = pending
    pending = {}
    try {
      const data = await readFeed({kind:'profile',lang:'ENG',patch:Object.keys(patch).length ? patch : undefined},controller.signal)
      if (stopped) return
      applying = true
      for (const k of ['lang','format','dark']) if (data[k] !== undefined && !(k in pending)) preferences[k] = data[k]
      if (first && !migrated && preferences.favorites.length) {
        pending.favorites = [...preferences.favorites.slice(0,1000).map(id=>({id,on:true})),...(pending.favorites || [])]
      }
      if (!pending.favorites && JSON.stringify(preferences.favorites) !== JSON.stringify(data.favorites)) {
        preferences.favorites = data.favorites
      }
      if (first && !data.revision) {
        for (const k of ['lang','format','dark']) pending[k] = preferences[k]
      }
      first = false
      if (!Object.keys(pending).length) {
        try { localStorage.setItem(key + '-synced','1') } catch { /* Session only. */ }
        syncState.status = 'synced'
      }
      schedule(Object.keys(pending).length ? 100 : 5000)
    } catch (err) {
      syncState.status = 'offline'
      const changes = [...(patch.favorites || []),...(pending.favorites || [])]
      pending = {...patch,...pending}
      if (changes.length) pending.favorites = changes
      if (!err.stopPolling) schedule(7000)
    } finally {
      busy = false
      applying = false
    }
  }
  sync()
  return () => {
    stopped = true
    controller.abort()
    stopWatch()
    clearTimeout(timer)
  }
}
