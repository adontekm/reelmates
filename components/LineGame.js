'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useData } from '@/lib/useData'
import { run } from '@/lib/db'
import { api, fromRow, toRow } from '@/lib/movies'
import { POINTS, genreIds } from '@/lib/taste'
import { Dialog, Img, MoviePicker, Problem } from './ui'

// Lines people added come first, then questions built from real film credits.
async function nextRound(user, ready, taste) {
  const ask = () => api('quiz', { ids: genreIds(taste) })
  if (!user || !ready) return ask()
  const [lines, done] = await Promise.all([
    run(supabase.from('movie_quotes').select('*, profiles!movie_quotes_author_id_fkey(username)').neq('author_id', user.id).order('created_at', { ascending: false }).limit(100)),
    run(supabase.from('quiz_answers').select('key, correct').eq('user_id', user.id)),
  ])
  const total = done.filter(d => d.correct).length * POINTS
  const seen = new Set(done.map(d => d.key))
  const open = lines.filter(l => !seen.has(`line-${l.id}`))
  if (open.length && Math.random() < 0.5) {
    const l = open[Math.floor(Math.random() * open.length)]
    const others = (await api('genre')).filter(m => m.id !== l.tmdb_id).map(m => [Math.random(), m.title]).sort((x, y) => x[0] - y[0]).slice(0, 3).map(x => x[1])
    const choices = [l.movie_title, ...others].map(t => [Math.random(), t]).sort((x, y) => x[0] - y[0]).map(x => x[1])
    return { key: `line-${l.id}`, ask: `@${l.profiles?.username} added this line. Which movie is it from?`, line: l.line, answer: l.movie_title, choices, film: fromRow(l), total }
  }
  let q = await ask()
  for (let i = 0; i < 4 && seen.has(q.key); i++) q = await ask()
  return { ...q, total, repeat: seen.has(q.key) }
}

function AddLine({ onClose }) {
  const { user } = useAuth()
  const [line, setLine] = useState('')
  const [movie, setMovie] = useState(null)
  const [picking, setPicking] = useState(false)
  const [state, setState] = useState({})
  async function save(e) {
    e.preventDefault()
    if (!movie) return setState({ error: 'Pick the movie it’s from.' })
    setState({ busy: true })
    try { await run(supabase.from('movie_quotes').insert({ author_id: user.id, line: line.trim(), ...toRow(movie) })); onClose() } catch (err) { setState({ error: err.message }) }
  }
  if (picking) return <MoviePicker title="Which movie?" onPick={m => { setMovie(m); setPicking(false) }} onClose={() => setPicking(false)} />
  return (
    <Dialog title="Add a line" onClose={onClose}>
      <p className="sub">Stump everyone else. Keep it short, and don’t name the movie.</p>
      <form onSubmit={save}>
        <label htmlFor="line">The line</label><input id="line" required minLength={3} maxLength={160} value={line} onChange={e => setLine(e.target.value)} />
        <p className="fs">The movie</p>
        <button type="button" className="btn s" onClick={() => setPicking(true)}>{movie ? movie.title : 'Pick a movie'}</button>
        <Problem>{state.error}</Problem>
        <button className="btn" style={{ width: '100%', marginTop: 20 }} disabled={state.busy}>Add it</button>
      </form>
    </Dialog>
  )
}

// Counts up to the new total so the points feel earned.
function Count({ from, to }) {
  const [n, setN] = useState(from)
  useEffect(() => {
    if (n >= to) return
    const t = setTimeout(() => setN(n + 1), 45)
    return () => clearTimeout(t)
  }, [n, to])
  return n
}

export default function LineGame({ taste = [] }) {
  const { user, ready, addPoints } = useAuth()
  const [turn, setTurn] = useState(0)
  const [guess, setGuess] = useState(null)
  const [streak, setStreak] = useState(0)
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const round = useData(user && ready === null ? null : `round-${user?.id}-${ready}-${turn}`, () => nextRound(user, ready, taste))
  const q = round.data
  const right = !!guess && guess === q?.answer
  const scored = right && user && ready && !q.repeat && !error

  async function answer(choice) {
    if (guess) return
    const good = choice === q.answer
    setGuess(choice); setError(''); setStreak(good ? streak + 1 : 0)
    if (user && ready && !q.repeat) {
      try { await run(supabase.from('quiz_answers').insert({ user_id: user.id, key: q.key, correct: good })); if (good) addPoints(POINTS) } catch { setError('That one didn’t save, so it won’t count.') }
    }
  }

  return (
    <article className={`quiz ${guess ? (right ? 'won' : 'lost') : ''}`}>
      {round.error ? <p>{round.error}</p> : !q ? <p>Finding a question</p> : <>
        <div className="qa">
          <div><p className={q.line ? '' : 'big-q'}>{q.ask}</p>{q.line && <blockquote>{q.line}</blockquote>}</div>
          {guess && q.film && <Link className="reveal" href={`/movie/${q.film.id}`} aria-label={`See ${q.film.title}`}><Img path={q.film.poster} size="w342" loading="eager" /></Link>}
        </div>
        <div>
          <div className="ch">{q.choices.map(c => (
            <button key={c} disabled={!!guess && c !== q.answer && c !== guess} aria-pressed={guess === c} className={guess ? (c === q.answer ? 'right' : c === guess ? 'wrong' : '') : ''} onClick={() => answer(c)}>{c}</button>
          ))}</div>
          <p role="status" className={guess ? 'res' : ''}>
            {guess && (right ? <b>{streak > 2 ? `${streak} in a row!` : 'You got it!'}</b> : <b>It was {q.answer}.</b>)}
            {scored && <span className="plus">+{POINTS}</span>}
            {error}
          </p>
        </div>
      </>}
      <div className="row">
        <button className="lnk" onClick={() => { setGuess(null); setError(''); setTurn(t => t + 1) }}>{guess ? 'Next question' : 'Skip'}</button>
        {user && ready && <button className="lnk" onClick={() => setAdding(true)}>Add a line</button>}
        {user && ready && q && <Link className="lnk" href="/leaderboard">{scored ? <Count from={q.total} to={q.total + POINTS} /> : q.total} points</Link>}
        {!user && <Link className="lnk" href="/signup">Sign up to keep points</Link>}
      </div>
      {adding && <AddLine onClose={() => setAdding(false)} />}
    </article>
  )
}
