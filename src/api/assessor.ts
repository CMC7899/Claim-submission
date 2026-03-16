import { Hono } from 'hono'

const assessor = new Hono()

// Import shared claims store reference
const ASSESSOR_CLAIMS: Record<string, AssessorClaim> = {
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
    submittedAt: '2026-03-10T10:00:00Z',
    attachments: [
      { name: 'invoice_v001.jpg', url: '#mock', type: 'image/jpeg', size: 245678 }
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
    notes: '',
    assessorNotes: '',
    explanationAudio: null,
    explanationText: null,
  },
  c005: {
    claimId: 'c005',
    patientId: 'p002',
    patientName: 'Tran Thi B',
    visitId: 'v005',
    visitDate: '2026-03-12',
    clinic: 'Clinic ABC',
    diagnosis: 'Diabetes management',
    totalAmount: 310.00,
    claimedAmount: 310.00,
    status: 'pending',
    submittedAt: '2026-03-13T09:15:00Z',
    attachments: [],
    invoiceData: null,
    notes: 'Monthly insulin prescription + lab tests included',
    assessorNotes: '',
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
    status: 'resubmitted',
    submittedAt: '2026-01-10T08:00:00Z',
    attachments: [],
    invoiceData: null,
    notes: '',
    assessorNotes: 'Invoice missing required details. Please resubmit with complete invoice.',
    explanationAudio: null,
    explanationText: 'The invoice was issued by a certified clinic. The treatment was necessary for my work injury. The doctor advised immediate consultation. I have additional documents that can verify the claim if needed.',
  },
}

type AssessorClaim = {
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
  submittedAt: string
  attachments: { name: string; url: string; type: string; size: number }[]
  invoiceData: Record<string, unknown> | null
  notes: string
  assessorNotes: string
  explanationAudio: string | null
  explanationText: string | null
  approvedAt?: string
  rejectedAt?: string
}

// Get all claim requests
assessor.get('/claims', (c) => {
  const statusFilter = c.req.query('status')
  let claimsList = Object.values(ASSESSOR_CLAIMS)

  if (statusFilter && statusFilter !== 'all') {
    claimsList = claimsList.filter(cl => cl.status === statusFilter)
  }

  // Sort by submitted date desc
  claimsList.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())

  const stats = {
    total: Object.values(ASSESSOR_CLAIMS).length,
    pending: Object.values(ASSESSOR_CLAIMS).filter(c => c.status === 'pending').length,
    approved: Object.values(ASSESSOR_CLAIMS).filter(c => c.status === 'approved').length,
    rejected: Object.values(ASSESSOR_CLAIMS).filter(c => c.status === 'rejected').length,
    resubmitted: Object.values(ASSESSOR_CLAIMS).filter(c => c.status === 'resubmitted').length,
  }

  return c.json({ claims: claimsList, stats })
})

// Get single claim
assessor.get('/claims/:claimId', (c) => {
  const { claimId } = c.req.param()
  const claim = ASSESSOR_CLAIMS[claimId]
  if (!claim) return c.json({ error: 'Claim not found' }, 404)
  return c.json({ claim })
})

// Approve claim
assessor.post('/claims/:claimId/approve', async (c) => {
  const { claimId } = c.req.param()
  const claim = ASSESSOR_CLAIMS[claimId]
  if (!claim) return c.json({ error: 'Claim not found' }, 404)

  const body = await c.req.json().catch(() => ({}))
  claim.status = 'approved'
  claim.approvedAt = new Date().toISOString()
  claim.assessorNotes = (body as Record<string, string>).notes || 'Claim approved after review.'

  return c.json({ success: true, claim })
})

// Reject claim
assessor.post('/claims/:claimId/reject', async (c) => {
  const { claimId } = c.req.param()
  const claim = ASSESSOR_CLAIMS[claimId]
  if (!claim) return c.json({ error: 'Claim not found' }, 404)

  const body = await c.req.json().catch(() => ({}))
  claim.status = 'rejected'
  claim.rejectedAt = new Date().toISOString()
  claim.assessorNotes = (body as Record<string, string>).notes || 'Claim rejected.'

  return c.json({ success: true, claim })
})

export default assessor
