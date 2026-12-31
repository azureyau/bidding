const interval = 10 * 60 * 1000
const retry = 60 * 1000
let onActivity

// Count only Bidding API traffic. Keep the original response and error semantics.
export async function apiFetch(...args) {
  const response = await fetch(...args)
  if (response.ok) onActivity?.()
  return response
}

export function startSmartPing(api, page = document, browser = window) {
  const url = new URL('/ping', api)
  let timer, controller
  let due = 0
  let stopped = false

  function schedule() {
    clearTimeout(timer)
    if (stopped || page.hidden || browser.navigator.onLine === false) return
    // Defer even the first ping so a React Strict Mode remount cancels it.
    timer = setTimeout(ping, Math.max(0, due - Date.now()))
  }

  function active() {
    due = Date.now() + interval
    schedule()
  }

  async function ping() {
    if (stopped || page.hidden || browser.navigator.onLine === false || controller) return
    controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 90_000)
    const started = Date.now()
    try {
      const response = await fetch(url, { cache: 'no-store', signal: controller.signal })
      if (response.ok) due = Date.now() + interval
    } catch {
      // A wake-up failure must never block editing or retry a write.
    } finally {
      clearTimeout(timeout)
      controller = null
      // A normal request may have succeeded while this ping was pending.
      if (due <= started) due = Date.now() + retry
      schedule()
    }
  }

  onActivity = active
  page.addEventListener('visibilitychange', schedule)
  browser.addEventListener('online', schedule)
  browser.addEventListener('offline', schedule)
  schedule()
  return () => {
    stopped = true
    if (onActivity === active) onActivity = undefined
    clearTimeout(timer)
    controller?.abort()
    page.removeEventListener('visibilitychange', schedule)
    browser.removeEventListener('online', schedule)
    browser.removeEventListener('offline', schedule)
  }
}
