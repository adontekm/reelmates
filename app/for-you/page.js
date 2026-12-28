'use client'

import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useData } from '@/lib/useData'
import { useState } from 'react'
import { REVIEW, latest, run, saveReview } from '@/lib/db'
import { genreIds, genresOf } from '@/lib/taste'
import { api, fromRow } from '@/lib/movies'
import { Chips, Loading, Poster, Problem } from '@/components/ui'
import ReviewCard from '@/components/ReviewCard'
import LineGame from '@/components/LineGame'

async function load(user, favorites, taste) {
  const reviews = latest(await run(supabase.from('reviews').select(REVIEW).order('created_at', { ascending: false }).limit(80)))
  const mine = reviews.filter(r => r.author_id === user?.id)
  const others = reviews.filter(r => r.author_id !== user?.id)
  // Films you love: your four favorites, then your highest ratings.
  const loved = [...favorites, ...mine.filter(r => r.rating >= 4).map(fromRow)]
  const seeds = [...new Map(loved.map(m => [m.id, m])).values()].slice(0, 4)
  const seen = new Set([...mine.map(r => r.tmdb_id), ...favorites.map(f => f.id)])
  const lists = await Promise.all(seeds.map(async s => (await api('similar', { id: s.id })).map(m => ({ ...m, because: s.title }))))
  const picks = []
  for (let i = 0; i < 10; i++) for (const l of lists) if (l[i] && !seen.has(l[i].id)) { seen.add(l[i].id); picks.push(l[i]) }
  // Well-known films in your genres, mixed in with the rest.
  if (taste.length) {
    const known = (await api('genre', { ids: genreIds(taste) })).filter(m => !seen.has(m.id))
    known.forEach((m, i) => { seen.add(m.id); picks.splice(Math.min(i * 3 + 2, picks.length), 0, m) })
  }
  const fresh = picks.length < 8 ? (await api('theaters')).now.filter(m => !seen.has(m.id)) : []
  return { others, mine, seeds, picks: [...picks, ...fresh].slice(0, 30) }
}

const clash = reviews => {
  for (const a of reviews) {
    const b = reviews.find(r => r.tmdb_id === a.tmdb_id && Math.abs(r.rating - a.rating) >= 2)
    if (b) return [a, b]
  }
}

// Two people disagree about a film. Rate it yourself and see whose side you're on.
function Split({ pair, rated }) {
  const { user, ready } = useAuth()
  const [mine, setMine] = useState(rated)
  const [error, setError] = useState('')
  const name = r => r.profiles?.full_name || r.profiles?.username
  const [a, b] = pair
  const gap = r => Math.abs(r.rating - (mine?.rating ?? 0))
  const side = mine && (gap(a) === gap(b) ? `Right between ${name(a)} and ${name(b)}` : `You’re with ${name(gap(a) < gap(b) ? a : b)}`)
  async function rate(n) {
    try { setError(''); setMine(await saveReview({ user, movie: fromRow(a), mine, changes: { rating: n }, ready })) } catch (e) { setError(e.message) }
  }
  return (
    <article className="v">
      <h3>{name(a)} gave {a.movie_title} {a.rating} {a.rating === 1 ? 'star' : 'stars'}. {name(b)} gave it {b.rating}. What would you give it?</h3>
      {user ? <div className="rate">{[1, 2, 3, 4, 5].map(i => <button key={i} className={i <= (mine?.rating ?? 0) ? 'on' : ''} aria-label={`${i} ${i === 1 ? 'star' : 'stars'}`} onClick={() => rate(i)}>★</button>)}</div> : <Link className="lnk" href="/login">Log in to rate it</Link>}
      <p role="status" className={side ? 'pop' : ''}><b>{side}</b>{error}</p>
    </article>
  )
}

export default function ForYouPage() {
  const { user, profile, loading } = useAuth()
  const [tab, setTab] = useState('movies')
  const [count, setCount] = useState(20)
  const wait = loading || (user && !profile)
  const favorites = profile?.favorites ?? []
  const taste = genresOf(user)
  const page = useData(wait ? null : `fy-${user?.id}-${favorites.map(f => f.id)}-${taste}`, () => load(user, favorites, taste))
  if (page.loading) return <Loading />
  const { others = [], mine = [], seeds = [], picks = [] } = page.data ?? {}
  const pair = clash(others)

  const written = others.filter(r => r.content)
  const films = picks.map(m => <Poster key={m.id} movie={m} />)

  return (
    <>
      <div className="hd g"><h1>For you</h1>{seeds.length || taste.length ? <p className="sub">{seeds.length ? `From films you love, like ${seeds.slice(0, 2).map(s => s.title).join(' and ')}.` : `From your genres: ${taste.join(', ')}.`}</p> : <Link className="lnk" href={user ? '/welcome' : '/signup'}>{user ? 'Pick your genres' : 'Sign up to make this yours'}</Link>}</div>
      <div className="g"><Problem>{page.error}</Problem></div>
      <div className="g" style={{ marginBottom: 14 }}><Chips options={[['movies', 'Movies'], ['reviews', 'Reviews']]} value={tab} onChange={setTab} /></div>
      {/* Hidden rather than removed, so a question you're on is still there when you come back. */}
      <div className="fy" hidden={tab !== 'movies'}><div className="wall">
        {films.slice(0, 2)}<LineGame key="game" taste={taste} />{films.slice(2, 12)}
        {pair && <Split key="split" pair={pair} rated={mine.find(r => r.tmdb_id === pair[0].tmdb_id)} />}
        {films.slice(12)}
      </div></div>
      {tab === 'reviews' && <div className="g rv-l">
        {!written.length && <p className="sub">No reviews from other people yet. Follow someone or rate a movie to get it going.</p>}
        {written.slice(0, count).map(r => <div key={r.id}><Poster movie={fromRow(r)} /><ReviewCard review={r} /></div>)}
        {written.length > count && <button className="btn s" onClick={() => setCount(c => c + 20)}>Show more reviews</button>}
      </div>}
    </>
  )
}
