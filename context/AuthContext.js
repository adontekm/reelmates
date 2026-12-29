'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { accountExists, getProfile, needsCode, signOut } from '@/lib/auth'
import TwoStep from '@/components/TwoStep'
import { POINTS } from '@/lib/taste'

const AuthContext = createContext({})

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  // True once the database update in supabase/migrations has been run. Null while checking.
  const [ready, setReady] = useState(null)
  // True when the account uses 2-step sign-in and this browser hasn't entered the code yet.
  const [locked, setLocked] = useState(false)
  // True after opening the link in a reset-password email.
  const [recovering, setRecovering] = useState(false)
  // True for the main account, which can see reports. Null while checking.
  const [admin, setAdmin] = useState(null)
  // True when the main account suspended them. They can read, and the database refuses the rest.
  const [suspended, setSuspended] = useState(false)
  const router = useRouter()

  useEffect(() => {
    // Only store the user here. Calling Supabase inside this callback can lock up sign-in.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Keep the same object on token refreshes, but take the new one when details like genres change.
      setUser(old => (event !== 'USER_UPDATED' && old?.id === session?.user?.id ? old : session?.user ?? null))
      setLoading(false)
      if (event === 'MFA_CHALLENGE_VERIFIED') setLocked(false)
      if (event === 'PASSWORD_RECOVERY') { setRecovering(true); router.push('/reset') }
    })
    return () => subscription.unsubscribe()
  }, [router])

  // A sign-in can disappear while a page is open, when it ends in another tab or the cookies are cleared. Without this
  // the page still looks signed in while nothing they press works.
  const [gone, setGone] = useState(false)
  const here = !!user
  useEffect(() => {
    if (!here) return
    let live = true
    const check = async () => {
      if (document.hidden) return
      const { data, error } = await supabase.auth.getSession()
      if (!live || error || data.session) return // An error can just mean no internet.
      setUser(null); setGone(true); router.push('/login')
    }
    const timer = setInterval(check, 15e3)
    const on = ['rm-check', 'focus'], stop = () => { live = false; clearInterval(timer); on.forEach(e => window.removeEventListener(e, check)); document.removeEventListener('visibilitychange', check) }
    on.forEach(e => window.addEventListener(e, check)); document.addEventListener('visibilitychange', check)
    return stop
  }, [here, router])

  // Signed in, but this account has no profile yet. The navbar sends them to /welcome to finish.
  const [needsProfile, setNeedsProfile] = useState(false)

  // Points from right answers, shown in the top bar. Null until loaded.
  const [points, setPoints] = useState(null)
  const addPoints = useCallback(n => setPoints(p => (p ?? 0) + n), [])

  const id = user?.id
  const refreshProfile = useCallback(async () => {
    if (!user) return
    const found = await getProfile(user)
    setProfile(found); setNeedsProfile(!found)
  }, [user])

  useEffect(() => {
    if (!id) return
    let live = true
    needsCode().then(yes => live && setLocked(yes))
    getProfile(user).then(async p => {
      // The account behind this sign-in was deleted. Sign out, or nothing they save would work.
      if (!p && !await accountExists()) return signOut()
      if (live) { setProfile(p); setNeedsProfile(!p) }
    }, e => console.error('Profile did not load:', e.message))
    supabase.rpc('suspended').then(({ data }) => live && setSuspended(data === true))
    supabase.from('app_admins').select('user_id').eq('user_id', id).then(({ data }) => live && setAdmin(!!data?.length))
    supabase.from('quiz_answers').select('key').limit(1).then(({ error }) => live && setReady(!error))
    supabase.from('quiz_answers').select('key', { count: 'exact', head: true }).eq('user_id', id).eq('correct', true).then(({ count, error }) => live && setPoints(error ? null : (count ?? 0) * POINTS))
    return () => { live = false }
    // Only the account matters here, not every change to its details.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  return (
    <AuthContext.Provider value={{ user, profile: user ? profile : null, loading, needsProfile: !!user && needsProfile, ready: user ? ready : false, points: user ? points : null, addPoints, refreshProfile, recovering, admin: user ? admin : false, suspended: !!user && suspended, gone: !user && gone }}>
      {user && locked ? <TwoStep /> : children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
