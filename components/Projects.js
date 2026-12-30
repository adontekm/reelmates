import Link from 'next/link'
import { payOf, whenOf } from '@/lib/crew'
import { nameOf } from '@/lib/groups'
import Safety from './Safety'
import { Avatar } from './ui'

// "2 actors, sound" from the roles still open.
export function needsOf(p) {
  const count = new Map()
  for (const r of p.needs.filter(r => !r.filled)) count.set(r.role, (count.get(r.role) ?? 0) + r.people)
  return [...count].map(([role, n]) => (n > 1 ? `${role} (${n})` : role)).join(', ')
}

// Drawn like the slate they clap before a take, since it holds the same things: title, date, place and who's on it.
export function Slate({ project: p }) {
  const waiting = p.people.filter(x => x.answer === 'waiting').length, crew = p.people.filter(x => x.answer === 'yes').length
  const href = `/crew/${p.id}`, needs = needsOf(p)
  return (
    <article className="slate">
      <div className="slate-b">
        <div className="slate-h"><h3><Link href={href}>{p.title}</Link></h3><Safety what="project" id={p.id} uid={p.creator_id} person={p.profiles} /></div>
        <p className="slate-k">{[p.kind !== 'Other' && p.kind, p.genre].filter(Boolean).join(', ')}</p>
        <p className="slate-a">{p.about}</p>
        <dl><div><dt>When</dt><dd>{whenOf(p)}</dd></div><div><dt>City</dt><dd>{p.city.split(',')[0]}</dd></div><div><dt>Pay</dt><dd>{payOf(p)}</dd></div></dl>
        <p className="slate-n">{needs ? <><span>Needs</span> {needs}</> : <span>Every role is filled</span>}</p>
        <div className="slate-f">
          {p.mine ? <span>{waiting ? '' : crew ? `${crew} on the crew` : 'Nobody’s in yet'}</span> : <Link href={`/profile/${p.profiles?.username}`}><Avatar person={p.profiles} />{nameOf(p.profiles)}</Link>}
          {p.mine ? <Link className={`btn ${waiting ? 'main' : 's'}`} href={href}>{waiting ? `${waiting} ${waiting === 1 ? 'person is' : 'people are'} in. Answer` : 'Open it'}</Link>
            : !p.me ? <Link className="btn" href={href}>See the roles</Link>
            : p.me.answer === 'yes' ? <Link className="btn" href={p.chat ? `/groups/${p.chat}` : href}>{p.chat ? 'Open the chat' : 'Open it'}</Link>
            : <Link className="btn s" href={href}>{p.me.answer === 'no' ? 'Not this time' : 'You’re in, waiting'}</Link>}
        </div>
      </div>
    </article>
  )
}
export const Slates = ({ projects }) => <div className="slates">{projects.map(p => <Slate key={p.id} project={p} />)}</div>
