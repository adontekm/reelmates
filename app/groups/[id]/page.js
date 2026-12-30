'use client'

import Link from 'next/link'
import { use, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useData } from '@/lib/useData'
import { answerInvite, joinGroup, loadGroups, markSeen, nameOf, people, rememberInvite } from '@/lib/groups'
import { whenOf } from '@/lib/crew'
import { OUTING, run } from '@/lib/db'
import { api, fromRow, nightOf } from '@/lib/movies'
import Chat from '@/components/Chat'
import GroupList, { Faces } from '@/components/GroupList'
import GroupInfo from '@/components/GroupInfo'
import MoviePanel from '@/components/MoviePanel'
import InviteSheet from '@/components/InviteSheet'
import { StillGoing } from '@/components/outings'
import { Avatar, Loading, Poster, Problem, Still } from '@/components/ui'

const MESSAGE = '*, profiles!group_messages_user_id_fkey(username, full_name, avatar_url), group_message_votes(user_id), outings(outing_date, theater)'

async function load(id, user, ready) {
  const group = await run(supabase.from('groups').select('*, group_members(*, profiles(username, full_name, avatar_url))').eq('id', id).maybeSingle())
  if (!group) return null
  const member = group.group_members.some(m => m.user_id === user.id)
  if (!ready) return { group, member }
  if (!member) {
    const [asked, [invite]] = await Promise.all([
      run(supabase.from('group_requests').select('group_id').eq('group_id', id).eq('user_id', user.id)),
      run(supabase.from('group_invites').select('invited_by').eq('group_id', id).eq('user_id', user.id)),
    ])
    const [host] = invite ? await run(supabase.from('profiles').select('username, full_name').eq('id', invite.invited_by)) : []
    return { group, member, asked: asked.length > 0, host }
  }
  // Owners and co-owners run the group. Only the owner picks co-owners or deletes it.
  const owner = group.admin_id === user.id && !group.for_outing && !group.for_project
  const admin = group.admin_id === user.id || group.group_members.some(m => m.user_id === user.id && m.co_owner)
  const [messages, blocked, requests, reported, [outing], barred, [project]] = await Promise.all([
    run(supabase.from('group_messages').select(MESSAGE).eq('group_id', id).order('created_at', { ascending: false }).limit(100)),
    run(supabase.from('user_blocks').select('blocked_id').eq('blocker_id', user.id)),
    admin ? run(supabase.from('group_requests').select('user_id, profiles!group_requests_user_id_fkey(username, full_name, avatar_url)').eq('group_id', id)) : [],
    run(supabase.from('message_reports').select('message_id')),
    group.for_outing ? run(supabase.from('outings').select(OUTING).eq('id', group.for_outing)) : [],
    admin ? run(supabase.from('group_blocks').select('user_id').eq('group_id', id)) : [],
    group.for_project ? run(supabase.from('projects').select('*').eq('id', group.for_project)) : [],
  ])
  const out = barred.length ? await run(supabase.from('profiles').select('id, username, full_name, avatar_url').in('id', barred.map(b => b.user_id))) : []
  const hidden = blocked.map(b => b.blocked_id)
  return { group, member, admin, owner, out, outing, project, requests, blocked: hidden, reported: reported.map(r => r.message_id), messages: messages.reverse().filter(m => !hidden.includes(m.user_id)) }
}

// What an outing's chat is for, always in view: the movie, when and where, and whether you're really coming.
function Plan({ outing: o, reload }) {
  return (
    <div className="im-o">
      <Poster movie={fromRow(o)} />
      <p><b>{o.movie_title}</b>{o.cancelled_at ? 'This outing was cancelled.' : <>{nightOf(o.outing_date)}, {o.theater}<br />{o.outing_attendees.length} of {o.max_attendees} going</>}</p>
      <StillGoing outing={o} onChange={reload} />
    </div>
  )
}

