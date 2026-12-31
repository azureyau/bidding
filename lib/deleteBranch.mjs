export async function branchRequest(request, target, preview = null) {
  const { player, rootId, parentId, user } = target
  if (user !== 'jeff' || !rootId) throw new Error('Access denied.')
  const matches = result => result?.player === player && result?.rootId === rootId
  const valid = result => matches(result) && result.parentId === parentId &&
    Number.isSafeInteger(result.count) && result.count > 0 &&
    typeof result.revision === 'string' && /^[a-f0-9]{64}$/.test(result.revision)
  if (preview && !valid(preview)) throw new Error('Please preview the current bid again.')
  const path = player + (preview ? '' : '/delete-preview') + '?objID=' + encodeURIComponent(rootId)
  const response = await request(path, {
    method: preview ? 'DELETE' : 'POST',
    body: JSON.stringify({ parentId, revision: preview?.revision }),
  }, user)
  const result = await response.json().catch(() => null)
  if (!preview && valid(result) && typeof result.bidName === 'string') return result
  if (preview && matches(result) && result.deletedCount === preview.count) return result
  throw new Error(preview ? 'Deletion not confirmed. Refresh the list before retrying.' :
    'Preview unavailable. Refresh the list.')
}
