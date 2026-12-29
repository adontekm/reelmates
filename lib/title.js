// The title on someone's pass. It comes from what they've been rating lately and changes on the first of every month.
import { HABITS, KINDS } from './titles'

const WATCHED = 3 // tickets needed before a title is earned
const MONTHS = 3 // this month and the two before it


export const monthNow = (now = new Date()) => now.toLocaleDateString('en-US', { month: 'long' })
// Their tickets from this month and the two before it.
export function lately(reviews, now = new Date()) {
  const from = new Date(now.getFullYear(), now.getMonth() - MONTHS + 1, 1)
  return reviews.filter(r => new Date(r.created_at) >= from).slice(0, 60)
}

// How they watch: [title list, how much it counts, why].
function habits(recent) {
  const n = recent.length, average = recent.reduce((sum, r) => sum + r.rating, 0) / n
  const again = recent.filter(r => r.rewatch).length
  const home = recent.filter(r => r.seen_format === 'At home').length, out = recent.filter(r => r.seen_format && r.seen_format !== 'At home').length
  return [
    again >= WATCHED && again >= n / 2 && ['rewatch', again * 1.6, `${again} of ${n} lately were rewatches.`],
    n >= 5 && average <= 2.4 && ['harsh', n * 1.4, `${average.toFixed(1)} stars on average lately.`],
    n >= 5 && average >= 4.6 && ['kind', n * 0.9, `${average.toFixed(1)} stars on average lately.`],
    out >= 4 && out >= n * 0.6 && ['theater', out * 0.7, `${out} of ${n} lately were in a theater.`],
    home >= 4 && home >= n * 0.6 && ['home', home * 0.6, `${home} of ${n} lately were at home.`],
    n >= 25 && ['lots', n * 0.6, `${n} movies in three months.`],
  ].filter(Boolean).map(([key, score, why]) => ({ names: HABITS[key], score, why }))
}

// `films` maps a movie's id to its genres and tags. It looks random, but everyone who opens the same page in the same
// month sees the same title, and next month brings another one.
export function titleOf(recent, films, username, now = new Date()) {
  if (recent.length < WATCHED) return { name: 'Fresh Face', why: null, need: WATCHED - recent.length }
  const seed = [...username].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7) % 9973 + now.getFullYear() * 12 + now.getMonth()
  const kinds = KINDS.map(([is, label, weight, names]) => {
    const count = recent.filter(r => films[r.tmdb_id]?.g.includes(is) || films[r.tmdb_id]?.k.includes(is)).length
    return { names, score: count >= 2 ? count * weight : 0, why: `${count} of ${recent.length} lately were ${label}.` }
  })
  const all = [...kinds, ...habits(recent)].filter(k => k.score).sort((a, b) => b.score - a.score)
  // Anything close to their top kind can win, so people who like the same things don't all match.
  const close = all.filter(k => k.score >= all[0].score * 0.6).slice(0, 5)
  const won = close.length ? close[seed % close.length] : { names: HABITS.mix, why: 'A bit of everything lately.' }
  const names = won.names.split(', ')
  return { name: names[Math.floor(seed / (close.length || 1)) % names.length], why: won.why }
}