export default function GroupPage({ params }) {
  const { id } = use(params)
  const { user, loading, ready } = useAuth()
  const set = user && ready !== null
  const page = useData(set ? `group-${id}-${user.id}-${ready}` : null, () => load(id, user, ready))
  const side = useData(set ? `groups-${user.id}-${ready}` : null, () => loadGroups(user, ready))
  const out = useData('theaters', () => api('theaters'))
  const [info, setInfo] = useState(false)
  const [inviting, setInviting] = useState(false)
  const [note, setNote] = useState({})
  const { reload } = page
  const { reload: reloadSide } = side
  const newest = page.data?.messages?.at(-1)?.created_at
  const live = ready && !!page.data?.member

  useEffect(() => { if (newest) { markSeen(id, newest); reloadSide() } }, [id, newest, reloadSide])
  useEffect(() => { if (!loading && !user) rememberInvite(`/groups/${id}`) }, [loading, user, id])
  useEffect(() => {
    if (!live) return
    let on = false, turn = 0
    // The name must be new each time. Reusing one that is still closing throws an error.
    const channel = supabase.channel(`group-${id}-${Math.random()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_messages', filter: `group_id=eq.${id}` }, reload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_message_votes' }, reload)
      .subscribe(status => { on = status === 'SUBSCRIBED' })
    // If the live connection drops, check every few seconds instead so messages still arrive.
    const timer = setInterval(() => { if (!document.hidden && (!on || ++turn % 6 === 0)) reload() }, 5000)
    window.addEventListener('focus', reload)
    return () => { supabase.removeChannel(channel); clearInterval(timer); window.removeEventListener('focus', reload) }
  }, [live, id, reload])

  if (!loading && !user) return <div className="auth"><h1>You’re invited</h1><p className="sub" style={{ marginTop: 14 }}>Log in or sign up to see this group.</p><Link className="btn" href="/signup">Sign up</Link><Link className="btn s" style={{ marginTop: 10 }} href="/login">Log in</Link></div>
  if (page.loading && !side.data) return <Loading />

  async function act(work, done) {
    try { setNote({}); await work(); setNote({ done }); reload(); return true } catch (e) { setNote({ error: e.message }); return false }
  }
  const invite = () => { setInfo(false); setInviting(true) }
  const films = out.data ? [...out.data.now, ...out.data.back] : []
  const { group, member, asked, host, outing, project, messages = [], requests = [] } = page.data ?? {}
  // The movie this chat is about right now: the outing's, or the last one someone sent.
  const about = outing ?? messages.findLast(m => m.tmdb_id && !m.spoiler)

  const panel = ready && member && !group.for_outing && !group.for_project

  return (
    <div className={`im ${panel ? 'has-vp' : ''}`}>
      <aside><div className="im-h"><h2>Groups</h2></div>{side.data && <GroupList groups={side.data.mine} me={user.id} open={id} />}</aside>
      <section>
        <div className="im-n">
          {about && <span className="im-s" aria-hidden="true"><Still key={about.tmdb_id} movie={fromRow(about)} size="w1280" /></span>}
          <Link href="/groups" aria-label="Back to groups"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 4-8 8 8 8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg></Link>
          {group && (member ? <button onClick={() => { setNote({}); setInfo(true) }}><Faces group={group} me={user.id} /><b>{group.name} <i aria-hidden="true">›</i></b></button> : <span><b>{group.name}</b></span>)}
        </div>
        {outing && <Plan outing={outing} reload={reload} />}
        {project && <div className="im-o pj"><p><b>{project.cancelled_at ? 'This project was cancelled' : `${whenOf(project)} in ${project.city.split(',')[0]}`}</b>{project.about}</p><Link className="btn" href={`/crew/${project.id}`}>See the project</Link></div>}
        {!info && (note.error || page.error || note.done) && <p className="im-x" role="status">{note.error || page.error || note.done}</p>}
        {page.loading ? <Loading /> : !group ? <p className="im-0">{page.error ? '' : 'That group doesn’t exist.'}</p>
          : !member ? (
            <div className="im-0">
              <Faces group={group} me={user.id} /><h2>{group.name}</h2>
              <p>{group.description || (group.is_private ? 'This is a private group.' : `${people(group.group_members.length)} in this group.`)}</p>
              {host ? <>
                <p><b>{nameOf(host)} invited you.</b></p>
                <div className="acts"><button className="btn main" onClick={() => act(() => answerInvite(id, true))}>Join</button><button className="btn s" onClick={() => act(() => answerInvite(id, false))}>No thanks</button></div>
              </> : <button className="btn" onClick={() => act(() => joinGroup(group, user, asked))}>{!group.is_private ? 'Join' : asked ? 'Request sent. Tap to cancel' : 'Ask to join'}</button>}
            </div>
          ) : !ready ? <p className="im-0">Chat turns on after the database update.</p> : <>
            {requests.map(r => (
              <div className="im-q" key={r.user_id}><Avatar person={r.profiles} /><span>{nameOf(r.profiles)} wants to join</span>
                <button className="btn" onClick={() => act(() => run(supabase.rpc('approve_group_request', { gid: id, uid: r.user_id })))}>Let in</button>
                <button className="btn s" onClick={() => act(() => run(supabase.from('group_requests').delete().eq('group_id', id).eq('user_id', r.user_id)))}>No</button></div>
            ))}
            <Chat key={id} id={id} user={user} {...page.data} films={films} act={act} reload={reload} invite={invite} />
          </>}
      </section>
      {panel && <aside className="vp-w" aria-label="Movies in this group"><MoviePanel key={id} group={id} members={group.group_members} messages={messages} films={films} me={user.id} /></aside>}
      {info && member && <GroupInfo data={page.data} user={user} films={films} act={act} invite={invite} note={note} onClose={() => setInfo(false)} />}
      {inviting && member && <InviteSheet group={group} me={user.id} onClose={() => setInviting(false)} />}
    </div>
  )
}
