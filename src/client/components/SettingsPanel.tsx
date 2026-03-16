import React, { useState } from 'react'
import { useAuth } from '../store/auth'
import { Button, Toast, Card } from './UI'

interface SettingsPanelProps {
  onLogout: () => void
}

export default function SettingsPanel({ onLogout }: SettingsPanelProps) {
  const { user, apiKey, setApiKey } = useAuth()
  // Sync keyInput whenever apiKey changes (e.g. after IndexedDB loads)
  const [keyInput, setKeyInput] = React.useState(apiKey)
  React.useEffect(() => { setKeyInput(apiKey) }, [apiKey])
  const [showKey, setShowKey] = useState(false)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  const handleSaveKey = async () => {
    setSaving(true)
    try {
      await setApiKey(keyInput.trim())
      setToast({ message: 'API key saved!', type: 'success' })
    } catch {
      setToast({ message: 'Failed to save API key', type: 'error' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <h2 className="text-base font-bold text-gray-800 mb-3">Settings</h2>

      {/* User Info */}
      <Card>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center">
            <i className={`fas ${user?.role === 'assessor' ? 'fa-user-tie' : 'fa-user'} text-white text-lg`} />
          </div>
          <div>
            <p className="font-semibold text-gray-800">{user?.name}</p>
            <p className="text-sm text-gray-500">{user?.email}</p>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium mt-1 inline-block ${
              user?.role === 'assessor' ? 'bg-slate-100 text-slate-700' : 'bg-blue-100 text-blue-700'
            }`}>
              {user?.role === 'assessor' ? 'Assessor' : 'Patient'}
            </span>
          </div>
        </div>
      </Card>

      {/* Google AI API Key */}
      <Card>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 bg-amber-100 rounded-xl flex items-center justify-center">
            <i className="fas fa-key text-amber-600 text-sm" />
          </div>
          <div>
            <p className="font-semibold text-gray-800 text-sm">Google AI API Key</p>
            <p className="text-xs text-gray-500">Required for OCR and Speech-to-Text</p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              value={keyInput}
              onChange={e => setKeyInput(e.target.value)}
              placeholder="AIza..."
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 pr-10"
            />
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
            >
              <i className={`fas ${showKey ? 'fa-eye-slash' : 'fa-eye'} text-sm`} />
            </button>
          </div>

          {keyInput && (
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <i className={`fas ${apiKey === keyInput ? 'fa-check-circle text-emerald-500' : 'fa-exclamation-circle text-amber-500'}`} />
              {apiKey === keyInput ? 'API key is saved' : 'Unsaved changes'}
            </div>
          )}

          <Button variant="primary" size="sm" fullWidth onClick={handleSaveKey} loading={saving} icon="fas fa-save">
            Save API Key
          </Button>

          <div className="bg-blue-50 rounded-xl p-3">
            <p className="text-xs font-semibold text-blue-700 mb-1 flex items-center gap-1">
              <i className="fas fa-info-circle" /> How to get API key
            </p>
            <ol className="text-xs text-blue-600 space-y-0.5 list-decimal list-inside">
              <li>Go to <a href="https://console.cloud.google.com" target="_blank" rel="noopener noreferrer" className="underline">Google Cloud Console</a></li>
              <li>Enable Vision API and Speech-to-Text API</li>
              <li>Create credentials → API key</li>
              <li>Paste the key here</li>
            </ol>
          </div>
        </div>
      </Card>

      {/* App Info */}
      <Card>
        <p className="text-xs font-semibold text-gray-500 uppercase mb-3">About</p>
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">App Name</span>
            <span className="font-medium text-gray-800">ClinicClaim</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Version</span>
            <span className="font-medium text-gray-800">1.0.0</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Platform</span>
            <span className="font-medium text-gray-800">Cloudflare Pages</span>
          </div>
        </div>
      </Card>

      {/* Logout */}
      <Button
        variant="danger"
        size="lg"
        fullWidth
        icon="fas fa-sign-out-alt"
        onClick={onLogout}
      >
        Sign Out
      </Button>
    </div>
  )
}
