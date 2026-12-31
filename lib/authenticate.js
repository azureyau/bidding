import { apiFetch } from './smartPing.mjs'
import { listingHeaders, readBids } from './listings.mjs'
import { jwtDecode } from 'jwt-decode'
import { revokeSessions, validSession } from './session.mjs'

const key = 'access_token'
const changed = 'bidding-session'
const api = process.env.NEXT_PUBLIC_API_URL.replace(/\/+$/, '') + '/'

function decode(token) {
  try {
    const claims = jwtDecode(token)
    return validSession(claims) ? claims : null
  } catch {
    return null
  }
}

export function removeToken() {
  localStorage.removeItem(key)
  window.dispatchEvent(new Event(changed))
}

export function watchSession(onChange) {
  let timer
  function sync() {
    clearTimeout(timer)
    const token = localStorage.getItem(key)
    const claims = decode(token)
    if (token && !claims) localStorage.removeItem(key)
    onChange(claims ? token : null)
    if (claims?.exp !== undefined) {
      timer = setTimeout(sync, Math.min(2147483647, claims.exp * 1000 - Date.now()))
    }
  }
  sync()
  window.addEventListener(changed, sync)
  window.addEventListener('storage', sync)
  window.addEventListener('focus', sync)
  return () => {
    clearTimeout(timer)
    window.removeEventListener(changed, sync)
    window.removeEventListener('storage', sync)
    window.removeEventListener('focus', sync)
  }
}

export function sessionUser(token) {
  return decode(token)?.userName ?? null
}

export async function authenticateUser(userName, password) {
  const res = await apiFetch(api + 'login', {
    method: 'POST',
    body: JSON.stringify({ userName, password }),
    headers: { 'Content-Type': 'application/json' },
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Login failed')
  const claims = decode(data.token)
  if (!claims) throw new Error('Invalid or expired session. Please sign in again.')
  localStorage.setItem(key, data.token)
  window.dispatchEvent(new Event(changed))
  return claims.userName
}

// Only send credentials to the configured listings endpoint.
export async function requestListing(path, options = {}, expectedUser) {
  const token = localStorage.getItem(key)
  const user = sessionUser(token)
  if (token && !user) removeToken()
  const headers = listingHeaders(path, token, user, expectedUser)
  if (options.body) headers['Content-Type'] = 'application/json'

  const res = await apiFetch(api + 'listings/' + path, { ...options, headers })
  if (!res.ok) {
    if (res.status === 401 && token && token === localStorage.getItem(key)) removeToken()
    if (['POST', 'DELETE'].includes(options.method) && [400, 404, 409].includes(res.status)) {
      const body = await res.json().catch(() => null)
      if (body?.message) throw new Error(body.message)
    }
    const error = new Error(res.status === 401 ? 'Please sign in again.' :
      res.status === 403 ? 'Access denied.' : 'Request failed (' + res.status + ')')
    error.status = res.status
    throw error
  }
  return res
}

export function fetchListing(key) {
  return readBids(key, requestListing)
}

export async function logOutEverywhere(expectedUser) {
  const token = localStorage.getItem(key)
  if (sessionUser(token) !== expectedUser) throw new Error('Session changed. Please sign in again.')
  const revoked = await revokeSessions(api, token, apiFetch)
  if (localStorage.getItem(key) === token) removeToken()
  if (!revoked) throw new Error('Sign in again to log out all devices.')
}

export async function templateRequest(player, action, user, body = {}) {
  const token = localStorage.getItem(key)
  if (!user || sessionUser(token) !== user) throw new Error('Session changed. Sign in again.')
  const headers = listingHeaders(player, token, user, user)
  const res = await apiFetch(api + 'templates/' + encodeURIComponent(player) + '/' + encodeURIComponent(action), {
    method: 'POST', cache: 'no-store', body: JSON.stringify(body),
    headers: { ...headers, 'Content-Type': 'application/json' },
  })
  if (res.status === 401 && localStorage.getItem(key) === token) removeToken()
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) throw new Error(data?.message || 'Request failed. Refresh and check before retrying.')
  if (localStorage.getItem(key) !== token) throw new Error('Session changed. Refresh the page.')
  return data
}
