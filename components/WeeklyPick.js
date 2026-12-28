'use client'

import Link from 'next/link'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { run } from '@/lib/db'
import { nameOf } from '@/lib/groups'
import { useData } from '@/lib/useData'
import { castVote, loadPicks, tally } from '@/lib/picks'
import { MoviePicker, Poster, Problem, Stars } from './ui'

const votesFor = n => `${n} ${n === 1 ? 'vote' : 'votes'}`

async function load(group, members) {
  const picks = await loadPicks([group])
  if (!picks) return null
  const [pick] = tally(picks.votes.filter(v => v.round === picks.current))
  const ratings = pick ? await run(supabase.from('reviews').select('author_id, rating, created_at').eq('tmdb_id', pick.id).in('author_id', members.map(m => m.user_id)).order('created_at', { ascending: false })) : []
  return { pick, ratings, next: tally(picks.votes.filter(v => v.round === picks.next)) }
}

// Lives in the group's info window, not the chat: this week's movie and who has seen it, then the vote for next week.
export default function WeeklyPick({ group, members, films }) {
  const { user } = useAuth()
  const page = useData(`picks-${group}-${members.length}`, () => load(group, members))
  const [adding, setAdding] = useState(false)
  const [state, setState] = useState({})
  if (page.error) return <Problem>{page.error}</Problem>
  if (!page.data) return null
  const { pick, ratings, next } = page.data
  const mine = next.find(f => f.voters.some(v => v.user_id === user.id))
  const seen = members.map(m => ({ ...m, rating: ratings.find(r => r.author_id === m.user_id)?.rating })).filter(m => m.rating)
  const iRated = seen.some(m => m.user_id === user.id)

  async function vote(movie) {
    setAdding(false); setState({ busy: true })
    try { await castVote(user, group, movie); setState({}); page.reload() } catch (e) { setState({ error: e.message }) }
  }
  return (
    <section className="wk">
      {pick && (
        <div className="wk-now">
          <Poster movie={pick} />
          <div>
            <p className="sub">This week’s movie</p>
            <h2>{pick.title}</h2>
            <p className="sub">Your group chose it with {votesFor(pick.voters.length)}. {seen.length ? `${seen.length} of ${members.length} rated it so far.` : 'Nobody has rated it yet.'}</p>
            <div className="wk-r">{seen.map(m => <span key={m.user_id}>{m.user_id === user.id ? 'You' : nameOf(m.profiles)} <Stars n={m.rating} /></span>)}</div>
            <div className="acts">
              {films.some(f => f.id === pick.id) && <Link className="btn" href={`/movie/${pick.id}?group=${group}&plan=1`}>Plan a night</Link>}
              <Link className="btn s" href={`/movie/${pick.id}`}>{iRated ? 'See reviews' : 'I saw it, rate it'}</Link>
            </div>
          </div>
        </div>
      )}
      <div>
        <h2>Vote for next week’s movie</h2>
        <p className="sub">Everyone gets one vote. Voting ends Thursday night, and the winner is your group’s movie starting Friday.</p>
        <Problem>{state.error}</Problem>
        <div className="wk-v">
          {next.map(f => (
            <div key={f.id}>
              <Poster movie={f} />
              <button className={`btn ${f === mine ? '' : 's'}`} aria-pressed={f === mine} disabled={state.busy || f === mine} aria-label={f === mine ? `You voted for ${f.title}` : `Vote for ${f.title}`} onClick={() => vote(f)}>{f === mine ? 'Your vote' : 'Vote'}</button>
              <small className="sub" title={f.voters.map(v => nameOf(v.profiles)).join(', ')}>{votesFor(f.voters.length)}</small>
            </div>
          ))}
          <button className="wk-add" disabled={state.busy} onClick={() => setAdding(true)}>{next.length ? 'Pick a different movie' : 'Pick the first movie'}</button>
        </div>
      </div>
      {adding && <MoviePicker title="Your vote for next week" start={films} onPick={vote} onClose={() => setAdding(false)} />}
    </section>
  )
}
