'use client'

import Link from 'next/link'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { run } from '@/lib/db'
import { useData } from '@/lib/useData'
import { shortDate } from '@/lib/movies'
import { nameOf } from '@/lib/groups'
import { openFile } from '@/lib/crewFiles'
import { Watch } from '@/components/ImIn'
import { Loading, Problem } from '@/components/ui'

const WHERE = {
  note: r => `left this note on ${r.place}`, review: r => `wrote this review of ${r.place}`, message: r => `sent this in ${r.place}`, profile: () => 'has this on their page',
  outing: r => `planned this outing to see ${r.place}`, group: r => `runs the group ${r.place}`, project: r => `posted the project ${r.place}`,
  audition: r => `sent this for the project ${r.place}`, script: r => `added these script pages to ${r.place}`,
}
const TAKE = { profile: 'Clear their page', outing: 'Cancel it', group: 'Clear the name', project: 'Cancel it' }
const hidden = r => r.kind === 'audition' || r.kind === 'script' // Private files, so they open through a link that runs out.
const picture = path => { const [bucket, ...file] = path.split('/'); return { bucket, file: file.join('/'), url: supabase.storage.from(bucket).getPublicUrl(file.join('/')).data.publicUrl } }

// Only for the main account. The database checks that too, so opening this address does nothing for anyone else.
export default function ReportsPage() {
  const { user, admin, loading } = useAuth()
  const list = useData(user && admin ? `reports-${user.id}` : null, () => run(supabase.rpc('admin_reports')))
  const out = useData(user && admin ? `suspended-${user.id}` : null, () => run(supabase.rpc('admin_suspended')))
  const [error, setError] = useState('')
  const [sure, setSure] = useState(null)
  const [watch, setWatch] = useState(null)
  if (loading || (user && admin === null)) return <Loading />
  if (!admin) return <div className="g load">This page is only for the main account.</div>
  if (list.loading) return <Loading />

  async function act(work) {
    try { setError(''); await work(); setSure(null); list.reload(); out.reload() } catch (e) { setError(e.message) }
  }
  const settle = (r, down) => act(async () => {
    // The main account can only reach a private file while its report is open, so that one goes first.
    if (down && r.image && hidden(r)) { const p = picture(r.image); const { error } = await supabase.storage.from(p.bucket).remove([p.file]); if (error) throw new Error(error.message) }
    await run(supabase.rpc('admin_settle', { what: r.kind, target: r.id, take_down: down }))
    if (down && r.image && !hidden(r)) { const p = picture(r.image); await supabase.storage.from(p.bucket).remove([p.file]) }
  })
  async function open(r) {
    if (r.kind === 'audition') return setWatch(picture(r.image).file)
    const tab = window.open('', '_blank')
    try { const url = await openFile('scripts', picture(r.image).file); if (tab) { tab.opener = null; tab.location = url } } catch (e) { tab?.close(); setError(e.message) }
  }
  const suspend = (uid, yes) => act(() => run(supabase.rpc('admin_suspend', { uid, yes })))
  return (
    <div className="g">
      <h1 style={{ marginTop: 14 }}>Reports</h1>
      <p className="sub" style={{ margin: '10px 0 24px' }}>You run the site, so anything people report comes to you. Read what was written, then take it down or keep it. Suspending someone lets them look around but not post, message or join anything.</p>
      <Problem>{error || list.error || out.error}</Problem>
      {list.data?.length === 0 && <p>Nothing to look at. All clear.</p>}
      {list.data?.map(r => (
        <article className="rep" key={r.kind + r.id}>
          <div>
            <p className="sub"><Link className="lnk" href={`/profile/${r.username}`}>@{r.username}</Link> {WHERE[r.kind]?.(r)}:</p>
            {r.said && <p className="rep-s">{r.said}</p>}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {r.image && !hidden(r) && <img className="rep-i" src={picture(r.image).url} alt="The picture that was reported" />}
            {r.image && hidden(r) && <button className="btn s" onClick={() => open(r)}>{r.kind === 'script' ? 'Read it' : 'Watch the video'}</button>}
            <p className="sub"><b>{r.why}.</b> {r.reports === 1 ? '1 person' : `${r.reports} people`} reported it, last on {shortDate(r.last_at)}. Who reported it stays private.</p>
            {sure === r.kind + r.id
              ? <p>Suspend @{r.username}? They can’t post, message or join until you let them back. <button className="lnk" onClick={() => suspend(r.about, true)}>Yes</button> <button className="lnk" onClick={() => setSure(null)}>No</button></p>
              : r.suspended ? <p className="sub">@{r.username} is suspended.</p> : r.about !== user.id && <button className="lnk" onClick={() => setSure(r.kind + r.id)}>Suspend @{r.username}</button>}
          </div>
          <button className="btn" onClick={() => settle(r, true)}>{TAKE[r.kind] ?? 'Take it down'}</button>
          <button className="btn s" onClick={() => settle(r, false)}>Keep it</button>
        </article>
      ))}
      {watch && <Watch path={watch} title="The video that was reported" onClose={() => setWatch(null)} />}
      {out.data?.length > 0 && <>
        <h2>Suspended</h2>
        {out.data.map(p => <article className="rep" key={p.id}><p><b>{nameOf(p)}</b> <Link className="lnk" href={`/profile/${p.username}`}>@{p.username}</Link> <span className="sub">since {shortDate(p.since)}</span></p><button className="btn s" onClick={() => suspend(p.id, false)}>Let them back</button></article>)}
      </>}
    </div>
  )
}
