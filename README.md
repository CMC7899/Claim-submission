# ClinicClaim – Insurance Claim Manager

A full-stack mobile-responsive web application for clinic insurance claim management built with **Hono + React + TailwindCSS** on **Cloudflare Pages**.

---

## 🌐 Live URL
**App:** `https://3000-ij7v9zjwbc3yd7b23xx5v-b237eb32.sandbox.novita.ai`

---

## 👥 Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| Patient | `patient@clinic.com` | `patient123` |
| Assessor | `assessor@clinic.com` | `assessor123` |

---

## ✅ Completed Features

### Patient
- Login with email/password or mock OAuth (Google, Apple)
- Dashboard with visit history and claim status summary
- Submit insurance claim from a visit
- Upload invoice image from gallery or camera
- **AI OCR** (Google Vision API) to auto-extract invoice data
- Review & edit auto-filled claim form before submitting
- Receive notifications for approved/rejected claims
- **Explain rejected claim**: record audio, AI speech-to-text transcription, save evidence

### Assessor
- Login with assessor credentials
- Dashboard with all claims filtered by status (Pending / Resubmitted / Approved / Rejected)
- Claim stats overview (total, pending, approved, rejected)
- View full claim details with invoice breakdown
- Download attachments
- View patient explanation (audio player + transcript)
- **Approve** or **Reject** a claim with notes

### AI Features
- **OCR**: Google Vision API – extracts text from invoice images, parses invoice number, date, line items, total
- **Speech-to-Text**: Google Speech API – transcribes recorded audio to text for rejection explanations

---

## 📱 Screens

| Screen | Route |
|--------|-------|
| Login | `/` (unauthenticated) |
| Patient Dashboard | `/` (after patient login) |
| Visit Detail + Claim Form | Click a visit |
| Assessor Dashboard | `/` (after assessor login) |
| Claim Detail | Click a claim |
| Reject Explain | From notification or visit detail |
| Settings | Bottom nav → Settings |

---

## 🔌 API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/login` | Login with email/password |
| POST | `/api/auth/oauth-mock` | Mock OAuth login |
| GET | `/api/patient/visits` | Get patient's visit list |
| GET | `/api/patient/visits/:id` | Get single visit |
| GET | `/api/patient/notifications` | Get notifications |
| POST | `/api/claims/submit` | Submit new claim |
| GET | `/api/claims/:id` | Get claim by ID |
| POST | `/api/claims/:id/explain` | Submit rejection explanation |
| GET | `/api/assessor/claims` | List all claims (with filter) |
| GET | `/api/assessor/claims/:id` | Get claim detail |
| POST | `/api/assessor/claims/:id/approve` | Approve claim |
| POST | `/api/assessor/claims/:id/reject` | Reject claim |
| POST | `/api/ai/ocr` | Run OCR on invoice image |
| POST | `/api/ai/speech-to-text` | Transcribe audio |
| GET | `/api/health` | Health check |

---

## 🔑 AI Setup (Google API Key)

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Enable **Cloud Vision API** and **Cloud Speech-to-Text API**
3. Create an API key under **Credentials**
4. In the app: go to **Settings** → paste your API key → Save

The key is stored locally in **IndexedDB** (never sent to any server except Google).

---

## 🗄️ Data Architecture

- **Storage**: Browser IndexedDB (`idb` library) for claims, audio recordings, settings
- **Mock Backend**: In-memory data in Hono Worker (simulates Cloudflare KV/D1/R2)
- **Auth**: Mock JWT tokens (base64 encoded payloads)

### Mock Data
- **Patients**: `p001` (Nguyen Van A), `p002` (Tran Thi B)
- **Visits**: 4 visits for p001 (various claim statuses), 1 for p002
- **Claims**: 4 pre-seeded claims (`c001` pending, `c003` approved, `c004` rejected, `c005` pending)

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | Hono v4 |
| Frontend | React 18 + TailwindCSS CDN |
| Icons | FontAwesome 6 |
| Build | Vite 6 |
| Runtime | Cloudflare Pages / Workers |
| Storage | Browser IndexedDB (idb) |
| AI/OCR | Google Vision API |
| AI/STT | Google Speech-to-Text API |
| Dev Server | Wrangler Pages Dev + PM2 |

---

## 🚀 Development

```bash
# Install dependencies
npm install --legacy-peer-deps

# Build (client + server)
npm run build

# Start dev server with PM2
pm2 start ecosystem.config.cjs

# Or directly
npx wrangler pages dev dist --ip 0.0.0.0 --port 3000
```

## 📦 Deploy to Cloudflare Pages

```bash
npm run build
npx wrangler pages deploy dist --project-name clinic-claim
```

---

## ⚠️ Not Yet Implemented

- Real persistent storage (Cloudflare D1 / KV / R2)
- Real JWT verification middleware
- Push notifications (real)
- Multi-patient assessor view with search/sort
- Claim history pagination
- File size limits and type validation (server-side)
