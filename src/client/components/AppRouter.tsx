import React, { useState } from 'react'
import { useAuth } from '../store/auth'
import LoginPage from '../pages/LoginPage'
import PatientDashboard from '../pages/PatientDashboard'
import AssessorDashboard from '../pages/AssessorDashboard'
import VisitDetailPage from '../pages/VisitDetailPage'
import ClaimDetailPage from '../pages/ClaimDetailPage'
import RejectExplainPage from '../pages/RejectExplainPage'
import { LoadingSpinner } from './UI'

type Page =
  | { name: 'login' }
  | { name: 'patientDashboard' }
  | { name: 'assessorDashboard' }
  | { name: 'visitDetail'; visitId: string }
  | { name: 'claimDetail'; claimId: string }
  | { name: 'rejectExplain'; claimId: string }

export default function AppRouter() {
  const { user, loading } = useAuth()
  const [page, setPage] = useState<Page>({ name: 'login' })
  const [history, setHistory] = useState<Page[]>([])

  const navigate = (pageName: string, params?: Record<string, unknown>) => {
    const newPage = buildPage(pageName, params)
    if (newPage) {
      setHistory(h => [...h, page])
      setPage(newPage)
    }
  }

  const goBack = () => {
    if (history.length > 0) {
      const prev = history[history.length - 1]
      setHistory(h => h.slice(0, -1))
      setPage(prev)
    } else {
      // Go to root based on role
      setPage(user?.role === 'assessor' ? { name: 'assessorDashboard' } : { name: 'patientDashboard' })
    }
  }

  // Auto-navigate when auth changes
  React.useEffect(() => {
    if (!loading) {
      if (user) {
        setPage(user.role === 'assessor' ? { name: 'assessorDashboard' } : { name: 'patientDashboard' })
        setHistory([])
      } else {
        setPage({ name: 'login' })
        setHistory([])
      }
    }
  }, [user, loading])

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-blue-600 to-indigo-700 gap-4">
        <div className="w-20 h-20 bg-white/20 rounded-3xl flex items-center justify-center">
          <i className="fas fa-clinic-medical text-4xl text-white" />
        </div>
        <LoadingSpinner size="lg" color="text-white" />
        <p className="text-white/70 text-sm">Loading ClinicClaim...</p>
      </div>
    )
  }

  // Route rendering
  if (!user) return <LoginPage onNavigate={navigate} />

  switch (page.name) {
    case 'patientDashboard':
      return <PatientDashboard onNavigate={navigate} />

    case 'assessorDashboard':
      return <AssessorDashboard onNavigate={navigate} />

    case 'visitDetail':
      return (
        <VisitDetailPage
          visitId={(page as { name: string; visitId: string }).visitId}
          onBack={goBack}
          onNavigate={navigate}
        />
      )

    case 'claimDetail':
      return (
        <ClaimDetailPage
          claimId={(page as { name: string; claimId: string }).claimId}
          onBack={goBack}
          onSuccess={() => {}}
        />
      )

    case 'rejectExplain':
      return (
        <RejectExplainPage
          claimId={(page as { name: string; claimId: string }).claimId}
          onBack={goBack}
          onSuccess={() => {}}
        />
      )

    default:
      if (user.role === 'assessor') return <AssessorDashboard onNavigate={navigate} />
      return <PatientDashboard onNavigate={navigate} />
  }
}

function buildPage(name: string, params?: Record<string, unknown>): Page | null {
  switch (name) {
    case 'patientDashboard': return { name: 'patientDashboard' }
    case 'assessorDashboard': return { name: 'assessorDashboard' }
    case 'visitDetail': return { name: 'visitDetail', visitId: params?.visitId as string }
    case 'claimDetail': return { name: 'claimDetail', claimId: params?.claimId as string }
    case 'rejectExplain': return { name: 'rejectExplain', claimId: params?.claimId as string }
    default: return null
  }
}
