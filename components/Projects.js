'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { ABOUT_MAX, TITLE_MAX, answer, cancelProject, dayOf, imIn, inYears, notIn, postProject, today } from '@/lib/crew'
import { nameOf } from '@/lib/groups'
import { ROLES } from '@/lib/people'
import DatePicker from './DatePicker'
import Safety from './Safety'
import { Avatar, Chips, Dialog, Problem } from './ui'

export function PostProject({ onClose, onPosted }) {
  const { user, profile } = useAuth()
  const [form, setForm] = useState({ title: '', about: '', city: profile?.location ?? '', happens_on: '' })
  const [roles, setRoles] = useState([])
  const [paid, setPaid] = useState(null)
  const [state, setState] = useState({})
  const field = key => ({ id: `pj-${key}`, required: true, value: form[key], onChange: e => setForm(f => ({ ...f, [key]: e.target.value })) })
  async function submit(e) {
    e.preventDefault()
    if (!form.title.trim() || !form.about.trim() || !form.city.trim()) return setState({ error: 'Fill in every box first.' })
    if (!form.happens_on) return setState({ error: 'Pick a date first.' })
    if (!roles.length) return setState({ error: 'Pick at least one role you need.' })
    if (paid === null) return setState({ error: 'Say if it’s paid or unpaid.' })
    setState({ busy: true })
    try { await postProject(user, { title: form.title.trim(), about: form.about.trim(), city: form.city.trim(), happens_on: form.happens_on, roles, paid }); onPosted(); onClose() } catch (err) { setState({ error: err.message }) }
  }
  return (
    <Dialog title="Post a project" onClose={onClose}>
      <form onSubmit={submit}>
        <label htmlFor="pj-title">Title</label><input autoFocus autoComplete="off" maxLength={TITLE_MAX} placeholder="Night Shift" {...field('title')} />
        <label htmlFor="pj-about">What is it?</label><textarea rows={3} maxLength={ABOUT_MAX} placeholder="One or two sentences. A short about a gas station clerk who sees the same car every night." {...field('about')} />
        <div className="pj-2">
          <div><label htmlFor="pj-city">City</label><input maxLength={60} autoComplete="address-level2" placeholder="Columbus" {...field('city')} /></div>
          <DatePicker id="pj-date" label="Date" min={today()} max={inYears(2)} value={form.happens_on} onChange={d => setForm(f => ({ ...f, happens_on: d }))} />
        </div>
        <p className="fs">Who do you need?</p>
        <Chips options={ROLES.map(r => [r, r])} value={roles} onChange={r => setRoles(roles.includes(r) ? roles.filter(x => x !== r) : [...roles, r])} />
        <p className="fs">Is it paid?</p>
        <Chips options={[[true, 'Paid'], [false, 'Unpaid']]} value={paid} onChange={setPaid} />
        <Problem>{state.error}</Problem>
        <button className="btn main" style={{ width: '100%', marginTop: 22 }} disabled={state.busy}>Post it</button>
      </form>
    </Dialog>
  )
}

function PickRole({ project: p, onClose, onChange }) {
  const { profile } = useAuth()
  const fits = p.roles.filter(r => profile?.roles?.includes(r))
  const [role, setRole] = useState(p.roles.length === 1 ? p.roles[0] : fits[0] ?? null)
  const [state, setState] = useState({})
  async function go() {
    setState({ busy: true })
    try { await imIn(p.id, role); onChange(); onClose() } catch (e) { setState({ error: e.message }) }
  }
  return (
    <Dialog title="What would you do?" onClose={onClose}>
      <p className="sub" style={{ marginBottom: 14 }}>{p.title}, {dayOf(p.happens_on)} in {p.city}</p>
      <Chips options={p.roles.map(r => [r, r])} value={role} onChange={setRole} />
      <p className="sub" style={{ marginTop: 16 }}>{nameOf(p.profiles).split(' ')[0]} sees your crew pass and says yes or no. A yes puts you in the project’s chat.</p>
      <Problem>{state.error}</Problem>
      <button className="btn main" style={{ width: '100%', marginTop: 18 }} disabled={!role || state.busy} onClick={go}>I’m in</button>
    </Dialog>
  )
}

