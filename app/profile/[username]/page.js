'use client'

import Link from 'next/link'
import { use, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { leave } from '@/lib/auth'
import { useData } from '@/lib/useData'
import { REVIEW, latest, run } from '@/lib/db'
import { POINTS, rankOf } from '@/lib/taste'
import { fromRow } from '@/lib/movies'
import { linkName, photoUrl } from '@/lib/people'
import { Chips, Dialog, Loading, Problem, Still, Strip, Tile, colorOf } from '@/components/ui'
import { useWatchlist } from '@/components/theaters'
import { SHOW_POINTS } from '@/lib/brand'
import { PER_DAY, tierOf } from '@/lib/tickets'
import Favorites from '@/components/Favorites'
import { Dot } from '@/context/OnlineContext'
import { unblock } from '@/lib/safety'
import Safety from '@/components/Safety'
import FollowButton from '@/components/FollowButton'
import FollowList from '@/components/FollowList'
import MonthTitle from '@/components/MonthTitle'
import GenreForm from '@/components/GenreForm'
import Ticket from '@/components/Ticket'
import ReviewWall from '@/components/ReviewWall'

async function load(username, me) {
  const profile = await run(supabase.from('profiles').select('*').eq('username', username).maybeSingle())
  if (!profile) return null
  const own = me === profile.id
  const [reviews, [counts], follow, back, asked, waiting, barred] = await Promise.all([
    run(supabase.from('reviews').select(REVIEW).eq('author_id', profile.id).order('created_at', { ascending: false })),
    run(supabase.rpc('follow_counts', { pid: profile.id })),
    me ? run(supabase.from('follows').select('follower_id').eq('follower_id', me).eq('following_id', profile.id)) : [],
    me ? run(supabase.from('follows').select('follower_id').eq('follower_id', profile.id).eq('following_id', me)) : [],
    me && !own ? run(supabase.from('follow_requests').select('following_id').eq('follower_id', me).eq('following_id', profile.id)) : [],
    own ? run(supabase.from('follow_requests').select('follower_id').eq('following_id', me)) : [],
    me && !own ? run(supabase.from('user_blocks').select('blocked_id').eq('blocker_id', me).eq('blocked_id', profile.id)) : [],
  ])
  const state = follow.length ? 'on' : asked.length ? 'asked' : 'off'
  // Friends follow each other. Only they can open the lists, and only followers see a private page.
  return { profile, reviews: latest(reviews), ...counts, state, barred: barred.length > 0, waiting: waiting.length, friends: own || (follow.length > 0 && back.length > 0), locked: profile.is_private && !own && !follow.length }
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

// Where they are this year. People looking at someone else see the tier and not the countdown.
function Tier({ reviews, own }) {
  const now = tierOf(reviews)
  const last = tierOf(reviews, now.year - 1)
  if (!own && !now.name && !last.name) return null
  return (
    <section className="tier">
      <div><small>{now.year}</small><b>{now.name ?? 'No tier yet'}</b><span className="sub">{now.count} {now.count === 1 ? 'ticket' : 'tickets'} this year{last.name && `. ${last.name} in ${last.year}`}</span></div>
      {own && now.next && <div><i><i style={{ width: `${Math.round(now.next.from * 100)}%` }} /></i><p><b>{now.next.in} more</b> to {now.next.name}</p><small className="sub">Up to {PER_DAY} a day count. Starts over January 1.</small></div>}
    </section>
  )
}

export default function ProfilePage({ params }) {
  const username = decodeURIComponent(use(params).username)
  const { user, ready } = useAuth()
  const page = useData(`${username}-${user?.id ?? ''}`, () => load(username, user?.id))
  const person = page.data?.profile
  const own = !!user && user.id === person?.id
  const list = useWatchlist()
  const points = useData(SHOW_POINTS && person && ready ? `points-${person.id}` : null, () => run(supabase.from('quiz_answers').select('key').eq('user_id', person.id).eq('correct', true)))
  const [tab, setTab] = useState('rated')
  const [count, setCount] = useState(12)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(null) // 'followers', 'following' or 'genres'

  if (page.loading) return <Loading />
  if (!person) return <div className="g load">{page.error ?? 'No one here has that username.'}</div>
  const { reviews, followers, following, state, waiting, friends, locked, barred } = page.data
  const said = reviews.filter(r => r.said)
  const first = (person.full_name || person.username).split(' ')[0]

  const people = (kind, n, label) => (friends ? <button onClick={() => setOpen(kind)}><b>{n}</b>{label}</button> : <span title="Only friends can open this"><b>{n}</b>{label}</span>)

  return (
    <>
      <div className="pb-w">
      {person.favorites?.[0] && <div className="pb-s" aria-hidden="true"><Still key={person.favorites[0].id} movie={person.favorites[0]} size="w1280" /></div>}
      <div className="pb g">
      <aside>
        <div className="pass">
          {locked ? <div className="pass-t"><span>Followers only</span><b>Private page</b></div> : <MonthTitle person={person} reviews={reviews} own={own} />}
          <div className="pass-p" style={{ background: colorOf(person) }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {person.avatar_url ? <img src={photoUrl(person.avatar_url)} alt="" /> : <>{(person.full_name || person.username)[0].toUpperCase()}{own && <Link href="/settings">Add your photo</Link>}</>}
          </div>
          {own && person.is_private && <Link className="pass-l" href="/settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7.5a5 5 0 0 1 10 0V10M5 10h14v10H5z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" /></svg><span><b>Your page is private</b>Only people you let in see your tickets and reviews.</span></Link>}
          <div className="pass-i">
            <h1>{person.full_name || person.username}<Dot person={person} /></h1>
            {person.roles?.length > 0 && <p><b>{person.roles.join(', ')}</b></p>}
            <p className="pass-u">@{person.username}{person.location && `, ${person.location}`}</p>
            {person.bio && <p className="pass-b">{person.bio}</p>}
            {person.links?.length > 0 && <p className="lks">{person.links.map(l => <a key={l} className="lnk" href={l} target="_blank" rel="noreferrer nofollow ugc">{linkName(l)}</a>)}</p>}
            {(own || person.genres?.length > 0) && <div className="gen">{(person.genres ?? []).map(g => <span key={g}>{g}</span>)}{own && <button className="lnk" onClick={() => setOpen('genres')}>{person.genres?.length ? 'Change' : 'Pick your genres'}</button>}</div>}
            {points.data && <Rank points={points.data.length * POINTS} own={own} />}
            <div className="nums">
              {!locked && <span><b>{reviews.length}</b>rated</span>}{people('followers', followers, followers === 1 ? 'follower' : 'followers')}{people('following', following, 'following')}
            </div>
          </div>
        </div>
        {waiting > 0 && <button className="btn main ask" onClick={() => setOpen('followers')}>{waiting === 1 ? 'Someone wants' : `${waiting} people want`} to follow you</button>}
        {own ? <div className="acts"><Link className="btn s" href="/settings">Edit profile</Link><button className="btn s" onClick={leave}>Sign out</button></div>
          : barred ? <div className="acts"><span className="sub">You blocked {person.full_name || person.username}.</span><button className="btn s" onClick={async () => { try { await unblock(user.id, person.id); page.reload() } catch (e) { setError(e.message) } }}>Unblock</button></div>
          : user && <div className="acts"><FollowButton key={`${person.id}-${state}`} me={user.id} person={person} state={state} onChange={page.reload} onError={setError} /><Safety label="Report or block" what="profile" id={person.id} uid={person.id} person={person} /></div>}
      </aside>
      <div>
        <Problem>{error}</Problem>
        {(own || person.favorites?.length > 0) && <h2 style={{ marginTop: 0 }}>{own ? 'Your four favorites' : 'Four favorites'}</h2>}
        <Favorites profile={person} own={own} onSaved={page.reload} />
        {locked ? <div className="lock"><h2>{first} keeps this page private</h2><p>{!user ? 'Log in and ask to follow them to see their tickets and reviews.' : state === 'asked' ? `You asked to follow ${first}. If they let you in, their tickets and reviews show up here.` : `Ask to follow ${first} to see their tickets and reviews.`}</p></div> : <>
        <Tier reviews={reviews} own={own} />
        <div style={{ margin: '34px 0 18px' }}>
          {own && ready ? <Chips options={[['rated', 'Your tickets'], ['want', 'Want to see']]} value={tab} onChange={setTab} /> : <h2 style={{ margin: 0 }}>{own ? 'Your tickets' : `${first}’s tickets`}</h2>}
        </div>
        {tab === 'want' && own
          ? <><Problem>{list.error}</Problem><Strip>{(list.data ?? []).map(w => <Tile key={w.tmdb_id} movie={fromRow(w)} />)}</Strip>{list.data?.length === 0 && <p className="sub">Tap Want to see on a movie and it lands here.</p>}</>
          : <><div className="tks">{reviews.slice(0, count).map(r => <Ticket key={r.id} review={r} person={own ? person : undefined} />)}</div>
            {reviews.length > count && <button className="btn s" style={{ marginTop: 16 }} onClick={() => setCount(c => c + 24)}>Show more tickets</button>}
            {!reviews.length && <p className="sub">{own ? 'Rate a movie and your first ticket lands here.' : 'No tickets yet.'}</p>}</>}
        </>}
      </div>
      </div>
      </div>
      <div className="g">
        {open === 'genres' && <Dialog title="Your genres" onClose={() => setOpen(null)}><GenreForm onSaved={() => { setOpen(null); page.reload() }} /></Dialog>}
        {(open === 'followers' || open === 'following') && <FollowList key={`${open}-${person.id}`} person={person} kind={open} onClose={() => setOpen(null)} onChange={page.reload} />}
        {said.length > 0 && <><h2>{own ? 'What you said' : `What ${first} said`}</h2><ReviewWall key={person.id} reviews={said} films /></>}
      </div>
    </>
  )
}
