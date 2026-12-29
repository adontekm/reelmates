import { supabase } from './supabase'
import { REVIEW, latest, run } from './db'
import { api, fromRow } from './movies'
import { genreIds } from './taste'

// The part of Home that never ends. It comes in blocks of 24 squares, the same size as the wall above it, so every
// row is full on a computer. One film takes four squares, a review or ticket takes two, everything else takes one.
const SQUARES = 24
const REVIEWS = 40 // how many to ask for at a time

// Kept while the site is open, so going to a movie and back lands you where you were.
const stores = new Map()
export function feedFor(key) {
  if (!stores.has(key)) stores.set(key, { blocks: [], reviews: [], films: [], usedReviews: new Set(), usedFilms: new Set(), page: 1, before: null, started: false, moreReviews: true, moreFilms: true })
  return stores.get(key)
}

const next = (list, test) => { const i = list.findIndex(test); return i < 0 ? null : list.splice(i, 1)[0] }

// Films close to the ones they love come first, then well-known ones in their genres.
async function start(s, { user, favorites }) {
  const mine = user ? await run(supabase.from('reviews').select('tmdb_id, movie_title, poster_path, rating').eq('author_id', user.id).order('created_at', { ascending: false }).limit(1000)) : []
  for (const id of [...mine.map(r => r.tmdb_id), ...favorites.map(f => f.id)]) s.usedFilms.add(id)
  const loved = [...favorites, ...mine.filter(r => r.rating >= 4).map(fromRow)]
  const seeds = [...new Map(loved.map(m => [m.id, m])).values()].slice(0, 5)
  const lists = await Promise.all(seeds.map(m => api('similar', { id: m.id }).catch(() => [])))
  for (let i = 0; i < 10; i++) for (const l of lists) if (l[i]) s.films.push(l[i])
  s.started = true
}

async function fill(s, { user, taste, hidden }) {
  const jobs = []
  if (s.reviews.length < 12 && s.moreReviews) {
    let q = supabase.from('reviews').select(REVIEW).order('created_at', { ascending: false }).limit(REVIEWS)
    if (s.before) q = q.lt('created_at', s.before)
    jobs.push(run(q).then(rows => {
      s.moreReviews = rows.length === REVIEWS
      if (rows.length) s.before = rows.at(-1).created_at
      s.reviews.push(...latest(rows).filter(r => r.author_id !== user?.id && !hidden.includes(r.author_id)))
    }))
  }
  if (s.films.length < 40 && s.moreFilms) {
    jobs.push(api('more', { ids: genreIds(taste), page: s.page }).then(films => {
      s.moreFilms = films.length > 0
      s.page += 1
      // Mix these in with what's left, so it isn't all one kind and then all the other.
      s.films = s.films.flatMap((m, i) => (films[i] ? [m, films[i]] : [m])).concat(films.slice(s.films.length))
    }))
  }
  await Promise.all(jobs)
}

// Adds one block. `ctx` has who they are, what they like, and whose notes they can see.
export async function addBlock(s, ctx) {
  if (!s.started) await start(s, ctx)
  await fill(s, ctx)
  const fresh = r => !s.usedReviews.has(r.id) && !ctx.shown.includes(r.id)
  const friend = r => ctx.follows.includes(r.author_id)
  const take = test => { const r = next(s.reviews, x => fresh(x) && test(x)); if (r) s.usedReviews.add(r.id); return r }

  const note = take(r => friend(r) && r.note && !ctx.reported.includes(r.id))
  if (note) s.usedFilms.add(note.tmdb_id)
  const wide = [
    ['review', take(r => r.said && friend(r)) ?? take(r => r.said)],
    ['ticket', take(r => friend(r) && !r.said)],
    ['review', take(r => r.said)],
    ['ticket', take(r => friend(r) && !r.said)],
  ].filter(([, r]) => r)

  const films = []
  const want = SQUARES - 4 - wide.length * 2 - (note ? 1 : 0) + 1
  while (films.length < want) {
    const m = next(s.films, x => !s.usedFilms.has(x.id) && !ctx.onWall.includes(x.id))
    if (!m) {
      if (!s.moreFilms) break
      s.films = []
      await fill(s, ctx)
      continue
    }
    s.usedFilms.add(m.id)
    films.push(m)
  }
  if (!films.length && !wide.length && !note) return false
  s.blocks.push({ id: s.blocks.length, films, wide, note })
  return true
}

// Remembers a like, so it's still there after going to a movie and back.
export const keepLikes = (review, likes) => { review.likes = likes }
