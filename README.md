# CampusFlow AI

Full-stack campus placement management portal with centralized server-side eligibility enforcement, admin CGPA verification, PDF resume uploads, status-change email notifications, and backend-powered LLM interview question generation.

## Live Demo

- **Frontend (Vercel):** `https://<your-vercel-app>.vercel.app` *(update after deploying)*
- **Backend API (Render):** `https://<your-render-service>.onrender.com` *(health: `/health`)*

### Admin & Demo Accounts

No default admin password is shipped anywhere in the repository or UI. Bootstrap your admin account securely via environment variables when running `npm run seed`:

```bash
SEED_ADMIN_EMAIL=you@yourdomain.com SEED_ADMIN_PASSWORD="your-strong-12+-char-password" npm run seed
```

> **`seed.js` is strictly non-destructive** — it never deletes, drops, or overwrites existing records (only `resetDB.js` deletes data, and it refuses to run when `NODE_ENV=production`).
> In production, demo student accounts are skipped unless you explicitly set `SEED_DEMO_STUDENTS=true` and `DEMO_STUDENT_PASSWORD`.

Local non-production seed sample students (fake data):
| Role | Email | Notes |
| --- | --- | --- |
| Student | `student@example.com` | CSE, CGPA 8.5 (Verified), eligible for Software Engineer |
| Student (Unverified) | `priya@example.com` | IT, CGPA 7.4 (Unverified), Python/SQL |
| Student (Placed) | `rohan@example.com` | Already marked Placed (blocked on restricted drives) |

> **Security note:** Never commit real credentials or API keys. If a connection string was previously committed, rotate the password in MongoDB Atlas and generate a new `JWT_SECRET`.

## Screenshots

*(Add screenshots after deployment under `docs/screenshots/`)*

- Student Dashboard & Drives
- Eligibility Breakdown & Resume Upload
- AI Interview Copilot
- Admin Drive Management & CGPA Verification

## Architecture

```mermaid
flowchart LR
    U[Student / Admin Browser] -->|HTTPS + JWT| V[React + Vite Frontend on Vercel]
    V -->|REST JSON / Multipart PDF| R[Express 5 API on Render]
    R -->|Helmet, CORS Allowlist, Rate Limit, Zod| C[Controllers & Central Error Handler]
    C --> E[eligibilityService.js]
    C --> M[(MongoDB Atlas via Mongoose)]
    C --> AI[LLM API: Gemini / OpenAI]
    C --> S[HTTPS Email API: Resend]
    C --> G[(MongoDB GridFS: resumes)]
```

## Key Features

- **Hardened API base:** startup env validation (`zod`), fail-fast MongoDB connection (exits on failure, no local fallback), `helmet`, strict CORS allowlist, rate limits on auth/AI/API routes, request validation, and one central error handler (no raw stack traces).
- **Single eligibility service (`backend/services/eligibilityService.js`):** checks drive open/closed status, deadline, placement status, CGPA (+ optional admin verification), branch, and required skills (case-insensitive). Shared by both `GET /api/eligibility/:jobId` and `POST /api/applications`.
- **Data integrity:** unique compound index `{ studentId: 1, jobId: 1 }`, CGPA constrained to `0–10`, admin CGPA verification workflow (editing CGPA automatically resets verification), and enforced status transition graph (`Applied → Shortlisted → Interview → Selected`, or `Rejected`).
- **Complete workflows:** CRUD + close/reopen for drives, CRUD for companies (delete blocked when linked drives exist), student profile editing, persistent PDF resume upload stored in **MongoDB GridFS** (MIME, extension, magic bytes `%PDF-`, 5MB limit — survives Render restarts/redeploys with no ephemeral local disk), server-side search & pagination, and real MongoDB-backed analytics.
- **Real AI Copilot:** calls Google Gemini or OpenAI-compatible APIs from the backend using the job description and the student's profile skills, validates the JSON response with `zod`, rate limits requests, and returns clear `502`/`503`/`504` errors if unconfigured or failing (no hardcoded fake questions).
- **HTTPS email notifications:** calls the **Resend HTTPS Email API** via native `fetch` whenever an application status changes (works on Render free tier where SMTP ports are blocked; gracefully skipped when `RESEND_API_KEY` is omitted).
- **Automated testing & CI:** Jest + Supertest + `mongodb-memory-server` tests run on every push/PR in GitHub Actions.

