'use client'

import Link from 'next/link'
import { use, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { agesOf, answer, cancelProject, closed, dayOf, fillRole, loadProject, notIn, payOf, today, whenOf } from '@/lib/crew'
import { openFile } from '@/lib/crewFiles'
import { nameOf } from '@/lib/groups'
import { linkName } from '@/lib/people'
import { useData } from '@/lib/useData'
import { Name } from '@/context/OnlineContext'
import ImIn, { Watch } from '@/components/ImIn'
import PostProject from '@/components/PostProject'
import Safety from '@/components/Safety'
import { Avatar, Loading, Problem } from '@/components/ui'

const GEAR = { own: 'Bring your own gear', provided: 'Gear is there' }

function RoleCard({ role: r, project: p, over, onIn, act }) {
  const actor = r.role === 'Actor', mine = p.me?.role_id === r.id
  const facts = [actor && r.part, actor && agesOf(r) && `Plays ${agesOf(r)}`, r.gender, r.people > 1 && `${r.people} people`, r.experience && `${r.experience} experience`.replace('A lot', 'A lot of'), GEAR[r.gear], r.pay].filter(Boolean)
  return (
    <li className={`pj-c ${r.filled ? 'off' : ''}`}>
      <h3>{r.name || r.role}{r.name && <small>{r.role}</small>}</h3>
      {facts.length > 0 && <ul className="pj-k">{facts.map(f => <li key={f}>{f}</li>)}</ul>}
      {r.about && <p>{r.about}</p>}
      {r.skills && <p><b>Skills</b> {r.skills}</p>}
      {r.sides && <blockquote className="pj-q">{r.sides}</blockquote>}
      <div className="pj-cf">
        {r.video && !r.filled && !p.mine && <span className="sub">Wants a video of you reading</span>}
        {r.filled && <b>Filled</b>}
        {p.mine ? !over && <button className="btn s" onClick={() => act(() => fillRole(r.id, !r.filled))}>{r.filled ? 'Open it again' : 'Mark it filled'}</button>
          : mine ? <b>{p.me.answer === 'yes' ? 'This is you' : p.me.answer === 'no' ? 'Not this time' : 'You’re in, waiting'}</b>
          : !r.filled && !over && !p.me && !closed(p) && <button className="btn main" onClick={() => onIn(r)}>I’m in</button>}
      </div>
    </li>
  )
}

// Someone who said they're in, for whoever posted it.
function Person({ x, project: p, act, busy }) {
  const [watching, setWatching] = useState(false)
  const role = p.needs.find(r => r.id === x.role_id), first = nameOf(x.profiles).split(' ')[0]
  const buttons = x.answer === 'waiting' && <div className="acts"><button className="btn main" disabled={busy} onClick={() => { setWatching(false); act(() => answer(x, true)) }}>Yes</button><button className="btn s" disabled={busy} onClick={() => { setWatching(false); act(() => answer(x, false)) }}>No</button></div>
  return (
    <li className="pj-p">
      <Link href={`/profile/${x.profiles.username}`}><Avatar person={x.profiles} /></Link>
      <div>
        <p><Link href={`/profile/${x.profiles.username}`}><b><Name person={x.profiles} /></b></Link> <span className="sub">{[role?.name ? `for ${role.name}` : x.role.toLowerCase(), x.age && `${x.age}`, x.profiles.location].filter(Boolean).join(', ')}</span></p>
        {x.for_child && <p className="sub">Sent by a parent or guardian, for their child</p>}
        {x.note && <p>{x.note}</p>}
        {x.link && <p><a className="lnk" href={x.link} target="_blank" rel="noopener noreferrer nofollow">{linkName(x.link)}</a></p>}
      </div>
      <div className="pj-pa">
        {x.video && <button className="btn" onClick={() => setWatching(true)}>▶ Watch their video</button>}
        {buttons}
        {(x.video || x.note || x.link) && <Safety what="audition" id={x.id} uid={x.user_id} person={x.profiles} />}
      </div>
      {watching && <Watch path={x.video} title={`${first}, ${role?.name || x.role.toLowerCase()}`} onClose={() => setWatching(false)}>{buttons}</Watch>}
    </li>
  )
}

export default function ProjectPage({ params }) {
  const { id } = use(params)
  const { user, profile, loading } = useAuth()
  const router = useRouter()
  const set = !loading && (!user || profile)
  const page = useData(set ? `project-${id}-${user?.id ?? 'out'}` : null, () => loadProject(id, user))
  const [state, setState] = useState({})
  const p = page.data
  if (!set || page.loading) return <Loading />
  if (!p) return <div className="g load"><Problem>{page.error}</Problem>{!page.error && <p>That project is gone. <Link className="lnk" href="/crew">See the others</Link></p>}</div>

  async function act(work, then) {
    setState({ busy: true })
    try { await work(); setState({}); if (then) then(); else page.reload() } catch (e) { setState({ error: e.message }); page.reload() }
  }
  // The tab opens right away, since browsers block one that opens after a wait.
  async function read(f) {
    const tab = window.open('', '_blank')
    try { const url = await openFile('scripts', f.path); if (tab) { tab.opener = null; tab.location = url } else window.location.assign(url) } catch (e) { tab?.close(); setState({ error: e.message }) }
  }
  const over = !!p.cancelled_at || p.last_day < today()
  const waiting = p.people.filter(x => x.answer === 'waiting'), crew = p.people.filter(x => x.answer === 'yes')
  const myRole = p.needs.find(r => r.id === p.me?.role_id)
  const facts = [['When', whenOf(p)], ['Where', p.city + (p.remote ? ', some from home' : '')], ['Pay', payOf(p) + (p.pay_note ? `, ${p.pay_note}` : '')],
    (p.shoot_days || p.days.length > 0) && ['Shooting', [p.shoot_days && `About ${p.shoot_days} ${p.shoot_days === 1 ? 'day' : 'days'}`, p.days.join(' and ').toLowerCase()].filter(Boolean).join(', ')],
    p.apply_by && [closed(p) ? 'Closed' : 'Say you’re in by', dayOf(p.apply_by)]].filter(Boolean)
  return (
    <div className="g crw pj-pg">
      <p><Link className="lnk" href="/crew">All projects</Link></p>
      <article className="slate big-s">
        <div className="slate-b">
          <div className="slate-h"><h1>{p.title}</h1><Safety what="project" id={p.id} uid={p.creator_id} person={p.profiles} /></div>
          <p className="slate-k">{[p.kind !== 'Other' && p.kind, p.genre].filter(Boolean).join(', ')}</p>
          <p className="pj-ab">{p.about}</p>
          <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <div className="slate-f">
            {p.mine ? <span>You posted this</span> : <Link href={`/profile/${p.profiles?.username}`}><Avatar person={p.profiles} /><Name person={p.profiles} /></Link>}
            <div className="acts">
              {p.chat && <Link className="btn" href={`/groups/${p.chat}`}>Open the chat</Link>}
              {p.mine && !over && <button className="btn s" onClick={() => setState({ edit: true })}>Change it</button>}
            </div>
          </div>
        </div>
      </article>
      <Problem>{state.error || page.error}</Problem>
      {over && <p className="pj-b"><b>{p.cancelled_at ? 'This project was cancelled.' : 'This one already happened.'}</b></p>}
      {p.me && !over && <div className="pj-b">
        {p.me.answer === 'yes' ? <p><b>You’re on the crew.</b> {myRole?.name ? `You’re playing ${myRole.name}.` : `You’re on as ${p.me.role.toLowerCase()}.`}</p>
          : p.me.answer === 'no' ? <p><b>Not this time.</b> They went another way for this one.</p>
          : <><p><b>You’re in as {myRole?.name || p.me.role.toLowerCase()}.</b> Waiting for {nameOf(p.profiles).split(' ')[0]} to answer.{p.me.video && ' Your video is with them.'}</p>
            <div className="acts">{myRole && !myRole.filled && !closed(p) && <button className="btn s" onClick={() => setState({ role: myRole })}>{p.me.video || !myRole.video ? 'Change it' : 'Add your video'}</button>}<button className="lnk" disabled={state.busy} onClick={() => act(() => notIn(p.id, p.me.video))}>Take it back</button></div></>}
      </div>}

      {p.mine && waiting.length > 0 && !p.cancelled_at && <><h2>Waiting on you</h2><p className="sub">A yes puts them in the chat and opens your script pages to them. A no deletes their video.</p><ul className="pj-ps">{waiting.map(x => <Person key={x.id} x={x} project={p} act={act} busy={state.busy} />)}</ul></>}
      {p.mine && crew.length > 0 && <><h2>Your crew</h2><ul className="pj-ps">{crew.map(x => <Person key={x.id} x={x} project={p} act={act} busy={state.busy} />)}</ul></>}

      {p.scripts.length > 0 && !p.cancelled_at && <><h2>Script pages</h2><p className="sub">{p.mine ? 'Only people you said yes to can open these.' : 'Only the crew can open these, so keep them to yourself.'}</p>
        <ul className="pj-f">{p.scripts.map(f => <li key={f.id}><b>{f.name}</b><button className="btn s" onClick={() => read(f)}>Read it</button><Safety what="script" id={f.id} uid={p.creator_id} person={p.profiles} /></li>)}</ul></>}

      <h2>{p.mine ? 'Who you need' : 'Who they need'}</h2>
      <ul className="pj-cs">{p.needs.map(r => <RoleCard key={r.id} role={r} project={p} over={over} act={act} onIn={r => (user ? setState({ role: r }) : router.push('/signup'))} />)}</ul>

      {p.mine && !over && <p className="pj-x">{state.ask ? <span className="dr">Cancel it for everyone? {p.chat && 'The chat gets a message. '}Videos and script pages are deleted. <button className="lnk" onClick={() => act(() => cancelProject(p), () => router.push('/crew'))}>Yes</button> <button className="lnk" onClick={() => setState({})}>No</button></span>
        : <button className="lnk" onClick={() => setState({ ask: true })}>Cancel this project</button>}</p>}
      {state.role && <ImIn project={p} role={state.role} onChange={page.reload} onClose={() => setState({})} />}
      {state.edit && <PostProject project={p} onSaved={page.reload} onClose={() => setState({})} />}
    </div>
  )
}
