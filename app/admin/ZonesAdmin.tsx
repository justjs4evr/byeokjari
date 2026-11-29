"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, ImagePlus, Plus, Trash2 } from "lucide-react";
import { createZone, deleteZone, updateZone, type ZonePatch } from "@/app/actions/admin";
import { uploadFile } from "@/lib/upload-client";
import { TIER_LABEL } from "@/lib/pricing";
import type { Zone } from "@/lib/types";
import { CampusMap } from "@/components/CampusMap";
import { EmptyState, Spinner } from "@/components/States";
import { CopyButton } from "@/components/CopyButton";

const SHOW_AERIAL = process.env.NEXT_PUBLIC_SHOW_AERIAL === "true";

type Draft = Required<Pick<ZonePatch, "name" | "tier" | "x_pct" | "y_pct" | "grid_cols" | "grid_rows" | "status">> & {
  building: string;
  note: string;
  photo_url: string | null;
  submitted_by: string;
};

const toDraft = (z?: Zone): Draft => ({
  name: z?.name ?? "",
  building: z?.building ?? "",
  tier: z?.tier ?? "standard",
  x_pct: z?.x_pct ?? 50,
  y_pct: z?.y_pct ?? 50,
  grid_cols: z?.grid_cols ?? 3,
  grid_rows: z?.grid_rows ?? 2,
  status: z?.status ?? "approved",
  note: z?.note ?? "",
  photo_url: z?.photo_url ?? null,
  submitted_by: z?.submitted_by ?? "",
});

