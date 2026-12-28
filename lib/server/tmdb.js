// Server only. Never import this from a client component: it reads the TMDB key.
const KEY = process.env.TMDB_API_KEY || process.env.NEXT_PUBLIC_TMDB_API_KEY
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

const details = id => tmdb(`/movie/${Number(id)}`, { append_to_response: 'credits,release_dates' })

export async function movie(id) {
  const m = await details(id)
  return {
    ...card(m), ...status(m),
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

export async function person(id) {
  const [p, c] = await Promise.all([tmdb(`/person/${Number(id)}`), tmdb(`/person/${Number(id)}/movie_credits`)])
  const jobs = ['Director', 'Director of Photography', 'Original Music Composer', 'Screenplay', 'Writer']
  const made = c.crew.filter(m => jobs.includes(m.job))
  const films = new Map((made.length ? made : c.cast).filter(m => m.poster_path).map(m => [m.id, m]))
  return { name: p.name, films: [...films.values()].sort((a, b) => b.vote_count - a.vote_count).slice(0, 40).map(card) }
}

export async function search(q) {
  const [films, people] = await Promise.all([
    tmdb('/search/movie', { query: q, include_adult: 'false' }, HOURS),
    tmdb('/search/person', { query: q, include_adult: 'false' }, HOURS),
  ])
  // Typing someone's name should show their films, not documentaries about them.
  const plain = s => s.normalize('NFD').replace(/[^\p{L}\p{N} ]/gu, '').toLowerCase().trim()
  const top = people.results[0]
  const named = top && q.trim().includes(' ') && plain(top.name).startsWith(plain(q)) && top.known_for?.some(k => k.media_type === 'movie')
  return {
    lead: named ? { id: top.id, ...(await person(top.id)) } : null,
    films: films.results.filter(m => m.poster_path).slice(0, 20).map(card),
    people: people.results.filter(p => p.known_for?.some(k => k.media_type === 'movie')).slice(0, 4)
      .map(p => ({ id: p.id, name: p.name, known: p.known_for_department, photo: p.profile_path })),
  }
}

export async function similar(id) {
  const r = await tmdb(`/movie/${Number(id)}/recommendations`)
  return r.results.filter(m => m.poster_path).slice(0, 10).map(card)
}

const MOODS = {
  laughs: { ids: '35', names: ['Comedy'] },
  scares: { ids: '27', names: ['Horror'] },
  big: { ids: '28|12|878', names: ['Action', 'Adventure', 'Science Fiction'] },
  crime: { ids: '80', names: ['Crime'] },
  feel: { ids: '18|10749', names: ['Drama', 'Romance'] },
  light: { ids: '16|10751', names: ['Animation', 'Family'] },
}

export async function night({ where, moods, max }) {
  const picked = moods.map(m => MOODS[m]).filter(Boolean)
  if (where === 'theater') {
    const { now, back } = await theaters()
    const names = picked.flatMap(m => m.names)
    return [...now, ...back].filter(m => (!names.length || m.genres.some(g => names.includes(g))) && (!max || (m.runtime > 0 && m.runtime <= max)))
  }
  const params = { sort_by: 'vote_count.desc', 'vote_count.gte': 800, 'vote_average.gte': 6.7, 'primary_release_date.lte': day(-90) }
  if (picked.length) params.with_genres = picked.map(m => m.ids).join('|')
  if (max) params['with_runtime.lte'] = max
  return (await discover(params, 4)).map(card)
}

const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1])

// Well-known films in the genres someone likes.
export async function genre({ ids, count = 24 }) {
  const list = await discover({ sort_by: 'vote_count.desc', 'vote_count.gte': 1500, ...(ids.length ? { with_genres: ids.join('|') } : {}) }, 2)
  return list.slice(0, count).map(card)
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
