import React, { useState, useEffect } from 'react'
import { api, Claim } from '../utils/api'
import { Button, Card, TopBar, LoadingSpinner, Toast, StatusBadge, formatCurrency, formatDate, formatDateTime, Modal } from '../components/UI'

interface ClaimDetailProps {
  claimId: string
  onBack: () => void
  onSuccess?: () => void
}

export default function ClaimDetailPage({ claimId, onBack, onSuccess }: ClaimDetailProps) {
  const [claim, setClaim] = useState<Claim | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<'approve' | 'reject' | null>(null)
  const [showApproveModal, setShowApproveModal] = useState(false)
  const [showRejectModal, setShowRejectModal] = useState(false)
  const [assessorNotes, setAssessorNotes] = useState('')
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null)

  useEffect(() => {
    api.getAssessorClaim(claimId)
      .then(r => setClaim(r.claim))
      .catch(() => setToast({ message: 'Failed to load claim', type: 'error' }))
      .finally(() => setLoading(false))
  }, [claimId])

  const handleApprove = async () => {
    if (!claim) return
    setActionLoading('approve')
    try {
      const res = await api.approveClaim(claimId, assessorNotes || 'Claim approved after review.')
      setClaim(res.claim)
      setShowApproveModal(false)
      setToast({ message: 'Claim approved successfully', type: 'success' })
      onSuccess?.()
    } catch {
      setToast({ message: 'Failed to approve claim', type: 'error' })
    } finally {
      setActionLoading(null)
    }
  }

  const handleReject = async () => {
    if (!claim) return
    if (!assessorNotes.trim()) { setToast({ message: 'Please provide rejection reason', type: 'error' }); return }
    setActionLoading('reject')
    try {
      const res = await api.rejectClaim(claimId, assessorNotes)
      setClaim(res.claim)
      setShowRejectModal(false)
      setToast({ message: 'Claim rejected. Patient will be notified.', type: 'info' })
      onSuccess?.()
    } catch {
      setToast({ message: 'Failed to reject claim', type: 'error' })
    } finally {
      setActionLoading(null)
    }
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center"><LoadingSpinner size="lg" /></div>
  if (!claim) return <div className="p-6 text-center text-gray-500">Claim not found</div>

  const canAct = claim.status === 'pending' || claim.status === 'resubmitted'
  const invoiceItems = (claim.invoiceData as { items?: { description: string; amount: number }[] })?.items || []

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <TopBar
        title="Claim Details"
        onBack={onBack}
        rightAction={<StatusBadge status={claim.status} size="md" />}
      />

      <div className="px-4 py-5 space-y-4">
        {/* Claim Summary */}
        <Card>
          <div className="flex items-start gap-3 mb-4">
            <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center flex-shrink-0">
              <i className="fas fa-file-medical text-slate-600 text-lg" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-bold text-gray-800 text-lg">{claim.patientName}</h2>
              <p className="text-gray-500 text-sm">Claim #{claim.claimId}</p>
            </div>
          </div>

          <div className="space-y-2">
            <DetailRow label="Clinic" value={claim.clinic} icon="fas fa-hospital" />
            <DetailRow label="Visit Date" value={formatDate(claim.visitDate)} icon="fas fa-calendar" />
            <DetailRow label="Diagnosis" value={claim.diagnosis} icon="fas fa-stethoscope" />
            <DetailRow label="Total Amount" value={formatCurrency(claim.totalAmount)} icon="fas fa-receipt" />
            <DetailRow label="Claimed Amount" value={formatCurrency(claim.claimedAmount)} icon="fas fa-dollar-sign" highlight />
            <DetailRow label="Submitted" value={formatDateTime(claim.submittedAt)} icon="fas fa-clock" />
          </div>
        </Card>

        {/* Invoice Items */}
        {invoiceItems.length > 0 && (
          <Card>
            <h3 className="font-semibold text-gray-800 text-sm mb-3 flex items-center gap-2">
              <i className="fas fa-list text-gray-400" />
              Invoice Breakdown
            </h3>
            <div className="space-y-2">
              {invoiceItems.map((item, i) => (
                <div key={i} className="flex justify-between text-sm py-1 border-b border-gray-50 last:border-0">
                  <span className="text-gray-600">{item.description}</span>
                  <span className="font-medium text-gray-800">{formatCurrency(item.amount)}</span>
                </div>
              ))}
              <div className="flex justify-between text-sm font-bold pt-1">
                <span>Total</span>
                <span className="text-blue-600">{formatCurrency(invoiceItems.reduce((s, i) => s + i.amount, 0))}</span>
              </div>
            </div>
          </Card>
        )}

        {/* Attachments */}
        {claim.attachments.length > 0 && (
          <Card>
            <h3 className="font-semibold text-gray-800 text-sm mb-3 flex items-center gap-2">
              <i className="fas fa-paperclip text-gray-400" />
              Attachments ({claim.attachments.length})
            </h3>
            <div className="space-y-2">
              {claim.attachments.map((att, i) => (
                <div key={i} className="flex items-center gap-3 p-2 bg-gray-50 rounded-xl">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                    <i className={`fas ${att.type.includes('image') ? 'fa-image' : 'fa-file-alt'} text-blue-500 text-xs`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-gray-800 truncate">{att.name}</p>
                    <p className="text-xs text-gray-400">{(att.size / 1024).toFixed(1)} KB</p>
                  </div>
                  <a
                    href={att.url}
                    download={att.name}
                    className="w-8 h-8 bg-white border border-gray-200 rounded-lg flex items-center justify-center hover:bg-gray-50"
                  >
                    <i className="fas fa-download text-gray-500 text-xs" />
                  </a>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Patient Notes */}
        {claim.notes && (
          <Card>
            <h3 className="font-semibold text-gray-800 text-sm mb-2 flex items-center gap-2">
              <i className="fas fa-comment text-gray-400" />
              Patient Notes
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed">{claim.notes}</p>
          </Card>
        )}

        {/* Patient Explanation (for resubmitted claims) */}
        {(claim.status === 'resubmitted' || claim.explanationText) && (
          <Card className="border border-blue-200 bg-blue-50">
            <h3 className="font-semibold text-blue-800 text-sm mb-3 flex items-center gap-2">
              <i className="fas fa-comment-dots text-blue-500" />
              Patient Explanation
            </h3>
            {claim.explanationText && (
              <div className="bg-white rounded-xl p-3 mb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase mb-1.5">
                  <i className="fas fa-file-alt mr-1" /> Transcript
                </p>
                <p className="text-sm text-gray-700 leading-relaxed">{claim.explanationText}</p>
              </div>
            )}
            {claim.explanationAudio && (
              <div className="bg-white rounded-xl p-3">
                <p className="text-xs font-semibold text-gray-500 uppercase mb-2">
                  <i className="fas fa-microphone mr-1" /> Audio Recording
                </p>
                <audio controls src={claim.explanationAudio} className="w-full" />
              </div>
            )}
          </Card>
        )}

        {/* Assessor Notes (if already decided) */}
        {claim.assessorNotes && (
          <Card className={`${claim.status === 'approved' ? 'bg-emerald-50 border-emerald-200' : claim.status === 'rejected' ? 'bg-red-50 border-red-200' : ''} border`}>
            <h3 className={`font-semibold text-sm mb-2 flex items-center gap-2 ${claim.status === 'approved' ? 'text-emerald-800' : 'text-red-800'}`}>
              <i className={`fas ${claim.status === 'approved' ? 'fa-check-circle text-emerald-500' : 'fa-times-circle text-red-500'}`} />
              Assessor Decision
            </h3>
            <p className="text-sm text-gray-700 leading-relaxed">{claim.assessorNotes}</p>
            {claim.approvedAt && <p className="text-xs text-gray-400 mt-1">{formatDateTime(claim.approvedAt)}</p>}
            {claim.rejectedAt && <p className="text-xs text-gray-400 mt-1">{formatDateTime(claim.rejectedAt)}</p>}
          </Card>
        )}
      </div>

      {/* Action Buttons */}
      {canAct && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 flex gap-3 safe-bottom">
          <Button
            variant="danger"
            size="lg"
            className="flex-1"
            icon="fas fa-times"
            onClick={() => { setAssessorNotes(''); setShowRejectModal(true) }}
          >
            Reject
          </Button>
          <Button
            variant="success"
            size="lg"
            className="flex-1"
            icon="fas fa-check"
            onClick={() => { setAssessorNotes(''); setShowApproveModal(true) }}
          >
            Approve
          </Button>
        </div>
      )}

      {/* Approve Modal */}
      <Modal open={showApproveModal} onClose={() => setShowApproveModal(false)} title="Approve Claim">
        <div className="space-y-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-2">
            <i className="fas fa-check-circle text-emerald-500" />
            <p className="text-sm text-emerald-700">You are about to approve this claim of <strong>{formatCurrency(claim.claimedAmount)}</strong>.</p>
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase block mb-1.5">Notes (Optional)</label>
            <textarea
              value={assessorNotes}
              onChange={e => setAssessorNotes(e.target.value)}
              placeholder="Add approval notes..."
              rows={3}
              className="w-full border border-gray-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
            />
          </div>
          <Button variant="success" size="lg" fullWidth icon="fas fa-check" loading={actionLoading === 'approve'} onClick={handleApprove}>
            Confirm Approve
          </Button>
        </div>
      </Modal>

      {/* Reject Modal */}
      <Modal open={showRejectModal} onClose={() => setShowRejectModal(false)} title="Reject Claim">
        <div className="space-y-4">
          <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-2">
            <i className="fas fa-exclamation-circle text-red-500 mt-0.5" />
            <p className="text-sm text-red-700">Please provide a clear reason for rejection. The patient will be notified and can submit an explanation.</p>
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase block mb-1.5">Rejection Reason *</label>
            <textarea
              value={assessorNotes}
              onChange={e => setAssessorNotes(e.target.value)}
              placeholder="e.g. Invoice missing required details, treatment not covered..."
              rows={4}
              className="w-full border border-gray-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-red-400 resize-none"
            />
          </div>
          <Button variant="danger" size="lg" fullWidth icon="fas fa-times" loading={actionLoading === 'reject'} onClick={handleReject}>
            Confirm Reject
          </Button>
        </div>
      </Modal>
    </div>
  )
}

function DetailRow({ label, value, icon, highlight }: { label: string; value: string; icon: string; highlight?: boolean }) {
  return (
    <div className="flex items-start justify-between py-1.5 border-b border-gray-50 last:border-0 gap-3">
      <div className="flex items-center gap-2 text-gray-500 min-w-0">
        <i className={`${icon} w-4 text-center text-xs flex-shrink-0`} />
        <span className="text-sm whitespace-nowrap">{label}</span>
      </div>
      <span className={`text-sm text-right ${highlight ? 'font-bold text-blue-600' : 'font-medium text-gray-800'}`}>{value}</span>
    </div>
  )
}
