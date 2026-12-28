'use client'

import Link from 'next/link'
import { use, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useData } from '@/lib/useData'
import { joinGroup, loadGroups, markSeen, nameOf, people, rememberInvite } from '@/lib/groups'
import { run } from '@/lib/db'
import { api } from '@/lib/movies'
import Chat from '@/components/Chat'
import GroupList, { Faces } from '@/components/GroupList'
import WeeklyPick from '@/components/WeeklyPick'
import { Avatar, Dialog, Loading, Problem } from '@/components/ui'

const MESSAGE = '*, profiles!group_messages_user_id_fkey(username, full_name), group_message_votes(user_id), outings(outing_date, theater)'

async function load(id, user, ready) {
  const group = await run(supabase.from('groups').select('*, group_members(user_id, profiles(username, full_name))').eq('id', id).maybeSingle())
  if (!group) return null
  const member = group.group_members.some(m => m.user_id === user.id)
  if (!ready) return { group, member }
  if (!member) return { group, member, asked: (await run(supabase.from('group_requests').select('group_id').eq('group_id', id).eq('user_id', user.id))).length > 0 }
  const admin = group.admin_id === user.id
  const [messages, blocked, requests, reported] = await Promise.all([
    run(supabase.from('group_messages').select(MESSAGE).eq('group_id', id).order('created_at', { ascending: false }).limit(100)),
    run(supabase.from('user_blocks').select('blocked_id').eq('blocker_id', user.id)),
    admin ? run(supabase.from('group_requests').select('user_id, profiles!group_requests_user_id_fkey(username, full_name)').eq('group_id', id)) : [],
    run(supabase.from('message_reports').select('message_id')),
  ])
  const hidden = blocked.map(b => b.blocked_id)
  return { group, member, admin, requests, blocked: hidden, reported: reported.map(r => r.message_id), messages: messages.reverse().filter(m => !hidden.includes(m.user_id)) }
}

// Everything about the group that isn't the conversation. Opens from the name at the top.
function Info({ data, user, films, act, invite, note, onClose }) {
  const { group, admin, blocked } = data
  const router = useRouter()
  const [leaving, setLeaving] = useState(false)
  const members = supabase.from('group_members')
  return (
    <Dialog title={group.name} onClose={onClose}>
      {group.description && <p className="sub">{group.description}</p>}
      <button className="btn" style={{ width: '100%', margin: '14px 0 6px' }} onClick={invite}>Invite people</button>
      <p className="sub">{group.is_private ? 'Send them the link. You approve who gets in.' : 'Anyone with the link can join.'}</p>
      <Problem>{note.error}</Problem>{note.done && <p role="status"><b>{note.done}</b></p>}
      <h3 className="ih">{people(group.group_members.length)}</h3>
      {group.group_members.map(m => (
        <div className="pp" key={m.user_id}><Avatar person={m.profiles} /><Link style={{ flex: 1 }} href={`/profile/${m.profiles?.username}`}>{nameOf(m.profiles)}</Link>
          {blocked.includes(m.user_id) && <button className="btn s" onClick={() => act(() => run(supabase.from('user_blocks').delete().eq('blocker_id', user.id).eq('blocked_id', m.user_id)))}>Unblock</button>}
          {admin && m.user_id !== user.id && <button className="btn s" onClick={() => act(() => run(members.delete().eq('group_id', group.id).eq('user_id', m.user_id)))}>Remove</button>}</div>
      ))}
      <WeeklyPick group={group.id} members={group.group_members} films={films} />
      {leaving
        ? <div className="acts"><button className="btn" onClick={async () => { if (await act(() => run(members.delete().eq('group_id', group.id).eq('user_id', user.id)))) router.push('/groups') }}>Yes, leave</button><button className="btn s" onClick={() => setLeaving(false)}>Stay</button></div>
        : <button className="btn s" onClick={() => setLeaving(true)}>Leave group</button>}
    </Dialog>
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
  async function invite() {
    const url = `${window.location.origin}/groups/${id}`
    try {
      if (navigator.share && matchMedia('(hover: none)').matches) await navigator.share({ title: page.data.group.name, url })
      else { await navigator.clipboard.writeText(url); setNote({ done: 'Link copied. Paste it to your friends.' }) }
    } catch (e) { if (e.name !== 'AbortError') setNote({ done: `Send them this link: ${url}` }) }
  }
  const films = out.data ? [...out.data.now, ...out.data.back] : []
  const { group, member, asked, requests = [] } = page.data ?? {}

  return (
    <div className="im">
      <aside><div className="im-h"><h2>Groups</h2></div>{side.data && <GroupList groups={side.data.mine} me={user.id} open={id} />}</aside>
      <section>
        <div className="im-n">
          <Link href="/groups" aria-label="Back to groups"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 4-8 8 8 8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg></Link>
          {group && (member ? <button onClick={() => { setNote({}); setInfo(true) }}><Faces group={group} me={user.id} /><b>{group.name} <i aria-hidden="true">›</i></b></button> : <span><b>{group.name}</b></span>)}
        </div>
        {!info && (note.error || page.error || note.done) && <p className="im-x" role="status">{note.error || page.error || note.done}</p>}
        {page.loading ? <Loading /> : !group ? <p className="im-0">{page.error ? '' : 'That group doesn’t exist.'}</p>
          : !member ? (
            <div className="im-0">
              <Faces group={group} me={user.id} /><h2>{group.name}</h2>
              <p>{group.description || (group.is_private ? 'This is a private group.' : `${people(group.group_members.length)} in this group.`)}</p>
              <button className="btn" onClick={() => act(() => joinGroup(group, user, asked))}>{!group.is_private ? 'Join' : asked ? 'Request sent. Tap to cancel' : 'Ask to join'}</button>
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
      {info && member && <Info data={page.data} user={user} films={films} act={act} invite={invite} note={note} onClose={() => setInfo(false)} />}
    </div>
  )
}
