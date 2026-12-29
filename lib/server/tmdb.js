// Server only. Never import this from a client component: it reads the TMDB key.
import { formatsOf } from './formats'
import { tagsOf } from './moods'
import { choose } from './night'

const KEY = process.env.TMDB_API_KEY
const HOURS = 3600
const NOW_DAYS = 42 // how long a new film counts as in theaters
const BACK_DAYS = 28 // re-releases have shorter runs
const OLD_DAYS = 270 // older than this and it's a re-release

async function tmdb(path, params = {}, revalidate = 6 * HOURS) {
  const query = new URLSearchParams({ ...params, api_key: KEY })
  const res = await fetch(`https://api.themoviedb.org/3${path}?${query}`, { next: { revalidate } })
  if (!res.ok) throw new Error(`TMDB answered ${res.status} for ${path}`)
  return res.json()
}

const day = (offset = 0) => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10)
const gap = (a, b) => (new Date(b) - new Date(a)) / 864e5

const card = m => ({ id: m.id, title: m.title, year: m.release_date?.slice(0, 4) ?? '', poster: m.poster_path, backdrop: m.backdrop_path })

// Works out whether a film is in theaters, back in theaters, coming soon, or neither (US dates).
function status(m) {
  const today = day()
  const us = m.release_dates?.results.find(r => r.iso_3166_1 === 'US')?.release_dates ?? []
  const runs = us
    .filter(r => r.type === 2 || r.type === 3)
    .map(r => ({ date: r.release_date.slice(0, 10), note: r.note }))
    .sort((a, b) => a.date.localeCompare(b.date))
  const last = runs.filter(r => r.date <= today).at(-1)
  const next = runs.find(r => r.date > today)
  const first = [m.release_date, runs[0]?.date].filter(Boolean).sort()[0]
  const canRate = !!first && first <= today

  if (last) {
    const age = gap(last.date, today)
    if (gap(first, last.date) > OLD_DAYS) {
      if (age <= BACK_DAYS) {
        const years = Number(last.date.slice(0, 4)) - Number(first.slice(0, 4))
        const note = years >= 10 && years % 5 === 0 ? `${years}th anniversary` : last.note || 'Re-release'
        return { status: 'back', note, canRate }
      }
    } else if (age <= NOW_DAYS) return { status: 'now', canRate }
  } else if (next || !canRate) return { status: 'soon', opens: next?.date ?? first ?? null, canRate }
  return { status: 'past', canRate }
}

const crew = (m, ...jobs) => {
  const seen = new Map()
  for (const c of m.credits?.crew ?? []) if (jobs.includes(c.job)) seen.set(c.id, { id: c.id, name: c.name })
  return [...seen.values()].slice(0, 3)
}

const details = id => tmdb(`/movie/${Number(id)}`, { append_to_response: 'credits,release_dates,keywords' })

export async function movie(id) {
  const m = await details(id)
  return {
    ...card(m), ...status(m),
    formats: formatsOf(m, m.release_date, day()),
    overview: m.overview, runtime: m.runtime, tagline: m.tagline,
    genres: m.genres.map(g => g.name),
    director: crew(m, 'Director'),
    camera: crew(m, 'Director of Photography'),
    music: crew(m, 'Original Music Composer'),
    editor: crew(m, 'Editor'),
    cast: (m.credits?.cast ?? []).slice(0, 5).map(c => ({ id: c.id, name: c.name })),
  }
}

async function discover(params, pages = 1) {
  const lists = await Promise.all(
    Array.from({ length: pages }, (_, i) => tmdb('/discover/movie', { include_adult: 'false', sort_by: 'popularity.desc', ...params, page: i + 1 }))
  )
  return [...new Map(lists.flatMap(l => l.results).filter(m => m.poster_path).map(m => [m.id, m])).values()]
}

