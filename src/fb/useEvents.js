import { ref, shallowRef, watch, onScopeDispose } from 'vue'
import { readEventPages } from './events.js'

export function useEvents(query) {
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
  function cancel() {
    clearTimeout(timer)
    controller?.abort()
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
        if (params.kind !== 'results' && !stopPolling) {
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
  onScopeDispose(cancel)
  return { rows, loading, error, code, updated, total, more, reload }
}
