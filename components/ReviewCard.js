'use client'

import Link from 'next/link'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { getPosterUrl } from '@/lib/tmdb'

function StarRating({ rating }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <span key={i} style={{ color: i <= rating ? '#f5c518' : '#3d2b1f', fontSize: '1rem' }}>★</span>
      ))}
    </div>
  )
}

export default function ReviewCard({ review }) {
  const { user } = useAuth()
  const [likes, setLikes] = useState(review.likes ?? [])
  const liked = user && likes.includes(user.id)

  async function toggleLike() {
    if (!user) return
    if (liked) {
      await supabase.from('likes').delete().eq('user_id', user.id).eq('review_id', review.id)
      setLikes(prev => prev.filter(id => id !== user.id))
    } else {
      await supabase.from('likes').insert({ user_id: user.id, review_id: review.id })
      setLikes(prev => [...prev, user.id])
    }
  }

  return (
    <div className="rounded-xl p-4 flex gap-4" style={{ background: '#1a0f0a', border: '1px solid #3d2b1f', boxShadow: '0 2px 12px rgba(0,0,0,0.5)' }}>
      {review.poster_path && (
        <Link href={`/movie/${review.tmdb_id}`} className="flex-shrink-0">
          <img
            src={getPosterUrl(review.poster_path)}
            alt={review.movie_title}
            width={60}
            height={90}
            className="rounded-lg object-cover"
            style={{ border: '1px solid #3d2b1f' }}
          />
        </Link>
      )}

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2 mb-1">
          <div>
            <Link href={`/profile/${review.profiles?.username}`}
              className="font-bold hover:underline"
              style={{ color: '#f5c518', fontFamily: 'Georgia, serif' }}
            >
              {review.profiles?.full_name || review.profiles?.username}
            </Link>
            <span className="text-sm ml-2" style={{ color: '#8a6a4a' }}>@{review.profiles?.username}</span>
          </div>
          <span className="text-xs whitespace-nowrap" style={{ color: '#5a3e2b' }}>
            {new Date(review.created_at).toLocaleDateString()}
          </span>
        </div>

        <Link href={`/movie/${review.tmdb_id}`}
          className="text-sm font-semibold uppercase tracking-wide hover:underline"
          style={{ color: '#c9a96e', fontFamily: 'Georgia, serif' }}
        >
          {review.movie_title}
        </Link>

        <div className="my-1">
          <StarRating rating={review.rating} />
        </div>

        {review.content && (
          <p className="text-sm mt-2 leading-relaxed" style={{ color: '#d4b896' }}>{review.content}</p>
        )}

        {review.spoiler && (
          <span className="text-xs mt-1 inline-block" style={{ color: '#cc3333' }}>⚠ Spoilers</span>
        )}

        <button
          onClick={toggleLike}
          className="mt-3 flex items-center gap-1.5 text-sm transition-colors"
          style={{ color: liked ? '#cc3333' : '#5a3e2b' }}
          onMouseEnter={e => !liked && (e.currentTarget.style.color = '#cc3333')}
          onMouseLeave={e => !liked && (e.currentTarget.style.color = '#5a3e2b')}
        >
          {liked ? '♥' : '♡'} {likes.length}
        </button>
      </div>
    </div>
  )
}
