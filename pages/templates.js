import { useState } from 'react'
import Link from 'next/link'
import { useAtomValue } from 'jotai'
import { loggedInAtom } from '@/store'
import { players, canView } from '@/lib/session.mjs'
import { TemplateStudio } from '@/src/Component/TemplateStudio'

export default function Templates() {
  const user = useAtomValue(loggedInAtom)
  const [player, setPlayer] = useState('standard')
  if (!user) return <Link href="/login">Log in to manage templates</Link>
  return (
    <main className="container py-4" style={{ maxWidth: 1060 }}>
      <h1 className="h3">Templates</h1>
      <div className="d-flex gap-3 align-items-center flex-wrap">
        <label htmlFor="profile">Profile</label>
        <select id="profile" className="form-select w-auto" value={player} onChange={e => setPlayer(e.target.value)}>
          {[...players].filter(p => canView(p, user)).map(p => <option key={p}>{p}</option>)}
        </select>
        <Link href={'/player/' + player}>Open auction</Link>
      </div>
      <p className="mt-3 text-secondary">To apply a template, enter an asking bid in the auction and choose Apply template.</p>
      <TemplateStudio key={player} player={player} user={user} />
    </main>
  )
}
