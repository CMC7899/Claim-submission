// API client utilities
const API_BASE = '/api'

function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('auth_token')
  const userId = localStorage.getItem('user_id')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(userId ? { 'X-User-Id': userId } : {}),
  }
}

async function apiCall<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: getAuthHeaders(),
    ...options,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error((err as { error: string }).error || `HTTP ${res.status}`)
  }
  return res.json() as T
}

export const api = {
  // Auth
  async login(email: string, password: string) {
    return apiCall<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
  },

  async oauthMock(provider: string) {
    return apiCall<{ token: string; user: User }>('/auth/oauth-mock', {
      method: 'POST',
      body: JSON.stringify({ provider }),
    })
  },

  // Patient
  async getVisits() {
    return apiCall<{ visits: Visit[] }>('/patient/visits')
  },

  async getVisit(visitId: string) {
    return apiCall<{ visit: Visit }>(`/patient/visits/${visitId}`)
  },

  async getNotifications() {
    return apiCall<{ notifications: Notification[] }>('/patient/notifications')
  },

  // Claims
  async submitClaim(data: Record<string, unknown>) {
    return apiCall<{ success: boolean; claim: Claim }>('/claims/submit', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  async getClaim(claimId: string) {
    return apiCall<{ claim: Claim }>(`/claims/${claimId}`)
  },

  async submitExplanation(claimId: string, data: { explanationText: string; audioBase64?: string; audioMimeType?: string }) {
    return apiCall<{ success: boolean; claim: Claim }>(`/claims/${claimId}/explain`, {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  // Assessor
  async getAssessorClaims(status?: string) {
    const qs = status ? `?status=${status}` : ''
    return apiCall<{ claims: Claim[]; stats: ClaimStats }>(`/assessor/claims${qs}`)
  },

  async getAssessorClaim(claimId: string) {
    return apiCall<{ claim: Claim }>(`/assessor/claims/${claimId}`)
  },

  async approveClaim(claimId: string, notes: string) {
    return apiCall<{ success: boolean; claim: Claim }>(`/assessor/claims/${claimId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    })
  },

  async rejectClaim(claimId: string, notes: string) {
    return apiCall<{ success: boolean; claim: Claim }>(`/assessor/claims/${claimId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    })
  },

  // AI
  async runOCR(imageBase64: string, apiKey: string) {
    return apiCall<{ success: boolean; rawText: string; parsed: ParsedInvoice }>('/ai/ocr', {
      method: 'POST',
      body: JSON.stringify({ imageBase64, apiKey }),
    })
  },

  async speechToText(audioBase64: string, mimeType: string, apiKey: string) {
    return apiCall<{ success: boolean; transcript: string }>('/ai/speech-to-text', {
      method: 'POST',
      body: JSON.stringify({ audioBase64, mimeType, apiKey }),
    })
  },
}

// Types
export interface User {
  id: string
  email: string
  name: string
  role: 'patient' | 'assessor'
}

export interface Visit {
  visitId: string
  date: string
  clinic: string
  doctor: string
  diagnosis: string
  totalAmount: number
  status: string
  claimStatus: string | null
}

export interface Claim {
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

export interface Attachment {
  name: string
  url: string
  type: string
  size: number
}

export interface ClaimStats {
  total: number
  pending: number
  approved: number
  rejected: number
  resubmitted: number
}

export interface ParsedInvoice {
  invoiceNumber: string
  date: string
  clinic: string
  doctor: string
  patientName: string
  totalAmount: number
  currency: string
  items: { description: string; quantity: number; unitPrice: number; amount: number }[]
  rawLines: string[]
  rawText: string
}

export interface Notification {
  id: string
  type: string
  message: string
  claimId?: string
  read: boolean
  createdAt: string
}
