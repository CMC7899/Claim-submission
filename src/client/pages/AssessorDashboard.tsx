import React, { useState, useEffect } from 'react'
import { useAuth } from '../store/auth'
import { api, Claim, ClaimStats } from '../utils/api'
import { StatusBadge, Card, BottomNav, LoadingSpinner, EmptyState, formatDate, formatCurrency, Toast, TopBar, Button, Modal } from '../components/UI'
import SettingsPanel from '../components/SettingsPanel'

interface AssessorDashboardProps {
  onNavigate: (page: string, params?: Record<string, unknown>) => void
}

type StatusFilter = 'all' | 'pending' | 'approved' | 'rejected' | 'resubmitted'

export default function AssessorDashboard({ onNavigate }: AssessorDashboardProps) {
  const { user, logout } = useAuth()
  const [claims, setClaims] = useState<Claim[]>([])
  const [stats, setStats] = useState<ClaimStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [activeTab, setActiveTab] = useState<'claims' | 'settings'>('claims')
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null)

  useEffect(() => {
    loadClaims()
  }, [filter])

  const loadClaims = async () => {
    setLoading(true)
    try {
      const res = await api.getAssessorClaims(filter)
      setClaims(res.claims)
      setStats(res.stats)
    } catch {
      setToast({ message: 'Failed to load claims', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const navItems = [
    { icon: 'fas fa-clipboard-list', label: 'Claims', active: activeTab === 'claims', onClick: () => setActiveTab('claims') },
    { icon: 'fas fa-cog', label: 'Settings', active: activeTab === 'settings', onClick: () => setActiveTab('settings') },
  ]

  const filterTabs: { key: StatusFilter; label: string; count?: number }[] = [
    { key: 'all', label: 'All', count: stats?.total },
    { key: 'pending', label: 'Pending', count: stats?.pending },
    { key: 'resubmitted', label: 'Resubmitted', count: stats?.resubmitted },
    { key: 'approved', label: 'Approved', count: stats?.approved },
    { key: 'rejected', label: 'Rejected', count: stats?.rejected },
  ]

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {/* Header */}
      <div className="bg-gradient-to-br from-slate-700 to-slate-900 px-5 pt-12 pb-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <p className="text-slate-400 text-sm">Assessor Portal</p>
            <h1 className="text-white text-xl font-bold">{user?.name}</h1>
          </div>
          <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center">
            <i className="fas fa-user-tie text-white" />
          </div>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-4 gap-2">
            <StatChip label="Total" value={stats.total} color="text-white" />
            <StatChip label="Pending" value={stats.pending} color="text-amber-300" />
            <StatChip label="Approved" value={stats.approved} color="text-emerald-300" />
            <StatChip label="Rejected" value={stats.rejected} color="text-red-300" />
          </div>
        )}
      </div>

      <div className="px-4 pt-5">
        {activeTab === 'claims' && (
          <>
            {/* Filter Tabs */}
            <div className="flex gap-2 overflow-x-auto pb-2 mb-4 scrollbar-hide">
              {filterTabs.map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setFilter(tab.key)}
                  className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                    filter === tab.key
                      ? 'bg-slate-800 text-white shadow'
                      : 'bg-white text-gray-600 border border-gray-200'
                  }`}
                >
                  {tab.label}
                  {tab.count !== undefined && (
                    <span className={`text-xs rounded-full px-1.5 py-0.5 ${filter === tab.key ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'}`}>
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="flex justify-center py-10"><LoadingSpinner size="lg" /></div>
            ) : claims.length === 0 ? (
              <EmptyState icon="fas fa-clipboard-check" title="No claims found" description="Claims matching this filter will appear here." />
            ) : (
              <div className="space-y-3">
                {claims.map(claim => (
                  <ClaimCard
                    key={claim.claimId}
                    claim={claim}
                    onClick={() => onNavigate('claimDetail', { claimId: claim.claimId })}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'settings' && <SettingsPanel onLogout={logout} />}
      </div>

      <BottomNav items={navItems} />
    </div>
  )
}

function StatChip({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="bg-white/10 rounded-xl p-2 text-center">
      <p className={`text-lg font-bold ${color}`}>{value}</p>
      <p className="text-slate-400 text-xs">{label}</p>
    </div>
  )
}

function ClaimCard({ claim, onClick }: { claim: Claim; onClick: () => void }) {
  return (
    <Card onClick={onClick} className="active:scale-[0.98] transition-transform">
      <div className="flex items-start gap-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
          claim.status === 'resubmitted' ? 'bg-blue-50' :
          claim.status === 'pending' ? 'bg-amber-50' : 'bg-gray-50'
        }`}>
          <i className={`fas fa-file-medical text-sm ${
            claim.status === 'resubmitted' ? 'text-blue-500' :
            claim.status === 'pending' ? 'text-amber-500' : 'text-gray-400'
          }`} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold text-gray-800 text-sm truncate">{claim.patientName}</p>
              <p className="text-xs text-gray-500 truncate">{claim.diagnosis}</p>
            </div>
            <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
              <span className="text-sm font-bold text-gray-800">{formatCurrency(claim.claimedAmount)}</span>
              <StatusBadge status={claim.status} />
            </div>
          </div>
          <div className="flex items-center gap-3 mt-2">
            <span className="text-xs text-gray-400 flex items-center gap-1">
              <i className="fas fa-hospital text-gray-300" />
              {claim.clinic}
            </span>
            <span className="text-xs text-gray-400 flex items-center gap-1">
              <i className="fas fa-calendar text-gray-300" />
              {formatDate(claim.visitDate)}
            </span>
          </div>
          {claim.status === 'resubmitted' && claim.explanationText && (
            <div className="mt-2 bg-blue-50 rounded-lg p-2">
              <p className="text-xs text-blue-700 font-medium flex items-center gap-1">
                <i className="fas fa-comment-dots" /> Patient has provided an explanation
              </p>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}
