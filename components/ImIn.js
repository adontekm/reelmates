'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { imIn, setVideo } from '@/lib/crew'
import { checkFile, openFile } from '@/lib/crewFiles'
import { nameOf } from '@/lib/groups'
import { cleanLink } from '@/lib/people'
import { Dialog, Problem } from './ui'

// Plays a video someone sent, without it ever leaving the site.
export function Watch({ path, title, onClose, children }) {
  const [state, setState] = useState({})
  useEffect(() => {
    let live = true
    openFile('auditions', path).then(url => live && setState({ url }), e => live && setState({ error: e.message }))
    return () => { live = false }
  }, [path])
  return (
    <Dialog title={title} onClose={onClose}>
      {state.url && !state.bad && <video className="pj-v" src={state.url} controls autoPlay playsInline onError={() => setState(s => ({ ...s, bad: true }))} />}
      {!state.url && !state.error && <p className="load" role="status">Loading</p>}
      {state.bad && <p>This browser can’t play that video. <a className="lnk" href={state.url} target="_blank" rel="noreferrer">Open the file</a> and play it on your computer instead.</p>}
      <Problem>{state.error}</Problem>
      {children}
    </Dialog>
  )
}

// Saying you're in for one role. Opens again to change it until they answer.
export default function ImIn({ project: p, role: r, onClose, onChange }) {
  const { user } = useAuth()
  const me = p.me, first = nameOf(p.profiles).split(' ')[0]
  const [form, setForm] = useState({ note: me?.note ?? '', link: me?.link ?? '', age: me?.age ?? '', for_child: me?.for_child ?? false })
  const [file, setFile] = useState(null) // A new video, 'none' to take it off, or null to leave it.
  const [preview, setPreview] = useState(null)
  const [state, setState] = useState({})
  const set = v => setForm(f => ({ ...f, ...v }))
  const young = r.age_from !== null && r.age_from < 18
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  async function pick(f) {
    if (!f) return
    setState({})
    try { await checkFile('auditions', f); setFile(f); setPreview(URL.createObjectURL(f)) } catch (e) { setState({ error: e.message }) }
  }
  async function go(e) {
    e.preventDefault()
    let link
    try { link = cleanLink(form.link) } catch (err) { return setState({ error: err.message }) }
    if (!form.for_child && form.age !== '' && +form.age < 18) return setState({ error: 'You have to be 18. A parent or guardian can send this for someone younger.' })
    if (r.age_to !== null && r.age_to < 18 && !form.for_child) return setState({ error: 'This role is for someone under 18, so a parent or guardian has to send it. Turn that on if that’s you.' })
    setState({ busy: file && file !== 'none' ? 'Sending your video. Keep this open.' : 'Sending' })
    try {
      await imIn(r.id, { note: form.note, link, age: form.for_child || form.age === '' ? null : +form.age, for_child: form.for_child })
    } catch (err) { return setState({ error: err.message }) }
    onChange()
    if (file) try { await setVideo(user, p.id, file === 'none' ? null : file, me?.video) } catch (err) { return setState({ error: `You’re in, but the video didn’t go through. ${err.message}` }) }
    onChange(); onClose()
  }
  const has = file ? file !== 'none' : me?.video
  return (
    <Dialog title={`I’m in as ${r.name || r.role.toLowerCase()}`} onClose={onClose}>
      <p className="sub">{first} sees this and your crew pass, then says yes or no. Nobody sees your email.</p>
      <form onSubmit={go} noValidate>
        {r.sides && <><p className="fs">Lines to read</p><blockquote className="pj-q">{r.sides}</blockquote></>}
        <p className="fs">{r.video ? `${first} asked for a video` : 'Add a video, if you want'}</p>
        {preview && has && <video className="pj-v" src={preview} controls playsInline />}
        {has ? <p>{preview ? file.name : 'Your video is on here.'} <button type="button" className="lnk" onClick={() => { setPreview(null); setFile(me?.video ? 'none' : null) }}>Take it off</button></p>
          : <label className="btn s pj-u">Pick a video<input type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.m4v,.webm" onChange={e => { pick(e.target.files[0]); e.target.value = '' }} /></label>}
        <p className="pj-t">MP4 or MOV, up to 50 MB. That’s about a minute from most phones. Only {first} can watch it.</p>
        <label htmlFor="in-note">Anything they should know?</label><textarea id="in-note" rows={3} maxLength={500} placeholder="What you’ve done, or why you want this one." value={form.note} onChange={e => set({ note: e.target.value })} />
        <label htmlFor="in-link">A link to your work</label><input id="in-link" autoComplete="off" placeholder="vimeo.com/yourname" value={form.link} onChange={e => set({ link: e.target.value })} />
        {!form.for_child && <><label htmlFor="in-age">Your age, only if you want to share it</label><input id="in-age" className="pj-a" inputMode="numeric" autoComplete="off" maxLength={3} value={form.age} onChange={e => set({ age: e.target.value.replace(/\D/g, '') })} /></>}
        {young && <label className="swi">I’m a parent or guardian, and this is for my child<input type="checkbox" checked={form.for_child} onChange={e => set({ for_child: e.target.checked })} /></label>}
        <p className="pj-t">You have to be 18 to send this.{young && ' For someone younger, a parent or guardian sends it.'}</p>
        <Problem>{state.error}</Problem>
        <button className="btn main" style={{ width: '100%', marginTop: 18 }} disabled={!!state.busy}>{state.busy || (me ? 'Save it' : 'I’m in')}</button>
      </form>
    </Dialog>
  )
}
