'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { searchMovies, getPosterUrl } from '@/lib/tmdb'
import Link from 'next/link'

export default function OutingsPage() {
  const { user } = useAuth()
  const [outings, setOutings] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ movie_title: '', tmdb_id: '', poster_path: '', theater: '', outing_date: '', max_attendees: 10 })
  const [movieQuery, setMovieQuery] = useState('')
  const [movieResults, setMovieResults] = useState([])
  const [saving, setSaving] = useState(false)

  useEffect(() => { fetchOutings() }, [])

  async function fetchOutings() {
    const { data } = await supabase
      .from('outings')
      .select(`*, profiles!outings_creator_id_fkey(username, full_name), outing_attendees(user_id)`)
      .order('outing_date', { ascending: true })
    setOutings(data ?? [])
    setLoading(false)
  }

  async function handleMovieSearch(e) {
    const val = e.target.value
    setMovieQuery(val)
    if (val.length < 2) { setMovieResults([]); return }
    const results = await searchMovies(val)
    setMovieResults(results?.slice(0, 5) ?? [])
  }

  function selectMovie(movie) {
    setForm(p => ({ ...p, movie_title: movie.title, tmdb_id: movie.id, poster_path: movie.poster_path ?? '' }))
    setMovieQuery(movie.title)
    setMovieResults([])
  }

  async function handleCreate(e) {
    e.preventDefault()
    if (!user || !form.tmdb_id) return
    setSaving(true)
    const { data, error } = await supabase.from('outings').insert({
      creator_id: user.id,
      tmdb_id: form.tmdb_id,
      movie_title: form.movie_title,
      poster_path: form.poster_path,
      theater: form.theater,
      outing_date: form.outing_date,
      max_attendees: form.max_attendees,
    }).select().single()

    if (!error) {
      await supabase.from('outing_attendees').insert({ outing_id: data.id, user_id: user.id })
      fetchOutings()
      setShowForm(false)
      setForm({ movie_title: '', tmdb_id: '', poster_path: '', theater: '', outing_date: '', max_attendees: 10 })
      setMovieQuery('')
    }
    setSaving(false)
  }

  async function toggleRSVP(outing) {
    if (!user) return
    const isAttending = outing.outing_attendees.some(a => a.user_id === user.id)
    if (isAttending) {
      await supabase.from('outing_attendees').delete().eq('outing_id', outing.id).eq('user_id', user.id)
    } else {
      await supabase.from('outing_attendees').insert({ outing_id: outing.id, user_id: user.id })
    }
    fetchOutings()
  }

  if (loading) return <div className="text-center text-gray-500 mt-20">Loading...</div>

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Movie Outings</h1>
        {user && (
          <button
            onClick={() => setShowForm(!showForm)}
            className="bg-white text-black text-sm font-semibold px-4 py-2 rounded-full hover:bg-gray-200"
          >
            + Plan Outing
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-gray-900 border border-gray-800 rounded-2xl p-5 mb-6 space-y-3">
          <h2 className="font-semibold mb-1">Plan a Movie Outing</h2>

          <div className="relative">
            <input
              placeholder="Search for a movie..."
              value={movieQuery}
              onChange={handleMovieSearch}
              required
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none text-sm"
            />
            {movieResults.length > 0 && (
              <div className="absolute z-10 w-full mt-1 bg-gray-800 border border-gray-700 rounded-lg overflow-hidden">
                {movieResults.map(m => (
                  <button key={m.id} type="button" onClick={() => selectMovie(m)}
                    className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-700 text-left">
                    {m.poster_path && <img src={getPosterUrl(m.poster_path)} className="w-7 h-10 object-cover rounded" />}
                    <div>
                      <p className="text-sm font-medium">{m.title}</p>
                      <p className="text-xs text-gray-500">{m.release_date?.slice(0, 4)}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <input
            placeholder="Theater name / address"
            value={form.theater}
            onChange={e => setForm(p => ({ ...p, theater: e.target.value }))}
            required
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none text-sm"
          />
          <input
            type="datetime-local"
            value={form.outing_date}
            onChange={e => setForm(p => ({ ...p, outing_date: e.target.value }))}
            required
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:outline-none text-sm"
          />
          <input
            type="number"
            placeholder="Max attendees"
            value={form.max_attendees}
            onChange={e => setForm(p => ({ ...p, max_attendees: parseInt(e.target.value) }))}
            min={2}
            max={50}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:outline-none text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full bg-white text-black font-semibold py-2.5 rounded-lg hover:bg-gray-200 disabled:opacity-50 text-sm"
          >
            {saving ? 'Creating...' : 'Create Outing'}
          </button>
        </form>
      )}

      {outings.length === 0 ? (
        <p className="text-gray-500 text-center mt-16">No outings planned. Be the first!</p>
      ) : (
        <div className="space-y-4">
          {outings.map(outing => {
            const isAttending = user && outing.outing_attendees.some(a => a.user_id === user.id)
            const full = outing.outing_attendees.length >= outing.max_attendees
            return (
              <div key={outing.id} className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
                <div className="flex gap-4">
                  {outing.poster_path && (
                    <img src={getPosterUrl(outing.poster_path)} className="w-12 h-16 object-cover rounded-lg flex-shrink-0" />
                  )}
                  <div className="flex-1">
                    <h3 className="font-bold">{outing.movie_title}</h3>
                    <p className="text-gray-400 text-sm mt-0.5">📍 {outing.theater}</p>
                    {outing.outing_date && (
                      <p className="text-gray-400 text-sm">
                        🗓 {new Date(outing.outing_date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                      </p>
                    )}
                    <p className="text-gray-500 text-xs mt-1">
                      {outing.outing_attendees.length}/{outing.max_attendees} going · by @{outing.profiles?.username}
                    </p>
                  </div>
                  {user && (
                    <button
                      onClick={() => toggleRSVP(outing)}
                      disabled={!isAttending && full}
                      className={`self-start px-4 py-1.5 rounded-full text-sm font-medium flex-shrink-0 ${
                        isAttending
                          ? 'border border-gray-600 text-gray-300 hover:border-red-500 hover:text-red-400'
                          : full
                          ? 'bg-gray-800 text-gray-500 cursor-not-allowed'
                          : 'bg-white text-black hover:bg-gray-200'
                      }`}
                    >
                      {isAttending ? 'Leave' : full ? 'Full' : 'RSVP'}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
