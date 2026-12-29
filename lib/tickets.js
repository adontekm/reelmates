// What a ticket shows besides the title and stars. The date is the day it was rated.
export function ticketFacts(r) {
  const d = new Date(r.created_at)
  const how = { 'Regular theater': 'In a theater' }[r.seen_format] ?? r.seen_format ?? ''
  return { day: d.getDate(), month: d.toLocaleDateString('en-US', { month: 'short' }), year: d.getFullYear(), how: [how, r.rewatch && 'Rewatch'].filter(Boolean).join(', ') }
}

// Yearly tiers. They start over on January 1. Only the first few tickets in a day count, so catching up on
// years of old movies in one night doesn't jump anyone to the top.
const TIERS = [[1, 'Matinee'], [10, 'Double Feature'], [25, 'Season Pass'], [50, 'Opening Night'], [100, 'Front Row'], [200, 'Back Row']]
export const PER_DAY = 3
export function tierOf(reviews, year = new Date().getFullYear()) {
  const days = {}
  for (const r of reviews) {
    const d = new Date(r.created_at)
    if (d.getFullYear() === year) days[d.toDateString()] = (days[d.toDateString()] ?? 0) + 1
  }
  const count = Object.values(days).reduce((sum, n) => sum + Math.min(n, PER_DAY), 0)
  const at = TIERS.findLastIndex(t => count >= t[0])
  const next = TIERS[at + 1]
  return { year, count, name: TIERS[at]?.[1] ?? null, next: next && { name: next[1], in: next[0] - count, from: count / next[0] } }
}
