import { supabase } from './supabase'
import { toRow } from './movies'
import { textProblem } from './realText'

export const REVIEW = '*, profiles!reviews_author_id_fkey(username, full_name, avatar_url), likes(user_id)'
export const OUTING = '*, profiles!outings_creator_id_fkey(username, full_name, avatar_url), outing_attendees(user_id, confirmed_at, profiles(username, full_name, avatar_url))'
export const MOST_SEATS = 10 // Any more and a group can't sit together.
export const NOTE_MAX = 60

// Supabase returns errors instead of throwing them. This makes failures impossible to miss.
export async function run(query) {
  const { data, error } = await query
  if (error) {
    // Often means the sign-in is gone while the page still shows them signed in. AuthContext looks into it.
    if (['42501', 'PGRST301', 'PGRST303'].includes(error.code)) {
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('rm-check'))
      throw Object.assign(new Error('That didn’t go through. Refresh the page and try again.'), { code: error.code })
    }
    throw new Error(error.message)
  }
  return data
}

// One review per movie per person: keep the newest if older duplicates exist.
export function latest(reviews) {
  const seen = new Set()
  return reviews.filter(r => {
    const key = `${r.author_id}-${r.tmdb_id}`
    return seen.has(key) ? false : seen.add(key)
  })
}

export async function saveReview({ user, movie, mine, changes, ready }) {
  const values = { ...changes }
  if (values.note) {
    const problem = textProblem(values.note)
    if (problem) throw new Error(problem.replace('Reviews', 'Notes'))
  }
  if (values.content) {
    const problem = textProblem(values.content)
    if (problem) throw new Error(problem)
    // Pasting the same review on many movies is the usual kind of spam. Short ones like "Loved it" can repeat.
    if (values.content.length >= 25) {
      const same = await run(supabase.from('reviews').select('movie_title').eq('author_id', user.id).eq('content', values.content).neq('tmdb_id', movie.id).limit(1))
      if (same.length) throw new Error(`You already posted that exact review on ${same[0].movie_title}.`)
    }
  }
  if (!ready) { delete values.seen_format; delete values.rewatch }
  if (mine) {
    if (!Object.keys(values).length) return mine
    const rows = await run(supabase.from('reviews').update(values).eq('id', mine.id).select(REVIEW))
    if (!rows.length) throw new Error('Changing a review needs the database update first.')
    return rows[0]
  }
  return run(supabase.from('reviews').insert({ author_id: user.id, content: '', spoiler: false, ...toRow(movie), ...values }).select(REVIEW).single())
}

// Outings still to come. With a person, theirs come first, then their city's. Ones in other cities come last.
const cityOf = text => (text ?? '').split(',')[0].trim().toLowerCase()
export const isGoing = (o, id) => o.outing_attendees.some(a => a.user_id === id)
export const sameCity = (o, city) => !!cityOf(city) && cityOf(o.city) === cityOf(city)
export async function upcoming({ user, city } = {}) {
  const rows = await run(supabase.from('outings').select(OUTING).gte('outing_date', new Date(Date.now() - 3 * 36e5).toISOString()).order('outing_date').limit(200))
  const rank = o => (user && isGoing(o, user.id) ? 0 : sameCity(o, city) ? 1 : 2)
  return rows.filter(o => !o.cancelled_at).sort((a, b) => rank(a) - rank(b))
}

// The chat for an outing: its group's if it was planned in one, or its own.
export async function chatOf(o) {
  if (o.group_id) return `/groups/${o.group_id}`
  const [chat] = await run(supabase.from('groups').select('id').eq('for_outing', o.id))
  if (!chat) { window.dispatchEvent(new Event('rm-check')); throw new Error('The chat didn’t open. Refresh the page and try again.') }
  return `/groups/${chat.id}`
}

// Outings you joined in the last two weeks that have finished, for movies you haven't rated.
export async function justSeen(user) {
  const ago = hours => new Date(Date.now() - hours * 36e5).toISOString()
  const [outings, rated] = await Promise.all([
    run(supabase.from('outings').select(OUTING).gte('outing_date', ago(14 * 24)).lte('outing_date', ago(3)).order('outing_date', { ascending: false }).limit(100)),
    run(supabase.from('reviews').select('tmdb_id').eq('author_id', user.id)),
  ])
  const done = new Set(rated.map(r => r.tmdb_id))
  return outings.filter(o => !o.cancelled_at && !done.has(o.tmdb_id) && o.outing_attendees.some(a => a.user_id === user.id))
}

export async function planOuting({ user, movie, theater, city, date, max, group, friends, ready }) {
  const outing = await run(supabase.from('outings').insert({
    creator_id: user.id, ...toRow(movie), theater, outing_date: new Date(date).toISOString(), max_attendees: Math.min(max, MOST_SEATS),
    city: city?.slice(0, 60) || null, friends_only: !!friends && !group, ...(ready && group ? { group_id: group } : {}),
  }).select().single())
  try {
    await run(supabase.from('outing_attendees').insert({ outing_id: outing.id, user_id: user.id }))
  } catch (e) {
    // They're busy that night. Don't leave an outing behind that nobody is going to.
    await supabase.from('outings').delete().eq('id', outing.id)
    throw e
  }
  if (ready && group) await sendMessage({ user, group, movie, body: 'Let’s do this one.', outing: outing.id })
  return outing
}

export async function toggleOuting(outing, user) {
  const going = outing.outing_attendees.some(a => a.user_id === user.id)
  const t = supabase.from('outing_attendees')
  await run(going ? t.delete().eq('outing_id', outing.id).eq('user_id', user.id) : t.insert({ outing_id: outing.id, user_id: user.id }))
}

export async function sendMessage({ user, group, body = '', movie, spoiler = false, outing = null }) {
  const saved = await run(supabase.from('group_messages').insert({ group_id: group, user_id: user.id, body, spoiler, outing_id: outing, ...(movie ? toRow(movie) : {}) }).select('id').single())
  return saved.id
}

export async function myGroups(user) {
  const rows = await run(supabase.from('group_members').select('groups(id, name, for_outing, for_project)').eq('user_id', user.id))
  return rows.map(r => r.groups).filter(g => g && !g.for_outing && !g.for_project)
}
