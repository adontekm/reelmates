'use client'

import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { nameOf } from '@/lib/groups'
import { WHYS, block, report } from '@/lib/safety'
import { Chips, Dialog, Problem } from './ui'

const THING = { review: 'review', note: 'note', profile: 'page', message: 'message', outing: 'outing', group: 'group', project: 'project', audition: 'video or note', script: 'script' }

// Report something, or block whoever made it. The same everywhere on the site.
export function SafetyDialog({ what, id, uid, person, onClose, onReported }) {
  const [why, setWhy] = useState(null)
  const [state, setState] = useState({})
  const first = nameOf(person).split(' ')[0]
  async function go(work, done) {
    setState({ busy: true })
    try { await work(); setState({ done }); if (done === 'report') onReported?.() } catch (e) { setState({ error: e.message }) }
  }
  // A block changes what every page shows, so start the page over instead of patching each list.
  if (state.done === 'block') return (
    <Dialog title={`${first} is blocked`} onClose={() => window.location.assign(what === 'profile' ? '/' : window.location.href)}>
      <p>You won’t see each other anymore. If you share a group, you’re both still in it, but you won’t see their messages. You can unblock them in Settings, under Privacy.</p>
      <button className="btn" style={{ marginTop: 20 }} onClick={() => window.location.assign(what === 'profile' ? '/' : window.location.href)}>Done</button>
    </Dialog>
  )
  return (
    <Dialog title={state.done ? 'Thanks for telling us' : `Report this ${THING[what]}`} onClose={onClose}>
      {state.done ? <p>We’ll read it and take it down if it breaks the rules. {person ? `${first} won’t` : 'They won’t'} know it was you.</p> : <>
        <p className="sub" style={{ marginBottom: 14 }}>What’s wrong with it?</p>
        <Chips options={WHYS.map(w => [w, w])} value={why} onChange={setWhy} />
        <button className="btn" style={{ marginTop: 18 }} disabled={!why || state.busy} onClick={() => go(() => report(what, id, why), 'report')}>Send report</button>
      </>}
      <Problem>{state.error}</Problem>
      {uid && <div className="saf"><p><b>Don’t want to see {first}?</b> Blocking hides you from each other. They aren’t told.</p><button className="btn s" disabled={state.busy} onClick={() => go(() => block(uid), 'block')}>Block {first}</button></div>}
    </Dialog>
  )
}

// The small button that opens it. Never on your own things.
export default function Safety({ label, ...props }) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  if (!user || props.uid === user.id) return null
  return <>
    <button type="button" className={label ? 'lnk' : 'saf-b'} aria-label={label ? undefined : `Report or block ${nameOf(props.person)}`} title={label ? undefined : 'Report or block'} onClick={() => setOpen(true)}>{label ?? '⋯'}</button>
    {open && <SafetyDialog {...props} onClose={() => setOpen(false)} />}
  </>
}
