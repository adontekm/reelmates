// Server only. Real showtimes from Google, through SerpApi. Off until SERPAPI_KEY is in .env.local.
// One search covers every movie at a theater, and answers are kept half a day, because each search costs money.
const KEY = process.env.SERPAPI_KEY
export const showtimesOn = !!KEY

const iso = d => d.toISOString().slice(0, 10)
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/\(.*?\)|\b(the )?(imax|dolby|3d|2d)( cinema| experience| 2d| 3d)*\b|\b(dubbed|subbed|re-?release)\b|\b\d+th anniversary\b/g, ' ')
  .replace(/&/g, 'and').replace(/[^\p{L}\p{N}]/gu, '')

// "Nov 8" has no year, so use whichever year puts it closest to when the search ran.
function dayOf({ date, day }, i, ran) {
  if (/^[A-Z][a-z]{2,8} \d{1,2}$/.test(date ?? '')) {
    const options = [-1, 0, 1].map(n => new Date(`${date}, ${ran.getUTCFullYear() + n} 12:00 UTC`)).filter(d => !isNaN(d))
    if (options.length) return iso(options.sort((a, b) => Math.abs(a - ran) - Math.abs(b - ran))[0])
  }
  return iso(new Date(+ran + (day === 'Today' ? 0 : i) * 864e5))
}

// "1:50" next to "4:30pm" means 1:50pm, so a missing am or pm comes from the next time that has one.
function clock(times) {
  let half = 'pm'
  return times.toReversed().map(t => {
    const m = t.match(/^(\d{1,2}):(\d{2})\s*([ap])?/i)
    if (!m) return null
    if (m[3]) half = `${m[3].toLowerCase()}m`
    return `${String(Number(m[1]) % 12 + (half === 'pm' ? 12 : 0)).padStart(2, '0')}:${m[2]}`
  }).reverse().filter(Boolean)
}

export function parse(data, title, theater) {
  const base = new Date(data.search_metadata?.created_at?.replace(' UTC', 'Z').replace(' ', 'T') ?? Date.now())
  const ran = new Date(`${(isNaN(base) ? new Date() : base).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' })}T12:00Z`)
  const film = plain(title)
  const days = new Map()
  for (const [i, d] of (data.showtimes ?? []).entries()) {
    // Google groups by movie when asked about a theater, and by theater when asked about a movie.
    const hits = d.movies?.filter(m => plain(m.name ?? '') === film) ?? d.theaters?.filter(t => plain(t.name ?? '') === plain(theater)) ?? []
    const day = dayOf(d, i, ran)
    for (const s of hits.flatMap(h => h.showing ?? [])) for (const time of clock([s.time ?? []].flat())) {
      // A 12:10am show listed under Friday is really early Saturday.
      const date = time < '04:00' ? iso(new Date(+new Date(`${day}T12:00Z`) + 864e5)) : day
      const type = s.type && s.type !== 'Standard' ? s.type : ''
      if (!days.has(date)) days.set(date, new Map())
      days.get(date).set(`${time}${type}`, { time, type })
    }
  }
  return [...days].map(([date, times]) => ({ date, times: [...times.values()].sort((a, b) => a.time.localeCompare(b.time)) })).sort((a, b) => a.date.localeCompare(b.date))
}

export async function showtimes({ title, theater, address }) {
  const query = new URLSearchParams({ engine: 'google', q: `${theater} ${address} showtimes`.replace(/\s+/g, ' '), hl: 'en', gl: 'us', api_key: KEY })
  const res = await fetch(`https://serpapi.com/search.json?${query}`, { next: { revalidate: 12 * 3600 }, signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error(`answered ${res.status}`)
  return parse(await res.json(), title, theater)
}
