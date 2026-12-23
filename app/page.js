'use client'

import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import ReviewCard from '@/components/ReviewCard'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export default function HomePage() {
  const { user, loading } = useAuth()
  const [reviews, setReviews] = useState([])
  const [fetching, setFetching] = useState(true)

  useEffect(() => {
    if (loading) return
    if (!user) { setFetching(false); return }
    fetchFeed()
  }, [user, loading])

  async function fetchFeed() {
    const { data: followData } = await supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', user.id)

    const followingIds = followData?.map(f => f.following_id) ?? []
    const ids = [...followingIds, user.id]

    const { data, error } = await supabase
      .from('reviews')
      .select(`*, profiles!reviews_author_id_fkey(username, full_name, avatar_url), likes(user_id)`)
      .in('author_id', ids)
      .order('created_at', { ascending: false })
      .limit(50)

const formatted = (data ?? []).map(r => ({
      ...r,
      likes: r.likes.map(l => l.user_id),
    }))

    setReviews(formatted)
    setFetching(false)
  }

  if (loading || fetching) {
    return <div className="text-center text-gray-500 mt-20">Loading...</div>
  }

  if (!user) {
    return (
      <div className="text-center mt-20">
        <p className="text-sm uppercase tracking-widest mb-3" style={{ color: '#f5c518', fontFamily: 'Georgia, serif' }}>Now Playing</p>
        <h1 className="text-4xl font-black uppercase tracking-widest mb-4 marquee-text" style={{ color: '#f5c518', fontFamily: 'Georgia, serif' }}>
          ReelMates
        </h1>
        <div className="mx-auto mb-6" style={{ width: '60px', height: '2px', background: '#f5c518', boxShadow: '0 0 8px #f5c518' }} />
        <p className="mb-8 text-lg" style={{ color: '#c9a96e', fontFamily: 'Georgia, serif' }}>
          Share reviews. Find your crew. Hit the movies.
        </p>
        <div className="flex gap-4 justify-center">
          <Link href="/signup"
            className="font-black uppercase tracking-wider px-6 py-3 rounded"
            style={{ background: '#f5c518', color: '#0a0608', fontFamily: 'Georgia, serif' }}
          >
            Get Started
          </Link>
          <Link href="/login"
            className="font-bold uppercase tracking-wider px-6 py-3 rounded"
            style={{ border: '1px solid #f5c518', color: '#f5c518', fontFamily: 'Georgia, serif' }}
          >
            Sign In
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-black uppercase tracking-widest" style={{ color: '#f5c518', fontFamily: 'Georgia, serif' }}>
          — Now Showing —
        </h2>
        <Link
          href="/review/new"
          className="text-sm font-black uppercase tracking-wider px-4 py-2 rounded"
          style={{ background: '#f5c518', color: '#0a0608', fontFamily: 'Georgia, serif' }}
        >
          + Review
        </Link>
      </div>

      {reviews.length === 0 ? (
        <div className="text-center mt-16" style={{ color: '#5a3e2b' }}>
          <p className="mb-2">Your feed is empty.</p>
          <p className="text-sm">Follow people or <Link href="/review/new" style={{ color: '#f5c518' }} className="underline">write your first review</Link>.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map(review => (
            <ReviewCard key={review.id} review={review} />
          ))}
        </div>
      )}
    </div>
  )
}
