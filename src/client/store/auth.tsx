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

// Default API key (can be overridden in Settings)
const DEFAULT_API_KEY = 'AIzaSyBuQ4kH0-In6n12xUKvJkk5oawY2ocIo4w'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [apiKey, setApiKeyState] = useState(DEFAULT_API_KEY)

  useEffect(() => {
    // Restore session
    const token = localStorage.getItem('auth_token')
    const userData = localStorage.getItem('user_data')
    if (token && userData) {
      try {
        setUser(JSON.parse(userData))
      } catch {}
    }
    // Load API key – seed default if none saved yet
    settingsDB.getApiKey().then(async key => {
      if (key) {
        setApiKeyState(key)
      } else {
        // First run: persist the default key so Settings shows it pre-filled
        await settingsDB.setApiKey(DEFAULT_API_KEY)
        setApiKeyState(DEFAULT_API_KEY)
      }
    }).catch(() => {})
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
