import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from './supabase'

type AuthState = { user: User | null; role: string | null; loading: boolean; refreshRole: () => Promise<void> }
const AuthContext = createContext<AuthState>({ user: null, role: null, loading: true, refreshRole: async () => {} })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [role, setRole] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const refreshRole = async () => {
    if (!supabase || !user) { setRole(null); return }
    const { data } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
    setRole(data?.role ?? 'member')
  }
  useEffect(() => {
    if (!supabase) { setLoading(false); return }
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setLoading(false) })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      if (!session) setRole(null)
    })
    return () => listener.subscription.unsubscribe()
  }, [])
  useEffect(() => { void refreshRole() }, [user])
  return <AuthContext.Provider value={{ user, role, loading, refreshRole }}>{children}</AuthContext.Provider>
}
export const useAuth = () => useContext(AuthContext)
