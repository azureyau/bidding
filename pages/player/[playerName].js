import { useEffect } from 'react'
import MainFrame from '@/src/Component/MainFrame'
import useSWR from 'swr'
import { useRouter } from 'next/router'
import ControlBar from '@/src/Component/ControlBar'
import { useAtomValue } from 'jotai'
import { biddingSeqAtom } from '@/store'

export default function Player() {
  const router = useRouter()
  const { playerName } = router.query
  const sequence = useAtomValue(biddingSeqAtom)
  const parent = [...sequence].reverse().find((bid) => !bid.universal)
  const path = parent ? playerName + '?objID=' + parent._id : playerName
  const { data, error, mutate } = useSWR(path)

  useEffect(() => {
    if (error?.status === 403) router.replace('/restricted')
    if (error?.status === 401) router.replace('/login')
  }, [error, router])

  if (error) return <p role="alert">{error.message}</p>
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

  const options = [...data]
  sortResponse(options)
  const name = playerName[0].toUpperCase() + playerName.slice(1)
  return (
    <>
      <ControlBar player={name} />
      <MainFrame playerName={playerName} options={options} onSaved={() => mutate()} />
    </>
  )
}
