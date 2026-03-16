import { Hono } from 'hono'

const patient = new Hono()

// Mock data
const MOCK_VISITS: Record<string, Visit[]> = {
  p001: [
    {
      visitId: 'v001',
      date: '2026-03-10',
      clinic: 'Clinic ABC',
      doctor: 'Dr. John Smith',
      diagnosis: 'Hypertension follow-up',
      totalAmount: 250.00,
      status: 'completed',
      claimStatus: 'pending',
    },
    {
      visitId: 'v002',
      date: '2026-03-15',
      clinic: 'Clinic XYZ',
      doctor: 'Dr. Emily Davis',
      diagnosis: 'Annual health check',
      totalAmount: 180.50,
      status: 'completed',
      claimStatus: null,
    },
    {
      visitId: 'v003',
      date: '2026-02-20',
      clinic: 'City Medical Center',
      doctor: 'Dr. Michael Lee',
      diagnosis: 'Acute respiratory infection',
      totalAmount: 320.75,
      status: 'completed',
      claimStatus: 'approved',
    },
    {
      visitId: 'v004',
      date: '2026-01-08',
      clinic: 'Sunrise Health Clinic',
      doctor: 'Dr. Anna Nguyen',
      diagnosis: 'Back pain consultation',
      totalAmount: 150.00,
      status: 'completed',
      claimStatus: 'rejected',
    },
  ],
  p002: [
    {
      visitId: 'v005',
      date: '2026-03-12',
      clinic: 'Clinic ABC',
      doctor: 'Dr. John Smith',
      diagnosis: 'Diabetes management',
      totalAmount: 310.00,
      status: 'completed',
      claimStatus: null,
    },
  ],
}

type Visit = {
  visitId: string
  date: string
  clinic: string
  doctor: string
  diagnosis: string
  totalAmount: number
  status: string
  claimStatus: string | null
}

patient.get('/visits', (c) => {
  const userId = c.req.header('X-User-Id') || 'p001'
  const visits = MOCK_VISITS[userId] || []
  return c.json({ visits })
})

patient.get('/visits/:visitId', (c) => {
  const userId = c.req.header('X-User-Id') || 'p001'
  const { visitId } = c.req.param()
  const visits = MOCK_VISITS[userId] || []
  const visit = visits.find(v => v.visitId === visitId)

  if (!visit) return c.json({ error: 'Visit not found' }, 404)
  return c.json({ visit })
})

patient.get('/notifications', (c) => {
  const userId = c.req.header('X-User-Id') || 'p001'
  const notifications = [
    {
      id: 'n001',
      type: 'claim_approved',
      message: 'Your claim for visit on Feb 20, 2026 has been approved.',
      claimId: 'c003',
      read: false,
      createdAt: '2026-03-16T08:30:00Z',
    },
    {
      id: 'n002',
      type: 'claim_rejected',
      message: 'Your claim for visit on Jan 08, 2026 has been rejected. Please review and explain.',
      claimId: 'c004',
      read: false,
      createdAt: '2026-03-15T14:20:00Z',
    },
    {
      id: 'n003',
      type: 'claim_submitted',
      message: 'Your claim for visit on Mar 10, 2026 has been submitted successfully.',
      claimId: 'c001',
      read: true,
      createdAt: '2026-03-10T10:00:00Z',
    },
  ]
  return c.json({ notifications })
})

export default patient
