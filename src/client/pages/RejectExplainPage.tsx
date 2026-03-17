import React, { useState, useRef, useEffect } from 'react'
import { useAuth } from '../store/auth'
import { api, Claim } from '../utils/api'
import { audioDB, claimsDB, persistExplanation } from '../store/db'
import { Button, Card, TopBar, LoadingSpinner, Toast, formatCurrency, formatDate } from '../components/UI'

interface RejectExplainProps {
  claimId: string
  onBack: () => void
  onSuccess?: () => void
}

type RecordingState = 'idle' | 'requesting' | 'recording' | 'stopped' | 'processing'

export default function RejectExplainPage({ claimId, onBack, onSuccess }: RejectExplainProps) {
  const { apiKey } = useAuth()
  const [claim, setClaim] = useState<Claim | null>(null)
  const [loading, setLoading] = useState(true)
  const [recordingState, setRecordingState] = useState<RecordingState>('idle')
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [transcript, setTranscript] = useState('')
  const [transcript2, setTranscript2] = useState('') // editable copy
  const [recordingDuration, setRecordingDuration] = useState(0)
  const [submitLoading, setSubmitLoading] = useState(false)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' | 'warning' } | null>(null)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    api.getAssessorClaim(claimId)
      .then(r => setClaim(r.claim))
      .catch(() => {
        // Try claims endpoint
        api.getClaim(claimId).then(r => setClaim(r.claim))
      })
      .finally(() => setLoading(false))

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop())
      if (audioUrl) URL.revokeObjectURL(audioUrl)
    }
  }, [claimId])

  const startRecording = async () => {
    setRecordingState('requesting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      chunksRef.current = []

      // Determine best supported mime type
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
        ? 'audio/ogg;codecs=opus'
        : 'audio/webm'

      const recorder = new MediaRecorder(stream, { mimeType })
      mediaRecorderRef.current = recorder

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType })
        setAudioBlob(blob)
        const url = URL.createObjectURL(blob)
        setAudioUrl(url)
        setRecordingState('stopped')
        stream.getTracks().forEach(t => t.stop())
      }

      recorder.start(100) // collect every 100ms
      setRecordingState('recording')
      setRecordingDuration(0)

      timerRef.current = setInterval(() => {
        setRecordingDuration(d => {
          if (d >= 120) { // max 2 min
            stopRecording()
            return d
          }
          return d + 1
        })
      }, 1000)

    } catch (err) {
      setRecordingState('idle')
      setToast({ message: 'Microphone access denied. Please allow microphone access.', type: 'error' })
    }
  }

  const stopRecording = () => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop()
    }
  }

  const transcribeAudio = async () => {
    if (!audioBlob) return
    if (!apiKey) { setToast({ message: 'Voice-to-text is currently unavailable. You can type your explanation below.', type: 'warning' }); return }

    setRecordingState('processing')
    try {
      const reader = new FileReader()
      reader.onloadend = async () => {
        const base64 = reader.result as string
        try {
          const result = await api.speechToText(base64, audioBlob.type, apiKey)
          setTranscript(result.transcript)
          setTranscript2(result.transcript)
          setToast({ message: 'Recording converted to text successfully!', type: 'success' })
        } catch (err) {
          setToast({ message: err instanceof Error ? err.message : 'Voice-to-text conversion failed', type: 'error' })
        } finally {
          setRecordingState('stopped')
        }
      }
      reader.readAsDataURL(audioBlob)
    } catch {
      setRecordingState('stopped')
    }
  }

  const handleSubmit = async () => {
    if (!audioBlob && !transcript2.trim()) {
      setToast({ message: 'Please record audio or type your explanation', type: 'error' })
      return
    }

    setSubmitLoading(true)
    try {
      let audioBase64: string | undefined
      let audioMimeType: string | undefined

      if (audioBlob) {
        audioMimeType = audioBlob.type
        await new Promise<void>((resolve, reject) => {
          const reader = new FileReader()
          reader.onloadend = () => {
            const base64 = (reader.result as string).split(',')[1]
            audioBase64 = base64
            resolve()
          }
          reader.onerror = reject
          reader.readAsDataURL(audioBlob)
        })

        // Save to IndexedDB
        await audioDB.save({
          id: `audio-${claimId}-${Date.now()}`,
          claimId,
          audioBlob,
          transcript: transcript2,
          createdAt: new Date().toISOString(),
        })
      }

      await api.submitExplanation(claimId, {
        explanationText: transcript2,
        audioBase64,
        audioMimeType,
      })

      // ── Persist explanation to IndexedDB ──────────────────────────
      // Look up the visitId for this claim from IndexedDB
      const storedClaim = await claimsDB.get(claimId)
      const visitIdForClaim = storedClaim?.visitId ?? claim?.visitId ?? ''
      await persistExplanation(
        claimId,
        visitIdForClaim,
        transcript2,
        audioBase64,
      )

      setToast({ message: 'Explanation submitted successfully!', type: 'success' })
      setTimeout(() => { onSuccess?.(); onBack() }, 1500)
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : 'Submission failed', type: 'error' })
    } finally {
      setSubmitLoading(false)
    }
  }

  const resetRecording = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl)
    setAudioBlob(null)
    setAudioUrl(null)
    setTranscript('')
    setTranscript2('')
    setRecordingDuration(0)
    setRecordingState('idle')
  }

  const formatTime = (s: number) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`

  if (loading) return <div className="min-h-screen flex items-center justify-center"><LoadingSpinner size="lg" /></div>

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      <TopBar title="Explain Rejection" onBack={onBack} />

      <div className="px-4 py-5 space-y-4">
        {/* Context */}
        {claim && (
          <Card className="bg-red-50 border border-red-200">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <i className="fas fa-times-circle text-red-500" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-red-800">Claim Rejected</p>
                <p className="text-xs text-red-600 mt-0.5">{claim.clinic} • {formatDate(claim.visitDate)}</p>
                <p className="text-xs text-red-600 mt-0.5">{formatCurrency(claim.claimedAmount)}</p>
                {claim.assessorNotes && (
                  <div className="mt-2 bg-white rounded-lg p-2">
                    <p className="text-xs font-semibold text-gray-500 mb-1">Rejection Reason:</p>
                    <p className="text-xs text-gray-700 leading-relaxed">{claim.assessorNotes}</p>
                  </div>
                )}
              </div>
            </div>
          </Card>
        )}

        {/* Instructions */}
        <Card>
          <h3 className="font-semibold text-gray-800 text-sm mb-2 flex items-center gap-2">
            <i className="fas fa-info-circle text-blue-500" />
            How to Appeal
          </h3>
          <ol className="space-y-1.5">
            {[
              'Record an audio explanation (max 2 minutes)',
              'System will convert your recording to text automatically',
              'Review and edit the text if needed',
              'Submit your appeal — both audio and text will be saved',
            ].map((step, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-gray-600">
                <span className="w-5 h-5 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center font-bold flex-shrink-0 text-xs">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </Card>

        {/* Recording Interface */}
        <Card>
          <h3 className="font-semibold text-gray-800 text-sm mb-4 flex items-center gap-2">
            <i className="fas fa-microphone text-gray-400" />
            Audio Explanation
          </h3>

          {/* Recording Visualization */}
          <div className="flex flex-col items-center py-6">
            {/* Big microphone button */}
            <div className="relative mb-4">
              {recordingState === 'recording' && (
                <>
                  <div className="absolute inset-0 rounded-full bg-red-400 opacity-30 animate-ping scale-150" />
                  <div className="absolute inset-0 rounded-full bg-red-400 opacity-20 animate-ping scale-125" style={{ animationDelay: '0.3s' }} />
                </>
              )}
              <button
                onClick={recordingState === 'recording' ? stopRecording : startRecording}
                disabled={recordingState === 'requesting' || recordingState === 'processing' || recordingState === 'stopped'}
                className={`relative w-20 h-20 rounded-full flex items-center justify-center transition-all active:scale-95 shadow-lg ${
                  recordingState === 'recording'
                    ? 'bg-red-500 hover:bg-red-600'
                    : recordingState === 'stopped'
                    ? 'bg-gray-400 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-700'
                } disabled:opacity-60`}
              >
                <i className={`fas ${recordingState === 'recording' ? 'fa-stop' : 'fa-microphone'} text-white text-3xl`} />
              </button>
            </div>

            {/* Status & Timer */}
            <div className="text-center">
              {recordingState === 'idle' && (
                <p className="text-sm text-gray-500">Tap the microphone to start recording</p>
              )}
              {recordingState === 'requesting' && (
                <p className="text-sm text-amber-600 flex items-center gap-1">
                  <LoadingSpinner size="sm" color="text-amber-600" /> Requesting microphone...
                </p>
              )}
              {recordingState === 'recording' && (
                <div>
                  <div className="flex items-center gap-2 justify-center">
                    <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                    <span className="text-sm font-bold text-red-600">{formatTime(recordingDuration)}</span>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">Recording... tap stop when done (max 2:00)</p>
                </div>
              )}
              {recordingState === 'processing' && (
                <p className="text-sm text-blue-600 flex items-center gap-2">
                  <LoadingSpinner size="sm" /> Converting audio to text...
                </p>
              )}
              {recordingState === 'stopped' && (
                <p className="text-sm text-emerald-600 flex items-center gap-1">
                  <i className="fas fa-check-circle" /> Recording complete ({formatTime(recordingDuration)})
                </p>
              )}
            </div>
          </div>

          {/* Audio Playback */}
          {audioUrl && (
            <div className="mt-2 space-y-3">
              <audio ref={audioRef} src={audioUrl} controls className="w-full" />

              {!transcript && (
                <Button
                  variant="primary"
                  size="md"
                  fullWidth
                  icon="fas fa-language"
                  loading={recordingState === 'processing'}
                  onClick={transcribeAudio}
                  disabled={!apiKey}
                >
                  {apiKey ? 'Convert Recording to Text' : 'Voice-to-Text Unavailable'}
                </Button>
              )}

              <button
                onClick={resetRecording}
                className="w-full text-center text-sm text-red-500 font-medium py-1"
              >
                <i className="fas fa-trash mr-1" /> Discard and re-record
              </button>
            </div>
          )}
        </Card>

        {/* Transcript Editor */}
        <Card>
          <h3 className="font-semibold text-gray-800 text-sm mb-3 flex items-center gap-2">
            <i className="fas fa-file-alt text-gray-400" />
            Written Explanation
            {transcript && <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">Auto-filled from recording</span>}
          </h3>
          <textarea
            value={transcript2}
            onChange={e => setTranscript2(e.target.value)}
            placeholder="Type your explanation here, or record audio above to auto-fill..."
            rows={6}
            className="w-full border border-gray-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none leading-relaxed"
          />
          <p className="text-xs text-gray-400 mt-1.5">{transcript2.length} characters</p>
        </Card>

        {/* Evidence Summary */}
        {(audioBlob || transcript2) && (
          <Card className="bg-blue-50 border border-blue-200">
            <h3 className="font-semibold text-blue-800 text-sm mb-2 flex items-center gap-2">
              <i className="fas fa-shield-alt text-blue-500" />
              Evidence to Submit
            </h3>
            <div className="space-y-1.5">
              {audioBlob && (
                <div className="flex items-center gap-2 text-xs text-blue-700">
                  <i className="fas fa-check-circle text-blue-500" />
                  Audio recording ({formatTime(recordingDuration)})
                </div>
              )}
              {transcript2 && (
                <div className="flex items-center gap-2 text-xs text-blue-700">
                  <i className="fas fa-check-circle text-blue-500" />
                  Written explanation ({transcript2.length} chars)
                </div>
              )}
            </div>
          </Card>
        )}
      </div>

      {/* Submit Button */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 safe-bottom">
        <Button
          variant="primary"
          size="lg"
          fullWidth
          icon="fas fa-paper-plane"
          loading={submitLoading}
          onClick={handleSubmit}
          disabled={!audioBlob && !transcript2.trim()}
        >
          Submit Explanation & Appeal
        </Button>
      </div>
    </div>
  )
}
