# 🩺 PreVisit — AI Patient Pre-Screening for Clinics

> Built for the Bolna Full Stack Engineering assignment

PreVisit is an AI-powered pre-screening system that captures patient medical history during the appointment booking call itself. By the time a patient walks into the clinic, the doctor already has a structured brief with urgency triage on screen.

**Live demo:** [your-vercel-url].vercel.app
**Demo video:** [your-youtube-link]

## The Problem

Doctors lose 4–5 minutes per patient collecting basic history at the start of every appointment — time that should be spent on diagnosis, not data entry. Bolna's Front Desk Agent handles bookings beautifully, but generates zero medical insight from those calls. PreVisit adds the clinical intelligence layer.

## How It Works

1. Patient calls the clinic, Bolna's voice agent collects symptoms, medications, allergies, history through natural conversation
2. After hangup, Bolna fires a webhook to our Node.js backend
3. Backend sends the transcript to Google Gemini, which returns a structured patient brief with urgency triage (HIGH / MEDIUM / LOW) and clinically-actionable doctor's notes
4. Brief is saved to Supabase and pushed to the React dashboard in real-time
5. Doctor reviews the brief before walking into the room. One-click PDF export for the patient chart

## Tech Stack

| Layer | Tech |
|---|---|
| Voice | Bolna (Front Desk Agent) |
| Backend | Node.js + Express |
| AI | Google Gemini 2.5 Flash-Lite |
| Database | Supabase (PostgreSQL + Realtime) |
| Frontend | React + Vite + Tailwind |
| PDF | jsPDF |
| Deploy | Render (backend), Vercel (frontend) |

## Architecture
