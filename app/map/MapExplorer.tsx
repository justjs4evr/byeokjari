"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Box, ImageOff, Map as MapIcon, MapPin, Mountain, X } from "lucide-react";
import { CampusMap } from "@/components/CampusMap";
import { AerialView } from "@/components/AerialView";
import { BUILDINGS, buildingOfZone } from "@/data/buildings";
import { EmptyState } from "@/components/States";
import { remaining } from "@/lib/avail";
import { PRICES, TIER_LABEL, won } from "@/lib/pricing";
import type { ZoneWithAvail } from "@/lib/types";

type Filter = "all" | "premium" | "standard";
type View = "2d" | "3d" | "aerial";

// 3D 번들(three/r3f/drei)은 3D 토글을 눌렀을 때만 받는다
const CampusScene = dynamic(() => import("@/components/map3d/CampusScene"), {
  ssr: false,
  loading: () => (
    <div className="grid aspect-[10/7] w-full place-items-center rounded-2xl border border-line bg-paper-2 text-sm font-semibold text-muted">3D 지도를 불러오는 중…</div>
  ),
});
const SHOW_AERIAL = process.env.NEXT_PUBLIC_SHOW_AERIAL === "true";

function canUse3D() {
  if (typeof window === "undefined" || window.innerWidth < 768) return false;
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function MapExplorer({ zones, weeks, initialView = "2d" }: { zones: ZoneWithAvail[]; weeks: { value: string; label: string }[]; initialView?: View }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setViewState] = useState<View>("2d");
  const [can3D, setCan3D] = useState(false);
  const [buildingFilter, setBuildingFilter] = useState<string | null>(null);
  useEffect(() => {
    const ok = canUse3D();
    setCan3D(ok); // eslint-disable-line react-hooks/set-state-in-effect
    if (initialView === "3d" && ok) setViewState("3d");
    else if (initialView === "aerial" && SHOW_AERIAL) setViewState("aerial");
  }, [initialView]);
  const setView = (v: View) => {
    setViewState(v);
    // URL 공유용 (?view=3d), 페이지 재요청 없이 갱신
    const u = new URL(window.location.href);
    if (v === "2d") u.searchParams.delete("view");
    else u.searchParams.set("view", v);
    window.history.replaceState(null, "", u.toString());
  };
  const [selectedId, setSelectedId] = useState<string | null>(zones[0]?.id ?? null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const w0 = weeks[0].value;

  const visible = useMemo(
    () => zones.filter((z) => (filter === "all" || z.tier === filter) && (!buildingFilter || buildingOfZone(z.building)?.id === buildingFilter)),
    [zones, filter, buildingFilter],
  );
  const filterName = BUILDINGS.find((b) => b.id === buildingFilter)?.name;
  const selected = zones.find((z) => z.id === selectedId) ?? null;
  const num = (id: string) => zones.findIndex((z) => z.id === id) + 1;

  const select = (id: string) => {
    setSelectedId(id);
    setSheetOpen(true);
  };

  if (!zones.length)
    return <EmptyState title="아직 등록된 광고 구역이 없어요" message="좋은 자리를 알고 있다면 제보해주세요." action={<Link href="/submit-zone" className="btn btn-ink">구역 제보하기</Link>} />;

  return (
    <div className="grid gap-6 lg:grid-cols-[65fr_35fr] lg:items-start">
      <div className="lg:sticky lg:top-24">
        {(can3D || SHOW_AERIAL) && (
          <div className="mb-2 flex items-center justify-between gap-2">
            <div role="tablist" aria-label="지도 보기 방식" className="flex rounded-lg bg-paper-2 p-1">
              {([
                ["2d", "2D 지도", MapIcon, true],
                ["3d", "3D 보기", Box, can3D],
                ["aerial", "항공사진", Mountain, SHOW_AERIAL],
              ] as const)
                .filter(([, , , on]) => on)
                .map(([k, l, Icon]) => (
                  <button
                    key={k}
                    role="tab"
                    aria-selected={view === k}
                    onClick={() => setView(k)}
                    className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-accent ${
                      view === k ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
                    }`}
                  >
                    <Icon size={15} /> {l}
                  </button>
                ))}
            </div>
            {filterName && (
              <button onClick={() => setBuildingFilter(null)} className="chip bg-ink text-paper hover:bg-ink-2 focus-visible:outline-2 focus-visible:outline-accent">
                {filterName} 구역만 <X size={12} />
              </button>
            )}
          </div>
        )}
        {view === "3d" && can3D ? (
          <CampusScene
            pins={visible.map((z) => ({ id: z.id, n: num(z.id), name: z.name, x_pct: z.x_pct, y_pct: z.y_pct, tier: z.tier, soldOut: remaining(z, w0) === 0, buildingId: buildingOfZone(z.building)?.id }))}
            selectedId={selectedId}
            highlightedId={hoverId}
            buildingFilter={buildingFilter}
            onSelect={select}
            onHover={setHoverId}
            onBuildingClick={setBuildingFilter}
            dormFloorLink
          />
        ) : view === "aerial" && SHOW_AERIAL ? (
          <AerialView zones={visible.map((z) => ({ id: z.id, n: num(z.id), name: z.name, tier: z.tier, soldOut: remaining(z, w0) === 0 }))} selectedId={selectedId} highlightedId={hoverId} onSelect={select} onHover={setHoverId} />
        ) : (
          <CampusMap
            pins={visible.map((z) => ({ id: z.id, n: num(z.id), name: z.name, x_pct: z.x_pct, y_pct: z.y_pct, tier: z.tier, soldOut: remaining(z, w0) === 0 }))}
            selectedId={selectedId}
            highlightedId={hoverId}
            onSelect={select}
            onHover={setHoverId}
          />
        )}
        <div className="mt-3 flex flex-wrap gap-4 text-xs font-semibold text-muted">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-accent" />프리미엄</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-ink-2" />일반</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-ink/25" />이번 주 마감</span>
        </div>
      </div>

      <aside className="lg:sticky lg:top-24 lg:flex lg:h-[calc(100vh-12rem)] lg:min-h-[460px] lg:flex-col">
        <div className="card flex min-h-0 flex-col overflow-hidden lg:flex-1">
          <div className="flex items-center justify-between gap-2 border-b border-line p-3">
            <div role="tablist" aria-label="등급 필터" className="flex rounded-lg bg-paper-2 p-1">
              {(["all", "premium", "standard"] as Filter[]).map((f) => (
                <button
                  key={f}
                  role="tab"
                  aria-selected={filter === f}
                  onClick={() => setFilter(f)}
                  className={`rounded-md px-3 py-1.5 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-accent ${
                    filter === f ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
                  }`}
                >
                  {f === "all" ? "전체" : TIER_LABEL[f]}
                </button>
              ))}
            </div>
            <span className="pr-1 text-xs font-semibold text-muted">{visible.length}곳</span>
          </div>
          <ul className="min-h-0 divide-y divide-line overflow-y-auto lg:flex-1">
            {visible.map((z) => {
              const left = remaining(z, w0);
              const active = z.id === selectedId;
              return (
                <li key={z.id}>
                  <button
                    onClick={() => select(z.id)}
                    onMouseEnter={() => setHoverId(z.id)}
                    onMouseLeave={() => setHoverId(null)}
                    className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-paper focus-visible:bg-paper focus-visible:outline-none ${
                      active ? "bg-accent-soft/60" : ""
                    }`}
                  >
                    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-black text-white tnum ${z.tier === "premium" ? "bg-accent" : "bg-ink-2"} ${left === 0 ? "opacity-40" : ""}`}>{num(z.id)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{z.name}</span>
                      <span className="block text-xs text-muted">
                        {z.building} · {TIER_LABEL[z.tier]} {won(PRICES[z.tier])}/칸
                      </span>
                    </span>
                    {left === 0 ? (
                      <span className="chip bg-paper-2 text-muted">마감</span>
                    ) : (
                      <span className="text-sm font-bold tnum">
                        <span className="text-accent">{left}</span>
                        <span className="text-muted">/{z.total}</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="hidden shrink-0 border-t border-line lg:block">
            {selected ? <ZoneDetail zone={selected} weeks={weeks} /> : <p className="p-6 text-sm text-muted">구역을 선택하세요.</p>}
          </div>
        </div>
      </aside>

      {/* 모바일 하단 시트 */}
      {selected && sheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={selected.name}>
          <button className="absolute inset-0 bg-ink/40" aria-label="닫기" onClick={() => setSheetOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl">
            <div className="sticky top-0 flex justify-center bg-white pt-3">
              <span className="h-1.5 w-10 rounded-full bg-line" />
            </div>
            <button
              onClick={() => setSheetOpen(false)}
              className="absolute right-3 top-3 rounded-full p-2 hover:bg-paper-2 focus-visible:outline-2 focus-visible:outline-accent"
              aria-label="닫기"
            >
              <X size={20} />
            </button>
            <ZoneDetail zone={selected} weeks={weeks} />
          </div>
        </div>
      )}
    </div>
  );
}

function ZoneDetail({ zone, weeks }: { zone: ZoneWithAvail; weeks: { value: string; label: string }[] }) {
  const w0 = weeks[0].value;
  const left = remaining(zone, w0);
  return (
    <div className="p-4">
      <div className="flex gap-4">
        <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-paper-2">
          {zone.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={zone.photo_url} alt={`${zone.name} 사진`} className="h-full w-full object-cover" />
          ) : (
            <div className="grid h-full w-full place-items-center text-muted">
              <ImageOff size={22} />
            </div>
          )}
        </div>
        <div className="min-w-0">
          <span className={`chip ${zone.tier === "premium" ? "bg-accent text-white" : "bg-paper-2 text-ink-2"}`}>{TIER_LABEL[zone.tier]}</span>
          <p className="mt-1.5 text-lg font-black leading-tight">{zone.name}</p>
          <p className="mt-0.5 flex items-center gap-1 text-sm text-muted">
            <MapPin size={13} /> {zone.building}
          </p>
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-1.5 text-center">
        {weeks.map((w) => (
          <div key={w.value} className="rounded-lg bg-paper px-2 py-2">
            <dt className="text-[11px] font-bold text-muted">{w.label} 남은 칸</dt>
            <dd className="text-lg font-black tnum">
              {remaining(zone, w.value)}
              <span className="text-xs text-muted">/{zone.total}</span>
            </dd>
          </div>
        ))}
        <div className="rounded-lg bg-paper px-2 py-2">
          <dt className="text-[11px] font-bold text-muted">칸당 가격</dt>
          <dd className="text-lg font-black tnum">{won(PRICES[zone.tier])}</dd>
        </div>
      </dl>
      {zone.submitted_by && <p className="mt-3 text-xs text-muted">이 구역은 {zone.submitted_by} 님이 제보해주셨어요.</p>}
      <Link href={`/zones/${zone.id}${left === 0 ? `?week=${weeks[1].value}` : ""}`} className="btn btn-primary mt-3 w-full">
        {left === 0 ? "이번 주 마감 · 다음 주 칸 고르기" : "칸 고르기"} <ArrowRight size={16} />
      </Link>
    </div>
  );
}
