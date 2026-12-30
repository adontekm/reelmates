import { supabase } from './supabase'
import { run } from './db'
import { sendFile, dropFiles } from './crewFiles'

const PERSON = 'id, username, full_name, avatar_url, roles, location'
const PROJECT = `*, profiles!projects_creator_id_fkey(${PERSON}), project_roles!project_roles_project_id_fkey(*)`
const PEOPLE = `*, profiles!project_people_user_id_fkey(${PERSON})`

// The database only accepts these, so change its lists too when adding one.
export const KINDS = ['Short film', 'Feature', 'Series', 'Music video', 'Documentary', 'Commercial', 'Student film', 'Web video', 'Other']
export const DAYS = ['Weekdays', 'Weekends', 'Nights']
export const PAYS = [['paid', 'Paid'], ['unpaid', 'Unpaid'], ['later', 'Paid later']]
export const PARTS = ['Lead', 'Supporting', 'Background']
export const TITLE_MAX = 60
export const ABOUT_MAX = 1000
export const MOST_ROLES = 15
export const MOST_SCRIPTS = 3

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const today = () => iso(new Date())
export const inYears = n => { const d = new Date(); d.setFullYear(d.getFullYear() + n); return iso(d) }
export const dayOf = day => new Date(`${day}T12:00`).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', ...(new Date(day) - Date.now() < 300 * 864e5 ? {} : { year: 'numeric' }) })

const far = day => new Date(day) - Date.now() > 300 * 864e5
const short = (day, year) => new Date(`${day}T12:00`).toLocaleDateString([], { month: 'short', day: 'numeric', ...(year && { year: 'numeric' }) })
// "Sat, Jan 16", "Jan 16 to Feb 2", or what they wrote when there are no dates yet.
export function whenOf(p) {
  if (p.rough) return p.rough
  if (!p.ends_on || p.ends_on === p.happens_on) return dayOf(p.happens_on)
  return `${short(p.happens_on, far(p.ends_on) && p.happens_on.slice(0, 4) !== p.ends_on.slice(0, 4))} to ${short(p.ends_on, far(p.ends_on))}`
}
export const payOf = p => PAYS.find(([k]) => k === p.pay)?.[1] ?? 'Unpaid'
export const closed = p => !!p.apply_by && p.apply_by < today()
// "Ray, 25 to 35, man" for an actor.
export const agesOf = r => (r.age_from == null && r.age_to == null ? '' : r.age_from === r.age_to ? `${r.age_from}` : r.age_to == null ? `${r.age_from} and up` : r.age_from == null ? `Up to ${r.age_to}` : `${r.age_from} to ${r.age_to}`)

function fill(p, user, places, chats) {
  p.mine = p.creator_id === user?.id
  p.needs = p.project_roles.sort((a, b) => a.spot - b.spot)
  p.people = places.filter(x => x.project_id === p.id && x.profiles)
  p.me = p.people.find(x => x.user_id === user?.id)
  p.chat = chats.find(c => c.groups?.for_project === p.id)?.groups.id
  return p
}
const chatsOf = user => (user ? run(supabase.from('group_members').select('groups(id, for_project)').eq('user_id', user.id)) : [])

// Projects still to come, with your place on each: your own answer, or everyone who's in if you posted it.
export async function loadProjects(user) {
  const [projects, places, chats] = await Promise.all([
    run(supabase.from('projects').select(PROJECT).is('cancelled_at', null).gte('last_day', today()).order('last_day').limit(300)),
    user ? run(supabase.from('project_people').select(PEOPLE).order('created_at').limit(1000)) : [],
    chatsOf(user),
  ])
  return projects.map(p => fill(p, user, places, chats))
}
// One project with everything on it. Script pages only come back for the crew.
export async function loadProject(id, user) {
  if (!/^[\da-f-]{36}$/i.test(id)) return null
  const [[project], places, chats, scripts] = await Promise.all([
    run(supabase.from('projects').select(PROJECT).eq('id', id)),
    user ? run(supabase.from('project_people').select(PEOPLE).eq('project_id', id).order('created_at')) : [],
    chatsOf(user),
    user ? run(supabase.from('project_files').select('*').eq('project_id', id).order('created_at')) : [],
  ])
  return project ? { ...fill(project, user, places, chats), scripts } : null
}

// Everyone who says they make films. Private pages are here too, since the crew pass always shows.
export const loadPeople = () => run(supabase.from('profiles').select(`${PERSON}, bio`).neq('roles', '{}').order('created_at', { ascending: false }).limit(500))

export const saveProject = (pid, p, needs) => run(supabase.rpc('save_project', { pid, p, needs }))
export const fillRole = (rid, yes) => run(supabase.rpc('fill_role', { rid, yes }))
export async function addScript(user, pid, file) {
  const path = await sendFile('scripts', user, pid, file)
  try { await run(supabase.rpc('add_script', { pid, file: path, title: file.name.replace(/\.pdf$/i, '').slice(0, 80) || 'Script' })) } catch (e) { await dropFiles('scripts', [path]); throw e }
}
export async function dropScript(script) {
  await run(supabase.rpc('drop_script', { fid: script.id }))
  await dropFiles('scripts', [script.path])
}

export const imIn = (rid, { note, link, age, for_child }) => run(supabase.rpc('im_in', { rid, note, link, age, for_child }))
// Sends a new video and deletes the one before it. `file` is null to take it off.
export async function setVideo(user, pid, file, old) {
  const path = file ? await sendFile('auditions', user, pid, file) : null
  try { await run(supabase.rpc('set_video', { pid, file: path })) } catch (e) { if (path) await dropFiles('auditions', [path]); throw e }
  if (old) await dropFiles('auditions', [old])
}
export async function notIn(pid, video) {
  await run(supabase.rpc('not_in', { pid }))
  if (video) await dropFiles('auditions', [video])
}
// The number in the top bar listens for this, so it goes down right away.
const told = async work => { await work; window.dispatchEvent(new Event('rm-crew')) }
// A no deletes their video.
export async function answer(x, yes) {
  await told(run(supabase.rpc('answer_crew', { pid: x.project_id, uid: x.user_id, yes })))
  if (!yes && x.video) await dropFiles('auditions', [x.video])
}
export async function cancelProject(p) {
  await told(run(supabase.rpc('cancel_project', { pid: p.id })))
  await dropFiles('auditions', p.people.map(x => x.video).filter(Boolean))
  await dropFiles('scripts', p.scripts.map(f => f.path))
}

// How many people are waiting for your answer, for the number in the top bar.
export async function waitingOnYou(user) {
  const { count } = await supabase.from('project_people').select('user_id', { count: 'exact', head: true }).eq('answer', 'waiting').neq('user_id', user.id)
  return count ?? 0
}
