'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { REVIEW, latest, run } from '@/lib/db'
import { fromRow } from '@/lib/movies'
import { nameOf } from '@/lib/groups'
import { Name } from '@/context/OnlineContext'
import Safety from './Safety'
import Meme from './Meme'
import { useLike } from './ReviewCard'
import { Avatar, Img, Problem, Spoiler, Stars, Still } from './ui'

const BLOCK = 5 // reviews in one block of the wall: one big, four small
const LONG = { big: 260, small: 130 } // longer than this gets a Read more
const PAGE = 40

function Quote({ review: r, big, still: scene, film, dots }) {
  const still = scene && !r.meme // Their picture is the picture.
  const { likes, liked, toggle, canLike } = useLike(r)
  const [open, setOpen] = useState(false)
  const long = r.content.length > (big ? LONG.big : LONG.small)
  const text = <>{r.meme && <Meme review={r} />}{r.content && <p className={long && !open ? 'cut' : ''}>{r.content}</p>}</>
  const movie = fromRow(r)
  return (
    <article className={`rw ${big ? 'rw-b' : ''} ${big && still ? 'lit' : ''} ${r.meme ? 'pic' : ''} s${r.rating}`}>
      {big && still && <Still movie={movie} size="w1280" />}
      <header>
        <Stars n={r.rating} />
        {film && !big && movie.poster && <Link className="po" href={`/movie/${movie.id}`} aria-label={movie.title}><Img path={movie.poster} size="w185" /></Link>}
      </header>
      <div className="rw-t">
        {r.spoiler ? <Spoiler>{text}</Spoiler> : text}
        {long && <button className="lnk" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Show less' : 'Read more'}</button>}
      </div>
      <div className="who">
        <Avatar person={r.profiles} />
        <div><Link href={`/profile/${r.profiles?.username}`}><b>{dots ? <Name person={r.profiles} /> : nameOf(r.profiles)}</b></Link>{film && <small><Link href={`/movie/${movie.id}`}>{movie.title}</Link></small>}</div>
        <button className="like" aria-pressed={liked} aria-label={`${liked ? 'Unlike' : 'Like'}, ${likes}`} disabled={!canLike} onClick={toggle}>{liked ? '♥' : '♡'} {likes}</button>
        <Safety what="review" id={r.id} uid={r.author_id} person={r.profiles} />
      </div>
    </article>
  )
}

// Reviews as a wall. `films` adds which movie each one is about. `still` puts a scene behind the big ones.
// `dots` shows who's online. Only the Keep reading wall does, since that one is for finding people.
function Blocks({ reviews, films, still, dots, from = 0 }) {
  const blocks = []
  for (let i = 0; i < reviews.length; i += BLOCK) {
    const five = reviews.slice(i, i + BLOCK), pic = five.find(r => r.meme)
    blocks.push(pic ? [pic, ...five.filter(r => r !== pic)] : five) // Pictures get the big spot.
  }
  return blocks.map((b, n) => (
    <div key={b[0].id} className={`rws w${b.length} ${(n + from) % 2 ? 'flip' : ''}`}>
      {b.map((r, i) => <Quote key={r.id} review={r} big={i === 0} still={still === 'all' || (still === 'first' && n === 0)} film={films} dots={dots} />)}
    </div>
  ))
}

// `children` come after the last review, once everything is on screen.
export default function ReviewWall({ reviews, films, first = 10, children }) {
  const [count, setCount] = useState(first)
  return (
    <>
      <Blocks reviews={reviews.slice(0, count)} films={films} still={films ? 'all' : 'first'} />
      {reviews.length > count && <button className="btn s" style={{ marginTop: 14 }} onClick={() => setCount(c => c + 15)}>Show more ({reviews.length - count} left)</button>}
      {reviews.length <= count && children}
    </>
  )
}

// Offered at the end of a movie's own reviews, for anyone who wants to keep going.
export function KeepReading(props) {
  const [on, setOn] = useState(false)
  return on ? <MoreReviews {...props} /> : <button className="btn s kr" onClick={() => setOn(true)}>Keep reading about other movies</button>
}

// What people wrote about every other movie, for as long as someone keeps scrolling.
function MoreReviews({ skip, me }) {
  const [state, setState] = useState({ list: [], before: null })
  const end = useRef(null), busy = useRef(false)
  const more = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    try {
      let q = supabase.from('reviews').select(REVIEW).eq('said', true).neq('tmdb_id', skip).order('created_at', { ascending: false }).limit(PAGE)
      if (state.before) q = q.lt('created_at', state.before)
      const [rows, blocks] = await Promise.all([run(q), state.blocks ?? (me ? run(supabase.from('user_blocks').select('blocked_id').eq('blocker_id', me)) : [])])
      const hidden = blocks.map(b => b.blocked_id)
      const list = latest([...state.list, ...rows.filter(r => r.author_id !== me && !hidden.includes(r.author_id))])
      setState({ list, blocks, before: rows.at(-1)?.created_at, done: rows.length < PAGE })
    } catch (e) { setState(s => ({ ...s, error: e.message })) } finally { busy.current = false }
  }, [state, skip, me])

  useEffect(() => {
    if (state.done || state.error) return
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) more() }, { rootMargin: '1200px' })
    seen.observe(end.current)
    return () => seen.disconnect()
  }, [more, state])

  // Full blocks only while there's more to come, so the wall never has a gap in the middle.
  const shown = state.done ? state.list : state.list.slice(0, Math.floor(state.list.length / BLOCK) * BLOCK)
  return (
    <section aria-label="Reviews of other movies">
      {shown.length > 0 && <><h2>Keep reading</h2><p className="sub">What people are saying about everything else.</p></>}
      <Blocks reviews={shown} films dots still="all" />
      <div ref={end}>
        <Problem>{state.error}</Problem>
        {state.error ? <button className="btn s" onClick={() => setState(s => ({ ...s, error: null }))}>Try again</button> : !state.done ? <p className="load" role="status">Loading more</p> : shown.length > 0 && <p className="sub" style={{ paddingBlock: 24 }}>That’s every review so far.</p>}
      </div>
    </section>
  )
}
