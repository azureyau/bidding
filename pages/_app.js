import '@/styles/globals.css'
import 'bootstrap/dist/css/bootstrap.min.css'
import Layout from '@/src/Component/layout'
import { loggedInAtom } from '@/store'
import { Provider, createStore } from 'jotai'
import { SWRConfig } from 'swr'
import RouteGuard from '@/src/Component/RouteGuard'
import { useEffect, useMemo, useState } from 'react'
import { fetchListing, sessionUser, watchSession } from '@/lib/authenticate'

const swr = {
  fetcher: fetchListing,
  provider: () => new Map(),
  shouldRetryOnError: (error) => ![401, 403, 404].includes(error.status),
}

export default function App({ Component, pageProps, router }) {
  const [token, setToken] = useState(undefined)
  useEffect(() => watchSession(setToken), [])
  useEffect(() => {
    fetch(new URL('/ping', process.env.NEXT_PUBLIC_API_URL)).catch(() => {})
  }, [])

  // Never share cached bids or selected rows between accounts or players.
  const player = router.query.playerName
  const store = useMemo(() => {
    const state = createStore()
    state.set(loggedInAtom, sessionUser(token))
    return state
  }, [token, player])

  if (token === undefined) return null
  return (
    <Provider store={store}>
      <SWRConfig key={sessionUser(token) ?? 'guest'} value={swr}>
        <RouteGuard>
          <Layout>
            <Component {...pageProps} />
          </Layout>
        </RouteGuard>
      </SWRConfig>
    </Provider>
  )
}
