import test from 'node:test'
import assert from 'node:assert/strict'
import { apiFetch, startSmartPing } from '../lib/smartPing.mjs'

const minute = 60_000
function setup(t) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 })
  const page = new EventTarget()
  const browser = new EventTarget()
  browser.navigator = { onLine: true }
  const fetch = t.mock.method(globalThis, 'fetch', async () => ({ ok: true }))
  const start = () => startSmartPing('https://api.example/api/', page, browser)
  const stop = start()
  t.after(stop)
  const tick = async ms => {
    t.mock.timers.tick(ms)
    await Promise.resolve()
  }
  return { page, browser, fetch, tick, start, stop, count: () => fetch.mock.callCount() }
}

test('initial wake, ten minute cadence and single timer on remount', async t => {
  const { tick, fetch, count, start, stop } = setup(t)
  stop()
  const cleanup = start()
  await tick(0)
  assert.equal(count(), 1)
  const [url, options] = fetch.mock.calls[0].arguments
  assert.equal(url.href, 'https://api.example/ping')
  assert.equal(options.cache, 'no-store')
  await tick(10 * minute - 1)
  assert.equal(count(), 1)
  await tick(1)
  assert.equal(count(), 2)
  cleanup()
  await tick(20 * minute)
  assert.equal(count(), 2)
})

test('short tab switches retain deadline, overdue tab wakes once, offline pauses', async t => {
  const { page, browser, count, tick } = setup(t)
  function hide(value) {
    page.hidden = value
    page.dispatchEvent(new Event('visibilitychange'))
  }
  await tick(0)
  hide(true)
  await tick(4 * minute)
  hide(false)
  await tick(5 * minute)
  assert.equal(count(), 1)
  await tick(minute)
  assert.equal(count(), 2)
  hide(true)
  await tick(25 * minute)
  assert.equal(count(), 2)
  hide(false)
  await tick(0)
  assert.equal(count(), 3)
  browser.navigator.onLine = false
  browser.dispatchEvent(new Event('offline'))
  await tick(15 * minute)
  assert.equal(count(), 3)
  browser.navigator.onLine = true
  browser.dispatchEvent(new Event('online'))
  await tick(0)
  assert.equal(count(), 4)
})

test('successful API activity postpones ping without changing responses or replaying saves', async t => {
  const { tick, fetch, count } = setup(t)
  await tick(0)
  await tick(9 * minute)
  const response = { ok: true, status: 201 }
  fetch.mock.mockImplementationOnce(async () => response)
  assert.equal(await apiFetch('/save', { method: 'POST' }), response)
  await tick(9 * minute)
  assert.equal(count(), 2)
  await tick(minute)
  assert.equal(count(), 3)
  assert.equal(fetch.mock.calls.filter(c => c.arguments[1].method === 'POST').length, 1)
})

test('failed wake retries in one minute and stops on cleanup', async t => {
  const { fetch, tick, stop, count } = setup(t)
  fetch.mock.mockImplementationOnce(async () => { throw Error('offline') })
  await tick(0)
  await tick(minute - 1)
  assert.equal(count(), 1)
  fetch.mock.mockImplementationOnce(() => new Promise(() => {}))
  await tick(1)
  assert.equal(count(), 2)
  stop()
  assert.equal(fetch.mock.calls[1].arguments[1].signal.aborted, true)
})

test('a failed ping cannot override a more recent successful API call', async t => {
  const { tick, fetch, count } = setup(t)
  let finish
  fetch.mock.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  await tick(0)
  await tick(5000)
  await apiFetch('/list')
  finish({ ok: false })
  await tick(0)
  await tick(9 * minute)
  assert.equal(count(), 2)
  await tick(minute)
  assert.equal(count(), 3)
})

test('failed writes propagate once and do not reset the deadline', async t => {
  const { tick, fetch, count } = setup(t)
  await tick(0)
  await tick(9 * minute)
  fetch.mock.mockImplementationOnce(async () => { throw Error('unavailable') })
  await assert.rejects(apiFetch('/save', { method: 'POST' }), /unavailable/)
  await tick(minute)
  assert.equal(count(), 3)
  assert.equal(fetch.mock.calls[2].arguments[0].pathname, '/ping')
})