## Local Setup

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your MongoDB URI, strong JWT_SECRET (16+ chars), and optional GEMINI_API_KEY / RESEND_API_KEY
SEED_ADMIN_EMAIL=admin@yourdomain.com SEED_ADMIN_PASSWORD="StrongPassword123!" npm run seed
npm start
```

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env
# Confirm VITE_API_URL=http://localhost:5000/api
npm run dev
```

### 3. Run Tests

```bash
cd backend
npm test
```

## API Reference

| Method | Endpoint | Auth / Role | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Server & MongoDB connection health check |
| `POST` | `/api/auth/register` | Public (rate limited) | Register a student (CGPA 0–10 validated) |
| `POST` | `/api/auth/login` | Public (rate limited) | Authenticate and receive JWT |
| `GET` | `/api/users/profile` | Auth | Fetch current user profile |
| `PUT` | `/api/users/profile` | Auth | Edit profile (editing CGPA resets verification) |
| `POST` | `/api/users/profile/resume` | Student | Upload PDF resume (max 5MB, `%PDF-` checked) |
| `GET` | `/api/users/profile/resume` | Student | Download own PDF resume |
| `GET` | `/api/users/students` | Admin | Search & paginate students |
| `GET` | `/api/users/:id/resume` | Owner / Admin | Download student PDF resume |
| `PATCH` | `/api/users/:id/verify-cgpa` | Admin | Verify or revoke student CGPA |
| `GET` | `/api/companies` | Auth | List companies (search + pagination) |
| `POST` | `/api/companies` | Admin | Create company |
| `PUT` | `/api/companies/:id` | Admin | Update company |
| `DELETE` | `/api/companies/:id` | Admin | Delete company (409 if drives exist) |
| `GET` | `/api/jobs` | Auth | List drives (search, branch, status, pagination) |
| `GET` | `/api/jobs/:id` | Auth | Fetch single drive |
| `POST` | `/api/jobs` | Admin | Create placement drive |
| `PUT` | `/api/jobs/:id` | Admin | Update placement drive |
| `PATCH` | `/api/jobs/:id/status` | Admin | Open or close placement drive |
| `DELETE` | `/api/jobs/:id` | Admin | Delete placement drive and its applications |
| `GET` | `/api/jobs/analytics/summary` | Admin | Live placement analytics summary |
| `GET` | `/api/eligibility/:jobId` | Student | Evaluate all 6 eligibility rules |
| `POST` | `/api/applications` | Student | Apply (reuses eligibility service + unique index) |
| `GET` | `/api/applications/my` | Student | View paginated applications |
| `GET` | `/api/applications/job/:jobId` | Admin | View paginated applicants for a drive |
| `PUT` | `/api/applications/:id/status` | Admin | Transition status + send email notification |
| `POST` | `/api/ai/interview-questions` | Student (rate limited) | Generate validated interview questions via LLM |

## Deployment Guide

1. **MongoDB Atlas:** create a cluster, database user, and network allowlist; copy the `MONGO_URI`.
2. **Render (API):** connect this repo and use `render.yaml` (rootDir `backend`, health check `/health`). Set `MONGO_URI`, `CORS_ORIGINS` (your Vercel URL), and optional `GEMINI_API_KEY` / `RESEND_API_KEY` + `EMAIL_FROM`. Run `SEED_ADMIN_EMAIL=... SEED_ADMIN_PASSWORD=... npm run seed` once via Render Shell (non-destructive; no data deleted).
3. **Vercel (Frontend):** import the repo with root directory `frontend`, set `VITE_API_URL=https://<your-render-service>.onrender.com/api`, and deploy (`frontend/vercel.json` handles SPA routing).
