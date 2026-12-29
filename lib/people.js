import { supabase } from './supabase'
import { run } from './db'

// What people do in film. The database only accepts these, so change its list too when adding one.
export const ROLES = ['Actor', 'Animator', 'Cinematographer', 'Composer', 'Costume', 'Director', 'Editor', 'Gaffer', 'Makeup', 'Producer', 'Production design', 'Sound', 'VFX', 'Writer']
export const MOST_ROLES = 3
export const MOST_LINKS = 3

export const photoUrl = path => supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
export const linkName = url => url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')

// Takes "mysite.com/reel" as well as a full address. Returns '' for an empty box.
export function cleanLink(text) {
  const t = text.trim()
  if (!t) return ''
  const bad = new Error(`“${t.slice(0, 40)}” doesn’t look like a web address. Try something like vimeo.com/yourname.`)
  let url
  try { url = new URL(/^[a-z][a-z\d+.-]*:/i.test(t) && !/^[\w.-]+:\d/.test(t) ? t : `https://${t}`) } catch { throw bad }
  if (!/^https?:$/.test(url.protocol) || !/^[^@\s]+\.[^@\s.]{2,}$/.test(url.hostname) || url.username || url.port) throw bad
  url.protocol = 'https:'
  if (url.href.length > 200) throw new Error('That link is too long. Use a shorter one.')
  return url.href
}

// Cuts the photo to a small square. Redrawing it also drops the location and camera details phones save in pictures.
async function square(file) {
  const picture = await createImageBitmap(file).catch(() => { throw new Error('That photo couldn’t be opened. Try a JPG or PNG.') })
  const side = Math.min(picture.width, picture.height), size = Math.min(side, 512)
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size })
  const pen = canvas.getContext('2d')
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, size, size)
  pen.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, size, size)
  return new Promise((done, fail) => canvas.toBlob(b => (b ? done(b) : fail(new Error('That photo couldn’t be saved. Try another one.'))), 'image/jpeg', 0.86))
}

const files = () => supabase.storage.from('avatars')
export async function setPhoto(profile, file) {
  const path = file ? `${profile.id}/${Date.now()}.jpg` : null
  if (file) {
    const { error } = await files().upload(path, await square(file), { contentType: 'image/jpeg' })
    if (error) throw new Error(`Your photo didn’t upload. ${error.message}`)
  }
  try {
    const rows = await run(supabase.from('profiles').update({ avatar_url: path }).eq('id', profile.id).select('id'))
    if (!rows.length) throw new Error('Your photo could not be saved.')
  } catch (e) { if (path) await files().remove([path]); throw e }
  if (profile.avatar_url) await files().remove([profile.avatar_url])
}
export const removePhotoFile = path => files().remove([path])

// The whole list stays on the account and shapes what they see. Only the first four are public.
export async function saveGenres(user, genres) {
  const { error } = await supabase.auth.updateUser({ data: { genres } })
  if (error) throw new Error(error.message)
  const rows = await run(supabase.from('profiles').update({ genres: genres.slice(0, 4) }).eq('id', user.id).select('id'))
  if (!rows.length) throw new Error('Your genres could not be saved.')
}
