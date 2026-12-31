import test from 'node:test'
import assert from 'node:assert/strict'
import bridge from '../lib/templateTree.cjs'
import { activeDraft, blank, modify, switchMode, sequenceIds, countNodes } from '../lib/templateDraft.mjs'
const { calls, inspect, label } = bridge
const step = (n, children = []) => ({ ...blank(n), meaning: 'Test', children })
const fixed = value => ({ ...step(1), mode: 'fixed', value })

test('default mode and step boundaries including NT', () => {
  assert.equal(blank().mode, 'relative')
  assert.equal(calls.length, 35)
  assert.equal(label('3n'), '3NT')
  for (let i = 0; i < calls.length; i++) {
    const v = inspect([step(1)], calls[i])
    assert.equal(v.tree[0].bidName, calls[i + 1])
    assert.equal(v.errors.length, i === 34 ? 1 : 0)
  }
})

test('moving a parent recalculates relative children, leaves fixed bids intact and supports undo', () => {
  const source = [step(1, [step(1), fixed('4n')]), step(3)]
  const moved = modify(source, [0], { value: 2 })
  assert.equal(source[0].value, 1)
  const view = inspect(moved, '2n')
  assert.deepEqual(view.tree[0].children.map(n => n.bidName), ['3h', '4n'])
  assert.equal(view.tree[1].bidName, '3h')
  assert.deepEqual(switchMode('fixed', '2n', '3d'), { mode: 'fixed', value: '3d' })
  assert.deepEqual(switchMode('relative', '2n', '3d'), { mode: 'relative', value: 2 })
})

test('add sibling and child, remove draft subtree without renumbering or mutating source', () => {
  const source = [step(1), step(3)]
  const nested = modify(source, [0])
  assert.equal(nested[0].children[0].value, 1)
  assert.equal(modify(nested, [0]).at(0).children[1].value, 2)
  assert.equal(modify(source, [])[2].value, 2)
  assert.equal(countNodes(nested), 3)
  assert.deepEqual(modify(nested, [0], null), [step(3)])
  assert.equal(countNodes(source), 2)
})

test('default keeps original branch, explicit replace applies all levels, retarget resets consent', () => {
  const existing = [{ _id: 'id', bidName: '3c' }]
  const source = [step(1, [step(1)]), step(2)]
  assert.equal(inspect(source, '2n', existing).adding, 1)
  const changed = modify(source, [0], { replaceId: 'id' })
  assert.equal(inspect(changed, '2n', existing).adding, 3)
  assert.equal(modify(changed, [0], { value: 3 })[0].replaceId, undefined)
  assert.equal(modify(changed, [0], { skip: true })[0].replaceId, undefined)
  assert.deepEqual(inspect(source, '2n', existing).kept, ['3c'])
})

test('fixed collisions, lower calls and overflow block review, skipped branches do not', () => {
  assert.ok(inspect([step(1), fixed('3c')], '2n').errors.length)
  assert.ok(inspect([fixed('3h')], '3s').errors.length)
  assert.ok(inspect([fixed('7n')], '7s').adding)
  assert.equal(inspect([{ ...step(2), skip: true }, step(1)], '7s').adding, 1)
  assert.deepEqual(sequenceIds([{ _id: 'ask' }, { universal: true, bidName: 'p' }]), ['ask', 'p'])
})

test('an excluded unfinished step is omitted and an unchecked match sends no children', () => {
  const nodes = [step(1, [blank('')]), { ...blank(''), skip: true }, step(3)]
  const view = inspect(nodes, '2n', [{ _id: 'old', bidName: '3c' }])
  assert.deepEqual(activeDraft(nodes, view.tree), [step(1), step(3)])
  assert.equal(nodes[0].children.length, 1)
})
