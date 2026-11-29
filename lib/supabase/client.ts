"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "../env";

let cached: SupabaseClient | null = null;

/** 브라우저용 anon 클라이언트 (읽기 + signed URL 업로드만) */
export function browserDb() {
  if (!cached) {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) throw new Error("Supabase 설정이 없습니다");
    cached = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  }
  return cached;
}
