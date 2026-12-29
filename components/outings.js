'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { chatOf, isGoing, run, toggleOuting } from '@/lib/db'
import { fromRow, nightOf, showtimes } from '@/lib/movies'
import { people as count } from '@/lib/groups'
import { Name } from '@/context/OnlineContext'
import Safety from './Safety'
import { Avatar, Avatars, Dialog, Poster, Problem } from './ui'

const people = o => o.outing_attendees.map(a => a.profiles)
const at = (o, opts) => new Date(o.outing_date).toLocaleString([], opts)
const soon = o => new Date(o.outing_date) - Date.now() < 48 * 36e5
const sure = o => o.outing_attendees.filter(a => a.confirmed_at).length

// Asks once more in the two days before, so everyone knows who's really coming.
export function StillGoing({ outing: o, onChange }) {
  const { user } = useAuth()
  const [state, setState] = useState({})
  const me = o.outing_attendees.find(a => a.user_id === user?.id)
  if (!me || !soon(o) || o.cancelled_at || new Date(o.outing_date) < new Date()) return null
  if (me.confirmed_at || state.done) return <span className="sure">✓ You’re confirmed</span>
  async function yes() {
    setState({ busy: true })
    try { await run(supabase.rpc('confirm_outing', { oid: o.id })); setState({ done: true }); onChange() } catch (e) { setState({ error: e.message }) }
  }
  return <><button className="btn main" disabled={state.busy} onClick={yes}>Still going? Confirm</button><Problem>{state.error}</Problem></>
}

// Joining is a promise, so say what they're signing up for and who's there before they do.
function JoinDialog({ outing: o, onClose, onChange }) {
  const { user } = useAuth()
  const router = useRouter()
  const [state, setState] = useState({})
  const names = people(o)
  async function go() {
    setState({ busy: true })
    try { await toggleOuting(o, user); onChange(); router.push(await chatOf(o)) } catch (e) { setState({ error: e.message }) }
  }
  return (
    <Dialog title={`Go see ${o.movie_title}?`} onClose={onClose} sheet>
      <div className="jn">
        <Poster movie={fromRow(o)} />
        <div>
          <p><b>{nightOf(o.outing_date)}</b><br />{o.theater}</p>
          <p className="fs">{count(names.length)} going</p>
          <ul>{o.outing_attendees.map(a => <li key={a.user_id}><Link href={`/profile/${a.profiles?.username}`}><Avatar person={a.profiles} /><Name person={a.profiles} />{a.user_id === o.creator_id && <small>planned it</small>}</Link></li>)}</ul>
          <p className="sub">You’ll join their chat, so you can sort out seats and where to meet. Everyone buys their own ticket. We’ll ask you to confirm two days before.</p>
          <Problem>{state.error}</Problem>
          <button className="btn main" disabled={state.busy} onClick={go}>I’m going</button>
          <Safety label="Report or block" what="outing" id={o.id} uid={o.creator_id} person={o.profiles} />
        </div>
      </div>
    </Dialog>
  )
}

// Join, or open the chat if you're already in.
export function JoinButton({ outing, onChange }) {
  const { user } = useAuth()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const going = isGoing(outing, user?.id)
  const full = !going && outing.outing_attendees.length >= (outing.max_attendees ?? Infinity)
  async function press() {
    if (!user) return router.push('/login')
    if (!going) return setOpen(true)
    try { router.push(await chatOf(outing)) } catch (e) { setError(e.message) }
  }
  return <div><button className="btn" disabled={full} onClick={press}>{going ? 'Open the chat' : full ? 'Full' : 'Join'}</button><Problem>{error}</Problem>{open && <JoinDialog outing={outing} onChange={onChange} onClose={() => setOpen(false)} />}</div>
}

// Give up your seat, or call the whole thing off if you planned it. Asks first.
export function DropOut({ outing: o, onChange }) {
  const { user } = useAuth()
  const [state, setState] = useState({})
  if (!isGoing(o, user?.id)) return null
  const mine = o.creator_id === user.id
  async function go() {
    setState({ busy: true, ask: true })
    try { await (mine ? run(supabase.rpc('cancel_outing', { oid: o.id })) : toggleOuting(o, user)); onChange(); setState({}) } catch (e) { setState({ error: e.message }) }
  }
  if (!state.ask) return <><button className="lnk" onClick={() => setState({ ask: true })}>{mine ? 'Cancel this outing' : 'Can’t make it'}</button><Problem>{state.error}</Problem></>
  return <span className="dr">{mine ? 'Cancel it for everyone? The chat gets a message.' : 'Give up your seat? You’ll leave the chat too.'} <button className="lnk" disabled={state.busy} onClick={go}>Yes</button> <button className="lnk" onClick={() => setState({})}>No</button></span>
}

export function OutingTile({ outing: o, onChange, red }) {
  return (
    <article className={`e ${red ? 'r' : ''}`}>
      <h3>{at(o, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}<br />{o.movie_title}</h3>
      <div className="row"><div><Avatars people={people(o)} /><small>{o.theater}</small></div><JoinButton outing={o} onChange={onChange} /></div>
    </article>
  )
}

export function OutingRows({ outings, onChange }) {
  const { user } = useAuth()
  return outings.map(o => (
    <div className="out" key={o.id}>
      <div className="n">{at(o, { day: 'numeric' })}<small>{at(o, { weekday: 'short' })}, {at(o, { month: 'short' })}</small></div>
      <Poster movie={fromRow(o)} />
      <div>
        <h3>{o.movie_title}</h3>
        <p className="sub">{at(o, { hour: 'numeric', minute: '2-digit' })}, {o.theater}<br />{o.outing_attendees.length} of {o.max_attendees} going{soon(o) && sure(o) > 0 && `, ${sure(o)} confirmed`}{o.friends_only && '. Friends only'}. <a className="lnk" href={showtimes(o.movie_title, o.theater)} target="_blank" rel="noreferrer">Showtimes</a></p>
        {isGoing(o, user?.id) && <div className="out-a"><StillGoing outing={o} onChange={onChange} /><DropOut outing={o} onChange={onChange} /></div>}
      </div>
      <Avatars people={people(o)} />
      <JoinButton outing={o} onChange={onChange} />
    </div>
  ))
}
