'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { loadPeople, loadProjects } from '@/lib/crew'
import { sameCity } from '@/lib/db'
import { nameOf } from '@/lib/groups'
import { ROLES } from '@/lib/people'
import { useData } from '@/lib/useData'
import { PostProject, Slates } from '@/components/Projects'
import { Avatar, Loading, Problem } from '@/components/ui'

const cityOf = text => (text ?? '').split(',')[0].trim()

function Projects({ user, city, list }) {
  const all = list.data ?? []
  const yours = all.filter(p => p.mine || p.me), others = all.filter(p => !p.mine && !p.me)
  const near = others.filter(p => sameCity(p, city)), far = others.filter(p => !sameCity(p, city))
  if (list.loading) return <Loading />
  return (
    <>
      <Problem>{list.error}</Problem>
      {yours.length > 0 && <><h2>Yours</h2><Slates projects={yours} onChange={list.reload} /></>}
      {city && <h2>In {city}</h2>}
      {city ? (near.length ? <Slates projects={near} onChange={list.reload} /> : <p className="sub">{yours.some(p => sameCity(p, city)) ? 'Nothing else here yet.' : `Nothing in ${city} yet. Post the first one.`}</p>)
        : user && <p className="sub" style={{ marginBottom: 20 }}><Link className="lnk" href="/settings">Add your city</Link> to see projects near you first.</p>}
      {far.length > 0 && <>{(city || yours.length > 0) && <h2>Other places</h2>}<Slates projects={far} onChange={list.reload} /></>}
      {!city && !all.length && !list.error && <p>No projects yet. Post the first one.</p>}
    </>
  )
}

const Passes = ({ people }) => <div className="mps">{people.map(p => (
  <Link className="mp-c" key={p.id} href={`/profile/${p.username}`}><Avatar person={p} /><span><b>{nameOf(p)}</b><strong>{p.roles.join(', ')}</strong><small>{cityOf(p.location) || `@${p.username}`}</small></span></Link>
))}</div>

function People({ user, profile, city: home }) {
  const list = useData('crew-people', loadPeople, true)
  const [role, setRole] = useState('')
  const [city, setCity] = useState(home ?? '')
  if (list.loading) return <Loading />
  const all = (list.data ?? []).filter(p => p.id !== user?.id)
  const cities = [...new Map([home, ...all.map(p => cityOf(p.location))].filter(Boolean).map(c => [c.toLowerCase(), c])).values()].sort((a, b) => a.localeCompare(b))
  const fits = all.filter(p => !role || p.roles.includes(role))
  const here = p => sameCity({ city: p.location }, city)
  const near = city ? fits.filter(here) : fits, far = city ? fits.filter(p => !here(p)) : []
  return (
    <>
      <Problem>{list.error}</Problem>
      <div className="mp-f">
        <label>Role<select value={role} onChange={e => setRole(e.target.value)}><option value="">Anyone</option>{ROLES.map(r => <option key={r}>{r}</option>)}</select></label>
        <label>City<select value={city} onChange={e => setCity(e.target.value)}><option value="">Everywhere</option>{cities.map(c => <option key={c}>{c}</option>)}</select></label>
        {user && profile && !profile.roles?.length && <p className="sub">You’re not on this list yet. <Link className="lnk" href="/settings">Add what you do</Link></p>}
      </div>
      {near.length ? <Passes people={near} /> : <p className="sub">No {role ? `${role.toLowerCase()}s` : 'one'}{city && ` in ${city}`} yet.</p>}
      {far.length > 0 && <><h2>Other places</h2><Passes people={far} /></>}
    </>
  )
}

export default function CrewPage() {
  const { user, profile, loading } = useAuth()
  const router = useRouter()
  const [view, setView] = useState('projects')
  const [posting, setPosting] = useState(false)
  const set = !loading && (!user || profile)
  const list = useData(set ? `projects-${user?.id ?? 'out'}` : null, () => loadProjects(user))
  const city = cityOf(profile?.location)
  if (!set) return <Loading />
  return (
    <div className="g crw">
      <div className="hd">
        <div><h1>Find who to make it with</h1><p className="sub">Post what you’re making and who you need. People tell you they’re in.</p></div>
        <button className="btn main" onClick={() => (user ? setPosting(true) : router.push('/signup'))}>Post a project</button>
      </div>
      <div className="cs crw-v" role="group" aria-label="Crew">{[['projects', 'Projects'], ['people', 'People']].map(([k, label]) => <button key={k} aria-pressed={view === k} onClick={() => setView(k)}>{label}</button>)}</div>
      {view === 'projects' ? <Projects user={user} city={city} list={list} /> : <People key={city} user={user} profile={profile} city={city} />}
      {posting && <PostProject onClose={() => setPosting(false)} onPosted={() => { setView('projects'); list.reload() }} />}
    </div>
  )
}
