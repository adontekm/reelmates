import { supabase } from './supabase'
import { run } from './db'

const PERSON = 'id, username, full_name, avatar_url, roles, location'
export const PROJECT = `*, profiles!projects_creator_id_fkey(${PERSON})`
export const TITLE_MAX = 60
export const ABOUT_MAX = 240

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const today = () => iso(new Date())
export const inYears = n => { const d = new Date(); d.setFullYear(d.getFullYear() + n); return iso(d) }
export const dayOf = day => new Date(`${day}T12:00`).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', ...(new Date(day) - Date.now() < 300 * 864e5 ? {} : { year: 'numeric' }) })

// Projects still to come, with your place on each: your own answer, or everyone who's in if you posted it.
export async function loadProjects(user) {
  const [projects, places, chats] = await Promise.all([
    run(supabase.from('projects').select(PROJECT).is('cancelled_at', null).gte('happens_on', today()).order('happens_on').limit(300)),
    user ? run(supabase.from('project_people').select(`*, profiles!project_people_user_id_fkey(${PERSON})`).order('created_at').limit(1000)) : [],
    user ? run(supabase.from('group_members').select('groups(id, for_project)').eq('user_id', user.id)) : [],
  ])
  for (const p of projects) {
    p.mine = p.creator_id === user?.id
    p.people = places.filter(x => x.project_id === p.id && x.profiles)
    p.me = p.people.find(x => x.user_id === user?.id)
    p.chat = chats.find(c => c.groups?.for_project === p.id)?.groups.id
  }
  return projects
}

// Everyone who says they make films. Private pages are here too, since the crew pass always shows.
export const loadPeople = () => run(supabase.from('profiles').select(`${PERSON}, bio`).neq('roles', '{}').order('created_at', { ascending: false }).limit(500))

export const postProject = (user, values) => run(supabase.from('projects').insert({ creator_id: user.id, ...values }).select('id').single())
export const imIn = (pid, role) => run(supabase.rpc('im_in', { pid, as_role: role }))
export const notIn = pid => run(supabase.rpc('not_in', { pid }))
// The number in the top bar listens for this, so it goes down right away.
const told = async work => { await work; window.dispatchEvent(new Event('rm-crew')) }
export const answer = (pid, uid, yes) => told(run(supabase.rpc('answer_crew', { pid, uid, yes })))
export const cancelProject = pid => told(run(supabase.rpc('cancel_project', { pid })))

// How many people are waiting for your answer, for the number in the top bar.
export async function waitingOnYou(user) {
  const { count } = await supabase.from('project_people').select('user_id', { count: 'exact', head: true }).eq('answer', 'waiting').neq('user_id', user.id)
  return count ?? 0
}
