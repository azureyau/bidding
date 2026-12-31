import {
  addModeAtom,
  biddingSeqAtom,
  loggedInAtom,
  selectionAtom,
} from '@/store'
import { ApplyTemplate } from './TemplateStudio'
import DeleteBranch from './DeleteBranch'
import BidOptions from './BidOptions'
import { useAtom } from 'jotai'
import { Button } from 'react-bootstrap'
import { useRouter } from 'next/router'
export default function BiddingBox(props) {
  const [sequence] = useAtom(biddingSeqAtom)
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
      <ApplyTemplate key={JSON.stringify(sequence.map(b => b._id || b.bidName))}
        player={props.playerName} sequence={sequence} options={props.options}
        user={loggedIn} onSaved={props.onSaved} />
      {loggedIn === 'jeff' && selected && !selected.universal && (
        <DeleteBranch key={selected._id} bid={selected} player={props.playerName}
          user={loggedIn} onSaved={props.onSaved} />
      )}
    </>
  )
}
