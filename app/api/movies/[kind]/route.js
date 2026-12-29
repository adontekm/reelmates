import * as tmdb from '@/lib/server/tmdb'
import { filmKinds } from '@/lib/server/night'

const ids = q => (q.get('ids') ?? '').split(',').filter(x => /^\d+$/.test(x)).slice(0, 15)

const kinds = {
  theaters: () => tmdb.theaters(),
  movie: q => tmdb.movie(q.get('id')),
  person: q => tmdb.person(q.get('id')),
  similar: q => tmdb.similar(q.get('id')),
  search: q => tmdb.search((q.get('q') ?? '').slice(0, 100), Math.min(Math.max(Math.floor(Number(q.get('page'))) || 1, 1), 25)),
  quiz: q => tmdb.quiz({ ids: ids(q) }),
  genre: q => tmdb.genre({ ids: ids(q) }),
  more: q => tmdb.more({ ids: ids(q), page: Math.min(Math.max(Number(q.get('page')) || 1, 1), 400) }),
  kinds: q => filmKinds((q.get('ids') ?? '').split(',').filter(x => /^\d+$/.test(x)).slice(0, 60).map(Number)),
  watch: q => tmdb.watch(q.get('id')),
  night: q => tmdb.night({
    where: q.get('where'),
    moods: (q.get('moods') ?? '').split(','),
    max: Number(q.get('max')) || 0,
    era: q.get('era') ?? 'any',
    known: q.get('known') ?? 'mix',
    loved: ids({ get: () => q.get('loved') }),
    taste: ids({ get: () => q.get('taste') }).map(Number),
  }),
}

export async function GET(request, { params }) {
  const { kind } = await params
  const q = new URL(request.url).searchParams
  if (!Object.hasOwn(kinds, kind)) return Response.json({ error: 'Not found' }, { status: 404 })
  if (['movie', 'person', 'similar', 'watch'].includes(kind) && !/^\d+$/.test(q.get('id') ?? '')) return Response.json({ error: 'Bad id' }, { status: 400 })
  if (kind === 'search' && !q.get('q')?.trim()) return Response.json({ lead: null, films: [], people: [] })
  try {
    return Response.json(await kinds[kind](q))
  } catch (e) {
    console.error(e.message)
    return Response.json({ error: 'Movie data is unavailable right now. Try again in a moment.' }, { status: 502 })
  }
}
