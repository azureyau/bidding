import test from 'node:test'
import assert from 'node:assert/strict'
import { listingKey, readBids, listingHeaders, updateExplanation } from '../lib/listings.mjs'

for (const player of ['daniel', 'danielfv']) {
  test(player + ' uses the member credential for opening and follow-up bids', async () => {
    for (const sequence of [[], [{ _id: 'abc' }, { universal: true }]]) {
      const key = listingKey(player, 'jeff', sequence)
      const result = await readBids(key, async (path, options, user) => {
        assert.equal(path, player + (sequence.length ? '?objID=abc' : ''))
        assert.equal(options.cache, 'no-store')
        assert.equal(listingHeaders(path, 'sample', 'jeff', user).Authorization, 'JWT sample')
        return new Response('[]')
      })
      assert.deepEqual(result, [])
    }
  })

  test(player + ' rejects missing or changed sessions before fetching', () => {
    for (const user of [null, 'rani']) assert.equal(listingKey(player, user, []), null)
    for (const user of [null, 'daniel']) {
      assert.throws(() => listingHeaders(player, 'sample', user, 'jeff'), { status: 401 })
    }
    assert.throws(() => listingHeaders(player, null, null), { status: 401 })
    assert.throws(() => listingHeaders(player, 'sample', 'rani'), { status: 403 })
  })
}

test('cache separates profiles, users and selected bids', () => {
  const keys = ['standard', 'rani', 'daniel', 'danielfv'].flatMap(player =>
    ['jeff', 'daniel'].flatMap(user => [[], [{ _id: 'abc' }]].map(sequence =>
      JSON.stringify(listingKey(player, user, sequence)))))
  assert.equal(new Set(keys).size, 16)
  assert.deepEqual(listingHeaders('standard', null, null, null), {})
})

test('editing an explanation leaves vulnerability and other bid fields untouched', async () => {
  const request = async (path, options) => ({ path, ...options })
  const result = await updateExplanation('test', 'abc', 'Natural', request)
  assert.equal(result.path, 'test?objID=abc')
  assert.equal(result.method, 'PUT')
  const { update_date, ...fields } = JSON.parse(result.body)
  assert.ok(update_date)
  assert.deepEqual(fields, { meaning: 'Natural' })
})
