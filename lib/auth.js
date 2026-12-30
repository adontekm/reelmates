import { createClient } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { dropAllCrewFiles } from './crewFiles'
import { dropAllMemes } from './memes'
import { NAME } from './brand'
import { SLUR } from './safety'

function checkUsername(username) {
  const name = username.trim()
  if (!/^[A-Za-z0-9_.]{3,24}$/.test(name)) throw new Error('Usernames are 3 to 24 letters, numbers, dots or underscores.')
  return name
}

// Capital letters don't make a username different, so nobody can pose as someone else.
async function checkFree(name, myId) {
  let query = supabase.from('profiles').select('id').ilike('username', name.replace(/_/g, '\\_')).limit(1)
  if (myId) query = query.neq('id', myId)
  const { data } = await query
  if (data?.length) throw new Error('That username is taken.')
}

// Creates the profile, or changes it if the account already has one. `more` can hold other columns, like bio.
export async function saveProfile(user, username, fullName, more = {}) {
  const name = checkUsername(username)
  if (!fullName.trim()) throw new Error('Add your name.')
  await checkFree(name, user.id)
  const values = { username: name, full_name: fullName.trim(), ...more }
  const t = supabase.from('profiles')
  const changed = await t.update(values).eq('id', user.id).select('id')
  const { error } = changed.error || changed.data.length ? changed : await t.insert({ id: user.id, ...values })
  if (error) throw new Error(error.code === '23505' ? 'That username is taken.' : `Your profile wasn’t saved: ${error.message}`)
  return name
}

// The database refuses slurs everywhere. This only says so before the account exists.
async function checkWords(name) {
  const { data } = await supabase.rpc('name_ok', { name })
  if (data === false) throw new Error(SLUR)
}

// What's wrong with a username, or null if it can be used.
export async function usernameProblem(username) {
  try { await checkFree(checkUsername(username)); await checkWords(username); return null } catch (e) { return e.message }
}

// Supabase only sends a few emails an hour. Its own message for that is hard to understand.
function emailProblem(error) {
  if (error.code !== 'over_email_send_rate_limit' && !/email rate limit/i.test(error.message)) return error
  return new Error(/after \d+ second/.test(error.message)
    ? 'We just sent one. Check your email, or wait a minute and try again.'
    : 'Too many emails were sent in the last hour. Nothing is wrong with your account. Wait an hour, then try once more.')
}

// The username travels with the account, and the database saves it right away so it can't be taken.
// Their name is asked for after they confirm. Returns true if they must confirm their email first.
export async function signUp(email, password, username) {
  const name = checkUsername(username)
  await checkFree(name)
  await checkWords(name)
  // Leave any account this browser is still signed in to, or the link in the email could land on that one.
  await signOut()
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: { data: { username: name }, emailRedirectTo: `${window.location.origin}/welcome` },
  })
  if (error) throw emailProblem(error)
  // Supabase answers this way, without an error, when the email already has a confirmed account.
  if (data.user && data.user.identities?.length === 0) throw new Error('That email already has an account. Log in instead.')
  return !data.session
}

// Opens the link from one of our emails. Each link works once, so a repeat gets the same answer instead of a second try.
const opened = new Map()
export function openEmailLink(token, type) {
  if (!opened.has(token)) {
    opened.set(token, supabase.auth.verifyOtp({ token_hash: token, type }).then(({ data, error }) => {
      if (error) throw error
      return !!data.session
    }))
  }
  return opened.get(token)
}

// False when this browser is signed in to an account that has been deleted.
export async function accountExists() {
  const { error } = await supabase.auth.getUser()
  return !['user_not_found', 'session_not_found'].includes(error?.code) && error?.name !== 'AuthSessionMissingError'
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function resendEmail(email) {
  const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${window.location.origin}/welcome` } })
  if (error) throw emailProblem(error)
}

// Only signs out this browser. The default would also end the session on their other devices.
export async function signOut() {
  await supabase.auth.signOut({ scope: 'local' })
}

// Returns the profile, or null if it isn't finished. Throws if the check itself failed.
// The database makes a starter profile for each new account, with no full name.
// A missing full name is how we know they still have to finish it on /welcome. Older accounts gave their name at signup.
export async function getProfile(user) {
  const find = async () => {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
    if (error) throw new Error(error.message)
    return data?.full_name ? data : null
  }
  const found = await find()
  const { username, full_name: fullName } = user.user_metadata ?? {}
  if (found || !username || !fullName) return found
  try { await saveProfile(user, username, fullName) } catch { /* Someone took the name, or another tab got here first. */ }
  return find()
}

export async function leave() {
  await signOut()
  window.location.href = '/login'
}

// Tries the password on a separate, throwaway sign-in, so this browser's own session isn't touched.
export async function checkPassword(email, password) {
  const once = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'rm-check' } })
  const { error } = await once.auth.signInWithPassword({ email, password })
  if (error) throw new Error(error.code === 'invalid_credentials' ? 'That isn’t your current password.' : error.message)
  await once.auth.signOut({ scope: 'local' })
}

export async function setPassword(password) {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw new Error(error.code === 'reauthentication_needed' ? 'Sign out, sign back in, then try again.' : error.message)
}

export async function changeEmail(email) {
  const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: `${window.location.origin}/settings` })
  if (error) throw emailProblem(error)
}

export async function forgotPassword(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset` })
  if (error) throw emailProblem(error)
}

export async function deleteAccount(photo) {
  if (photo) await supabase.storage.from('avatars').remove([photo])
  const { data } = await supabase.auth.getSession()
  if (data.session) { await dropAllMemes(data.session.user.id); await dropAllCrewFiles(data.session.user.id) }
  const { error } = await supabase.rpc('delete_my_account')
  if (error) throw new Error(error.code === 'PGRST202' ? 'Deleting accounts turns on after the next database update.' : error.message)
  await leave()
}

// 2-step sign-in, using the 6-digit codes from an authenticator app.
export async function needsCode() {
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  return data?.nextLevel === 'aal2' && data.currentLevel !== 'aal2'
}
export async function twoStep() {
  const { data, error } = await supabase.auth.mfa.listFactors()
  if (error) throw error
  return data.totp[0] ?? null
}
export async function startTwoStep() {
  // Clear out any setup that was started and never finished.
  const { data: old } = await supabase.auth.mfa.listFactors()
  for (const f of old?.all ?? []) if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id })
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', issuer: NAME, friendlyName: `${NAME} ${Date.now()}` })
  if (error) throw error
  return { id: data.id, picture: data.totp.qr_code, key: data.totp.secret }
}
export async function enterCode(id, code) {
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: id, code: code.replace(/\s/g, '') })
  if (error) throw new Error(error.code === 'mfa_verification_failed' ? 'That code didn’t work. Try the newest one.' : error.message)
}
export async function stopTwoStep(id) {
  const { error } = await supabase.auth.mfa.unenroll({ factorId: id })
  if (error) throw error
  await supabase.auth.refreshSession()
}
