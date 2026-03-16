import { Hono } from 'hono'

const claims = new Hono()

// In-memory mock store for claims (simulates KV/R2)
const MOCK_CLAIMS: Record<string, Claim> = {
  c001: {
    claimId: 'c001',
    patientId: 'p001',
    patientName: 'Nguyen Van A',
    visitId: 'v001',
    visitDate: '2026-03-10',
    clinic: 'Clinic ABC',
    diagnosis: 'Hypertension follow-up',
    totalAmount: 250.00,
    claimedAmount: 200.00,
    status: 'pending',
    attachments: [
      { name: 'invoice_v001.jpg', url: '#mock-attachment', type: 'image/jpeg', size: 245678 }
    ],
    invoiceData: {
      invoiceNumber: 'INV-2026-0310',
      date: '2026-03-10',
      items: [
        { description: 'Consultation Fee', amount: 100.00 },
        { description: 'Blood Pressure Medication', amount: 80.00 },
        { description: 'Lab Test', amount: 70.00 },
      ],
    },
    submittedAt: '2026-03-10T10:00:00Z',
    notes: '',
    explanationAudio: null,
    explanationText: null,
  },
  c003: {
    claimId: 'c003',
    patientId: 'p001',
    patientName: 'Nguyen Van A',
    visitId: 'v003',
    visitDate: '2026-02-20',
    clinic: 'City Medical Center',
    diagnosis: 'Acute respiratory infection',
    totalAmount: 320.75,
    claimedAmount: 320.75,
    status: 'approved',
    attachments: [],
    invoiceData: null,
    submittedAt: '2026-02-22T09:00:00Z',
    approvedAt: '2026-02-25T11:30:00Z',
    assessorNotes: 'All documents verified. Claim approved.',
    notes: '',
    explanationAudio: null,
    explanationText: null,
  },
  c004: {
    claimId: 'c004',
    patientId: 'p001',
    patientName: 'Nguyen Van A',
    visitId: 'v004',
    visitDate: '2026-01-08',
    clinic: 'Sunrise Health Clinic',
    diagnosis: 'Back pain consultation',
    totalAmount: 150.00,
    claimedAmount: 150.00,
    status: 'rejected',
    attachments: [],
    invoiceData: null,
    submittedAt: '2026-01-10T08:00:00Z',
    rejectedAt: '2026-01-15T14:00:00Z',
    assessorNotes: 'Invoice missing required details. Please resubmit with complete invoice.',
    notes: '',
    explanationAudio: null,
    explanationText: null,
  },
}

type Attachment = {
  name: string
  url: string
  type: string
  size: number
}

type Claim = {
  claimId: string
  patientId: string
  patientName: string
  visitId: string
  visitDate: string
  clinic: string
  diagnosis: string
  totalAmount: number
  claimedAmount: number
  status: string
  attachments: Attachment[]
  invoiceData: Record<string, unknown> | null
  submittedAt: string
  approvedAt?: string
  rejectedAt?: string
  assessorNotes?: string
  notes: string
  explanationAudio: string | null
  explanationText: string | null
}

// Get claim by ID
claims.get('/:claimId', (c) => {
  const { claimId } = c.req.param()
  const claim = MOCK_CLAIMS[claimId]
  if (!claim) return c.json({ error: 'Claim not found' }, 404)
  return c.json({ claim })
})

// Submit new claim
claims.post('/submit', async (c) => {
  const body = await c.req.json()
  const { visitId, claimedAmount, notes, invoiceData, attachments, patientId, patientName, visitDate, clinic, diagnosis, totalAmount } = body

  const claimId = `c${Date.now().toString().slice(-6)}`
  const newClaim: Claim = {
    claimId,
    patientId: patientId || 'p001',
    patientName: patientName || 'Nguyen Van A',
    visitId,
    visitDate,
    clinic,
    diagnosis,
    totalAmount,
    claimedAmount: parseFloat(claimedAmount) || totalAmount,
    status: 'pending',
    attachments: attachments || [],
    invoiceData: invoiceData || null,
    submittedAt: new Date().toISOString(),
    notes: notes || '',
    explanationAudio: null,
    explanationText: null,
  }

  MOCK_CLAIMS[claimId] = newClaim
  return c.json({ success: true, claim: newClaim }, 201)
})

// Submit explanation (audio + text) for rejected claim
claims.post('/:claimId/explain', async (c) => {
  const { claimId } = c.req.param()
  const claim = MOCK_CLAIMS[claimId]
  if (!claim) return c.json({ error: 'Claim not found' }, 404)

  const body = await c.req.json()
  const { explanationText, audioBase64, audioMimeType } = body

  claim.explanationText = explanationText || null
  claim.explanationAudio = audioBase64 ? `data:${audioMimeType || 'audio/webm'};base64,${audioBase64}` : null
  claim.status = 'resubmitted'

  return c.json({ success: true, claim })
})

// Get all claims for a patient
claims.get('/patient/:patientId', (c) => {
  const { patientId } = c.req.param()
  const patientClaims = Object.values(MOCK_CLAIMS).filter(c => c.patientId === patientId)
  return c.json({ claims: patientClaims })
})

export default claims
