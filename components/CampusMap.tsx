"use client";
import { useEffect, useRef, useState } from "react";

export interface MapPin {
  id: string;
  name: string;
  x_pct: number;
  y_pct: number;
  tier: "premium" | "standard";
  soldOut?: boolean;
  n?: number; // 핀 번호 (목록과 맞춤)
}

interface Props {
  pins: MapPin[];
  selectedId?: string | null;
  highlightedId?: string | null;
  onSelect?: (id: string) => void;
  onHover?: (id: string | null) => void;
  onMapClick?: (x: number, y: number) => void;
  marker?: { x: number; y: number } | null;
  compact?: boolean;
  className?: string;
}

export function CampusMap({ pins, selectedId, highlightedId, onSelect, onHover, onMapClick, marker, compact, className = "" }: Props) {
  const [src, setSrc] = useState("/campus-map.png");
  const imgRef = useRef<HTMLImageElement>(null);
  // 하이드레이션 전에 이미 로드 실패한 경우까지 처리 (png 없으면 svg 플레이스홀더)
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) setSrc("/campus-map.svg");
  }, []);

  return (
    <div
      className={`relative aspect-[10/7] w-full select-none overflow-hidden rounded-2xl border border-line bg-paper-2 ${
        onMapClick ? "cursor-crosshair" : ""
      } ${className}`}
      onClick={(e) => {
        if (!onMapClick) return;
        const r = e.currentTarget.getBoundingClientRect();
        const x = Math.round(((e.clientX - r.left) / r.width) * 1000) / 10;
        const y = Math.round(((e.clientY - r.top) / r.height) * 1000) / 10;
        onMapClick(Math.min(100, Math.max(0, x)), Math.min(100, Math.max(0, y)));
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={src}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
        draggable={false}
        onError={() => src !== "/campus-map.svg" && setSrc("/campus-map.svg")}
      />
      {pins.map((p, idx) => {
        const active = p.id === selectedId || p.id === highlightedId;
        const showLabel = p.id === highlightedId || (p.id === selectedId && !highlightedId && !onSelect);
        const premium = p.tier === "premium";
        const n = p.n ?? idx + 1;
        return (
          <button
            key={p.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect?.(p.id);
            }}
            onMouseEnter={() => onHover?.(p.id)}
            onMouseLeave={() => onHover?.(null)}
            onFocus={() => onHover?.(p.id)}
            onBlur={() => onHover?.(null)}
            tabIndex={onSelect ? 0 : -1}
            aria-label={`${p.name}${p.soldOut ? " (마감)" : ""}`}
            className={`group absolute -translate-x-1/2 -translate-y-1/2 focus-visible:outline-none ${active ? "z-20" : "z-10"} ${
              onSelect ? "cursor-pointer" : "cursor-default"
            }`}
            style={{ left: `${p.x_pct}%`, top: `${p.y_pct}%` }}
          >
            {/* 번호 핀 */}
            <span
              className={`grid place-items-center rounded-full border-2 border-white font-black text-white shadow-md transition-transform duration-150 tnum ${
                compact ? "h-5 w-5 text-[10px]" : "h-7 w-7 text-xs"
              } ${premium ? "bg-accent" : "bg-ink-2"} ${p.soldOut ? "opacity-40" : ""} ${
                active ? "scale-125 ring-2 ring-ink ring-offset-1" : onSelect ? "group-hover:scale-110 group-focus-visible:scale-110" : ""
              }`}
            >
              {n}
            </span>
            {/* 이름은 hover/선택 시에만 */}
            {showLabel && !compact && (
              <span
                className={`pointer-events-none absolute bottom-full left-1/2 mb-2.5 -translate-x-1/2 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-bold text-white shadow-lg ${
                  premium ? "bg-accent" : "bg-ink"
                }`}
              >
                {p.name}
                {p.soldOut && <span className="ml-1.5 rounded bg-white/25 px-1">마감</span>}
                <span className={`absolute left-1/2 top-full -translate-x-1/2 border-x-[5px] border-t-[5px] border-x-transparent ${premium ? "border-t-accent" : "border-t-ink"}`} />
              </span>
            )}
          </button>
        );
      })}
      {marker && (
        <span
          className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${marker.x}%`, top: `${marker.y}%` }}
        >
          <span className="block h-6 w-6 animate-ping rounded-full bg-accent/40" />
          <span className="absolute inset-1.5 rounded-full border-2 border-white bg-accent" />
        </span>
      )}
    </div>
  );
}
