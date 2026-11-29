"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Download, ExternalLink, FileDown, ImagePlus, LogOut, QrCode, RefreshCw, Search, X, Zap } from "lucide-react";
import { logout, updateOrder, type OrderPatch } from "@/app/actions/admin";
import { clearDemoOrders, setDemoMode } from "@/app/actions/demo";
import { uploadFile } from "@/lib/upload-client";
import { ORDER_TYPE_LABEL, TIER_LABEL, won, type Tier } from "@/lib/pricing";
import { weekRange } from "@/lib/week";
import { STATUS_LABEL, type Lead, type Order, type OrderStatus, type Zone } from "@/lib/types";
import { CopyButton } from "@/components/CopyButton";
import { EmptyState, Spinner } from "@/components/States";
import { Logo } from "@/components/Logo";
import { ZonesAdmin } from "./ZonesAdmin";
import { DormAdmin, type DormAdminData } from "./DormAdmin";

export type AdminOrder = Order & {
  scans: number;
  needsRemoval?: boolean;
  bookings: { cell_index: number; week_start: string; zone_id?: string; zones: { name: string; tier: Tier; kind?: string } | null }[];
};

interface Props {
  orders: AdminOrder[];
  zones: Zone[];
  leads: Lead[];
  kpi: { total: number; paid: number; pending: number; donation: number; scansToday: number };
  dorm: DormAdminData;
  demo: { on: boolean; count: number };
}

const STATUS_STYLE: Record<OrderStatus, string> = {
  pending_payment: "bg-accent-soft text-accent-dark",
  paid: "bg-[#e3f0ff] text-[#1858c4]",
  reviewing: "bg-[#f3e8ff] text-[#7a3db8]",
  posted: "bg-ok/10 text-ok",
  ended: "bg-paper-2 text-muted",
  cancelled: "bg-paper-2 text-muted line-through",
};
const ALL_STATUSES = Object.keys(STATUS_LABEL) as OrderStatus[];

const fmt = (d: string) => new Date(d).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

