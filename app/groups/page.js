'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import Link from 'next/link'

export default function GroupsPage() {
  const { user } = useAuth()
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', description: '', location: '', genre: '' })
  const [saving, setSaving] = useState(false)

  useEffect(() => { fetchGroups() }, [])

  async function fetchGroups() {
    const { data } = await supabase
      .from('groups')
      .select(`*, group_members(user_id)`)
      .order('created_at', { ascending: false })
    setGroups(data ?? [])
    setLoading(false)
  }

  async function handleCreate(e) {
    e.preventDefault()
    if (!user) return
    setSaving(true)
    const { data, error } = await supabase.from('groups').insert({
      ...form,
      admin_id: user.id,
    }).select().single()

    if (!error) {
      await supabase.from('group_members').insert({ group_id: data.id, user_id: user.id })
      setGroups(prev => [{ ...data, group_members: [{ user_id: user.id }] }, ...prev])
      setShowForm(false)
      setForm({ name: '', description: '', location: '', genre: '' })
    }
    setSaving(false)
  }

  async function toggleJoin(group) {
    if (!user) return
    const isMember = group.group_members.some(m => m.user_id === user.id)
    if (isMember) {
      await supabase.from('group_members').delete().eq('group_id', group.id).eq('user_id', user.id)
    } else {
      await supabase.from('group_members').insert({ group_id: group.id, user_id: user.id })
    }
    fetchGroups()
  }

  if (loading) return <div className="text-center text-gray-500 mt-20">Loading...</div>

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Movie Groups</h1>
        {user && (
          <button
            onClick={() => setShowForm(!showForm)}
            className="bg-white text-black text-sm font-semibold px-4 py-2 rounded-full hover:bg-gray-200"
          >
            + Create
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-gray-900 border border-gray-800 rounded-2xl p-5 mb-6 space-y-3">
          <h2 className="font-semibold mb-1">New Group</h2>
          <input
            placeholder="Group name"
            value={form.name}
            onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
            required
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none text-sm"
          />
          <input
            placeholder="Location (e.g. Atlanta, GA)"
            value={form.location}
            onChange={e => setForm(p => ({ ...p, location: e.target.value }))}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none text-sm"
          />
          <input
            placeholder="Genre focus (e.g. Horror, Sci-Fi)"
            value={form.genre}
            onChange={e => setForm(p => ({ ...p, genre: e.target.value }))}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none text-sm"
          />
          <textarea
            placeholder="Description (optional)"
            value={form.description}
            onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
            rows={2}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none text-sm resize-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full bg-white text-black font-semibold py-2.5 rounded-lg hover:bg-gray-200 disabled:opacity-50 text-sm"
          >
            {saving ? 'Creating...' : 'Create Group'}
          </button>
        </form>
      )}

      {groups.length === 0 ? (
        <p className="text-gray-500 text-center mt-16">No groups yet. Create one!</p>
      ) : (
        <div className="space-y-4">
          {groups.map(group => {
            const isMember = user && group.group_members.some(m => m.user_id === user.id)
            return (
              <div key={group.id} className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="font-bold text-lg">{group.name}</h3>
                    {group.location && <p className="text-gray-400 text-sm mt-0.5">📍 {group.location}</p>}
                    {group.genre && <p className="text-gray-400 text-sm">🎬 {group.genre}</p>}
                    {group.description && <p className="text-gray-300 text-sm mt-2">{group.description}</p>}
                    <p className="text-gray-600 text-xs mt-2">{group.group_members.length} members</p>
                  </div>
                  {user && (
                    <button
                      onClick={() => toggleJoin(group)}
                      className={`ml-4 px-4 py-1.5 rounded-full text-sm font-medium flex-shrink-0 ${
                        isMember
                          ? 'border border-gray-600 text-gray-300 hover:border-red-500 hover:text-red-400'
                          : 'bg-white text-black hover:bg-gray-200'
                      }`}
                    >
                      {isMember ? 'Leave' : 'Join'}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
