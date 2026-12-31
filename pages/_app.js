import '@/styles/globals.css'
import 'bootstrap/dist/css/bootstrap.min.css'
import Layout from '@/src/Component/layout'
import { loggedInAtom } from '@/store'
import { Provider, createStore } from 'jotai'
import { SWRConfig } from 'swr'
import RouteGuard from '@/src/Component/RouteGuard'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/router'
import { startSmartPing } from '@/lib/smartPing.mjs'
import { sessionUser, watchSession } from '@/lib/authenticate'

const swr = {
  provider: () => new Map(),
}

export default function App({ Component, pageProps }) {
  const router = useRouter()
  const [token, setToken] = useState(undefined)
  useEffect(() => watchSession(setToken), [])
  useEffect(() => startSmartPing(process.env.NEXT_PUBLIC_API_URL), [])

  // Never share cached bids or selected rows between accounts or players.
  const player = router.query.playerName
  const user = sessionUser(token)
  if (token === undefined) return null
  return (
    <PlayerScope key={JSON.stringify([player, user])} user={user}>
      <Component {...pageProps} />
    </PlayerScope>
  )
}

function PlayerScope({ user, children }) {
  const store = useMemo(() => {
    const state = createStore()
    state.set(loggedInAtom, user)
    return state
  }, [user])

  return (
    <Provider store={store}>
      <SWRConfig value={swr}>
        <RouteGuard>
          <Layout>{children}</Layout>
        </RouteGuard>
      </SWRConfig>
    </Provider>
  )
}
