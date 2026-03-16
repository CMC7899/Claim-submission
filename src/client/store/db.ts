// IndexedDB store using idb library
import { openDB, IDBPDatabase } from 'idb'

const DB_NAME = 'clinic-claim-db'
const DB_VERSION = 1

export interface StoredClaim {
  claimId: string
  visitId: string
  patientId: string
  status: string
  data: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export interface StoredAudio {
  id: string
  claimId: string
  audioBlob: Blob
  transcript: string
  createdAt: string
}

export interface AppSettings {
  key: string
  value: string | number | boolean
}

let dbInstance: IDBPDatabase | null = null

async function getDB() {
  if (dbInstance) return dbInstance

  dbInstance = await openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // Claims store
      if (!db.objectStoreNames.contains('claims')) {
        const claimsStore = db.createObjectStore('claims', { keyPath: 'claimId' })
        claimsStore.createIndex('visitId', 'visitId', { unique: false })
        claimsStore.createIndex('patientId', 'patientId', { unique: false })
        claimsStore.createIndex('status', 'status', { unique: false })
      }

      // Audio explanations store
      if (!db.objectStoreNames.contains('audioExplanations')) {
        const audioStore = db.createObjectStore('audioExplanations', { keyPath: 'id' })
        audioStore.createIndex('claimId', 'claimId', { unique: false })
      }

      // App settings
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' })
      }

      // Notifications
      if (!db.objectStoreNames.contains('notifications')) {
        const notifStore = db.createObjectStore('notifications', { keyPath: 'id' })
        notifStore.createIndex('read', 'read', { unique: false })
      }
    },
  })

  return dbInstance
}

// Claims operations
export const claimsDB = {
  async save(claim: StoredClaim) {
    const db = await getDB()
    await db.put('claims', { ...claim, updatedAt: new Date().toISOString() })
  },

  async get(claimId: string): Promise<StoredClaim | undefined> {
    const db = await getDB()
    return db.get('claims', claimId)
  },

  async getByPatient(patientId: string): Promise<StoredClaim[]> {
    const db = await getDB()
    return db.getAllFromIndex('claims', 'patientId', patientId)
  },

  async getAll(): Promise<StoredClaim[]> {
    const db = await getDB()
    return db.getAll('claims')
  },

  async delete(claimId: string) {
    const db = await getDB()
    await db.delete('claims', claimId)
  },
}

// Audio explanations operations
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

// Settings operations
export const settingsDB = {
  async set(key: string, value: string | number | boolean) {
    const db = await getDB()
    await db.put('settings', { key, value })
  },

  async get(key: string): Promise<string | number | boolean | undefined> {
    const db = await getDB()
    const result = await db.get('settings', key)
    return result?.value
  },

  async getApiKey(): Promise<string> {
    return (await settingsDB.get('googleApiKey') as string) || ''
  },

  async setApiKey(key: string) {
    await settingsDB.set('googleApiKey', key)
  },
}

// Notifications operations
export const notificationsDB = {
  async save(notification: { id: string; type: string; message: string; claimId?: string; read: boolean; createdAt: string }) {
    const db = await getDB()
    await db.put('notifications', notification)
  },

  async getAll() {
    const db = await getDB()
    return db.getAll('notifications')
  },

  async markRead(id: string) {
    const db = await getDB()
    const notif = await db.get('notifications', id)
    if (notif) {
      await db.put('notifications', { ...notif, read: true })
    }
  },

  async getUnreadCount(): Promise<number> {
    const all = await notificationsDB.getAll()
    return all.filter(n => !n.read).length
  },
}
