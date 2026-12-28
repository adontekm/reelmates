'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { run } from '@/lib/db'
import { useData } from '@/lib/useData'
import { length, shortDate, toRow } from '@/lib/movies'
import { Problem, Strip, Tile } from './ui'

export const useWatchlist = () => {
  const { user, ready } = useAuth()
  return useData(user && ready ? user.id : null, () => run(supabase.from('watchlist').select('*').eq('user_id', user.id).order('created_at', { ascending: false })))
}

export function WantButton({ movie, list, quiet }) {
  const { user, ready } = useAuth()
  const router = useRouter()
  const [error, setError] = useState('')
  const on = !!list.data?.some(w => w.tmdb_id === movie.id)
  if (user && !ready) return null
  async function press() {
    if (!user) return router.push('/login')
    const t = supabase.from('watchlist')
    try { setError(''); await run(on ? t.delete().eq('user_id', user.id).eq('tmdb_id', movie.id) : t.insert({ user_id: user.id, ...toRow(movie) })); list.reload() } catch (e) { setError(e.message) }
  }
  return <><button className={quiet ? 'lnk' : 'btn s'} aria-pressed={on} onClick={press}>{on ? 'On your list' : 'Want to see'}</button><Problem>{error}</Problem></>
}

const facts = m => [m.director.map(d => d.name).join(' and '), length(m.runtime)].filter(Boolean).join(', ')
const Plan = ({ movie }) => <Link className="lnk" href={`/movie/${movie.id}?plan=1`}>Plan a night</Link>

export const NowStrip = ({ movies }) => <Strip>{movies.map(m => <Tile key={m.id} movie={m} sub={facts(m)}><Plan movie={m} /></Tile>)}</Strip>

export function BackStrip({ movies }) {
  if (!movies.length) return null
  return <><h2>Back in theaters</h2><p className="sub">Another chance to see them on a big screen.</p>
    <Strip>{movies.map(m => <Tile key={m.id} movie={m} sub={`${m.director[0]?.name ?? ''} ${m.year}. ${m.note}`}><Plan movie={m} /></Tile>)}</Strip></>
}

export function SoonStrip({ movies }) {
  const list = useWatchlist()
  if (!movies.length) return null
  return <><h2>Opening soon</h2><Strip>{movies.map(m => <Tile key={m.id} movie={m} sub={`${shortDate(m.opens)}${m.director[0] ? `. ${m.director[0].name}` : ''}`}><WantButton quiet movie={m} list={list} /></Tile>)}</Strip></>
}