export function ZonesAdmin({ zones }: { zones: Zone[] }) {
  const [selId, setSelId] = useState<string | "new" | null>(zones.find((z) => z.status === "pending")?.id ?? zones[0]?.id ?? null);
  const sel = selId === "new" ? undefined : zones.find((z) => z.id === selId);

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_1.1fr]">
      <div>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-bold text-muted">{zones.length}개 구역</p>
          <button className="btn btn-ink btn-sm" onClick={() => setSelId("new")}><Plus size={15} /> 새 구역</button>
        </div>
        {zones.length === 0 ? (
          <EmptyState title="구역이 없어요" message="새 구역을 추가하거나 schema.sql의 seed를 실행하세요." />
        ) : (
          <div className="overflow-hidden rounded-xl border border-line bg-white">
            <table className="w-full text-sm">
              <thead className="border-b border-line bg-paper text-left text-xs font-bold text-muted">
                <tr>
                  <th className="px-4 py-3">이름</th>
                  <th className="px-4 py-3">등급</th>
                  <th className="px-4 py-3">칸</th>
                  <th className="px-4 py-3">상태</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {zones.map((z) => (
                  <tr
                    key={z.id}
                    tabIndex={0}
                    onClick={() => setSelId(z.id)}
                    onKeyDown={(e) => e.key === "Enter" && setSelId(z.id)}
                    className={`cursor-pointer hover:bg-paper focus-visible:bg-accent-soft/40 focus-visible:outline-none ${selId === z.id ? "bg-accent-soft/40" : ""}`}
                  >
                    <td className="px-4 py-3">
                      <span className="font-semibold">{z.name}</span>
                      <span className="block text-xs text-muted">{z.building}{z.submitted_by && ` · 제보 ${z.submitted_by}`}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`chip ${z.tier === "premium" ? "bg-accent text-white" : "bg-paper-2"}`}>{TIER_LABEL[z.tier]}</span>
                    </td>
                    <td className="px-4 py-3 tnum">{z.grid_cols}×{z.grid_rows}</td>
                    <td className="px-4 py-3">
                      {z.status === "pending" ? <span className="chip bg-accent-soft text-accent-dark">제보 대기</span> : <span className="chip bg-ok/10 text-ok">승인</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selId && <ZoneEditor key={selId} zone={sel} zones={zones} onDone={(id) => setSelId(id)} />}
    </div>
  );
}

function ZoneEditor({ zone, zones, onDone }: { zone?: Zone; zones: Zone[]; onDone: (id: string | null) => void }) {
  const router = useRouter();
  const [d, setD] = useState<Draft>(toDraft(zone));
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function run(key: string, fn: () => Promise<{ ok: boolean; error?: string }>, okText: string, after?: () => void) {
    setBusy(key);
    setMsg(null);
    const r = await fn();
    setBusy(null);
    setMsg(r.ok ? { ok: true, text: okText } : { ok: false, text: r.error ?? "실패" });
    if (r.ok) {
      router.refresh();
      after?.();
    }
  }

  const patch = (): ZonePatch => ({ ...d, building: d.building || null, note: d.note || null, submitted_by: d.submitted_by || null });

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <p className="text-lg font-black">{zone ? "구역 수정" : "새 구역"}</p>
        {zone?.status === "pending" && <span className="chip bg-accent-soft text-accent-dark">제보 승인 대기</span>}
      </div>
      {msg && <p role="status" className={`mt-3 rounded-lg px-3 py-2 text-sm font-semibold ${msg.ok ? "bg-ok/10 text-ok" : "bg-danger/10 text-danger"}`}>{msg.text}</p>}

      <p className="mt-4 text-xs font-bold text-muted">지도를 클릭해 위치를 지정하세요 · x {d.x_pct}% / y {d.y_pct}%</p>
      <CampusMap
        className="mt-2"
        compact
        pins={zones.filter((z) => z.id !== zone?.id && z.status === "approved").map((z) => ({ id: z.id, name: z.name, x_pct: z.x_pct, y_pct: z.y_pct, tier: z.tier }))}
        marker={{ x: d.x_pct, y: d.y_pct }}
        onMapClick={(x, y) => setD((v) => ({ ...v, x_pct: x, y_pct: y }))}
      />

      {SHOW_AERIAL && <AerialPicker name={d.name} />}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label><span className="label">이름</span><input className="input py-2" value={d.name} onChange={(e) => set("name", e.target.value)} /></label>
        <label><span className="label">건물</span><input className="input py-2" value={d.building} onChange={(e) => set("building", e.target.value)} /></label>
        <div>
          <span className="label">등급</span>
          <div className="grid grid-cols-2 gap-1.5">
            {(["premium", "standard"] as const).map((t) => (
              <button key={t} type="button" onClick={() => set("tier", t)} className={`rounded-lg border py-2 text-sm font-bold focus-visible:outline-2 focus-visible:outline-accent ${d.tier === t ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"}`}>
                {TIER_LABEL[t]}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label><span className="label">가로 칸</span><input type="number" min={1} max={12} className="input py-2 tnum" value={d.grid_cols} onChange={(e) => set("grid_cols", Number(e.target.value))} /></label>
          <label><span className="label">세로 칸</span><input type="number" min={1} max={12} className="input py-2 tnum" value={d.grid_rows} onChange={(e) => set("grid_rows", Number(e.target.value))} /></label>
        </div>
        <label><span className="label">제보자 이름 (공개)</span><input className="input py-2" value={d.submitted_by} onChange={(e) => set("submitted_by", e.target.value)} /></label>
        <div>
          <span className="label">사진</span>
          <label className={`btn btn-ghost btn-sm w-full cursor-pointer ${busy === "photo" ? "pointer-events-none opacity-60" : ""}`}>
            {busy === "photo" ? <Spinner size={15} /> : <ImagePlus size={15} />} {d.photo_url ? "사진 교체" : "사진 업로드"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setBusy("photo");
                try {
                  set("photo_url", await uploadFile(f, "zone"));
                  setMsg({ ok: true, text: "사진을 올렸어요. 저장을 눌러 반영하세요." });
                } catch (err) {
                  setMsg({ ok: false, text: err instanceof Error ? err.message : "업로드 실패" });
                }
                setBusy(null);
              }}
            />
          </label>
        </div>
        {d.photo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={d.photo_url} alt="구역 사진" className="h-40 w-full rounded-lg object-cover sm:col-span-2" />
        )}
        <label className="sm:col-span-2"><span className="label">메모 / 설명 (공개, 제보자 연락처는 지워주세요)</span><textarea className="input min-h-20 text-sm" value={d.note} onChange={(e) => set("note", e.target.value)} /></label>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {zone ? (
          <>
            {zone.status === "pending" ? (
              <button className="btn btn-primary" disabled={!!busy} onClick={() => run("approve", () => updateZone(zone.id, { ...patch(), status: "approved" }), "승인했어요. 지도에 표시돼요.")}>
                {busy === "approve" ? <Spinner /> : <Check size={16} />} 저장 + 승인
              </button>
            ) : (
              <button className="btn btn-ghost" disabled={!!busy} onClick={() => run("hide", () => updateZone(zone.id, { status: "pending" }), "지도에서 숨겼어요.")}>
                숨기기(대기로)
              </button>
            )}
            <button className="btn btn-ink" disabled={!!busy} onClick={() => run("save", () => updateZone(zone.id, patch()), "저장했어요")}>
              {busy === "save" ? <Spinner /> : null} 저장
            </button>
            <button
              className="btn btn-ghost ml-auto text-danger"
              disabled={!!busy}
              onClick={() => window.confirm(`'${zone.name}' 구역을 삭제할까요?`) && run("del", () => deleteZone(zone.id), "삭제했어요", () => onDone(null))}
            >
              <Trash2 size={15} /> 삭제
            </button>
          </>
        ) : (
          <button className="btn btn-primary" disabled={!!busy} onClick={() => run("create", () => createZone(patch()), "구역을 추가했어요", () => onDone(null))}>
            {busy === "create" ? <Spinner /> : <Plus size={16} />} 구역 추가
          </button>
        )}
      </div>
    </div>
  );
}

/** 항공사진 위 좌표 찍기 — 서버리스에서는 소스 파일을 직접 쓸 수 없어, data/aerial-pins.ts 에 붙여넣을 한 줄을 만들어 준다 */
function AerialPicker({ name }: { name: string }) {
  const [pt, setPt] = useState<{ x: number; y: number } | null>(null);
  const line = pt ? `  "${name}": { x: ${pt.x}, y: ${pt.y} },` : "";
  return (
    <div className="mt-4">
      <p className="text-xs font-bold text-muted">항공사진 좌표 · 사진을 클릭하세요</p>
      <div
        className="relative mt-2 aspect-[10/7] cursor-crosshair overflow-hidden rounded-xl bg-ink"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setPt({ x: Math.round(((e.clientX - r.left) / r.width) * 1000) / 10, y: Math.round(((e.clientY - r.top) / r.height) * 1000) / 10 });
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/aerial.jpg" alt="항공사진" className="h-full w-full object-cover" draggable={false} />
        {pt && <span className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-accent" style={{ left: `${pt.x}%`, top: `${pt.y}%` }} />}
      </div>
      {pt && (
        <div className="mt-2 flex items-center gap-2 rounded-lg bg-paper p-2">
          <code className="min-w-0 flex-1 truncate text-xs">{line}</code>
          <CopyButton text={line} />
        </div>
      )}
      <p className="mt-1 text-[11px] text-muted">복사한 줄을 data/aerial-pins.ts 에 붙여넣고 재배포하면 항공사진 모드에 핀이 나타나요.</p>
    </div>
  );
}
