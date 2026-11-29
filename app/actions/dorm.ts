"use server";
import { revalidatePath } from "next/cache";
import { db, isSupabaseConfigured } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/admin";
import { recomputeConsent } from "@/lib/dorm-data";
import { TEACHER_ROOM } from "@/lib/dorm";

type Result = { ok: true; message?: string } | { ok: false; error: string; field?: string };
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const digits = (s: string) => s.replace(/\D/g, "");

interface Target {
  kind: "dorm_door" | "wardrobe";
  floor: number;
  room_no: number;
  slot_no: number | null;
}

async function validTarget(t: Target): Promise<string | null> {
  if (!["dorm_door", "wardrobe"].includes(t.kind)) return "대상을 골라주세요.";
  if (!(t.floor >= 1 && t.floor <= 10)) return "층을 골라주세요.";
  const { data: f } = await db().from("dorm_floors").select("rooms").eq("floor", t.floor).maybeSingle();
  if (!f) return "층 정보를 찾을 수 없어요.";
  if (!(t.room_no >= 1 && t.room_no <= f.rooms)) return "호실을 골라주세요.";
  if (t.room_no === TEACHER_ROOM) return "1호실은 지도교사실이라 광고를 받을 수 없어요.";
  if (t.kind === "wardrobe" && !(t.slot_no && t.slot_no >= 1 && t.slot_no <= 6)) return "옷장 번호를 골라주세요.";
  return null;
}

export async function submitConsent(input: Target & { name: string; contact: string; agree: boolean }): Promise<Result> {
  if (!isSupabaseConfigured()) return { ok: false, error: "서버 설정이 아직 끝나지 않았어요." };
  const t: Target = { kind: input.kind, floor: Number(input.floor), room_no: Number(input.room_no), slot_no: input.kind === "wardrobe" ? Number(input.slot_no) : null };
  const bad = await validTarget(t);
  if (bad) return { ok: false, error: bad, field: "target" };
  const name = clean(input.name, 40);
  const contact = clean(input.contact, 80);
  if (!name) return { ok: false, error: "이름을 입력해주세요.", field: "name" };
  if (digits(contact).length < 9 && !contact.includes("@")) return { ok: false, error: "연락처(전화번호)를 정확히 입력해주세요.", field: "contact" };
  if (!input.agree) return { ok: false, error: "동의 내용을 확인하고 체크해주세요.", field: "agree" };

  // 같은 연락처로 같은 대상에 이미 신청/승인된 게 있으면 중복 방지
  let q = db().from("dorm_consents").select("id, status, contact").eq("kind", t.kind).eq("floor", t.floor).eq("room_no", t.room_no).in("status", ["pending", "approved"]);
  q = t.slot_no == null ? q.is("slot_no", null) : q.eq("slot_no", t.slot_no);
  const { data: existing } = await q;
  if ((existing ?? []).some((c) => digits(c.contact) && digits(c.contact) === digits(contact)))
    return { ok: false, error: "이 연락처로 이미 신청했어요. 운영진 확인을 기다려주세요." };
  if (t.kind === "wardrobe" && (existing ?? []).some((c) => c.status === "approved"))
    return { ok: false, error: "이 옷장은 이미 동의가 등록돼 있어요." };

  const { error } = await db().from("dorm_consents").insert({ ...t, name, contact, status: "pending" });
  if (error) return { ok: false, error: "저장에 실패했어요. 잠시 후 다시 시도해주세요." };
  return { ok: true, message: "신청이 접수됐어요. 운영진이 본인 확인 후 반영해요." };
}

/** 철회: 연락처가 일치하는 신청/동의를 즉시 철회 (철회는 승인 없이 바로 반영) */
export async function revokeConsent(input: Target & { contact: string }): Promise<Result> {
  if (!isSupabaseConfigured()) return { ok: false, error: "서버 설정이 아직 끝나지 않았어요." };
  const t: Target = { kind: input.kind, floor: Number(input.floor), room_no: Number(input.room_no), slot_no: input.kind === "wardrobe" ? Number(input.slot_no) : null };
  const bad = await validTarget(t);
  if (bad) return { ok: false, error: bad, field: "target" };
  const d = digits(clean(input.contact, 80));
  if (d.length < 9) return { ok: false, error: "신청할 때 적은 연락처를 입력해주세요.", field: "contact" };

  let q = db().from("dorm_consents").select("id, status, contact").eq("kind", t.kind).eq("floor", t.floor).eq("room_no", t.room_no).in("status", ["pending", "approved"]);
  q = t.slot_no == null ? q.is("slot_no", null) : q.eq("slot_no", t.slot_no);
  const { data } = await q;
  const mine = (data ?? []).filter((c) => digits(c.contact) === d);
  if (!mine.length) return { ok: false, error: "이 연락처로 등록된 동의를 찾지 못했어요. 층·호실·연락처를 확인해주세요." };

  const now = new Date().toISOString();
  await db().from("dorm_consents").update({ status: "revoked", revoked_at: now }).in("id", mine.map((c) => c.id));
  const status = await recomputeConsent(t.kind, t.floor, t.room_no, t.slot_no);
  revalidatePath("/dorm");
  revalidatePath("/admin");
  return { ok: true, message: status === "granted" ? "철회했어요." : "철회했어요. 이 자리에는 더 이상 새 광고가 붙지 않아요. 이미 붙은 광고는 운영진이 철거해요." };
}