// Everyone who said they're in, for whoever posted it.
function WhosIn({ project: p, onClose, onChange }) {
  const [state, setState] = useState({})
  async function act(work, close) {
    setState({ busy: true })
    try { await work(); setState({}); onChange(); if (close) onClose() } catch (e) { setState({ error: e.message }) }
  }
  const Person = x => (
    <li key={x.user_id}><div>
      <Link href={`/profile/${x.profiles.username}`}><Avatar person={x.profiles} /><span><b>{nameOf(x.profiles)}</b><small>{[x.role, x.profiles.location].filter(Boolean).join(', ')}</small></span></Link>
      {x.answer === 'waiting' && <><button className="btn" disabled={state.busy} onClick={() => act(() => answer(p.id, x.user_id, true))}>Yes</button><button className="btn s" disabled={state.busy} onClick={() => act(() => answer(p.id, x.user_id, false))}>No</button></>}
    </div></li>
  )
  const waiting = p.people.filter(x => x.answer === 'waiting'), crew = p.people.filter(x => x.answer === 'yes')
  return (
    <Dialog title={p.title} onClose={onClose}>
      {waiting.length > 0 && <><h3 className="ih">Waiting on you</h3><p className="sub">Tap a name to see their crew pass. A yes puts them in the chat.</p><ul className="gm">{waiting.map(Person)}</ul></>}
      {crew.length > 0 && <><h3 className="ih">Your crew</h3><ul className="gm">{crew.map(Person)}</ul></>}
      {!waiting.length && !crew.length && <p className="sub">Nobody yet. People who say they’re in show up here.</p>}
      <Problem>{state.error}</Problem>
      <div className="acts" style={{ marginTop: 22 }}>
        {p.chat && <Link className="btn" href={`/groups/${p.chat}`}>Open the chat</Link>}
        {state.ask ? <span className="dr">Cancel it for everyone? {p.chat && 'The chat gets a message.'} <button className="lnk" onClick={() => act(() => cancelProject(p.id), true)}>Yes</button> <button className="lnk" onClick={() => setState({})}>No</button></span>
          : <button className="lnk" onClick={() => setState({ ask: true })}>Cancel this project</button>}
      </div>
    </Dialog>
  )
}

// Drawn like the slate they clap before a take, since it holds the same things: title, date, place and who's on it.
export function Slate({ project: p, onChange }) {
  const { user } = useAuth()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const waiting = p.people.filter(x => x.answer === 'waiting').length, crew = p.people.filter(x => x.answer === 'yes').length
  async function undo() { try { setError(''); await notIn(p.id); onChange() } catch (e) { setError(e.message) } }

  return (
    <article className="slate">
      <div className="slate-b">
        <div className="slate-h"><h3>{p.title}</h3><Safety what="project" id={p.id} uid={p.creator_id} person={p.profiles} /></div>
        <p>{p.about}</p>
        <dl><div><dt>Date</dt><dd>{dayOf(p.happens_on)}</dd></div><div><dt>City</dt><dd>{p.city.split(',')[0]}</dd></div><div><dt>Pay</dt><dd>{p.paid ? 'Paid' : 'Unpaid'}</dd></div></dl>
        <p className="slate-n"><span>Needs</span> {p.roles.join(', ')}</p>
        <div className="slate-f">
          {p.mine ? <span>{waiting ? '' : crew ? `${crew} on the crew` : 'Nobody’s in yet'}</span> : <Link href={`/profile/${p.profiles?.username}`}><Avatar person={p.profiles} />{nameOf(p.profiles)}</Link>}
          {p.mine ? <button className={`btn ${waiting ? 'main' : 's'}`} onClick={() => setOpen(true)}>{waiting ? `${waiting} ${waiting === 1 ? 'person is' : 'people are'} in. Answer` : 'See who’s in'}</button>
            : !p.me ? <button className="btn" onClick={() => (user ? setOpen(true) : router.push('/signup'))}>I’m in</button>
            : p.me.answer === 'yes' ? <Link className="btn" href={p.chat ? `/groups/${p.chat}` : '/groups'}>Open the chat</Link>
            : p.me.answer === 'no' ? <span className="sub">Not this time</span>
            : <span className="slate-w"><b>You’re in as {p.me.role}</b><small>Waiting for an answer. <button className="lnk" onClick={undo}>Take it back</button></small></span>}
        </div>
        <Problem>{error}</Problem>
      </div>
      {open && (p.mine ? <WhosIn project={p} onChange={onChange} onClose={() => setOpen(false)} /> : <PickRole project={p} onChange={onChange} onClose={() => setOpen(false)} />)}
    </article>
  )
}
export const Slates = ({ projects, onChange }) => <div className="slates">{projects.map(p => <Slate key={p.id} project={p} onChange={onChange} />)}</div>
