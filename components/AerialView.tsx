"use client";
// 항공사진 모드 — NEXT_PUBLIC_SHOW_AERIAL=true 일 때만 노출. 학교 허락을 받은 public/aerial.jpg 를 배경으로 쓴다.
import { useRef, useState } from "react";
import { AERIAL_PINS } from "@/data/aerial-pins";

interface Z {
  id: string;
  n: number;
  name: string;
  tier: "premium" | "standard";
  soldOut?: boolean;
}

export function AerialView({
  zones,
  selectedId,
  highlightedId,
  onSelect,
  onHover,
}: {
  zones: Z[];
  selectedId: string | null;
  highlightedId: string | null;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [failed, setFailed] = useState(false);
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const placed = zones.filter((z) => AERIAL_PINS[z.name]);

  return (
    <div
      ref={ref}
      className="relative aspect-[10/7] w-full overflow-hidden rounded-2xl border border-line bg-ink [perspective:900px]"
      onMouseMove={(e) => {
        if (reduced || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        setTilt({ x: ((e.clientY - r.top) / r.height - 0.5) * -4, y: ((e.clientX - r.left) / r.width - 0.5) * 5 });
      }}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
    >
      <div
        className="absolute inset-[-3%] transition-transform duration-200 ease-out"
        style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) scale(1.02)` }}
      >
        {failed ? (
          <div className="grid h-full place-items-center text-sm text-paper/70">public/aerial.jpg 가 아직 없어요.</div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/aerial.jpg" alt="민족사관고등학교 항공사진" className="h-full w-full object-cover" onError={() => setFailed(true)} draggable={false} />
        )}
        {placed.map((z) => {
          const p = AERIAL_PINS[z.name];
          const active = z.id === selectedId || z.id === highlightedId;
          return (
            <button
              key={z.id}
              onClick={() => onSelect(z.id)}
              onMouseEnter={() => onHover(z.id)}
              onMouseLeave={() => onHover(null)}
              aria-label={z.name}
              className="group absolute -translate-x-1/2 -translate-y-1/2 focus-visible:outline-none"
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
            >
              <span
                className={`grid h-7 w-7 place-items-center rounded-full border-2 border-white text-xs font-black text-white shadow-lg tnum ${z.tier === "premium" ? "bg-accent" : "bg-ink-2"} ${
                  z.soldOut ? "opacity-40" : ""
                } ${active ? "scale-125 ring-2 ring-white" : "group-hover:scale-110"}`}
              >
                {z.n}
              </span>
              {z.id === highlightedId && (
                <span className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs font-bold text-white">{z.name}</span>
              )}
            </button>
          );
        })}
      </div>
      <p className="absolute bottom-2 right-3 rounded bg-ink/60 px-2 py-0.5 text-[11px] text-paper">항공사진 © 민족사관고등학교</p>
      {placed.length < zones.length && (
        <p className="absolute left-3 top-3 rounded bg-ink/70 px-2 py-1 text-[11px] text-paper">항공사진 위치 미지정 구역 {zones.length - placed.length}곳 (목록에서 선택)</p>
      )}
    </div>
  );
}