// ───────── 관리자

export async function reviewConsent(id: string, approve: boolean): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "로그인이 만료됐어요." };
  const { data: c } = await db().from("dorm_consents").select("*").eq("id", id).maybeSingle();
  if (!c) return { ok: false, error: "신청을 찾을 수 없어요." };
  if (c.status !== "pending") return { ok: false, error: "이미 처리된 신청이에요." };
  await db().from("dorm_consents").update({ status: approve ? "approved" : "rejected", reviewed_at: new Date().toISOString() }).eq("id", id);
  const status = await recomputeConsent(c.kind, c.floor, c.room_no, c.slot_no);
  revalidatePath("/admin");
  revalidatePath("/dorm");
  return { ok: true, message: approve ? `승인했어요 (현재 상태: ${status === "granted" ? "판매 가능 동의 완료" : "동의 모으는 중"})` : "거절했어요." };
}

export interface FloorPatch {
  approved?: boolean;
  rooms?: number;
  gender?: "M" | "F" | null;
  manager_name?: string | null;
  manager_contact?: string | null;
}

export async function updateFloor(floor: number, p: FloorPatch): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "로그인이 만료됐어요." };
  if (!(floor >= 1 && floor <= 10)) return { ok: false, error: "잘못된 층" };
  const u: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (p.approved !== undefined) u.approved = !!p.approved;
  if (p.gender !== undefined) u.gender = p.gender === "M" || p.gender === "F" ? p.gender : null;
  if (p.manager_name !== undefined) u.manager_name = clean(p.manager_name, 40) || null;
  if (p.manager_contact !== undefined) u.manager_contact = clean(p.manager_contact, 80) || null;
  if (p.rooms !== undefined) {
    const n = Number(p.rooms);
    if (!Number.isInteger(n) || n < 2 || n > 20) return { ok: false, error: "호실 수는 2~20 사이로 입력해주세요." };
    u.rooms = n;
  }
  const { error } = await db().from("dorm_floors").update(u).eq("floor", floor);
  if (error) return { ok: false, error: error.message };

  if (u.rooms) {
    // 늘어난 호실의 방문·옷장 레코드 생성 (없을 때만)
    const rows = [];
    for (let r = 1; r <= (u.rooms as number); r++)
      for (let s = 0; s <= 6; s++)
        rows.push({
          name: s === 0 ? `덕고관 ${floor}${String(r).padStart(2, "0")}호 방문` : `덕고관 ${floor}${String(r).padStart(2, "0")}호 옷장 ${s}번`,
          building: "덕고관 (기숙사)",
          kind: s === 0 ? "dorm_door" : "wardrobe",
          floor,
          room_no: r,
          slot_no: s === 0 ? null : s,
          tier: "standard",
          grid_cols: 1,
          grid_rows: 1,
          x_pct: 84.5,
          y_pct: 77.5,
          status: "approved",
        });
    const { data: have } = await db().from("zones").select("kind, room_no, slot_no").in("kind", ["dorm_door", "wardrobe"]).eq("floor", floor);
    const key = (k: string, r: number, s: number | null) => `${k}-${r}-${s ?? 0}`;
    const exist = new Set((have ?? []).map((z) => key(z.kind, z.room_no, z.slot_no)));
    const missing = rows.filter((x) => !exist.has(key(x.kind, x.room_no, x.slot_no)));
    if (missing.length) await db().from("zones").insert(missing);
  }
  // 층 승인 상태를 그 층 칸들에 반영
  const { data: fl } = await db().from("dorm_floors").select("approved").eq("floor", floor).single();
  await db().from("zones").update({ approved_floor: !!fl?.approved }).in("kind", ["dorm_door", "wardrobe"]).eq("floor", floor);

  revalidatePath("/admin");
  revalidatePath("/dorm");
  return { ok: true };
}
