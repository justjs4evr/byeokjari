"use server";
import { db, isOurStorageUrl, isSupabaseConfigured } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string; field?: string };
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function createLead(input: { name: string; contact: string; org?: string; message?: string; agree: boolean }): Promise<Result> {
  if (!isSupabaseConfigured()) return { ok: false, error: "서버 설정이 아직 끝나지 않았어요." };
  const name = clean(input.name, 40);
  const contact = clean(input.contact, 80);
  if (!name) return { ok: false, error: "이름을 입력해주세요.", field: "name" };
  if (!contact) return { ok: false, error: "연락처를 입력해주세요.", field: "contact" };
  if (!input.agree) return { ok: false, error: "개인정보 수집·이용에 동의해주세요.", field: "agree" };
  const { error } = await db()
    .from("leads")
    .insert({ name, contact, org: clean(input.org, 60) || null, message: clean(input.message, 2000) || null });
  if (error) return { ok: false, error: "저장에 실패했어요. 잠시 후 다시 시도해주세요." };
  return { ok: true };
}

export async function submitZone(input: {
  name: string;
  building: string;
  size: string;
  x_pct: number | null;
  y_pct: number | null;
  photoUrl: string | null;
  reporter: string;
  reporterContact: string;
}): Promise<Result> {
  if (!isSupabaseConfigured()) return { ok: false, error: "서버 설정이 아직 끝나지 않았어요." };
  const name = clean(input.name, 60);
  const building = clean(input.building, 60);
  const reporter = clean(input.reporter, 40);
  const reporterContact = clean(input.reporterContact, 80);
  if (input.x_pct == null || input.y_pct == null) return { ok: false, error: "지도를 눌러 위치를 찍어주세요.", field: "map" };
  const x = Number(input.x_pct);
  const y = Number(input.y_pct);
  if (!(x >= 0 && x <= 100 && y >= 0 && y <= 100)) return { ok: false, error: "위치가 올바르지 않아요.", field: "map" };
  if (!name) return { ok: false, error: "구역 이름을 입력해주세요.", field: "name" };
  if (!reporter) return { ok: false, error: "제보자 이름을 입력해주세요.", field: "reporter" };
  if (!reporterContact) return { ok: false, error: "연락처를 입력해주세요.", field: "reporterContact" };
  if (input.photoUrl && !isOurStorageUrl(input.photoUrl)) return { ok: false, error: "사진을 다시 올려주세요.", field: "photo" };

  const size = clean(input.size, 100);
  const { error } = await db()
    .from("zones")
    .insert({
      name,
      building: building || null,
      x_pct: Math.round(x * 10) / 10,
      y_pct: Math.round(y * 10) / 10,
      tier: "standard",
      photo_url: input.photoUrl || null,
      status: "pending",
      submitted_by: reporter,
      note: [size && `크기: ${size}`, `제보자 연락처: ${reporterContact}`].filter(Boolean).join("\n"),
    });
  if (error) return { ok: false, error: "저장에 실패했어요. 잠시 후 다시 시도해주세요." };
  return { ok: true };
}
