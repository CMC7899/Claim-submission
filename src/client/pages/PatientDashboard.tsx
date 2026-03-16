import React, { useState, useEffect } from 'react'
import { useAuth } from '../store/auth'
import { api, Visit, Notification } from '../utils/api'
import { StatusBadge, Card, BottomNav, LoadingSpinner, EmptyState, formatDate, formatCurrency, Toast } from '../components/UI'
import SettingsPanel from '../components/SettingsPanel'

interface PatientDashboardProps {
  onNavigate: (page: string, params?: Record<string, unknown>) => void
}

export default function PatientDashboard({ onNavigate }: PatientDashboardProps) {
  const { user, logout } = useAuth()
  const [visits, setVisits] = useState<Visit[]>([])
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'visits' | 'notifications' | 'settings'>('visits')
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null)

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setLoading(true)
    try {
      const [visitsRes, notifRes] = await Promise.all([
        api.getVisits(),
        api.getNotifications(),
      ])
      setVisits(visitsRes.visits)
      setNotifications(notifRes.notifications)
    } catch (err) {
      setToast({ message: 'Failed to load data', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const unreadCount = notifications.filter(n => !n.read).length
  const pendingClaims = visits.filter(v => v.claimStatus === 'pending').length
  const approvedClaims = visits.filter(v => v.claimStatus === 'approved').length
  const rejectedClaims = visits.filter(v => v.claimStatus === 'rejected').length

  const navItems = [
    { icon: 'fas fa-home', label: 'Visits', active: activeTab === 'visits', onClick: () => setActiveTab('visits') },
    { icon: 'fas fa-bell', label: 'Notifications', active: activeTab === 'notifications', onClick: () => setActiveTab('notifications'), badge: unreadCount },
    { icon: 'fas fa-cog', label: 'Settings', active: activeTab === 'settings', onClick: () => setActiveTab('settings') },
  ]

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {/* Header */}
      <div className="bg-gradient-to-br from-blue-600 to-indigo-700 px-5 pt-12 pb-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="text-blue-200 text-sm">Good morning,</p>
            <h1 className="text-white text-xl font-bold">{user?.name}</h1>
          </div>
          <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
            <i className="fas fa-user text-white" />
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-3 text-center">
            <p className="text-2xl font-bold text-white">{visits.length}</p>
            <p className="text-blue-200 text-xs">Visits</p>
          </div>
          <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-3 text-center">
            <p className="text-2xl font-bold text-amber-300">{pendingClaims}</p>
            <p className="text-blue-200 text-xs">Pending</p>
          </div>
          <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-3 text-center">
            <p className="text-2xl font-bold text-emerald-300">{approvedClaims}</p>
            <p className="text-blue-200 text-xs">Approved</p>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="px-4 pt-5">
        {activeTab === 'visits' && (
          <>
            {/* Rejected claims banner */}
            {rejectedClaims > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-4 mb-4 flex items-start gap-3">
                <i className="fas fa-exclamation-circle text-red-500 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-red-700">Action Required</p>
                  <p className="text-xs text-red-600">{rejectedClaims} claim(s) rejected — tap a rejected visit to explain.</p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-gray-800">Recent Visits</h2>
              <button onClick={loadData} className="text-blue-600 text-sm">
                <i className="fas fa-sync-alt" />
              </button>
            </div>

            {loading ? (
              <div className="flex justify-center py-10">
                <LoadingSpinner size="lg" />
              </div>
            ) : visits.length === 0 ? (
              <EmptyState icon="fas fa-calendar-times" title="No visits found" description="Your visit history will appear here." />
            ) : (
              <div className="space-y-3">
                {visits.map(visit => (
                  <VisitCard
                    key={visit.visitId}
                    visit={visit}
                    onClick={() => onNavigate('visitDetail', { visitId: visit.visitId, visit })}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'notifications' && (
          <NotificationsTab notifications={notifications} onNavigate={onNavigate} />
        )}

        {activeTab === 'settings' && (
          <SettingsPanel onLogout={logout} />
        )}
      </div>

      <BottomNav items={navItems} />
    </div>
  )
}

function VisitCard({ visit, onClick }: { visit: Visit; onClick: () => void }) {
  const claimIcon = {
    pending: { icon: 'fas fa-clock', color: 'text-amber-500' },
    approved: { icon: 'fas fa-check-circle', color: 'text-emerald-500' },
    rejected: { icon: 'fas fa-times-circle', color: 'text-red-500' },
    resubmitted: { icon: 'fas fa-redo', color: 'text-blue-500' },
  }[visit.claimStatus || ''] || null

  return (
    <Card onClick={onClick} className="active:scale-[0.98] transition-transform">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0">
          <i className="fas fa-hospital text-blue-500" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold text-gray-800 text-sm truncate">{visit.clinic}</p>
              <p className="text-xs text-gray-500 mt-0.5 truncate">{visit.diagnosis}</p>
            </div>
            <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
              <span className="text-sm font-bold text-gray-800">{formatCurrency(visit.totalAmount)}</span>
              {visit.claimStatus ? (
                <StatusBadge status={visit.claimStatus} />
              ) : (
                <span className="text-xs text-blue-600 font-medium bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100">
                  Submit Claim
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3 mt-2">
            <span className="text-xs text-gray-400 flex items-center gap-1">
              <i className="fas fa-calendar text-gray-300" />
              {formatDate(visit.date)}
            </span>
            <span className="text-xs text-gray-400 flex items-center gap-1">
              <i className="fas fa-user-md text-gray-300" />
              {visit.doctor}
            </span>
          </div>
        </div>
      </div>
    </Card>
  )
}

function NotificationsTab({ notifications, onNavigate }: { notifications: Notification[]; onNavigate: (page: string, params?: Record<string, unknown>) => void }) {
  if (notifications.length === 0) {
    return <EmptyState icon="fas fa-bell-slash" title="No notifications" description="You'll be notified when your claims are updated." />
  }

  const typeStyle = {
    claim_approved: { icon: 'fas fa-check-circle', color: 'text-emerald-500', bg: 'bg-emerald-50' },
    claim_rejected: { icon: 'fas fa-times-circle', color: 'text-red-500', bg: 'bg-red-50' },
    claim_submitted: { icon: 'fas fa-paper-plane', color: 'text-blue-500', bg: 'bg-blue-50' },
  }

  return (
    <div className="space-y-3">
      <h2 className="text-base font-bold text-gray-800 mb-3">Notifications</h2>
      {notifications.map(notif => {
        const style = typeStyle[notif.type as keyof typeof typeStyle] || { icon: 'fas fa-bell', color: 'text-gray-500', bg: 'bg-gray-50' }
        return (
          <Card
            key={notif.id}
            className={`${!notif.read ? 'border-l-4 border-l-blue-500' : ''}`}
            onClick={() => notif.claimId && notif.type === 'claim_rejected' && onNavigate('rejectExplain', { claimId: notif.claimId })}
          >
            <div className="flex items-start gap-3">
              <div className={`w-9 h-9 ${style.bg} rounded-xl flex items-center justify-center flex-shrink-0`}>
                <i className={`${style.icon} ${style.color} text-sm`} />
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm ${!notif.read ? 'font-semibold text-gray-800' : 'text-gray-600'}`}>{notif.message}</p>
                <p className="text-xs text-gray-400 mt-1">{new Date(notif.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                {notif.type === 'claim_rejected' && (
                  <span className="text-xs text-red-600 font-medium mt-1 inline-block">Tap to explain →</span>
                )}
              </div>
              {!notif.read && <div className="w-2 h-2 bg-blue-500 rounded-full mt-1.5 flex-shrink-0" />}
            </div>
          </Card>
        )
      })}
    </div>
  )
}
