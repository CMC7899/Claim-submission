import React, { useState } from 'react'
import { useAuth } from '../store/auth'
import { Button, Toast } from '../components/UI'

interface LoginPageProps {
  onNavigate: (page: string) => void
}

export default function LoginPage({ onNavigate }: LoginPageProps) {
  const { login, oauthLogin } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [oauthLoading, setOauthLoading] = useState('')
  const [error, setError] = useState('')
  const [showPass, setShowPass] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email || !password) { setError('Please enter email and password.'); return }
    setLoading(true)
    setError('')
    try {
      await login(email, password)
      // Auth context will handle navigation via user state change
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  const handleOAuth = async (provider: string) => {
    setOauthLoading(provider)
    setError('')
    try {
      await oauthLogin(provider)
    } catch (err) {
      setError('OAuth login failed')
    } finally {
      setOauthLoading('')
    }
  }

  const fillDemo = (role: 'patient' | 'assessor') => {
    if (role === 'patient') { setEmail('patient@clinic.com'); setPassword('patient123') }
    else { setEmail('assessor@clinic.com'); setPassword('assessor123') }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 flex flex-col">
      {error && <Toast message={error} type="error" onClose={() => setError('')} />}

      {/* Hero Section */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 pt-12 pb-8">
        <div className="w-20 h-20 bg-white/20 rounded-3xl flex items-center justify-center mb-5 shadow-lg backdrop-blur-sm">
          <i className="fas fa-clinic-medical text-4xl text-white" />
        </div>
        <h1 className="text-3xl font-bold text-white mb-1">ClinicClaim</h1>
        <p className="text-blue-200 text-sm text-center">Smart Insurance Claim Management</p>
      </div>

      {/* Login Card */}
      <div className="bg-white rounded-t-[2rem] px-6 pt-8 pb-10 shadow-2xl">
        <h2 className="text-xl font-bold text-gray-800 mb-6">Sign In</h2>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Email</label>
            <div className="relative">
              <i className="fas fa-envelope absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl text-gray-800 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                autoComplete="email"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Password</label>
            <div className="relative">
              <i className="fas fa-lock absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-10 py-3 border border-gray-200 rounded-xl text-gray-800 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                autoComplete="current-password"
              />
              <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400">
                <i className={`fas ${showPass ? 'fa-eye-slash' : 'fa-eye'} text-sm`} />
              </button>
            </div>
          </div>

          <Button type="submit" variant="primary" size="lg" fullWidth loading={loading}>
            Sign In
          </Button>
        </form>

        {/* Divider */}
        <div className="flex items-center my-5">
          <div className="flex-1 border-t border-gray-200" />
          <span className="px-3 text-xs text-gray-400 font-medium">or continue with</span>
          <div className="flex-1 border-t border-gray-200" />
        </div>

        {/* OAuth Buttons */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => handleOAuth('google')}
            disabled={!!oauthLoading}
            className="flex items-center justify-center gap-2 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 active:scale-95 transition-all disabled:opacity-50"
          >
            <img src="https://cdn.jsdelivr.net/npm/simple-icons@v9/icons/google.svg" className="w-4 h-4" alt="Google" />
            Google
          </button>
          <button
            onClick={() => handleOAuth('apple')}
            disabled={!!oauthLoading}
            className="flex items-center justify-center gap-2 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 active:scale-95 transition-all disabled:opacity-50"
          >
            <i className="fab fa-apple text-base" />
            Apple
          </button>
        </div>

        {/* Demo Credentials */}
        <div className="mt-6 p-4 bg-blue-50 rounded-2xl border border-blue-100">
          <p className="text-xs font-semibold text-blue-700 mb-2 flex items-center gap-1">
            <i className="fas fa-info-circle" /> Demo Credentials
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => fillDemo('patient')}
              className="text-xs py-2 px-3 bg-white border border-blue-200 rounded-lg text-blue-700 font-medium hover:bg-blue-50 active:scale-95 transition-all text-left"
            >
              <i className="fas fa-user mr-1" /> Patient<br />
              <span className="text-gray-400 font-normal">patient@clinic.com</span>
            </button>
            <button
              onClick={() => fillDemo('assessor')}
              className="text-xs py-2 px-3 bg-white border border-blue-200 rounded-lg text-blue-700 font-medium hover:bg-blue-50 active:scale-95 transition-all text-left"
            >
              <i className="fas fa-user-tie mr-1" /> Assessor<br />
              <span className="text-gray-400 font-normal">assessor@clinic.com</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
