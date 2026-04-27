import { useEffect, useState } from "react";
import { supabase, API_URL } from "./supabaseClient";
import { exportPatientPDF } from "./utils/exportPDF";

const URGENCY = {
  high:   { dot: "bg-red-700",     text: "text-red-800",     border: "border-red-300",     label: "High priority" },
  medium: { dot: "bg-amber-600",   text: "text-amber-800",   border: "border-amber-300",   label: "Medium priority" },
  low:    { dot: "bg-emerald-700", text: "text-emerald-800", border: "border-emerald-300", label: "Routine" },
};

export default function App() {
  const [patients, setPatients] = useState([]);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState("all");
  const [flash, setFlash] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch(`${API_URL}/patients`)
      .then((r) => {
        if (!r.ok) throw new Error(`Backend returned ${r.status}`);
        return r.json();
      })
      .then((data) => {
        setPatients(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to load patients:", err);
        setError(err.message || "Cannot reach backend");
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    const channel = supabase
      .channel("patient_briefs_changes")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "patient_briefs" },
        (payload) => {
          setPatients((prev) => {
            if (prev.find((p) => p.id === payload.new.id)) return prev;
            return [payload.new, ...prev];
          });
          setFlash(true);
          setTimeout(() => setFlash(false), 2500);
        }
      )
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, []);

  const filtered =
    filter === "all" ? patients : patients.filter((p) => p.urgency_level === filter);

  const stats = {
    total: patients.length,
    high: patients.filter((p) => p.urgency_level === "high").length,
    medium: patients.filter((p) => p.urgency_level === "medium").length,
    low: patients.filter((p) => p.urgency_level === "low").length,
  };

  const simulateCall = async () => {
    try {
      const res = await fetch(`${API_URL}/test-call`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!res.ok) throw new Error(`Backend returned ${res.status}`);
      setError(null);
    } catch (err) {
      console.error("Simulate failed:", err);
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 font-sans antialiased">
      {/* Header */}
      <header className="bg-white border-b border-stone-200">
        <div className="px-10 h-16 flex items-center justify-between">
          <div className="flex items-baseline gap-3">
            <h1 className="font-serif text-2xl tracking-tight text-stone-900">PreVisit</h1>
            <span className="text-[10px] uppercase tracking-[0.18em] text-stone-400 font-mono">
              City Health Clinic
            </span>
          </div>
          <div className="flex items-center gap-7">
            <div className="flex items-center gap-2">
              <span className="relative flex w-1.5 h-1.5">
                {flash && (
                  <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75 animate-ping" />
                )}
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
              </span>
              <span className="text-[10px] uppercase tracking-[0.18em] text-stone-600 font-medium">
                Live
              </span>
            </div>
            <button
              onClick={simulateCall}
              className="text-sm border border-stone-300 px-4 py-1.5 rounded-md hover:bg-stone-100 hover:border-stone-400 text-stone-700 font-medium transition"
            >
              Simulate call
            </button>
          </div>
        </div>
      </header>

      {/* Error banner */}
      {error && (
        <div className="bg-red-50 border-b border-red-200 px-10 py-2.5 text-sm text-red-800 flex items-center justify-between">
          <span><strong className="font-semibold">Connection issue:</strong> {error} — make sure your backend is running on {API_URL}</span>
          <button onClick={() => setError(null)} className="text-red-600 hover:text-red-900 text-xs">Dismiss</button>
        </div>
      )}

      {/* New patient flash */}
      {flash && (
        <div className="bg-emerald-600 text-white px-10 py-2 text-xs uppercase tracking-[0.18em] text-center font-medium">
          New patient arrived
        </div>
      )}

      {/* Stats strip */}
      <div className="bg-white border-b border-stone-200">
        <div className="px-10 py-5 flex items-center gap-10">
          <Stat label="Today" value={stats.total} />
          <Divider />
          <Stat label="High" value={stats.high} dot="bg-red-700" />
          <Stat label="Medium" value={stats.medium} dot="bg-amber-600" />
          <Stat label="Routine" value={stats.low} dot="bg-emerald-700" />
        </div>
      </div>

      {/* Main */}
      <div className="grid grid-cols-12 min-h-[calc(100vh-9.5rem)]">
        {/* Queue */}
        <aside className="col-span-12 lg:col-span-4 xl:col-span-3 bg-white border-r border-stone-200">
          <div className="p-6 sticky top-0">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-[10px] uppercase tracking-[0.18em] text-stone-500 font-semibold">
                Queue · {filtered.length}
              </h2>
              <div className="flex gap-3 text-xs">
                {["all", "high", "medium", "low"].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`capitalize transition ${
                      filter === f
                        ? "text-stone-900 font-semibold"
                        : "text-stone-400 hover:text-stone-700"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {loading && <p className="text-sm text-stone-400">Loading…</p>}

            {!loading && filtered.length === 0 && (
              <div className="text-center py-12">
                <p className="text-sm text-stone-500 mb-1">No patients in queue</p>
                <p className="text-xs text-stone-400">Click "Simulate call" to add one</p>
              </div>
            )}
          </div>

          <div className="divide-y divide-stone-100">
            {filtered.map((p) => {
              const u = URGENCY[p.urgency_level] || URGENCY.low;
              const isSelected = selected?.id === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => setSelected(p)}
                  className={`w-full text-left px-6 py-4 hover:bg-stone-50 transition relative ${
                    isSelected ? "bg-stone-50" : ""
                  }`}
                >
                  {isSelected && (
                    <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-stone-900" />
                  )}
                  <div className="flex items-start gap-3">
                    <span className={`w-1.5 h-1.5 rounded-full mt-2 flex-shrink-0 ${u.dot}`} />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-stone-900 truncate">
                        {p.patient_name || "Unknown"}
                      </div>
                      <div className="text-sm text-stone-600 truncate mt-0.5">
                        {p.visit_reason || "—"}
                      </div>
                      <div className="text-[10px] text-stone-400 mt-1.5 font-mono uppercase tracking-wider">
                        {new Date(p.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        <span className="mx-1.5">·</span>
                        {p.call_duration}s
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Detail */}
        <main className="col-span-12 lg:col-span-8 xl:col-span-9">
          {selected ? <DetailPanel p={selected} /> : <EmptyDetail />}
        </main>
      </div>
    </div>
  );
}

function Stat({ label, value, dot }) {
  return (
    <div className="flex items-center gap-3">
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />}
      <div>
        <div className="text-[10px] uppercase tracking-[0.18em] text-stone-500 font-medium">
          {label}
        </div>
        <div className="text-2xl font-semibold tabular text-stone-900 leading-tight">
          {value}
        </div>
      </div>
    </div>
  );
}

function Divider() {
  return <div className="h-10 w-px bg-stone-200" />;
}

function EmptyDetail() {
  return (
    <div className="flex items-center justify-center h-full p-10">
      <div className="text-center max-w-xs">
        <div className="w-10 h-10 mx-auto mb-4 rounded-full border border-stone-300 flex items-center justify-center">
          <span className="text-stone-400 text-xl leading-none">→</span>
        </div>
        <p className="text-sm text-stone-500">Select a patient from the queue to review their brief</p>
      </div>
    </div>
  );
}

function DetailPanel({ p }) {
  const u = URGENCY[p.urgency_level] || URGENCY.low;

  return (
    <article className="px-12 py-10 max-w-4xl">
      {/* Header */}
      <header className="flex justify-between items-start gap-6 mb-10">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-3">
            <span className={`w-1.5 h-1.5 rounded-full ${u.dot}`} />
            <span className={`text-[10px] uppercase tracking-[0.18em] font-semibold ${u.text}`}>
              {u.label}
            </span>
          </div>
          <h2 className="font-serif text-5xl tracking-tight text-stone-900 mb-2 leading-none">
            {p.patient_name}
          </h2>
          <p className="text-sm text-stone-500 font-mono">
            {p.phone_number || "no number"}
            <span className="mx-2 text-stone-300">·</span>
            {p.call_duration}s call
            <span className="mx-2 text-stone-300">·</span>
            {new Date(p.created_at).toLocaleString()}
          </p>
        </div>
        <button
          onClick={() => exportPatientPDF(p)}
          className="text-sm border border-stone-300 px-4 py-2 rounded-md hover:bg-stone-100 font-medium whitespace-nowrap transition"
        >
          Export PDF
        </button>
      </header>

      {/* Urgency reasoning - editorial pull quote */}
      <div className={`border-l-2 ${u.border} pl-5 mb-10`}>
        <p className="font-serif text-xl leading-relaxed text-stone-800 italic">
          {p.urgency_reason || "—"}
        </p>
      </div>

      {/* Clinical fields grid */}
      <div className="grid grid-cols-2 gap-x-10 gap-y-7 mb-10 pb-10 border-b border-stone-200">
        <Field label="Reason for visit">{p.visit_reason}</Field>
        <Field label="Symptom duration">{p.symptom_duration}</Field>

        <Field label="Medications">
          {p.medications?.length ? (
            <ul className="space-y-1">
              {p.medications.map((m, i) => (
                <li key={i} className="text-sm">{m}</li>
              ))}
            </ul>
          ) : (
            <span className="text-stone-400 italic text-sm">None reported</span>
          )}
        </Field>

        <Field label="Allergies">
          {p.allergies?.length ? (
            <ul className="space-y-1">
              {p.allergies.map((a, i) => (
                <li key={i} className="text-sm text-red-800 font-medium">
                  ⚠ {a}
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-stone-400 italic text-sm">None known</span>
          )}
        </Field>

        <Field label="Medical history" wide>
          {p.medical_history}
        </Field>
      </div>

      {/* Doctor notes - editorial style */}
      <section className="mb-10">
        <div className="flex items-center gap-2 mb-4">
          <div className="text-[10px] uppercase tracking-[0.18em] text-stone-500 font-semibold">
            Clinical notes
          </div>
          <span className="text-[10px] text-stone-400 font-mono">AI-generated</span>
        </div>
        <p className="font-serif text-lg leading-relaxed text-stone-800">
          {p.doctor_notes || "—"}
        </p>
      </section>

      {/* Transcript */}
      <details className="border-t border-stone-200 pt-6 group">
        <summary className="text-[10px] uppercase tracking-[0.18em] text-stone-500 cursor-pointer hover:text-stone-900 font-semibold list-none flex items-center gap-2">
          <span className="group-open:rotate-90 transition-transform inline-block">›</span>
          Full transcript
        </summary>
        <pre className="mt-4 text-xs text-stone-700 whitespace-pre-wrap font-mono leading-relaxed bg-stone-50 border border-stone-200 p-5 rounded-md">
          {p.transcript || "—"}
        </pre>
      </details>
    </article>
  );
}

function Field({ label, children, wide }) {
  return (
    <div className={wide ? "col-span-2" : ""}>
      <div className="text-[10px] uppercase tracking-[0.18em] text-stone-500 mb-2 font-semibold">
        {label}
      </div>
      <div className="text-stone-900">
        {children || <span className="text-stone-400 italic text-sm">—</span>}
      </div>
    </div>
  );
}