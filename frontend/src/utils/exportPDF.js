import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const URGENCY_COLORS = {
  high: [220, 38, 38],
  medium: [217, 119, 6],
  low: [22, 163, 74],
};

export function exportPatientPDF(p) {
  const doc = new jsPDF();
  const w = doc.internal.pageSize.getWidth();

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, w, 25, "F");
  doc.setTextColor(255);
  doc.setFontSize(16);
  doc.text("City Health Clinic — Patient Brief", 12, 16);
  doc.setFontSize(9);
  doc.text(new Date().toLocaleString(), w - 12, 16, { align: "right" });

  // Urgency banner
  const color = URGENCY_COLORS[p.urgency_level] || URGENCY_COLORS.low;
  doc.setFillColor(...color);
  doc.rect(0, 25, w, 14, "F");
  doc.setTextColor(255);
  doc.setFontSize(11);
  doc.text(
    `URGENCY: ${(p.urgency_level || "low").toUpperCase()} — ${p.urgency_reason || ""}`,
    12, 34
  );

  doc.setTextColor(15, 23, 42);

  autoTable(doc, {
    startY: 48,
    head: [["Patient Information", ""]],
    body: [
      ["Name", p.patient_name || "—"],
      ["Phone", p.phone_number || "—"],
      ["Call ID", p.call_id || "—"],
      ["Duration", `${p.call_duration || 0}s`],
      ["Received", new Date(p.created_at).toLocaleString()],
    ],
    theme: "striped",
    headStyles: { fillColor: [30, 41, 59] },
  });

  autoTable(doc, {
    head: [["Clinical Details", ""]],
    body: [
      ["Reason for visit", p.visit_reason || "—"],
      ["Symptom duration", p.symptom_duration || "—"],
      ["Medications", (p.medications || []).join(", ") || "None"],
      ["Allergies", (p.allergies || []).join(", ") || "None"],
      ["Medical history", p.medical_history || "—"],
    ],
    theme: "striped",
    headStyles: { fillColor: [30, 41, 59] },
  });

  // Doctor notes box
  const y = doc.lastAutoTable.finalY + 8;
  doc.setFillColor(254, 243, 199);
  doc.rect(12, y, w - 24, 32, "F");
  doc.setFontSize(11);
  doc.setFont(undefined, "bold");
  doc.text("Doctor Notes (AI generated)", 16, y + 7);
  doc.setFont(undefined, "normal");
  doc.setFontSize(9);
  const notes = doc.splitTextToSize(p.doctor_notes || "—", w - 32);
  doc.text(notes, 16, y + 14);

  // Transcript
  const y2 = y + 42;
  if (y2 < 260) {
    doc.setFontSize(10);
    doc.setFont(undefined, "bold");
    doc.text("Call Transcript", 12, y2);
    doc.setFont(undefined, "normal");
    doc.setFontSize(8);
    const t = doc.splitTextToSize(p.transcript || "—", w - 24);
    doc.text(t, 12, y2 + 6);
  }

  doc.setFontSize(7);
  doc.setTextColor(120);
  doc.text("AI-generated brief. Verify clinically before treatment.", 12, 290);

  doc.save(`PreVisit_${(p.patient_name || "patient").replace(/\s+/g, "_")}.pdf`);
}