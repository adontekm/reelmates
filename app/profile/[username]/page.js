'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import ReviewCard from '@/components/ReviewCard'

export default function ProfilePage() {
  const { username } = useParams()
  const { user } = useAuth()
  const [profile, setProfile] = useState(null)
  const [reviews, setReviews] = useState([])
  const [followerCount, setFollowerCount] = useState(0)
  const [followingCount, setFollowingCount] = useState(0)
  const [isFollowing, setIsFollowing] = useState(false)
  const [loading, setLoading] = useState(true)

  const isOwnProfile = user && profile && user.id === profile.id

  useEffect(() => {
    fetchProfile()
  }, [username])

  async function fetchProfile() {
    const { data: profileData } = await supabase
      .from('profiles')
      .select('*')
      .eq('username', username)
      .single()

    if (!profileData) { setLoading(false); return }
    setProfile(profileData)

    const [{ data: reviewData }, { count: followers }, { count: following }, { data: followCheck }] = await Promise.all([
      supabase
        .from('reviews')
        .select(`*, profiles!reviews_author_id_fkey(username, full_name, avatar_url), likes(user_id)`)
        .eq('author_id', profileData.id)
        .order('created_at', { ascending: false }),
      supabase.from('follows').select('*', { count: 'exact', head: true }).eq('following_id', profileData.id),
      supabase.from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', profileData.id),
      user ? supabase.from('follows').select('*').eq('follower_id', user.id).eq('following_id', profileData.id).single() : { data: null },
    ])

    const formatted = (reviewData ?? []).map(r => ({
      ...r,
      likes: r.likes.map(l => l.user_id),
    }))

    setReviews(formatted)
    setFollowerCount(followers ?? 0)
    setFollowingCount(following ?? 0)
    setIsFollowing(!!followCheck)
    setLoading(false)
  }

  async function toggleFollow() {
    if (!user || !profile) return
    if (isFollowing) {
      await supabase.from('follows').delete().eq('follower_id', user.id).eq('following_id', profile.id)
      setFollowerCount(c => c - 1)
    } else {
      await supabase.from('follows').insert({ follower_id: user.id, following_id: profile.id })
      setFollowerCount(c => c + 1)
    }
    setIsFollowing(!isFollowing)
  }

  if (loading) return <div className="text-center text-gray-500 mt-20">Loading...</div>
  if (!profile) return <div className="text-center text-gray-500 mt-20">User not found.</div>

  return (
    <div>
      {/* Profile Header */}
      <div className="mb-8">
        <div className="flex items-start justify-between mb-4">
          <div className="w-16 h-16 rounded-full bg-gray-700 flex items-center justify-center text-2xl font-bold">
            {profile.full_name?.[0] ?? profile.username?.[0] ?? '?'}
          </div>
          {!isOwnProfile && user && (
            <button
              onClick={toggleFollow}
              className={`px-5 py-2 rounded-full text-sm font-semibold ${
                isFollowing
                  ? 'border border-gray-600 text-gray-300 hover:border-red-500 hover:text-red-400'
                  : 'bg-white text-black hover:bg-gray-200'
              }`}
            >
              {isFollowing ? 'Following' : 'Follow'}
            </button>
          )}
        </div>

        <h1 className="text-xl font-bold">{profile.full_name || profile.username}</h1>
        <p className="text-gray-400 text-sm">@{profile.username}</p>
        {profile.bio && <p className="text-gray-300 mt-2 text-sm">{profile.bio}</p>}
        {profile.location && <p className="text-gray-500 text-sm mt-1">📍 {profile.location}</p>}

        <div className="flex gap-6 mt-4 text-sm">
          <div><span className="font-bold text-white">{reviews.length}</span> <span className="text-gray-400">reviews</span></div>
          <div><span className="font-bold text-white">{followerCount}</span> <span className="text-gray-400">followers</span></div>
          <div><span className="font-bold text-white">{followingCount}</span> <span className="text-gray-400">following</span></div>
        </div>
      </div>

      {/* Reviews */}
      <h2 className="text-lg font-bold mb-4">Reviews</h2>
      {reviews.length === 0 ? (
        <p className="text-gray-500 text-center mt-8">No reviews yet.</p>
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
