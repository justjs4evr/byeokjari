"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Printer, X } from "lucide-react";
import { reviewConsent, updateFloor, type FloorPatch } from "@/app/actions/dorm";
import { roomLabel } from "@/lib/dorm";
import { bookableWeeks, weekRange } from "@/lib/week";
import { STATUS_LABEL, type DormConsent, type DormFloor } from "@/lib/types";
import { EmptyState, Spinner } from "@/components/States";
import type { AdminOrder } from "./AdminDashboard";

export interface DormAdminData {
  floors: DormFloor[];
  consents: DormConsent[];
  zones: { id: string; kind?: string; floor?: number | null; room_no?: number | null; slot_no?: number | null; consent_status?: string; sellable: boolean }[];
}

const fmt = (d: string) => new Date(d).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

export function DormAdmin({ data, orders }: { data: DormAdminData; orders: AdminOrder[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function run(key: string, fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, okText?: string) {
    setBusy(key);
    setMsg(null);
    const r = await fn();
    setBusy(null);
    setMsg(r.ok ? { ok: true, text: r.message ?? okText ?? "저장했어요" } : { ok: false, text: r.error ?? "실패" });
    if (r.ok) router.refresh();
  }

  const pending = data.consents.filter((c) => c.status === "pending");
  const removal = orders.filter((o) => o.needsRemoval);
  const weeks = bookableWeeks();

  return (
    <div className="space-y-8">
      {msg && <p role="status" className={`rounded-lg px-3 py-2 text-sm font-semibold ${msg.ok ? "bg-ok/10 text-ok" : "bg-danger/10 text-danger"}`}>{msg.text}</p>}

      {removal.length > 0 && (
        <section className="rounded-xl border-2 border-danger/40 bg-danger/5 p-4">
          <p className="font-black text-danger">철거 필요 {removal.length}건</p>
          <p className="text-sm text-ink-2">동의가 철회됐거나 층 승인이 꺼진 자리에 걸린 진행 중 주문이에요. 층 담당자에게 철거를 요청하고, 필요하면 주문을 취소·환불하세요.</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {removal.map((o) => (
              <li key={o.id} className="chip bg-white text-ink">
                <span className="font-mono">{o.code}</span> · {STATUS_LABEL[o.status]} · {o.ad_title}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 부착 작업표 */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white p-4">
        <div>
          <p className="font-black">부착 작업표</p>
          <p className="text-sm text-muted">주차별로 층마다 묶어 호실·칸·주문번호·포스터를 인쇄해요. 층 담당자는 자기 층 것만 붙여요.</p>
        </div>
        <div className="flex gap-2">
          {weeks.map((w) => (
            <Link key={w.value} href={`/admin/dorm-sheet?week=${w.value}`} target="_blank" className="btn btn-ghost btn-sm">
              <Printer size={15} /> {w.label} ({weekRange(w.value)})
            </Link>
          ))}
        </div>
      </section>

      {/* 동의 신청 */}
      <section>
        <p className="mb-3 font-black">동의 신청 {pending.length ? <span className="text-accent">{pending.length}건 대기</span> : ""}</p>
        {pending.length === 0 ? (
          <EmptyState title="대기 중인 동의 신청이 없어요" message="/dorm/consent 에서 학생들이 신청하면 여기에 쌓여요." />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line bg-white">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-b border-line bg-paper text-left text-xs font-bold text-muted">
                <tr><th className="px-4 py-3">신청</th><th className="px-4 py-3">대상</th><th className="px-4 py-3">이름</th><th className="px-4 py-3">연락처</th><th className="px-4 py-3">현재</th><th className="px-4 py-3" /></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pending.map((c) => {
                  const approvedSame = data.consents.filter((x) => x.status === "approved" && x.kind === c.kind && x.floor === c.floor && x.room_no === c.room_no && x.slot_no === c.slot_no).length;
                  return (
                    <tr key={c.id}>
                      <td className="whitespace-nowrap px-4 py-3 text-muted tnum">{fmt(c.created_at)}</td>
                      <td className="px-4 py-3 font-semibold">{c.floor}층 {roomLabel(c.floor, c.room_no)} {c.kind === "wardrobe" ? `옷장 ${c.slot_no}번` : "방문"}</td>
                      <td className="px-4 py-3">{c.name}</td>
                      <td className="px-4 py-3">{c.contact}</td>
                      <td className="px-4 py-3 text-muted tnum">{c.kind === "dorm_door" ? `방문 동의 ${approvedSame}/6` : approvedSame ? "이미 동의 있음" : "-"}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button className="btn btn-primary btn-sm" disabled={!!busy} onClick={() => run(c.id, () => reviewConsent(c.id, true))}>
                            {busy === c.id ? <Spinner size={14} /> : <Check size={14} />} 승인
                          </button>
                          <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => run(c.id + "x", () => reviewConsent(c.id, false))}>
                            <X size={14} /> 거절
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-muted">본인 확인(같은 방 학생인지, 대리 신청이 아닌지)을 한 뒤 승인하세요. 방문은 6명 모두 승인되면 판매가 열려요.</p>
      </section>

      {/* 층 설정 */}
      <section>
        <p className="mb-3 font-black">층 설정</p>
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full min-w-[920px] text-sm">
            <thead className="border-b border-line bg-paper text-left text-xs font-bold text-muted">
              <tr>
                <th className="px-4 py-3">층</th><th className="px-4 py-3">판매 승인</th><th className="px-4 py-3">성별</th><th className="px-4 py-3">호실 수</th>
                <th className="px-4 py-3">동의 완료 방문/옷장</th><th className="px-4 py-3">판매 중</th><th className="px-4 py-3">부착 담당자</th><th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.floors.map((f) => (
                <FloorRow key={f.floor} f={f} zones={data.zones.filter((z) => z.floor === f.floor)} busy={busy} run={run} />
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted">각 층 1호실은 지도교사실이라 항상 판매 불가예요. 판매 승인을 끄면 그 층의 새 주문이 막히고, 진행 중 주문은 &lsquo;철거 필요&rsquo;로 표시돼요.</p>
      </section>
    </div>
  );
}

function FloorRow({
  f,
  zones,
  busy,
  run,
}: {
  f: DormFloor;
  zones: DormAdminData["zones"];
  busy: string | null;
  run: (key: string, fn: () => Promise<{ ok: boolean; error?: string }>, okText?: string) => void;
}) {
  const [rooms, setRooms] = useState(f.rooms);
  const [mName, setMName] = useState(f.manager_name ?? "");
  const [mContact, setMContact] = useState(f.manager_contact ?? "");
  const key = `f${f.floor}`;
  const save = (p: FloorPatch, t?: string) => run(key, () => updateFloor(f.floor, p), t);
  const inRange = zones.filter((z) => (z.room_no ?? 0) <= f.rooms && z.room_no !== 1);
  const doorsG = inRange.filter((z) => z.kind === "dorm_door" && z.consent_status === "granted").length;
  const wardG = inRange.filter((z) => z.kind === "wardrobe" && z.consent_status === "granted").length;
  const selling = inRange.filter((z) => z.sellable).length;
  const dirty = rooms !== f.rooms || mName !== (f.manager_name ?? "") || mContact !== (f.manager_contact ?? "");
  return (
    <tr className="align-middle">
      <td className="px-4 py-3 font-black tnum">{f.floor}층</td>
      <td className="px-4 py-3">
        <button
          role="switch"
          aria-checked={f.approved}
          disabled={!!busy}
          onClick={() => save({ approved: !f.approved }, f.approved ? `${f.floor}층 판매를 껐어요` : `${f.floor}층 판매를 켰어요`)}
          className={`relative h-6 w-11 rounded-full transition focus-visible:outline-2 focus-visible:outline-accent ${f.approved ? "bg-ok" : "bg-line"}`}
        >
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${f.approved ? "left-[22px]" : "left-0.5"}`} />
        </button>
      </td>
      <td className="px-4 py-3">
        <select className="input py-1.5 text-sm" value={f.gender ?? ""} disabled={!!busy} onChange={(e) => save({ gender: (e.target.value || null) as FloorPatch["gender"] })}>
          <option value="">미지정</option><option value="M">남학생</option><option value="F">여학생</option>
        </select>
      </td>
      <td className="px-4 py-3"><input type="number" min={2} max={20} className="input w-20 py-1.5 text-sm tnum" value={rooms} onChange={(e) => setRooms(Number(e.target.value))} /></td>
      <td className="px-4 py-3 tnum">{doorsG} / {wardG}</td>
      <td className="px-4 py-3 font-bold tnum">{selling}</td>
      <td className="px-4 py-3">
        <div className="flex gap-1.5">
          <input className="input w-24 py-1.5 text-sm" placeholder="이름" value={mName} onChange={(e) => setMName(e.target.value)} />
          <input className="input w-36 py-1.5 text-sm" placeholder="연락처" value={mContact} onChange={(e) => setMContact(e.target.value)} />
        </div>
      </td>
      <td className="px-4 py-3">
        <button className="btn btn-ink btn-sm" disabled={!dirty || !!busy} onClick={() => save({ rooms, manager_name: mName, manager_contact: mContact }, `${f.floor}층 설정을 저장했어요`)}>
          {busy === key ? <Spinner size={14} /> : null} 저장
        </button>
      </td>
    </tr>
  );
}
