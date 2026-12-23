'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { getMovie, getPosterUrl } from '@/lib/tmdb'
import { supabase } from '@/lib/supabase'
import ReviewCard from '@/components/ReviewCard'
import Link from 'next/link'

export default function MoviePage() {
  const { id } = useParams()
  const [movie, setMovie] = useState(null)
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const [movieData, { data: reviewData }] = await Promise.all([
        getMovie(id),
        supabase
          .from('reviews')
          .select(`*, profiles!reviews_author_id_fkey(username, full_name, avatar_url), likes(user_id)`)
          .eq('tmdb_id', id)
          .order('created_at', { ascending: false }),
      ])

      setMovie(movieData)
      setReviews((reviewData ?? []).map(r => ({ ...r, likes: r.likes.map(l => l.user_id) })))
      setLoading(false)
    }
    load()
  }, [id])

  if (loading) return <div className="text-center text-gray-500 mt-20">Loading...</div>
  if (!movie) return <div className="text-center text-gray-500 mt-20">Movie not found.</div>

  const avgRating = reviews.length
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : null

  return (
    <div>
      {/* Movie Header */}
      <div className="flex gap-5 mb-8">
        {movie.poster_path && (
          <img
            src={getPosterUrl(movie.poster_path)}
            alt={movie.title}
            className="w-28 rounded-xl object-cover flex-shrink-0"
          />
        )}
        <div className="flex-1">
          <h1 className="text-2xl font-bold leading-tight">{movie.title}</h1>
          <p className="text-gray-400 text-sm mt-1">{movie.release_date?.slice(0, 4)}</p>
          {movie.genres?.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {movie.genres.map(g => (
                <span key={g.id} className="text-xs bg-gray-800 text-gray-300 px-2 py-1 rounded-full">{g.name}</span>
              ))}
            </div>
          )}
          {movie.overview && (
            <p className="text-gray-400 text-sm mt-3 leading-relaxed line-clamp-4">{movie.overview}</p>
          )}
          {avgRating && (
            <p className="mt-3 text-yellow-400 font-semibold">★ {avgRating} <span className="text-gray-500 font-normal text-sm">({reviews.length} reviews)</span></p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold">Reviews</h2>
        <Link
          href={`/review/new?movie=${id}`}
          className="bg-white text-black text-sm font-semibold px-4 py-2 rounded-full hover:bg-gray-200"
        >
          + Review
        </Link>
      </div>

      {reviews.length === 0 ? (
        <p className="text-gray-500 text-center mt-8">No reviews yet. Be the first!</p>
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
