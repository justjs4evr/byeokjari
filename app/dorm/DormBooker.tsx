"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRight, Check, Layers, Building2, Info } from "lucide-react";
import { calcPrice, PRICES, won } from "@/lib/pricing";
import { roomLabel, TEACHER_ROOM, WARDROBE_SLOTS } from "@/lib/dorm";
import { weekRange } from "@/lib/week";
import type { DormRoom, DormSlot, DormState } from "@/lib/dorm-data";

interface Props {
  state: DormState;
  weeks: { value: string; label: string }[];
  initialFloor: number;
}

export function DormBooker({ state, weeks, initialFloor }: Props) {
  const router = useRouter();
  const [floor, setFloor] = useState(initialFloor);
  const [week, setWeek] = useState(weeks[0].value);
  const [items, setItems] = useState<string[]>([]);
  const [floorPkgs, setFloorPkgs] = useState<number[]>([]);
  const [all, setAll] = useState(false);
  const [going, setGoing] = useState(false);

  const allSlots = useMemo(() => Object.values(state.rooms).flat().flatMap((r) => [r.door, ...r.wardrobes].filter(Boolean) as DormSlot[]), [state]);
  const slotById = useMemo(() => new Map(allSlots.map((s) => [s.id, s])), [allSlots]);
  const free = (s: DormSlot | null | undefined) => !!s && s.sellable && !s.taken[week];
  const doorsOf = (f: number) => (state.rooms[f] ?? []).map((r) => r.door).filter((d): d is DormSlot => !!d && d.sellable);
  const pkgOk = (doors: DormSlot[]) => doors.length > 0 && doors.every((d) => !d.taken[week]);
  const allDoors = useMemo(() => allSlots.filter((s) => s.kind === "dorm_door" && s.sellable), [allSlots]);

  const covered = (s: DormSlot) => s.kind === "dorm_door" && s.sellable && (all || floorPkgs.includes(s.floor));
  const selected = (s: DormSlot) => covered(s) || items.includes(s.id);

  const indivDoors = items.filter((id) => slotById.get(id)?.kind === "dorm_door" && !covered(slotById.get(id)!)).length;
  const indivWard = items.filter((id) => slotById.get(id)?.kind === "wardrobe").length;
  const price = calcPrice({ type: "dorm", dorm: { doors: indivDoors, wardrobes: indivWard, floors: all ? 0 : floorPkgs.length, all } });
  const nothing = !all && !floorPkgs.length && !items.length;

  const reset = () => {
    setItems([]);
    setFloorPkgs([]);
    setAll(false);
  };
  const toggle = (s: DormSlot) => {
    if (!free(s) || covered(s)) return;
    setItems((x) => (x.includes(s.id) ? x.filter((i) => i !== s.id) : [...x, s.id]));
  };
  const toggleFloorPkg = () => {
    setFloorPkgs((x) => (x.includes(floor) ? x.filter((f) => f !== floor) : [...x, floor]));
    setItems((x) => x.filter((id) => !(slotById.get(id)?.kind === "dorm_door" && slotById.get(id)?.floor === floor)));
  };
  const toggleAll = () => {
    setAll((v) => !v);
    setFloorPkgs([]);
    setItems((x) => x.filter((id) => slotById.get(id)?.kind !== "dorm_door"));
  };
  const go = () => {
    setGoing(true);
    const q = new URLSearchParams({ type: "dorm", week });
    if (items.length) q.set("items", items.filter((id) => !covered(slotById.get(id)!)).join(","));
    if (!all && floorPkgs.length) q.set("floors", floorPkgs.join(","));
    if (all) q.set("all", "1");
    router.push(`/apply?${q.toString()}`);
  };

  const info = state.floors.find((f) => f.floor === floor);
  const rooms = state.rooms[floor] ?? [];
  const half = Math.ceil(rooms.length / 2);
  const floorOpen = !!info?.approved && (info.sellableDoors + info.sellableWardrobes > 0);
  const floorDoors = doorsOf(floor);

  const summary: string[] = [];
  if (all) summary.push(`덕고관 전체 방문 ${allDoors.length}곳`);
  for (const f of floorPkgs) if (!all) summary.push(`${f}층 전체 방문 ${doorsOf(f).length}곳`);
  for (const id of items) {
    const s = slotById.get(id);
    if (!s || covered(s)) continue;
    summary.push(`${s.floor}층 ${roomLabel(s.floor, s.room_no)} ${s.kind === "wardrobe" ? `옷장 ${s.slot_no}번` : "방문"}`);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[132px_1fr_340px]">
      {/* 층 선택기 */}
      <nav aria-label="층 선택" className="lg:sticky lg:top-24 lg:self-start">
        <p className="mb-2 hidden text-xs font-bold text-muted lg:block">덕고관 층</p>
        <ol className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
          {[...state.floors].sort((a, b) => b.floor - a.floor).map((f) => {
            const open = f.approved && f.sellableDoors + f.sellableWardrobes > 0;
            const cur = f.floor === floor;
            return (
              <li key={f.floor} className="shrink-0">
                <button
                  onClick={() => setFloor(f.floor)}
                  aria-current={cur ? "true" : undefined}
                  className={`flex w-full min-w-[84px] items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-accent ${
                    cur ? "border-ink bg-ink text-paper" : open ? "border-line bg-white hover:border-ink" : "border-dashed border-line bg-paper text-muted hover:border-ink/40"
                  }`}
                >
                  <span className="tnum">{f.floor}층</span>
                  {open ? (
                    <span className={`text-[11px] tnum ${cur ? "text-accent" : "text-accent"}`}>{f.sellableDoors + f.sellableWardrobes}</span>
                  ) : (
                    <span className="text-[10px] font-semibold">준비 중</span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
        <p className="mt-3 hidden text-[11px] leading-relaxed text-muted lg:block">11층 면학실 · 12층 식당 · 4·10층 공동강의실은 광고 대상이 아니에요.</p>
      </nav>

      {/* 평면 스키마 */}
      <section className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="주차" className="flex rounded-lg bg-paper-2 p-1">
            {weeks.map((w) => (
              <button
                key={w.value}
                role="tab"
                aria-selected={week === w.value}
                onClick={() => {
                  setWeek(w.value);
                  reset();
                }}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-accent ${
                  week === w.value ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
                }`}
              >
                {w.label} <span className="font-medium text-muted tnum">{weekRange(w.value)}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={toggleFloorPkg}
              disabled={all || !floorOpen || !pkgOk(floorDoors)}
              aria-pressed={floorPkgs.includes(floor)}
              className={`btn btn-sm ${floorPkgs.includes(floor) ? "btn-primary" : "btn-ghost"}`}
            >
              <Layers size={15} /> {floor}층 패키지 {won(PRICES.dorm_floor)}
            </button>
            <button onClick={toggleAll} disabled={!pkgOk(allDoors)} aria-pressed={all} className={`btn btn-sm ${all ? "btn-primary" : "btn-ghost"}`}>
              <Building2 size={15} /> 전체 방문 {won(PRICES.dorm_all)}
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-line bg-white p-4 sm:p-5">
          <div className="mb-3 flex items-baseline justify-between">
            <p className="text-lg font-black">
              덕고관 {floor}층 {info?.gender && <span className="ml-1 text-sm font-bold text-muted">({info.gender === "M" ? "남학생" : "여학생"} 층)</span>}
            </p>
            {!floorOpen && <span className="chip bg-paper-2 text-muted">준비 중 · 동의를 모으고 있어요</span>}
          </div>
          <div className="overflow-x-auto">
            <div className="min-w-[560px]">
              <RoomRow rooms={rooms.slice(0, half)} side="top" week={week} free={free} selected={selected} covered={covered} toggle={toggle} />
              <div className="my-1.5 flex h-9 items-center justify-center rounded-md bg-paper-2 text-xs font-bold tracking-[0.3em] text-muted">복 도</div>
              <RoomRow rooms={rooms.slice(half)} side="bottom" week={week} free={free} selected={selected} covered={covered} toggle={toggle} />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-semibold text-muted">
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm border-2 border-accent bg-white" />판매 가능</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-accent" />선택</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-line" />예약됨</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm border border-dashed border-muted" />동의 없음</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-5 rounded-sm bg-[repeating-linear-gradient(45deg,#e2dbcd_0_3px,transparent_3px_6px)]" />지도교사실</span>
          </div>
        </div>
        <p className="mt-3 flex items-start gap-1.5 text-xs text-muted">
          <Info size={14} className="mt-px shrink-0" /> 남녀 거주층이 나뉘어 있어 이성 층 출입이 금지돼요. 부착·철거는 그 층 담당자가 해요. 방문 = A4 1장, 옷장 = 옷장 문 바깥쪽 A4 1장.
        </p>
      </section>

      {/* 요약 */}
      <aside className="hidden lg:block">
        <div className="card sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto p-5">
          <p className="text-sm font-bold text-muted">주문 요약</p>
          <p className="mt-1 text-sm text-muted">{weeks.find((w) => w.value === week)?.label} · {weekRange(week)}</p>
          <div className="mt-4 border-t border-dashed border-line pt-3">
            {summary.length ? (
              <ul className="max-h-48 space-y-1 overflow-y-auto text-sm">
                {summary.map((l) => (
                  <li key={l} className="flex items-center gap-1.5"><Check size={13} className="shrink-0 text-accent" strokeWidth={3} />{l}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">평면도에서 방문·옷장을 누르거나 패키지를 고르세요.</p>
            )}
          </div>
          <ul className="mt-4 space-y-1.5 text-sm">
            {price.lines.map((l) => (
              <li key={l.label} className="flex justify-between"><span className="text-ink-2">{l.label}</span><span className="font-semibold tnum">{won(l.amount)}</span></li>
            ))}
          </ul>
          <div className="mt-4 flex items-baseline justify-between border-t border-dashed border-line pt-3">
            <span className="font-bold">합계</span>
            <span className="text-3xl font-black tnum">{won(price.total)}</span>
          </div>
          <button onClick={go} disabled={nothing || going} className="btn btn-primary mt-4 w-full py-3.5">
            {going ? "이동 중…" : "이 자리로 신청"} <ArrowRight size={16} />
          </button>
          <p className="mt-3 text-xs text-muted">인쇄·부착·철거·QR 리포트 포함 · 결제 후 운영진이 광고 내용을 심사한 뒤 붙여요.</p>
        </div>
      </aside>

      {/* 모바일 하단 바 */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-muted">{summary.length ? `${summary.length}건 선택` : "자리를 선택하세요"}</p>
            <p className="text-xl font-black tnum">{won(price.total)}</p>
          </div>
          <button onClick={go} disabled={nothing || going} className="btn btn-primary">신청</button>
        </div>
      </div>
      <div className="h-16 lg:hidden" />
    </div>
  );
}

function RoomRow({
  rooms,
  side,
  week,
  free,
  selected,
  covered,
  toggle,
}: {
  rooms: DormRoom[];
  side: "top" | "bottom";
  week: string;
  free: (s: DormSlot | null | undefined) => boolean;
  selected: (s: DormSlot) => boolean;
  covered: (s: DormSlot) => boolean;
  toggle: (s: DormSlot) => void;
}) {
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.max(rooms.length, 1)}, minmax(0, 1fr))` }}>
      {rooms.map((r) => {
        const door = r.door ? <Slot s={r.door} big week={week} free={free} selected={selected} covered={covered} toggle={toggle} label={`${roomLabel(r.floor, r.room_no)} 방문`} /> : null;
        if (r.room_no === TEACHER_ROOM)
          return (
            <div key={r.room_no} className={`flex min-h-[112px] flex-col items-center justify-center rounded-md border border-line bg-[repeating-linear-gradient(45deg,#efeadf_0_6px,transparent_6px_12px)] p-2 text-center ${side === "top" ? "" : ""}`}>
              <span className="text-xs font-black text-muted tnum">{roomLabel(r.floor, r.room_no)}</span>
              <span className="mt-1 text-[11px] font-bold text-muted">지도교사실</span>
            </div>
          );
        return (
          <div key={r.room_no} className={`flex min-h-[112px] flex-col justify-between rounded-md border border-line bg-paper p-2 ${side === "top" ? "" : "flex-col-reverse"}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-black tnum">{roomLabel(r.floor, r.room_no)}</span>
              <span className="text-[10px] font-semibold text-muted tnum" title="방문 동의">{r.doorConsents}/6</span>
            </div>
            <div className="my-1.5 grid grid-cols-6 gap-0.5" aria-label="옷장 6칸">
              {WARDROBE_SLOTS.map((n) => {
                const w = r.wardrobes.find((x) => x.slot_no === n);
                return w ? (
                  <Slot key={n} s={w} week={week} free={free} selected={selected} covered={covered} toggle={toggle} label={`${roomLabel(r.floor, r.room_no)} 옷장 ${n}번`} text={String(n)} />
                ) : (
                  <span key={n} className="h-5 rounded-[2px] border border-dashed border-line" />
                );
              })}
            </div>
            <div className={`flex ${side === "top" ? "justify-center" : "justify-center"}`}>{door}</div>
          </div>
        );
      })}
    </div>
  );
}

function Slot({
  s,
  big,
  week,
  free,
  selected,
  covered,
  toggle,
  label,
  text,
}: {
  s: DormSlot;
  big?: boolean;
  week: string;
  free: (s: DormSlot | null | undefined) => boolean;
  selected: (s: DormSlot) => boolean;
  covered: (s: DormSlot) => boolean;
  toggle: (s: DormSlot) => void;
  label: string;
  text?: string;
}) {
  const taken = s.taken[week];
  const sel = selected(s) && !taken;
  const can = free(s);
  const cls = taken
    ? "bg-line text-muted border-transparent cursor-not-allowed"
    : sel
    ? "bg-accent text-white border-accent"
    : can
    ? "bg-white border-2 border-accent text-accent-dark hover:bg-accent-soft"
    : "border border-dashed border-muted/50 text-muted/60 cursor-not-allowed";
  return (
    <button
      type="button"
      disabled={!can || covered(s)}
      onClick={() => toggle(s)}
      aria-pressed={sel}
      aria-label={`${label}${taken ? " 예약됨" : !can ? " 판매 불가" : sel ? " 선택됨" : ""}`}
      title={`${label}${taken ? " · 예약됨" : !can ? (s.consent === "revoked" ? " · 동의 철회" : " · 동의 없음") : ""}`}
      className={`grid place-items-center rounded-[3px] text-[10px] font-black transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink ${
        big ? "h-6 w-full max-w-[64px] text-[10px]" : "h-5"
      } ${cls} ${covered(s) && !taken ? "opacity-90" : ""}`}
    >
      {big ? (sel ? <Check size={12} strokeWidth={3} /> : "방문") : text}
    </button>
  );
}
