// Makes lib/server/films.json, the list Movie night picks from. Run it every month or so to pick up new films:
//   node scripts/build-films.mjs
// It takes a few minutes and reads TMDB_API_KEY from .env.local.
import fs from 'node:fs'
import { tagsOf } from '../lib/server/moods.js'

const root = new URL('..', import.meta.url)
const key = fs.readFileSync(new URL('.env.local', root), 'utf8').match(/^TMDB_API_KEY=(.*)$/m)[1].trim().replace(/^["']|["']$/g, '')
async function tmdb(path, params = {}) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(`https://api.themoviedb.org/3${path}?${new URLSearchParams({ ...params, api_key: key })}`, { signal: AbortSignal.timeout(20000) })
      if (res.ok) return await res.json()
      if (res.status === 404) return null
      throw new Error(`TMDB answered ${res.status}`)
    } catch (e) { if (i === 5) throw new Error(`${path}: ${e.name}`); await new Promise(r => setTimeout(r, 1000 * 2 ** i)) }
  }
}
async function each(list, n, work) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) await work(list[i++]) })) }

const ids = new Set()
// Well known and decent, or less known and very good.
for (const q of [{ 'vote_count.gte': 400, 'vote_average.gte': 6 }, { 'vote_count.gte': 100, 'vote_count.lte': 400, 'vote_average.gte': 7 }]) {
  const params = { include_adult: 'false', sort_by: 'vote_count.desc', ...q }
  const first = await tmdb('/discover/movie', params)
  const pages = Math.min(first.total_pages, 500)
  console.log(first.total_results, 'films match', JSON.stringify(q))
  await each(Array.from({ length: pages }, (_, i) => i + 1), 8, async page => { for (const m of (await tmdb('/discover/movie', { ...params, page })).results) if (m.poster_path) ids.add(m.id) })
}
const films = []
await each([...ids], 20, async id => {
  const m = await tmdb(`/movie/${id}`, { append_to_response: 'keywords,credits,release_dates' })
  if (!m || m.adult || m.runtime < 40 || !m.release_date) return
  const rated = m.release_dates.results.find(r => r.iso_3166_1 === 'US')?.release_dates.find(r => r.certification)?.certification ?? ''
  films.push({
    id, t: m.title, d: m.release_date, p: m.poster_path, b: m.backdrop_path, r: m.runtime, v: m.vote_count, s: Math.round(m.vote_average * 10) / 10,
    g: m.genres.map(g => g.id), k: tagsOf(m.keywords.keywords), by: m.credits.crew.filter(c => c.job === 'Director').slice(0, 2).map(c => c.name), c: rated, l: m.original_language,
    ...(m.belongs_to_collection ? { set: m.belongs_to_collection.id } : {}),
  })
  if (films.length % 500 === 0) console.log(films.length, 'of', ids.size)
})
films.sort((a, b) => b.v - a.v || a.id - b.id)
fs.writeFileSync(new URL('lib/server/films.json', root), `[\n${films.map(f => JSON.stringify(f)).join(',\n')}\n]\n`)
console.log('saved', films.length)
