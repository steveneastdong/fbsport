import { computed, ref, shallowRef, watch } from 'vue'
import { readFeed } from './events.js'

// A filter change cancels the previous request, including its refresh timer.
export function useFeed(getQuery, interval = 0) {
  const data = shallowRef(null)
  const loading = ref(false)
  const error = ref('')
  const version = ref(0)
  const key = computed(() => JSON.stringify(getQuery()))
  watch([key,version], ([query], [previous], cleanup) => {
    const params = query && JSON.parse(query)
    if (query !== previous) data.value = null
    error.value = ''
    loading.value = !!params
    if (!params) return
    const controller = new AbortController()
    const signal = controller.signal
    let timer
    cleanup(() => {
      controller.abort()
      clearTimeout(timer)
    })
    async function fetchData() {
      let stop = false
      try {
        const result = await readFeed(params, signal)
        if (signal.aborted) return
        data.value = result
        error.value = ''
      } catch (err) {
        if (signal.aborted) return
        stop = err.stopPolling
        error.value = stop ? err.message : 'Feed unavailable'
        data.value = null
      } finally {
        if (!signal.aborted) {
          loading.value = false
          if (interval && !stop) timer = setTimeout(fetchData, interval)
        }
      }
    }
    fetchData()
  }, { immediate:true })
  return { data, loading, error, refresh: () => version.value++ }
}
