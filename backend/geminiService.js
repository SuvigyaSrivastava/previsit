import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const model = genAI.getGenerativeModel({
  model: "gemini-2.5-flash-lite",
  generationConfig: {
    responseMimeType: "application/json",
    temperature: 0.2,
  },
  systemInstruction: `You are a medical scribe for City Health Clinic. Extract a structured patient brief from a phone call transcript and assess urgency.

Return ONLY valid JSON matching this schema (no markdown, no commentary):
{
  "patient_name": string,
  "visit_reason": string,
  "symptom_duration": string,
  "medications": string[],
  "allergies": string[],
  "medical_history": string,
  "urgency_level": "low" | "medium" | "high",
  "urgency_reason": string,
  "doctor_notes": string
}

Urgency rules (apply the highest matching tier):
- HIGH: chest pain, shortness of breath, neurological symptoms (slurred speech, weakness, confusion), severe pain (>7/10), head injury, suicidal ideation, anaphylaxis signs, OR any symptom in a patient with relevant prior serious history (e.g. headache in stroke survivor, palpitations in cardiac patient).
- MEDIUM: persistent symptoms (>1 week), moderate pain (4-7/10), chronic condition flare-up, fever lasting >3 days, new but non-emergent issues.
- LOW: routine checkup, prescription refill, mild or recent symptoms (<3 days, low severity), follow-up visits.

For unknown fields use empty string or empty array. Never invent details not present in the transcript.

doctor_notes should be 2-3 sentences of clinically actionable observations: contraindications, immediate workups to consider, allergy interactions, things the doctor should know before walking into the room.`,
});

export async function generateBrief(transcript) {
  if (!transcript || transcript.trim().length < 20) {
    return defaultBrief("Transcript too short");
  }

  try {
    const result = await model.generateContent(`Transcript:\n${transcript}`);
    const text = result.response.text();
    return JSON.parse(text);
  } catch (err) {
    console.error("Gemini error:", err);
    return defaultBrief(`AI extraction failed: ${err.message}`);
  }
}

function defaultBrief(reason) {
  return {
    patient_name: "Unknown",
    visit_reason: "Not specified",
    symptom_duration: "",
    medications: [],
    allergies: [],
    medical_history: "",
    urgency_level: "low",
    urgency_reason: "Insufficient information",
    doctor_notes: `${reason}. Manual transcript review required.`,
  };
}