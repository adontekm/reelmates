'use client'

import Link from 'next/link'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { run } from '@/lib/db'
import { useData } from '@/lib/useData'
import { shortDate } from '@/lib/movies'
import { Loading, Problem } from '@/components/ui'

// Only for the main account. The database checks that too, so opening this address does nothing for anyone else.
export default function ReportsPage() {
  const { user, admin, loading } = useAuth()
  const list = useData(user && admin ? `reports-${user.id}` : null, () => run(supabase.rpc('admin_reports')))
  const [error, setError] = useState('')
  if (loading || (user && admin === null)) return <Loading />
  if (!admin) return <div className="g load">This page is only for the main account.</div>
  if (list.loading) return <Loading />

  async function settle(r, down) {
    try { setError(''); await run(supabase.rpc('admin_settle', { what: r.kind, target: r.id, take_down: down })); list.reload() } catch (e) { setError(e.message) }
  }
  return (
    <div className="g">
      <h1 style={{ marginTop: 14 }}>Reports</h1>
      <p className="sub" style={{ margin: '10px 0 24px' }}>You run the site, so anything people report comes to you. This isn’t about your own posts. Read what was written, then take it down or keep it.</p>
      <Problem>{error || list.error}</Problem>
      {list.data?.length === 0 && <p>Nothing to look at. All clear.</p>}
      {list.data?.map(r => (
        <article className="rep" key={r.kind + r.id}>
          <div>
            <p className="sub"><Link className="lnk" href={`/profile/${r.username}`}>@{r.username}</Link> wrote this {r.kind === 'note' ? `note on ${r.movie}` : 'in a group chat'}:</p>
            <p className="rep-s">{r.said || r.movie}</p>
            <p className="sub">{r.reports === 1 ? '1 person' : `${r.reports} people`} reported it, last on {shortDate(r.last_at)}. Who reported it stays private.</p>
          </div>
          <button className="btn" onClick={() => settle(r, true)}>Take it down</button>
          <button className="btn s" onClick={() => settle(r, false)}>Keep it</button>
        </article>
      ))}
    </div>
  )
}
