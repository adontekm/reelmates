import { supabase } from './supabase'
import { OUTING, run } from './db'
import { fromRow } from './movies'

export const nameOf = p => p?.full_name || p?.username || 'Someone'
export const people = n => `${n} ${n === 1 ? 'person' : 'people'}`

// Every group you can see, split into yours (newest chat first) and ones to join.
export async function loadGroups(user, ready) {
  const [groups, asked, blocked] = await Promise.all([
    run(supabase.from('groups').select('*, group_members(user_id, profiles(username, full_name, avatar_url))').order('created_at', { ascending: false })),
    ready ? run(supabase.from('group_requests').select('group_id').eq('user_id', user.id)) : [],
    ready ? run(supabase.from('user_blocks').select('blocked_id').eq('blocker_id', user.id)) : [],
  ])
  const inIt = g => g.group_members.some(m => m.user_id === user.id)
  const mine = groups.filter(inIt)
  const hidden = blocked.map(b => b.blocked_id)
  // The latest 200 messages are enough to find each group's newest one for now.
  const recent = ready && mine.length ? await run(supabase.from('group_messages').select('group_id, user_id, body, spoiler, tmdb_id, movie_title, poster_path, created_at, profiles!group_messages_user_id_fkey(username, full_name, avatar_url)').in('group_id', mine.map(g => g.id)).order('created_at', { ascending: false }).limit(200)) : []
  // Chats that belong to an outing. They leave the list a few days after the movie.
  const ids = mine.map(g => g.for_outing).filter(Boolean)
  const nights = ids.length ? await run(supabase.from('outings').select('*, outing_attendees(user_id, confirmed_at)').in('id', ids)) : []
  for (const g of mine) {
    g.outing = nights.find(o => o.id === g.for_outing)
    g.recent = recent.filter(m => m.group_id === g.id && !hidden.includes(m.user_id))
    g.last = g.recent[0]
    const sent = g.recent.find(m => m.tmdb_id && !m.spoiler)
    g.film = g.outing ? fromRow(g.outing) : sent && fromRow(sent)
  }
  const when = g => new Date(g.last?.created_at ?? g.created_at)
  const over = g => g.for_outing && (!g.outing || Date.now() - new Date(g.outing.outing_date) > 3 * 864e5)
  return { mine: mine.filter(g => !over(g)).sort((a, b) => when(b) - when(a)), others: groups.filter(g => !inIt(g)), asked: new Set(asked.map(a => a.group_id)) }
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

// 'in', 'asked' when an owner still has to let you in, or 'no'.
export const answerInvite = (gid, yes) => run(supabase.rpc('answer_invite', { gid, yes }))

// When you last looked at each chat, kept in this browser. It decides which chats get the unread dot.
const KEY = 'rmSeen'
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {} } catch { return {} } }
// The Groups page: each group with movies its people love, and the next outing you're going to.
export async function loadGroupsPage(user, ready) {
  const all = await loadGroups(user, ready)
  const regular = all.mine.filter(g => !g.outing && !g.for_project), nights = all.mine.filter(g => g.outing && !g.outing.cancelled_at)
  const shown = [...regular, ...all.others.filter(g => !g.is_private)]
  const ids = [...new Set(shown.flatMap(g => g.group_members.map(m => m.user_id)))].slice(0, 200)
  const [loved, plans, invites] = await Promise.all([
    ids.length ? run(supabase.from('reviews').select('author_id, tmdb_id, movie_title, poster_path').in('author_id', ids).gte('rating', 4).order('created_at', { ascending: false }).limit(1000)) : [],
    run(supabase.from('outings').select(OUTING).gte('outing_date', new Date(Date.now() - 3 * 36e5).toISOString()).order('outing_date').limit(100)),
    ready ? run(supabase.from('group_invites').select('group_id, invited_by').eq('user_id', user.id).order('created_at', { ascending: false })) : [],
  ])
  const hosts = invites.length ? await run(supabase.from('profiles').select('id, username, full_name, avatar_url').in('id', invites.map(i => i.invited_by))) : []
  const invited = invites.map(i => ({ group: all.others.find(g => g.id === i.group_id), host: hosts.find(h => h.id === i.invited_by) })).filter(i => i.group && i.host)
  for (const g of shown) {
    const here = new Set(g.group_members.map(m => m.user_id)), films = new Map()
    for (const r of loved) if (here.has(r.author_id) && r.poster_path) films.set(r.tmdb_id, { ...fromRow(r), n: (films.get(r.tmdb_id)?.n ?? 0) + 1 })
    g.loves = [...films.values()].sort((a, b) => b.n - a.n).slice(0, 12)
  }
  const next = plans.find(o => !o.cancelled_at && o.outing_attendees.some(a => a.user_id === user.id))
  // Each tile gets its own movie where it can: the last one sent there, then one its people love.
  const used = new Set([next?.tmdb_id])
  for (const g of regular) {
    const films = [...g.recent.filter(m => m.tmdb_id && !m.spoiler).map(fromRow), ...g.loves]
    g.film = films.find(f => !used.has(f.id)) ?? films[0]
    used.add(g.film?.id)
  }
  return { ...all, invited, mine: regular, projects: all.mine.filter(g => g.for_project), nights: nights.sort((a, b) => new Date(a.outing.outing_date) - new Date(b.outing.outing_date)), next }
}

export const isNew = (g, me) => !!g.last && g.last.user_id !== me && g.last.created_at > (saved()[g.id] ?? '')
export const newCount = (g, me) => (g.recent ?? []).filter(m => m.user_id !== me && m.created_at > (saved()[g.id] ?? '')).length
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
