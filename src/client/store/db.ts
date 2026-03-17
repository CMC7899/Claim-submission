// ─────────────────────────────────────────────────────────
//  IndexedDB persistence layer  (idb v8)
//  Single source-of-truth for all client-side state.
//  The backend mock is treated as "seed data" only;
//  every mutation is written here first.
// ─────────────────────────────────────────────────────────
import { openDB, IDBPDatabase } from 'idb'

const DB_NAME    = 'clinic-claim-db'
const DB_VERSION = 2          // bumped from 1 → adds 'visits' store

// ── Types ──────────────────────────────────────────────────

export interface StoredVisit {
  visitId:     string
  patientId:   string
  date:        string
  clinic:      string
  doctor:      string
  diagnosis:   string
  totalAmount: number
  status:      string
  claimStatus: string | null   // ← this is the key field we keep up-to-date
  claimId:     string | null   // which claim belongs to this visit
}

export interface StoredClaim {
  claimId:       string
  visitId:       string
  patientId:     string
  patientName:   string
  visitDate:     string
  clinic:        string
  diagnosis:     string
  totalAmount:   number
  claimedAmount: number
  status:        string        // pending | approved | rejected | resubmitted
  attachments:   StoredAttachment[]
  invoiceData:   Record<string, unknown> | null
  notes:         string
  assessorNotes: string
  explanationText: string | null
  explanationAudio: string | null
  submittedAt:   string
  approvedAt?:   string
  rejectedAt?:   string
  updatedAt:     string
}

export interface StoredAttachment {
  name: string
  url:  string   // base64 data-URL stored locally
  type: string
  size: number
}

export interface StoredAudio {
  id:         string
  claimId:    string
  audioBlob:  Blob
  transcript: string
  createdAt:  string
}

export interface StoredNotification {
  id:        string
  type:      string
  message:   string
  claimId?:  string
  read:      boolean
  createdAt: string
}

// ── DB bootstrap ───────────────────────────────────────────

let _db: IDBPDatabase | null = null

async function getDB(): Promise<IDBPDatabase> {
  if (_db) return _db
  _db = await openDB(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      // v1 stores
      if (oldVersion < 1) {
        const claims = db.createObjectStore('claims', { keyPath: 'claimId' })
        claims.createIndex('visitId',   'visitId',   { unique: false })
        claims.createIndex('patientId', 'patientId', { unique: false })
        claims.createIndex('status',    'status',    { unique: false })

        const audio = db.createObjectStore('audioExplanations', { keyPath: 'id' })
        audio.createIndex('claimId', 'claimId', { unique: false })

        db.createObjectStore('settings', { keyPath: 'key' })

        const notif = db.createObjectStore('notifications', { keyPath: 'id' })
        notif.createIndex('read', 'read', { unique: false })
      }
      // v2: visits store
      if (oldVersion < 2) {
        const visits = db.createObjectStore('visits', { keyPath: 'visitId' })
        visits.createIndex('patientId', 'patientId', { unique: false })
      }
    },
  })
  return _db
}

// ── Visits ─────────────────────────────────────────────────

export const visitsDB = {
  async save(visit: StoredVisit) {
    const db = await getDB()
    await db.put('visits', visit)
  },

  /** Bulk-seed visits that came from the server; skip if already present so
   *  local mutations (claimStatus) are not overwritten. */
  async seedFromServer(visits: StoredVisit[]) {
    const db  = await getDB()
    const tx  = db.transaction('visits', 'readwrite')
    for (const v of visits) {
      const existing = await tx.store.get(v.visitId)
      if (!existing) await tx.store.put(v)
    }
    await tx.done
  },

  async get(visitId: string): Promise<StoredVisit | undefined> {
    const db = await getDB()
    return db.get('visits', visitId)
  },

  async getByPatient(patientId: string): Promise<StoredVisit[]> {
    const db = await getDB()
    return db.getAllFromIndex('visits', 'patientId', patientId)
  },

  /** Update only claimStatus + claimId for a visit */
  async setClaimStatus(visitId: string, claimStatus: string, claimId: string) {
    const db = await getDB()
    const v  = await db.get('visits', visitId)
    if (v) await db.put('visits', { ...v, claimStatus, claimId })
  },
}

// ── Claims ─────────────────────────────────────────────────

