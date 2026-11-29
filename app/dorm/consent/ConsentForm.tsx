"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, ShieldCheck, Undo2 } from "lucide-react";
import { revokeConsent, submitConsent } from "@/app/actions/dorm";
import { roomLabel, WARDROBE_SLOTS } from "@/lib/dorm";
import { Spinner } from "@/components/States";

export function ConsentForm({ floors }: { floors: { floor: number; rooms: number }[] }) {
  const [mode, setMode] = useState<"grant" | "revoke">("grant");
  const [floor, setFloor] = useState<number | "">("");
  const [room, setRoom] = useState<number | "">("");
  const [kind, setKind] = useState<"dorm_door" | "wardrobe">("dorm_door");
  const [slot, setSlot] = useState<number | "">("");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});

  const rooms = floors.find((f) => f.floor === floor)?.rooms ?? 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!floor) er.floor = "층을 골라주세요.";
    if (!room) er.room = "호실을 골라주세요.";
    if (kind === "wardrobe" && !slot) er.slot = "옷장 번호를 골라주세요.";
    if (mode === "grant" && !name.trim()) er.name = "이름을 입력해주세요.";
    if (!contact.trim()) er.contact = "연락처를 입력해주세요.";
    if (mode === "grant" && !agree) er.agree = "동의 내용을 확인하고 체크해주세요.";
    setErrs(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    setMsg(null);
    const t = { kind, floor: Number(floor), room_no: Number(room), slot_no: kind === "wardrobe" ? Number(slot) : null };
    try {
      const r = mode === "grant" ? await submitConsent({ ...t, name, contact, agree }) : await revokeConsent({ ...t, contact });
      setMsg(r.ok ? { ok: true, text: r.message ?? "완료됐어요." } : { ok: false, text: r.error });
      if (r.ok) {
        setName("");
        setAgree(false);
      }
    } catch {
      setMsg({ ok: false, text: "네트워크 오류가 발생했어요. 다시 시도해주세요." });
    }
    setBusy(false);
  }

  const target = floor && room ? `${floor}층 ${roomLabel(Number(floor), Number(room))} ${kind === "wardrobe" ? `옷장 ${slot || "?"}번` : "방문"}` : null;

  return (
    <div className="mt-8">
      <div role="tablist" className="grid grid-cols-2 gap-2">
        {(["grant", "revoke"] as const).map((m) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m);
              setMsg(null);
              setErrs({});
            }}
            className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-accent ${
              mode === m ? "border-ink bg-ink text-paper" : "border-line bg-white hover:border-ink"
            }`}
          >
            {m === "grant" ? <><ShieldCheck size={16} /> 동의하기</> : <><Undo2 size={16} /> 동의 철회</>}
          </button>
        ))}
      </div>

      <form onSubmit={submit} noValidate className="card mt-4 p-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <label>
            <span className="label">층</span>
            <select className="input" value={floor} onChange={(e) => { setFloor(e.target.value ? Number(e.target.value) : ""); setRoom(""); }} aria-invalid={!!errs.floor}>
              <option value="">선택</option>
              {floors.map((f) => <option key={f.floor} value={f.floor}>{f.floor}층</option>)}
            </select>
            {errs.floor && <Err>{errs.floor}</Err>}
          </label>
          <label>
            <span className="label">호실</span>
            <select className="input" value={room} disabled={!floor} onChange={(e) => setRoom(e.target.value ? Number(e.target.value) : "")} aria-invalid={!!errs.room}>
              <option value="">선택</option>
              {Array.from({ length: rooms }, (_, i) => i + 1).filter((r) => r !== 1).map((r) => (
                <option key={r} value={r}>{roomLabel(Number(floor), r)}</option>
              ))}
            </select>
            {errs.room && <Err>{errs.room}</Err>}
          </label>
          <div>
            <span className="label">대상</span>
            <div className="grid grid-cols-2 gap-1.5">
              {(["dorm_door", "wardrobe"] as const).map((k) => (
                <button key={k} type="button" onClick={() => setKind(k)} className={`rounded-lg border py-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-accent ${kind === k ? "border-ink bg-ink text-paper" : "border-line bg-white hover:border-ink"}`}>
                  {k === "dorm_door" ? "방문" : "내 옷장"}
                </button>
              ))}
            </div>
          </div>
          {kind === "wardrobe" && (
            <div className="sm:col-span-3">
              <span className="label">옷장 번호</span>
              <div className="flex gap-1.5">
                {WARDROBE_SLOTS.map((n) => (
                  <button key={n} type="button" onClick={() => setSlot(n)} className={`h-12 flex-1 rounded-lg border text-sm font-black tnum focus-visible:outline-2 focus-visible:outline-accent ${slot === n ? "border-accent bg-accent text-white" : "border-line bg-white hover:border-ink"}`}>
                    {n}
                  </button>
                ))}
              </div>
              {errs.slot && <Err>{errs.slot}</Err>}
            </div>
          )}
          {mode === "grant" && (
            <label className="sm:col-span-1">
              <span className="label">이름</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" aria-invalid={!!errs.name} />
              {errs.name && <Err>{errs.name}</Err>}
            </label>
          )}
          <label className={mode === "grant" ? "sm:col-span-2" : "sm:col-span-3"}>
            <span className="label">연락처</span>
            <input className="input" value={contact} onChange={(e) => setContact(e.target.value)} inputMode="tel" placeholder="010-0000-0000" aria-invalid={!!errs.contact} />
            {errs.contact ? <Err>{errs.contact}</Err> : mode === "revoke" ? <span className="mt-1 block text-xs text-muted">동의할 때 적은 연락처와 같아야 해요.</span> : null}
          </label>
        </div>

        {mode === "grant" && (
          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl bg-paper p-4 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#ff5a1f]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span className="leading-relaxed">
              <b>{target ? `${target}에` : "선택한 자리에"} 광고를 받겠습니다.</b>{" "}
              {kind === "dorm_door" ? "우리 방문 바깥쪽에" : "내 옷장 문 바깥쪽에"} A4 1장이 주 단위로 붙고, 그 층 담당자가 부착·철거해요.{" "}
              <b>어떤 광고가 붙는지는 운영진이 사전에 심사합니다. 동의는 언제든 철회할 수 있습니다.</b> 이름·연락처는 본인 확인과 철회 확인에만 써요.
            </span>
          </label>
        )}
        {errs.agree && <Err>{errs.agree}</Err>}

        {msg && <p role="status" className={`mt-4 rounded-lg px-3 py-2 text-sm font-semibold ${msg.ok ? "bg-ok/10 text-ok" : "bg-danger/10 text-danger"}`}>{msg.ok && <Check size={14} className="mr-1 inline" />}{msg.text}</p>}

        <button className={`btn mt-5 w-full py-4 ${mode === "grant" ? "btn-primary" : "btn-ink"}`} disabled={busy}>
          {busy && <Spinner />} {mode === "grant" ? "동의 신청하기" : "동의 철회하기"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        <Link href="/dorm" className="link">덕고관 광고 자리 보기</Link>
      </p>
    </div>
  );
}

function Err({ children }: { children: React.ReactNode }) {
  return <span className="mt-1.5 block text-sm font-semibold text-danger">{children}</span>;
}
