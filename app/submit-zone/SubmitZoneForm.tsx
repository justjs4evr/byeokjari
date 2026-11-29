"use client";
import Link from "next/link";
import { useState } from "react";
import { Camera, Check, Crosshair, Send } from "lucide-react";
import { submitZone } from "@/app/actions/public";
import { uploadFile } from "@/lib/upload-client";
import { CampusMap, type MapPin } from "@/components/CampusMap";
import { Spinner } from "@/components/States";

export function SubmitZoneForm({ pins }: { pins: MapPin[] }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [f, setF] = useState({ name: "", building: "", size: "", reporter: "", reporterContact: "" });
  const [photo, setPhoto] = useState<{ state: "idle" | "uploading" | "done" | "error"; url?: string; msg?: string }>({ state: "idle" });
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [err, setErr] = useState<{ text: string; field?: string } | null>(null);

  if (state === "done")
    return (
      <div className="card mt-8 flex max-w-xl flex-col items-start p-8">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-ok text-white"><Check size={24} strokeWidth={3} /></span>
        <h2 className="mt-5 text-2xl font-black">제보 고마워요!</h2>
        <p className="mt-2 text-ink-2">운영진이 확인하고 승인되면 지도에 {f.reporter} 님의 이름과 함께 올라가요.</p>
        <div className="mt-6 flex gap-2">
          <Link href="/map" className="btn btn-ink">지도 보기</Link>
          <button className="btn btn-ghost" onClick={() => { setState("idle"); setPos(null); setPhoto({ state: "idle" }); setF({ ...f, name: "", building: "", size: "" }); }}>하나 더 제보</button>
        </div>
      </div>
    );

  return (
    <form
      noValidate
      className="mt-8 grid gap-8 lg:grid-cols-[1.3fr_1fr]"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!pos) return setErr({ text: "지도를 눌러 위치를 찍어주세요.", field: "map" });
        if (!f.name.trim()) return setErr({ text: "구역 이름을 입력해주세요.", field: "name" });
        if (!f.reporter.trim()) return setErr({ text: "제보자 이름을 입력해주세요.", field: "reporter" });
        if (!f.reporterContact.trim()) return setErr({ text: "연락처를 입력해주세요.", field: "reporterContact" });
        if (photo.state === "uploading") return setErr({ text: "사진 업로드가 끝날 때까지 기다려주세요.", field: "photo" });
        setErr(null);
        setState("sending");
        try {
          const r = await submitZone({ ...f, x_pct: pos.x, y_pct: pos.y, photoUrl: photo.url ?? null });
          if (r.ok) return setState("done");
          setErr({ text: r.error, field: r.field });
        } catch {
          setErr({ text: "네트워크 오류가 발생했어요. 다시 시도해주세요." });
        }
        setState("idle");
      }}
    >
      <div>
        <p className={`mb-2 flex items-center gap-1.5 text-sm font-bold ${err?.field === "map" ? "text-danger" : ""}`}>
          <Crosshair size={16} className="text-accent" />
          {pos ? `위치 지정됨 · x ${pos.x}% / y ${pos.y}%  (다시 누르면 옮겨져요)` : "지도에서 구역 위치를 눌러주세요"}
        </p>
        <CampusMap pins={pins} marker={pos} onMapClick={(x, y) => { setPos({ x, y }); if (err?.field === "map") setErr(null); }} className={err?.field === "map" ? "ring-2 ring-danger" : ""} />
      </div>

      <div className="card h-fit p-6">
        <div className="grid gap-4">
          <label>
            <span className="label">구역 이름 <span className="text-accent">*</span></span>
            <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="예: 매점 옆 게시판" aria-invalid={err?.field === "name"} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="label">건물</span>
              <input className="input" value={f.building} onChange={(e) => setF({ ...f, building: e.target.value })} placeholder="본관" />
            </label>
            <label>
              <span className="label">크기</span>
              <input className="input" value={f.size} onChange={(e) => setF({ ...f, size: e.target.value })} placeholder="A4 6장 정도" />
            </label>
          </div>
          <div>
            <span className="label">사진</span>
            <label className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed p-4 transition hover:border-ink focus-within:outline-2 focus-within:outline-accent ${photo.state === "error" ? "border-danger/50" : "border-line"}`}>
              {photo.state === "uploading" ? <Spinner className="text-accent" /> : photo.state === "done" ? <Check className="text-ok" /> : <Camera className="text-muted" />}
              <span className="text-sm font-semibold">
                {photo.state === "uploading" ? "올리는 중…" : photo.state === "done" ? "사진 업로드 완료 (눌러서 교체)" : "사진 선택 (선택사항)"}
              </span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 10 * 1024 * 1024) return setPhoto({ state: "error", msg: "10MB 이하만 올릴 수 있어요." });
                  setPhoto({ state: "uploading" });
                  try {
                    setPhoto({ state: "done", url: await uploadFile(file, "zone") });
                  } catch (er) {
                    setPhoto({ state: "error", msg: er instanceof Error ? er.message : "업로드 실패" });
                  }
                }}
              />
            </label>
            {photo.state === "error" && <p className="mt-1 text-sm font-semibold text-danger">{photo.msg}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-dashed border-line pt-4">
            <label>
              <span className="label">제보자 이름 <span className="text-accent">*</span></span>
              <input className="input" value={f.reporter} onChange={(e) => setF({ ...f, reporter: e.target.value })} aria-invalid={err?.field === "reporter"} />
            </label>
            <label>
              <span className="label">연락처 <span className="text-accent">*</span></span>
              <input className="input" value={f.reporterContact} onChange={(e) => setF({ ...f, reporterContact: e.target.value })} aria-invalid={err?.field === "reporterContact"} placeholder="비공개" />
            </label>
          </div>
          <p className="text-xs text-muted">이름은 승인 시 구역에 표시되고, 연락처는 운영진만 봐요.</p>
        </div>
        {err && <p role="alert" className="mt-3 text-sm font-semibold text-danger">{err.text}</p>}
        <button className="btn btn-ink mt-5 w-full py-4" disabled={state === "sending" || photo.state === "uploading"}>
          {state === "sending" ? <Spinner /> : <Send size={16} />} 제보하기
        </button>
      </div>
    </form>
  );
}
