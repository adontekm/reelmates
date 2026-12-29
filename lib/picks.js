import { supabase } from './supabase'
import { run } from './db'
import { fromRow, toRow } from './movies'

// Rounds start on Fridays, Eastern time, and are named after that Friday. The database uses the same rule.
export function rounds(now = new Date()) {
  const today = new Date(`${now.toLocaleDateString('en-CA', { timeZone: 'America/New_York' })}T12:00Z`)
  const iso = d => d.toISOString().slice(0, 10)
  const days = (11 - (today.getUTCDay() || 7)) % 7 + 1
  return { next: iso(new Date(+today + days * 864e5)), current: iso(new Date(+today + (days - 7) * 864e5)) }
}

// Movies with their votes, most votes first. Ties go to whichever got its votes first.
export function tally(votes) {
  const films = new Map()
  for (const v of votes) {
    const f = films.get(v.tmdb_id) ?? { ...fromRow(v), voters: [], last: '' }
    f.voters.push(v)
    if (v.created_at > f.last) f.last = v.created_at
    films.set(v.tmdb_id, f)
  }
  return [...films.values()].sort((a, b) => b.voters.length - a.voters.length || a.last.localeCompare(b.last))
}

// Returns null while the weekly pick database update hasn't been run, so the app can leave it out.
export async function loadPicks(groupIds) {
  const { next, current } = rounds()
  if (!groupIds.length) return { next, current, votes: [] }
  const { data, error } = await supabase.from('group_pick_votes').select('*, profiles(username, full_name, avatar_url)').in('group_id', groupIds).in('round', [current, next])
  if (error && ['42P01', 'PGRST205'].includes(error.code)) return null
  if (error) throw new Error(error.message)
  return { next, current, votes: data }
}

export async function castVote(user, group, movie) {
  const round = rounds().next
  const t = supabase.from('group_pick_votes')
  const changed = await run(t.update(toRow(movie)).eq('group_id', group).eq('round', round).eq('user_id', user.id).select('user_id'))
  if (!changed.length) await run(t.insert({ group_id: group, round, user_id: user.id, ...toRow(movie) }))
}
