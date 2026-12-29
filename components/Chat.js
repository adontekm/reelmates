'use client'

import Link from 'next/link'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { run, sendMessage } from '@/lib/db'
import { fromRow, nightOf } from '@/lib/movies'
import { nameOf } from '@/lib/groups'
import { Name } from '@/context/OnlineContext'
import { SLUR } from '@/lib/safety'
import { SafetyDialog } from './Safety'
import { Avatar, Img, MoviePicker, Spoiler, colorOf } from './ui'

const HOUR = 36e5
function stamp(date) {
  const d = new Date(date), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 864e5)
  return [days < 1 ? 'Today' : days < 2 ? 'Yesterday' : d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }), d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })]
}

function Film({ m, me, group, canPlan, vote }) {
  const film = fromRow(m)
  const down = m.group_message_votes.some(v => v.user_id === me)
  return (
    <div className="fm">
      <Link href={`/movie/${film.id}`}>{film.poster ? <Img path={film.poster} size="w500" alt="" /> : null}<b>{film.title}</b></Link>
      {m.outings && <span>{nightOf(m.outings.outing_date)}, {m.outings.theater}</span>}
      {!m.wait && <div>
        {m.outings ? <Link href="/outings">See the plan</Link> : <>
          <button aria-pressed={down} onClick={vote}>{down && '✓ '}I’m down{m.group_message_votes.length > 0 && ` · ${m.group_message_votes.length}`}</button>
          {canPlan && <Link href={`/movie/${film.id}?group=${group}&plan=1`}>Pick a night</Link>}
        </>}
      </div>}
    </div>
  )
}

function Message({ m, me, first, last, admin, reported, canPlan, group, act, retry }) {
  const [menu, setMenu] = useState(false)
  const [safe, setSafe] = useState(false)
  const box = useRef(null), hold = useRef(null)
  const mine = m.user_id === me
  const liked = m.group_message_votes.some(v => v.user_id === me)
  const votes = supabase.from('group_message_votes')
  const vote = () => { setMenu(false); act(() => run(liked ? votes.delete().eq('message_id', m.id).eq('user_id', me) : votes.insert({ message_id: m.id, user_id: me }))) }
  const pick = (work, done) => () => { setMenu(false); act(work, done) }
  const lift = () => clearTimeout(hold.current)

  useEffect(() => {
    if (!menu) return
    box.current.querySelector('.mo').scrollIntoView({ block: 'nearest' })
    const away = e => { if (!box.current.contains(e.target)) setMenu(false) }
    const esc = e => e.key === 'Escape' && setMenu(false)
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc) }
  }, [menu])

  // Press and hold, or right-click, for options. Double tap to like. Same as on a phone.
  const touch = m.wait ? {} : {
    onContextMenu: e => { e.preventDefault(); setMenu(true) },
    onPointerDown: e => { if (e.pointerType === 'touch') hold.current = setTimeout(() => setMenu(true), 450) },
    onPointerUp: lift, onPointerMove: lift, onPointerCancel: lift,
    onDoubleClick: vote,
  }
  return (
    <div ref={box} className={`im-m ${mine ? 'me' : ''} ${last ? 'last' : ''} ${m.wait ?? ''}`} style={mine ? undefined : { '--who': colorOf(m.profiles) }}>
      {!mine && first && <small><Name person={m.profiles} /></small>}
      <div className="im-r">
        {!mine && <span className="im-a">{last && <Avatar person={m.profiles} />}</span>}
        <div className="im-b" {...touch}>
          {m.tmdb_id && <Film m={m} me={me} group={group} canPlan={canPlan} vote={vote} />}
          {m.body && <div className="bub">{m.spoiler ? <Spoiler><span>{m.body}</span></Spoiler> : m.body}</div>}
          {!m.tmdb_id && m.group_message_votes.length > 0 && <span className="hrt" role="img" aria-label={`${m.group_message_votes.length} liked this`}>♥{m.group_message_votes.length > 1 && ` ${m.group_message_votes.length}`}</span>}
          {menu && (
            <div className="mo">
              <button onClick={vote}>{m.tmdb_id ? (liked ? 'Not down anymore' : 'I’m down') : liked ? 'Unlike' : 'Like'}</button>
              {m.body && <button onClick={pick(() => navigator.clipboard.writeText(m.body))}>Copy</button>}
              {!mine && <button onClick={() => { setMenu(false); setSafe(true) }}>Report or block</button>}
              {(mine || admin) && <button className="bad" onClick={pick(() => run(supabase.from('group_messages').delete().eq('id', m.id)))}>Delete</button>}
            </div>
          )}
        </div>
        {!m.wait && <button className="dots" aria-label="Message options" aria-expanded={menu} onClick={() => setMenu(!menu)}>•••</button>}
      </div>
      {safe && <SafetyDialog what="message" id={m.id} uid={m.user_id} person={m.profiles} onClose={() => setSafe(false)} />}
      {admin && reported && <small><b>Reported by a member</b></small>}
      {m.wait === 'failed' && <button className="fail" onClick={retry}>Not delivered. Tap to try again.</button>}
    </div>
  )
}

// "Sam joined the group" lines. Only as far back as the messages on screen go, and not for whoever runs the group.
function joins(group, me, messages) {
  const from = messages.length === 100 ? messages[0].created_at : ''
  return group.group_members.filter(m => m.joined_at && m.user_id !== group.admin_id && m.joined_at > from)
    .map(m => ({ id: `join-${m.user_id}`, joined: m.user_id === me ? 'You' : nameOf(m.profiles), created_at: m.joined_at }))
}

