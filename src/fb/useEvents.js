import { ref, shallowRef, watch, onScopeDispose, inject } from 'vue'
import { readEventPages } from './events.js'
import { mergeFrame, subscribe } from './live.js'

export function useEvents(query) {
  const merchant = inject('merchant')
  const streaming = ref(false)
  const notices = ref({})
  const rows = shallowRef([])
  const loading = ref(false)
  const more = ref(false)
  const error = ref('')
  const code = ref('')
  const updated = ref(0)
  const total = ref(0)
  let pages = 1
  let controller
  let timer
  let lastQuery
  let retrySocketAt = 0
  function cancel() {
    clearTimeout(timer)
    controller?.abort()
    streaming.value = false
    notices.value = {}
  }
  async function reload(append = false) {
    cancel()
    const params = query.value
    if (!params) {
      loading.value = false
      return
    }
    controller = new AbortController()
    const { signal } = controller
    let stopPolling = false
    let subscribed = false
    loading.value = true
    error.value = ''
    code.value = ''
    try {
      const data = await readEventPages(params, signal, pages, append, rows.value)
      if (signal.aborted) return
      pages = data.page
      total.value = data.total
      more.value = data.more
      rows.value = data.rows
      updated.value = Date.now()
      if (merchant.value.h5 && params.kind !== 'results' && pages <= 6 && !document.hidden && window.WebSocket && Date.now() >= retrySocketAt) {
        try {
          subscribe(params,pages,signal, frame => {
            const merged = mergeFrame(rows.value,frame)
            rows.value = merged.rows
            notices.value = merged.notices
            total.value = frame.total
            more.value = frame.more
            pages = frame.page
            updated.value = Date.now()
            streaming.value = true
          }, auth => {
            streaming.value = false
            notices.value = {}
            retrySocketAt = Date.now() + 30000
            if (!auth && Date.now() - updated.value < 10000) {
              timer = setTimeout(() => reload(),5000)
              return
            }
            rows.value = []
            more.value = false
            updated.value = 0
            error.value = auth ? 'H5 session rejected' : 'Feed unavailable'
            if (!auth) timer = setTimeout(() => reload(), 5000)
          })
          subscribed = true
        } catch { /* HTTP refresh remains available when WebSocket is blocked. */ }
      }
    } catch (err) {
      if (signal.aborted) return
      // Never display stale odds as current, or fall back to the demo store.
      rows.value = []
      more.value = false
      updated.value = 0
      pages = 1
      stopPolling = err.stopPolling === true
      error.value = stopPolling ? err.message : 'Feed unavailable'
      code.value = err.code ?? ''
    } finally {
      if (!signal.aborted) {
        loading.value = false
        if (!subscribed && params.kind !== 'results' && !stopPolling) {
          timer = setTimeout(() => reload(), Math.max(15000, pages * 3000))
        }
      }
    }
  }
  watch(query, (next, prev) => {
    if (!next) {
      cancel()
      loading.value = false
      return
    }
    const key = JSON.stringify(next)
    if (!prev && updated.value && key === lastQuery) {
      reload()
      return
    }
    lastQuery = key
    rows.value = []
    updated.value = 0
    more.value = false
    pages = 1
    reload()
  }, { immediate: true })
  function visibility() {
    if (!query.value || query.value.kind === 'results') return
    if (document.hidden) cancel()
    else reload()
  }
  document.addEventListener('visibilitychange',visibility)
  onScopeDispose(() => {
    cancel()
    document.removeEventListener('visibilitychange',visibility)
  })
  return { rows, loading, error, code, updated, total, more, reload, streaming, notices }
}
