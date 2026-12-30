import { supabase } from './supabase'

// Script pages and audition videos. Both folders are private: the database decides who can open each file.
const MOST = { scripts: 10, auditions: 50 } // MB. The folders refuse anything bigger, and 50 is the most the free plan takes.
const VIDEO = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' }
const endOf = file => file.name.split('.').pop().toLowerCase()

// Says what's wrong with a file before anyone waits for it to upload.
export async function checkFile(bucket, file) {
  const big = file.size > MOST[bucket] * 1024 * 1024
  if (bucket === 'scripts') {
    if (await file.slice(0, 5).text() !== '%PDF-') throw new Error(`“${file.name.slice(0, 40)}” isn’t a PDF. In Word or Google Docs, use Save as PDF or Download as PDF.`)
    if (big) throw new Error(`“${file.name.slice(0, 40)}” is over ${MOST[bucket]} MB. Try a smaller one.`)
    return
  }
  if (!VIDEO[endOf(file)]) throw new Error('That isn’t a video we can play. Use an MP4 or MOV.')
  if (big) throw new Error(`That video is ${Math.round(file.size / 1048576)} MB, and ${MOST[bucket]} is the most. Trim it, film it at 720p, or paste a link to it instead.`)
  const url = URL.createObjectURL(file), v = document.createElement('video')
  const plays = await new Promise(done => { v.onloadedmetadata = () => done(v.videoWidth > 0); v.onerror = () => done(false); setTimeout(() => done(true), 8000); v.preload = 'metadata'; v.src = url })
  URL.revokeObjectURL(url)
  if (!plays) throw new Error('That video doesn’t play in this browser, so it may not play for them either. Save it as an MP4 and try again.')
}

export async function sendFile(bucket, user, pid, file) {
  await checkFile(bucket, file)
  const path = `${user.id}/${pid}_${Date.now()}.${bucket === 'scripts' ? 'pdf' : endOf(file)}`
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: bucket === 'scripts' ? 'application/pdf' : VIDEO[endOf(file)] })
  if (error) throw new Error(/security|policy/i.test(error.message) ? 'That didn’t upload. The site may be out of space for new files, so try again later.' : `That didn’t upload. ${error.message}`)
  return path
}
// A link that stops working after an hour.
export async function openFile(bucket, path) {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 3600)
  if (error) throw new Error('That file isn’t there anymore.')
  return data.signedUrl
}
export const dropFiles = (bucket, paths) => (paths.length ? supabase.storage.from(bucket).remove(paths) : null)
export async function dropAllCrewFiles(id) {
  for (const bucket of ['scripts', 'auditions']) {
    const { data } = await supabase.storage.from(bucket).list(id, { limit: 1000 })
    if (data?.length) await dropFiles(bucket, data.map(f => `${id}/${f.name}`))
  }
}
