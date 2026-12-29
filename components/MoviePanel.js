'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'
import { run } from '@/lib/db'
import { nameOf } from '@/lib/groups'
import { fromRow } from '@/lib/movies'
import { castVote, loadPicks, tally } from '@/lib/picks'
import { useData } from '@/lib/useData'
import { Avatars, MoviePicker, Poster, Problem, Stars } from './ui'

const CHECK = 10000 // how often to look for other people's votes

async function load(group, members) {
  const picks = await loadPicks([group])
  if (!picks) return null
  const [pick] = tally(picks.votes.filter(v => v.round === picks.current))
  const ratings = pick ? await run(supabase.from('reviews').select('author_id, rating, created_at').eq('tmdb_id', pick.id).in('author_id', members.map(m => m.user_id)).order('created_at', { ascending: false })) : []
  return { pick, ratings, next: tally(picks.votes.filter(v => v.round === picks.next)) }
}

// Every movie sent in the chat, newest first, with who sent it and who's down. Spoilers stay in the chat.
function sent(messages) {
  const films = new Map()
  for (const m of messages.toReversed()) {
    if (!m.tmdb_id || m.spoiler) continue
    const f = films.get(m.tmdb_id) ?? { ...fromRow(m), by: m.profiles, down: new Set() }
    m.group_message_votes.forEach(v => f.down.add(v.user_id))
    films.set(m.tmdb_id, f)
  }
  return [...films.values()]
}

// The movies beside the chat: this week's pick, the vote for next week, and everything people have sent.
// Voting for a movie someone sent puts it in the running.
export default function MoviePanel({ group, members, messages, films, me }) {
  const page = useData(`picks-${group}-${members.length}`, () => load(group, members))
  const [adding, setAdding] = useState(false)
  const [state, setState] = useState({})
  const { reload } = page
  useEffect(() => {
    const look = () => { if (!document.hidden) reload() }
    const timer = setInterval(look, CHECK)
    window.addEventListener('focus', look)
    return () => { clearInterval(timer); window.removeEventListener('focus', look) }
  }, [reload])

  const { pick, ratings = [], next = [] } = page.data ?? {}
  const mine = next.find(f => f.voters.some(v => v.user_id === me))
  const others = sent(messages).filter(f => !next.some(n => n.id === f.id))
  const seen = members.map(m => ({ ...m, rating: ratings.find(r => r.author_id === m.user_id)?.rating })).filter(m => m.rating)
  const voted = next.reduce((n, f) => n + f.voters.length, 0)

  async function vote(movie) {
    setAdding(false); setState({ busy: true })
    try { await castVote({ id: me }, group, movie); setState({}); reload() } catch (e) { setState({ error: e.message }) }
  }
  return (
    <div className="vp">
      {page.data && <>
        {pick && (
          <section className="vp-now">
            <Poster movie={pick} />
            <div>
              <p>This week’s movie</p>
              <h2>{pick.title}</h2>
              {seen.length ? seen.map(m => <p key={m.user_id}>{m.user_id === me ? 'You' : nameOf(m.profiles)} <Stars n={m.rating} /></p>) : <p>Nobody has rated it yet.</p>}
              <div className="row">
                {films.some(f => f.id === pick.id) && <Link className="btn" href={`/movie/${pick.id}?group=${group}&plan=1`}>Plan a night</Link>}
                <Link className="btn" href={`/movie/${pick.id}`}>{seen.some(m => m.user_id === me) ? 'See reviews' : 'Rate it'}</Link>
              </div>
            </div>
          </section>
        )}
        <section>
          <h2>Next week’s movie</h2>
          <p className="sub">{voted ? `${voted} of ${members.length} voted. ` : 'One vote each. '}Voting ends Thursday night.</p>
          <Problem>{state.error}</Problem>
          <ul className="vp-v">
            {next.map((f, i) => (
              <li key={f.id} className={i === 0 ? 'top' : ''}>
                <Poster movie={f} />
                <div>
                  <b>{f.title}</b>
                  <small>{f.voters.length} {f.voters.length === 1 ? 'vote' : 'votes'}{i === 0 && next.length > 1 && ', in the lead'}</small>
                  <i aria-hidden="true"><i style={{ width: `${f.voters.length / voted * 100}%` }} /></i>
                  <div className="row"><Avatars people={f.voters.map(v => v.profiles)} />
                    <button className="btn" aria-pressed={f === mine} disabled={state.busy || f === mine} aria-label={f === mine ? `You voted for ${f.title}` : `Vote for ${f.title}`} onClick={() => vote(f)}>{f === mine ? '✓ Your vote' : 'Vote'}</button></div>
                </div>
              </li>
            ))}
          </ul>
          <button className="btn s vp-a" disabled={state.busy} onClick={() => setAdding(true)}>{next.length ? 'Vote for something else' : 'Pick the first movie'}</button>
        </section>
      </>}
      <Problem>{page.error}</Problem>
      {others.length > 0 && <section>
        <h2>Sent in this chat</h2>
        <ul className="vp-s">
          {others.map(f => (
            <li key={f.id}>
              <Poster movie={f} />
              <small>{nameOf(f.by).split(' ')[0]}{f.down.size > 0 && `, ${f.down.size} down`}</small>
              {page.data && <button className="btn s" disabled={state.busy} aria-label={`Vote for ${f.title}`} onClick={() => vote(f)}>Vote</button>}
            </li>
          ))}
        </ul>
      </section>}
      {adding && <MoviePicker title="Your vote for next week" start={films} onPick={vote} onClose={() => setAdding(false)} />}
    </div>
  )
}
