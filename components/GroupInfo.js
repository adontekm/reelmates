'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { run } from '@/lib/db'
import { nameOf, people } from '@/lib/groups'
import { nightOf } from '@/lib/movies'
import { Name } from '@/context/OnlineContext'
import { notIn, whenOf } from '@/lib/crew'
import Safety from './Safety'
import MoviePanel from './MoviePanel'
import { DropOut } from './outings'
import { Avatar, Dialog, Problem } from './ui'

// The order the database uses when an owner leaves: co-owners first, then whoever has been there longest.
const heirs = (a, b) => b.co_owner - a.co_owner || (a.joined_at ?? '').localeCompare(b.joined_at ?? '') || a.user_id.localeCompare(b.user_id)

// Everything about a group that isn't the conversation. Opens from the name at the top. The database checks every
// one of these too, so hiding a button here is only to keep things tidy.
export default function GroupInfo({ data, user, films, act, invite, note, onClose }) {
  const { group, admin, owner, out = [], outing, project } = data
  const router = useRouter()
  const [name, setName] = useState(null) // text while it's being changed
  const [open, setOpen] = useState(null) // the person whose choices are showing
  const [sure, setSure] = useState(null) // what we're asking about: 'leave', 'delete', 'owner' or 'block'
  const call = (fn, values, done) => act(() => run(supabase.rpc(fn, { gid: group.id, ...values })), done)
  const members = supabase.from('group_members')
  const rank = m => (m.user_id === group.admin_id ? 0 : m.co_owner ? 1 : 2)
  const all = [...group.group_members].sort((a, b) => rank(a) - rank(b) || nameOf(a.profiles).localeCompare(nameOf(b.profiles)))
  const others = group.group_members.filter(m => m.user_id !== user.id)
  const next = [...others].sort(heirs)[0]

  async function rename(e) {
    e.preventDefault()
    if (name.trim() === group.name || await call('rename_group', { title: name })) setName(null)
  }
  async function done(work) { if (await work) { setOpen(null); setSure(null) } }

  function Choices(m) {
    const who = nameOf(m.profiles).split(' ')[0], uid = m.user_id
    if (sure === 'owner') return <p>Make {who} the owner? You’ll stay on as a co-owner. <button className="lnk" onClick={() => done(call('set_group_role', { uid, role: 'owner' }))}>Yes</button> <button className="lnk" onClick={() => setSure(null)}>No</button></p>
    if (sure === 'block') return <p>Block {who} from this group? They’re out and can’t come back unless you unblock them. <button className="lnk" onClick={() => done(call('block_from_group', { uid }))}>Yes</button> <button className="lnk" onClick={() => setSure(null)}>No</button></p>
    return <>
      {owner && <button className="btn s" onClick={() => done(call('set_group_role', { uid, role: m.co_owner ? 'member' : 'co-owner' }))}>{m.co_owner ? 'Stop being co-owner' : 'Make co-owner'}</button>}
      {owner && <button className="btn s" onClick={() => setSure('owner')}>Make owner</button>}
      <button className="btn s" onClick={() => done(act(() => run(members.delete().eq('group_id', group.id).eq('user_id', uid))))}>Remove</button>
      {!outing && !project && <button className="btn s" onClick={() => setSure('block')}>Block from group</button>}
    </>
  }

  return (
    <Dialog title={group.name} onClose={onClose}>
      {outing ? <p className="sub">{nightOf(outing.outing_date)}, {outing.theater}</p> : project ? <p className="sub">{whenOf(project)} in {project.city}</p> : <>
        {group.description && <p className="sub">{group.description}</p>}
        {admin && (name === null
          ? <button className="lnk" onClick={() => setName(group.name)}>Change the name</button>
          : <form className="rn" onSubmit={rename}><input autoFocus required aria-label="Group name" autoComplete="off" maxLength={40} pattern=".*\S.*" value={name} onChange={e => setName(e.target.value)} /><button className="btn">Save</button><button type="button" className="btn s" onClick={() => setName(null)}>Cancel</button></form>)}
        <button className="btn main" style={{ width: '100%', margin: '14px 0 6px' }} onClick={invite}>Invite people</button>
      </>}
      <Problem>{note.error}</Problem>{note.done && <p role="status"><b>{note.done}</b></p>}
      <h3 className="ih">{people(all.length)}</h3>
      <ul className="gm">
        {all.map(m => {
          const role = outing ? (m.user_id === group.admin_id ? 'Planned it' : '') : project ? (m.user_id === group.admin_id ? 'Posted it' : '') : ['Owner', 'Co-owner', ''][rank(m)]
          const sureThing = outing?.outing_attendees.some(a => a.user_id === m.user_id && a.confirmed_at) && 'Confirmed'
          const can = m.user_id !== user.id && (owner || (admin && rank(m) === 2))
          return (
            <li key={m.user_id}>
              <div>
                <Link href={`/profile/${m.profiles?.username}`}><Avatar person={m.profiles} /><span><b><Name person={m.profiles} />{m.user_id === user.id && ' (you)'}</b><small>{[role, sureThing].filter(Boolean).join(', ') || `@${m.profiles?.username}`}</small></span></Link>
                {can && <button className="gm-m" aria-expanded={open === m.user_id} aria-label={`Choices for ${nameOf(m.profiles)}`} onClick={() => { setOpen(open === m.user_id ? null : m.user_id); setSure(null) }}>⋯</button>}
              </div>
              {can && open === m.user_id && <div className="gm-c">{Choices(m)}</div>}
            </li>
          )
        })}
      </ul>
      {out.length > 0 && <>
        <h3 className="ih">Blocked from this group</h3>
        <ul className="gm">{out.map(p => <li key={p.id}><div><Link href={`/profile/${p.username}`}><Avatar person={p} /><span><b>{nameOf(p)}</b></span></Link><button className="btn s" onClick={() => act(() => run(supabase.from('group_blocks').delete().eq('group_id', group.id).eq('user_id', p.id)))}>Unblock</button></div></li>)}</ul>
      </>}
      {/* Small screens have no room for the panel beside the chat, so it sits in here instead. */}
      {!outing && !project && <div className="vp-in"><MoviePanel group={group.id} members={group.group_members} messages={data.messages} films={films} me={user.id} /></div>}
      {outing ? !outing.cancelled_at && <DropOut outing={outing} onChange={() => router.push('/groups')} />
        : project ? (project.creator_id === user.id ? <Link className="btn s" href={`/crew/${project.id}`}>Manage it in Crew</Link>
          : sure === 'leave' ? <div className="gm-q"><p>Leave the crew? You’ll leave the chat too.</p><div className="acts"><button className="btn" onClick={async () => { if (await act(() => notIn(project.id))) router.push('/crew') }}>Yes, leave</button><button className="btn s" onClick={() => setSure(null)}>Stay</button></div></div> : <button className="btn s" onClick={() => setSure('leave')}>Leave the crew</button>)
        : sure === 'leave' ? <div className="gm-q"><p>Leave {group.name}?{owner && next && ` ${nameOf(next.profiles)} becomes the owner.`}</p><div className="acts"><button className="btn" onClick={async () => { if (await act(() => run(members.delete().eq('group_id', group.id).eq('user_id', user.id)))) router.push('/groups') }}>Yes, leave</button><button className="btn s" onClick={() => setSure(null)}>Stay</button></div></div>
        : sure === 'delete' ? <div className="gm-q"><p>Delete {group.name} for everyone? The chat and any outings planned in it are gone for good.</p><div className="acts"><button className="btn" onClick={async () => { if (await call('delete_group')) router.push('/groups') }}>Delete it</button><button className="btn s" onClick={() => setSure(null)}>Keep it</button></div></div>
        : <div className="acts">{others.length > 0 && <button className="btn s" onClick={() => setSure('leave')}>Leave group</button>}{owner && <button className="lnk" onClick={() => setSure('delete')}>Delete group</button>}{!owner && <Safety label="Report this group" what="group" id={group.id} />}</div>}
    </Dialog>
  )
}
