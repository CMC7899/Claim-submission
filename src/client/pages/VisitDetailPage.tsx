import React, { useState, useRef, useEffect } from 'react'
import { useAuth } from '../store/auth'
import { api, Visit, ParsedInvoice } from '../utils/api'
import { Button, Card, TopBar, LoadingSpinner, Toast, StatusBadge, formatCurrency, formatDate, Modal } from '../components/UI'

interface VisitDetailProps {
  visitId: string
  onBack: () => void
  onNavigate: (page: string, params?: Record<string, unknown>) => void
}

export default function VisitDetailPage({ visitId, onBack, onNavigate }: VisitDetailProps) {
  const { user, apiKey } = useAuth()
  const [visit, setVisit] = useState<Visit | null>(null)
  const [loading, setLoading] = useState(true)
  const [showClaimForm, setShowClaimForm] = useState(false)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' | 'warning' } | null>(null)

  useEffect(() => {
    api.getVisit(visitId).then(r => setVisit(r.visit)).finally(() => setLoading(false))
  }, [visitId])

  if (loading) return <div className="min-h-screen flex items-center justify-center"><LoadingSpinner size="lg" /></div>
  if (!visit) return <div className="p-6 text-center text-gray-500">Visit not found</div>

  return (
    <div className="min-h-screen bg-gray-50">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      <TopBar title="Visit Details" onBack={onBack} />

      <div className="px-4 py-5 space-y-4">
        {/* Visit Info Card */}
        <Card className="overflow-hidden">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-4 -mx-4 -mt-4 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center">
                <i className="fas fa-hospital text-white text-xl" />
              </div>
              <div>
                <h2 className="text-white font-bold text-lg">{visit.clinic}</h2>
                <p className="text-blue-200 text-sm">{formatDate(visit.date)}</p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <InfoRow icon="fas fa-stethoscope" label="Diagnosis" value={visit.diagnosis} />
            <InfoRow icon="fas fa-user-md" label="Doctor" value={visit.doctor} />
            <InfoRow icon="fas fa-dollar-sign" label="Total Amount" value={formatCurrency(visit.totalAmount)} highlight />
            <div className="flex items-center justify-between py-2">
              <div className="flex items-center gap-2 text-gray-500">
                <i className="fas fa-file-invoice w-4 text-center text-sm" />
                <span className="text-sm">Claim Status</span>
              </div>
              {visit.claimStatus
                ? <StatusBadge status={visit.claimStatus} size="md" />
                : <span className="text-sm text-gray-400">Not submitted</span>
              }
            </div>
          </div>
        </Card>

        {/* Action Buttons */}
        {!visit.claimStatus && (
          <Button
            variant="primary"
            size="lg"
            fullWidth
            icon="fas fa-upload"
            onClick={() => setShowClaimForm(true)}
          >
            Submit Insurance Claim
          </Button>
        )}

        {visit.claimStatus === 'rejected' && (
          <Button
            variant="danger"
            size="lg"
            fullWidth
            icon="fas fa-microphone"
            onClick={() => {
              // Find claim ID for this visit
              api.getAssessorClaims().then(r => {
                const claim = r.claims.find(c => c.visitId === visitId)
                if (claim) onNavigate('rejectExplain', { claimId: claim.claimId })
              })
            }}
          >
            Explain Rejection
          </Button>
        )}

        {visit.claimStatus === 'pending' && (
          <Card className="bg-amber-50 border border-amber-200">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-amber-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <i className="fas fa-clock text-amber-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-amber-800">Claim Under Review</p>
                <p className="text-xs text-amber-600">Our assessor is reviewing your claim. You'll be notified once it's processed.</p>
              </div>
            </div>
          </Card>
        )}

        {visit.claimStatus === 'approved' && (
          <Card className="bg-emerald-50 border border-emerald-200">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-emerald-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <i className="fas fa-check-circle text-emerald-600 text-lg" />
              </div>
              <div>
                <p className="text-sm font-semibold text-emerald-800">Claim Approved!</p>
                <p className="text-xs text-emerald-600">Your insurance claim has been approved. Reimbursement will be processed shortly.</p>
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* Claim Form Modal */}
      {showClaimForm && (
        <ClaimFormModal
          visit={visit}
          apiKey={apiKey}
          user={user}
          onClose={() => setShowClaimForm(false)}
          onSuccess={() => {
            setShowClaimForm(false)
            setToast({ message: 'Claim submitted successfully!', type: 'success' })
            setVisit(v => v ? { ...v, claimStatus: 'pending' } : v)
          }}
          onError={(msg) => setToast({ message: msg, type: 'error' })}
        />
      )}
    </div>
  )
}

function InfoRow({ icon, label, value, highlight }: { icon: string; label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
      <div className="flex items-center gap-2 text-gray-500">
        <i className={`${icon} w-4 text-center text-sm`} />
        <span className="text-sm">{label}</span>
      </div>
      <span className={`text-sm font-medium ${highlight ? 'text-blue-600 font-bold' : 'text-gray-800'}`}>{value}</span>
    </div>
  )
}

// ---- Claim Form Modal ----
function ClaimFormModal({
  visit, apiKey, user, onClose, onSuccess, onError
}: {
  visit: Visit
  apiKey: string
  user: { id: string; name: string } | null
  onClose: () => void
  onSuccess: () => void
  onError: (msg: string) => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)

  const [step, setStep] = useState<'upload' | 'review'>('upload')
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [imageBase64, setImageBase64] = useState<string>('')
  const [ocrLoading, setOcrLoading] = useState(false)
  const [submitLoading, setSubmitLoading] = useState(false)
  const [ocrResult, setOcrResult] = useState<ParsedInvoice | null>(null)

  // Form fields
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [invoiceDate, setInvoiceDate] = useState(visit.date)
  const [claimedAmount, setClaimedAmount] = useState(visit.totalAmount.toString())
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState<{ description: string; amount: number }[]>([])

  const handleFileSelect = (file: File) => {
    if (!file.type.startsWith('image/')) { onError('Please select an image file'); return }
    if (file.size > 10 * 1024 * 1024) { onError('Image too large (max 10MB)'); return }

    const reader = new FileReader()
    reader.onload = (e) => {
      const base64 = e.target?.result as string
      setImagePreview(base64)
      setImageBase64(base64)
    }
    reader.readAsDataURL(file)
  }

  const runOCR = async () => {
    if (!imageBase64) { onError('Please upload an invoice image first'); return }
    if (!apiKey) { onError('Please set your Google AI API key in Settings'); return }

    setOcrLoading(true)
    try {
      const result = await api.runOCR(imageBase64, apiKey)
      if (result.parsed) {
        setOcrResult(result.parsed)
        if (result.parsed.invoiceNumber) setInvoiceNumber(result.parsed.invoiceNumber)
        if (result.parsed.date) setInvoiceDate(result.parsed.date)
        if (result.parsed.totalAmount > 0) setClaimedAmount(result.parsed.totalAmount.toString())
        if (result.parsed.items?.length > 0) setItems(result.parsed.items)
        setStep('review')
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'OCR failed')
    } finally {
      setOcrLoading(false)
    }
  }

  const handleSubmit = async () => {
    setSubmitLoading(true)
    try {
      const attachments = imageBase64 ? [{
        name: `invoice_${visit.visitId}.jpg`,
        url: imageBase64,
        type: 'image/jpeg',
        size: Math.round(imageBase64.length * 0.75),
      }] : []

      await api.submitClaim({
        visitId: visit.visitId,
        visitDate: visit.date,
        clinic: visit.clinic,
        diagnosis: visit.diagnosis,
        totalAmount: visit.totalAmount,
        claimedAmount: parseFloat(claimedAmount) || visit.totalAmount,
        notes,
        invoiceData: { invoiceNumber, date: invoiceDate, items },
        attachments,
        patientId: user?.id || 'p001',
        patientName: user?.name || 'Patient',
      })
      onSuccess()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Submission failed')
    } finally {
      setSubmitLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full bg-white rounded-t-3xl max-h-[95vh] overflow-y-auto animate-slide-up" onClick={e => e.stopPropagation()}>
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 bg-gray-200 rounded-full" />
        </div>

        <div className="px-5 pt-2 pb-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold text-gray-800">
              {step === 'upload' ? 'Upload Invoice' : 'Review & Submit'}
            </h2>
            <button onClick={onClose} className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
              <i className="fas fa-times text-gray-500" />
            </button>
          </div>

          {step === 'upload' ? (
            <UploadStep
              imagePreview={imagePreview}
              ocrLoading={ocrLoading}
              apiKey={apiKey}
              fileInputRef={fileInputRef}
              cameraInputRef={cameraInputRef}
              onFileSelect={handleFileSelect}
              onRunOCR={runOCR}
              onSkip={() => setStep('review')}
            />
          ) : (
            <ReviewStep
              visit={visit}
              invoiceNumber={invoiceNumber}
              setInvoiceNumber={setInvoiceNumber}
              invoiceDate={invoiceDate}
              setInvoiceDate={setInvoiceDate}
              claimedAmount={claimedAmount}
              setClaimedAmount={setClaimedAmount}
              notes={notes}
              setNotes={setNotes}
              items={items}
              imagePreview={imagePreview}
              ocrResult={ocrResult}
              submitLoading={submitLoading}
              onBack={() => setStep('upload')}
              onSubmit={handleSubmit}
            />
          )}
        </div>
      </div>
    </div>
  )
}

function UploadStep({ imagePreview, ocrLoading, apiKey, fileInputRef, cameraInputRef, onFileSelect, onRunOCR, onSkip }: {
  imagePreview: string | null
  ocrLoading: boolean
  apiKey: string
  fileInputRef: React.RefObject<HTMLInputElement>
  cameraInputRef: React.RefObject<HTMLInputElement>
  onFileSelect: (f: File) => void
  onRunOCR: () => void
  onSkip: () => void
}) {
  return (
    <div className="space-y-4">
      {!apiKey && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2">
          <i className="fas fa-exclamation-triangle text-amber-500 text-sm mt-0.5" />
          <p className="text-xs text-amber-700">Set your Google AI API key in Settings for OCR to work.</p>
        </div>
      )}

      {/* Upload Area */}
      {!imagePreview ? (
        <div
          className="border-2 border-dashed border-gray-300 rounded-2xl p-8 flex flex-col items-center gap-3 cursor-pointer hover:border-blue-400 hover:bg-blue-50/50 transition-all"
          onClick={() => fileInputRef.current?.click()}
        >
          <div className="w-14 h-14 bg-gray-100 rounded-2xl flex items-center justify-center">
            <i className="fas fa-cloud-upload-alt text-3xl text-gray-400" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-gray-700">Upload Invoice Image</p>
            <p className="text-xs text-gray-400 mt-1">PNG, JPG up to 10MB</p>
          </div>
        </div>
      ) : (
        <div className="relative">
          <img src={imagePreview} alt="Invoice" className="w-full rounded-2xl object-cover max-h-64" />
          <button
            className="absolute top-2 right-2 w-8 h-8 bg-black/50 rounded-full flex items-center justify-center"
            onClick={() => fileInputRef.current?.click()}
          >
            <i className="fas fa-redo text-white text-xs" />
          </button>
        </div>
      )}

      {/* Action buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center justify-center gap-2 py-3 border-2 border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 active:scale-95 transition-all"
        >
          <i className="fas fa-image text-blue-500" />
          Gallery
        </button>
        <button
          onClick={() => cameraInputRef.current?.click()}
          className="flex items-center justify-center gap-2 py-3 border-2 border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 active:scale-95 transition-all"
        >
          <i className="fas fa-camera text-blue-500" />
          Camera
        </button>
      </div>

      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && onFileSelect(e.target.files[0])} />
      <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e => e.target.files?.[0] && onFileSelect(e.target.files[0])} />

      {imagePreview && (
        <Button
          variant="primary"
          size="lg"
          fullWidth
          icon="fas fa-magic"
          loading={ocrLoading}
          onClick={onRunOCR}
        >
          {ocrLoading ? 'Extracting Data...' : 'Extract with AI (OCR)'}
        </Button>
      )}

      <button
        onClick={onSkip}
        className="w-full text-center text-sm text-blue-600 font-medium py-2"
      >
        Skip OCR – fill form manually →
      </button>
    </div>
  )
}

function ReviewStep({ visit, invoiceNumber, setInvoiceNumber, invoiceDate, setInvoiceDate, claimedAmount, setClaimedAmount, notes, setNotes, items, imagePreview, ocrResult, submitLoading, onBack, onSubmit }: {
  visit: Visit
  invoiceNumber: string
  setInvoiceNumber: (v: string) => void
  invoiceDate: string
  setInvoiceDate: (v: string) => void
  claimedAmount: string
  setClaimedAmount: (v: string) => void
  notes: string
  setNotes: (v: string) => void
  items: { description: string; amount: number }[]
  imagePreview: string | null
  ocrResult: ParsedInvoice | null
  submitLoading: boolean
  onBack: () => void
  onSubmit: () => void
}) {
  return (
    <div className="space-y-4">
      {ocrResult && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-start gap-2">
          <i className="fas fa-check-circle text-emerald-500 text-sm mt-0.5" />
          <p className="text-xs text-emerald-700 font-medium">OCR extraction successful! Form auto-filled. Please review.</p>
        </div>
      )}

      {/* Visit summary */}
      <div className="bg-gray-50 rounded-xl p-3 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-gray-500">Visit</span>
          <span className="font-medium text-gray-800">{visit.clinic} • {formatDate(visit.date)}</span>
        </div>
        <div className="flex items-center justify-between mt-1">
          <span className="text-gray-500">Diagnosis</span>
          <span className="font-medium text-gray-800 text-right max-w-[60%]">{visit.diagnosis}</span>
        </div>
      </div>

      {/* Form Fields */}
      <FormField label="Invoice Number" icon="fas fa-hashtag">
        <input
          type="text"
          value={invoiceNumber}
          onChange={e => setInvoiceNumber(e.target.value)}
          placeholder="e.g. INV-2026-001"
          className="w-full bg-transparent text-sm text-gray-800 focus:outline-none placeholder-gray-300"
        />
      </FormField>

      <FormField label="Invoice Date" icon="fas fa-calendar">
        <input
          type="date"
          value={invoiceDate}
          onChange={e => setInvoiceDate(e.target.value)}
          className="w-full bg-transparent text-sm text-gray-800 focus:outline-none"
        />
      </FormField>

      <FormField label="Claimed Amount (USD)" icon="fas fa-dollar-sign">
        <input
          type="number"
          value={claimedAmount}
          onChange={e => setClaimedAmount(e.target.value)}
          step="0.01"
          className="w-full bg-transparent text-sm text-gray-800 focus:outline-none"
        />
      </FormField>

      {/* Invoice Items */}
      {items.length > 0 && (
        <div className="bg-gray-50 rounded-xl p-3">
          <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Invoice Items</p>
          {items.map((item, i) => (
            <div key={i} className="flex justify-between text-sm py-1">
              <span className="text-gray-600">{item.description}</span>
              <span className="font-medium text-gray-800">{formatCurrency(item.amount)}</span>
            </div>
          ))}
          <div className="border-t border-gray-200 mt-2 pt-2 flex justify-between text-sm font-bold">
            <span>Total</span>
            <span className="text-blue-600">{formatCurrency(items.reduce((s, i) => s + i.amount, 0))}</span>
          </div>
        </div>
      )}

      {/* Attachment preview */}
      {imagePreview && (
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Attachment</p>
          <img src={imagePreview} alt="Invoice" className="w-full rounded-xl object-cover max-h-32" />
        </div>
      )}

      <FormField label="Notes (Optional)" icon="fas fa-comment">
        <textarea
          value={notes}
          onChange={e => setNotes(e.target.value)}
          placeholder="Any additional information..."
          rows={3}
          className="w-full bg-transparent text-sm text-gray-800 focus:outline-none placeholder-gray-300 resize-none"
        />
      </FormField>

      <div className="flex gap-3 pt-2">
        <Button variant="secondary" size="lg" onClick={onBack} className="flex-1">
          Back
        </Button>
        <Button variant="success" size="lg" onClick={onSubmit} loading={submitLoading} icon="fas fa-paper-plane" className="flex-2" style={{ flex: 2 }}>
          Submit Claim
        </Button>
      </div>
    </div>
  )
}

function FormField({ label, icon, children }: { label: string; icon: string; children: React.ReactNode }) {
  return (
    <div className="border border-gray-200 rounded-xl p-3 bg-white">
      <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
        <i className={`${icon} text-gray-400`} />
        {label}
      </label>
      {children}
    </div>
  )
}
