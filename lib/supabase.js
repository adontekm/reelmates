import { createBrowserClient } from '@supabase/ssr'

export const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)

// When a saved sign-in has expired, Supabase clears it and the person just sees Log in. It also logs that as an
// error, which fills the screen with a warning during development. It is expected, so log it quietly instead.
if (typeof window !== 'undefined') {
  const log = console.error
  console.error = (...args) => (args[0]?.name === 'AuthApiError' && /refresh token/i.test(args[0].message) ? console.warn('Saved sign-in expired. Log in again.') : log(...args))
}
