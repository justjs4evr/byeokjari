import Link from "next/link";
import { ArrowRight, Check, Clock, Eye, MapPin, Printer, QrCode, Trophy, Plus, Store, Upload, Banknote, Megaphone } from "lucide-react";
import { CampusMap } from "@/components/CampusMap";
import { getZonesWithAvail, remaining } from "@/lib/data";
import { PRICES, won } from "@/lib/pricing";
import { weekRange, weekStart } from "@/lib/week";
import type { ZoneWithAvail } from "@/lib/types";

export const revalidate = 60;

async function loadZones(): Promise<ZoneWithAvail[]> {
  try {
    return await getZonesWithAvail();
  } catch {
    return [];
  }
}

export default async function Home() {
  const zones = await loadZones();
  const w0 = weekStart(0);
  const left = zones.reduce((a, z) => a + remaining(z, w0), 0);

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden border-b border-line">
        <div className="container-x grid items-center gap-12 py-14 md:py-20 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          <div>
            <p className="eyebrow">교내 광고 대행 · 수익 전액 학교 기부</p>
            <h1 className="mt-5 text-[44px] font-black leading-[1.05] tracking-[-0.04em] sm:text-6xl lg:text-[76px]">
              광고,
              <br />
              이제 붙이러
              <br />
              <span className="relative inline-block">
                다니지 마세요
                <span className="absolute -bottom-1 left-0 h-3 w-full -skew-x-6 bg-accent/85 mix-blend-multiply sm:h-4" />
              </span>
            </h1>
            <p className="mt-7 max-w-lg text-lg leading-relaxed text-ink-2">
              포스터 파일만 올려주세요. 인쇄하고, 민족교육관 현관·덕고관 로비 같은 좋은 자리에 붙이고, 끝나면 떼고,
              QR로 몇 명이 봤는지까지 알려드립니다.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/map" className="btn btn-ink px-7 py-4 text-base">
                <MapPin size={18} /> 광고 자리 보기
              </Link>
              <Link href="/apply?type=package" className="btn btn-primary px-7 py-4 text-base">
                패키지 바로 신청 · {won(PRICES.package)} <ArrowRight size={18} />
              </Link>
            </div>
          </div>

          <Link
            href="/map"
            className="group card block rotate-[0.6deg] p-3 shadow-[0_24px_60px_-30px_rgba(22,19,15,0.45)] transition hover:rotate-0 focus-visible:outline-2 focus-visible:outline-accent"
          >
            <div className="flex items-center justify-between px-2 pb-3 pt-1">
              <div>
                <p className="text-xs font-bold text-muted">이번 주 · {weekRange(w0)}</p>
                <p className="text-lg font-black">
                  남은 칸 <span className="tnum text-accent">{zones.length ? left : "—"}</span>
                  <span className="text-muted">개</span>
                </p>
              </div>
              <span className="chip bg-paper-2 text-ink group-hover:bg-ink group-hover:text-paper">
                지도 열기 <ArrowRight size={14} />
              </span>
            </div>
            <CampusMap
              compact
              pins={zones.map((z) => ({ id: z.id, name: z.name, x_pct: z.x_pct, y_pct: z.y_pct, tier: z.tier, soldOut: remaining(z, w0) === 0 }))}
            />
            <div className="flex gap-4 px-2 pb-1 pt-3 text-xs font-semibold text-muted">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-accent" />프리미엄 {won(PRICES.premium)}/주</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-ink-2" />일반 {won(PRICES.standard)}/주</span>
            </div>
          </Link>
        </div>
      </section>

      {/* PROBLEM → SOLUTION */}
      <section className="container-x py-20 md:py-28">
        <p className="eyebrow">왜 벽자리인가</p>
        <h2 className="mt-3 max-w-2xl text-3xl font-black leading-tight tracking-tight sm:text-5xl">
          행사 준비만으로도 바쁜데,
          <br />
          포스터까지 신경 쓰긴 힘들죠.
        </h2>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {[
            {
              n: "01",
              icon: Printer,
              p: "인쇄하러 다니는 시간",
              pd: "프린터실 줄 서고, 테이프 구하고, 건물마다 돌아다니면 한 시간이 그냥 사라져요.",
              s: "파일만 올리면 인쇄·부착·철거까지",
            },
            {
              n: "02",
              icon: Trophy,
              p: "좋은 자리 경쟁",
              pd: "민족교육관 게시판은 늘 꽉 차 있고, 내 포스터는 다른 포스터에 덮이기 일쑤예요.",
              s: "칸 단위 예약으로 자리 보장",
            },
            {
              n: "03",
              icon: Eye,
              p: "효과를 모름",
              pd: "붙여 놓고 나면 몇 명이 봤는지, 신청 링크로 이어졌는지 알 길이 없어요.",
              s: "QR 스캔 수 리포트 제공",
            },
          ].map((c) => (
            <article key={c.n} className="card flex flex-col overflow-hidden">
              <div className="flex-1 p-6 sm:p-7">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black text-muted tnum">{c.n}</span>
                  <c.icon size={22} className="text-muted" />
                </div>
                <h3 className="mt-6 text-2xl font-black tracking-tight">{c.p}</h3>
                <p className="mt-3 leading-relaxed text-ink-2">{c.pd}</p>
              </div>
              <div className="flex items-center gap-3 bg-ink px-6 py-5 text-paper sm:px-7">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent">
                  <Check size={16} strokeWidth={3} />
                </span>
                <span className="font-bold">{c.s}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="scroll-mt-20 border-y border-line bg-paper-2/60 py-20 md:py-28">
        <div className="container-x">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="eyebrow">가격</p>
              <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">A4 한 장, 한 주 단위.</h2>
            </div>
            <p className="max-w-sm text-ink-2">1칸 = A4 1장, 1주 = 월요일 시작. 인쇄·부착·철거 비용이 모두 포함된 가격이에요.</p>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <PriceCard
              title="일반 구역"
              price={PRICES.standard}
              unit="/칸·주"
              items={["충무관 도서관 앞·체육관 등", "인쇄·부착·철거 포함", "원하는 칸 직접 선택"]}
              href="/map"
              cta="자리 고르기"
            />
            <PriceCard
              title="프리미엄 구역"
              price={PRICES.premium}
              unit="/칸·주"
              items={["민족교육관 현관·덕고관 로비", "인쇄·부착·철거 포함", "원하는 칸 직접 선택"]}
              href="/map"
              cta="자리 고르기"
            />
            <PriceCard
              featured
              title="행사 홍보 패키지"
              price={PRICES.package}
              unit="/1주"
              items={["프리미엄 1칸 + 일반 2칸", "인쇄·부착·철거 포함", "QR 스캔 리포트", "칸 자동 배정 또는 직접 선택"]}
              href="/apply?type=package"
              cta="패키지 신청"
            />
            <PriceCard
              title="동아리 월 구독"
              price={PRICES.subscription}
              unit="/월"
              items={["행사 홍보 패키지 월 2회", "운영진이 일정 맞춰 처리", "정기 행사 많은 동아리에 추천"]}
              href="/apply?type=subscription"
              cta="구독 신청"
            />
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="card flex items-center justify-between gap-4 p-5">
              <div className="flex items-center gap-3">
                <Plus size={18} className="text-accent" />
                <div>
                  <p className="font-bold">온라인 게시 대행</p>
                  <p className="text-sm text-muted">먹사팔·광고 게시판에 대신 게시 · 단독 주문 가능</p>
                </div>
              </div>
              <p className="text-xl font-black tnum">+{won(PRICES.online)}</p>
            </div>
            <div className="card flex items-center justify-between gap-4 p-5">
              <div className="flex items-center gap-3">
                <Plus size={18} className="text-accent" />
                <div>
                  <p className="font-bold">소개글 작성 요청</p>
                  <p className="text-sm text-muted">온라인 게시 대행을 고른 경우 · 홍보 문구를 대신 써드려요</p>
                </div>
              </div>
              <p className="text-xl font-black tnum">+{won(PRICES.intro)}</p>
            </div>
          </div>
          {/* 기숙사 가격 줄 */}
          <div className="mt-8 flex items-center gap-3">
            <span className="chip bg-ink text-paper">기숙사</span>
            <span className="text-sm font-semibold text-muted">덕고관 · 거주자가 동의한 자리만 · 인쇄·부착·철거·QR 리포트 포함</span>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { t: "방문 앞", p: PRICES.dorm_door, u: "/문·주", d: "방문 바깥쪽 A4 1장" },
              { t: "옷장", p: PRICES.dorm_wardrobe, u: "/옷장·주", d: "주인이 동의한 옷장 문 바깥쪽" },
              { t: "층 패키지", p: PRICES.dorm_floor, u: "/층·주", d: "한 층의 판매 가능한 방문 전체" },
              { t: "전체 방문 패키지", p: PRICES.dorm_all, u: "/1주", d: "덕고관 판매 가능한 모든 방문" },
            ].map((c) => (
              <Link key={c.t} href="/dorm" className="card group flex items-center justify-between gap-3 p-4 transition hover:border-ink focus-visible:outline-2 focus-visible:outline-accent">
                <span>
                  <span className="block font-bold">{c.t}</span>
                  <span className="block text-xs text-muted">{c.d}</span>
                </span>
                <span className="text-right">
                  <span className="block text-xl font-black tnum">{won(c.p)}</span>
                  <span className="block text-[11px] text-muted">{c.u}</span>
                </span>
              </Link>
            ))}
          </div>
          <p className="mt-5 text-sm text-muted">포스터 디자인은 제공하지 않아요. 완성된 파일(PDF/PNG/JPG)을 올려주세요.</p>
        </div>
      </section>

      {/* 기숙사 안까지 */}
      <section className="container-x pt-20 md:pt-28">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
          <DormIllustration />
          <div>
            <p className="eyebrow">기숙사 안까지</p>
            <h2 className="mt-3 text-3xl font-black leading-tight tracking-tight sm:text-5xl">
              매일 지나가는 방문 앞,
              <br />
              매일 여는 옷장 문.
            </h2>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-2">
              덕고관 1~10층 방문과 옷장 문에 A4 한 장. <b className="text-ink">거주자가 동의한 자리만</b> 팔고, 어떤 광고가 붙는지는 운영진이 미리 심사해요.
              층마다 같은 층 담당자가 붙이고 떼요.
            </p>
            <ul className="mt-6 space-y-2 text-[15px]">
              <li className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-accent" strokeWidth={3} />방문은 방 인원 6명 전원 동의, 옷장은 주인 동의</li>
              <li className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-accent" strokeWidth={3} />동의는 언제든 철회 가능, 철회하면 바로 철거</li>
              <li className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-accent" strokeWidth={3} />층 패키지 {won(PRICES.dorm_floor)} · 전체 방문 {won(PRICES.dorm_all)}</li>
            </ul>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/dorm" className="btn btn-primary px-7 py-4 text-base">덕고관 자리 보기 <ArrowRight size={18} /></Link>
              <Link href="/dorm/consent" className="btn btn-ghost px-7 py-4 text-base">우리 방 동의하기</Link>
            </div>
          </div>
        </div>
      </section>

      {/* B2B */}
      <section className="container-x py-20 md:py-28">
        <div className="grid overflow-hidden rounded-3xl bg-ink text-paper lg:grid-cols-[1.3fr_1fr]">
          <div className="p-8 sm:p-12 lg:p-14">
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-accent">학교 근처 가게·외부 업체</p>
            <h2 className="mt-4 text-3xl font-black leading-tight tracking-tight sm:text-[44px]">
              교내 게시판에 직접 못 올리시나요?
            </h2>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-paper/75">
              먹사팔·광고 게시판에 대신 올려드립니다. 소개글이 있으면 그대로, 없으면 학생들이 읽는 말투로 대신 써드려요.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/apply?type=online_only" className="btn btn-primary px-7 py-4 text-base">
                온라인 게시 신청 · {won(PRICES.online)}부터 <ArrowRight size={18} />
              </Link>
              <Link href="/contact" className="btn border border-paper/25 px-7 py-4 text-base text-paper hover:border-paper hover:bg-paper/10">
                먼저 문의하기
              </Link>
            </div>
          </div>
          <div className="relative hidden border-l border-paper/10 p-10 lg:block">
            <div className="rotate-[-2deg] rounded-xl bg-paper p-5 text-ink shadow-2xl">
              <p className="text-xs font-bold text-muted">먹사팔 · 방금 전</p>
              <p className="mt-2 text-lg font-black">[교문 앞 분식] 기숙사생 떡볶이 20% 할인</p>
              <p className="mt-2 text-sm leading-relaxed text-ink-2">
                야자 끝나고 출출할 때! 학생증 보여주시면 떡볶이·튀김 세트 20% 할인해드려요. 주말 픽업도 가능...
              </p>
              <div className="mt-4 flex items-center gap-2 text-xs font-bold text-accent">
                <Store size={14} /> 벽자리 대행 게시
              </div>
            </div>
            <div className="absolute bottom-10 right-8 rotate-[3deg] rounded-lg bg-accent px-4 py-2 text-sm font-black text-white">
              소개글 대신 써드려요 +{won(PRICES.intro)}
            </div>
          </div>
        </div>
      </section>

      {/* HOW */}
      <section className="border-t border-line py-20 md:py-28">
        <div className="container-x">
          <p className="eyebrow">이용 방법</p>
          <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">세 번이면 끝.</h2>
          <ol className="mt-12 grid gap-8 md:grid-cols-3 md:gap-6">
            {[
              { icon: MapPin, t: "자리 고르고 파일 올리기", d: "지도에서 칸을 고르거나 패키지를 선택하고, 포스터 파일을 올려요." },
              { icon: Banknote, t: "Groble 결제창에서 결제", d: "Groble 결제창에서 카드·간편결제로 결제하면 운영진이 확인하고 결제 완료로 바꿔요." },
              { icon: QrCode, t: "부착·리포트 확인", d: "월요일에 붙이고 인증샷을 올려드려요. 주문 페이지에서 QR 스캔 수를 확인하세요." },
            ].map((s, i) => (
              <li key={s.t} className="relative">
                <div className="flex items-center gap-4">
                  <span className="text-6xl font-black leading-none tracking-tighter text-accent tnum">{i + 1}</span>
                  <span className="h-px flex-1 bg-line" />
                  <s.icon size={22} className="text-muted" />
                </div>
                <h3 className="mt-5 text-xl font-black">{s.t}</h3>
                <p className="mt-2 leading-relaxed text-ink-2">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-line bg-paper-2/60 py-20 md:py-28">
        <div className="container-x grid gap-10 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <p className="eyebrow">자주 묻는 질문</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">궁금한 점</h2>
            <p className="mt-4 text-ink-2">
              더 궁금한 건{" "}
              <Link href="/contact" className="link">광고 문의</Link>
              로 남겨주세요.
            </p>
          </div>
          <div className="divide-y divide-line border-y border-line">
            {[
              { q: "언제 붙나요?", a: "결제가 확인되면 예약한 주의 월요일(이번 주 예약은 확인 당일~다음날)에 인쇄해서 붙여요. 부착하면 주문 페이지에 인증샷이 올라와요." },
              { q: "철거는 어떻게 하나요?", a: "예약한 주가 끝나는 일요일 저녁~월요일 아침에 운영진이 직접 떼어 수거해요. 따로 신경 쓰실 필요 없어요." },
              { q: "환불은 되나요?", a: "부착 전이라면 전액 환불해드려요. 부착 이후에는 환불이 어려워요. 주문번호와 함께 문의처로 연락주세요." },
              { q: "기부는 어떻게 하나요?", a: "해커톤 종료 후 결제 확인된 수익 전액을 학생회를 통해 학교에 기부해요. 기부 내역은 공개할게요." },
            ].map((f) => (
              <details key={f.q} className="group py-1">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-md py-5 text-lg font-bold hover:text-accent focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <Plus size={20} className="shrink-0 transition group-open:rotate-45" />
                </summary>
                <p className="pb-5 pr-8 leading-relaxed text-ink-2">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container-x py-20">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border-2 border-ink p-8 sm:p-12 md:flex-row md:items-center">
          <div>
            <h2 className="text-3xl font-black tracking-tight sm:text-4xl">이번 주 행사, 아직 늦지 않았어요.</h2>
            <p className="mt-2 flex items-center gap-2 text-ink-2">
              <Clock size={16} /> 예약 가능: 이번 주 · 다음 주
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/submit-zone" className="btn btn-ghost">
              <Upload size={16} /> 광고 구역 제보
            </Link>
            <Link href="/apply?type=package" className="btn btn-primary">
              <Megaphone size={16} /> 패키지 신청
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

function PriceCard({
  title,
  price,
  unit,
  items,
  href,
  cta,
  featured,
  save,
}: {
  title: string;
  price: number;
  unit: string;
  items: string[];
  href: string;
  cta: string;
  featured?: boolean;
  save?: string;
}) {
  return (
    <div
      className={`relative flex flex-col rounded-2xl p-6 ${
        featured ? "bg-ink text-paper shadow-[0_24px_50px_-25px_rgba(255,90,31,0.6)] lg:-my-3 lg:py-9" : "card"
      }`}
    >
      {featured && (
        <span className="absolute -top-3 left-6 rounded-full bg-accent px-3 py-1 text-xs font-black text-white">가장 인기</span>
      )}
      <p className={`font-bold ${featured ? "text-paper/70" : "text-muted"}`}>{title}</p>
      <p className="mt-3 flex items-baseline gap-1">
        <span className="text-4xl font-black tracking-tight tnum">{price.toLocaleString("ko-KR")}</span>
        <span className="text-lg font-bold">원</span>
        <span className={`text-sm ${featured ? "text-paper/60" : "text-muted"}`}>{unit}</span>
      </p>
      {save && <p className="mt-1 text-xs font-bold text-accent">{save}</p>}
      <ul className="mt-6 flex-1 space-y-2.5 text-[15px]">
        {items.map((it) => (
          <li key={it} className="flex gap-2">
            <Check size={18} className="mt-0.5 shrink-0 text-accent" strokeWidth={3} />
            {it}
          </li>
        ))}
      </ul>
      <Link href={href} className={`btn mt-7 w-full ${featured ? "btn-primary" : "btn-ghost"}`}>
        {cta}
      </Link>
    </div>
  );
}

function DormIllustration() {
  return (
    <svg viewBox="0 0 520 380" className="w-full" role="img" aria-label="방문과 옷장 문에 붙은 A4 광고 일러스트">
      <rect x="0" y="0" width="520" height="380" rx="24" fill="#efeadf" />
      <rect x="0" y="300" width="520" height="80" rx="0" fill="#e2dbcd" />
      {/* 방문 */}
      <rect x="60" y="60" width="170" height="260" rx="4" fill="#fbfaf6" stroke="#16130f" strokeWidth="4" />
      <circle cx="208" cy="200" r="7" fill="#16130f" />
      <rect x="72" y="40" width="70" height="18" rx="4" fill="#16130f" />
      <text x="107" y="54" fontSize="12" fontWeight="800" fill="#fbfaf6" textAnchor="middle">803호</text>
      <g transform="rotate(-2 145 150)">
        <rect x="100" y="95" width="90" height="127" fill="#ff5a1f" />
        <rect x="112" y="110" width="66" height="10" fill="#fff" />
        <rect x="112" y="128" width="46" height="8" fill="#fff" opacity=".7" />
        <rect x="150" y="186" width="28" height="28" fill="#fff" />
        <rect x="138" y="90" width="18" height="10" fill="#fff" opacity=".8" />
      </g>
      {/* 옷장 */}
      <rect x="290" y="70" width="170" height="250" rx="4" fill="#d9c9a8" stroke="#16130f" strokeWidth="4" />
      <line x1="375" y1="70" x2="375" y2="320" stroke="#16130f" strokeWidth="4" />
      <rect x="362" y="180" width="5" height="34" rx="2" fill="#16130f" />
      <rect x="383" y="180" width="5" height="34" rx="2" fill="#16130f" />
      <g transform="rotate(2 418 150)">
        <rect x="390" y="100" width="58" height="82" fill="#16130f" />
        <rect x="398" y="110" width="42" height="7" fill="#ff5a1f" />
        <rect x="398" y="123" width="30" height="5" fill="#fff" opacity=".7" />
        <rect x="420" y="160" width="18" height="18" fill="#fff" />
      </g>
      <text x="145" y="350" fontSize="15" fontWeight="800" fill="#16130f" textAnchor="middle">방문 앞 {won(PRICES.dorm_door)}</text>
      <text x="375" y="350" fontSize="15" fontWeight="800" fill="#16130f" textAnchor="middle">옷장 {won(PRICES.dorm_wardrobe)}</text>
    </svg>
  );
}
