'use client'

import { useState } from 'react'
import { NAME } from '@/lib/brand'
import { supabase } from '@/lib/supabase'
import { run } from '@/lib/db'
import { nameOf } from '@/lib/groups'
import { useData } from '@/lib/useData'
import { Avatar, Dialog, Loading, Problem } from './ui'

const PERSON = 'id, username, full_name, avatar_url, roles, location'

// Friends are people you follow who follow you back. The database only lets you invite those.
async function load(group, me) {
  const [following, back, invited] = await Promise.all([
    run(supabase.from('follows').select(`profiles!follows_following_id_fkey(${PERSON})`).eq('follower_id', me).limit(1000)),
    run(supabase.from('follows').select('follower_id').eq('following_id', me).limit(1000)),
    run(supabase.from('group_invites').select('user_id').eq('group_id', group.id)),
  ])
  const mutual = new Set(back.map(r => r.follower_id))
  return { friends: following.map(r => r.profiles).filter(p => p && mutual.has(p.id)).sort((a, b) => nameOf(a).localeCompare(nameOf(b))), invited: invited.map(i => i.user_id) }
}

const ICONS = {
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  messages: 'M12 4c-5 0-9 3.2-9 7.2 0 2.3 1.3 4.3 3.4 5.6L5.5 20l3.9-1.9c.8.2 1.7.3 2.6.3 5 0 9-3.2 9-7.2S17 4 12 4z',
  instagram: 'M8 3.5h8A4.5 4.5 0 0 1 20.5 8v8a4.5 4.5 0 0 1-4.5 4.5H8A4.5 4.5 0 0 1 3.5 16V8A4.5 4.5 0 0 1 8 3.5zM12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6zM17 7v.1',
  whatsapp: 'M4 20l1.3-4.2A8.3 8.3 0 1 1 8.4 18.9zM9 8.5c0 3.5 3 6.5 6.5 6.5l.8-1.9-2.2-1-1 1c-1-.5-1.9-1.4-2.4-2.4l1-1-1-2.2z',
  email: 'M3.5 6h17v12h-17zM4 7l8 6 8-6',
  more: 'M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v8h14v-8',
}

// Two ways in: send the link anywhere, or invite friends who are already here.
export default function InviteSheet({ group, me, onClose }) {
  const list = useData(`invite-${group.id}-${me}`, () => load(group, me))
  const [text, setText] = useState('')
  const [sent, setSent] = useState([])
  const [note, setNote] = useState({})
  const url = `${window.location.origin}/groups/${group.id}`
  const words = `Join ${group.name} on ${NAME}`
  const both = encodeURIComponent(`${words}: ${url}`)
  const inside = new Set(group.group_members.map(m => m.user_id))
  const { friends = [], invited = [] } = list.data ?? {}
  const q = text.trim().toLowerCase()
  const shown = friends.filter(p => !q || `${nameOf(p)} ${p.username}`.toLowerCase().includes(q)).sort((a, b) => inside.has(a.id) - inside.has(b.id))

  async function copy(done) {
    try { await navigator.clipboard.writeText(url); setNote({ done }) } catch { setNote({ done: `Copy this link: ${url}` }) }
  }
  async function invite(p) {
    setSent(s => [...s, p.id]); setNote({})
    try { await run(supabase.rpc('invite_friend', { gid: group.id, uid: p.id })) } catch (e) { setSent(s => s.filter(id => id !== p.id)); setNote({ error: e.message }) }
  }
  const Icon = (kind, label) => <><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[kind]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></i>{label}</>

  return (
    <Dialog title={`Invite to ${group.name}`} onClose={onClose} sheet>
      <div className="iv">
        <button type="button" onClick={() => copy('Link copied.')}>{Icon('link', 'Copy link')}</button>
        <a href={`sms:?&body=${both}`}>{Icon('messages', 'Messages')}</a>
        {/* Instagram has no way to fill in a message, so the link is copied first. */}
        <a href="https://www.instagram.com/direct/inbox/" target="_blank" rel="noreferrer" onClick={() => copy('Link copied. Paste it into a message on Instagram.')}>{Icon('instagram', 'Instagram')}</a>
        <a href={`https://wa.me/?text=${both}`} target="_blank" rel="noreferrer">{Icon('whatsapp', 'WhatsApp')}</a>
        <a href={`mailto:?subject=${encodeURIComponent(words)}&body=${both}`}>{Icon('email', 'Email')}</a>
        {'share' in navigator && <button type="button" onClick={() => navigator.share({ title: words, url }).catch(() => {})}>{Icon('more', 'More')}</button>}
      </div>
      <p className="sub">{group.is_private ? 'People with the link can ask to join. An owner lets them in.' : 'Anyone with the link can join.'}</p>
      {note.done && <p className="iv-n" role="status">{note.done}</p>}
      <Problem>{note.error || list.error}</Problem>
      <div className="fls">
        <h3>Your friends here</h3>
        {friends.length > 7 && <input type="search" className="fl-s" aria-label="Find a friend" placeholder="Find a friend" value={text} onChange={e => setText(e.target.value)} />}
        {list.loading ? <Loading /> : <ul>{shown.map((p, i) => {
          const asked = invited.includes(p.id) || sent.includes(p.id)
          return (
            <li key={p.id} style={{ '--n': Math.min(i, 12) }}>
              <span className="fl-p"><Avatar person={p} /><span><b>{nameOf(p)}</b><small>{[p.roles?.join(', '), p.location].filter(Boolean).join(', ') || `@${p.username}`}</small></span></span>
              {inside.has(p.id) ? <small>In the group</small> : <button type="button" className={`btn fb fb-s ${asked ? 's' : 'main'}`} disabled={asked} aria-label={`${asked ? 'Invited' : 'Invite'} ${nameOf(p)}`} onClick={() => invite(p)}>{asked ? 'Invited' : 'Invite'}</button>}
            </li>
          )
        })}</ul>}
        {list.data && !shown.length && <p className="sub">{q ? 'No friend by that name.' : 'When you and someone follow each other, they show up here.'}</p>}
      </div>
    </Dialog>
  )
}
