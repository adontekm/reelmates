import { supabase } from './supabase'

export async function signUp(email, password, username, fullName) {
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) throw error

  await supabase.from('profiles').insert({
    id: data.user.id,
    username,
    full_name: fullName,
  })

  return data
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signOut() {
  await supabase.auth.signOut()
}

export async function getProfile(userId) {
  const { data } = await supabase.from('profiles').select('*').eq('id', userId).single()
  return data
}
