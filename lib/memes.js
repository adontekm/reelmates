import { supabase } from './supabase'

const MOST = 5 * 1024 * 1024 // The storage folder refuses anything bigger.
const files = () => supabase.storage.from('memes')
export const memeUrl = path => files().getPublicUrl(path).data.publicUrl

// Pictures are redrawn smaller, which also drops the location phones save in them. GIFs go up as they are, or they'd stop moving.
async function ready(file) {
  if (file.type === 'image/gif') {
    if (file.size > MOST) throw new Error('That GIF is over 5 MB. Try a shorter one.')
    return [file, 'gif', 'image/gif']
  }
  const picture = await createImageBitmap(file).catch(() => { throw new Error('That picture couldn’t be opened. Try a JPG, PNG or GIF.') })
  const scale = Math.min(1, 1200 / Math.max(picture.width, picture.height))
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(picture.width * scale), height: Math.round(picture.height * scale) })
  const pen = canvas.getContext('2d')
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise((done, fail) => canvas.toBlob(b => (b ? done(b) : fail(new Error('That picture couldn’t be saved. Try another one.'))), 'image/jpeg', 0.86))
  return [blob, 'jpg', 'image/jpeg']
}

export async function addMeme(user, file) {
  const [body, end, contentType] = await ready(file)
  const path = `${user.id}/${Date.now()}.${end}`
  const { error } = await files().upload(path, body, { contentType })
  if (error) throw new Error(`Your picture didn’t upload. ${error.message}`)
  return path
}
export const dropMeme = path => files().remove([path])
export async function dropAllMemes(id) {
  const { data } = await files().list(id, { limit: 1000 })
  if (data?.length) await files().remove(data.map(f => `${id}/${f.name}`))
}
