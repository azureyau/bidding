import { useRef, useState } from 'react'
import { Button, Form, Modal } from 'react-bootstrap'
import { useAtomValue, useSetAtom } from 'jotai'
import { biddingSeqAtom, selectionAtom } from '@/store'
import { requestListing } from '@/lib/authenticate'
import { branchRequest } from '@/lib/deleteBranch.mjs'

export default function DeleteBranch({ bid, player, user, onSaved }) {
  const sequence = useAtomValue(biddingSeqAtom)
  const clearSelection = useSetAtom(selectionAtom)
  const parent = [...sequence].reverse().find(item => !item.universal)
  const target = { player, user, rootId: bid._id, parentId: parent?._id ?? null }
  const [open, setOpen] = useState(false)
  const [preview, setPreview] = useState(null)
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const confirmed = preview && (preview.count === 1 || confirmation === 'DELETE')

  async function run(deleting) {
    if (pending.current || (deleting && !confirmed)) return
    pending.current = true
    setBusy(true)
    setOpen(true)
    setError('')
    setConfirmation('')
    try {
      const result = await branchRequest(requestListing, target, deleting ? preview : null)
      if (!deleting) {
        setPreview(result)
        return
      }
      setOpen(false)
      clearSelection(null)
      onSaved()
    } catch (err) {
      setPreview(null)
      setError(err.message || 'Request failed. Refresh the list.')
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  function close() {
    if (pending.current) return
    setOpen(false)
    setPreview(null)
    setConfirmation('')
  }

  return (
    <>
      <Button type="button" className="ms-2" variant="outline-danger" onClick={() => run(false)}>
        Delete branch
      </Button>
      <Modal show={open} onHide={close} centered aria-labelledby="delete-title">
        <Modal.Header closeButton={!busy}>
          <Modal.Title id="delete-title">Delete bid and responses?</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="text-muted mb-1">{player} · {sequence.map(item => item.bidName).concat(bid.bidName).join(' → ')}</p>
          {error && <div role="alert" className="alert alert-danger">{error}</div>}
          {busy && !preview && <p role="status">Checking responses…</p>}
          {preview && (
            <>
              <p><strong>{preview.bidName}</strong> — {preview.meaning}</p>
              <p>This permanently deletes <strong>{preview.count} {preview.count === 1 ? 'bid' : 'bids'}</strong>,
                including the selected bid and {preview.count - 1} follow-up bids. This cannot be undone.</p>
              {preview.count > 1 && (
                <Form.Group controlId="confirm-branch">
                  <Form.Label>Type DELETE to confirm</Form.Label>
                  <Form.Control autoComplete="off" value={confirmation} disabled={busy}
                    onChange={event => setConfirmation(event.target.value)} />
                </Form.Group>
              )}
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button type="button" variant="secondary" disabled={busy} onClick={close}>Cancel</Button>
          {error && <Button type="button" onClick={() => { close(); onSaved() }}>Refresh list</Button>}
          {preview && (
            <Button type="button" variant="danger" disabled={busy || !confirmed} onClick={() => run(true)}>
              {busy ? 'Deleting…' : 'Delete permanently'}
            </Button>
          )}
        </Modal.Footer>
      </Modal>
    </>
  )
}
