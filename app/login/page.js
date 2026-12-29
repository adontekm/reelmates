'use client'

import { useState } from 'react'
import { signIn } from '@/lib/auth'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/context/AuthContext'
import { takeInvite } from '@/lib/groups'
import CheckEmail from '@/components/CheckEmail'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const router = useRouter()
  const { gone } = useAuth()

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const { user } = await signIn(email, password)
      router.push(user.user_metadata?.genres?.length ? takeInvite() ?? '/' : '/welcome')
    } catch (err) {
      if (err.code === 'email_not_confirmed') setConfirm(true)
      else setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (confirm) return <CheckEmail email={email} onLogin={() => setConfirm(false)} />

  return (
    <div>
      <div className="auth">
        <h1>Welcome back</h1>
        <p className="sub" style={{ marginTop: 14 }}>{gone ? 'You were signed out. Log in to pick up where you left off.' : 'Good to see you.'}</p>

        <form onSubmit={handleSubmit}>
          <label>Email
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
          /></label>
          <label>Password
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
          /></label>
          {error && <p className="err" role="alert">{error}</p>}
          <button
            className="btn"
            type="submit"
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <Link className="lnk" href="/reset" style={{ marginTop: 10 }}>Forgot your password?</Link>
        <p style={{ marginTop: 6 }}>
          Don’t have an account?{' '}
          <Link href="/signup" style={{ textDecoration: 'underline' }}>Sign up</Link>
        </p>
      </div>
    </div>
  )
}
