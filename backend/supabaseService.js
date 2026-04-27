import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

export async function saveBrief(record) {
  const { data, error } = await supabase
    .from("patient_briefs")
    .upsert(record, { onConflict: "call_id" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getAllBriefs() {
  const { data, error } = await supabase
    .from("patient_briefs")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function getBriefByCallId(callId) {
  const { data, error } = await supabase
    .from("patient_briefs")
    .select("*")
    .eq("call_id", callId)
    .single();
  if (error) throw error;
  return data;
}