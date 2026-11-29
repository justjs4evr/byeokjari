"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Check, Lock } from "lucide-react";
import { calcPrice, TIER_LABEL, won } from "@/lib/pricing";
import { weekRange } from "@/lib/week";
import type { ZoneWithAvail } from "@/lib/types";

export function ZoneBooker({
  zone,
  weeks,
  initialWeek,
  children,
}: {
  zone: ZoneWithAvail;
  weeks: { value: string; label: string }[];
  initialWeek: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [week, setWeek] = useState(initialWeek);
  const [sel, setSel] = useState<number[]>([]);
  const [going, setGoing] = useState(false);
  const taken = new Set(zone.taken[week] ?? []);
  const { total } = calcPrice({ type: "cells", cellTiers: sel.map(() => zone.tier) });

  const toggle = (i: number) => setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i].sort((a, b) => a - b)));
  const go = () => {
    setGoing(true);
    router.push(`/apply?type=cells&zone=${zone.id}&week=${week}&cells=${sel.join(",")}`);
  };

  return (
    <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_360px] lg:gap-10">
      <div>
        {children}

        <section className="mt-10">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h2 className="text-xl font-black">칸 고르기</h2>
            <div role="tablist" aria-label="주차" className="flex rounded-lg bg-paper-2 p-1">
              {weeks.map((w) => (
                <button
                  key={w.value}
                  role="tab"
                  aria-selected={week === w.value}
                  onClick={() => {
                    setWeek(w.value);
                    setSel([]);
                  }}
                  className={`whitespace-nowrap rounded-md px-3 py-2 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-accent ${
                    week === w.value ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
                  }`}
                >
                  {w.label} <span className="font-medium text-muted tnum">{weekRange(w.value)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 w-fit max-w-full rounded-2xl border-[6px] border-[#c9b89a] bg-[#d9c9a8] p-3 shadow-inner sm:p-4">
            <div className="grid gap-2 sm:gap-2.5" style={{ gridTemplateColumns: `repeat(${zone.grid_cols}, minmax(0, 76px))` }}>
              {Array.from({ length: zone.total }).map((_, i) => {
                const isTaken = taken.has(i);
                const isSel = sel.includes(i);
                return (
                  <button
                    key={i}
                    disabled={isTaken}
                    onClick={() => toggle(i)}
                    aria-pressed={isSel}
                    aria-label={`${i + 1}번 칸${isTaken ? " 예약됨" : isSel ? " 선택됨" : ""}`}
                    className={`relative flex aspect-[210/297] flex-col items-center justify-center rounded-[3px] text-sm font-black shadow transition focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                      isTaken
                        ? "cursor-not-allowed bg-[#ece6d9] text-muted/60"
                        : isSel
                        ? "-translate-y-0.5 bg-accent text-white shadow-lg"
                        : "bg-white text-ink hover:-translate-y-0.5 hover:shadow-md"
                    }`}
                  >
                    <span className="absolute left-1/2 top-1 h-2 w-6 -translate-x-1/2 rounded-sm bg-white/60 shadow-sm" />
                    {isTaken ? <Lock size={16} /> : isSel ? <Check size={20} strokeWidth={3} /> : <span className="tnum">{i + 1}</span>}
                    <span className="mt-1 text-[10px] font-bold opacity-80">{isTaken ? "예약됨" : isSel ? "선택" : "가능"}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-xs font-semibold text-muted">
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm border border-line bg-white" />예약 가능</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-accent" />선택</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-[#ece6d9]" />예약됨</span>
          </div>
          {taken.size === zone.total && (
            <p className="mt-4 rounded-lg bg-accent-soft px-4 py-3 text-sm font-semibold text-accent-dark">
              이 주차는 모든 칸이 마감됐어요. 다른 주차나 다른 구역을 확인해보세요.
            </p>
          )}
        </section>
      </div>

      {/* 데스크톱 sticky 요약 */}
      <aside className="hidden lg:block">
        <div className="card sticky top-24 p-6">
          <p className="text-sm font-bold text-muted">주문 요약</p>
          <p className="mt-2 text-lg font-black">{zone.name}</p>
          <p className="text-sm text-muted">{weeks.find((w) => w.value === week)?.label} · {weekRange(week)}</p>
          <div className="mt-5 border-t border-dashed border-line pt-4">
            {sel.length ? (
              <>
                <p className="text-sm text-ink-2">
                  선택한 칸 <b className="tnum">{sel.map((i) => i + 1).join(", ")}</b>번
                </p>
                <p className="mt-1 text-sm text-muted tnum">
                  {TIER_LABEL[zone.tier]} {won(calcPrice({ type: "cells", cellTiers: [zone.tier] }).total)} × {sel.length}칸
                </p>
              </>
            ) : (
              <p className="text-sm text-muted">왼쪽 게시판에서 칸을 눌러 선택하세요.</p>
            )}
          </div>
          <div className="mt-5 flex items-baseline justify-between">
            <span className="font-bold">합계</span>
            <span className="text-3xl font-black tnum">{won(total)}</span>
          </div>
          <button onClick={go} disabled={!sel.length || going} className="btn btn-primary mt-5 w-full py-4">
            {going ? "이동 중…" : "이 칸으로 신청"} <ArrowRight size={16} />
          </button>
          <p className="mt-3 text-center text-xs text-muted">다음 단계에서 포스터를 올리고 온라인 게시도 추가할 수 있어요.</p>
        </div>
      </aside>

      {/* 모바일 하단 바 */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-muted">{sel.length ? `${sel.length}칸 선택 · ${sel.map((i) => i + 1).join(", ")}번` : "칸을 선택하세요"}</p>
            <p className="text-xl font-black tnum">{won(total)}</p>
          </div>
          <button onClick={go} disabled={!sel.length || going} className="btn btn-primary">
            {going ? "이동 중…" : "이 칸으로 신청"}
          </button>
        </div>
      </div>
      <div className="h-16 lg:hidden" />
    </div>
  );
}
