import { Hono } from 'hono'

const auth = new Hono()

// Mock users database
const MOCK_USERS = [
  {
    id: 'p001',
    email: 'patient@clinic.com',
    password: 'patient123',
    name: 'Nguyen Van A',
    role: 'patient',
  },
  {
    id: 'a001',
    email: 'assessor@clinic.com',
    password: 'assessor123',
    name: 'Dr. Sarah Johnson',
    role: 'assessor',
  },
  {
    id: 'p002',
    email: 'patient2@clinic.com',
    password: 'patient123',
    name: 'Tran Thi B',
    role: 'patient',
  },
]

// Simple base64 JWT mock
function createMockJWT(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'mock', typ: 'JWT' }))
  const body = btoa(JSON.stringify({ ...payload, iat: Date.now(), exp: Date.now() + 86400000 }))
  const sig = btoa(`mock-sig-${payload.id}`)
  return `${header}.${body}.${sig}`
}

auth.post('/login', async (c) => {
  const { email, password } = await c.req.json()

  const user = MOCK_USERS.find(u => u.email === email && u.password === password)
  if (!user) {
    return c.json({ error: 'Invalid credentials' }, 401)
  }

  const token = createMockJWT({ id: user.id, email: user.email, name: user.name, role: user.role })
  return c.json({
    token,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  })
})

auth.post('/oauth-mock', async (c) => {
  const { provider } = await c.req.json()
  // Mock OAuth - always returns patient user
  const user = MOCK_USERS[0]
  const token = createMockJWT({ id: user.id, email: user.email, name: user.name, role: user.role })
  return c.json({
    token,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    provider,
  })
})

auth.post('/logout', (c) => c.json({ success: true }))

export default auth
