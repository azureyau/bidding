import { useEffect } from 'react'
import MainFrame from '@/src/Component/MainFrame'
import useSWR from 'swr'
import { useRouter } from 'next/router'
import ControlBar from '@/src/Component/ControlBar'
import { useAtomValue } from 'jotai'
import { fetchListing } from '@/lib/authenticate'
import { listingKey } from '@/lib/listings.mjs'
import { biddingSeqAtom, loggedInAtom } from '@/store'

export default function Player() {
  const router = useRouter()
  const { playerName } = router.query
  const sequence = useAtomValue(biddingSeqAtom)
  const user = useAtomValue(loggedInAtom)
  const key = listingKey(playerName, user, sequence)
  const { data, error, mutate } = useSWR(key, fetchListing, {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    keepPreviousData: false,
  })

  useEffect(() => {
    if (error?.status === 403) router.replace('/restricted')
    if (error?.status === 401) router.replace('/login')
  }, [error, router])

  if (!key) return null
  if (error) return (
    <div role="alert">
      {error.message}{' '}
      {![401, 403].includes(error.status) && (
        <button type="button" onClick={() => mutate()}>Retry</button>
      )}
    </div>
  )
  if (!data) return <p role="status">Loading bids…</p>

  const letterOrder = { p: 0, c: 1, d: 2, h: 3, s: 4, n: 5 }
  const sortResponse = (arr) => {
    arr.sort((a, b) => {
      // If 'p' is involved, it should come first
      if (a.bidName === 'p') return -1
      if (b.bidName === 'p') return 1

      // Split the bid into number and letter parts
      const [aNum, aLetter] = [
        parseInt(a.bidName),
        a.bidName[a.bidName.length - 1],
      ]
      const [bNum, bLetter] = [
        parseInt(b.bidName),
        b.bidName[b.bidName.length - 1],
      ]

      // Compare numbers first
      if (aNum !== bNum) {
        return aNum - bNum
      }

      // Compare letters based on custom order
      return letterOrder[aLetter] - letterOrder[bLetter]
    })
  }

  function onSaved(saved) {
    if (!saved) return mutate()
    return mutate((bids) => bids?.map((bid) => bid._id === saved._id ? saved : bid))
  }

  const options = [...data]
  sortResponse(options)
  const name = playerName[0].toUpperCase() + playerName.slice(1)
  return (
    <>
      <ControlBar player={name} />
      <MainFrame playerName={playerName} options={options} onSaved={onSaved} />
    </>
  )
}
