'use client'

import Link from 'next/link'
import { useAuth } from '@/context/AuthContext'
import { signOut } from '@/lib/auth'

export default function Navbar() {
  const { user, profile } = useAuth()

  async function handleSignOut() {
    await signOut()
    window.location.href = '/login'
  }

  return (
    <nav className="fixed top-0 left-0 right-0 z-50" style={{ background: '#0d0608', borderBottom: '2px solid #f5c518', boxShadow: '0 2px 20px #f5c51833' }}>
      {/* Film strip bar */}
      <div className="film-strip h-2 w-full" style={{ background: '#1a0f0a', borderBottom: '1px solid #3d2b1f' }} />

      <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-2xl font-black tracking-widest uppercase marquee-text" style={{ color: '#f5c518', fontFamily: 'Georgia, serif', letterSpacing: '0.15em' }}>
            🎬 ReelMates
          </span>
        </Link>

        <div className="flex items-center gap-4">
          {user ? (
            <>
              {[
                { href: '/search', label: 'Search' },
                { href: '/groups', label: 'Groups' },
                { href: '/outings', label: 'Outings' },
                { href: `/profile/${profile?.username}`, label: 'Profile' },
              ].map(({ href, label }) => (
                <Link key={href} href={href}
                  className="text-sm font-medium uppercase tracking-wider transition-colors"
                  style={{ color: '#c9a96e', fontFamily: 'Georgia, serif' }}
                  onMouseEnter={e => e.target.style.color = '#f5c518'}
                  onMouseLeave={e => e.target.style.color = '#c9a96e'}
                >
                  {label}
                </Link>
              ))}
              <button onClick={handleSignOut}
                className="text-sm font-medium uppercase tracking-wider"
                style={{ color: '#c9a96e', fontFamily: 'Georgia, serif' }}
                onMouseEnter={e => e.target.style.color = '#f5c518'}
                onMouseLeave={e => e.target.style.color = '#c9a96e'}
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link href="/login"
                className="text-sm font-medium uppercase tracking-wider"
                style={{ color: '#c9a96e', fontFamily: 'Georgia, serif' }}
              >
                Login
              </Link>
              <Link href="/signup"
                className="text-sm font-black uppercase tracking-wider px-4 py-1.5 rounded"
                style={{ background: '#f5c518', color: '#0a0608', fontFamily: 'Georgia, serif' }}
              >
                Sign Up
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Film strip bar */}
      <div className="film-strip h-2 w-full" style={{ background: '#1a0f0a', borderTop: '1px solid #3d2b1f' }} />
    </nav>
  )
}
