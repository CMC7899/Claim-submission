import { Hono } from 'hono'
import { cors } from 'hono/cors'

// ── Cloudflare env bindings type ─────────────────────────────
type Bindings = {
  GOOGLE_AI_API_KEY: string
}

const app = new Hono<{ Bindings: Bindings }>()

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

// parseInvoiceText removed — Gemini handles invoice parsing directly

// ======================= HEALTH =======================

app.get('/api/health', (c) => c.json({ status: 'ok', timestamp: new Date().toISOString() }))

// ======================= CONFIG (secure key delivery) ===
// Returns the Google AI API key stored in Cloudflare environment secrets.
// The key is NEVER embedded in source code or the client bundle.
app.get('/api/config/api-key', (c) => {
  const key = c.env?.GOOGLE_AI_API_KEY || ''
  return c.json({ apiKey: key })
})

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

// ======================= AI (Gemini 2.5 Flash) =======================

const GEMINI_MODEL = 'gemini-2.5-flash'
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models'

/**
 * Robustly extract the first complete JSON object from a Gemini response.
 * Handles: plain JSON, ```json ... ```, ``` ... ```, leading prose, trailing prose.
 */
function extractJSON(raw: string): Record<string, unknown> | null {
  if (!raw || !raw.trim()) return null

  // 1. Strip ALL markdown code fences (handles ```json, ```, and variants with
  //    whitespace/newlines before/after the fence markers)
  const stripped = raw
    .replace(/`{3,}json\s*/gi, '')   // opening ```json fence (any case, any spacing)
    .replace(/`{3,}\s*/g, '')         // any other ``` fences
    .trim()

  // 2. Try parsing the stripped text directly
  try { return JSON.parse(stripped) } catch { /* fall through */ }

  // 3. Find the outermost JSON object using a bracket-counting walk.
  //    This is far more reliable than a greedy regex on deeply-nested JSON.
  const start = raw.indexOf('{')
  if (start === -1) return null

  let depth = 0
  let inString = false
  let escape = false

  for (let i = start; i < raw.length; i++) {
    const ch = raw[i]

    if (escape) { escape = false; continue }
    if (ch === '\\' && inString) { escape = true; continue }
    if (ch === '"') { inString = !inString; continue }
    if (inString) continue

    if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) {
        // Found the closing brace — try to parse this slice
        try {
          return JSON.parse(raw.slice(start, i + 1))
        } catch {
          // If this slice fails, keep scanning for the next candidate
          depth = 0
          const next = raw.indexOf('{', i + 1)
          if (next === -1) return null
          i = next - 1   // restart loop from next '{'
        }
      }
    }
  }

  return null
}

// ── OCR: send invoice image to Gemini, get structured JSON back ──────────────
app.post('/api/ai/ocr', async (c) => {
  const { imageBase64, apiKey: clientKey } = await c.req.json()
  // Prefer server-side env key; fall back to key sent by client (dev/settings override)
  const apiKey = c.env?.GOOGLE_AI_API_KEY || clientKey || ''
  if (!apiKey) return c.json({ error: 'Google AI API key is required' }, 400)
  if (!imageBase64) return c.json({ error: 'Image data is required' }, 400)

  try {
    // Split data-url if present
    let mimeType = 'image/jpeg'
    let base64Data = imageBase64
    if (imageBase64.startsWith('data:')) {
      const [header, data] = imageBase64.split(',')
      base64Data = data
      const mimeMatch = header.match(/data:([^;]+)/)
      if (mimeMatch) mimeType = mimeMatch[1]
    }

    const prompt = `You are an invoice OCR assistant. Analyze this invoice image and extract all data.
Return ONLY a valid JSON object with this exact schema (no markdown, no code fences, no extra text):
{
  "invoiceNumber": "string or empty string",
  "date": "YYYY-MM-DD or original date string or empty string",
  "clinic": "store/clinic/hospital name or empty string",
  "doctor": "doctor or staff name or empty string",
  "patientName": "customer/patient name or empty string",
  "totalAmount": <number, 0 if not found>,
  "currency": "detected currency code (e.g. USD, VND, EUR) or USD",
  "items": [
    { "description": "item name", "quantity": <number>, "unitPrice": <number>, "amount": <number> }
  ],
  "rawText": "full text extracted from the receipt/invoice"
}
Rules:
- Extract EVERY line item, fee, and charge visible.
- For non-medical receipts (restaurants, retail, etc.) still extract all items.
- Amounts should be plain numbers without currency symbols.
- If a field is not visible, use empty string or 0.`

    const geminiUrl = `${GEMINI_BASE}/${GEMINI_MODEL}:generateContent?key=${apiKey}`
    const response = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: prompt },
            { inline_data: { mime_type: mimeType, data: base64Data } },
          ]
        }],
        generationConfig: {
          temperature: 0.1,
          topP: 0.95,
          maxOutputTokens: 4096,
        },
      }),
    })

    if (!response.ok) {
      const errText = await response.text()
      let errMsg = `Gemini API error: ${response.status}`
      try {
        const errJson = JSON.parse(errText)
        errMsg = errJson?.error?.message || errMsg
      } catch { /* ignore */ }
      return c.json({ error: errMsg, details: errText }, 500)
    }

    const data = await response.json() as {
      candidates?: Array<{ content: { parts: Array<{ text: string }> } }>
      error?: { message: string }
    }

    if (data.error) return c.json({ error: data.error.message }, 500)

    const rawOutput = data.candidates?.[0]?.content?.parts?.[0]?.text || ''

    // Use the robust JSON extractor
    const parsed = extractJSON(rawOutput)
    if (!parsed) {
      return c.json({
        error: 'Failed to parse Gemini response as JSON',
        details: rawOutput.slice(0, 500),   // only send first 500 chars to avoid huge payloads
      }, 500)
    }

    // Normalise items array
    const items = (Array.isArray(parsed.items) ? parsed.items as Array<Record<string, unknown>> : [])
      .map(item => ({
        description: String(item.description ?? item.name ?? '').trim(),
        quantity: Number(item.quantity ?? 1),
        unitPrice: Number(item.unitPrice ?? item.unit_price ?? item.price ?? item.amount ?? 0),
        amount: Number(item.amount ?? item.total ?? item.subtotal ?? 0),
      }))
      .filter(i => i.description.length > 0)

    // Re-derive total if missing or zero
    let totalAmount = Number(parsed.totalAmount ?? parsed.total ?? parsed.grandTotal ?? 0)
    if (!totalAmount && items.length > 0) {
      totalAmount = items.reduce((s, i) => s + i.amount, 0)
    }

    const rawText = String(parsed.rawText || rawOutput)

    const result = {
      invoiceNumber: String(parsed.invoiceNumber ?? ''),
      date: String(parsed.date ?? ''),
      clinic: String(parsed.clinic ?? parsed.store ?? parsed.restaurant ?? ''),
      doctor: String(parsed.doctor ?? parsed.staff ?? ''),
      patientName: String(parsed.patientName ?? parsed.customer ?? ''),
      totalAmount,
      currency: String(parsed.currency ?? 'USD'),
      items,
      rawText,
      rawLines: rawText.split('\n').filter(Boolean),
    }

    return c.json({ success: true, rawText: result.rawText, parsed: result })
  } catch (err) {
    return c.json({ error: 'Failed to call Gemini API', details: String(err) }, 500)
  }
})

