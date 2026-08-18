# Math 12 — Khmer Grade 12 Math Practice Web

A web app that generates Khmer-language Grade 12 math exercises and step-by-step
solutions using AI, with progress tracking and an admin dashboard.


**Demo video:** https://youtu.be/aJINhGrE-V4

**Live demo:** https://fullstack-math-ai.pages.dev  — hosted on a free tier, so the first request may take ~40 seconds to wake the server.

## Features

- **Exercise generation** by topic (Curve, Limit, Integrals, Differential Equations)
  and difficulty, powered by Google Gemini
- **Step-by-step answers** with LaTeX (MathJax) and graph rendering
- **AI chatbot** — select any text in an exercise to get an explanation
- **Accounts** — email/password and Google sign-in via Supabase
- **Progress tracking** — history, attempt counts, day streaks, charts
- **User corrections** — students submit fixes, admins review them
- **Admin dashboard** — student analytics, topic stats, sessions map, moderation queue

## Tech Stack

| Part | Technology |
|------|-----------|
| Backend | Node.js + Express |
| Database & Auth | Supabase (PostgreSQL) |
| AI | Google Gemini (`@google/generative-ai`) |
| Frontend | Vanilla JavaScript (ES modules), MathJax, Chart.js, function-plot, Leaflet |

## Architecture

```
┌─────────────────┐         ┌──────────────────────┐
│   Frontend      │         │   Backend (Express)  │
│  (static files) │         │   localhost:4000     │
│                 │         │                      │
│  index.html     │ HTTP /api/ai  ┌─────────────┐  │      ┌──────────────┐
│  admin.html     │──────────────▶│ aiRoutes    │──┼─────▶│ Google Gemini│
│  js/ modules    │         │     │ gemini.js   │  │      └──────────────┘
│                 │ HTTP /api/admin    └─────────────┘  │
│                 │──────────────▶│ adminRoutes │  │      ┌──────────────┐
└────────┬────────┘         │     │ database.js │──┼─────▶│  Supabase    │
         │                  │     └─────────────┘  │      │ (PostgreSQL  │
         │  Supabase JS SDK (auth + anon key)      │      │  + Auth)     │
         └────────────────────────────────────────┼─────▶│              │
                                                   │      └──────────────┘
                            └──────────────────────┘
```

**How the pieces talk:**

1. **Auth** — the frontend talks to Supabase Auth directly (Supabase JS SDK with
   the public *anon key*) for sign-up, login, and Google OAuth. Supabase returns a
   JWT that identifies the user.
2. **Exercises & AI** — the frontend calls the backend at `/api/ai/*`. The backend
   builds prompts, calls Google Gemini, and saves results to Supabase using the
   *service role key* (full database access, server-side only). Rate-limited to
   20 requests per 15 minutes.
3. **Admin** — `admin.html` calls `/api/admin/*` with the user's Supabase JWT. The
   backend verifies the token and checks the email against `ADMIN_EMAIL` before
   returning analytics or moderation data.
4. **Data** — all persistent data (users, exercise history, progression, pending
   edits, analytics) lives in Supabase/PostgreSQL.

## Project Structure

```
backend/
  controllers/   database.js (Supabase), gemini.js (AI)
  routes/        aiRoutes.js, adminRoutes.js
  server.js      Express app entry point
frontend/
  index.html     student app
  admin.html     admin dashboard
  js/            app modules (auth, exercise, chatbot, progress, ...)
```

## Setup

### 1. Backend

```bash
cd backend
npm install
```

Create a `backend/.env` file with:

```
PORT=4000
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
GEMINI_API_KEY=your-gemini-api-key
ADMIN_EMAIL=you@example.com
```

Start the server:

```bash
node server.js
```

The API runs at `http://localhost:4000`.

### 2. Frontend

The frontend is static and expects the backend at the URL in
`frontend/js/config.js` (`API_BASE`, default `http://localhost:4000`). The
Supabase project URL and anon (public) key also live there.

Serve the `frontend/` folder with any static server, for example:

```bash
cd frontend
python3 -m http.server 5500
```

Then open `http://localhost:5500`.

## API Overview

| Route | Purpose |
|-------|---------|
| `POST /api/ai/...` | Exercise/answer/chatbot generation (rate-limited: 20 requests / 15 min) |
| `/api/admin/...` | Admin dashboard data — requires a Supabase JWT whose email matches `ADMIN_EMAIL` |

## Notes

- `.env` files are git-ignored — keep your service role key and Gemini key secret.
- The Supabase **service role key** (backend) bypasses row-level security; never
  expose it in the frontend. The frontend uses the public **anon key**.

By Lyhorng Heng
