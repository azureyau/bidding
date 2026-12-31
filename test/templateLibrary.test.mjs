import test from 'node:test'
import assert from 'node:assert/strict'
import { withSavedTemplate } from '../lib/templateLibrary.mjs'

test('new and copied templates keep distinct IDs and name order', () => {
  const original = { _id: 'a', name: 'Relay' }
  const copy = { _id: 'b', name: 'Relay' }
  const saved = { _id: 'c', name: 'Ask' }
  const initial = Object.freeze([original])
  assert.deepEqual(withSavedTemplate(withSavedTemplate(initial, copy), saved), [saved, original, copy])
})

test('editing replaces only the matching ID with the canonical tree and new version', () => {
  const original = { _id: 'a', name: 'Ask', version: 1 }
  const other = { _id: 'b', name: 'Relay' }
  const saved = { ...original, version: 2, name: 'Zoom', nodes: [{ meaning: 'New' }] }
  const updated = withSavedTemplate([original, other], saved)
  assert.deepEqual(updated, [other, saved])
  assert.deepEqual(withSavedTemplate(updated, saved), updated)
})