// ── Speech-to-Text: send audio to Gemini, get transcript back ───────────────
app.post('/api/ai/speech-to-text', async (c) => {
  const { audioBase64, mimeType, apiKey: clientKey } = await c.req.json()
  // Prefer server-side env key; fall back to key sent by client (dev/settings override)
  const apiKey = c.env?.GOOGLE_AI_API_KEY || clientKey || ''
  if (!apiKey) return c.json({ error: 'Google AI API key is required' }, 400)
  if (!audioBase64) return c.json({ error: 'Audio data is required' }, 400)

  try {
    let base64Data = audioBase64
    let audioMime = mimeType || 'audio/webm'

    if (audioBase64.startsWith('data:')) {
      const [header, data] = audioBase64.split(',')
      base64Data = data
      const mimeMatch = header.match(/data:([^;]+)/)
      if (mimeMatch) audioMime = mimeMatch[1]
    }

    // Gemini supports: audio/wav, audio/mp3, audio/aiff, audio/aac, audio/ogg, audio/flac, audio/webm
    // Normalise mime
    if (audioMime.includes('webm')) audioMime = 'audio/webm'
    else if (audioMime.includes('ogg')) audioMime = 'audio/ogg'
    else if (audioMime.includes('mp4')) audioMime = 'audio/mp4'
    else if (audioMime.includes('mpeg') || audioMime.includes('mp3')) audioMime = 'audio/mp3'
    else if (audioMime.includes('wav')) audioMime = 'audio/wav'
    else audioMime = 'audio/webm'

    const prompt = `Please transcribe this audio recording accurately. 
The speaker is explaining why an insurance claim was rejected and providing their counter-argument.
Return ONLY the transcribed text, with proper punctuation and paragraphs. Do not add any commentary.`

    const geminiUrl = `${GEMINI_BASE}/${GEMINI_MODEL}:generateContent?key=${apiKey}`
    const response = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: prompt },
            { inline_data: { mime_type: audioMime, data: base64Data } },
          ]
        }],
        generationConfig: {
          temperature: 0.0,
          maxOutputTokens: 1024,
        },
      }),
    })

    if (!response.ok) {
      const errText = await response.text()
      let errMsg = `Gemini API error: ${response.status}`
      try {
        const errJson = JSON.parse(errText)
        errMsg = errJson?.error?.message || errMsg
      } catch {}
      return c.json({ error: errMsg, details: errText }, 500)
    }

    const data = await response.json() as {
      candidates?: Array<{ content: { parts: Array<{ text: string }> } }>
      error?: { message: string }
    }

    if (data.error) return c.json({ error: data.error.message }, 500)

    const transcript = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || ''
    return c.json({ success: true, transcript })
  } catch (err) {
    return c.json({ error: 'Failed to call Gemini API', details: String(err) }, 500)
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
