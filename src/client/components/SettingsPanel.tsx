import React, { useState } from 'react'
import { useAuth } from '../store/auth'
import { Button, Toast, Card } from './UI'

interface SettingsPanelProps {
  onLogout: () => void
}

export default function SettingsPanel({ onLogout }: SettingsPanelProps) {
  const { user, apiKey, setApiKey } = useAuth()
  const [keyInput, setKeyInput] = React.useState(apiKey)
  React.useEffect(() => { setKeyInput(apiKey) }, [apiKey])
  const [showKey, setShowKey] = useState(false)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<'ok' | 'fail' | null>(null)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null)

  const handleSaveKey = async () => {
    const trimmed = keyInput.trim()
    if (!trimmed) { setToast({ message: 'Please enter an API key', type: 'error' }); return }
    setSaving(true)
    try {
      await setApiKey(trimmed)
      setTestResult(null)
      setToast({ message: '✅ API key saved!', type: 'success' })
    } catch {
      setToast({ message: 'Failed to save API key', type: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const handleTestKey = async () => {
    const trimmed = keyInput.trim()
    if (!trimmed) { setToast({ message: 'Enter an API key first', type: 'error' }); return }
    setTesting(true)
    setTestResult(null)
    try {
      // Quick test: list models
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${trimmed}`
      )
      if (res.ok) {
        setTestResult('ok')
        setToast({ message: '✅ API key is valid!', type: 'success' })
      } else {
        const err = await res.json().catch(() => ({}))
        setTestResult('fail')
        setToast({ message: `Invalid key: ${(err as { error?: { message?: string } }).error?.message || res.statusText}`, type: 'error' })
      }
    } catch {
      setTestResult('fail')
      setToast({ message: 'Could not reach Google AI – check network', type: 'error' })
    } finally {
      setTesting(false)
    }
  }

  const isSaved = apiKey === keyInput.trim()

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
            <p className="font-semibold text-gray-800 text-sm">Google AI Studio API Key</p>
            <p className="text-xs text-gray-500">Used for OCR (invoice scanning) &amp; speech transcription</p>
          </div>
        </div>

        <div className="space-y-3">
          {/* Server key active banner */}
          {apiKey && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
              <i className="fas fa-shield-alt text-emerald-500 text-sm flex-shrink-0" />
              <p className="text-xs text-emerald-700 font-medium">
                API key is securely configured on the server — no action needed.
              </p>
            </div>
          )}
          <p className="text-xs text-gray-400">You can override the server key below (stored only in your browser):</p>
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              value={keyInput}
              onChange={e => { setKeyInput(e.target.value); setTestResult(null) }}
              placeholder="AIzaSy..."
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

          {/* Save status */}
          {keyInput && (
            <div className={`flex items-center gap-1.5 text-xs ${
              testResult === 'ok' ? 'text-emerald-600'
              : testResult === 'fail' ? 'text-red-500'
              : isSaved ? 'text-emerald-600' : 'text-amber-600'
            }`}>
              <i className={`fas ${
                testResult === 'ok' ? 'fa-check-circle'
                : testResult === 'fail' ? 'fa-times-circle'
                : isSaved ? 'fa-check-circle' : 'fa-exclamation-circle'
              }`} />
              {testResult === 'ok' ? 'Key verified with Google AI ✓'
               : testResult === 'fail' ? 'Key is invalid or rejected'
               : isSaved ? 'API key saved' : 'Unsaved changes'}
            </div>
          )}

          <div className="flex gap-2">
            <Button variant="secondary" size="sm" className="flex-1" onClick={handleTestKey} loading={testing} icon="fas fa-vial">
              Test Key
            </Button>
            <Button variant="primary" size="sm" className="flex-1" onClick={handleSaveKey} loading={saving} icon="fas fa-save">
              Save Key
            </Button>
          </div>

          {/* How to get the key */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-3 border border-blue-100">
            <p className="text-xs font-semibold text-blue-700 mb-2 flex items-center gap-1">
              <i className="fas fa-magic" /> How to get a Google AI Studio key
            </p>
            <ol className="text-xs text-blue-600 space-y-1 list-decimal list-inside">
              <li>Go to <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="underline font-medium">aistudio.google.com/apikey</a></li>
              <li>Sign in with your Google account</li>
              <li>Click <strong>"Create API key"</strong></li>
              <li>Copy and paste it here, then <strong>Save</strong></li>
            </ol>
            <p className="text-xs text-blue-500 mt-2 flex items-center gap-1">
              <i className="fas fa-info-circle" /> Free tier is sufficient for testing
            </p>
          </div>
        </div>
      </Card>

      {/* AI Features card */}
      <Card>
        <p className="text-xs font-semibold text-gray-500 uppercase mb-3">AI Features</p>
        <div className="space-y-3">
          <p className="text-xs text-gray-400">You can override the server key below (stored only in your browser):</p>
          <FeatureRow
            icon="fas fa-magic"
            iconColor="text-purple-500"
            iconBg="bg-purple-50"
            title="Invoice OCR"
            desc="Scan invoice images with Gemini 2.5 Flash"
            enabled={!!apiKey}
          />
          <FeatureRow
            icon="fas fa-microphone"
            iconColor="text-red-500"
            iconBg="bg-red-50"
            title="Speech-to-Text"
            desc="Transcribe audio explanations via Gemini AI"
            enabled={!!apiKey}
          />
        </div>
      </Card>

      {/* App Info */}
      <Card>
        <p className="text-xs font-semibold text-gray-500 uppercase mb-3">About</p>
        <div className="space-y-2">
          <InfoRow label="App" value="ClinicClaim" />
          <InfoRow label="Version" value="1.0.0" />
          <InfoRow label="AI Model" value="Gemini 2.5 Flash" />
          <InfoRow label="Platform" value="Cloudflare Pages" />
        </div>
      </Card>

      {/* Logout */}
      <Button variant="danger" size="lg" fullWidth icon="fas fa-sign-out-alt" onClick={onLogout}>
        Sign Out
      </Button>
    </div>
  )
}

function FeatureRow({ icon, iconColor, iconBg, title, desc, enabled }: {
  icon: string; iconColor: string; iconBg: string; title: string; desc: string; enabled: boolean
}) {
  return (
    <div className="flex items-center gap-3">
      <div className={`w-9 h-9 ${iconBg} rounded-xl flex items-center justify-center flex-shrink-0`}>
        <i className={`${icon} ${iconColor} text-sm`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-800">{title}</p>
        <p className="text-xs text-gray-400">{desc}</p>
      </div>
      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
        {enabled ? 'Active' : 'No key'}
      </span>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-gray-500">{label}</span>
      <span className="font-medium text-gray-800">{value}</span>
    </div>
  )
}
