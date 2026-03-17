import React, { useState } from 'react'
import { useAuth } from '../store/auth'
import { Button, Card } from './UI'

interface SettingsPanelProps {
  onLogout: () => void
}

export default function SettingsPanel({ onLogout }: SettingsPanelProps) {
  const { user } = useAuth()

  return (
    <div className="space-y-4">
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

      {/* Smart Features */}
      <Card>
        <p className="text-xs font-semibold text-gray-500 uppercase mb-3">Smart Features</p>
        <div className="space-y-3">
          <FeatureRow
            icon="fas fa-file-invoice"
            iconColor="text-purple-500"
            iconBg="bg-purple-50"
            title="Invoice Scanning"
            desc="Automatically read and extract data from invoice photos"
            enabled
          />
          <FeatureRow
            icon="fas fa-microphone"
            iconColor="text-red-500"
            iconBg="bg-red-50"
            title="Voice-to-Text"
            desc="Convert your voice recording to written explanation"
            enabled
          />
        </div>
      </Card>

      {/* App Info */}
      <Card>
        <p className="text-xs font-semibold text-gray-500 uppercase mb-3">About</p>
        <div className="space-y-2">
          <InfoRow label="App" value="ClinicClaim" />
          <InfoRow label="Version" value="1.0.0" />
          <InfoRow label="Platform" value="Cloud" />
        </div>
      </Card>

      {/* Support */}
      <Card>
        <p className="text-xs font-semibold text-gray-500 uppercase mb-3">Support</p>
        <div className="space-y-3">
          <button className="w-full flex items-center gap-3 py-2 text-left active:scale-[0.98] transition-transform">
            <div className="w-9 h-9 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0">
              <i className="fas fa-question-circle text-blue-500 text-sm" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-800">Help &amp; FAQ</p>
              <p className="text-xs text-gray-400">Get help with your claims</p>
            </div>
            <i className="fas fa-chevron-right text-gray-300 text-xs ml-auto" />
          </button>
          <button className="w-full flex items-center gap-3 py-2 text-left active:scale-[0.98] transition-transform">
            <div className="w-9 h-9 bg-emerald-50 rounded-xl flex items-center justify-center flex-shrink-0">
              <i className="fas fa-headset text-emerald-500 text-sm" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-800">Contact Support</p>
              <p className="text-xs text-gray-400">Reach our claims support team</p>
            </div>
            <i className="fas fa-chevron-right text-gray-300 text-xs ml-auto" />
          </button>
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
        {enabled ? 'Active' : 'Off'}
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
