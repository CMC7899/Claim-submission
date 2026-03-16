import { Hono } from 'hono'
import { cors } from 'hono/cors'

const app = new Hono()

app.use('*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}))

// ======================= MOCK DATA =======================

const MOCK_USERS = [
  { id: 'p001', email: 'patient@clinic.com', password: 'patient123', name: 'Nguyen Van A', role: 'patient' },
  { id: 'a001', email: 'assessor@clinic.com', password: 'assessor123', name: 'Dr. Sarah Johnson', role: 'assessor' },
  { id: 'p002', email: 'patient2@clinic.com', password: 'patient123', name: 'Tran Thi B', role: 'patient' },
]

const MOCK_VISITS: Record<string, object[]> = {
  p001: [
    { visitId: 'v001', date: '2026-03-10', clinic: 'Clinic ABC', doctor: 'Dr. John Smith', diagnosis: 'Hypertension follow-up', totalAmount: 250.00, status: 'completed', claimStatus: 'pending' },
    { visitId: 'v002', date: '2026-03-15', clinic: 'Clinic XYZ', doctor: 'Dr. Emily Davis', diagnosis: 'Annual health check', totalAmount: 180.50, status: 'completed', claimStatus: null },
    { visitId: 'v003', date: '2026-02-20', clinic: 'City Medical Center', doctor: 'Dr. Michael Lee', diagnosis: 'Acute respiratory infection', totalAmount: 320.75, status: 'completed', claimStatus: 'approved' },
    { visitId: 'v004', date: '2026-01-08', clinic: 'Sunrise Health Clinic', doctor: 'Dr. Anna Nguyen', diagnosis: 'Back pain consultation', totalAmount: 150.00, status: 'completed', claimStatus: 'rejected' },
  ],
  p002: [
    { visitId: 'v005', date: '2026-03-12', clinic: 'Clinic ABC', doctor: 'Dr. John Smith', diagnosis: 'Diabetes management', totalAmount: 310.00, status: 'completed', claimStatus: null },
  ],
}

const MOCK_CLAIMS: Record<string, Record<string, unknown>> = {
  c001: {
    claimId: 'c001', patientId: 'p001', patientName: 'Nguyen Van A', visitId: 'v001',
    visitDate: '2026-03-10', clinic: 'Clinic ABC', diagnosis: 'Hypertension follow-up',
    totalAmount: 250.00, claimedAmount: 200.00, status: 'pending',
    attachments: [{ name: 'invoice_v001.jpg', url: '#mock', type: 'image/jpeg', size: 245678 }],
    invoiceData: { invoiceNumber: 'INV-2026-0310', date: '2026-03-10', items: [{ description: 'Consultation Fee', amount: 100 }, { description: 'Blood Pressure Medication', amount: 80 }, { description: 'Lab Test', amount: 70 }] },
    submittedAt: '2026-03-10T10:00:00Z', notes: '', assessorNotes: '', explanationAudio: null, explanationText: null,
  },
  c003: {
    claimId: 'c003', patientId: 'p001', patientName: 'Nguyen Van A', visitId: 'v003',
    visitDate: '2026-02-20', clinic: 'City Medical Center', diagnosis: 'Acute respiratory infection',
    totalAmount: 320.75, claimedAmount: 320.75, status: 'approved',
    attachments: [], invoiceData: null, submittedAt: '2026-02-22T09:00:00Z',
    approvedAt: '2026-02-25T11:30:00Z', assessorNotes: 'All documents verified. Claim approved.',
    notes: '', explanationAudio: null, explanationText: null,
  },
  c004: {
    claimId: 'c004', patientId: 'p001', patientName: 'Nguyen Van A', visitId: 'v004',
    visitDate: '2026-01-08', clinic: 'Sunrise Health Clinic', diagnosis: 'Back pain consultation',
    totalAmount: 150.00, claimedAmount: 150.00, status: 'rejected',
    attachments: [], invoiceData: null, submittedAt: '2026-01-10T08:00:00Z',
    rejectedAt: '2026-01-15T14:00:00Z', assessorNotes: 'Invoice missing required details. Please resubmit with complete invoice.',
    notes: '', explanationAudio: null, explanationText: null,
  },
  c005: {
    claimId: 'c005', patientId: 'p002', patientName: 'Tran Thi B', visitId: 'v005',
    visitDate: '2026-03-12', clinic: 'Clinic ABC', diagnosis: 'Diabetes management',
    totalAmount: 310.00, claimedAmount: 310.00, status: 'pending',
    attachments: [], invoiceData: null, submittedAt: '2026-03-13T09:15:00Z',
    notes: 'Monthly insulin prescription + lab tests included', assessorNotes: '',
    explanationAudio: null, explanationText: null,
  },
}

// ======================= HELPERS =======================

function createMockJWT(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'mock', typ: 'JWT' }))
  const body = btoa(JSON.stringify({ ...payload, iat: Date.now(), exp: Date.now() + 86400000 }))
  const sig = btoa(`mock-sig-${payload.id}`)
  return `${header}.${body}.${sig}`
}