export async function theaters() {
  const us = { region: 'US', with_release_type: '2|3' }
  const old = day(-OLD_DAYS)
  const [fresh, again, later] = await Promise.all([
    discover({ ...us, 'release_date.gte': day(-NOW_DAYS), 'release_date.lte': day(), 'primary_release_date.gte': old }, 2),
    discover({ ...us, 'release_date.gte': day(-BACK_DAYS), 'release_date.lte': day(), 'primary_release_date.lte': old, 'vote_count.gte': 300 }),
    discover({ ...us, 'release_date.gte': day(1), 'release_date.lte': day(75), 'primary_release_date.gte': old }),
  ])
  const full = async (list, n) => (await Promise.allSettled(list.slice(0, n).map(m => movie(m.id)))).flatMap(r => r.status === 'fulfilled' ? [r.value] : [])
  const [now, back, soon] = [await full(fresh, 20), await full(again, 12), await full(later, 14)]
  return {
    now: now.filter(m => m.status === 'now'),
    back: back.filter(m => m.status === 'back'),
    soon: soon.filter(m => m.status === 'soon' && m.opens).sort((a, b) => a.opens.localeCompare(b.opens)).slice(0, 10),
  }
}

// What each TMDB department is called on the site.
const PARTS = { Acting: 'Acting', Directing: 'Directing', Writing: 'Writing', Production: 'Producing', Camera: 'Camera', Editing: 'Editing', Sound: 'Music and sound', Art: 'Production design', 'Costume & Make-Up': 'Costume and makeup', 'Visual Effects': 'Visual effects', Lighting: 'Lighting' }
// Playing yourself in a talk or a documentary doesn't count as acting, and neither does old footage.
const AS_SELF = /^\s*(self|himself|herself|themselves)\b|archive/i
// Shorts and festival films stay in. This only drops empty entries: no poster and nobody has rated it.
const real = m => !m.adult && (m.poster_path || m.vote_count >= 3)

export async function person(id) {
  const [p, c] = await Promise.all([tmdb(`/person/${Number(id)}`), tmdb(`/person/${Number(id)}/movie_credits`)])
  const parts = new Map()
  const add = (name, m) => { if (!parts.has(name)) parts.set(name, new Map()); parts.get(name).set(m.id, m) }
  for (const m of c.cast) if (real(m) && !AS_SELF.test(m.character ?? '')) add('Acting', m)
  for (const m of c.crew) if (real(m) && !/thanks/i.test(m.job)) add(m.department === 'Directing' && m.job !== 'Director' ? 'Other crew' : PARTS[m.department] ?? 'Other crew', m)
  const main = PARTS[p.known_for_department]
  const list = [...parts].map(([name, films]) => ({ name, films: [...films.values()].sort((a, b) => b.vote_count - a.vote_count).map(m => ({ ...card(m), date: m.release_date ?? '' })) }))
    .sort((a, b) => (b.name === main) - (a.name === main) || (a.name === 'Other crew') - (b.name === 'Other crew') || b.films.length - a.films.length)
  return { name: p.name, parts: list, total: new Set(list.flatMap(x => x.films.map(m => m.id))).size, films: list[0]?.films ?? [] }
}

const plain = s => s.normalize('NFD').replace(/[^\p{L}\p{N} ]/gu, '').toLowerCase().trim().split(/\s+/).filter(Boolean)

// Typing someone's name should show their films, not documentaries about them, even if it's one name like Zendaya or
// Nolan. It only counts as a name if the person is much better known than any movie by that title, so Heat is still Heat.
function whoTheyMean(q, films, people) {
  const words = plain(q)
  if (!words.length || words.join('').length < 3) return null
  const votes = p => Math.max(0, ...(p.known_for ?? []).filter(k => k.media_type === 'movie').map(k => k.vote_count))
  if (!films.length) return people.find(p => votes(p) > 0) ?? null
  // The last word may still be being typed, so "zend" finds Zendaya.
  const last = words.at(-1)
  const has = list => words.every(w => list.includes(w) || (w === last && w.length > 3 && list.some(x => x.startsWith(w))))
  const titles = films.map(m => ({ words: plain(m.title).filter((w, i) => i || w !== 'the'), votes: m.vote_count }))
  // A movie called exactly this. Annie means the movie and not someone's first name, but Spielberg still means Spielberg.
  const exact = Math.max(0, ...titles.filter(t => t.words.join(' ') === words.join(' ')).map(t => t.votes))
  const titled = Math.max(0, ...titles.map(t => !has(t.words) ? 0 : t.words.join(' ').startsWith(words.join(' ')) ? t.votes : t.votes / 2))
  return people.slice(0, 5).find(p => {
    const name = plain(p.name)
    if (exact >= 300 && !(name.at(-1) === last && votes(p) >= exact * 5)) return false
    if (name.join(' ') === words.join(' ') && words.length > 1) return votes(p) > 0 && (titled < 50 || votes(p) >= titled)
    return has(name) && votes(p) >= 500 && votes(p) >= titled * 3
  }) ?? null
}

