'use client'

import Link from 'next/link'
import { use, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { leave } from '@/lib/auth'
import { useData } from '@/lib/useData'
import { REVIEW, latest, run } from '@/lib/db'
import { POINTS, genresOf, rankOf } from '@/lib/taste'
import { fromRow } from '@/lib/movies'
import { Avatar, Chips, Loading, MoviePicker, Poster, Problem, Stars, Strip, Tile } from '@/components/ui'
import { useWatchlist } from '@/components/theaters'
import ReviewCard from '@/components/ReviewCard'

async function load(username, me) {
  const profile = await run(supabase.from('profiles').select('*').eq('username', username).maybeSingle())
  if (!profile) return null
  const count = (table, column) => supabase.from(table).select('*', { count: 'exact', head: true }).eq(column, profile.id).then(r => r.count ?? 0)
  const [reviews, followers, following, follow] = await Promise.all([
    run(supabase.from('reviews').select(REVIEW).eq('author_id', profile.id).order('created_at', { ascending: false })),
    count('follows', 'following_id'), count('follows', 'follower_id'),
    me ? run(supabase.from('follows').select('follower_id').eq('follower_id', me).eq('following_id', profile.id)) : [],
  ])
  return { profile, reviews: latest(reviews), followers, following, isFollowing: follow.length > 0 }
}

function Favorites({ profile, own, start, onSaved }) {
  const { user, ready, refreshProfile } = useAuth()
  const [slot, setSlot] = useState(null)
  const [error, setError] = useState('')
  const films = profile.favorites ?? []
  if (!films.length && !(own && ready)) return null

  async function save(next) {
    setSlot(null)
    try {
      setError('')
      const rows = await run(supabase.from('profiles').update({ favorites: next }).eq('id', user.id).select('id'))
      if (!rows.length) throw new Error('Your favorites could not be saved.')
      onSaved(); refreshProfile()
    } catch (e) { setError(e.message) }
  }
  function pick({ id, title, poster }) {
    const next = films.filter((f, i) => f.id !== id && i !== slot)
    next.splice(Math.min(slot, next.length), 0, { id, title, poster })
    save(next.slice(0, 4))
  }

  return (
    <>
      <h2 style={{ marginTop: 10 }}>Four favorites</h2>
      <Problem>{error}</Problem>
      <div className="f4">
        {[0, 1, 2, 3].map(i => films[i]
          ? <div key={i}><Poster movie={films[i]} />{own && <button className="fl" style={{ minHeight: 44, fontSize: 15 }} aria-label={`Change ${films[i].title}`} onClick={() => setSlot(i)}>Change</button>}</div>
          : own && <button key={i} className="fslot" onClick={() => setSlot(i)}>Add a favorite</button>)}
      </div>
      {slot !== null && <MoviePicker title="Pick a favorite" start={start} onPick={pick} onClose={() => setSlot(null)} />}
    </>
  )
}

function Rank({ points, own }) {
  const rank = rankOf(points)
  const from = rank.next ? points / (points + rank.next.in) : 1
  return (
    <Link href="/leaderboard" className="rank">
      <span><b>{rank.name}</b> {points} points</span>
      <i><i style={{ width: `${Math.round(from * 100)}%` }} /></i>
      {own && rank.next && <small>{rank.next.in} more to {rank.next.name}</small>}
    </Link>
  )
}

export default function ProfilePage({ params }) {
  const username = decodeURIComponent(use(params).username)
  const { user, ready } = useAuth()
  const page = useData(`${username}-${user?.id ?? ''}`, () => load(username, user?.id))
  const person = page.data?.profile
  const own = !!user && user.id === person?.id
  const list = useWatchlist()
  const points = useData(person && ready ? `points-${person.id}` : null, () => run(supabase.from('quiz_answers').select('key').eq('user_id', person.id).eq('correct', true)))
  const [tab, setTab] = useState('rated')
  const [error, setError] = useState('')

  if (page.loading) return <Loading />
  if (!person) return <div className="g load">{page.error ?? 'No one here has that username.'}</div>
  const { reviews, followers, following, isFollowing } = page.data
  const said = reviews.filter(r => r.content)

  async function toggleFollow() {
    const t = supabase.from('follows')
    try { setError(''); await run(isFollowing ? t.delete().eq('follower_id', user.id).eq('following_id', person.id) : t.insert({ follower_id: user.id, following_id: person.id })); page.reload() } catch (e) { setError(e.message) }
  }

  return (
    <>
      <div className="pf g">
        <Avatar person={person} />
        <div>
          <h1 className="ti">{person.full_name || person.username}</h1>
          <p className="sub">@{person.username}{person.location && `, ${person.location}`}</p>
          {person.bio && <p style={{ marginTop: 8 }}>{person.bio}</p>}
          <div className="nums">
            <span><b>{reviews.length}</b> rated</span><span><b>{followers}</b> {followers === 1 ? 'follower' : 'followers'}</span><span><b>{following}</b> following</span>
          </div>
          {points.data && <Rank points={points.data.length * POINTS} own={own} />}
          {own && <p style={{ marginTop: 10 }}>{genresOf(user).join(', ')} <Link className="lnk" href="/welcome">{genresOf(user).length ? 'Change genres' : 'Pick your genres'}</Link></p>}
        </div>
        {own ? <div className="acts"><Link className="btn s" href="/settings">Edit profile</Link><button className="btn s" onClick={leave}>Sign out</button></div>
          : user && <button className={`btn ${isFollowing ? 's' : ''}`} onClick={toggleFollow}>{isFollowing ? 'Following' : 'Follow'}</button>}
      </div>
      <div className="g">
        <Problem>{error}</Problem>
        <Favorites profile={person} own={own} start={reviews.map(fromRow)} onSaved={page.reload} />
        <div style={{ margin: 'clamp(40px,5vw,72px) 0 18px' }}>
          {own && ready ? <Chips options={[['rated', 'Rated'], ['want', 'Want to see']]} value={tab} onChange={setTab} /> : <h2 style={{ margin: 0 }}>Rated</h2>}
        </div>
        {tab === 'want' && own
          ? <><Problem>{list.error}</Problem><Strip>{(list.data ?? []).map(w => <Tile key={w.tmdb_id} movie={fromRow(w)} />)}</Strip>{list.data?.length === 0 && <p className="sub">Tap Want to see on a movie and it lands here.</p>}</>
          : <><Strip>{reviews.map(r => <Tile key={r.id} movie={fromRow(r)} sub={<><Stars n={r.rating} />{r.seen_format && ` ${r.seen_format}`}{r.rewatch && ', rewatch'}</>} />)}</Strip>{!reviews.length && <p className="sub">Nothing rated yet.</p>}</>}
        {said.length > 0 && <><h2>Reviews</h2><div className="qs">{said.map(r => <ReviewCard key={r.id} review={r} />)}</div></>}
      </div>
    </>
  )
}
