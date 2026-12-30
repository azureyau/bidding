import {
  addModeAtom,
  loggedInAtom,
  selectionAtom,
} from '@/store'
import BidOptions from './BidOptions'
import { useAtom } from 'jotai'
import { Button } from 'react-bootstrap'
import { useRouter } from 'next/router'
export default function BiddingBox(props) {
  const [selection] = useAtom(selectionAtom)
  const [loggedIn] = useAtom(loggedInAtom)
  const [, setAddMode] = useAtom(addModeAtom)
  const router = useRouter()
  return (
    <>
      <hr />
      <ul className='list-group'>
        {props.options.map((e, index) => (
          <BidOptions
            key={index}
            id={index}
            selected={e?._id == selection?._id}
            response={e}
          />
        ))}
      </ul>
      <Button
        className='btn btn-secondary'
        onClick={() => {
          if (loggedIn) setAddMode(true)
          else router.push('/login')
        }}
      >
        Add
      </Button>
    </>
  )
}
