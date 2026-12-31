const privatePlayers = new Set(['daniel', 'danielfv'])
export const players = new Set([...privatePlayers, 'standard', 'rani', 'jacky', 'test'])

// UI only. The API independently verifies the JWT and permissions.
export function canView(player, userName) {
  return !privatePlayers.has(player) || userName === 'daniel' || userName === 'jeff'
}

export function validSession(claims, now = Date.now()) {
  return typeof claims?.userName === 'string' && !!claims.userName.trim() &&
    (claims.exp === undefined || (Number.isFinite(claims.exp) && claims.exp * 1000 > now))
}

export async function revokeSessions(api, token, request = fetch) {
  if (!token) throw new Error('Please sign in again.')
  const response = await request(api + 'sessions/revoke-all', {
    method: 'POST',
    headers: { Authorization: 'JWT ' + token },
  })
  if (response.status === 401) return false
  if (response.status !== 204) throw new Error('Could not revoke sessions. Please try again.')
  return true
}
