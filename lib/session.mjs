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