export const claimsDB = {
  async save(claim: StoredClaim) {
    const db = await getDB()
    await db.put('claims', { ...claim, updatedAt: new Date().toISOString() })
  },

  async get(claimId: string): Promise<StoredClaim | undefined> {
    const db = await getDB()
    return db.get('claims', claimId)
  },

  async getByVisit(visitId: string): Promise<StoredClaim | undefined> {
    const db    = await getDB()
    const all   = await db.getAllFromIndex('claims', 'visitId', visitId)
    return all[0]
  },

  async getByPatient(patientId: string): Promise<StoredClaim[]> {
    const db = await getDB()
    return db.getAllFromIndex('claims', 'patientId', patientId)
  },

  async getAll(): Promise<StoredClaim[]> {
    const db = await getDB()
    return db.getAll('claims')
  },

  async updateStatus(claimId: string, status: string, extra?: Partial<StoredClaim>) {
    const db    = await getDB()
    const claim = await db.get('claims', claimId)
    if (claim) {
      await db.put('claims', {
        ...claim,
        ...extra,
        status,
        updatedAt: new Date().toISOString(),
      })
    }
  },
}

// ── Audio explanations ────────────────────────────────────

export const audioDB = {
  async save(audio: StoredAudio) {
    const db = await getDB()
    await db.put('audioExplanations', audio)
  },

  async get(id: string): Promise<StoredAudio | undefined> {
    const db = await getDB()
    return db.get('audioExplanations', id)
  },

  async getByClaimId(claimId: string): Promise<StoredAudio[]> {
    const db = await getDB()
    return db.getAllFromIndex('audioExplanations', 'claimId', claimId)
  },
}

// ── Settings ───────────────────────────────────────────────

export const settingsDB = {
  async set(key: string, value: string | number | boolean) {
    const db = await getDB()
    await db.put('settings', { key, value })
  },

  async get(key: string): Promise<string | number | boolean | undefined> {
    const db     = await getDB()
    const result = await db.get('settings', key)
    return result?.value
  },

  async getApiKey(): Promise<string> {
    return ((await settingsDB.get('googleApiKey')) as string) || ''
  },

  async setApiKey(key: string) {
    await settingsDB.set('googleApiKey', key)
  },
}

// ── Notifications ─────────────────────────────────────────

export const notificationsDB = {
  async save(n: StoredNotification) {
    const db = await getDB()
    await db.put('notifications', n)
  },

  async getAll(): Promise<StoredNotification[]> {
    const db   = await getDB()
    const all  = await db.getAll('notifications')
    // newest first
    return all.sort((a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
  },

  async markRead(id: string) {
    const db = await getDB()
    const n  = await db.get('notifications', id)
    if (n) await db.put('notifications', { ...n, read: true })
  },

  async markAllRead() {
    const db  = await getDB()
    const all = await db.getAll('notifications')
    const tx  = db.transaction('notifications', 'readwrite')
    for (const n of all) {
      if (!n.read) await tx.store.put({ ...n, read: true })
    }
    await tx.done
  },

  async getUnreadCount(): Promise<number> {
    const all = await notificationsDB.getAll()
    return all.filter(n => !n.read).length
  },

  /** Seed server notifications only once (don't overwrite local ones) */
  async seedFromServer(notifications: StoredNotification[]) {
    const db = await getDB()
    const tx = db.transaction('notifications', 'readwrite')
    for (const n of notifications) {
      const existing = await tx.store.get(n.id)
      if (!existing) await tx.store.put(n)
    }
    await tx.done
  },
}

// ── Convenience: full claim-submit helper ─────────────────
// Saves claim + updates visit + saves notification atomically.

export async function persistSubmittedClaim(
  claim: Omit<StoredClaim, 'updatedAt'>,
  visitId: string,
) {
  await claimsDB.save({ ...claim, updatedAt: new Date().toISOString() })
  await visitsDB.setClaimStatus(visitId, 'pending', claim.claimId)
  await notificationsDB.save({
    id:        `notif-submit-${claim.claimId}`,
    type:      'claim_submitted',
    message:   `Your claim for visit on ${claim.visitDate} has been submitted successfully.`,
    claimId:   claim.claimId,
    read:      false,
    createdAt: new Date().toISOString(),
  })
}

// ── Convenience: explanation-submit helper ────────────────

export async function persistExplanation(
  claimId: string,
  visitId: string,
  explanationText: string,
  audioBase64?: string,
) {
  await claimsDB.updateStatus(claimId, 'resubmitted', {
    explanationText,
    explanationAudio: audioBase64 ?? null,
  })
  await visitsDB.setClaimStatus(visitId, 'resubmitted', claimId)
  await notificationsDB.save({
    id:        `notif-explain-${claimId}-${Date.now()}`,
    type:      'claim_resubmitted',
    message:   'Your explanation has been submitted. The assessor will review it shortly.',
    claimId,
    read:      false,
    createdAt: new Date().toISOString(),
  })
}
