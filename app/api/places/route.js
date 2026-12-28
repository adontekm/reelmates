import { theaters } from '@/lib/server/places'

const coord = (value, max) => (value !== null && value !== '' && Math.abs(Number(value)) <= max ? Number(value) : null)

export async function GET(request) {
  const params = new URL(request.url).searchParams
  const q = (params.get('q') ?? '').trim().slice(0, 100)
  const lat = coord(params.get('lat'), 90), lon = coord(params.get('lon'), 180)
  if (!q && (lat === null || lon === null)) return Response.json({ error: 'Type a city, ZIP code or theater.' }, { status: 400 })
  try {
    const found = await theaters({ q, lat, lon })
    if (!found) return Response.json({ error: 'We couldn’t find that place. Try a city and state, or a ZIP code.' }, { status: 404 })
    return Response.json(found)
  } catch (e) {
    console.error('Theater search:', e.message)
    return Response.json({ error: 'Theater search isn’t answering right now. Try again in a minute.' }, { status: 502 })
  }
}
