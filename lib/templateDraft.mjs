import bridge from './templateTree.cjs'
const { calls, rank } = bridge

export function blank(value = 1) {
  return { mode: 'relative', value, meaning: '', children: [] }
}

export function nextResponse(group) {
  const used = new Set(group.filter(n => n.mode === 'relative').map(n => n.value))
  let value = 1
  while (used.has(value) && value < 34) value++
  return blank(value)
}

// All edits are immutable. The original and previous revisions stay independent.
export function modify(nodes, path, patch) {
  const [i, ...rest] = path
  if (i === undefined) return [...nodes, nextResponse(nodes)]
  if (!rest.length && patch === null) return nodes.filter((_, j) => j !== i)
  return nodes.map((node, j) => {
    if (i !== j) return node
    if (rest.length) return { ...node, children: modify(node.children, rest, patch) }
    if (!patch) return { ...node, children: modify(node.children, []) }
    const copy = { ...node, ...patch }
    if ('value' in patch || 'mode' in patch || 'skip' in patch) delete copy.replaceId
    return copy
  })
}

export function switchMode(mode, parent, current) {
  return mode === 'fixed'
    ? { mode, value: current || calls[rank(parent) + 1] || '7n' }
    : { mode, value: Math.max(1, rank(current) - rank(parent)) }
}

export function sequenceIds(sequence) {
  return sequence.map(b => b.universal && b.bidName === 'p' ? 'p' : b._id)
}

export function countNodes(nodes) {
  return nodes.reduce((total, n) => total + 1 + countNodes(n.children), 0)
}

// Skipped drafts may contain incomplete inputs. Unchecked matches only need
// their root for the server to verify the collision, never their descendants.
export function activeDraft(nodes, results) {
  return nodes.flatMap((node, i) => {
    const row = results[i]
    if (row.skip) return []
    return [{ ...node, children: row.keep ? [] : activeDraft(node.children, row.children) }]
  })
}
