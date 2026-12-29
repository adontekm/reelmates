// Server only. How Movie night chooses. Every mood has to fit, then better films and films close to their taste go first.
import list from './films.json'
import { GENRE_NAMES, MOODS } from './moods'

// The genres and tags of films in our guide, for the monthly title. Ones we don't have are left out.
let byId
export function filmKinds(ids) {
  byId ??= new Map(list.map(f => [f.id, f]))
  return Object.fromEntries(ids.filter(id => byId.has(id)).map(id => [id, { g: byId.get(id).g, k: byId.get(id).k }]))
}

const HOME_DAYS = 100 // about how long a new film takes to reach home
const clamp = n => Math.max(0, Math.min(1, n))

// 0 means it doesn't suit the mood at all. `others` are the other moods picked, so a mood never marks a film down for
// something another one asked for. `loose` lets in films the mood would normally rule out, like a family film that's spooky.
export function fit(film, name, others = [], loose = false) {
  const mood = MOODS[name]
  if (mood.need && !mood.need.some(g => film.g.includes(g))) return 0
  const wanted = g => others.some(o => MOODS[o].need?.includes(g) || MOODS[o].genres[g])
  if (mood.heavy?.some(t => film.k.includes(t)) || mood.rated?.includes(film.c) || (!loose && mood.avoid.some(g => film.g.includes(g)))) return 0
  const genre = Math.max(0, ...film.g.map(g => mood.genres[g] ?? 0))
  const tags = film.k.map(t => mood.tags[t] ?? 0).filter(Boolean).sort((a, b) => b - a)
  const base = Math.max(genre, tags[0] ?? 0)
  if (!base) return 0
  // A second matching tag means the film is really about this, not just touching on it.
  const more = (tags.length > 1 ? 0.1 : 0) + (tags.length && genre ? 0.05 : 0) + (film.k.includes(mood.tone) ? 0.12 : 0)
  const less = film.g.reduce((sum, g) => sum + (wanted(g) ? 0 : mood.cool[g] ?? 0), 0) + (mood.off?.some(t => film.k.includes(t) && !others.some(o => MOODS[o].tags[t])) ? 0.3 : 0)
  return Math.max(0.05, Math.min(1.15, base + more) - less)
}

// A few hundred good votes count for more than a perfect score from a handful of people.
const quality = f => clamp(((f.v * f.s + 600 * 6.4) / (f.v + 600) - 5.9) / 2.2)
const fame = f => clamp(Math.log10(f.v / 100) / 2.5)
const KNOWN = { mix: () => true, known: f => f.v >= 4000, gems: f => f.v < 2000 && f.s >= 6.9 }
const ERAS = { any: () => true, new: y => y >= new Date().getFullYear() - 6, '00s': y => y >= 2000 && y < 2015, '90s': y => y >= 1980 && y < 2000, old: y => y < 1980 }

// `near` maps a film id to the film they loved that led there. `taste` is a list of TMDB genre ids.
export function choose({ films = list, moods, max = 0, era = 'any', known = 'mix', near = new Map(), taste = [], count = 140, home = true }) {
  const names = moods.filter(m => Object.hasOwn(MOODS, m)).slice(0, 3)
  const out = home ? new Date(Date.now() - HOME_DAYS * 864e5).toISOString().slice(0, 10) : '9999'
  const open = films.filter(f => f.d <= out && (!max || (f.r > 0 && f.r <= max)) && (Object.hasOwn(ERAS, era) ? ERAS[era] : ERAS.any)(Number(f.d.slice(0, 4))) && (Object.hasOwn(KNOWN, known) ? KNOWN[known] : KNOWN.mix)(f))
  const score = (f, suits) => suits * 1.7 + quality(f) * 0.6 + fame(f) * (known === 'gems' ? 0 : 0.3) + (near.has(f.id) ? 0.22 : 0) + (taste.some(g => f.g.includes(g)) ? 0.08 : 0) - (f.l !== 'en' && known !== 'gems' ? 0.12 : 0) - (era === 'any' && known !== 'gems' && f.d < '1970' ? 0.18 : 0)
  const rank = loose => open.map(f => {
    const fits = names.map(m => fit(f, m, names.filter(x => x !== m), loose))
    // The weakest match counts most, so "action and a heist" isn't just any big action film.
    const suits = !names.length ? (f.k.includes('Holocaust') || f.k.includes('Tearjerker') ? 0.3 : 0.5) : // nobody asked to cry
      Math.min(...fits) * 0.65 + fits.reduce((a, b) => a + b, 0) / fits.length * 0.35
    return { f, every: fits.every(Boolean), some: fits.filter(Boolean).length, score: score(f, suits) }
  })
  let hits = rank(false).filter(x => x.every)
  // Some pairs pull against each other, like light and scary. Films that do both anyway are just what they're after.
  if (names.length > 1 && hits.length < 24) {
    const have = new Set(hits.map(x => x.f.id))
    hits = [...hits, ...rank(true).filter(x => x.every && !have.has(x.f.id)).map(x => ({ ...x, score: x.score - 0.2 }))]
  }
  const exact = hits.length > 0
  // Nothing suits every mood. Show what suits the most of them and say so.
  if (!exact) hits = rank(true).filter(x => x.some).map(x => ({ ...x, score: x.some * 3 + x.score }))
  hits.sort((a, b) => b.score - a.score)
  const seen = new Map()
  // One or two from a series is plenty, and the rest go to the back.
  const spread = hits.map(x => { const n = x.f.set ? (seen.get(x.f.set) ?? 0) : 0; if (x.f.set) seen.set(x.f.set, n + 1); return { ...x, score: x.score - n * 0.3 } }).sort((a, b) => b.score - a.score)
  return { exact, total: hits.length, films: spread.slice(0, count).map(x => describe(x.f, names, x.score, near.get(x.f.id))) }
}

// Telling people there's a twist, or that someone dies, would spoil it.
const HUSH = new Set(['Split personality', 'Big twist', 'Loss'])

function describe(f, names, score, because) {
  const tags = f.k.filter(t => t[0] !== '~' && !HUSH.has(t))
  const wanted = names.flatMap(m => Object.keys(MOODS[m].tags))
  const why = [...tags.filter(t => wanted.includes(t)), ...f.g.filter(g => names.some(m => MOODS[m].genres[g])).map(g => GENRE_NAMES[g]), ...(names.length ? [] : tags.slice(0, 2))]
  if (why.length < 2) why.push(...f.g.map(g => GENRE_NAMES[g]))
  return { id: f.id, title: f.t, year: f.d.slice(0, 4), poster: f.p, backdrop: f.b, runtime: f.r, by: f.by, age: f.c, stars: f.s, why: [...new Set(why.filter(Boolean))].slice(0, 4), because, score: Math.round(score * 1000) / 1000 }
}
