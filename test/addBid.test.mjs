import test from 'node:test'
import assert from 'node:assert/strict'
import { confirmAddedBid } from '../lib/addBid.mjs'

test('empty, malformed or incomplete success responses keep the form open by rejecting', async () => {
  for (const body of ['', '<html>', '{}', 'null']) {
    await assert.rejects(confirmAddedBid(new Response(body, { status: 201 })), /not confirmed/)
  }
})

test('only a 201 with a saved ID confirms an addition', async () => {
  const body = JSON.stringify({ _id: 'new' })
  await assert.rejects(confirmAddedBid(new Response(body, { status: 200 })))
  assert.equal((await confirmAddedBid(new Response(body, { status: 201 })))._id, 'new')
})
