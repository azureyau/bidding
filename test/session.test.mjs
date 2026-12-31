import test from 'node:test'
import assert from 'node:assert/strict'
import { canView, validSession } from '../lib/session.mjs'

test('private players require membership', () => {
  for (const player of ['daniel', 'danielfv']) {
    for (const user of [null, 'rani']) assert.equal(canView(player, user), false)
    for (const user of ['jeff', 'daniel']) assert.equal(canView(player, user), true)
  }
  assert.equal(canView('standard', null), true)
})

test('allow indefinite sessions but honor existing expiration dates', () => {
  assert.equal(validSession({ userName: 'jeff' }), true)
  assert.equal(validSession({ userName: 'jeff', exp: null }), false)
  assert.equal(validSession({ exp: 3 }, 1000), false)
  assert.equal(validSession({ userName: 'jeff', exp: 3 }, 2999), true)
  assert.equal(validSession({ userName: 'jeff', exp: 3 }, 3000), false)
})

test('revoke only the authenticated account and require confirmation from the API', async () => {
  const { revokeSessions } = await import('../lib/session.mjs')
  for (const status of [204, 401, 500, 200]) {
    const request = async (url, options) => {
      assert.equal(url, '/api/sessions/revoke-all')
      assert.deepEqual(options, { method: 'POST', headers: { Authorization: 'JWT sample' } })
      return new Response(null, { status })
    }
    const result = revokeSessions('/api/', 'sample', request)
    if (status === 204 || status === 401) assert.equal(await result, status === 204)
    else await assert.rejects(result, /Could not revoke/)
  }
})
