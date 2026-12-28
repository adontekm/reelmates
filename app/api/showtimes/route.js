import { showtimes, showtimesOn } from '@/lib/server/showtimes'

// Each new search costs money, so only signed-in people can start one.
async function signedIn(request) {
  const token = request.headers.get('authorization')
  if (!token) return false
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL.trim()}/auth/v1/user`, { headers: { authorization: token, apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY.trim() }, cache: 'no-store' })
  return res.ok && !!(await res.json()).id
}

export async function GET(request) {
  if (!showtimesOn) return Response.json({ days: [] })
  const params = new URL(request.url).searchParams
  const [title, theater, address] = ['title', 'theater', 'address'].map(k => (params.get(k) ?? '').trim().slice(0, 120))
  if (!title || !theater) return Response.json({ error: 'Missing a movie or theater' }, { status: 400 })
  try {
    if (!await signedIn(request)) return Response.json({ error: 'Log in first' }, { status: 401 })
    return Response.json({ days: await showtimes({ title, theater, address }) })
  } catch (e) {
    console.error('Showtimes:', e.message)
    return Response.json({ error: 'Showtimes are unavailable right now.' }, { status: 502 })
  }
}
