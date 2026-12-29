import { supabase } from './supabase'
import { run } from './db'

// The database only accepts these reasons, so change its list too when adding one.
export const WHYS = ['Hate or a slur', 'Threats or harassment', 'Spam or fake', 'Something else']
export const SLUR = 'That has a slur in it. Change it and try again.'

export const report = (what, target, why) => run(supabase.rpc('report', { what, target, why }))
export const block = uid => run(supabase.rpc('block_person', { uid }))
export const unblock = (me, uid) => run(supabase.from('user_blocks').delete().eq('blocker_id', me).eq('blocked_id', uid))
export const myBlocks = () => run(supabase.rpc('my_blocks'))
