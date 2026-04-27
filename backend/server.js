import "dotenv/config";
import express from "express";
import cors from "cors";

import { generateBrief } from "./geminiService.js";
import { saveBrief, getAllBriefs, getBriefByCallId } from "./supabaseService.js";

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));

app.get("/", (req, res) => {
  res.json({ ok: true, service: "previsit-backend", time: new Date().toISOString() });
});

// ============================================================
// Helpers to dig data out of Bolna's webhook payload
// ============================================================

function extractCallId(p) {
  return (
    p.execution_id ||
    p.id ||
    p.call_id ||
    p.telephony_data?.provider_call_id ||
    `call_${Date.now()}`
  );
}

function extractPhone(p) {
  return (
    p.user_number ||
    p.context_details?.recipient_phone_number ||
    p.telephony_data?.to_number ||
    p.from_number ||
    ""
  );
}

function extractDuration(p) {
  // Try top-level numbers first, fall back to telephony_data string
  const candidates = [
    p.conversation_duration,
    p.transcriber_duration,
    p.telephony_data?.duration,
    p.duration,
  ];
  for (const c of candidates) {
    const n = parseFloat(c);
    if (!isNaN(n) && n > 0) return Math.round(n);
  }
  return 0;
}

function reconstructTranscript(p) {
  // Bolna doesn't give a clean transcript. We have THREE sources, in order of preference:
  //
  // 1. p.transcript                                 — only present if explicitly enabled in Bolna
  // 2. p.messages / p.conversation                  — sometimes structured array
  // 3. p.summary                                    — natural language summary, ALWAYS present
  // 4. latency_data.transcriber.turns               — user-side transcript fragments only
  //
  // The summary is the most reliable. It captures the full conversation gist.

  if (typeof p.transcript === "string" && p.transcript.trim().length > 30) {
    return p.transcript;
  }

  if (Array.isArray(p.messages) && p.messages.length > 0) {
    return p.messages
      .map((m) => `${m.role || "?"}: ${m.content || m.text || ""}`)
      .join("\n");
  }

  if (Array.isArray(p.conversation) && p.conversation.length > 0) {
    return p.conversation
      .map((m) => `${m.role || "?"}: ${m.content || m.text || ""}`)
      .join("\n");
  }

  // Pull user fragments from latency_data — gives us patient's words at least
  const userTurns = [];
  const turns = p.latency_data?.transcriber?.turns || [];
  for (const turn of turns) {
    const fragments = turn.turn_latency || [];
    if (fragments.length > 0) {
      const longest = fragments.reduce(
        (a, b) => ((b.text?.length || 0) > (a.text?.length || 0) ? b : a),
        fragments[0]
      );
      if (longest.text) userTurns.push(`Patient: ${longest.text}`);
    }
  }
  const userTranscript = userTurns.join("\n");

  // Combine summary + user transcript for richest input
  if (p.summary && userTranscript) {
    return `Conversation summary: ${p.summary}\n\nPatient's verbatim quotes:\n${userTranscript}`;
  }

  if (p.summary) return p.summary;
  if (userTranscript) return userTranscript;
  return "";
}

// ============================================================
// Webhook
// ============================================================

app.post("/webhook", async (req, res) => {
  console.log("\n=== Webhook received ===");
  const payload = req.body || {};
  console.log("Top-level keys:", Object.keys(payload).join(", "));

  const callId = extractCallId(payload);
  const phone = extractPhone(payload);
  const duration = extractDuration(payload);
  const transcript = reconstructTranscript(payload);

  console.log(
    `[${callId}] phone=${phone} duration=${duration}s transcript_chars=${transcript.length}`
  );

  // Acknowledge Bolna IMMEDIATELY
  res.status(200).json({ received: true, call_id: callId });

  if (!transcript || transcript.length < 30) {
    console.warn("⚠ Transcript too short or missing — saving stub row anyway for debugging");
    try {
      await saveBrief({
        call_id: callId,
        phone_number: phone,
        transcript: transcript || "(no transcript in webhook)",
        call_duration: duration,
        raw_payload: payload,
        patient_name: "Unknown",
        visit_reason: "Webhook had no transcript",
        symptom_duration: "",
        medications: [],
        allergies: [],
        medical_history: "",
        urgency_level: "low",
        urgency_reason: "Insufficient data",
        doctor_notes: "Bolna webhook arrived without transcript content. Check raw_payload column.",
      });
    } catch (err) {
      console.error("Stub save failed:", err.message);
    }
    return;
  }

  try {
    const brief = await generateBrief(transcript);
    const saved = await saveBrief({
      call_id: callId,
      phone_number: phone,
      transcript,
      call_duration: duration,
      raw_payload: payload,
      ...brief,
    });
    console.log(`✓ Saved: ${saved.patient_name} — ${saved.urgency_level}`);
  } catch (err) {
    console.error("Processing failed:", err.message);
  }
});

// ============================================================
// Frontend API
// ============================================================

app.get("/patients", async (req, res) => {
  try { res.json(await getAllBriefs()); }
  catch (err) { res.status(500).json({ error: err.message }); }
});

app.get("/patients/:callId", async (req, res) => {
  try { res.json(await getBriefByCallId(req.params.callId)); }
  catch (err) { res.status(404).json({ error: err.message }); }
});

// ============================================================
// Test endpoint
// ============================================================

app.post("/test-call", async (req, res) => {
  const body = req.body || {};
  const fakeTranscript = body.transcript || `
Agent: Thank you for calling City Health Clinic. May I have your name?
Patient: Hi, my name is Rahul Sharma.
Agent: How can I help you today?
Patient: I have severe chest pain since 3 days, especially when I climb stairs. I am also feeling short of breath.
Agent: I'm sorry to hear that. Are you currently on any medication?
Patient: Yes, I take Aspirin 75mg and Atorvastatin daily.
Agent: Any known allergies?
Patient: I am allergic to Penicillin.
Agent: And any past medical history?
Patient: I had a heart attack in 2019.
Agent: I'm booking you for tomorrow 10:30 AM. Please come 15 minutes early.
Patient: Thank you.
  `.trim();

  const callId = `test_${Date.now()}`;
  try {
    const brief = await generateBrief(fakeTranscript);
    const saved = await saveBrief({
      call_id: callId,
      phone_number: body.from_number || "+919876543210",
      transcript: fakeTranscript,
      call_duration: 180,
      raw_payload: { source: "test-call", body },
      ...brief,
    });
    res.json({ success: true, brief: saved });
  } catch (err) {
    console.error("/test-call error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// Debug endpoint — shows last raw payload from Bolna
// ============================================================
app.get("/last-payload", async (req, res) => {
  try {
    const all = await getAllBriefs();
    const last = all[0];
    res.json({ call_id: last?.call_id, raw_payload: last?.raw_payload });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Backend running on http://localhost:${PORT}`));