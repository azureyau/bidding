import { confirmAddedBid } from '@/lib/addBid.mjs'
import { useState } from 'react'
import { requestListing } from '@/lib/authenticate'
import { addModeAtom, biddingSeqAtom, loggedInAtom } from '@/store'
import { useAtom } from 'jotai'
import { Button, Col, Container, Form, Row } from 'react-bootstrap'
import { useForm } from 'react-hook-form'

export default function AddBox(props) {
  const {
    register,
    reset,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm()
  const [user] = useAtom(loggedInAtom)
  const [biddingSeq] = useAtom(biddingSeqAtom)
  const [_, setAddMode] = useAtom(addModeAtom)
  const [warning, setWarning] = useState('')

  const getBidRank = (bidValue) => {
    const match = bidValue
      ?.trim()
      .toLowerCase()
      .match(/^([1-7])([chdsn])$/)
    if (!match) return null

    const suitOrder = { c: 0, d: 1, h: 2, s: 3, n: 4 }
    return [Number(match[1]), suitOrder[match[2]]]
  }

  const validateBidName = (value) => {
    const trimmedValue = value?.trim()

    if (!trimmedValue) return 'Bid name is required'

    if (!/^[1-7][chdsn]$/i.test(trimmedValue)) {
      return 'Must be two characters: first is 1-7 and second is c/h/d/s/n'
    }

    const currentBid = [...(biddingSeq || [])]
      .reverse()
      .find((bid) => !bid?.universal && bid?.bidName)

    if (!currentBid?.bidName) return true

    const newRank = getBidRank(trimmedValue)
    const lastRank = getBidRank(currentBid.bidName)

    if (!newRank || !lastRank) return true

    const isLarger =
      newRank[0] > lastRank[0] ||
      (newRank[0] === lastRank[0] && newRank[1] > lastRank[1])

    return isLarger || 'The Bid must be larger than the current bid'
  }

  const submitForm = async (data) => {
    setWarning('')
    try {
      const newBidData = {
        bidName: data.bidName.trim().toLowerCase(),
        meaning: data.meaning.trim(),
        author: user,
        update_date: new Date().toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }), // Set to current date in specified format
        previous_seq: biddingSeq.map((bid) =>
          bid.universal && bid.bidName === 'p' && !bid._id ? 'p' : bid._id
        ),
        fv: data.fv || false,
        uf: data.uf || false,
        vul: data.vul || false,
        non_vul: data.non_vul || false,
      }
      const response = await requestListing(props.playerName, {
        method: 'POST',
        body: JSON.stringify(newBidData),
      }, user)
      await confirmAddedBid(response)
    } catch (error) {
      setWarning(error.message || 'Could not save the bid. Please try again.')
      return
    }
    reset()
    setAddMode(false)
    props.onSaved()
  }
  return (
    <>
      <p>AddBox</p>
      <Container>
        <Form id='add-bid' onSubmit={handleSubmit(submitForm)}>
          <Form.Group className='mb-3'>
            <Form.Label>Bid Name:</Form.Label>
            <Form.Control
              type='text'
              placeholder='1c'
              isInvalid={!!errors.bidName}
              {...register('bidName', {
                validate: validateBidName,
              })}
            />
            {errors.bidName && (
              <Form.Control.Feedback type='invalid'>
                {errors.bidName.message}
              </Form.Control.Feedback>
            )}
          </Form.Group>

          <Form.Group className='mb-3'>
            <Form.Label>Explanation</Form.Label>
            <Form.Control
              type='text'
              placeholder='NAT'
              isInvalid={!!errors.meaning}
              {...register('meaning', {
                validate: (value) => !!value?.trim() || 'Explanation is required',
              })}
            />
            <Form.Control.Feedback type='invalid'>
              {errors.meaning?.message}
            </Form.Control.Feedback>
          </Form.Group>

          <div key='vulnerability' className='mb-3'>
            <Form.Label>vulnerability: </Form.Label>{' '}
            <Form.Check
              inline
              label='Vul'
              name='vul'
              id='vul'
              {...register('vul', { value: true })}
              disabled
            />
            <Form.Check
              inline
              label='Non'
              name='non'
              id='non'
              {...register('non', { value: true })}
              disabled
            />
            <Form.Check
              inline
              label='FV'
              name='FV'
              id='FV'
              {...register('FV', { value: true })}
              disabled
            />
            <Form.Check
              inline
              label='UF'
              name='UF'
              id='UF'
              {...register('UF', { value: true })}
              disabled
            />
          </div>
        </Form>
        {warning && <div className='alert alert-danger' role='alert'>{warning}</div>}
        <Row>
          <Col md={3}>
            <Button variant='primary' form='add-bid' type='submit' disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : 'Submit'}
            </Button>{' '}
          </Col>
          <Col md={3}>
            <Button variant='secondary' disabled={isSubmitting} onClick={() => setAddMode(false)}>
              Cancel
            </Button>
          </Col>
        </Row>
      </Container>
    </>
  )
}
