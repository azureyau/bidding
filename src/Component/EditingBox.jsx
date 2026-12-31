import { useRef, useState } from 'react'
import { requestListing } from '@/lib/authenticate'
import { updateExplanation } from '@/lib/listings.mjs'
import { editingModeAtom, loggedInAtom, selectionAtom } from '@/store'
import { useAtom } from 'jotai'
import { Button, Col, Container, Form, Row } from 'react-bootstrap'
import { useForm } from 'react-hook-form'

export default function EditingBox(props) {
  const [user] = useAtom(loggedInAtom)
  const [selection, setSelection] = useAtom(selectionAtom)
  const [_, setEditingMode] = useAtom(editingModeAtom)
  const { register, handleSubmit, formState: { isSubmitting } } = useForm({
    defaultValues: { meaning: selection.meaning },
  })
  const [warning, setWarning] = useState('')

  const pending = useRef(false)

  async function onSubmit(event) {
    event.preventDefault()
    if (pending.current) return
    pending.current = true
    setWarning('')
    try {
      await handleSubmit(submitForm)(event)
    } finally {
      pending.current = false
    }
  }

  async function submitForm(data) {
    try {
      const saved = await updateExplanation(
        props.playerName, selection._id, data.meaning, user, requestListing
      )
      setSelection(saved)
      setEditingMode(false)
      props.onSaved(saved)
    } catch (error) {
      setWarning(error.message)
    }
  }
  return (
    <>
      <p>editingBox</p>
      {warning && <p role='alert'>{warning}</p>}
      <Container>
        <Form id='edit-bid' onSubmit={onSubmit}>
          <Form.Group className='mb-3'>
            <Form.Label>Bid revising</Form.Label>
            <Form.Control type='text' value={selection.bidName} disabled />
          </Form.Group>

          <Form.Group className='mb-3'>
            <Form.Label>Explanation</Form.Label>
            <Form.Control
              type='text'
              placeholder='NAT'
              readOnly={isSubmitting}
              {...register('meaning')}
            />
          </Form.Group>

          <div key='vulnerability' className='mb-3'>
            <Form.Label>vulnerability: </Form.Label>{' '}
            <Form.Check
              inline
              label='Vul'
              id='vul'
              checked={selection.vul ?? false}
              disabled
            />
            <Form.Check
              inline
              label='Non'
              id='non'
              checked={selection.non_vul ?? false}
              disabled
            />
            <Form.Check
              inline
              label='FV'
              id='FV'
              checked={selection.fv ?? false}
              disabled
            />
            <Form.Check
              inline
              label='UF'
              id='UF'
              checked={selection.uf ?? false}
              disabled
            />
          </div>
        </Form>
        <Row>
          <Col md={3}>
            <Button disabled={isSubmitting} variant='primary' type='submit' form='edit-bid'>
              {isSubmitting ? 'Saving…' : 'Submit'}
            </Button>{' '}
          </Col>
          <Col md={3}>
            <Button disabled={isSubmitting} variant='secondary' onClick={() => setEditingMode(false)}>
              Cancel
            </Button>
          </Col>
        </Row>
      </Container>
    </>
  )
}
