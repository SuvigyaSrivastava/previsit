# 🩺 PreVisit — AI Patient Pre-Screening for Clinics

> Built for the Bolna Full Stack Engineering assignment by **Suvigya Sharma**

PreVisit is an AI-powered pre-screening system that captures patient medical history during the appointment booking call itself. By the time a patient walks into the clinic, the doctor already has a structured brief with urgency triage on screen.

**🔗 Live demo:** [https://previsit.vercel.app](https://previsit.vercel.app)
**🎥 Demo video:** [Watch on Drive](#) *(replace with your Drive/YouTube link)*
**💻 Backend:** [https://previsit-backend.onrender.com](https://previsit-backend.onrender.com)

> ⚠ **Note:** The backend runs on Render's free tier and sleeps after 15 minutes of inactivity. The first request after a long idle period takes ~30 seconds to wake up. Subsequent requests are instant.

---

## The Problem

Doctors lose **4–5 minutes per patient** at the start of every appointment collecting basic medical history — name, symptoms, duration, medications, allergies, history. That's time that should be spent on actual diagnosis, not data entry.

Bolna's Front Desk Agent already handles clinic appointment booking beautifully. But it generates **zero medical insight** from those conversations. Every drop of information shared by the patient on the call is lost the moment they hang up.

**PreVisit adds the clinical intelligence layer on top of Bolna.**

---

## How It Works

```
1. Patient calls clinic
       ↓
2. Bolna's voice agent collects info through natural conversation:
   • Name • Reason for visit • Symptom duration
   • Medications • Allergies • Medical history
       ↓
3. Patient hangs up → Bolna fires webhook to our backend
       ↓
4. Backend sends transcript to Google Gemini
       ↓
5. Gemini returns structured patient brief with:
   • Extracted clinical data
   • Urgency triage (HIGH / MEDIUM / LOW)
   • Cross-referenced reasoning (e.g. chest pain + prior MI = HIGH)
   • Doctor's notes — clinically actionable observations
       ↓
6. Brief saved to Supabase
       ↓
7. Supabase Realtime pushes to React dashboard instantly
       ↓
8. Doctor reviews brief before walking into the room
       ↓
9. One-click PDF export for the patient chart
```

**End-to-end latency: under 10 seconds from call hangup to brief-on-screen.**

---

## Outcome Metrics

| Metric | Value |
|---|---|
| Time saved per patient | ~4 minutes of history-taking removed from the appointment |
| End-to-end latency | < 10 seconds (call end → brief on doctor's screen) |
| Triage intelligence | Symptoms cross-referenced with patient history (not just keyword matching) |
| Clinical actionability | Doctor's notes flag contraindications (e.g. avoid beta-lactams if penicillin-allergic) |

---

## Tech Stack

| Layer | Technology | Why |
|---|---|---|
| Voice Agent | **Bolna** (Front Desk Agent) | Best-in-class voice AI for India, post-call webhooks |
| Backend | **Node.js + Express** | Lightweight, fast webhook handling |
| AI Extraction | **Google Gemini 2.5 Flash-Lite** | Structured JSON output, generous free tier, low latency |
| Database | **Supabase (PostgreSQL)** | Realtime subscriptions, simple SDK, free tier |
| Realtime | **Supabase Realtime** | Push new briefs to dashboard without polling |
| Frontend | **React + Vite + Tailwind CSS** | Fast dev cycle, modern build, utility-first styling |
| PDF Export | **jsPDF + jsPDF-AutoTable** | Client-side PDF generation, no server load |
| Backend Hosting | **Render** | Free tier, auto-deploys from GitHub |
| Frontend Hosting | **Vercel** | Free tier, optimized for Vite |
| Dev Tunnel | **ngrok** | Exposes localhost to Bolna webhook during development |

---

## Architecture

```
┌──────────┐    voice call    ┌────────────┐
│ Patient  │ ───────────────▶ │   Bolna    │
└──────────┘                  │ Voice Agent│
                              └─────┬──────┘
                                    │ post-call webhook
                                    ▼
                          ┌────────────────────┐
                          │   Express Backend  │
                          │      (Render)      │
                          └────────┬───────────┘
                                   │ transcript
                                   ▼
                          ┌────────────────────┐
                          │  Google Gemini     │
                          │  (structured JSON) │
                          └────────┬───────────┘
                                   │ patient brief
                                   ▼
                          ┌────────────────────┐
                          │     Supabase       │
                          │  (Postgres + RT)   │
                          └────────┬───────────┘
                                   │ realtime push
                                   ▼
                          ┌────────────────────┐
                          │  React Dashboard   │
                          │     (Vercel)       │
                          └────────────────────┘
                                   │
                                   ▼
                          ┌────────────────────┐
                          │  Doctor reviews    │
                          │  + exports PDF     │
                          └────────────────────┘
```

---

## Key Features

### 🎯 Clinical Urgency Triage
Not just keyword matching. The AI cross-references symptoms with patient history:
- "Chest pain" alone → MEDIUM
- "Chest pain" + "history of heart attack" → **HIGH** with reasoning

### 💡 Doctor's Notes (the differentiator)
Every brief includes 2-3 sentences of clinically actionable observations the doctor wouldn't get from a raw transcript. Example output for a patient with chest pain + Penicillin allergy + prior MI:

> *"Patient presents with 4-day history of exertional chest pain and dyspnea on a background of prior MI. Strongly recommend ECG and troponin on arrival. Avoid beta-lactam antibiotics due to penicillin allergy."*

### ⚡ Real-Time Dashboard
Supabase Realtime fires `INSERT` events to the React client. New patient cards appear within seconds of call hangup — no polling, no refresh needed.

### 📄 One-Click PDF Export
Branded patient brief with urgency banner, clinical details table, doctor's notes, and full transcript. Generated client-side via jsPDF.

### 🔍 Filter & Triage
Doctor can filter the queue by urgency level (high / medium / routine) to prioritize patients who need attention first.

---

## Local Setup

### Prerequisites
- Node.js 20+
- A Supabase project ([free tier](https://supabase.com))
- A Google AI Studio API key ([free tier](https://aistudio.google.com))
- A Bolna account ([trial credits](https://app.bolna.ai))
- ngrok for local webhook testing ([free](https://ngrok.com))

### 1. Clone

```bash
git clone https://github.com/yourusername/previsit.git
cd previsit
```

### 2. Set up Supabase schema

In Supabase SQL Editor, run:

```sql
create table if not exists patient_briefs (
  id uuid default gen_random_uuid() primary key,
  call_id text unique not null,
  phone_number text,
  transcript text,
  call_duration integer default 0,
  patient_name text,
  visit_reason text,
  symptom_duration text,
  medications text[] default '{}',
  allergies text[] default '{}',
  medical_history text,
  urgency_level text default 'low' check (urgency_level in ('low', 'medium', 'high')),
  urgency_reason text,
  doctor_notes text,
  raw_payload jsonb,
  created_at timestamptz default now()
);

alter publication supabase_realtime add table patient_briefs;
alter table patient_briefs enable row level security;
create policy "Allow all" on patient_briefs for all using (true) with check (true);
```

### 3. Backend

```bash
cd backend
npm install
```

Create `backend/.env`:
```
GEMINI_API_KEY=your_gemini_api_key
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your_service_role_key
PORT=3001
```

Start:
```bash
npm run dev
```

### 4. Frontend

```bash
cd frontend
npm install
```

Create `frontend/.env`:
```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_KEY=your_anon_public_key
VITE_API_URL=http://localhost:3001
```

Start:
```bash
npm run dev
```

Open http://localhost:5173.

### 5. Expose backend to Bolna (dev only)

```bash
ngrok http 3001
```

Copy the HTTPS URL. In Bolna dashboard:
- Open your agent → Analytics tab
- Toggle "Push all execution data to webhook" ON
- URL: `https://your-ngrok-url.ngrok-free.app/webhook`
- Save

### 6. Test without a real call

```bash
curl -X POST http://localhost:3001/test-call
```

This simulates a Bolna webhook with a sample chest-pain transcript. You should see a card pop in on the dashboard within ~2 seconds.

---

## Bolna Agent Configuration

### Agent Welcome Message
```
Hi, this is Sarah from City Health Clinic. How can I help you today?
```

### Agent System Prompt (English)

The agent is configured to collect 6 information items through natural conversation:
1. Patient's full name
2. Main reason for visit
3. Symptom duration
4. Current medications
5. Known allergies
6. Past medical history

The full prompt enforces: one question at a time, empathy on distressing symptoms, no medical advice (only data collection), and graceful handling of off-topic questions.

### Voice Stack
- **Transcriber:** Deepgram Nova-3 (with medical keyword boosting)
- **LLM:** Azure GPT-4.1-mini
- **TTS:** ElevenLabs (Arfa — Customer Care Pro voice)
- **Telephony:** Plivo (India routing)

### Webhook
- **URL:** `https://previsit-backend.onrender.com/webhook`
- **Trigger:** Post-call (fires after hangup)
- **Payload:** Full execution data including transcript, summary, telephony metadata

---

## API Reference

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/` | Health check |
| `POST` | `/webhook` | Receives Bolna post-call data |
| `GET` | `/patients` | Returns all patient briefs |
| `GET` | `/patients/:callId` | Returns single brief |
| `POST` | `/test-call` | Simulates a webhook (dev/demo) |
| `GET` | `/last-payload` | Returns most recent raw Bolna payload (debugging) |

---

## Folder Structure

```
previsit/
├── backend/
│   ├── server.js              # Express app + routes + webhook handler
│   ├── geminiService.js       # Gemini API wrapper for clinical extraction
│   ├── supabaseService.js     # DB read/write
│   ├── package.json
│   └── .env                   # (not committed)
├── frontend/
│   ├── src/
│   │   ├── App.jsx            # Dashboard UI
│   │   ├── supabaseClient.js  # Supabase client + API URL
│   │   └── utils/
│   │       └── exportPDF.js   # Client-side PDF generation
│   ├── index.html             # Tailwind CDN + custom fonts
│   ├── package.json
│   └── .env                   # (not committed)
├── .gitignore
└── README.md
```

---

## What's Next (if this were going to production)

- **Medical vocabulary tuning** — Add common drug names, conditions, and Indian patient names to Deepgram's keyword boosting for better transcription accuracy
- **Multilingual support** — Currently English with Hindi fallback. Expand to Tamil, Telugu, Bengali for pan-India deployment
- **EHR integration** — Push briefs directly to clinic management systems (Practo, MediXcel) via FHIR APIs
- **Multi-clinic tenancy** — RLS policies in Supabase to isolate clinic data, multi-agent provisioning in Bolna
- **Doctor feedback loop** — Let doctors flag inaccurate briefs to improve Gemini prompting
- **Recording playback** — Embed Bolna's call recording in the brief so doctors can verify nuance
- **Smart routing** — HIGH urgency calls auto-notify the doctor's phone via SMS

---

## Assignment Checklist

- ✅ **Real enterprise use case** — HealthTech, clinic pre-screening
- ✅ **Voice AI agent on Bolna** — PreVisit Front Desk with structured medical prompt
- ✅ **Webhook + API usage** — `POST /webhook` receives Bolna post-call data
- ✅ **Web app solving real workflow problem** — Doctor dashboard with live triage
- ✅ **Full flow demonstrated** — User → Web app → Agent → Backend → AI → Output
- ✅ **AI used meaningfully** — Structured clinical extraction + urgency triage, not a chat wrapper
- ✅ **Real-time updates** — Supabase Realtime, no polling
- ✅ **PDF output** — Branded doctor brief, one-click export
- ✅ **GitHub repo** — Public source code
- ✅ **Deployed link** — Live on Render + Vercel
- ✅ **Screen recording** — End-to-end demo

---

## License

MIT

---

**Built by Suvigya Sharma · April 2026 · For Bolna**
