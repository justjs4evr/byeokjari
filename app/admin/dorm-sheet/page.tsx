import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import { db } from "@/lib/supabase/server";
import { roomLabel } from "@/lib/dorm";
import { bookableWeeks, weekRange } from "@/lib/week";
import { PrintButton } from "./PrintButton";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "부착 작업표", robots: { index: false } };

type Row = {
  zone_id: string;
  zones: { kind: string; floor: number; room_no: number; slot_no: number | null } | null;
  orders: { code: string; status: string; ad_title: string; poster_url: string | null; order_type: string } | null;
};

export default async function DormSheet({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await isAdmin())) redirect("/admin");
  const sp = await searchParams;
  const weeks = bookableWeeks();
  const week = typeof sp.week === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? sp.week : weeks[0].value;

  const [{ data }, { data: floors }] = await Promise.all([
    db()
      .from("bookings")
      .select("zone_id, zones!inner(kind, floor, room_no, slot_no), orders!inner(code, status, ad_title, poster_url, order_type)")
      .eq("week_start", week)
      .in("zones.kind", ["dorm_door", "wardrobe"])
      .in("orders.status", ["reviewing", "posted", "paid"]),
    db().from("dorm_floors").select("floor, manager_name, manager_contact, gender").order("floor"),
  ]);
  const rows = ((data ?? []) as unknown as Row[]).filter((r) => r.zones && r.orders);
  const byFloor = new Map<number, Row[]>();
  for (const r of rows) {
    const f = r.zones!.floor;
    if (!byFloor.has(f)) byFloor.set(f, []);
    byFloor.get(f)!.push(r);
  }
  for (const list of byFloor.values())
    list.sort((a, b) => a.zones!.room_no - b.zones!.room_no || (a.zones!.slot_no ?? 0) - (b.zones!.slot_no ?? 0));

  return (
    <div className="mx-auto max-w-4xl bg-white px-6 py-8 print:max-w-none print:px-0 print:py-0">
      <style>{`@media print { header, footer, .no-print { display: none !important; } body { background: white; } .floor { break-after: page; } }`}</style>
      <div className="no-print mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black">덕고관 부착 작업표</h1>
          <p className="text-muted">{weekRange(week)} · 총 {rows.length}장 · 층마다 한 페이지로 인쇄돼요</p>
        </div>
        <PrintButton />
      </div>
      {rows.length === 0 && <p className="rounded-xl bg-paper p-8 text-center text-muted">이 주차에 붙일 기숙사 광고가 없어요.</p>}
      {[...byFloor.entries()].sort((a, b) => b[0] - a[0]).map(([f, list]) => {
        const info = (floors ?? []).find((x) => x.floor === f);
        return (
          <section key={f} className="floor mb-10">
            <div className="flex items-end justify-between border-b-2 border-ink pb-2">
              <h2 className="text-3xl font-black">{f}층 <span className="text-base font-bold text-muted">{info?.gender === "M" ? "남학생 층" : info?.gender === "F" ? "여학생 층" : ""}</span></h2>
              <p className="text-sm">담당: <b>{info?.manager_name || "미지정"}</b> {info?.manager_contact ?? ""} · {weekRange(week)} · {list.length}장</p>
            </div>
            <table className="mt-3 w-full text-sm">
              <thead className="text-left text-xs text-muted">
                <tr><th className="py-2">✓</th><th>호실</th><th>자리</th><th>주문번호</th><th>광고</th><th>상태</th><th className="w-24">포스터</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {list.map((r, i) => (
                  <tr key={i} className="align-middle">
                    <td className="py-2"><span className="inline-block h-4 w-4 border-2 border-ink" /></td>
                    <td className="font-black tnum">{roomLabel(f, r.zones!.room_no)}</td>
                    <td>{r.zones!.kind === "wardrobe" ? `옷장 ${r.zones!.slot_no}번` : "방문"}</td>
                    <td className="font-mono font-bold">{r.orders!.code}</td>
                    <td className="max-w-[220px] truncate">{r.orders!.ad_title}</td>
                    <td>{r.orders!.status === "posted" ? "게시" : r.orders!.status === "reviewing" ? <b className="text-danger">심사 전 — 붙이지 마세요</b> : "결제 완료"}</td>
                    <td className="py-1.5">
                      {r.orders!.poster_url ? (
                        /\.pdf($|\?)/i.test(r.orders!.poster_url) ? (
                          <span className="text-xs text-muted">PDF</span>
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={r.orders!.poster_url} alt="" className="h-16 w-12 border border-line object-cover" />
                        )
                      ) : (
                        <span className="text-xs text-muted">없음</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        );
      })}
    </div>
  );
}