function parseInvoiceText(text: string) {
  const lines = text.split('\n').map((l: string) => l.trim()).filter(Boolean)
  const result = { invoiceNumber: '', date: '', clinic: '', doctor: '', totalAmount: 0, items: [] as {description: string; amount: number}[], rawLines: lines }
  const invMatch = text.match(/(?:invoice|inv|receipt)[^\d]*[#:]?\s*([A-Z0-9\-\/]+)/i)
  if (invMatch) result.invoiceNumber = invMatch[1]
  const dateMatch = text.match(/(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}|\d{4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2})/i)
  if (dateMatch) result.date = dateMatch[1]
  const clinicMatch = text.match(/(?:clinic|hospital|medical|health|center)[^\n]*/i)
  if (clinicMatch) result.clinic = clinicMatch[0].trim()
  const amountMatches = text.matchAll(/([A-Za-z\s]{3,})\s+[\$]?\s*(\d+(?:[,\.]\d{2})?)/g)
  for (const m of amountMatches) {
    const desc = m[1].trim(); const amount = parseFloat(m[2].replace(',', '.'))
    if (amount > 0 && !desc.toLowerCase().includes('total')) result.items.push({ description: desc, amount })
  }
  const totalMatch = text.match(/total[^\d]*[\$]?\s*(\d+(?:[,\.]\d{2})?)/i)
  if (totalMatch) result.totalAmount = parseFloat(totalMatch[1].replace(',', '.'))
  else if (result.items.length > 0) result.totalAmount = result.items.reduce((s, i) => s + i.amount, 0)
  return result
}

// ======================= HEALTH =======================

app.get('/api/health', (c) => c.json({ status: 'ok', timestamp: new Date().toISOString() }))

// ======================= AUTH =======================

app.post('/api/auth/login', async (c) => {
  const { email, password } = await c.req.json()
  const user = MOCK_USERS.find(u => u.email === email && u.password === password)
  if (!user) return c.json({ error: 'Invalid credentials' }, 401)
  const token = createMockJWT({ id: user.id, email: user.email, name: user.name, role: user.role })
  return c.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role } })
})

app.post('/api/auth/oauth-mock', async (c) => {
  const user = MOCK_USERS[0]
  const token = createMockJWT({ id: user.id, email: user.email, name: user.name, role: user.role })
  return c.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role } })
})

app.post('/api/auth/logout', (c) => c.json({ success: true }))

// ======================= PATIENT =======================

app.get('/api/patient/visits', (c) => {
  const userId = c.req.header('X-User-Id') || 'p001'
  const visits = MOCK_VISITS[userId] || []
  return c.json({ visits })
})

app.get('/api/patient/visits/:visitId', (c) => {
  const userId = c.req.header('X-User-Id') || 'p001'
  const { visitId } = c.req.param()
  const visits = (MOCK_VISITS[userId] || []) as Array<Record<string, unknown>>
  const visit = visits.find((v) => v.visitId === visitId)
  if (!visit) return c.json({ error: 'Visit not found' }, 404)
  return c.json({ visit })
})

app.get('/api/patient/notifications', (c) => {
  return c.json({
    notifications: [
      { id: 'n001', type: 'claim_approved', message: 'Your claim for visit on Feb 20, 2026 has been approved.', claimId: 'c003', read: false, createdAt: '2026-03-16T08:30:00Z' },
      { id: 'n002', type: 'claim_rejected', message: 'Your claim for visit on Jan 08, 2026 has been rejected. Please review and explain.', claimId: 'c004', read: false, createdAt: '2026-03-15T14:20:00Z' },
      { id: 'n003', type: 'claim_submitted', message: 'Your claim for visit on Mar 10, 2026 has been submitted successfully.', claimId: 'c001', read: true, createdAt: '2026-03-10T10:00:00Z' },
    ]
  })
})

