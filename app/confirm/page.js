'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { openEmailLink } from '@/lib/auth'

const NEXT = { email: '/welcome', recovery: '/reset', email_change: '/settings' }

// Every link in our emails lands here. It works on any device, not just the one they signed up on.
export default function ConfirmPage() {
  const router = useRouter()
  const [state, setState] = useState({})
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const type = params.get('type')
    let live = true
    openEmailLink(params.get('token_hash'), type).then(
      signedIn => live && (signedIn ? router.replace(NEXT[type] ?? '/') : setState({ half: true })),
      () => live && setState({ bad: true })
    )
    return () => { live = false }
  }, [router])

  if (state.half) return <div className="auth"><h1>One more tap</h1><p style={{ marginTop: 14 }}>Now open the email we sent to your other address and tap the link there too.</p></div>
  if (state.bad) return (
    <div className="auth">
      <h1>That link has expired</h1>
      <p style={{ marginTop: 14 }}>Links work once, for a short time. If you already confirmed, just log in. If not, logging in lets you send a new one.</p>
      <Link className="btn" href="/login">Log in</Link>
      <Link className="lnk" href="/reset">Forgot your password?</Link>
    </div>
  )
  return <p className="load g" role="status">Confirming</p>
}
