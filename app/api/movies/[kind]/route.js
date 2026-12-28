import * as tmdb from '@/lib/server/tmdb'

const ids = q => (q.get('ids') ?? '').split(',').filter(x => /^\d+$/.test(x)).slice(0, 15)

const kinds = {
  theaters: () => tmdb.theaters(),
  movie: q => tmdb.movie(q.get('id')),
  person: q => tmdb.person(q.get('id')),
  similar: q => tmdb.similar(q.get('id')),
  search: q => tmdb.search((q.get('q') ?? '').slice(0, 100)),
  quiz: q => tmdb.quiz({ ids: ids(q) }),
  genre: q => tmdb.genre({ ids: ids(q) }),
  night: q => tmdb.night({
    where: q.get('where'),
    moods: (q.get('moods') ?? '').split(',').filter(Boolean),
    max: Number(q.get('max')) || 0,
  }),
}

export async function GET(request, { params }) {
  const { kind } = await params
  const q = new URL(request.url).searchParams
  if (!Object.hasOwn(kinds, kind)) return Response.json({ error: 'Not found' }, { status: 404 })
  if (['movie', 'person', 'similar'].includes(kind) && !/^\d+$/.test(q.get('id') ?? '')) return Response.json({ error: 'Bad id' }, { status: 400 })
  if (kind === 'search' && !q.get('q')?.trim()) return Response.json({ lead: null, films: [], people: [] })
  try {
    return Response.json(await kinds[kind](q))
  } catch (e) {
    console.error(e.message)
    return Response.json({ error: 'Movie data is unavailable right now. Try again in a moment.' }, { status: 502 })
  }
}