// ======================= CLAIMS =======================

app.get('/api/claims/:claimId', (c) => {
  const { claimId } = c.req.param()
  const claim = MOCK_CLAIMS[claimId]
  if (!claim) return c.json({ error: 'Claim not found' }, 404)
  return c.json({ claim })
})

app.post('/api/claims/submit', async (c) => {
  const body = await c.req.json()
  const claimId = `c${Date.now().toString().slice(-6)}`
  const newClaim = {
    claimId, patientId: body.patientId || 'p001', patientName: body.patientName || 'Patient',
    visitId: body.visitId, visitDate: body.visitDate, clinic: body.clinic, diagnosis: body.diagnosis,
    totalAmount: body.totalAmount, claimedAmount: parseFloat(body.claimedAmount) || body.totalAmount,
    status: 'pending', attachments: body.attachments || [], invoiceData: body.invoiceData || null,
    submittedAt: new Date().toISOString(), notes: body.notes || '', assessorNotes: '',
    explanationAudio: null, explanationText: null,
  }
  MOCK_CLAIMS[claimId] = newClaim
  return c.json({ success: true, claim: newClaim }, 201)
})

app.post('/api/claims/:claimId/explain', async (c) => {
  const { claimId } = c.req.param()
  const claim = MOCK_CLAIMS[claimId]
  if (!claim) return c.json({ error: 'Claim not found' }, 404)
  const body = await c.req.json()
  claim.explanationText = body.explanationText || null
  claim.explanationAudio = body.audioBase64 ? `data:${body.audioMimeType || 'audio/webm'};base64,${body.audioBase64}` : null
  claim.status = 'resubmitted'
  return c.json({ success: true, claim })
})

// ======================= ASSESSOR =======================

app.get('/api/assessor/claims', (c) => {
  const statusFilter = c.req.query('status')
  let claimsList = Object.values(MOCK_CLAIMS)
  if (statusFilter && statusFilter !== 'all') {
    claimsList = claimsList.filter((cl) => (cl as Record<string, unknown>).status === statusFilter)
  }
  claimsList.sort((a, b) => new Date(String((b as Record<string, unknown>).submittedAt)).getTime() - new Date(String((a as Record<string, unknown>).submittedAt)).getTime())
  const allClaims = Object.values(MOCK_CLAIMS)
  const stats = {
    total: allClaims.length,
    pending: allClaims.filter(c => (c as Record<string, unknown>).status === 'pending').length,
    approved: allClaims.filter(c => (c as Record<string, unknown>).status === 'approved').length,
    rejected: allClaims.filter(c => (c as Record<string, unknown>).status === 'rejected').length,
    resubmitted: allClaims.filter(c => (c as Record<string, unknown>).status === 'resubmitted').length,
  }
  return c.json({ claims: claimsList, stats })
})

app.get('/api/assessor/claims/:claimId', (c) => {
  const { claimId } = c.req.param()
  const claim = MOCK_CLAIMS[claimId]
  if (!claim) return c.json({ error: 'Claim not found' }, 404)
  return c.json({ claim })
})

app.post('/api/assessor/claims/:claimId/approve', async (c) => {
  const { claimId } = c.req.param()
  const claim = MOCK_CLAIMS[claimId]
  if (!claim) return c.json({ error: 'Claim not found' }, 404)
  const body = await c.req.json().catch(() => ({}))
  claim.status = 'approved'
  claim.approvedAt = new Date().toISOString()
  claim.assessorNotes = (body as Record<string, string>).notes || 'Claim approved after review.'
  return c.json({ success: true, claim })
})

app.post('/api/assessor/claims/:claimId/reject', async (c) => {
  const { claimId } = c.req.param()
  const claim = MOCK_CLAIMS[claimId]
  if (!claim) return c.json({ error: 'Claim not found' }, 404)
  const body = await c.req.json().catch(() => ({}))
  claim.status = 'rejected'
  claim.rejectedAt = new Date().toISOString()
  claim.assessorNotes = (body as Record<string, string>).notes || 'Claim rejected.'
  return c.json({ success: true, claim })
})

// ======================= AI =======================

