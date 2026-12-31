import { canView, players } from './session.mjs'

export function listingKey(player, user, sequence) {
  if (!players.has(player) || !canView(player, user)) return null
  const parent = [...sequence].reverse().find((bid) => !bid.universal)
  return [player, user, parent?._id ?? null]
}

export async function readBids([player, user, id], request) {
  const path = id ? player + '?objID=' + encodeURIComponent(id) : player
  const response = await request(path, { cache: 'no-store' }, user)
  return response.json()
}

function sessionError() {
  return Object.assign(new Error('Please sign in again.'), { status: 401 })
}

export function listingHeaders(path, token, user, expectedUser) {
  const player = path.split('?')[0].replace(/\/delete-preview$/, '')
  if (!players.has(player)) throw new Error('Unknown player')
  if (expectedUser !== undefined && user !== expectedUser) throw sessionError()
  if (!canView(player, user)) {
    if (!user || !token) throw sessionError()
    throw Object.assign(new Error('Access denied.'), { status: 403 })
  }
  return token && user ? { Authorization: 'JWT ' + token } : {}
}

export async function updateExplanation(player, id, meaning, user, request) {
  // The API updates only the supplied fields. Leave read-only bid settings untouched.
  const response = await request(player + '?objID=' + encodeURIComponent(id), {
    method: 'PUT',
    body: JSON.stringify({
      meaning,
      author: user,
      update_date: new Date().toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    }),
  }, user)
  const saved = await response.json().catch(() => null)
  if (!id || saved?._id !== id || typeof saved.meaning !== 'string') {
    throw new Error('Save not confirmed. Check the bid list before retrying.')
  }
  return saved
}
