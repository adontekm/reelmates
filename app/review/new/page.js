'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { searchMovies, getPosterUrl } from '@/lib/tmdb'
import { supabase } from '@/lib/supabase'

export default function NewReviewPage() {
  const { user } = useAuth()
  const router = useRouter()

  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [selectedMovie, setSelectedMovie] = useState(null)
  const [rating, setRating] = useState(0)
  const [content, setContent] = useState('')
  const [spoiler, setSpoiler] = useState(false)
  const [loading, setLoading] = useState(false)
  const [searching, setSearching] = useState(false)

  async function handleSearch(e) {
    const val = e.target.value
    setQuery(val)
    if (val.length < 2) { setResults([]); return }
    setSearching(true)
    const movies = await searchMovies(val)
    setResults(movies?.slice(0, 6) ?? [])
    setSearching(false)
  }

  function selectMovie(movie) {
    setSelectedMovie(movie)
    setResults([])
    setQuery('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!user || !selectedMovie || rating === 0) return
    setLoading(true)

    const { error } = await supabase.from('reviews').insert({
      author_id: user.id,
      tmdb_id: selectedMovie.id,
      movie_title: selectedMovie.title,
      poster_path: selectedMovie.poster_path,
      rating,
      content,
      spoiler,
    })

    if (error) {
      alert('Error: ' + error.message)
    } else {
      router.push('/')
    }
    setLoading(false)
  }

  if (!user) {
    router.push('/login')
    return null
  }

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="text-2xl font-bold mb-6">Write a Review</h1>

      {/* Movie Search */}
      {!selectedMovie ? (
        <div className="mb-6">
          <label className="block text-sm text-gray-400 mb-2">Search for a movie</label>
          <input
            type="text"
            value={query}
            onChange={handleSearch}
            placeholder="e.g. Inception, The Godfather..."
            className="w-full bg-gray-900 border border-gray-800 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-gray-600"
          />
          {searching && <p className="text-gray-500 text-sm mt-2">Searching...</p>}
          {results.length > 0 && (
            <div className="mt-2 bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
              {results.map(movie => (
                <button
                  key={movie.id}
                  onClick={() => selectMovie(movie)}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-800 text-left"
                >
                  {movie.poster_path ? (
                    <img src={getPosterUrl(movie.poster_path)} alt={movie.title} className="w-8 h-12 object-cover rounded" />
                  ) : (
                    <div className="w-8 h-12 bg-gray-700 rounded" />
                  )}
                  <div>
                    <p className="font-medium text-sm">{movie.title}</p>
                    <p className="text-gray-500 text-xs">{movie.release_date?.slice(0, 4)}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-4 mb-6 bg-gray-900 border border-gray-800 rounded-xl p-4">
          {selectedMovie.poster_path && (
            <img src={getPosterUrl(selectedMovie.poster_path)} alt={selectedMovie.title} className="w-12 h-18 rounded object-cover" />
          )}
          <div className="flex-1">
            <p className="font-semibold">{selectedMovie.title}</p>
            <p className="text-gray-400 text-sm">{selectedMovie.release_date?.slice(0, 4)}</p>
          </div>
          <button onClick={() => setSelectedMovie(null)} className="text-gray-500 hover:text-white text-sm">Change</button>
        </div>
      )}

      {/* Review Form */}
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-sm text-gray-400 mb-2">Rating</label>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map(i => (
              <button
                key={i}
                type="button"
                onClick={() => setRating(i)}
                className={`text-3xl ${i <= rating ? 'text-yellow-400' : 'text-gray-700'} hover:text-yellow-300`}
              >
                ★
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm text-gray-400 mb-2">Review <span className="text-gray-600">(optional)</span></label>
          <textarea
            value={content}
            onChange={e => setContent(e.target.value)}
            placeholder="What did you think?"
            rows={4}
            className="w-full bg-gray-900 border border-gray-800 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-gray-600 resize-none"
          />
        </div>

        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={spoiler}
            onChange={e => setSpoiler(e.target.checked)}
            className="w-4 h-4"
          />
          <span className="text-sm text-gray-400">Contains spoilers</span>
        </label>

        <button
          type="submit"
          disabled={loading || !selectedMovie || rating === 0}
          className="w-full bg-white text-black font-semibold py-3 rounded-lg hover:bg-gray-200 disabled:opacity-40"
        >
          {loading ? 'Posting...' : 'Post Review'}
        </button>
      </form>
    </div>
  )
}
