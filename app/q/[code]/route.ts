import { NextResponse } from "next/server";
import { db, isSupabaseConfigured } from "@/lib/supabase/server";
import { CODE_RE, normalizeCode } from "@/lib/code";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const code = normalizeCode((await params).code);
  const fallback = new URL(`/orders/${code}`, req.url);
  if (!CODE_RE.test(code) || !isSupabaseConfigured()) return NextResponse.redirect(new URL("/", req.url), 302);

  const { data: order } = await db().from("orders").select("ad_url").eq("code", code).maybeSingle();
  if (!order) return NextResponse.redirect(new URL("/", req.url), 302);

  await db()
    .from("scans")
    .insert({ order_code: code, user_agent: (req.headers.get("user-agent") ?? "").slice(0, 300) });

  return NextResponse.redirect(order.ad_url ? order.ad_url : fallback, 302);
}
