'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useData } from '@/lib/useData'
import { run } from '@/lib/db'
import { fromRow, nightOf } from '@/lib/movies'
import { answerInvite, isNew, joinGroup, nameOf, loadGroupsPage, newCount, people } from '@/lib/groups'
import { genresOf } from '@/lib/taste'
import { StillGoing } from '@/components/outings'
import GroupsHead from '@/components/GroupsHead'
import { preview } from '@/components/GroupList'
import { Avatar, Avatars, Dialog, Img, Loading, Problem, Still } from '@/components/ui'

function CreateGroup({ onClose }) {
  const { user, ready } = useAuth()
  const router = useRouter()
  const [name, setName] = useState('')
  const [open, setOpen] = useState(false)
  const [state, setState] = useState({})

  async function submit(e) {
    e.preventDefault()
    setState({ busy: true })
    try {
      const group = await run(supabase.from('groups').insert({ name: name.trim(), description: '', location: '', genre: '', admin_id: user.id, ...(ready ? { is_private: !open } : {}) }).select().single())
      await run(supabase.from('group_members').insert({ group_id: group.id, user_id: user.id }))
      router.push(`/groups/${group.id}`)
    } catch (err) { setState({ error: err.message }) }
  }
  return (
    <Dialog title="New group" onClose={onClose}>
      <form onSubmit={submit}>
        <label htmlFor="gn">Name</label><input id="gn" required autoFocus autoComplete="off" maxLength={40} pattern=".*\S.*" value={name} onChange={e => setName(e.target.value)} />
        {ready && <div className="two2" style={{ marginTop: 14 }}>
          <button type="button" aria-pressed={!open} onClick={() => setOpen(false)}><b>Friends</b>You choose who gets in</button>
          <button type="button" aria-pressed={open} onClick={() => setOpen(true)}><b>Open</b>Anyone can join</button>
        </div>}
        <Problem>{state.error}</Problem>
        <button className="btn" style={{ width: '100%', marginTop: 18 }} disabled={state.busy}>Create</button>
      </form>
    </Dialog>
  )
}

// The next outing you're going to, or a nudge to plan one.
function NextOut({ outing: o, groups, onChange }) {
  if (!o) return <div className="n1 none"><h2>Nothing planned yet</h2><Link className="btn" href="/outings">Plan a night out</Link></div>
  const group = groups.find(g => g.id === o.group_id || g.for_outing === o.id)
  return (
    <section className="n1">
      <Link className="n1-s" href={`/movie/${o.tmdb_id}`} aria-label={o.movie_title}><Still movie={fromRow(o)} size="w1280" /></Link>
      <div>
        <div><b>Your next night out</b><h2>{o.movie_title}</h2><p>{nightOf(o.outing_date)}<br />{o.theater}{group && !group.for_outing && <><br />{group.name}</>}</p></div>
        <div className="n1-c"><StillGoing outing={o} onChange={onChange} /></div>
        <div className="row"><Avatars people={o.outing_attendees.map(a => a.profiles)} /><Link className="btn" href={group ? `/groups/${group.id}` : '/outings'}>{group ? 'Open the chat' : 'See the outing'}</Link></div>
      </div>
    </section>
  )
}

// One of your groups, with a still from the last movie someone sent.
function GroupTile({ group: g, me }) {
  const others = g.group_members.filter(m => m.user_id !== me)
  const fresh = isNew(g, me) ? newCount(g, me) : 0
  return (
    <Link className="gt" href={`/groups/${g.id}`}>
      {g.film && <Still movie={g.film} />}
      <span className="row"><Avatars people={(others.length ? others : g.group_members).map(m => m.profiles)} />{fresh > 0 && <i>{fresh} new</i>}</span>
      <span><b>{g.name}</b><span className="gt-p">{g.outing && `${nightOf(g.outing.outing_date)}. `}{g.last || !g.outing ? preview(g.last, me) : 'Say hi before you go.'}</span></span>
    </Link>
  )
}

export default function GroupsPage() {
  const { user, loading, ready } = useAuth()
  const router = useRouter()
  const page = useData(user && ready !== null ? `groups-${user.id}-${ready}` : null, () => loadGroupsPage(user, ready))
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  if (!loading && !user) return <><GroupsHead on="/groups" /><div className="g"><p className="sub" style={{ marginBottom: 16 }}>Chat with friends and plan nights at the movies.</p><Link className="btn" href="/login">Log in to see groups</Link></div></>
  if (page.loading) return <Loading />
  const { mine = [], others = [], asked = new Set(), next, nights = [], projects = [], invited = [] } = page.data ?? {}
  // Private groups are for people with the link, so they only show here once you've asked to join.
  // Groups that share your genres come first.
  const taste = genresOf(user)
  const shared = g => taste.filter(t => g.genre?.includes(t)).length
  const open = others.filter(g => (!g.is_private || asked.has(g.id)) && !invited.some(i => i.group.id === g.id)).sort((a, b) => shared(b) - shared(a))

  async function join(g) {
    try {
      setError('')
      if (await joinGroup(g, user, asked.has(g.id))) router.push(`/groups/${g.id}`)
      else page.reload()
    } catch (e) { setError(e.message) }
  }
  async function answer(g, yes) {
    try {
      setError('')
      if (await answerInvite(g.id, yes) === 'in') router.push(`/groups/${g.id}`)
      else page.reload()
    } catch (e) { setError(e.message) }
  }
  return (
    <>
      <GroupsHead on="/groups"><button className="btn" onClick={() => setCreating(true)}>New group</button></GroupsHead>
      <div className="g">
        <Problem>{error || page.error}</Problem>
        {invited.map(({ group: g, host }) => (
          <div className="iv-g" key={g.id}><Avatar person={host} /><p><b>{nameOf(host)}</b> invited you to <b>{g.name}</b></p><button className="btn main" onClick={() => answer(g, true)}>Join</button><button className="btn s" onClick={() => answer(g, false)}>No thanks</button></div>
        ))}
        {page.data && <NextOut outing={next} groups={[...mine, ...nights]} onChange={page.reload} />}
        {mine.length ? <nav className="gts" aria-label="Your groups">{mine.map(g => <GroupTile key={g.id} group={g} me={user.id} />)}</nav> : <p className="sub" style={{ marginTop: 20 }}>Start a group with your friends, or join one below.</p>}
        {projects.length > 0 && <>
          <h2>Project chats</h2>
          <nav className="gts" aria-label="Project chats">{projects.map(g => <GroupTile key={g.id} group={g} me={user.id} />)}</nav>
        </>}
        {nights.length > 0 && <>
          <h2>Outing chats</h2>
          <nav className="gts" aria-label="Outing chats">{nights.map(g => <GroupTile key={g.id} group={g} me={user.id} />)}</nav>
        </>}
        {open.length > 0 && <>
          <h2>Open groups</h2>
          <div className="op">{open.map(g => (
            <div key={g.id}>
              <div><b>{g.name}</b><p className="sub">{g.description || people(g.group_members.length)}</p><button className="btn" onClick={() => join(g)}>{asked.has(g.id) ? 'Cancel request' : 'Join'}</button></div>
              {g.loves?.length > 0 && <span className="fan" aria-hidden="true">{g.loves.slice(0, 3).map(f => <span className="po" key={f.id}><Img path={f.poster} size="w185" /></span>)}</span>}
            </div>
          ))}</div>
        </>}
      </div>
      {creating && <CreateGroup onClose={() => setCreating(false)} />}
    </>
  )
}