export function AdminDashboard({ orders, zones, leads, kpi, dorm, demo }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"orders" | "zones" | "dorm" | "leads">("orders");
  const pendingConsents = dorm.consents.filter((c) => c.status === "pending").length;
  const removal = orders.filter((o) => o.needsRemoval).length;
  const [refreshing, startRefresh] = useTransition();
  const pendingZones = zones.filter((z) => z.status === "pending").length;

  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-4 px-4 lg:px-6">
          <div className="flex items-center gap-4">
            <Link href="/" className="rounded-md focus-visible:outline-2 focus-visible:outline-accent"><Logo /></Link>
            <span className="chip bg-ink text-paper">ADMIN</span>
          </div>
          <div className="flex items-center gap-2">
            {demo.count > 0 && (
              <button
                className="btn btn-ghost btn-sm"
                onClick={async () => {
                  if (!window.confirm(`데모 주문 ${demo.count}건을 지우고 잡아둔 칸을 풀까요?`)) return;
                  await clearDemoOrders();
                  router.refresh();
                }}
              >
                데모 주문 정리 {demo.count}
              </button>
            )}
            <button
              className={`btn btn-sm ${demo.on ? "bg-[#7a3db8] text-white hover:bg-[#6b2fb0]" : "btn-ghost"}`}
              onClick={async () => {
                await setDemoMode(!demo.on);
                router.refresh();
              }}
              title="켜면 이 브라우저에서 신청할 때 결제 없이 바로 결제 완료돼요"
            >
              <Zap size={15} /> 데모 모드 {demo.on ? "켜짐" : "꺼짐"}
            </button>
            <button onClick={() => startRefresh(() => router.refresh())} className="btn btn-ghost btn-sm" disabled={refreshing}>
              <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} /> <span className="hidden sm:inline">새로고침</span>
            </button>
            <form action={logout}>
              <button className="btn btn-ghost btn-sm"><LogOut size={15} /> <span className="hidden sm:inline">로그아웃</span></button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1400px] px-4 py-6 lg:px-6">
        {/* KPI */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <Kpi label="총 주문" value={`${kpi.total}건`} />
          <Kpi label="결제 확인 금액" value={won(kpi.paid)} />
          <Kpi label="결제 대기 금액" value={won(kpi.pending)} accent />
          <Kpi label="기부 예정액" value={won(kpi.donation)} sub="= 결제 확인 금액 전액" dark />
          <Kpi label="오늘 QR 스캔" value={`${kpi.scansToday}회`} />
        </div>

        <div role="tablist" className="mt-6 flex gap-1 border-b border-line">
          {([
            ["orders", `주문 ${orders.length}`],
            ["zones", `구역 관리${pendingZones ? ` · 제보 ${pendingZones}` : ""}`],
            ["dorm", `기숙사${pendingConsents ? ` · 동의 ${pendingConsents}` : ""}${removal ? ` · 철거 ${removal}` : ""}`],
            ["leads", `문의 ${leads.length}`],
          ] as const).map(([k, l]) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`-mb-px border-b-2 px-4 py-3 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-accent ${
                tab === k ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        <div className="mt-5">
          {tab === "orders" && <OrdersTab orders={orders} />}
          {tab === "zones" && <ZonesAdmin zones={zones} />}
          {tab === "dorm" && <DormAdmin data={dorm} orders={orders} />}
          {tab === "leads" && <LeadsTab leads={leads} />}
        </div>
      </div>
    </div>
  );
}

function Kpi({ label, value, sub, accent, dark }: { label: string; value: string; sub?: string; accent?: boolean; dark?: boolean }) {
  return (
    <div className={`rounded-xl border p-4 ${dark ? "border-ink bg-ink text-paper" : "border-line bg-white"}`}>
      <p className={`text-xs font-bold ${dark ? "text-paper/60" : "text-muted"}`}>{label}</p>
      <p className={`mt-1 text-2xl font-black tracking-tight tnum ${accent ? "text-accent" : ""}`}>{value}</p>
      {sub && <p className="text-[11px] text-paper/50">{sub}</p>}
    </div>
  );
}

function OrdersTab({ orders }: { orders: AdminOrder[] }) {
  const [status, setStatus] = useState<OrderStatus | "all">("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return orders.filter(
      (o) =>
        (status === "all" || o.status === status) &&
        (!s || o.code.toLowerCase().includes(s) || o.name.toLowerCase().includes(s) || (o.org ?? "").toLowerCase().includes(s)),
    );
  }, [orders, status, q]);
  const open = orders.find((o) => o.id === openId) ?? null;

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(["all", ...ALL_STATUSES] as const).map((s) => {
            const n = s === "all" ? orders.length : orders.filter((o) => o.status === s).length;
            return (
              <button
                key={s}
                onClick={() => setStatus(s)}
                className={`rounded-full border px-3 py-1.5 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-accent ${
                  status === s ? "border-ink bg-ink text-paper" : "border-line bg-white hover:border-ink"
                }`}
              >
                {s === "all" ? "전체" : STATUS_LABEL[s]} <span className="tnum opacity-60">{n}</span>
              </button>
            );
          })}
        </div>
        <label className="relative block sm:w-72">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input py-2 pl-9 text-sm" placeholder="주문번호·이름·단체 검색" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
        {list.length === 0 ? (
          <div className="p-6"><EmptyState title={orders.length ? "조건에 맞는 주문이 없어요" : "아직 주문이 없어요"} /></div>
        ) : (
          <table className="w-full min-w-[860px] text-sm">
            <thead className="border-b border-line bg-paper text-left text-xs font-bold text-muted">
              <tr>
                <th className="px-4 py-3">주문번호</th>
                <th className="px-4 py-3">신청일시</th>
                <th className="px-4 py-3">신청자</th>
                <th className="px-4 py-3">상품</th>
                <th className="px-4 py-3">광고 제목</th>
                <th className="px-4 py-3 text-right">금액</th>
                <th className="px-4 py-3">상태</th>
                <th className="px-4 py-3 text-right">QR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((o) => (
                <tr
                  key={o.id}
                  tabIndex={0}
                  onClick={() => setOpenId(o.id)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpenId(o.id))}
                  className={`cursor-pointer transition hover:bg-paper focus-visible:bg-accent-soft/40 focus-visible:outline-none ${openId === o.id ? "bg-accent-soft/40" : ""}`}
                >
                  <td className="px-4 py-3 font-mono font-bold tracking-wider">{o.code}</td>
                  <td className="px-4 py-3 text-muted tnum">{fmt(o.created_at)}</td>
                  <td className="px-4 py-3">
                    <span className="font-semibold">{o.name}</span>
                    {o.org && <span className="block text-xs text-muted">{o.org}</span>}
                  </td>
                  <td className="px-4 py-3">
                    {ORDER_TYPE_LABEL[o.order_type]}
                    {o.online_post && <span className="ml-1 chip bg-paper-2 px-1.5 py-0.5 text-[10px]">온라인{o.intro_request ? "+글" : ""}</span>}
                  </td>
                  <td className="max-w-[220px] truncate px-4 py-3">{o.ad_title}</td>
                  <td className="px-4 py-3 text-right font-bold tnum">{won(o.total_price)}</td>
                  <td className="px-4 py-3">
                    <span className={`chip ${STATUS_STYLE[o.status]}`}>{STATUS_LABEL[o.status]}</span>
                    {o.needsRemoval && <span className="chip ml-1 bg-danger text-white">철거 필요</span>}
                    {(o as AdminOrder & { is_demo?: boolean }).is_demo && <span className="chip ml-1 bg-[#f3e8ff] text-[#6b2fb0]">데모</span>}
                  </td>
                  <td className="px-4 py-3 text-right tnum text-muted">{o.scans}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {open && <OrderDrawer key={open.id} order={open} onClose={() => setOpenId(null)} />}
    </>
  );
}

function OrderDrawer({ order, onClose }: { order: AdminOrder; onClose: () => void }) {
  const router = useRouter();
  const [saving, setSaving] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [postUrl, setPostUrl] = useState(order.online_post_url ?? "");
  const [note, setNote] = useState(order.admin_note ?? "");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function save(key: string, patch: OrderPatch, okText = "저장했어요") {
    setSaving(key);
    setMsg(null);
    const r = await updateOrder(order.id, patch);
    setSaving(null);
    setMsg(r.ok ? { ok: true, text: okText } : { ok: false, text: r.error });
    if (r.ok) router.refresh();
  }

  async function onProof(f?: File) {
    if (!f) return;
    setSaving("proof");
    try {
      const url = await uploadFile(f, "proof");
      await save("proof", { proof_photo_url: url, ...(order.status === "paid" && order.order_type !== "dorm" ? { status: "posted" } : {}) }, "인증샷을 올렸어요");
    } catch (e) {
      setSaving(null);
      setMsg({ ok: false, text: e instanceof Error ? e.message : "업로드 실패" });
    }
  }

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={`주문 ${order.code}`}>
      <button className="absolute inset-0 bg-ink/30" onClick={onClose} aria-label="닫기" />
      <div className="absolute inset-y-0 right-0 flex w-full max-w-[520px] flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-line p-5">
          <div>
            <p className="font-mono text-2xl font-black tracking-wider">{order.code}</p>
            <p className="text-sm text-muted">{ORDER_TYPE_LABEL[order.order_type]} · {fmt(order.created_at)}</p>
          </div>
          <div className="flex items-center gap-1">
            <Link href={`/orders/${order.code}`} target="_blank" className="btn btn-ghost btn-sm" aria-label="고객 페이지 열기"><ExternalLink size={15} /></Link>
            <button onClick={onClose} className="rounded-md p-2 hover:bg-paper-2 focus-visible:outline-2 focus-visible:outline-accent" aria-label="닫기"><X size={20} /></button>
          </div>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {msg && (
            <p role="status" className={`rounded-lg px-3 py-2 text-sm font-semibold ${msg.ok ? "bg-ok/10 text-ok" : "bg-danger/10 text-danger"}`}>{msg.text}</p>
          )}

          {/* 상태 */}
          <section>
            <p className="label">상태 변경</p>
            {order.needsRemoval && (
              <p className="mb-2 rounded-lg bg-danger/10 px-3 py-2 text-sm font-bold text-danger">철거 필요 — 거주자가 동의를 철회했거나 층 승인이 꺼진 자리가 있어요. 층 담당자에게 철거를 요청하세요.</p>
            )}
            {order.order_type === "dorm" && order.status === "reviewing" && (
              <button className="btn btn-primary btn-sm mb-2 w-full" disabled={!!saving} onClick={() => save("status", { status: "posted" }, "내용을 승인했어요. 게시 중으로 바뀌었어요.")}>
                광고 내용 승인 → 게시 중
              </button>
            )}
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {ALL_STATUSES.filter((s) => s !== "reviewing" || order.order_type === "dorm").map((s) => (
                <button
                  key={s}
                  disabled={!!saving || order.status === s}
                  onClick={() => {
                    if (s === "cancelled" && !window.confirm("취소하면 예약된 칸이 풀려요. 계속할까요?")) return;
                    save("status", { status: s }, `'${STATUS_LABEL[s]}'(으)로 바꿨어요`);
                  }}
                  className={`rounded-lg border px-1 py-2 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default ${
                    order.status === s ? "border-ink bg-ink text-paper" : "border-line hover:border-ink disabled:opacity-50"
                  }`}
                >
                  {saving === "status" && order.status !== s ? "…" : STATUS_LABEL[s]}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">금액 <b className="tnum text-ink">{won(order.total_price)}</b> · Groble 판매 내역에서 주문번호 <b className="font-mono text-ink">{order.code}</b>(ref)와 금액을 확인한 뒤 &lsquo;결제 완료&rsquo;로 바꾸세요</p>
          </section>

          {/* 상세 */}
          <section className="rounded-xl bg-paper p-4 text-sm">
            <dl className="grid grid-cols-[84px_1fr] gap-x-3 gap-y-2">
              <dt className="text-muted">신청자</dt><dd className="font-semibold">{order.name}{order.org && ` · ${order.org}`}</dd>
              <dt className="text-muted">연락처</dt><dd className="flex items-center gap-2 font-semibold">{order.contact}<CopyButton text={order.contact} className="!px-2 !py-1 text-xs" /></dd>
              <dt className="text-muted">광고 제목</dt><dd>{order.ad_title}</dd>
              <dt className="text-muted">QR 링크</dt>
              <dd className="break-all">{order.ad_url ? <a className="link" href={order.ad_url} target="_blank" rel="noopener noreferrer">{order.ad_url}</a> : <span className="text-muted">없음 (주문 페이지로 연결)</span>}</dd>
              <dt className="text-muted">QR 스캔</dt><dd className="font-bold tnum">{order.scans}회</dd>
            </dl>
            {order.bookings.length > 0 && (
              <div className="mt-3 border-t border-line pt-3">
                <p className="mb-1.5 font-bold">예약 칸 · {weekRange(order.bookings[0].week_start)}</p>
                <ul className="space-y-1">
                  {order.bookings.map((b, i) => (
                    <li key={i}>
                      <span className={`mr-1.5 inline-block h-2 w-2 rounded-full ${b.zones?.tier === "premium" ? "bg-accent" : "bg-ink-2"}`} />
                      {b.zones?.name} <b>{b.cell_index + 1}번</b> <span className="text-muted">({b.zones ? TIER_LABEL[b.zones.tier] : ""})</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* 파일 */}
          <section className="grid grid-cols-2 gap-2">
            {order.poster_url ? (
              <a href={order.poster_url} target="_blank" rel="noopener noreferrer" download className="btn btn-ghost btn-sm"><FileDown size={15} /> 포스터 다운로드</a>
            ) : (
              <span className="btn btn-ghost btn-sm cursor-default opacity-50">포스터 없음</span>
            )}
            <a href={`/api/admin/qr/${order.code}`} className="btn btn-ink btn-sm"><QrCode size={15} /> QR PNG 다운로드</a>
          </section>

          {/* 인증샷 */}
          <section>
            <p className="label">부착 인증샷</p>
            {order.proof_photo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={order.proof_photo_url} alt="인증샷" className="mb-2 max-h-56 w-full rounded-lg object-cover" />
            )}
            <label className={`btn btn-ghost btn-sm w-full cursor-pointer ${saving === "proof" ? "pointer-events-none opacity-60" : ""}`}>
              {saving === "proof" ? <Spinner size={15} /> : <ImagePlus size={15} />}
              {order.proof_photo_url ? "인증샷 교체" : "인증샷 업로드"}
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => onProof(e.target.files?.[0])} />
            </label>
            {order.status === "paid" && order.order_type !== "dorm" && <p className="mt-1 text-xs text-muted">업로드하면 상태가 자동으로 &lsquo;게시 중&rsquo;이 돼요.</p>}
          </section>

          {/* 온라인 */}
          {order.online_post && (
            <section className="rounded-xl border border-line p-4">
              <p className="font-bold">온라인 게시 대행 {order.intro_request && <span className="chip ml-1 bg-accent-soft text-accent-dark">소개글 작성 요청</span>}</p>
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-muted">{order.intro_request ? "고객 메모 (참고용)" : "소개글"}</p>
                  {order.intro_text && <CopyButton text={order.intro_text} className="!px-2 !py-1 text-xs" />}
                </div>
                <p className="mt-1 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg bg-paper p-3 text-sm">{order.intro_text || <span className="text-muted">내용 없음</span>}</p>
              </div>
              <label className="mt-3 block">
                <span className="label text-xs">게시 링크</span>
                <div className="flex gap-2">
                  <input className="input py-2 text-sm" value={postUrl} onChange={(e) => setPostUrl(e.target.value)} placeholder="https://..." />
                  <button className="btn btn-ink btn-sm" disabled={!!saving || postUrl === (order.online_post_url ?? "")} onClick={() => save("url", { online_post_url: postUrl })}>
                    {saving === "url" ? <Spinner size={15} /> : "저장"}
                  </button>
                </div>
              </label>
            </section>
          )}

          {/* 메모 */}
          <section>
            <label className="label" htmlFor="note">관리자 메모</label>
            <textarea id="note" className="input min-h-24 text-sm" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Groble 판매 내역 확인, 특이사항 등" />
            <button className="btn btn-ghost btn-sm mt-2" disabled={!!saving || note === (order.admin_note ?? "")} onClick={() => save("note", { admin_note: note })}>
              {saving === "note" ? <Spinner size={15} /> : <Download size={15} className="rotate-180" />} 메모 저장
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}

function LeadsTab({ leads }: { leads: Lead[] }) {
  if (!leads.length) return <EmptyState title="아직 문의가 없어요" message="/contact 페이지로 들어온 문의가 여기에 쌓여요." />;
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-white">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="border-b border-line bg-paper text-left text-xs font-bold text-muted">
          <tr>
            <th className="px-4 py-3">일시</th>
            <th className="px-4 py-3">이름</th>
            <th className="px-4 py-3">연락처</th>
            <th className="px-4 py-3">단체/업체</th>
            <th className="px-4 py-3">내용</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {leads.map((l) => (
            <tr key={l.id} className="align-top hover:bg-paper">
              <td className="whitespace-nowrap px-4 py-3 text-muted tnum">{fmt(l.created_at)}</td>
              <td className="px-4 py-3 font-semibold">{l.name}</td>
              <td className="px-4 py-3"><span className="flex items-center gap-2">{l.contact}<CopyButton text={l.contact} className="!px-2 !py-1 text-xs" /></span></td>
              <td className="px-4 py-3">{l.org}</td>
              <td className="max-w-md whitespace-pre-wrap px-4 py-3">{l.message}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