export default function Chat({ id, user, group, messages, admin, reported, films, act, reload, invite }) {
  const [text, setText] = useState('')
  const [spoiler, setSpoiler] = useState(false)
  const [plus, setPlus] = useState(false)
  const [picking, setPicking] = useState(false)
  // Your own messages show right away, then swap for the saved one once it comes back.
  const [mine, setMine] = useState([])
  const list = useRef(null), field = useRef(null), low = useRef(true)
  const waiting = mine.filter(p => !messages.some(m => m.id === p.saved))
  const all = [...[...messages, ...joins(group, user.id, messages)].sort((a, b) => new Date(a.created_at) - new Date(b.created_at)), ...waiting]
  const lastMine = messages.at(-1)?.user_id === user.id && !waiting.length ? messages.at(-1).id : null

  // Stay at the newest message, unless you've scrolled up to read.
  useLayoutEffect(() => { if (low.current) list.current.scrollTop = list.current.scrollHeight }, [all.length, lastMine])

  async function deliver(p) {
    const mark = change => setMine(now => now.map(x => (x.id === p.id ? { ...x, ...change } : x)))
    mark({ wait: 'sending' })
    try { mark({ saved: await sendMessage({ user, group: id, body: p.body, movie: p.tmdb_id ? fromRow(p) : undefined, spoiler: p.spoiler }) }); reload() } catch (e) {
      if (e.message !== SLUR) return mark({ wait: 'failed' })
      // Trying again won't help, so hand the message back to change.
      setMine(now => now.filter(x => x.id !== p.id)); setText(t => t || p.body); setSpoiler(p.spoiler)
      act(() => { throw e })
    }
  }
  function send(movie) {
    const body = text.trim()
    if (!body && !movie) return
    const p = { id: `new-${Date.now()}`, user_id: user.id, body, spoiler, created_at: new Date().toISOString(), group_message_votes: [], wait: 'sending', ...(movie ? { tmdb_id: movie.id, movie_title: movie.title, poster_path: movie.poster } : {}) }
    low.current = true
    setMine(now => [...now, p]); setText(''); setSpoiler(false); setPlus(false); deliver(p)
    field.current?.focus()
  }

  return (
    <>
      <div className="im-l" ref={list} role="log" aria-label="Messages" onScroll={e => { const l = e.currentTarget; low.current = l.scrollHeight - l.scrollTop - l.clientHeight < 80 }}>
        {all.map((m, i) => {
          const before = all[i - 1], after = all[i + 1]
          const gap = (a, b) => new Date(b.created_at) - new Date(a.created_at) > HOUR
          const newTime = !before || gap(before, m)
          const [day, time] = newTime ? stamp(m.created_at) : []
          return (
            <div key={m.id}>
              {newTime && <p className="im-t"><b>{day}</b> {time}</p>}
              {m.joined ? <p className="im-t"><b>{m.joined}</b> {group.for_outing ? (m.joined === 'You' ? 'are going' : 'is going') : group.for_project ? (m.joined === 'You' ? 'are on the crew' : 'is on the crew') : 'joined the group'}</p> : <Message m={m} me={user.id} admin={admin} group={id} act={act} reported={reported.includes(m.id)} canPlan={!group.for_project && films.some(f => f.id === m.tmdb_id)} retry={() => deliver(m)}
                first={newTime || before.user_id !== m.user_id} last={!after || after.user_id !== m.user_id || gap(m, after)} />}
              {m.id === lastMine && <p className="im-d">Delivered</p>}
            </div>
          )
        })}
        {!messages.length && !waiting.length && <div className="im-0">{group.for_outing ? <p>Say hi. Sort out seats and where to meet.</p> : group.for_project ? <p>Say hi to your crew.</p> : <><p>No messages yet. Say hi, or bring some friends in.</p><button className="btn" onClick={invite}>Invite people</button></>}</div>}
      </div>
      <form className="im-c" onSubmit={e => { e.preventDefault(); send() }}>
        <div className="im-p">
          <button type="button" className="pl" aria-label="Add something" aria-expanded={plus} onClick={() => setPlus(!plus)}>+</button>
          {plus && <div className="mo up">
            <button type="button" onClick={() => { setPlus(false); setPicking(true) }}>Send a movie</button>
            <button type="button" onClick={() => { setPlus(false); setSpoiler(!spoiler); field.current.focus() }}>{spoiler ? 'Don’t hide as a spoiler' : 'Hide as a spoiler'}</button>
            {!group.for_project && <Link href={`/night?group=${id}`}>Pick a movie for us</Link>}
          </div>}
        </div>
        <div className="im-f">
          <textarea ref={field} rows={1} aria-label="Message" enterKeyHint="send" autoComplete="off" maxLength={1000} placeholder={spoiler ? 'Spoiler message' : 'Message'} value={text}
            onFocus={() => setPlus(false)} onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send() } }} />
          {text.trim() && <button aria-label="Send" onMouseDown={e => e.preventDefault()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V6M6 11.5 12 5.5l6 6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg></button>}
        </div>
      </form>
      {picking && <MoviePicker title="Send a movie" start={films} onClose={() => setPicking(false)} onPick={m => { setPicking(false); send(m) }} />}
    </>
  )
}
