import React, { useState, useRef, useEffect, useCallback } from 'react'
import { useAuth } from '../store/auth'
import { api, Visit, ParsedInvoice } from '../utils/api'
import { visitsDB, claimsDB, persistSubmittedClaim } from '../store/db'
import { Button, Card, TopBar, LoadingSpinner, Toast, StatusBadge, formatCurrency, formatDate } from '../components/UI'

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
    const load = async () => {
      try {
        // 1. Try IndexedDB first (has latest claimStatus from local submissions)
        const local = await visitsDB.get(visitId)
        if (local) {
          setVisit({
            visitId:     local.visitId,
            date:        local.date,
            clinic:      local.clinic,
            doctor:      local.doctor,
            diagnosis:   local.diagnosis,
            totalAmount: local.totalAmount,
            status:      local.status,
            claimStatus: local.claimStatus,
          })
          setLoading(false)
          return
        }
        // 2. Fallback: fetch from server
        const r = await api.getVisit(visitId)
        setVisit(r.visit)
      } catch {
        try {
          const r = await api.getVisit(visitId)
          setVisit(r.visit)
        } catch { /* visit not found */ }
      } finally {
        setLoading(false)
      }
    }
    load()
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
          <Button variant="primary" size="lg" fullWidth icon="fas fa-upload" onClick={() => setShowClaimForm(true)}>
            Submit Insurance Claim
          </Button>
        )}

        {visit.claimStatus === 'rejected' && (
          <Button variant="danger" size="lg" fullWidth icon="fas fa-microphone"
            onClick={async () => {
              // 1. Look up the claim from IndexedDB (covers locally-submitted claims)
              try {
                const localClaim = await claimsDB.getByVisit(visitId)
                if (localClaim) {
                  onNavigate('rejectExplain', { claimId: localClaim.claimId })
                  return
                }
              } catch { /* continue to server fallback */ }
              // 2. Fall back to server
              try {
                const r = await api.getAssessorClaims()
                const claim = r.claims.find(c => c.visitId === visitId)
                if (claim) { onNavigate('rejectExplain', { claimId: claim.claimId }); return }
              } catch { /* ignore */ }
              // 3. Last resort: fallback to a known rejected claim id
              onNavigate('rejectExplain', { claimId: visitId })
            }}>
            Explain Rejection &amp; Appeal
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
                <p className="text-xs text-amber-600">Our assessor is reviewing your claim. You'll be notified once processed.</p>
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

        {visit.claimStatus === 'resubmitted' && (
          <Card className="bg-blue-50 border border-blue-200">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <i className="fas fa-redo text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-blue-800">Explanation Submitted</p>
                <p className="text-xs text-blue-600">Your appeal explanation has been submitted. Awaiting assessor review.</p>
              </div>
            </div>
          </Card>
        )}
      </div>

      {showClaimForm && (
        <ClaimFormModal
          visit={visit}
          apiKey={apiKey}
          user={user}
          onClose={() => setShowClaimForm(false)}
          onSuccess={() => {
            setShowClaimForm(false)
            setToast({ message: '✅ Claim submitted successfully!', type: 'success' })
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

// ─────────────────────────────────────────────
// Camera Viewfinder Modal (getUserMedia)
// ─────────────────────────────────────────────
function CameraModal({ onCapture, onClose }: { onCapture: (dataUrl: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment')
  const [flash, setFlash] = useState(false)
  const [switching, setSwitching] = useState(false)

  const startStream = useCallback(async (facing: 'environment' | 'user') => {
    // Stop existing stream first
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    setReady(false)
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play().then(() => setReady(true)).catch(() => setReady(true))
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes('NotAllowedError') || msg.includes('PermissionDenied') || msg.includes('Permission denied')) {
        setError('Camera permission denied.\n\nPlease allow camera access:\n• iOS Safari: Settings → Safari → Camera\n• Android Chrome: tap the lock icon in the address bar\n• Then refresh and try again.')
      } else if (msg.includes('NotFoundError') || msg.includes('DevicesNotFound') || msg.includes('no such device')) {
        setError('No camera found on this device. Please use the Gallery button to pick an image instead.')
      } else if (msg.includes('NotReadableError') || msg.includes('TrackStartError')) {
        setError('Camera is being used by another app. Please close other apps using the camera and try again.')
      } else if (msg.includes('OverconstrainedError')) {
        // Try without constraints
        try {
          const stream2 = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
          streamRef.current = stream2
          if (videoRef.current) {
            videoRef.current.srcObject = stream2
            videoRef.current.onloadedmetadata = () => {
              videoRef.current?.play().then(() => setReady(true)).catch(() => setReady(true))
            }
          }
        } catch {
          setError(`Camera error: ${msg}`)
        }
      } else {
        setError(`Camera unavailable: ${msg}`)
      }
    }
  }, [])

  useEffect(() => {
    startStream('environment')
    return () => {
      streamRef.current?.getTracks().forEach(t => t.stop())
    }
  }, []) // eslint-disable-line

  const switchCamera = async () => {
    if (switching) return
    setSwitching(true)
    const next = facingMode === 'environment' ? 'user' : 'environment'
    setFacingMode(next)
    await startStream(next)
    setSwitching(false)
  }

  const capturePhoto = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !ready) return

    // Flash effect
    setFlash(true)
    setTimeout(() => setFlash(false), 180)

    canvas.width = video.videoWidth || 1280
    canvas.height = video.videoHeight || 720
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92)

    // Stop camera then return image
    streamRef.current?.getTracks().forEach(t => t.stop())
    onCapture(dataUrl)
  }

  return (
    <div className="fixed inset-0 z-[60] bg-black flex flex-col">
      {/* Flash overlay */}
      {flash && <div className="absolute inset-0 bg-white z-10 pointer-events-none" style={{ opacity: 0.8 }} />}

      {/* Top bar */}
      <div className="flex items-center justify-between px-4 pt-safe pt-10 pb-3 z-20" style={{ paddingTop: 'max(2.5rem, env(safe-area-inset-top, 2.5rem))' }}>
        <button onClick={onClose} className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm active:scale-95">
          <i className="fas fa-times text-white text-lg" />
        </button>
        <p className="text-white font-semibold text-sm">Capture Invoice</p>
        <button
          onClick={switchCamera}
          disabled={switching || !!error}
          className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm active:scale-95 disabled:opacity-40"
        >
          <i className={`fas fa-sync-alt text-white ${switching ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Video / Error */}
      <div className="flex-1 relative flex items-center justify-center overflow-hidden">
        {error ? (
          <div className="px-8 text-center">
            <div className="w-20 h-20 bg-white/10 rounded-full flex items-center justify-center mb-5 mx-auto">
              <i className="fas fa-camera-slash text-white/60 text-4xl" />
            </div>
            <p className="text-white/90 text-sm leading-relaxed whitespace-pre-line">{error}</p>
            <button
              onClick={() => startStream(facingMode)}
              className="mt-5 px-5 py-2.5 bg-white/20 rounded-xl text-white text-sm font-semibold active:scale-95 transition-transform"
            >
              <i className="fas fa-redo mr-2" />Retry
            </button>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            {/* Guide frame overlay */}
            {ready && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="relative" style={{ width: '85%', maxWidth: 360, aspectRatio: '3/4' }}>
                  {/* Corner brackets */}
                  <div className="absolute inset-0 rounded-2xl">
                    <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-white rounded-tl-xl" />
                    <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-white rounded-tr-xl" />
                    <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-white rounded-bl-xl" />
                    <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-white rounded-br-xl" />
                  </div>
                  <p className="absolute -bottom-8 left-0 right-0 text-center text-white/70 text-xs">
                    Align invoice within the frame
                  </p>
                </div>
              </div>
            )}
            {!ready && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                <div className="text-center">
                  <LoadingSpinner size="lg" color="text-white" />
                  <p className="text-white/70 text-sm mt-3">Starting camera...</p>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Hidden canvas for capture */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Bottom controls */}
      <div className="flex items-center justify-between px-8 pb-12 pt-6">
        {/* Thumbnail placeholder */}
        <div className="w-14 h-14 rounded-xl bg-white/10 flex items-center justify-center">
          <i className="fas fa-image text-white/40 text-xl" />
        </div>

        {/* Shutter button */}
        <button
          onClick={capturePhoto}
          disabled={!ready || !!error}
          className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center disabled:opacity-30 active:scale-90 transition-transform"
        >
          <div className="w-14 h-14 bg-white rounded-full" />
        </button>

        {/* Camera info */}
        <div className="w-14 h-14 flex items-center justify-center">
          <p className="text-white/50 text-xs text-center leading-tight">
            {facingMode === 'environment' ? 'Back' : 'Front'}
          </p>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────
// Claim Form Modal
// ─────────────────────────────────────────────
function ClaimFormModal({
  visit, apiKey, user, onClose, onSuccess, onError,
}: {
  visit: Visit
  apiKey: string
  user: { id: string; name: string } | null
  onClose: () => void
  onSuccess: () => void
  onError: (msg: string) => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [showCamera, setShowCamera] = useState(false)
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
  const [items, setItems] = useState<{ description: string; quantity: number; unitPrice: number; amount: number }[]>([])

  const handleImageReady = (base64: string) => {
    setImagePreview(base64)
    setImageBase64(base64)
  }

  const handleFileSelect = (file: File) => {
    if (!file.type.startsWith('image/')) { onError('Please select an image file (PNG, JPG, WEBP)'); return }
    if (file.size > 10 * 1024 * 1024) { onError('Image is too large (max 10MB). Please compress it first.'); return }
    const reader = new FileReader()
    reader.onload = (e) => handleImageReady(e.target?.result as string)
    reader.readAsDataURL(file)
  }

  const handleCameraCapture = (dataUrl: string) => {
    setShowCamera(false)
    handleImageReady(dataUrl)
  }

  const runOCR = async () => {
    if (!imageBase64) { onError('Please upload or capture an invoice image first'); return }
    if (!apiKey) {
      onError('Google AI API key not set. Please go to Settings and add your Gemini API key.')
      return
    }
    setOcrLoading(true)
    try {
      const result = await api.runOCR(imageBase64, apiKey)
      if (result.parsed) {
        setOcrResult(result.parsed)
        if (result.parsed.invoiceNumber) setInvoiceNumber(result.parsed.invoiceNumber)
        if (result.parsed.date) setInvoiceDate(result.parsed.date)
        if (result.parsed.totalAmount > 0) setClaimedAmount(result.parsed.totalAmount.toString())
        if (result.parsed.items?.length > 0) {
          setItems(result.parsed.items.map(i => ({
            description: i.description,
            quantity: i.quantity ?? 1,
            unitPrice: i.unitPrice ?? i.amount,
            amount: i.amount,
          })))
        }
        setStep('review')
      } else {
        // No data extracted but no error — still proceed to review
        onError('AI could not extract data from this image. Please fill the form manually.')
        setStep('review')
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'OCR failed'
      if (msg.includes('API key')) {
        onError('Invalid API key. Please check your Google AI Studio key in Settings.')
      } else if (msg.includes('quota') || msg.includes('QUOTA')) {
        onError('API quota exceeded. Try again later or check your Google AI Studio limits.')
      } else {
        onError(`OCR error: ${msg}`)
      }
    } finally {
      setOcrLoading(false)
    }
  }

  const handleSubmit = async () => {
    setSubmitLoading(true)
    try {
      const attachments = imageBase64 ? [{
        name: `invoice_${visit.visitId}_${Date.now()}.jpg`,
        url: imageBase64,
        type: 'image/jpeg',
        size: Math.round(imageBase64.length * 0.75),
      }] : []

      const submitData = {
        visitId: visit.visitId, visitDate: visit.date, clinic: visit.clinic,
        diagnosis: visit.diagnosis, totalAmount: visit.totalAmount,
        claimedAmount: parseFloat(claimedAmount) || visit.totalAmount,
        notes, invoiceData: {
          invoiceNumber, date: invoiceDate, items,
          ...(ocrResult?.clinic ? { clinic: ocrResult.clinic } : {}),
          ...(ocrResult?.doctor ? { doctor: ocrResult.doctor } : {}),
          ...(ocrResult?.patientName ? { patientName: ocrResult.patientName } : {}),
        },
        attachments, patientId: user?.id || 'p001', patientName: user?.name || 'Patient',
      }

      const response = await api.submitClaim(submitData)
      const returnedClaim = response.claim

      // ── Persist to IndexedDB so data survives navigation/reload ──
      await persistSubmittedClaim({
        claimId:         returnedClaim.claimId,
        visitId:         visit.visitId,
        patientId:       user?.id || 'p001',
        patientName:     user?.name || 'Patient',
        visitDate:       visit.date,
        clinic:          visit.clinic,
        diagnosis:       visit.diagnosis,
        totalAmount:     visit.totalAmount,
        claimedAmount:   parseFloat(claimedAmount) || visit.totalAmount,
        status:          'pending',
        attachments:     attachments,
        invoiceData:     (submitData.invoiceData as Record<string, unknown>) || null,
        notes:           notes,
        assessorNotes:   '',
        explanationText: null,
        explanationAudio: null,
        submittedAt:     returnedClaim.submittedAt || new Date().toISOString(),
      }, visit.visitId)

      onSuccess()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Submission failed. Please try again.')
    } finally {
      setSubmitLoading(false)
    }
  }

  // Camera modal renders full-screen, outside the bottom sheet
  if (showCamera) {
    return <CameraModal onCapture={handleCameraCapture} onClose={() => setShowCamera(false)} />
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div
        className="relative w-full bg-white rounded-t-3xl max-h-[95vh] overflow-y-auto animate-slide-up"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 bg-gray-200 rounded-full" />
        </div>
        <div className="px-5 pt-2 pb-8">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold text-gray-800">
              {step === 'upload' ? '📎 Upload Invoice' : '✅ Review & Submit'}
            </h2>
            <button onClick={onClose} className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center active:scale-95">
              <i className="fas fa-times text-gray-500" />
            </button>
          </div>

          {/* Step indicator */}
          <div className="flex items-center gap-2 mb-5">
            <div className={`flex items-center gap-1.5 text-xs font-medium ${step === 'upload' ? 'text-blue-600' : 'text-emerald-600'}`}>
              <div className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${step === 'upload' ? 'bg-blue-600 text-white' : 'bg-emerald-100 text-emerald-600'}`}>
                {step === 'upload' ? '1' : <i className="fas fa-check text-xs" />}
              </div>
              Upload
            </div>
            <div className="flex-1 h-px bg-gray-200" />
            <div className={`flex items-center gap-1.5 text-xs font-medium ${step === 'review' ? 'text-blue-600' : 'text-gray-400'}`}>
              <div className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${step === 'review' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-400'}`}>
                2
              </div>
              Review
            </div>
          </div>

          {step === 'upload' ? (
            <UploadStep
              imagePreview={imagePreview}
              ocrLoading={ocrLoading}
              apiKey={apiKey}
              fileInputRef={fileInputRef}
              onFileSelect={handleFileSelect}
              onOpenCamera={() => setShowCamera(true)}
              onRunOCR={runOCR}
              onSkip={() => setStep('review')}
              onRetake={() => { setImagePreview(null); setImageBase64('') }}
            />
          ) : (
            <ReviewStep
              visit={visit}
              invoiceNumber={invoiceNumber} setInvoiceNumber={setInvoiceNumber}
              invoiceDate={invoiceDate} setInvoiceDate={setInvoiceDate}
              claimedAmount={claimedAmount} setClaimedAmount={setClaimedAmount}
              notes={notes} setNotes={setNotes}
              items={items} setItems={setItems}
              imagePreview={imagePreview}
              ocrResult={ocrResult} submitLoading={submitLoading}
              onBack={() => setStep('upload')}
              onSubmit={handleSubmit}
            />
          )}
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────
// Upload Step
// ─────────────────────────────────────────────
function UploadStep({ imagePreview, ocrLoading, apiKey, fileInputRef, onFileSelect, onOpenCamera, onRunOCR, onSkip, onRetake }: {
  imagePreview: string | null
  ocrLoading: boolean
  apiKey: string
  fileInputRef: React.RefObject<HTMLInputElement>
  onFileSelect: (f: File) => void
  onOpenCamera: () => void
  onRunOCR: () => void
  onSkip: () => void
  onRetake: () => void
}) {
  return (
    <div className="space-y-4">
      {!apiKey && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2">
          <i className="fas fa-exclamation-triangle text-amber-500 text-sm mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-xs font-semibold text-amber-700">Google AI API key not set</p>
            <p className="text-xs text-amber-600 mt-0.5">Go to <strong>Settings → API Key</strong> to add your Gemini API key for AI-powered OCR.</p>
          </div>
        </div>
      )}

      {/* Image preview or drop zone */}
      {!imagePreview ? (
        <div
          className="border-2 border-dashed border-gray-300 rounded-2xl p-10 flex flex-col items-center gap-3 cursor-pointer hover:border-blue-400 hover:bg-blue-50/50 transition-all active:scale-[0.98]"
          onClick={() => fileInputRef.current?.click()}
        >
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center">
            <i className="fas fa-cloud-upload-alt text-4xl text-gray-400" />
          </div>
          <div className="text-center">
            <p className="text-sm font-semibold text-gray-700">Tap to upload invoice</p>
            <p className="text-xs text-gray-400 mt-1">PNG, JPG, WEBP up to 10MB</p>
          </div>
        </div>
      ) : (
        <div className="relative">
          <img src={imagePreview} alt="Invoice" className="w-full rounded-2xl object-contain max-h-72 bg-gray-100" />
          <button
            onClick={onRetake}
            className="absolute top-2 right-2 flex items-center gap-1.5 px-3 py-1.5 bg-black/60 rounded-full text-white text-xs font-medium backdrop-blur-sm active:scale-95"
          >
            <i className="fas fa-redo text-xs" /> Retake
          </button>
          <div className="absolute bottom-2 left-2 bg-emerald-500/90 rounded-full px-2 py-1 text-white text-xs font-medium backdrop-blur-sm">
            <i className="fas fa-check mr-1" /> Image ready
          </div>
        </div>
      )}

      {/* Gallery / Camera buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center justify-center gap-2 py-3.5 border-2 border-gray-200 rounded-2xl text-sm font-semibold text-gray-700 hover:bg-gray-50 hover:border-blue-300 active:scale-95 transition-all"
        >
          <i className="fas fa-image text-blue-500 text-base" />
          Gallery
        </button>
        <button
          onClick={onOpenCamera}
          className="flex items-center justify-center gap-2 py-3.5 border-2 border-blue-500 bg-blue-50 rounded-2xl text-sm font-semibold text-blue-700 hover:bg-blue-100 active:scale-95 transition-all"
        >
          <i className="fas fa-camera text-blue-600 text-base" />
          Camera
        </button>
      </div>

      {/* Hidden file input for gallery */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={e => e.target.files?.[0] && onFileSelect(e.target.files[0])}
      />

      {/* OCR button */}
      {imagePreview && (
        <Button variant="primary" size="lg" fullWidth loading={ocrLoading} onClick={onRunOCR}>
          {ocrLoading ? (
            <>Gemini AI scanning invoice...</>
          ) : (
            <><i className="fas fa-magic mr-2" />Extract Data with Gemini AI</>
          )}
        </Button>
      )}

      <button
        onClick={onSkip}
        className="w-full text-center text-sm text-gray-400 font-medium py-1 hover:text-blue-600 transition-colors"
      >
        Skip – fill form manually →
      </button>
    </div>
  )
}

// ─────────────────────────────────────────────
// Review Step
// ─────────────────────────────────────────────
function ReviewStep({
  visit, invoiceNumber, setInvoiceNumber, invoiceDate, setInvoiceDate,
  claimedAmount, setClaimedAmount, notes, setNotes, items, setItems,
  imagePreview, ocrResult, submitLoading, onBack, onSubmit,
}: {
  visit: Visit
  invoiceNumber: string; setInvoiceNumber: (v: string) => void
  invoiceDate: string; setInvoiceDate: (v: string) => void
  claimedAmount: string; setClaimedAmount: (v: string) => void
  notes: string; setNotes: (v: string) => void
  items: { description: string; quantity: number; unitPrice: number; amount: number }[]
  setItems: (items: { description: string; quantity: number; unitPrice: number; amount: number }[]) => void
  imagePreview: string | null
  ocrResult: ParsedInvoice | null
  submitLoading: boolean
  onBack: () => void
  onSubmit: () => void
}) {
  return (
    <div className="space-y-4">
      {ocrResult && (ocrResult.invoiceNumber || ocrResult.clinic || ocrResult.items?.length > 0) && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
          <div className="flex items-center gap-2 mb-1.5">
            <i className="fas fa-magic text-emerald-500 text-sm" />
            <p className="text-xs text-emerald-700 font-semibold">✨ Gemini AI extracted invoice data — please review and edit if needed</p>
          </div>
          <div className="flex flex-wrap gap-2 mt-1">
            {ocrResult.clinic && <span className="text-xs bg-white text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">🏥 {ocrResult.clinic}</span>}
            {ocrResult.doctor && <span className="text-xs bg-white text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">👨‍⚕️ {ocrResult.doctor}</span>}
            {ocrResult.patientName && <span className="text-xs bg-white text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">🧑 {ocrResult.patientName}</span>}
            {ocrResult.currency && ocrResult.currency !== 'USD' && <span className="text-xs bg-white text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">💱 {ocrResult.currency}</span>}
          </div>
        </div>
      )}

      {/* Visit summary */}
      <div className="bg-gray-50 rounded-xl p-3 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-gray-500">Visit</span>
          <span className="font-medium text-gray-800">{visit.clinic} · {formatDate(visit.date)}</span>
        </div>
        <div className="flex items-center justify-between mt-1">
          <span className="text-gray-500">Diagnosis</span>
          <span className="font-medium text-gray-800 text-right max-w-[60%]">{visit.diagnosis}</span>
        </div>
      </div>

      <FormField label="Invoice Number" icon="fas fa-hashtag">
        <input type="text" value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)}
          placeholder="e.g. INV-2026-001"
          className="w-full bg-transparent text-sm text-gray-800 focus:outline-none placeholder-gray-300" />
      </FormField>

      <FormField label="Invoice Date" icon="fas fa-calendar">
        <input type="date" value={invoiceDate} onChange={e => setInvoiceDate(e.target.value)}
          className="w-full bg-transparent text-sm text-gray-800 focus:outline-none" />
      </FormField>

      <FormField label="Claimed Amount (USD)" icon="fas fa-dollar-sign">
        <input type="number" value={claimedAmount} onChange={e => setClaimedAmount(e.target.value)}
          step="0.01" min="0"
          className="w-full bg-transparent text-sm text-gray-800 focus:outline-none" />
      </FormField>

      {items.length > 0 && (
        <div className="bg-gray-50 rounded-xl overflow-hidden">
          <div className="px-3 pt-3 pb-1 flex items-center justify-between">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
              <i className="fas fa-list-ul text-purple-400" /> Invoice Line Items
              <span className="bg-purple-100 text-purple-600 px-1.5 py-0.5 rounded-full text-xs font-bold">{items.length}</span>
            </p>
            <button
              onClick={() => setItems([])}
              className="text-xs text-red-400 font-medium"
            >
              <i className="fas fa-trash mr-1" />Clear
            </button>
          </div>
          <div className="divide-y divide-gray-100">
            {items.map((item, i) => (
              <div key={i} className="px-3 py-2">
                <div className="flex justify-between items-start">
                  <span className="text-sm text-gray-800 font-medium flex-1 mr-2">{item.description}</span>
                  <span className="text-sm font-bold text-gray-800 flex-shrink-0">{formatCurrency(item.amount)}</span>
                </div>
                {(item.quantity > 1 || item.unitPrice > 0) && (
                  <p className="text-xs text-gray-400 mt-0.5">
                    {item.quantity > 1 ? `${item.quantity} × ` : ''}{item.unitPrice > 0 ? formatCurrency(item.unitPrice) : ''}
                  </p>
                )}
              </div>
            ))}
          </div>
          <div className="border-t-2 border-gray-200 mx-3 mt-1 py-2 flex justify-between text-sm font-bold">
            <span className="text-gray-700">Total</span>
            <span className="text-blue-600 text-base">{formatCurrency(items.reduce((s, i) => s + i.amount, 0))}</span>
          </div>
        </div>
      )}

      {imagePreview && (
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase mb-2 flex items-center gap-1">
            <i className="fas fa-paperclip text-gray-400" /> Attachment Preview
          </p>
          <img src={imagePreview} alt="Invoice" className="w-full rounded-xl object-contain max-h-40 bg-gray-100 border border-gray-200" />
        </div>
      )}

      <FormField label="Notes (Optional)" icon="fas fa-comment">
        <textarea value={notes} onChange={e => setNotes(e.target.value)}
          placeholder="Any additional information…" rows={3}
          className="w-full bg-transparent text-sm text-gray-800 focus:outline-none placeholder-gray-300 resize-none" />
      </FormField>

      <div className="flex gap-3 pt-2">
        <Button variant="secondary" size="lg" onClick={onBack} className="flex-1">
          <i className="fas fa-arrow-left mr-1" /> Back
        </Button>
        <Button variant="success" size="lg" onClick={onSubmit} loading={submitLoading}
          icon="fas fa-paper-plane" style={{ flex: 2 }}>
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

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}
