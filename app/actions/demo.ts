"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/admin";
import { DEMO_COOKIE, DEMO_UI_COOKIE, isDemo } from "@/lib/demo";
import { db } from "@/lib/supabase/server";
import { CODE_RE } from "@/lib/code";

type Result = { ok: true; message?: string } | { ok: false; error: string };

export async function setDemoMode(on: boolean): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "관리자 로그인 후에 켤 수 있어요." };
  const c = await cookies();
  if (on) {
    const opts = { sameSite: "lax" as const, path: "/", maxAge: 60 * 60 * 12, secure: process.env.NODE_ENV === "production" };
    c.set(DEMO_COOKIE, "1", { ...opts, httpOnly: true });
    c.set(DEMO_UI_COOKIE, "1", opts);
  } else {
    c.delete(DEMO_COOKIE);
    c.delete(DEMO_UI_COOKIE);
  }
  revalidatePath("/", "layout");
  return { ok: true, message: on ? "데모 모드를 켰어요. 이 브라우저에서 신청하면 결제 없이 바로 완료돼요." : "데모 모드를 껐어요." };
}

/** 데모 모드에서 결제 대기 주문을 결제 완료로 (기숙사는 심사 중) */
export async function demoPay(code: string): Promise<Result> {
  if (!(await isDemo())) return { ok: false, error: "데모 모드가 꺼져 있어요." };
  if (!CODE_RE.test(code)) return { ok: false, error: "잘못된 주문번호" };
  const { data: o } = await db().from("orders").select("id, status, order_type, admin_note").eq("code", code).maybeSingle();
  if (!o) return { ok: false, error: "주문을 찾을 수 없어요." };
  if (o.status !== "pending_payment") return { ok: false, error: "결제 대기 주문이 아니에요." };
  const stamp = new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
  await db()
    .from("orders")
    .update({
      status: o.order_type === "dorm" ? "reviewing" : "paid",
      is_demo: true,
      admin_note: [o.admin_note, `[${stamp}] [데모] 결제 없이 결제 완료 처리`].filter(Boolean).join("\n"),
    })
    .eq("id", o.id);
  revalidatePath(`/orders/${code}`);
  revalidatePath("/admin");
  return { ok: true };
}

export async function clearDemoOrders(): Promise<Result> {
  if (!(await isAdmin())) return { ok: false, error: "로그인이 만료됐어요." };
  const { data, error } = await db().from("orders").delete().eq("is_demo", true).select("id");
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin");
  revalidatePath("/map");
  revalidatePath("/dorm");
  return { ok: true, message: `데모 주문 ${data?.length ?? 0}건을 지우고 칸을 풀었어요.` };
}
