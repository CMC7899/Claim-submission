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
  const [expandedImage, setExpandedImage] = useState<string | null>(null)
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
      setToast({ message: '✅ Claim approved successfully', type: 'success' })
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
  const invoiceData = claim.invoiceData as {
    invoiceNumber?: string;
    date?: string;
    items?: { description: string; amount: number; quantity?: number; unitPrice?: number }[]
  } | null
  const invoiceItems = invoiceData?.items || []
  const imageAttachments = claim.attachments.filter(a => a.type.startsWith('image/') || a.url.startsWith('data:image'))
  const otherAttachments = claim.attachments.filter(a => !a.type.startsWith('image/') && !a.url.startsWith('data:image'))

  return (
    <div className="min-h-screen bg-gray-50 pb-28">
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
              {claim.status === 'resubmitted' && (
                <span className="inline-flex items-center gap-1 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium mt-1">
                  <i className="fas fa-redo text-xs" /> Resubmitted — new explanation available
                </span>
              )}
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

        {/* Invoice Data from OCR */}
        {invoiceData && (invoiceData.invoiceNumber || invoiceItems.length > 0) && (
          <Card>
            <h3 className="font-semibold text-gray-800 text-sm mb-3 flex items-center gap-2">
              <i className="fas fa-magic text-purple-400" />
              AI-Extracted Invoice Data
            </h3>
            {invoiceData.invoiceNumber && (
              <div className="flex justify-between text-sm mb-2 pb-2 border-b border-gray-100">
                <span className="text-gray-500 flex items-center gap-1"><i className="fas fa-hashtag text-xs text-gray-400" /> Invoice #</span>
                <span className="font-medium text-gray-800">{invoiceData.invoiceNumber}</span>
              </div>
            )}
            {invoiceData.date && (
              <div className="flex justify-between text-sm mb-3 pb-2 border-b border-gray-100">
                <span className="text-gray-500 flex items-center gap-1"><i className="fas fa-calendar text-xs text-gray-400" /> Invoice Date</span>
                <span className="font-medium text-gray-800">{invoiceData.date}</span>
              </div>
            )}
            {invoiceItems.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase mb-2">Line Items</p>
                <div className="space-y-1.5">
                  {invoiceItems.map((item, i) => (
                    <div key={i} className="flex justify-between text-sm py-1 border-b border-gray-50 last:border-0">
                      <div className="min-w-0 flex-1 mr-2">
                        <span className="text-gray-700 font-medium">{item.description}</span>
                        {item.quantity && item.quantity > 1 && (
                          <span className="text-xs text-gray-400 ml-1">×{item.quantity}</span>
                        )}
                      </div>
                      <span className="font-semibold text-gray-800 flex-shrink-0">{formatCurrency(item.amount)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between text-sm font-bold pt-1 border-t border-gray-200">
                    <span className="text-gray-700">Total</span>
                    <span className="text-blue-600 text-base">{formatCurrency(invoiceItems.reduce((s, i) => s + i.amount, 0))}</span>
                  </div>
                </div>
              </div>
            )}
          </Card>
        )}

        {/* Image Attachments - full preview for assessors */}
        {imageAttachments.length > 0 && (
          <Card>
            <h3 className="font-semibold text-gray-800 text-sm mb-3 flex items-center gap-2">
              <i className="fas fa-image text-blue-400" />
              Invoice Images ({imageAttachments.length})
            </h3>
            <div className="space-y-3">
              {imageAttachments.map((att, i) => (
                <div key={i} className="rounded-xl overflow-hidden border border-gray-200">
                  <button
                    onClick={() => setExpandedImage(att.url)}
                    className="w-full block"
                  >
                    <img
                      src={att.url}
                      alt={att.name}
                      className="w-full max-h-64 object-contain bg-gray-100"
                    />
                  </button>
                  <div className="flex items-center justify-between px-3 py-2 bg-gray-50">
                    <div className="flex items-center gap-2 min-w-0">
                      <i className="fas fa-image text-blue-400 text-xs flex-shrink-0" />
                      <p className="text-xs text-gray-600 font-medium truncate">{att.name}</p>
                      <p className="text-xs text-gray-400 flex-shrink-0">{(att.size / 1024).toFixed(1)} KB</p>
                    </div>
                    <div className="flex gap-1.5 flex-shrink-0">
                      <button
                        onClick={() => setExpandedImage(att.url)}
                        className="w-7 h-7 bg-blue-100 rounded-lg flex items-center justify-center"
                        title="Full screen"
                      >
                        <i className="fas fa-expand text-blue-600 text-xs" />
                      </button>
                      <a
                        href={att.url}
                        download={att.name}
                        className="w-7 h-7 bg-white border border-gray-200 rounded-lg flex items-center justify-center hover:bg-gray-50"
                        title="Download"
                      >
                        <i className="fas fa-download text-gray-500 text-xs" />
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Other file attachments */}
        {otherAttachments.length > 0 && (
          <Card>
            <h3 className="font-semibold text-gray-800 text-sm mb-3 flex items-center gap-2">
              <i className="fas fa-paperclip text-gray-400" />
              Other Attachments ({otherAttachments.length})
            </h3>
            <div className="space-y-2">
              {otherAttachments.map((att, i) => (
                <div key={i} className="flex items-center gap-3 p-2 bg-gray-50 rounded-xl">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                    <i className="fas fa-file-alt text-blue-500 text-xs" />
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
        {(claim.status === 'resubmitted' || claim.explanationText || claim.explanationAudio) && (
          <Card className="border border-blue-200 bg-blue-50">
            <h3 className="font-semibold text-blue-800 text-sm mb-3 flex items-center gap-2">
              <i className="fas fa-comment-dots text-blue-500" />
              Patient Explanation
              {claim.status === 'resubmitted' && (
                <span className="text-xs bg-blue-200 text-blue-800 px-2 py-0.5 rounded-full font-bold">NEW</span>
              )}
            </h3>
            {claim.explanationText && (
              <div className="bg-white rounded-xl p-3 mb-3">
                <p className="text-xs font-semibold text-gray-500 uppercase mb-1.5 flex items-center gap-1">
                  <i className="fas fa-file-alt text-gray-400" /> Written Explanation
                </p>
                <p className="text-sm text-gray-700 leading-relaxed">{claim.explanationText}</p>
              </div>
            )}
            {claim.explanationAudio && (
              <div className="bg-white rounded-xl p-3">
                <p className="text-xs font-semibold text-gray-500 uppercase mb-2 flex items-center gap-1">
                  <i className="fas fa-microphone text-gray-400" /> Audio Recording
                </p>
                <audio controls src={claim.explanationAudio} className="w-full" />
              </div>
            )}
            {!claim.explanationText && !claim.explanationAudio && (
              <p className="text-sm text-blue-600">Patient resubmitted this claim. No explanation provided yet.</p>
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
            {claim.approvedAt && <p className="text-xs text-gray-400 mt-1"><i className="fas fa-clock mr-1" />{formatDateTime(claim.approvedAt)}</p>}
            {(claim as Record<string, unknown>).rejectedAt && <p className="text-xs text-gray-400 mt-1"><i className="fas fa-clock mr-1" />{formatDateTime(String((claim as Record<string, unknown>).rejectedAt))}</p>}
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

      {/* Full-screen image viewer */}
      {expandedImage && (
        <div
          className="fixed inset-0 z-[60] bg-black flex items-center justify-center"
          onClick={() => setExpandedImage(null)}
        >
          <button className="absolute top-4 right-4 w-10 h-10 bg-white/20 rounded-full flex items-center justify-center z-10">
            <i className="fas fa-times text-white text-lg" />
          </button>
          <img
            src={expandedImage}
            alt="Invoice"
            className="max-w-full max-h-full object-contain p-2"
            onClick={e => e.stopPropagation()}
          />
        </div>
      )}

      {/* Approve Modal */}
      <Modal open={showApproveModal} onClose={() => setShowApproveModal(false)} title="Approve Claim">
        <div className="space-y-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-2">
            <i className="fas fa-check-circle text-emerald-500" />
            <p className="text-sm text-emerald-700">Approve claim of <strong>{formatCurrency(claim.claimedAmount)}</strong> for <strong>{claim.patientName}</strong>?</p>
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
            <p className="text-sm text-red-700">The patient will be notified and can submit an audio explanation to appeal.</p>
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase block mb-1.5">Rejection Reason <span className="text-red-500">*</span></label>
            <textarea
              value={assessorNotes}
              onChange={e => setAssessorNotes(e.target.value)}
              placeholder="e.g. Invoice missing required details, treatment not covered by plan..."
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
