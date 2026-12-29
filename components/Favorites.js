'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { run } from '@/lib/db'
import { api, fromRow } from '@/lib/movies'
import { genreIds, genresOf } from '@/lib/taste'
import { useData } from '@/lib/useData'
import { MoviePicker, Poster, Problem } from './ui'

// What to offer before they type: movies they rated highly, then ones close to their favorites, then well-loved ones in their genres.
async function ideas(user, films) {
  const [rated, more, ...close] = await Promise.all([
    run(supabase.from('reviews').select('tmdb_id, movie_title, poster_path').eq('author_id', user.id).gte('rating', 4).order('rating', { ascending: false }).limit(12)),
    api('more', { ids: genreIds(genresOf(user)) }).catch(() => []),
    ...films.map(f => api('similar', { id: f.id }).catch(() => [])),
  ])
  const near = Array.from({ length: 4 }, (_, i) => close.map(l => l[i])).flat().filter(Boolean)
  return [...new Map([...rated.map(fromRow), ...near, ...more].filter(m => m.poster).map(m => [m.id, m])).values()]
}

// Four favorite films. On your own, tap one to swap it. It saves right away.
export default function Favorites({ profile, own, onSaved }) {
  const { user, ready, refreshProfile } = useAuth()
  const [slot, setSlot] = useState(null)
  const [error, setError] = useState('')
  const films = profile.favorites ?? []
  const start = useData(slot !== null ? `ideas-${user.id}-${films.map(f => f.id)}` : null, () => ideas(user, films), true)

  async function save(next) {
    setSlot(null)
    try {
      setError('')
      const rows = await run(supabase.from('profiles').update({ favorites: next }).eq('id', user.id).select('id'))
      if (!rows.length) throw new Error('Your favorites could not be saved.')
      onSaved?.(); refreshProfile()
    } catch (e) { setError(e.message) }
  }
  function pick({ id, title, poster }) {
    const next = films.filter((f, i) => f.id !== id && i !== slot)
    next.splice(Math.min(slot, next.length), 0, { id, title, poster })
    save(next.slice(0, 4))
  }
  if (own && !ready) return null
  return (
    <>
      <Problem>{error}</Problem>
      <div className="f4">
        {[0, 1, 2, 3].map(i => films[i]
          ? <div key={i}><Poster movie={films[i]} />{own && <button type="button" className="fl" style={{ minHeight: 44, fontSize: 15 }} aria-label={`Change ${films[i].title}`} onClick={() => setSlot(i)}>Change</button>}</div>
          : own && <button type="button" key={i} className="fslot" onClick={() => setSlot(i)}>Add a favorite</button>)}
      </div>
      {slot !== null && <MoviePicker title="Pick a favorite" start={(start.data ?? []).filter(m => !films.some(f => f.id === m.id))} onPick={pick} onClose={() => setSlot(null)} />}
    </>
  )
}