export async function search(q, page = 1) {
  const [films, people] = await Promise.all([
    tmdb('/search/movie', { query: q, include_adult: 'false', page }, HOURS),
    page === 1 ? tmdb('/search/person', { query: q, include_adult: 'false' }, HOURS) : { results: [] },
  ])
  const top = whoTheyMean(q, films.results, people.results)
  return {
    lead: top ? { id: top.id, ...(await person(top.id)) } : null,
    films: films.results.filter(real).map(card),
    more: films.page < films.total_pages,
    people: [...(top ? [top] : []), ...people.results.filter(p => p !== top)].filter(p => p.known_for?.some(k => k.media_type === 'movie')).slice(0, 4)
      .map(p => ({ id: p.id, name: p.name, known: p.known_for_department, photo: p.profile_path })),
  }
}

export async function similar(id) {
  const r = await tmdb(`/movie/${Number(id)}/recommendations`)
  return r.results.filter(m => m.poster_path).slice(0, 10).map(card)
}

// Films TMDB says go with the ones they loved, each pointing back to the film that led there.
async function nearby(ids) {
  const near = new Map()
  const lists = await Promise.allSettled(ids.slice(0, 8).map(id => tmdb(`/movie/${id}/recommendations`, {}, 24 * HOURS)))
  lists.forEach((r, i) => { if (r.status === 'fulfilled') for (const m of r.value.results) if (!near.has(m.id)) near.set(m.id, Number(ids[i])) })
  return near
}

// Movie night. The choosing is in night.js.
export async function night({ where, loved, ...wants }) {
  const near = await nearby(loved)
  if (where !== 'theater') return choose({ ...wants, near })
  const { now, back } = await theaters()
  const films = (await Promise.allSettled([...now, ...back].map(m => details(m.id)))).flatMap(r => r.status === 'fulfilled' ? [r.value] : []).map(m => ({
    id: m.id, t: m.title, d: m.release_date, p: m.poster_path, b: m.backdrop_path, r: m.runtime, v: m.vote_count, s: Math.round(m.vote_average * 10) / 10,
    g: m.genres.map(g => g.id), k: tagsOf(m.keywords?.keywords), by: crew(m, 'Director').map(c => c.name), l: m.original_language,
    c: m.release_dates?.results.find(r => r.iso_3166_1 === 'US')?.release_dates.find(r => r.certification)?.certification ?? '',
  }))
  // Era and how well known a film is only make sense for the whole of film history.
  return choose({ ...wants, near, films, home: false, era: 'any', known: 'mix' })
}

// Where a film is streaming in the US. TMDB gets this from JustWatch, which has to be credited wherever it shows.
export async function watch(id) {
  const us = (await tmdb(`/movie/${Number(id)}/watch/providers`, {}, 24 * HOURS)).results?.US ?? {}
  const plain = n => n.replace(/ (Standard|Basic)? ?with Ads$| (Amazon|Apple TV|Roku Premium) Channel ?$/i, '').replace(/ (Premium|Essential)( Plus)?$/i, '').trim()
  const streaming = [...new Map([...(us.flatrate ?? []), ...(us.free ?? []), ...(us.ads ?? [])].map(p => [plain(p.provider_name), { name: plain(p.provider_name), logo: p.logo_path }])).values()].slice(0, 3)
  return { streaming, rent: !!(us.rent?.length || us.buy?.length) }
}

const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1])

// Well-known films in the genres someone likes.
export async function genre({ ids, count = 24 }) {
  const list = await discover({ sort_by: 'vote_count.desc', 'vote_count.gte': 1500, ...(ids.length ? { with_genres: ids.join('|') } : {}) }, 2)
  return list.slice(0, count).map(card)
}

