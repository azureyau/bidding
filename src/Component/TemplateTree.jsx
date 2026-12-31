import { useState } from 'react'
import bridge from '@/lib/templateTree.cjs'
import { modify, switchMode } from '@/lib/templateDraft.mjs'
import css from './Templates.module.css'

const { calls, label, inspect } = bridge

export function CallPicker({ value, change, title }) {
  return (
    <select className="form-select form-select-sm" aria-label={title} value={value}
      onChange={e => change(e.target.value)}>
      {calls.map(call => <option key={call} value={call}>{label(call)}</option>)}
    </select>
  )
}

export default function TemplateTree({ nodes, base, options, user, onChange, applying }) {
  const [closed, setClosed] = useState(new Set())
  const { tree, errors, adding, kept } = inspect(nodes, base, options)
  function edit(path, patch) {
    if (patch === null) setClosed(new Set())
    else if (!patch && closed.has(path.join('.'))) toggle(path.join('.'))
    onChange(modify(nodes, path, patch))
  }
  function toggle(key) {
    const next = new Set(closed)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setClosed(next)
  }
  function render(group, results, parent, path = []) {
    return group.map((node, i) => {
      const here = [...path, i]
      const key = here.join('.')
      const { bidName, error, current, keep, children } = results[i]
      const folded = closed.has(key)
      const inactive = node.skip || keep
      const change = patch => edit(here, patch)
      return (
        <div className={css.branch} key={key}>
          <div className={css.node} data-status={error ? 'invalid' : keep || node.skip ? 'keep' : current ? 'replace' : 'new'}>
            <div className={css.row}>
              {applying && <label className={css.check}>
                <input type="checkbox" checked={!node.skip}
                  onChange={e => change({ skip: !e.target.checked })} /> Apply
              </label>}
              <strong className={css.call}>{label(bidName)}</strong>
              {applying && <small className="fw-semibold">
                {node.skip ? 'Skipped' : error ? 'Check bid' : keep ? 'Keep original' : current ? 'Replace' : 'New'}
              </small>}
              <select className="form-select form-select-sm" aria-label={'Mode ' + key}
                value={node.mode} onChange={e => change(switchMode(e.target.value, parent, bidName))}>
                <option value="relative">Relative Step</option>
                <option value="fixed">Fixed Bid</option>
              </select>
              {node.mode === 'relative' ? (
                <div className={css.step}>+
                  <input type="number" min="1" max="34" aria-label={'Step ' + key}
                    className="form-control form-control-sm" value={node.value}
                    onChange={e => change({ value: e.target.value === '' ? '' : Number(e.target.value) })} />
                </div>
              ) : <CallPicker value={node.value} title={'Bid ' + key} change={value => change({ value })} />}
              <button type="button" className="btn btn-sm btn-outline-danger ms-auto"
                title="Remove this draft branch" onClick={() => change(null)}>Remove</button>
            </div>
            {current && !node.skip && (
              <div className={css.match}>
                <div><b>Existing {label(current.bidName)}</b> · {current.meaning}</div>
                {user === 'jeff' && <label className={css.check}>
                  <input type="checkbox" checked={node.replaceId === current._id}
                    onChange={e => change({ replaceId: e.target.checked ? current._id : undefined })} />
                  Replace Entire Branch
                </label>}
                <div>{keep ? 'Keep the existing bid and all its responses. Skip this template branch.'
                  : 'The existing bid and all its responses will be deleted.'}</div>
              </div>
            )}
            {error && <div className="text-danger small" role="alert">{error}</div>}
            {!node.skip && <textarea className="form-control form-control-sm mt-2" rows={1}
              aria-label={'Explanation ' + key} placeholder="Explanation" maxLength={4000}
              value={node.meaning} disabled={keep} onChange={e => change({ meaning: e.target.value })} />}
            {!inactive && (
              <div className="d-flex flex-wrap gap-2 mt-2">
                {node.children.length > 0 &&
                  <button type="button" className="btn btn-sm btn-light" aria-expanded={!folded}
                    onClick={() => toggle(key)}>{folded ? 'Show' : 'Hide'} responses ({node.children.length})</button>}
                {here.length < 34 && <button type="button" className="btn btn-sm btn-outline-primary"
                  onClick={() => change()}>+ Response</button>}
                <button type="button" className="btn btn-sm btn-link"
                  onClick={() => edit(path)}>+ Same level</button>
              </div>
            )}
          </div>
          {!inactive && !folded && bidName && node.children.length > 0 &&
            <div className={css.children}>{render(node.children, children, bidName, here)}</div>}
        </div>
      )
    })
  }
  return (
    <>
      <div className={css.tools}>
        <span>{applying ? adding + ' to add · ' + kept.length + ' branches kept' : 'Responses'}</span>
        <button type="button" className="btn btn-sm btn-light" onClick={() => setClosed(new Set())}>Expand all</button>
        <button type="button" className="btn btn-sm btn-light"
          onClick={() => setClosed(new Set(nodes.map((_, i) => String(i))))}>Collapse all</button>
      </div>
      {errors.length > 0 && <div className="alert alert-warning py-2">{errors.length} issue(s) for {label(base)}. {errors[0]}</div>}
      <div className={css.tree}>{render(nodes, tree, base)}</div>
      <button type="button" className="btn btn-sm btn-outline-primary my-2" onClick={() => edit([])}>
        + Response to {label(base)}
      </button>
    </>
  )
}
