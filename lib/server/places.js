// Server only. Finds real movie theaters with OpenStreetMap, which is free but asks apps to go easy:
// answers are kept for a day or more, and places are only looked up when someone presses Find.
const DAY = 86400
const MILES = 25
const HEADERS = { 'user-agent': 'movie-outing-app/1.0', 'accept-language': 'en' }

async function get(url, revalidate) {
  const res = await fetch(url, { headers: HEADERS, next: { revalidate }, signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`)
  return res.json()
}

function miles(a, b) {
  const rad = d => d * Math.PI / 180
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2
  return 3959 * 2 * Math.asin(Math.sqrt(h))
}

const website = tags => {
  const url = tags.website ?? tags['contact:website']
  return /^https?:\/\//.test(url ?? '') ? url : null
}

// Some AMCs are only called "AMC" on the map. Their web address has the full name.
function fullName(name, site) {
  const slug = site?.match(/amctheatres\.com\/movie-theatres\/[^/]+\/(amc-[a-z0-9-]+)/)?.[1]
  if (!slug || !/^amc( dine-?in| theat\w+)?$/i.test(name)) return name
  return slug.split('-').map(w => (w === 'amc' ? 'AMC' : w[0].toUpperCase() + w.slice(1))).join(' ')
}

// Takes a city, ZIP or theater name, or a rough location. Returns null when the place can't be found.
export async function theaters({ q, lat, lon }) {
  let spot = { lat, lon }, near = 'you'
  if (q) {
    const params = new URLSearchParams({ q, format: 'jsonv2', limit: 1, countrycodes: 'us' })
    const [hit] = await get(`https://nominatim.openstreetmap.org/search?${params}`, 30 * DAY)
    if (!hit) return null
    // Two decimals is about half a mile, and lets nearby searches share a saved answer.
    spot = { lat: Number(hit.lat), lon: Number(hit.lon) }
    near = hit.name || q
  }
  const query = `[out:json][timeout:15];nwr[amenity=cinema][name](around:${Math.round(MILES * 1609)},${spot.lat.toFixed(2)},${spot.lon.toFixed(2)});out center tags;`
  const { elements } = await get(`https://overpass-api.de/api/interpreter?${new URLSearchParams({ data: query })}`, DAY)
  const found = elements
    .filter(({ tags: t }) => !t.disused && !t.abandoned && !/adult|porn/i.test(`${t['cinema:type']} ${t.name} ${t.genre}`))
    .map(e => {
      const t = e.tags, at = e.center ?? e
      const street = [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ')
      return { id: `${e.type}${e.id}`, name: fullName(t.name, website(t)), address: [street, t['addr:city']].filter(Boolean).join(', '), city: t['addr:city'] || (near === 'you' || /\d/.test(near) ? '' : near), site: website(t), miles: miles(spot, at), at }
    })
    .sort((a, b) => a.miles - b.miles)
  // The same theater is sometimes on the map twice, as a building and a pin.
  const list = found.filter((a, i) => !found.slice(0, i).some(b => b.name === a.name && miles(a.at, b.at) < .3))
  return { near, theaters: list.slice(0, 40).map(({ at, ...t }) => ({ ...t, miles: Math.round(t.miles * 10) / 10 })) }
}
