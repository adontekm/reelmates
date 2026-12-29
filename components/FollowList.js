'use client'

import Link from 'next/link'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { run } from '@/lib/db'
import { nameOf } from '@/lib/groups'
import { useData } from '@/lib/useData'
import { Name } from '@/context/OnlineContext'
import FollowButton from './FollowButton'
import { Avatar, Dialog, Img, Loading, Problem } from './ui'

const PERSON = 'id, username, full_name, avatar_url, roles, location, favorites, is_private'

async function load(person, me) {
  const t = () => supabase.from('follows')
  const [followers, following, mine, back, asked, waiting] = await Promise.all([
    run(t().select(`profiles!follows_follower_id_fkey(${PERSON})`).eq('following_id', person.id).limit(500)),
    run(t().select(`profiles!follows_following_id_fkey(${PERSON})`).eq('follower_id', person.id).limit(500)),
    run(t().select('following_id').eq('follower_id', me)),
    run(t().select('follower_id').eq('following_id', me)),
    run(supabase.from('follow_requests').select('following_id').eq('follower_id', me)),
    person.id === me ? run(supabase.from('follow_requests').select('follower_id').eq('following_id', me)) : [],
  ])
  const people = rows => rows.map(r => r.profiles).filter(Boolean)
  const asking = waiting.length ? await run(supabase.from('profiles').select(PERSON).in('id', waiting.map(w => w.follower_id))) : []
  return { followers: people(followers), following: people(following), asking, mine: new Set(mine.map(r => r.following_id)), back: new Set(back.map(r => r.follower_id)), asked: new Set(asked.map(r => r.following_id)) }
}

// Something to say about them: a favorite you share comes first, then what they do and where.
function about(p, loves) {
  const both = p.favorites?.find(f => loves.has(f.id))
  return both ? `You both love ${both.title}` : [p.roles?.join(', '), p.location].filter(Boolean).join(', ') || `@${p.username}`
}

// Followers and following in one sheet. Only you and your friends can open it, and the database holds to that too.
export default function FollowList({ person, kind, onClose, onChange }) {
  const { user, profile } = useAuth()
  const own = user.id === person.id
  const list = useData(`people-${person.id}-${user.id}`, () => load(person, user.id))
  const [tab, setTab] = useState(kind)
  const [text, setText] = useState('')
  const [gone, setGone] = useState([]) // removed or answered while the sheet is open
  const [error, setError] = useState('')
  const loves = new Set((profile?.favorites ?? []).map(f => f.id))
  const { mine, back, asked, asking = [] } = list.data ?? {}
  const friend = p => mine.has(p.id) && back.has(p.id)
  const q = text.trim().toLowerCase()
  const all = (list.data?.[tab] ?? []).filter(p => !gone.includes(p.id))
  const people = all.filter(p => !q || `${nameOf(p)} ${p.username}`.toLowerCase().includes(q)).sort((a, b) => friend(b) - friend(a) || nameOf(a).localeCompare(nameOf(b)))
  const friends = people.filter(friend), rest = people.filter(p => !friend(p))

  async function act(p, work) {
    setGone(g => [...g, p.id]); setError('')
    try { await run(work); list.reload(); onChange?.() } catch (e) { setGone(g => g.filter(id => id !== p.id)); setError(e.message) }
  }
  const Row = (p, i, buttons) => (
    <li key={p.id} style={{ '--n': Math.min(i, 12) }}>
      <Link href={`/profile/${p.username}`} onClick={onClose}>
        <Avatar person={p} />
        <span><b><Name person={p} /></b><small>{about(p, loves)}</small></span>
        <span className="fan" aria-hidden="true">{(p.favorites ?? []).slice(0, 3).map(f => <span className="po" key={f.id}><Img path={f.poster} size="w185" /></span>)}</span>
      </Link>
      {buttons ?? (p.id !== user.id && <span className="fl-b">
        <FollowButton me={user.id} person={p} small state={mine.has(p.id) ? 'on' : asked.has(p.id) ? 'asked' : 'off'} onChange={onChange} onError={setError} />
        {own && tab === 'followers' && <button className="fl-x" aria-label={`Remove ${nameOf(p)} from your followers`} title="Remove" onClick={() => act(p, supabase.from('follows').delete().match({ follower_id: p.id, following_id: user.id }))}>×</button>}
      </span>)}
    </li>
  )
  const waiting = tab === 'followers' ? asking.filter(p => !gone.includes(p.id)) : []

  return (
    <Dialog title={own ? 'Your people' : `${nameOf(person).split(' ')[0]}’s people`} onClose={onClose} sheet>
      <div className="sw" data-at={tab === 'followers' ? 0 : 1} role="group" aria-label="Which list">
        {['followers', 'following'].map(k => <button key={k} aria-pressed={tab === k} onClick={() => { setTab(k); setGone([]) }}>{k === 'followers' ? 'Followers' : 'Following'} {list.data && <i>{list.data[k].length}</i>}</button>)}
      </div>
      {(list.data?.[tab].length ?? 0) > 7 && <input type="search" className="fl-s" aria-label="Find someone" placeholder="Find someone" value={text} onChange={e => setText(e.target.value)} />}
      <Problem>{error || list.error}</Problem>
      {list.loading ? <Loading /> : list.data && <div key={tab} className="fls">
        {waiting.length > 0 && <><h3>Waiting on you</h3><ul>{waiting.map((p, i) => Row(p, i, <span className="fl-b">
          <button className="btn fb-s" onClick={() => act(p, supabase.rpc('answer_follow', { uid: p.id, yes: true }))}>Let in</button>
          <button className="fl-x" aria-label={`Say no to ${nameOf(p)}`} title="No" onClick={() => act(p, supabase.rpc('answer_follow', { uid: p.id, yes: false }))}>×</button>
        </span>))}</ul></>}
        {friends.length > 0 && <><h3>{own ? 'Friends' : 'Your friends too'}</h3><ul>{friends.map((p, i) => Row(p, i))}</ul></>}
        {rest.length > 0 && <>{(friends.length > 0 || waiting.length > 0) && <h3>{tab === 'followers' ? 'Everyone else' : own ? 'Not following you back' : 'Everyone else'}</h3>}<ul>{rest.map((p, i) => Row(p, friends.length + i))}</ul></>}
        {!people.length && !waiting.length && <p className="sub">{q ? 'Nobody by that name.' : tab === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}</p>}
      </div>}
    </Dialog>
  )
}