// The endless part of Home, 20 films at a time from the best known down. Ends when a genre runs out.
export async function more({ ids, page }) {
  const r = await tmdb('/discover/movie', { include_adult: 'false', sort_by: 'vote_count.desc', 'vote_count.gte': 150, 'vote_average.gte': 6, page, ...(ids.length ? { with_genres: ids.join('|') } : {}) }, 24 * HOURS)
  return r.results.filter(m => m.poster_path).map(card)
}

const COMMON = new Set('a an and are at be by for from in is of on or the to with you your'.split(' '))
const words = s => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w && !COMMON.has(w))
const names = people => people.map(p => p.name).join(' and ')
const pickSome = (list, n) => shuffle([...new Set(list)]).slice(0, n)

// Each maker returns a question, its right answer and three wrong ones, or null if this film can't be used.
// Everything comes from TMDB's credits and dates, so the answers are facts and not written by hand.
const crewQuestion = (kind, ask, ...jobs) => async (m, others) => {
  const right = names(crew(m, ...jobs))
  const wrong = pickSome(others.map(o => names(crew(o, ...jobs))).filter(n => n && n !== right), 3)
  return right && wrong.length === 3 ? { key: `${kind}-${m.id}`, ask: ask(`${m.title} (${m.release_date.slice(0, 4)})`), right, wrong } : null
}

const MAKERS = [
  crewQuestion('dir', t => `Who directed ${t}?`, 'Director'),
  crewQuestion('shot', t => `Who was the cinematographer on ${t}?`, 'Director of Photography'),
  crewQuestion('score', t => `Who composed the music for ${t}?`, 'Original Music Composer'),
  // Who played this character? Wrong answers are from the same cast.
  async m => {
    const cast = (m.credits?.cast ?? []).slice(0, 9)
    const role = shuffle(cast.slice(0, 5)).find(c => c.character && !/voice|self|uncredited|narrator|\//i.test(c.character) && !words(m.title).some(w => words(c.character).includes(w)))
    if (!role) return null
    const wrong = pickSome(cast.filter(c => c.id !== role.id && c.gender === role.gender).map(c => c.name), 3)
    return wrong.length === 3 ? { key: `role-${m.id}-${role.id}`, ask: `Who played ${role.character} in ${m.title} (${m.release_date.slice(0, 4)})?`, right: role.name, wrong } : null
  },
  // Which came out first?
  async (m, others) => {
    const later = others.filter(o => Number(o.release_date?.slice(0, 4)) > Number(m.release_date?.slice(0, 4)))
    const wrong = pickSome(later.map(o => o.title), 3)
    return wrong.length === 3 ? { key: `first-${m.id}`, ask: 'Which of these came out first?', right: m.title, wrong, hide: true } : null
  },
  async (m, others) => {
    const line = words(m.tagline ?? '')
    // Skip taglines that give the title away.
    if (!line.length || words(m.title).some(w => line.some(l => l === w || (w.length > 3 && l.includes(w))))) return null
    return { key: `tag-${m.id}`, ask: 'Which movie used this tagline?', line: m.tagline, right: m.title, wrong: pickSome(others.map(o => o.title), 3), hide: true }
  },
]

export async function quiz({ ids = [] } = {}) {
  const page = 1 + Math.floor(Math.random() * (ids.length ? 8 : 20))
  const { results } = await tmdb('/discover/movie', {
    sort_by: 'vote_count.desc', with_original_language: 'en', include_adult: 'false', page, 'vote_count.gte': 500,
    ...(ids.length ? { with_genres: ids.join('|') } : {}),
  }, 24 * HOURS)
  const pool = (await Promise.allSettled(shuffle(results).slice(0, 8).map(m => details(m.id)))).flatMap(r => r.status === 'fulfilled' ? [r.value] : [])
  for (const m of pool) {
    for (const make of shuffle(MAKERS)) {
      const q = await make(m, pool.filter(o => o.id !== m.id))
      if (!q || q.wrong.length < 3) continue
      const { right, wrong, hide, ...rest } = q
      const film = card(m)
      return { ...rest, answer: right, choices: shuffle([right, ...wrong]), film, still: hide ? null : m.backdrop_path }
    }
  }
  throw new Error('No question found')
}
