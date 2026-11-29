"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { ADMIN_COOKIE, adminToken, checkPassword, isAdmin } from "@/lib/admin";
import { db, isOurStorageUrl } from "@/lib/supabase/server";
import type { OrderStatus } from "@/lib/types";

type Result = { ok: true } | { ok: false; error: string };

export async function login(_: unknown, formData: FormData): Promise<{ error?: string }> {
  if (!process.env.ADMIN_PASSWORD) return { error: "ADMIN_PASSWORD 환경변수가 설정되지 않았어요." };
  const pw = String(formData.get("password") ?? "");
  if (!checkPassword(pw)) {
    await new Promise((r) => setTimeout(r, 600));
    return { error: "비밀번호가 맞지 않아요." };
  }
  (await cookies()).set(ADMIN_COOKIE, adminToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  revalidatePath("/admin");
  return {};
}

export async function logout() {
  (await cookies()).delete(ADMIN_COOKIE);
  revalidatePath("/admin");
}

const STATUSES: OrderStatus[] = ["pending_payment", "paid", "reviewing", "posted", "ended", "cancelled"];

export interface OrderPatch {
  status?: OrderStatus;
  proof_photo_url?: string | null;
  online_post_url?: string | null;
  admin_note?: string | null;
}

export async function updateOrder(id: string, patch: OrderPatch): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "로그인이 만료됐어요. 새로고침 후 다시 로그인해주세요." };
  const update: Record<string, unknown> = {};
  if (patch.status !== undefined) {
    if (!STATUSES.includes(patch.status)) return { ok: false, error: "잘못된 상태값" };
    const { data: cur } = await db().from("orders").select("order_type, status").eq("id", id).maybeSingle();
    if (!cur) return { ok: false, error: "주문을 찾을 수 없어요." };
    // 기숙사 주문은 '심사 중'에서 내용 승인해야만 게시 가능
    if (cur.order_type === "dorm" && patch.status === "posted" && cur.status !== "reviewing" && cur.status !== "posted")
      return { ok: false, error: "기숙사 주문은 '심사 중'에서 광고 내용을 승인해야 게시할 수 있어요." };
    if (cur.order_type !== "dorm" && patch.status === "reviewing") return { ok: false, error: "심사 단계는 기숙사 주문에만 있어요." };
    update.status = patch.status;
  }
  if (patch.proof_photo_url !== undefined) {
    if (patch.proof_photo_url && !isOurStorageUrl(patch.proof_photo_url)) return { ok: false, error: "잘못된 이미지 주소" };
    update.proof_photo_url = patch.proof_photo_url;
  }
  if (patch.online_post_url !== undefined) {
    const u = (patch.online_post_url ?? "").trim();
    if (u && !/^https?:\/\//i.test(u)) return { ok: false, error: "게시 링크는 http(s)://로 시작해야 해요." };
    update.online_post_url = u || null;
  }
  if (patch.admin_note !== undefined) update.admin_note = (patch.admin_note ?? "").slice(0, 2000) || null;

  const { error } = await db().from("orders").update(update).eq("id", id);
  if (error) return { ok: false, error: error.message };
  // DB 트리거가 취소 시 bookings를 지우지만, 트리거가 없는 환경 대비 한 번 더
  if (update.status === "cancelled") await db().from("bookings").delete().eq("order_id", id);
  revalidatePath("/admin");
  return { ok: true };
}

export interface ZonePatch {
  name?: string;
  building?: string | null;
  tier?: "premium" | "standard";
  x_pct?: number;
  y_pct?: number;
  grid_cols?: number;
  grid_rows?: number;
  status?: "approved" | "pending";
  photo_url?: string | null;
  note?: string | null;
  submitted_by?: string | null;
}

function sanitizeZone(p: ZonePatch): Record<string, unknown> | string {
  const u: Record<string, unknown> = {};
  if (p.name !== undefined) {
    if (!p.name.trim()) return "구역 이름을 입력해주세요.";
    u.name = p.name.trim().slice(0, 60);
  }
  if (p.building !== undefined) u.building = p.building?.trim().slice(0, 60) || null;
  if (p.tier !== undefined) {
    if (!["premium", "standard"].includes(p.tier)) return "잘못된 등급";
    u.tier = p.tier;
  }
  for (const k of ["x_pct", "y_pct"] as const)
    if (p[k] !== undefined) {
      const n = Number(p[k]);
      if (!(n >= 0 && n <= 100)) return "좌표는 0~100 사이여야 해요.";
      u[k] = Math.round(n * 10) / 10;
    }
  for (const k of ["grid_cols", "grid_rows"] as const)
    if (p[k] !== undefined) {
      const n = Number(p[k]);
      if (!Number.isInteger(n) || n < 1 || n > 12) return "칸 수는 1~12 사이 정수여야 해요.";
      u[k] = n;
    }
  if (p.status !== undefined) {
    if (!["approved", "pending"].includes(p.status)) return "잘못된 상태";
    u.status = p.status;
  }
  if (p.photo_url !== undefined) {
    if (p.photo_url && !isOurStorageUrl(p.photo_url)) return "잘못된 사진 주소";
    u.photo_url = p.photo_url || null;
  }
  if (p.note !== undefined) u.note = p.note?.slice(0, 1000) || null;
  if (p.submitted_by !== undefined) u.submitted_by = p.submitted_by?.trim().slice(0, 60) || null;
  return u;
}

export async function updateZone(id: string, patch: ZonePatch): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "로그인이 만료됐어요." };
  const u = sanitizeZone(patch);
  if (typeof u === "string") return { ok: false, error: u };
  const { error } = await db().from("zones").update(u).eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin");
  revalidatePath("/map");
  revalidatePath("/");
  return { ok: true };
}

export async function createZone(patch: ZonePatch): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "로그인이 만료됐어요." };
  const u = sanitizeZone({ status: "approved", tier: "standard", grid_cols: 3, grid_rows: 2, x_pct: 50, y_pct: 50, ...patch });
  if (typeof u === "string") return { ok: false, error: u };
  if (!u.name) return { ok: false, error: "구역 이름을 입력해주세요." };
  const { error } = await db().from("zones").insert(u);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin");
  revalidatePath("/map");
  return { ok: true };
}

export async function deleteZone(id: string): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "로그인이 만료됐어요." };
  const { count } = await db().from("bookings").select("id", { count: "exact", head: true }).eq("zone_id", id);
  if (count) return { ok: false, error: "예약이 있는 구역은 삭제할 수 없어요. 대신 '대기'로 바꿔 숨기세요." };
  const { error } = await db().from("zones").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin");
  revalidatePath("/map");
  return { ok: true };
}