app.post('/api/ai/ocr', async (c) => {
  const { imageBase64, apiKey } = await c.req.json()
  if (!apiKey) return c.json({ error: 'Google AI API key is required' }, 400)
  if (!imageBase64) return c.json({ error: 'Image data is required' }, 400)

  try {
    const visionUrl = `https://vision.googleapis.com/v1/images:annotate?key=${apiKey}`
    const base64Data = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64
    const response = await fetch(visionUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requests: [{ image: { content: base64Data }, features: [{ type: 'TEXT_DETECTION', maxResults: 1 }, { type: 'DOCUMENT_TEXT_DETECTION', maxResults: 1 }] }]
      }),
    })
    if (!response.ok) {
      const errText = await response.text()
      return c.json({ error: `Vision API error: ${response.status}`, details: errText }, 500)
    }
    const data = await response.json() as { responses: Array<{ fullTextAnnotation?: { text: string }; textAnnotations?: Array<{ description: string }>; error?: { message: string } }> }
    if (data.responses?.[0]?.error) return c.json({ error: data.responses[0].error!.message }, 500)
    const fullText = data.responses?.[0]?.fullTextAnnotation?.text || data.responses?.[0]?.textAnnotations?.[0]?.description || ''
    const parsed = parseInvoiceText(fullText)
    return c.json({ success: true, rawText: fullText, parsed })
  } catch (err) {
    return c.json({ error: 'Failed to call Vision API', details: String(err) }, 500)
  }
})

app.post('/api/ai/speech-to-text', async (c) => {
  const { audioBase64, mimeType, apiKey } = await c.req.json()
  if (!apiKey) return c.json({ error: 'Google AI API key is required' }, 400)
  if (!audioBase64) return c.json({ error: 'Audio data is required' }, 400)

  try {
    const speechUrl = `https://speech.googleapis.com/v1/speech:recognize?key=${apiKey}`
    const base64Data = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64
    let encoding = 'WEBM_OPUS', sampleRate = 48000
    if (mimeType?.includes('ogg')) { encoding = 'OGG_OPUS' }
    else if (mimeType?.includes('mp4') || mimeType?.includes('mp3') || mimeType?.includes('mpeg')) { encoding = 'MP3'; sampleRate = 44100 }
    else if (mimeType?.includes('wav')) { encoding = 'LINEAR16'; sampleRate = 44100 }

    const response = await fetch(speechUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        config: { encoding, sampleRateHertz: sampleRate, languageCode: 'en-US', alternativeLanguageCodes: ['vi-VN'], enableAutomaticPunctuation: true },
        audio: { content: base64Data },
      }),
    })
    if (!response.ok) {
      const errText = await response.text()
      return c.json({ error: `Speech API error: ${response.status}`, details: errText }, 500)
    }
    const data = await response.json() as { results?: Array<{ alternatives: Array<{ transcript: string }> }>; error?: { message: string } }
    if (data.error) return c.json({ error: data.error.message }, 500)
    const transcript = data.results?.map(r => r.alternatives[0]?.transcript).filter(Boolean).join(' ') || ''
    return c.json({ success: true, transcript })
  } catch (err) {
    return c.json({ error: 'Failed to call Speech API', details: String(err) }, 500)
  }
})

// ======================= SPA FALLBACK =======================

app.get('*', async (c) => {
  return c.html(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>ClinicClaim – Insurance Claim Manager</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" />
  <style>
    * { -webkit-tap-highlight-color: transparent; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f9fafb; }
    .safe-bottom { padding-bottom: max(env(safe-area-inset-bottom, 0px), 16px); }
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
    @keyframes ping { 75%, 100% { transform: scale(1.5); opacity: 0; } }
    .animate-fade-in { animation: fadeIn 0.3s ease forwards; }
    .animate-slide-up { animation: slideUp 0.35s cubic-bezier(0.32, 0.72, 0, 1) forwards; }
    .animate-pulse { animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
    .animate-ping { animation: ping 1s cubic-bezier(0, 0, 0.2, 1) infinite; }
    .animate-spin { animation: spin 0.8s linear infinite; }
    ::-webkit-scrollbar { width: 3px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 2px; }
    input, textarea, select { font-size: 16px !important; }
    .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
    .scrollbar-hide::-webkit-scrollbar { display: none; }
    audio { border-radius: 12px; width: 100%; }
  </style>
</head>
<body class="bg-gray-50 min-h-screen overflow-x-hidden">
  <div id="root"></div>
  <script type="module" src="/static/client.js"></script>
</body>
</html>`)
})

export default app
