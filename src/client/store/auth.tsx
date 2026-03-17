import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react'
import { api, User } from '../utils/api'
import { settingsDB } from '../store/db'

interface AuthContextType {
  user: User | null
  loading: boolean
  apiKey: string
  login: (email: string, password: string) => Promise<void>
  oauthLogin: (provider: string) => Promise<void>
  logout: () => void
  setApiKey: (key: string) => Promise<void>
}

const AuthContext = createContext<AuthContextType | null>(null)

// ── Fetch the Google AI API key from the server (stored in Cloudflare env) ──
// This keeps the key out of source code and the client bundle entirely.
async function fetchServerApiKey(): Promise<string> {
  try {
    const res = await fetch('/api/config/api-key')
    if (res.ok) {
      const data = await res.json() as { apiKey?: string }
      return data.apiKey || ''
    }
  } catch { /* network error — fall through */ }
  return ''
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [apiKey, setApiKeyState] = useState('')

  useEffect(() => {
    // Restore session
    const token = localStorage.getItem('auth_token')
    const userData = localStorage.getItem('user_data')
    if (token && userData) {
      try { setUser(JSON.parse(userData)) } catch {}
    }

    // Load API key:
    //   1. Check IndexedDB (user may have overridden in Settings)
    //   2. If none saved, fetch from server env (Cloudflare secret)
    //   3. If server returns empty, leave blank — user must set in Settings
    settingsDB.getApiKey().then(async (saved) => {
      if (saved) {
        setApiKeyState(saved)
      } else {
        const serverKey = await fetchServerApiKey()
        if (serverKey) {
          // Persist so subsequent loads skip the network call
          await settingsDB.setApiKey(serverKey)
          setApiKeyState(serverKey)
        }
        // If serverKey is empty the user will see the "set API key" prompt in Settings
      }
    }).catch(() => {
      // IndexedDB unavailable — try server key directly
      fetchServerApiKey().then(k => { if (k) setApiKeyState(k) })
    }).finally(() => {
      setLoading(false)
    })

    setLoading(false)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const data = await api.login(email, password)
    localStorage.setItem('auth_token', data.token)
    localStorage.setItem('user_id', data.user.id)
    localStorage.setItem('user_data', JSON.stringify(data.user))
    setUser(data.user)
  }, [])

  const oauthLogin = useCallback(async (provider: string) => {
    const data = await api.oauthMock(provider)
    localStorage.setItem('auth_token', data.token)
    localStorage.setItem('user_id', data.user.id)
    localStorage.setItem('user_data', JSON.stringify(data.user))
    setUser(data.user)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('auth_token')
    localStorage.removeItem('user_id')
    localStorage.removeItem('user_data')
    setUser(null)
  }, [])

  const setApiKey = useCallback(async (key: string) => {
    await settingsDB.setApiKey(key)
    setApiKeyState(key)
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, apiKey, login, oauthLogin, logout, setApiKey }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
