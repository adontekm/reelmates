'use client'

import Link from 'next/link'
import { useAuth } from '@/context/AuthContext'

// The start of Crew. Project posts come in a later step, so this only says what's on the way.
export default function CrewPage() {
  const { user, profile, loading } = useAuth()
  const set = profile?.roles?.length > 0
  return (
    <div className="g crew">
      <h1>Making something?</h1>
      <p className="lead">Crew is where you’ll find people to make it with. Post your project, say who you need, and people nearby tell you they’re in.</p>
      {loading || (user && !profile) ? null : set
        ? <p className="sub"><b>Crew isn’t open yet, but you’re ready for it.</b> People will see you as {profile.roles.join(', ')}{profile.location && ` in ${profile.location}`}.</p>
        : <><p className="sub">Crew isn’t open yet. {user ? 'Add what you do in film so people can find you when it is.' : 'Sign up so people can find you when it is.'}</p>
          <Link className="btn" href={user ? '/settings' : '/signup'}>{user ? 'Add what you do' : 'Sign up'}</Link></>}
    </div>
  )
}
