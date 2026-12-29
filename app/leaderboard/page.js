'use client'

import Link from 'next/link'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useData } from '@/lib/useData'
import { run } from '@/lib/db'
import { POINTS, rankOf } from '@/lib/taste'
import { Avatar, Chips, Loading, Problem } from '@/components/ui'

// Adds points up in the browser from the latest 1,000 right answers. Move this into the database before that fills up.
async function load(span) {
  let query = supabase.from('quiz_answers').select('user_id, profiles(username, full_name, avatar_url)').eq('correct', true).order('created_at', { ascending: false }).limit(1000)
  if (span === 'week') query = query.gte('created_at', new Date(Date.now() - 7 * 864e5).toISOString())
  const people = new Map()
  for (const row of await run(query)) {
    const p = people.get(row.user_id) ?? { ...row.profiles, id: row.user_id, points: 0 }
    p.points += POINTS
    people.set(row.user_id, p)
  }
  return [...people.values()].sort((a, b) => b.points - a.points).slice(0, 50)
}

export default function LeaderboardPage() {
  const { user, loading, ready } = useAuth()
  const [span, setSpan] = useState('week')
  const board = useData(user && ready ? `board-${span}` : null, () => load(span))

  return (
    <div className="g" style={{ maxWidth: 860, margin: '0 auto', paddingTop: 14 }}>
      <h1>Leaderboard</h1>
      <p className="sub" style={{ margin: '10px 0 18px' }}>Ten points for every film question you get right. <Link className="lnk" href="/for-you">Play a round</Link></p>
      {!loading && !user ? <Link className="btn" href="/login">Log in to see it</Link> : <>
        <Chips options={[['week', 'This week'], ['all', 'All time']]} value={span} onChange={setSpan} />
        <Problem>{board.error}</Problem>
        {board.loading ? <Loading /> : board.data?.length ? (
          <ol className="lb">{board.data.map((p, i) => (
            <li key={p.id} className={p.id === user.id ? 'me' : ''}>
              <span className="no">{i + 1}</span><Avatar person={p} />
              <span><Link href={`/profile/${p.username}`}><b>{p.full_name || p.username}</b></Link>{span === 'all' && <small>{rankOf(p.points).name}</small>}</span>
              <span className="pt">{p.points}</span>
            </li>
          ))}</ol>
        ) : <p className="sub" style={{ marginTop: 20 }}>No one has scored yet. The top spot is open.</p>}
      </>}
    </div>
  )
}
