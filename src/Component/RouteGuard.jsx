import { useEffect } from 'react'
import { useRouter } from 'next/router'
import { useAtomValue } from 'jotai'
import { loggedInAtom } from '@/store'
import { canView, players } from '@/lib/session.mjs'

export default function RouteGuard({ children }) {
  const router = useRouter()
  const user = useAtomValue(loggedInAtom)
  const player = router.query.playerName
  let redirect = null
  if (router.isReady && router.pathname === '/player/[playerName]') {
    if (!players.has(player)) redirect = '/'
    else if (!canView(player, user)) redirect = user ? '/restricted' : '/login'
  }

  useEffect(() => {
    if (redirect) router.replace(redirect)
  }, [redirect, router])

  return router.isReady && !redirect ? children : null
}
