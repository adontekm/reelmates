import { supabase } from './supabase'
import { run } from './db'

export const nameOf = p => p?.full_name || p?.username || 'Someone'
export const people = n => `${n} ${n === 1 ? 'person' : 'people'}`

// Every group you can see, split into yours (newest chat first) and ones to join.
export async function loadGroups(user, ready) {
  const [groups, asked, blocked] = await Promise.all([
    run(supabase.from('groups').select('*, group_members(user_id, profiles(username, full_name))').order('created_at', { ascending: false })),
    ready ? run(supabase.from('group_requests').select('group_id').eq('user_id', user.id)) : [],
    ready ? run(supabase.from('user_blocks').select('blocked_id').eq('blocker_id', user.id)) : [],
  ])
  const inIt = g => g.group_members.some(m => m.user_id === user.id)
  const mine = groups.filter(inIt)
  const hidden = blocked.map(b => b.blocked_id)
  // The latest 200 messages are enough to find each group's newest one for now.
  const recent = ready && mine.length ? await run(supabase.from('group_messages').select('group_id, user_id, body, spoiler, movie_title, created_at, profiles!group_messages_user_id_fkey(username, full_name)').in('group_id', mine.map(g => g.id)).order('created_at', { ascending: false }).limit(200)) : []
  for (const g of mine) g.last = recent.find(m => m.group_id === g.id && !hidden.includes(m.user_id))
  const when = g => new Date(g.last?.created_at ?? g.created_at)
  return { mine: mine.sort((a, b) => when(b) - when(a)), others: groups.filter(g => !inIt(g)), asked: new Set(asked.map(a => a.group_id)) }
}

// Open groups let you straight in and return true. Private ones get a request, or take it back.
export async function joinGroup(group, user, asked) {
  if (!group.is_private) {
    await run(supabase.from('group_members').insert({ group_id: group.id, user_id: user.id }))
    return true
  }
  const t = supabase.from('group_requests')
  await run(asked ? t.delete().eq('group_id', group.id).eq('user_id', user.id) : t.insert({ group_id: group.id, user_id: user.id }))
  return false
}

// When you last looked at each chat, kept in this browser. It decides which chats get the unread dot.
const KEY = 'rmSeen'
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {} } catch { return {} } }
export const isNew = (g, me) => !!g.last && g.last.user_id !== me && g.last.created_at > (saved()[g.id] ?? '')
export function markSeen(id, at) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...saved(), [id]: at })) } catch { /* Private browsing. */ }
}

// Someone who opens an invite link has to log in first. This remembers where they were going.
export const rememberInvite = path => { try { localStorage.setItem('rmInvite', path) } catch { /* Private browsing. */ } }
export function takeInvite() {
  try {
    const path = localStorage.getItem('rmInvite')
    localStorage.removeItem('rmInvite')
    return path?.startsWith('/groups/') ? path : null
  } catch { return null }
}
