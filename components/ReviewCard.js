'use client'

import Link from 'next/link'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { Name } from '@/context/OnlineContext'
import Safety from './Safety'
import Meme from './Meme'
import { Avatar, Spoiler, Stars } from './ui'

// Hearts on a review. Shows the change right away and puts it back if it didn't save.
export function useLike(r, onLikes) {
  const { user } = useAuth()
  const [likes, setLikes] = useState(r.likes.map(l => l.user_id))
  const liked = !!user && likes.includes(user.id)

  async function toggleLike() {
    if (!user) return
    const before = likes
    setLikes(liked ? likes.filter(id => id !== user.id) : [...likes, user.id])
    const t = supabase.from('likes')
    const { error } = await (liked ? t.delete().eq('user_id', user.id).eq('review_id', r.id) : t.insert({ user_id: user.id, review_id: r.id }))
    if (error) return setLikes(before)
    onLikes?.(liked ? r.likes.filter(l => l.user_id !== user.id) : [...r.likes, { user_id: user.id }])
  }

  return { likes: likes.length, liked, toggle: toggleLike, canLike: !!user }
}

export default function ReviewCard({ review: r, blue, onLikes }) {
  const { likes, liked, toggle, canLike } = useLike(r, onLikes)
  const said = <>{r.meme && <Meme review={r} />}{r.content && <p>{r.content}</p>}</>
  return (
    <article className={`q ${blue ? 'k' : ''}`}>
      {r.said ? (r.spoiler ? <Spoiler>{said}</Spoiler> : said) : <p>{r.movie_title}</p>}
      <div className="who">
        <Avatar person={r.profiles} />
        <div>
          <Link href={`/profile/${r.profiles?.username}`}><b><Name person={r.profiles} /></b></Link> <Stars n={r.rating} />
          <small><Link href={`/movie/${r.tmdb_id}`}>{r.movie_title}</Link>{r.seen_format && `, ${r.seen_format === 'At home' ? 'at home' : r.seen_format === 'Regular theater' ? 'in a theater' : `in ${r.seen_format}`}`}{r.rewatch && ', rewatch'}</small>
        </div>
        <button className="like" aria-pressed={liked} aria-label={`${liked ? 'Unlike' : 'Like'}, ${likes}`} disabled={!canLike} onClick={toggle}>{liked ? '♥' : '♡'} {likes}</button>
        <Safety what="review" id={r.id} uid={r.author_id} person={r.profiles} />
      </div>
    </article>
  )
}
