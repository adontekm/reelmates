import Link from 'next/link'

// The top of both halves of Groups: your chats, and the nights out you plan.
export default function GroupsHead({ on, children }) {
  const parts = [['/groups', 'Chats'], ['/outings', 'Outings']]
  return (
    <>
      <div className="hd g"><h1>Groups</h1>{children}</div>
      <nav className="cs seg g" aria-label="Groups">{parts.map(([href, label]) => <Link key={href} href={href} aria-current={on === href ? 'page' : undefined}>{label}</Link>)}</nav>
    </>
  )
}
