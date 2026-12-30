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

test('old tokens without exp and expired sessions require login', () => {
  assert.equal(validSession({ userName: 'jeff' }), false)
  assert.equal(validSession({ exp: 3 }, 1000), false)
  assert.equal(validSession({ userName: 'jeff', exp: 3 }, 2999), true)
  assert.equal(validSession({ userName: 'jeff', exp: 3 }, 3000), false)
})
