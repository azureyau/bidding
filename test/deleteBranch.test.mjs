import assert from 'node:assert/strict'
import test from 'node:test'
import { branchRequest } from '../lib/deleteBranch.mjs'
import { listingHeaders } from '../lib/listings.mjs'

const target = { player: 'daniel', rootId: 'b', parentId: null, user: 'jeff' }
const preview = { ...target, bidName: '1c', count: 3, revision: '1'.repeat(64) }

test('preview and confirmation bind the account, profile, selected bid and parent', async () => {
  const request = async (path, options, user) => {
    assert.equal(user, 'jeff')
    assert.equal(listingHeaders(path, 'sample', 'jeff', user).Authorization, 'JWT sample')
    if (options.method === 'POST') {
      assert.equal(path, 'daniel/delete-preview?objID=b')
      assert.deepEqual(JSON.parse(options.body), { parentId: null })
      return Response.json(preview)
    }
    assert.equal(options.method, 'DELETE')
    assert.equal(path, 'daniel?objID=b')
    assert.deepEqual(JSON.parse(options.body), { parentId: null, revision: preview.revision })
    return Response.json({ player: 'daniel', rootId: 'b', deletedCount: 3 })
  }
  const plan = await branchRequest(request, target)
  assert.equal((await branchRequest(request, target, plan)).deletedCount, 3)
})

test('changed target or user cannot submit an old preview', async () => {
  for (const change of [{ rootId: 'c' }, { parentId: 'x' }, { player: 'test' }, { user: 'daniel' }]) {
    await assert.rejects(branchRequest(assert.fail, { ...target, ...change }, preview),
      /Access denied|preview the current/)
  }
})

test('malformed preview or incomplete deletion is never accepted as success', async () => {
  await assert.rejects(branchRequest(async () => Response.json({}), target), /Preview unavailable/)
  await assert.rejects(branchRequest(async () => Response.json({ ...target, deletedCount: 2 }),
    target, preview), /not confirmed/)
})
