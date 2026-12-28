// Movie data for the browser. Everything goes through our own /api/movies so the TMDB key stays on the server.
export async function api(kind, params = {}) {
  const res = await fetch(`/api/movies/${kind}?${new URLSearchParams(params)}`)
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? 'Movie data is unavailable right now.')
  return data
}

export const image = (path, size = 'w500') => `https://image.tmdb.org/t/p/${size}${path}`
export const inTheaters = m => m.status === 'now' || m.status === 'back'
export const length = n => (n ? `${Math.floor(n / 60)}h ${n % 60}m` : '')

// Our database rows store the movie as tmdb_id, movie_title and poster_path.
export const fromRow = r => ({ id: r.tmdb_id, title: r.movie_title, poster: r.poster_path })
export const toRow = m => ({ tmdb_id: m.id, movie_title: m.title, poster_path: m.poster })

// Opens Google's showtimes for this movie at this theater. Real times inside the app need a paid provider.
export const showtimes = (title, theater) => `https://www.google.com/search?${new URLSearchParams({ q: `${title} showtimes ${theater}` })}`

export const shortDate = d => new Date(d.length === 10 ? `${d}T12:00` : d).toLocaleDateString([], { month: 'short', day: 'numeric' })
export const nightOf = d => new Date(d).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
