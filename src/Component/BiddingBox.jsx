import {
  addModeAtom,
  loggedInAtom,
  selectionAtom,
} from '@/store'
import DeleteBranch from './DeleteBranch'
import BidOptions from './BidOptions'
import { useAtom } from 'jotai'
import { Button } from 'react-bootstrap'
import { useRouter } from 'next/router'
export default function BiddingBox(props) {
  const [selection] = useAtom(selectionAtom)
  const [loggedIn] = useAtom(loggedInAtom)
  const [, setAddMode] = useAtom(addModeAtom)
  const router = useRouter()
  const selected = props.options.find(bid => bid._id === selection?._id)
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
      {loggedIn === 'jeff' && selected && !selected.universal && (
        <DeleteBranch key={selected._id} bid={selected} player={props.playerName}
          user={loggedIn} onSaved={props.onSaved} />
      )}
    </>
  )
}
