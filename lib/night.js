import { supabase } from './supabase'
import { latest, run } from './db'
import { fromRow } from './movies'

// Moods in the order they show, each with a film whose still stands for it. The matching is in lib/server/moods.js.
export const MOODS = [
  ['laughs', 'Make me laugh', '/coru98UcFBzJIU7bxZguxaePgu0.jpg'],
  ['big', 'Go big', '/uT895WNwm0aIJRtGizcQhrejWUo.jpg'],
  ['crime', 'Crime and heists', '/uI22JkEMediWyiRqhllNqeeGtW0.jpg'],
  ['scares', 'Scare me', '/AdKA2F1SzYPhSZdEbjH1Zh75UVQ.jpg'],
  ['solve', 'A good mystery', '/4HWAQu28e2yaWrtupFPGFkdNU7V.jpg'],
  ['edge', 'Edge of my seat', '/fCCvn3xsG29TGKJPvZgTRppsDgk.jpg'],
  ['bend', 'Mess with my head', '/8ZTVqvKDQ8emSGUEMjsS4yHAwrp.jpg'],
  ['love', 'Date night', '/nlPCdZlHtRNcF6C9hzUH4ebmV1w.jpg'],
  ['cry', 'Make me cry', '/xj1Sv1xm4Y0ydBueGuf10Y9qM0O.jpg'],
  ['light', 'Keep it light', '/iJgNOTSBNrC90U2xyYq9ln0b35o.jpg'],
  ['true', 'True stories', '/1PXwh3nJzgRkkYnqfWInJNypeL4.jpg'],
].map(([id, name, still]) => ({ id, name, still }))
export const MOST_MOODS = 3

export const LENGTHS = [[0, 'Any length'], [100, 'Under 1h 40m'], [125, 'About 2 hours max'], [150, 'Up to 2½ hours']]
export const ERAS = [['any', 'Any year'], ['new', 'Last few years'], ['00s', '2000 to 2014'], ['90s', '80s and 90s'], ['old', 'Before 1980']]
export const KNOWN = [['mix', 'Famous or not'], ['known', 'Big names only'], ['gems', 'Hidden gems']]

// Better matches come up more often, but it isn't the same movie every time.
export function draw(films) {
  const top = films.slice(0, 15)
  let n = Math.random() * top.reduce((sum, _, i) => sum + 1 / (i + 3), 0)
  return top.find((_, i) => (n -= 1 / (i + 3)) <= 0) ?? top[0]
}

// What the people watching have already rated, and what they loved. Films more of them loved come first.
export async function loadTaste(user, group) {
  const people = group ? (await run(supabase.from('group_members').select('user_id').eq('group_id', group))).map(m => m.user_id) : [user.id]
  const [rows, profiles] = await Promise.all([
    run(supabase.from('reviews').select('author_id, tmdb_id, movie_title, poster_path, rating').in('author_id', people).order('created_at', { ascending: false }).limit(1000)),
    run(supabase.from('profiles').select('id, favorites').in('id', people)),
  ])
  const love = new Map()
  const add = (m, n) => { const x = love.get(m.id) ?? { ...m, n: 0 }; x.n += n; love.set(m.id, x) }
  for (const p of profiles) for (const f of p.favorites ?? []) add(f, 2)
  for (const r of latest(rows)) if (r.rating >= 4) add(fromRow(r), r.rating - 3)
  return { people: people.length, seen: new Set([...rows.map(r => r.tmdb_id), ...love.keys()]), loved: [...love.values()].sort((a, b) => b.n - a.n).slice(0, 8) }
}
