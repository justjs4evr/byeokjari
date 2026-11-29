import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bookmark, Check, CreditCard, ExternalLink, ImageIcon, MapPin, QrCode, XCircle } from "lucide-react";
import { db, isSupabaseConfigured } from "@/lib/supabase/server";
import { CODE_RE, normalizeCode } from "@/lib/code";
import { CONTACT } from "@/lib/env";
import { ORDER_TYPE_LABEL, TIER_LABEL, won, type Tier } from "@/lib/pricing";
import { weekRange } from "@/lib/week";
import { flowFor, STATUS_LABEL, type Order } from "@/lib/types";
import { CopyButton } from "@/components/CopyButton";
import { grobleCheckoutPlan } from "@/lib/payment";
import { AutoRefresh } from "@/components/AutoRefresh";
import { isDemo } from "@/lib/demo";
import { DemoPayButton } from "@/components/DemoPayButton";
import { NotConfigured } from "@/components/States";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "주문 상세", robots: { index: false } };

type BookingRow = { cell_index: number; week_start: string; zones: { name: string; tier: Tier; building: string | null } | null };

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const code = normalizeCode((await params).code);
  const isNew = (await searchParams).new === "1";
  if (!isSupabaseConfigured())
    return (
      <div className="container-x py-16">
        <NotConfigured />
      </div>
    );
  if (!CODE_RE.test(code)) notFound();

  const { data: order } = await db().from("orders").select("*").eq("code", code).maybeSingle<Order>();
  if (!order) notFound();
  const [{ data: bookings }, { count: scans }] = await Promise.all([
    db().from("bookings").select("cell_index, week_start, zones(name, tier, building)").eq("order_id", order.id).order("week_start"),
    db().from("scans").select("id", { count: "exact", head: true }).eq("order_code", code),
  ]);
  const rows = (bookings ?? []) as unknown as BookingRow[];
  const FLOW = flowFor(order.order_type);
  const stepIdx = FLOW.indexOf(order.status);
  const cancelled = order.status === "cancelled";
  const plan =
    order.status === "pending_payment"
      ? grobleCheckoutPlan({
          order_type: order.order_type,
          total_price: order.total_price,
          code: order.code,
          tier: rows[0]?.zones?.tier ?? null,
          cellCount: rows.length,
          online_post: order.online_post,
          intro_request: order.intro_request,
          dorm: (order as Order & { price_detail?: { dorm?: { doors: number; wardrobes: number; floors: number; all: boolean } | null } | null }).price_detail?.dorm ?? null,
        })
      : null;
  const demo = await isDemo();
  // 웹훅으로 들어온 이 주문의 결제 합계 (나눠 결제 진행 표시용)
  let paidSoFar = 0;
  if (plan && plan.length > 1) {
    const { data: evs } = await db().from("payment_events").select("amount").eq("order_code", order.code).eq("type", "payment.completed");
    paidSoFar = (evs ?? []).reduce((a, e) => a + (e.amount ?? 0), 0);
  }

  return (
    <div className="container-x py-8 md:py-12">
      {order.status === "pending_payment" && plan && <AutoRefresh />}
      {(order as Order & { is_demo?: boolean }).is_demo && (
        <div className="mb-4 rounded-xl bg-[#f3e8ff] px-4 py-3 text-sm font-bold text-[#6b2fb0]">데모 주문이에요 · 실제 결제 없이 결제 완료 처리됐어요</div>
      )}
      {isNew && order.status === "pending_payment" && (
        <div className="mb-6 flex items-center gap-3 rounded-xl bg-ok/10 px-4 py-3 text-ok">
          <Check size={18} strokeWidth={3} />
          <p className="text-sm font-bold">신청이 접수됐어요! Groble 결제창에서 결제하면 예약이 확정돼요.</p>
        </div>
      )}

      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">주문번호</p>
          <h1 className="mt-1 font-mono text-5xl font-black tracking-[0.12em] sm:text-6xl">{order.code}</h1>
          <p className="mt-2 text-ink-2">
            {ORDER_TYPE_LABEL[order.order_type]} · {order.ad_title}
          </p>
        </div>
        <p className="flex items-center gap-2 rounded-lg bg-paper-2 px-3 py-2 text-sm font-semibold text-ink-2">
          <Bookmark size={16} className="text-accent" /> 이 페이지를 북마크하세요. 진행 상황을 여기서 확인해요.
        </p>
      </div>

      {/* 단계 */}
      {cancelled ? (
        <div className="mt-8 flex items-center gap-3 rounded-2xl border border-line bg-white p-5">
          <XCircle className="text-muted" />
          <div>
            <p className="font-black">취소된 주문이에요</p>
            <p className="text-sm text-muted">궁금한 점은 {CONTACT} 로 문의해주세요.</p>
          </div>
        </div>
      ) : (
        <ol className={`mt-8 grid gap-1.5 sm:gap-3 ${FLOW.length === 5 ? "grid-cols-5" : "grid-cols-4"}`}>
          {FLOW.map((s, i) => {
            const done = i < stepIdx;
            const cur = i === stepIdx;
            return (
              <li key={s} aria-current={cur ? "step" : undefined}>
                <div className={`h-1.5 rounded-full ${done || cur ? "bg-accent" : "bg-line"}`} />
                <p className={`mt-2 flex items-center gap-1 text-xs font-bold sm:text-sm ${cur ? "text-ink" : done ? "text-ink-2" : "text-muted"}`}>
                  {done && <Check size={14} strokeWidth={3} className="text-accent" />}
                  <span className="hidden text-muted sm:inline tnum">{i + 1}.</span> {STATUS_LABEL[s]}
                </p>
              </li>
            );
          })}
        </ol>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        {/* 메인 카드 */}
        <div className="space-y-6">
          {order.status === "pending_payment" && (
            <section className="card overflow-hidden">
              <div className="border-b border-line p-6 sm:p-8">
                <p className="text-sm font-bold text-muted">결제할 금액</p>
                <p className="mt-1 text-5xl font-black tracking-tight tnum sm:text-6xl">{won(order.total_price)}</p>
              </div>
              {demo && (
                <div className="border-b border-line bg-[#f3e8ff] p-5 sm:px-8">
                  <p className="text-sm font-bold text-[#6b2fb0]">데모 모드 · 실제 결제 없이 완료 처리해요</p>
                  <DemoPayButton code={order.code} />
                </div>
              )}
              {plan ? (
                <div className="space-y-4 p-6 sm:p-8">
                  <p className="text-[15px] leading-relaxed text-ink-2">
                    <b className="text-ink">Groble 결제창에서 카드·간편결제로 결제</b>해요.
                    {plan.length > 1 && <> 결제창이 상품별로 나뉘어 있어 <b className="text-ink">{plan.length}번</b>에 나눠 결제해요.</>} 주문번호 <b className="font-mono text-ink">{order.code}</b>는 자동으로 함께 넘어가요.
                  </p>
                  <ol className="space-y-2">
                    {plan.map((st, i) => {
                      const done = paidSoFar >= plan.slice(0, i + 1).reduce((a, x) => a + x.amount, 0);
                      const next = !done && (i === 0 || paidSoFar >= plan.slice(0, i).reduce((a, x) => a + x.amount, 0));
                      return (
                        <li key={i}>
                          <a
                            href={st.url}
                            className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3.5 transition focus-visible:outline-2 focus-visible:outline-accent ${
                              done ? "border-ok/30 bg-ok/5" : next ? "border-accent bg-accent text-white hover:bg-accent-dark" : "border-line bg-white hover:border-ink"
                            }`}
                          >
                            <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-black tnum ${done ? "bg-ok text-white" : next ? "bg-white text-accent" : "bg-paper-2 text-ink"}`}>
                              {done ? <Check size={14} strokeWidth={3} /> : i + 1}
                            </span>
                            <span className="min-w-0 flex-1 font-bold">{st.label}</span>
                            <span className="font-black tnum">{won(st.amount)}</span>
                            {!done && <ExternalLink size={16} className="shrink-0 opacity-70" />}
                          </a>
                        </li>
                      );
                    })}
                  </ol>
                  <p className="text-sm text-muted">
                    {plan.length > 1 ? "하나 결제하고 돌아와서 다음 버튼을 누르세요. " : ""}결제가 확인되면 이 페이지가 &lsquo;결제 완료&rsquo;로 바뀌어요.
                  </p>
                </div>
              ) : (
                <div className="space-y-4 p-6 sm:p-8">
                  <div className="rounded-xl bg-paper p-5">
                    <p className="flex items-center gap-2 font-black"><CreditCard size={18} className="text-accent" /> 이 금액은 결제창 준비 중이에요</p>
                    <p className="mt-2 text-sm leading-relaxed text-ink-2">
                      신청은 접수됐고 자리도 잡아뒀어요. 이 금액에 맞는 결제창이 아직 없어요. <b>{CONTACT}</b>로 주문번호와 함께 연락주시면 바로 결제 링크를 열어드려요.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border-2 border-accent bg-accent-soft/50 p-4">
                    <p className="font-black text-accent-dark">주문번호 <span className="font-mono">{order.code}</span>를 꼭 보관해주세요</p>
                    <CopyButton text={order.code} label="번호 복사" className="ml-auto" />
                  </div>
                </div>
              )}
            </section>
          )}

          {order.status === "reviewing" && (
            <section className="card p-6 sm:p-8">
              <p className="text-2xl font-black">결제 확인 · 광고 내용 심사 중이에요.</p>
              <p className="mt-2 leading-relaxed text-ink-2">기숙사 광고는 거주 학생들을 위해 운영진이 내용을 먼저 확인해요. 승인되면 그 층 담당자가 붙이고, 이 페이지에 인증샷이 올라와요.</p>
            </section>
          )}

          {order.status === "paid" && (
            <section className="card p-6 sm:p-8">
              <p className="text-2xl font-black">결제 확인됐어요.</p>
              <p className="mt-2 leading-relaxed text-ink-2">
                {rows.length ? `${weekRange(rows[0].week_start)} 주 월요일에 인쇄해서 붙일게요.` : "운영진이 곧 연락드려 일정을 안내해드려요."} 부착하면 이 페이지에 인증샷이 올라와요.
              </p>
            </section>
          )}

          {(order.status === "posted" || order.status === "ended") && (
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-line p-5">
                <p className="font-black">{order.status === "posted" ? "게시 중이에요" : "게시가 끝났어요"}</p>
                <span className={`chip ${order.status === "posted" ? "bg-accent text-white" : "bg-paper-2 text-muted"}`}>{STATUS_LABEL[order.status]}</span>
              </div>
              <div className="grid gap-px bg-line sm:grid-cols-2">
                <div className="bg-white p-5">
                  <p className="flex items-center gap-1.5 text-sm font-bold text-muted"><QrCode size={15} /> QR 스캔 수</p>
                  <p className="mt-1 text-5xl font-black tnum">{scans ?? 0}<span className="text-xl text-muted">회</span></p>
                </div>
                <div className="bg-white p-5">
                  <p className="flex items-center gap-1.5 text-sm font-bold text-muted"><ExternalLink size={15} /> 온라인 게시</p>
                  {order.online_post_url ? (
                    <a href={order.online_post_url} target="_blank" rel="noopener noreferrer" className="link mt-2 inline-block break-all">게시글 보러 가기 →</a>
                  ) : (
                    <p className="mt-2 text-sm text-muted">{order.online_post ? "링크 등록 대기 중" : "신청하지 않았어요"}</p>
                  )}
                </div>
              </div>
              <div className="border-t border-line p-5">
                <p className="mb-3 flex items-center gap-1.5 text-sm font-bold text-muted"><ImageIcon size={15} /> 부착 인증샷</p>
                {order.proof_photo_url ? (
                  <a href={order.proof_photo_url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-accent">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={order.proof_photo_url} alt="부착 인증샷" className="max-h-96 w-full object-cover" />
                  </a>
                ) : (
                  <p className="rounded-xl bg-paper p-6 text-center text-sm text-muted">인증샷 업로드 대기 중</p>
                )}
              </div>
            </section>
          )}
        </div>

        {/* 주문 정보 */}
        <aside className="card h-fit p-6">
          <p className="font-black">주문 정보</p>
          <dl className="mt-4 space-y-3 text-sm">
            <Row k="신청자">{order.name}{order.org ? ` · ${order.org}` : ""}</Row>
            <Row k="상품">{ORDER_TYPE_LABEL[order.order_type]}</Row>
            <Row k="광고 제목">{order.ad_title}</Row>
            {order.ad_url && <Row k="QR 연결">{<a href={order.ad_url} className="link break-all" target="_blank" rel="noopener noreferrer">{order.ad_url.replace(/^https?:\/\//, "").slice(0, 40)}</a>}</Row>}
            {order.online_post && <Row k="온라인 게시">대행{order.intro_request ? " + 소개글 작성" : ""}</Row>}
            <Row k="신청일">{new Date(order.created_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" })}</Row>
            <Row k="금액"><b className="tnum">{won(order.total_price)}</b></Row>
          </dl>
          {rows.length > 0 && (
            <div className="mt-5 border-t border-dashed border-line pt-4">
              <p className="mb-2 text-sm font-bold">예약된 칸 · {weekRange(rows[0].week_start)}</p>
              <ul className="space-y-1.5">
                {rows.map((b, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm">
                    <MapPin size={14} className={b.zones?.tier === "premium" ? "text-accent" : "text-muted"} />
                    <span className="font-semibold">{b.zones?.name}</span>
                    <span className="text-muted">{b.zones?.building?.startsWith("덕고관") ? "A4 1장" : `${b.cell_index + 1}번 칸 · ${b.zones ? TIER_LABEL[b.zones.tier] : ""}`}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-6 text-xs text-muted">변경·환불 문의: {CONTACT} (주문번호 {order.code})</p>
          <Link href="/" className="btn btn-ghost btn-sm mt-4 w-full">홈으로</Link>
        </aside>
      </div>
    </div>
  );
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="w-20 shrink-0 text-muted">{k}</dt>
      <dd className="min-w-0 flex-1 font-medium">{children}</dd>
    </div>
  );
}
