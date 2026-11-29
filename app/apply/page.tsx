import type { Metadata } from "next";
import { getZonesWithAvail } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { bookableWeeks } from "@/lib/week";
import type { OrderType } from "@/lib/pricing";
import { NotConfigured } from "@/components/States";
import { ApplyForm, type DormPreview } from "./ApplyForm";
import { getDormState } from "@/lib/dorm-data";
import { roomLabel } from "@/lib/dorm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "신청하기" };

const TYPES: OrderType[] = ["cells", "package", "online_only", "subscription", "dorm"];

export default async function ApplyPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  if (!isSupabaseConfigured())
    return (
      <div className="container-x py-16">
        <NotConfigured />
      </div>
    );

  const zones = await getZonesWithAvail();
  const weeks = bookableWeeks();
  let type = (TYPES.includes(str("type") as OrderType) ? str("type") : "package") as OrderType;
  const zone = zones.find((z) => z.id === str("zone"));
  const week = weeks.some((w) => w.value === str("week")) ? str("week") : weeks[0].value;
  const cells = str("cells")
    .split(",")
    .filter(Boolean)
    .map(Number)
    .filter((n) => Number.isInteger(n) && zone && n >= 0 && n < zone.total);
  if (type === "cells" && (!zone || !cells.length)) type = "package";

  // 기숙사: 선택 미리보기 (실제 확정·가격은 서버 주문 생성에서 다시 계산)
  let dorm: DormPreview | null = null;
  if (type === "dorm") {
    const state = await getDormState(weeks.map((w) => w.value));
    const slots = Object.values(state.rooms).flat().flatMap((r) => [r.door, ...r.wardrobes]).filter((x) => !!x);
    const byId = new Map(slots.map((x) => [x!.id, x!]));
    const all = str("all") === "1";
    const floors = all ? [] : [...new Set(str("floors").split(",").map(Number).filter((n) => n >= 1 && n <= 10))];
    const labels: string[] = [];
    const problems: string[] = [];
    const doorsOn = (f?: number) => slots.filter((x) => x!.kind === "dorm_door" && x!.sellable && (f == null || x!.floor === f));
    if (all) labels.push(`덕고관 전체 방문 ${doorsOn().length}곳 (층 패키지 포함)`);
    for (const f of floors) {
      labels.push(`${f}층 전체 방문 ${doorsOn(f).length}곳`);
      if (doorsOn(f).some((d) => d!.taken[week])) problems.push(`${f}층에 이미 예약된 방문이 있어요.`);
    }
    let doors = 0, wardrobes = 0;
    const items = [...new Set(str("items").split(",").filter(Boolean))];
    for (const id of items) {
      const z = byId.get(id);
      if (!z) { problems.push("찾을 수 없는 자리가 있어요."); continue; }
      const covered = z.kind === "dorm_door" && (all || floors.includes(z.floor));
      if (covered) continue;
      labels.push(`${z.floor}층 ${roomLabel(z.floor, z.room_no)} ${z.kind === "wardrobe" ? `옷장 ${z.slot_no}번` : "방문"}`);
      if (!z.sellable) problems.push(`${z.floor}층 ${roomLabel(z.floor, z.room_no)}은(는) 지금 판매할 수 없어요.`);
      else if (z.taken[week]) problems.push(`${z.floor}층 ${roomLabel(z.floor, z.room_no)} 자리가 방금 예약됐어요.`);
      if (z.kind === "dorm_door") doors++; else wardrobes++;
    }
    dorm = { week, items, floors, all, labels, counts: { doors, wardrobes, floors: floors.length, all }, problems };
  }

  return (
    <div className="container-x py-8 md:py-12">
      <ApplyForm
        key={`${type}-${zone?.id ?? ""}-${week}-${cells.join(",")}`}
        initialType={type}
        zones={zones}
        weeks={weeks}
        initialZoneId={zone?.id ?? null}
        initialWeek={week}
        initialCells={[...new Set(cells)].sort((a, b) => a - b)}
        dorm={dorm}
      />
    </div>
  );
}
