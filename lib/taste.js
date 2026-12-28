// Genres people can pick. The numbers are TMDB's genre ids.
export const GENRES = {
  Action: 28, Adventure: 12, Animation: 16, Comedy: 35, Crime: 80, Documentary: 99, Drama: 18, Fantasy: 14,
  Horror: 27, Mystery: 9648, Romance: 10749, 'Sci-Fi': 878, Thriller: 53, War: 10752, Western: 37,
}
export const genresOf = user => (user?.user_metadata?.genres ?? []).filter(g => g in GENRES)
export const genreIds = names => names.map(n => GENRES[n]).join(',')

// Ranks for the question game. Ten points per right answer.
export const POINTS = 10
const RANKS = [[0, 'Extra'], [50, 'Usher'], [150, 'Projectionist'], [350, 'Critic'], [700, 'Director'], [1500, 'Auteur']]
export function rankOf(points) {
  const at = RANKS.findLastIndex(r => points >= r[0])
  return { name: RANKS[at][1], next: RANKS[at + 1] && { name: RANKS[at + 1][1], in: RANKS[at + 1][0] - points } }
}
