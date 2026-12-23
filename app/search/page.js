'use client'

import { useState } from 'react'
import { searchMovies, getPosterUrl } from '@/lib/tmdb'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'

export default function SearchPage() {
  const [query, setQuery] = useState('')
  const [movies, setMovies] = useState([])
  const [users, setUsers] = useState([])
  const [tab, setTab] = useState('movies')
  const [searching, setSearching] = useState(false)

  async function handleSearch(e) {
    const val = e.target.value
    setQuery(val)
    if (val.length < 2) { setMovies([]); setUsers([]); return }
    setSearching(true)

    const [movieResults, { data: userResults }] = await Promise.all([
      searchMovies(val),
      supabase.from('profiles').select('*').ilike('username', `%${val}%`).limit(10),
    ])

    setMovies(movieResults?.slice(0, 10) ?? [])
    setUsers(userResults ?? [])
    setSearching(false)
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Search</h1>

      <input
        type="text"
        value={query}
        onChange={handleSearch}
        placeholder="Search movies or people..."
        className="w-full bg-gray-900 border border-gray-800 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-gray-600 mb-4"
      />

      <div className="flex gap-4 mb-6 border-b border-gray-800">
        <button
          onClick={() => setTab('movies')}
          className={`pb-3 text-sm font-medium ${tab === 'movies' ? 'text-white border-b-2 border-white' : 'text-gray-500'}`}
        >
          Movies
        </button>
        <button
          onClick={() => setTab('people')}
          className={`pb-3 text-sm font-medium ${tab === 'people' ? 'text-white border-b-2 border-white' : 'text-gray-500'}`}
        >
          People
        </button>
      </div>

      {searching && <p className="text-gray-500 text-sm">Searching...</p>}

      {tab === 'movies' && (
        <div className="space-y-3">
          {movies.map(movie => (
            <Link
              key={movie.id}
              href={`/movie/${movie.id}`}
              className="flex items-center gap-4 p-3 rounded-xl hover:bg-gray-900"
            >
              {movie.poster_path ? (
                <img src={getPosterUrl(movie.poster_path)} alt={movie.title} className="w-10 h-14 object-cover rounded" />
              ) : (
                <div className="w-10 h-14 bg-gray-800 rounded" />
              )}
              <div>
                <p className="font-medium">{movie.title}</p>
                <p className="text-gray-500 text-sm">{movie.release_date?.slice(0, 4)}</p>
              </div>
            </Link>
          ))}
          {!searching && query.length >= 2 && movies.length === 0 && (
            <p className="text-gray-500 text-sm">No movies found.</p>
          )}
        </div>
      )}

      {tab === 'people' && (
        <div className="space-y-3">
          {users.map(user => (
            <Link
              key={user.id}
              href={`/profile/${user.username}`}
              className="flex items-center gap-4 p-3 rounded-xl hover:bg-gray-900"
            >
              <div className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center font-bold">
                {user.full_name?.[0] ?? user.username?.[0] ?? '?'}
              </div>
              <div>
                <p className="font-medium">{user.full_name || user.username}</p>
                <p className="text-gray-500 text-sm">@{user.username}</p>
              </div>
            </Link>
          ))}
          {!searching && query.length >= 2 && users.length === 0 && (
            <p className="text-gray-500 text-sm">No people found.</p>
          )}
        </div>
      )}
    </div>
  )
}
