import { useEffect, useRef, useState } from 'react'
import { Modal } from 'react-bootstrap'
import { useSetAtom } from 'jotai'
import { selectionAtom } from '@/store'
import { templateRequest } from '@/lib/authenticate'
import { canView, players } from '@/lib/session.mjs'
import { activeDraft, blank, countNodes, sequenceIds } from '@/lib/templateDraft.mjs'
import { withSavedTemplate } from '@/lib/templateLibrary.mjs'
import bridge from '@/lib/templateTree.cjs'
import TemplateTree, { CallPicker } from './TemplateTree'
import css from './Templates.module.css'

const { inspect, label, rank } = bridge

function ReviewTree({ nodes, results }) {
  return (
    <ul>
      {nodes.map((node, i) => {
        const result = results[i]
        if (result.skip) return null
        return (
          <li key={i}>
            <strong>{label(result.bidName)}</strong> · {result.keep ? 'Keep entire original branch' : node.meaning}
            {!result.keep && node.children.length > 0 && <ReviewTree nodes={node.children} results={result.children} />}
          </li>
        )
      })}
    </ul>
  )
}

export function TemplateStudio({ player, user, auction, options = [], onApplied, onBusy }) {
  const [library, setLibrary] = useState(null)
  const [refresh, setRefresh] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState(null)
  const [history, setHistory] = useState([])
  const [sample, setSample] = useState(auction?.bidName || '2n')
  const [review, setReview] = useState(null)
  const [confirm, setConfirm] = useState(false)
  const pending = useRef(false)
  const top = useRef(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    templateRequest(player, 'list', user)
      .then(items => { if (active) setLibrary(items) })
      .catch(err => { if (active) setError(err.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [player, user, refresh])

  function scrollTop() {
    top.current?.scrollIntoView({ block: 'start' })
  }
  async function run(fn) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    onBusy?.(true)
    setError('')
    setNotice('')
    try {
      await fn()
    } catch (err) {
      setError(err.message)
      setReview(null)
      setConfirm(false)
      scrollTop()
    } finally {
      pending.current = false
      setBusy(false)
      onBusy?.(false)
    }
  }
  function start(action, item = {}) {
    const initial = item.nodes || [blank()]
    setDraft({
      action, name: action === 'copy' ? item.name + ' copy' : item.name || '',
      shared: action === 'edit' ? item.shared : [],
      id: action === 'edit' ? item._id : undefined,
      version: action === 'edit' ? item.version : undefined,
      initial,
    })
    setSample(auction?.bidName || '2n')
    setHistory([initial])
    setReview(null)
    setConfirm(false)
    setNotice('')
    setError('')
    scrollTop()
  }
  function back() {
    setDraft(null)
    setReview(null)
    setError('')
    setConfirm(false)
    scrollTop()
  }
  function reload() {
    setError('')
    setRefresh(value => value + 1)
  }
  const nodes = history.at(-1)
  const applying = draft?.action === 'apply'
  const base = applying ? auction.bidName : sample
  const view = draft && inspect(nodes, base, applying ? options : [])
  const payload = () => ({
    nodes: activeDraft(nodes, view.tree), parentId: auction.parentId, sequence: auction.sequence,
  })

  async function preview() {
    const result = await templateRequest(player, 'preview', user, payload())
    const replacements = view.tree.filter(n => n.current && !n.keep && !n.skip).map(n => n.bidName)
    if (result.askingBid !== base.toLowerCase() || result.adding !== view.adding || result.kept.join() !== view.kept.join() ||
        result.replaced.map(n => n.bidName).join() !== replacements.join()) {
      throw new Error('The bid list changed. Close this window and refresh the page.')
    }
    setReview(result)
    setConfirm(false)
    scrollTop()
  }
  async function apply() {
    const result = await templateRequest(player, 'apply', user, {
      ...payload(), revision: review.revision, confirmReplace: confirm,
    })
    if (result.revision !== review.revision) throw new Error('Save not confirmed. Refresh the list.')
    onApplied(result)
  }
  async function save() {
    const { id, version, shared, name } = draft
    const saved = await templateRequest(player, 'save', user, { id, version, name, shared, nodes })
    if (library && saved?._id && saved.version && Array.isArray(saved.nodes)) {
      setLibrary(items => withSavedTemplate(items, saved))
    } else {
      // Recover the complete list if it was unavailable at save time.
      reload()
    }
    back()
    setNotice('Template saved. Existing auctions are unchanged.')
  }
  async function remove(item) {
    if (!window.confirm('Delete template “' + item.name + '”? Applied bids will stay in place.')) return
    await templateRequest(player, 'remove', user, { id: item._id, version: item.version })
    setNotice('Template removed.')
    reload()
  }
  async function capture() {
    const result = await templateRequest(player, 'capture', user, { sequence: auction.sequence })
    start('new', { ...result, name: label(auction.bidName) + ' responses' })
  }

  return (
    <div ref={top} className={css.studio} style={{ scrollMarginTop: '5rem' }}>
      {error && <div role="alert" className="alert alert-danger">{error}</div>}
      {notice && <div role="status" className="alert alert-success">{notice}</div>}
      {busy && <div role="status" className="small mb-2">Working…</div>}
      <fieldset disabled={busy}>
        {!draft ? (
          <>
            <div className={css.tools}>
              <span>{auction ? 'Responses to ' + label(base) : 'Response templates'} · {player}</span>
              <button className="btn btn-primary" onClick={() => start('new')}>+ New template</button>
              {auction && <button className="btn btn-outline-primary" onClick={() => run(capture)}
                disabled={!options.some(b => !b.universal)}>Save responses as template</button>}
            </div>
            <p className="text-secondary small">Each application creates independent bids. Editing a template never changes an auction.</p>
            {loading ? <p role="status">Loading templates…</p> : (
              <>
                {error && <button className="btn btn-outline-secondary" onClick={reload}>Reload templates</button>}
                {!library?.length && !error && <p className={css.banner}>No templates here yet. Start with a relative step, then add responses at any level.</p>}
                {library?.map(item => {
                  const own = item.owner === user && item.profile === player
                  return (
                    <div key={item._id} className={css.card}>
                      <div>
                        <strong>{item.name}</strong><br />
                        <small>{countNodes(item.nodes)} bids · {item.profile} · {item.owner} · v{item.version}</small>
                        {own && item.shared.length > 0 && <div><small>Shared with {item.shared.join(', ')}</small></div>}
                      </div>
                      <div className="d-flex gap-2 flex-wrap">
                        {auction && <button className="btn btn-primary btn-sm" onClick={() => start('apply', item)}>Preview</button>}
                        <button className="btn btn-outline-secondary btn-sm" onClick={() => start('copy', item)}>Copy</button>
                        {own && <button className="btn btn-outline-primary btn-sm" onClick={() => start('edit', item)}>Edit</button>}
                        {own && <button className="btn btn-outline-danger btn-sm" onClick={() => run(() => remove(item))}>Delete</button>}
                      </div>
                    </div>
                  )
                })}
              </>
            )}
          </>
        ) : review ? (
          <>
            <h5>Review changes · {player} · {label(base)}</h5>
            {canView(player, null) && <p>Anyone can read bids you publish to this public profile.</p>}
            <div className={css.banner}>
              <strong>{review.adding} new bids</strong> · {review.kept.length} matched branches kept · {review.deleting} bids to delete
            </div>
            {review.deleting > 0 && (
              <div className="alert alert-danger">
                <strong>Permanent replacements</strong>
                {review.replaced.map(item => <div key={item.bidName}>{label(item.bidName)} · {item.meaning} ({item.count} bids)</div>)}
              </div>
            )}
            <div className={css.summary}><ReviewTree nodes={nodes} results={view.tree} /></div>
            <p className="small text-secondary mt-2">All unlisted branches stay unchanged.</p>
            {review.deleting > 0 && <label className={css.check}>
              <input type="checkbox" checked={confirm} onChange={e => setConfirm(e.target.checked)} />
              I understand that {review.deleting} existing bids will be permanently deleted.
            </label>}
            <div className={css.actions}>
              <button className="btn btn-outline-secondary" onClick={() => setReview(null)}>Back to preview</button>
              <button className={'ms-auto btn ' + (review.deleting ? 'btn-danger' : 'btn-primary')}
                disabled={!!review.deleting && !confirm} onClick={() => run(apply)}>Confirm &amp; apply</button>
            </div>
          </>
        ) : (
          <>
            {applying ? (
              <div className={css.banner}>
                <strong>{draft.name} · {player} · {label(base)}</strong>
                <div className="small">Edit this copy only. Remove drops a draft branch. Existing branches stay intact unless explicitly replaced.</div>
              </div>
            ) : (
              <>
                <div className="row g-2">
                  <label className="col-8">Template name
                    <input className="form-control" maxLength={100} value={draft.name}
                      onChange={e => setDraft({ ...draft, name: e.target.value })} />
                  </label>
                  <div className="col-4">Example ask
                    <CallPicker title="Example asking bid" value={sample} change={setSample} />
                  </div>
                </div>
                <div className={css.tools}>
                  <b>Also share with</b>
                  {[...players].filter(p => p !== player && canView(p, user)).map(p =>
                    <label className={css.check} key={p}>
                      <input type="checkbox" checked={draft.shared.includes(p)} onChange={e =>
                        setDraft({ ...draft, shared: e.target.checked ? [...draft.shared, p] : draft.shared.filter(v => v !== p) })} />
                      {p}
                    </label>)}
                </div>
                <p className="small text-secondary">Readers must have access to both profiles. Only the creator can edit the original in {player}.</p>
              </>
            )}
            <TemplateTree nodes={nodes} base={base} options={applying ? options : []}
              user={user} applying={applying} onChange={next => setHistory(h => [...h.slice(-49), next])} />
            <div className={css.actions}>
              <button className="btn btn-outline-secondary" onClick={back}>Cancel</button>
              <button className="btn btn-light" disabled={history.length < 2}
                onClick={() => setHistory(h => h.slice(0, -1))}>Undo</button>
              <button className="btn btn-light" onClick={() => setHistory([draft.initial])}>Reset tree</button>
              {applying ? (
                <button className="btn btn-primary ms-auto" disabled={!!view.errors.length || !view.adding}
                  onClick={() => run(preview)}>Review changes</button>
              ) : (
                <button className="btn btn-primary ms-auto" disabled={!draft.name.trim() || !nodes.length || !!view.errors.length}
                  onClick={() => run(save)}>{busy ? 'Saving…' : 'Save template'}</button>
              )}
            </div>
          </>
        )}
      </fieldset>
    </div>
  )
}

export function ApplyTemplate({ player, sequence, options, user, onSaved }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const setSelection = useSetAtom(selectionAtom)
  const parent = [...sequence].reverse().find(b => !b.universal)
  if (!user || !parent || rank(parent.bidName) < 0) return null
  const auction = { parentId: parent._id, bidName: parent.bidName, sequence: sequenceIds(sequence) }
  function done(summary) {
    setSelection(null)
    setResult(summary)
    setOpen(false)
    onSaved()
  }
  return (
    <>
      <button className="btn btn-outline-primary ms-2" onClick={() => { setResult(null); setOpen(true) }}>
        Apply template · {label(parent.bidName)}
      </button>
      {result && <div role="status" className="alert alert-success mt-2">
        Added {result.adding} bids. Removed {result.deleting}. Kept {result.kept.length} matching branches.
      </div>}
      <Modal show={open} onHide={() => { if (!busy) setOpen(false) }} size="xl" scrollable
        backdrop="static" aria-labelledby="template-title">
        <Modal.Header closeButton={!busy}>
          <Modal.Title id="template-title">Templates · {player} · {sequence.map(b => b.bidName === 'p' ? 'Pass' : label(b.bidName)).join(' → ')}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {open && <TemplateStudio player={player} user={user} auction={auction} options={options}
            onApplied={done} onBusy={setBusy} />}
        </Modal.Body>
      </Modal>
    </>
  )
}
