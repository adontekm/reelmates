const TMDB_BASE_URL = 'https://api.themoviedb.org/3'
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w500'
const API_KEY = process.env.NEXT_PUBLIC_TMDB_API_KEY

export async function searchMovies(query) {
  const res = await fetch(`${TMDB_BASE_URL}/search/movie?api_key=${API_KEY}&query=${encodeURIComponent(query)}`)
  const data = await res.json()
  return data.results
}

export async function getMovie(id) {
  const res = await fetch(`${TMDB_BASE_URL}/movie/${id}?api_key=${API_KEY}`)
  return res.json()
}

export async function getTrendingMovies() {
  const res = await fetch(`${TMDB_BASE_URL}/trending/movie/week?api_key=${API_KEY}`)
  const data = await res.json()
  return data.results
}

export function getPosterUrl(path) {
  if (!path) return '/no-poster.png'
  return `${TMDB_IMAGE_BASE}${path}`
}
