import { createBrowserClient } from '@supabase/ssr'

export const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)

// Did this page open from a link in a reset-password email? 'ok' means the link worked and they are signed in,
// 'bad' means it was used, too old or opened in another browser, null means there was no link.
// The library signs them in but doesn't say it was for a reset, so it is worked out here. It takes the code out of
// the address only when the link worked.
const params = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search)
const fromLink = !!params && window.location.pathname === '/reset' && (params.has('code') || params.has('error'))
export const resetLink = fromLink
  ? supabase.auth.initialize().then(({ error }) => (error || /[?&](code|error)=/.test(window.location.search) ? 'bad' : 'ok'), () => 'bad')
  : Promise.resolve(null)

// When a saved sign-in has expired, Supabase clears it and the person just sees Log in. It also logs that as an
// error, which fills the screen with a warning during development. It is expected, so log it quietly instead.
if (typeof window !== 'undefined') {
  const log = console.error
  console.error = (...args) => (args[0]?.name === 'AuthApiError' && /refresh token/i.test(args[0].message) ? console.warn('Saved sign-in expired. Log in again.') : log(...args))
}
