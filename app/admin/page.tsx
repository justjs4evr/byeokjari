import type { Metadata } from "next";
import { isAdmin } from "@/lib/admin";
import { db, isSupabaseConfigured } from "@/lib/supabase/server";
import { kstTodayStartISO } from "@/lib/week";
import type { DormConsent, DormFloor, Lead, Order, Zone } from "@/lib/types";
import { loadDormZones, sellableMap } from "@/lib/dorm-data";
import { isDemo } from "@/lib/demo";
import { NotConfigured } from "@/components/States";
import { LoginForm } from "./LoginForm";
import { AdminDashboard, type AdminOrder } from "./AdminDashboard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "관리자", robots: { index: false } };

export default async function AdminPage() {
  if (!(await isAdmin())) return <LoginForm />;
  if (!isSupabaseConfigured())
    return (
      <div className="container-x py-16">
        <NotConfigured />
      </div>
    );

  const [orders, zones, leads, scansToday, scans] = await Promise.all([
    db().from("orders").select("*, bookings(cell_index, week_start, zone_id, zones(name, tier, kind))").order("created_at", { ascending: false }).limit(1000),
    db().from("zones").select("*").eq("kind", "board").order("status", { ascending: false }).order("created_at", { ascending: false }),
    db().from("leads").select("*").order("created_at", { ascending: false }).limit(500),
    db().from("scans").select("id", { count: "exact", head: true }).gte("created_at", kstTodayStartISO()),
    db().from("scans").select("order_code").limit(10000),
  ]);
  const err = orders.error || zones.error || leads.error;
  if (err) throw new Error(err.message);

  // 기숙사: 동의 철회 등으로 판매 불가가 된 자리에 걸린 진행 중 주문 → 철거 필요
  const dormZ = await loadDormZones();
  const sell = sellableMap(dormZ.floors, dormZ.zones);
  const { data: consents } = await db().from("dorm_consents").select("*").order("created_at", { ascending: false }).limit(500);

  const scanCounts: Record<string, number> = {};
  for (const s of scans.data ?? []) scanCounts[s.order_code] = (scanCounts[s.order_code] ?? 0) + 1;

  const os = (orders.data ?? []) as unknown as (Order & { bookings: AdminOrder["bookings"] })[];
  // 데모 주문은 매출·기부 집계에서 제외
  const real = os.filter((o) => !(o as Order & { is_demo?: boolean }).is_demo);
  const paid = real.filter((o) => ["paid", "reviewing", "posted", "ended"].includes(o.status)).reduce((a, o) => a + o.total_price, 0);
  const pending = real.filter((o) => o.status === "pending_payment").reduce((a, o) => a + o.total_price, 0);

  return (
    <AdminDashboard
      orders={os.map((o) => ({
        ...o,
        scans: scanCounts[o.code] ?? 0,
        needsRemoval:
          ["paid", "reviewing", "posted"].includes(o.status) &&
          (o.bookings as { zone_id?: string; zones?: { kind?: string } | null }[]).some((b) => b.zones?.kind && b.zones.kind !== "board" && b.zone_id && sell.get(b.zone_id) === false),
      }))}
      demo={{ on: await isDemo(), count: os.length - real.length }}
      dorm={{ floors: dormZ.floors as DormFloor[], consents: (consents ?? []) as DormConsent[], zones: dormZ.zones.map((z) => ({ ...z, sellable: sell.get(z.id) ?? false })) }}
      zones={(zones.data ?? []).map((z) => ({ ...z, x_pct: Number(z.x_pct), y_pct: Number(z.y_pct) })) as Zone[]}
      leads={(leads.data ?? []) as Lead[]}
      kpi={{
        total: real.filter((o) => o.status !== "cancelled").length,
        paid,
        pending,
        donation: paid,
        scansToday: scansToday.count ?? 0,
      }}
    />
  );
}
