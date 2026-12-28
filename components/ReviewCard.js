'use client'

import Link from 'next/link'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { Avatar, Spoiler, Stars } from './ui'

export default function ReviewCard({ review: r, blue }) {
  const { user } = useAuth()
  const [likes, setLikes] = useState(r.likes.map(l => l.user_id))
  const liked = !!user && likes.includes(user.id)

  async function toggleLike() {
    if (!user) return
    const before = likes
    setLikes(liked ? likes.filter(id => id !== user.id) : [...likes, user.id])
    const t = supabase.from('likes')
    const { error } = await (liked ? t.delete().eq('user_id', user.id).eq('review_id', r.id) : t.insert({ user_id: user.id, review_id: r.id }))
    if (error) setLikes(before)
  }

  return (
    <article className={`q ${blue ? 'k' : ''}`}>
      {r.content ? (r.spoiler ? <Spoiler><p>{r.content}</p></Spoiler> : <p>{r.content}</p>) : <p>{r.movie_title}</p>}
      <div className="who">
        <Avatar person={r.profiles} />
        <div>
          <Link href={`/profile/${r.profiles?.username}`}><b>{r.profiles?.full_name || r.profiles?.username}</b></Link> <Stars n={r.rating} />
          <small><Link href={`/movie/${r.tmdb_id}`}>{r.movie_title}</Link>{r.seen_format && `, ${r.seen_format === 'At home' ? 'at home' : r.seen_format === 'Regular theater' ? 'in a theater' : `in ${r.seen_format}`}`}{r.rewatch && ', rewatch'}</small>
        </div>
        <button className="like" aria-pressed={liked} aria-label={`${liked ? 'Unlike' : 'Like'}, ${likes.length}`} disabled={!user} onClick={toggleLike}>{liked ? '♥' : '♡'} {likes.length}</button>
      </div>
    </article>
  )
}
