"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { AlertCircle, ArrowRight, Check, FileText, Lock, MapPin, Paperclip, RefreshCw, ShieldCheck, Sparkles, X } from "lucide-react";
import { createOrder, type CreateOrderInput } from "@/app/actions/order";
import { uploadFile } from "@/lib/upload-client";
import { remaining } from "@/lib/avail";
import { calcPrice, ORDER_TYPE_LABEL, PRICES, TIER_LABEL, won, type OrderType } from "@/lib/pricing";
import { weekRange } from "@/lib/week";
import type { ZoneWithAvail } from "@/lib/types";
import { Spinner } from "@/components/States";

interface Props {
  initialType: OrderType;
  zones: ZoneWithAvail[];
  weeks: { value: string; label: string }[];
  initialZoneId: string | null;
  initialWeek: string;
  initialCells: number[];
  dorm?: DormPreview | null;
}

export interface DormPreview {
  week: string;
  items: string[];
  floors: number[];
  all: boolean;
  labels: string[];
  counts: { doors: number; wardrobes: number; floors: number; all: boolean };
  problems: string[];
}

type Upload = { state: "idle" } | { state: "uploading"; name: string } | { state: "done"; name: string; url: string } | { state: "error"; message: string };

const MAX = 10 * 1024 * 1024;
const POSTER_TYPES = ["application/pdf", "image/png", "image/jpeg"];

export function ApplyForm({ initialType, zones, weeks, initialZoneId, initialWeek, initialCells, dorm }: Props) {
  const router = useRouter();
  const [type, setType] = useState<OrderType>(initialType);
  const zone = zones.find((z) => z.id === initialZoneId) ?? null;
  const [week, setWeek] = useState(initialWeek);
  const [cells, setCells] = useState<number[]>(initialCells);
  const [extraTaken, setExtraTaken] = useState<Record<string, number[]>>({});

  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [org, setOrg] = useState("");
  const [adTitle, setAdTitle] = useState("");
  const [adUrl, setAdUrl] = useState("");
  const [poster, setPoster] = useState<Upload>({ state: "idle" });
  const [onlinePostRaw, setOnlinePost] = useState(initialType === "online_only");
  const [introMode, setIntroMode] = useState<"write" | "request" | null>(null);
  const [introText, setIntroText] = useState("");
  const [autoAssign, setAutoAssign] = useState(true);
  const [prefP, setPrefP] = useState("");
  const [prefS, setPrefS] = useState("");
  const [agree, setAgree] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const [fieldErrs, setFieldErrs] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);

  const onlinePost = type === "online_only" ? true : type === "subscription" ? false : onlinePostRaw;
  const introRequest = onlinePost && introMode === "request";
  const needsPoster = type === "cells" || type === "package" || type === "dorm";
  const takenNow = useMemo(() => new Set([...(zone?.taken[week] ?? []), ...(extraTaken[week] ?? [])]), [zone, week, extraTaken]);

  const price = calcPrice({ type, cellTiers: zone ? cells.map(() => zone.tier) : [], onlinePost, introRequest, dorm: dorm?.counts });
  const premiumZones = zones.filter((z) => z.tier === "premium");
  const standardZones = zones.filter((z) => z.tier === "standard");
  const pkgAvail =
    premiumZones.reduce((a, z) => a + remaining(z, week), 0) >= 1 && standardZones.reduce((a, z) => a + remaining(z, week), 0) >= 2;

  const switchType = (t: OrderType) => {
    setType(t);
    setError(null);
    if (t === "online_only") setOnlinePost(true);
  };

  async function onFile(f: File | undefined) {
    if (!f) return;
    if (!POSTER_TYPES.includes(f.type)) return setPoster({ state: "error", message: "PDF, PNG, JPG 파일만 올릴 수 있어요." });
    if (f.size > MAX) return setPoster({ state: "error", message: "10MB 이하 파일만 올릴 수 있어요." });
    setPoster({ state: "uploading", name: f.name });
    try {
      const url = await uploadFile(f, "poster");
      setPoster({ state: "done", name: f.name, url });
      setFieldErrs(({ poster: _p, ...rest }) => rest); // eslint-disable-line @typescript-eslint/no-unused-vars
    } catch (e) {
      setPoster({ state: "error", message: e instanceof Error ? e.message : "업로드에 실패했어요." });
    }
  }

  function fail(message: string, field?: string) {
    setError({ message, field });
    setFieldErrs(field ? { [field]: message } : {});
    requestAnimationFrame(() => {
      const el = document.querySelector(field ? `[data-field="${field}"]` : "[data-form-error]");
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    // 클라이언트 1차 검증 (서버에서 다시 검증) — 빠진 항목을 한 번에 모두 표시
    const errs: Record<string, string> = {};
    if (type === "cells" && !cells.length) errs.cells = "칸을 하나 이상 선택해주세요.";
    if (type === "package" && !pkgAvail) errs.week = "이 주차에는 패키지로 배정할 칸이 부족해요. 다른 주차를 골라주세요.";
    if (type === "dorm" && (!dorm || !dorm.labels.length)) errs.dorm = "기숙사 자리를 먼저 골라주세요.";
    if (!name.trim()) errs.name = "이름을 입력해주세요.";
    if (!contact.trim()) errs.contact = "연락처를 입력해주세요.";
    if (!adTitle.trim()) errs.adTitle = "광고 제목을 입력해주세요.";
    if (needsPoster && poster.state === "uploading") errs.poster = "포스터 업로드가 끝날 때까지 기다려주세요.";
    else if (needsPoster && poster.state !== "done") errs.poster = "포스터 파일을 올려주세요.";
    if (onlinePost && !introMode) errs.intro = "소개글을 직접 쓸지, 작성을 요청할지 골라주세요.";
    else if (onlinePost && introMode === "write" && !introText.trim()) errs.intro = "소개글을 입력해주세요.";
    if (!agree) errs.agree = "개인정보 수집·이용에 동의해주세요.";
    const keys = Object.keys(errs);
    if (keys.length) {
      setFieldErrs(errs);
      setError({ message: keys.length === 1 ? errs[keys[0]] : `확인이 필요한 항목이 ${keys.length}개 있어요. 빨간 표시를 확인해주세요.`, field: keys[0] });
      requestAnimationFrame(() => document.querySelector(`[data-field="${keys[0]}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
      return;
    }

    setSubmitting(true);
    setError(null);
    setFieldErrs({});
    const payload: CreateOrderInput = {
      type,
      zoneId: zone?.id,
      week,
      cells,
      name,
      contact,
      org,
      adTitle,
      adUrl,
      posterUrl: poster.state === "done" ? poster.url : undefined,
      onlinePost,
      introText,
      introRequest,
      autoAssign,
      prefPremiumZone: prefP || undefined,
      prefStandardZone: prefS || undefined,
      agree,
      dorm: dorm ? { items: dorm.items, floors: dorm.floors, all: dorm.all } : undefined,
    };
    try {
      const res = await createOrder(payload);
      if (res.ok) {
        // 그로블 결제 후 돌아오는 /orders 에서 바로 찾을 수 있게 기억해둔다
        try {
          localStorage.setItem("bj_last_order", JSON.stringify({ code: res.code, at: Date.now() }));
        } catch {}
        if (res.payUrl) window.location.assign(res.payUrl);
        else router.push(`/orders/${res.code}?new=1`);
        return;
      }
      if (res.conflict && res.takenCells) {
        setExtraTaken((m) => ({ ...m, [week]: res.takenCells! }));
        setCells((cs) => cs.filter((c) => !res.takenCells!.includes(c)));
        fail(res.error, "cells");
      } else fail(res.error, res.field);
    } catch {
      fail("네트워크 오류가 발생했어요. 다시 시도해주세요.");
    }
    setSubmitting(false);
  }

  const fieldErr = (f: string) => fieldErrs[f] ?? null;

  return (
    <form onSubmit={submit} noValidate className="grid gap-8 lg:grid-cols-[1fr_380px] lg:gap-12">
      <div className="min-w-0">
        <p className="eyebrow">신청하기</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{ORDER_TYPE_LABEL[type]}</h1>

        {/* 유형 */}
        {type !== "dorm" && (
        <div role="tablist" aria-label="주문 유형" className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(["package", "cells", "online_only", "subscription"] as OrderType[]).map((t) => {
            const disabled = t === "cells" && !zone;
            const sel = type === t;
            const label = { package: "패키지", cells: "칸 직접", online_only: "온라인 게시만", subscription: "월 구독", dorm: "기숙사" }[t];
            const price = { package: PRICES.package, cells: null, online_only: PRICES.online, subscription: PRICES.subscription, dorm: null }[t];
            return disabled ? (
              <Link
                key={t}
                href="/map"
                className="flex flex-col rounded-xl border border-dashed border-line px-3 py-3 text-left text-sm hover:border-ink focus-visible:outline-2 focus-visible:outline-accent"
              >
                <span className="font-bold">{label}</span>
                <span className="text-xs text-muted">지도에서 고르기 →</span>
              </Link>
            ) : (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={sel}
                onClick={() => switchType(t)}
                className={`flex flex-col rounded-xl border px-3 py-3 text-left text-sm transition focus-visible:outline-2 focus-visible:outline-accent ${
                  sel ? "border-ink bg-ink text-paper" : "border-line bg-white hover:border-ink"
                }`}
              >
                <span className="font-bold">{label}</span>
                <span className={`text-xs tnum ${sel ? "text-paper/70" : "text-muted"}`}>{price ? won(price) : `${cells.length}칸 선택`}</span>
              </button>
            );
          })}
        </div>
        )}

        {error && (
          <div data-form-error role="alert" className="mt-6 flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-danger">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <p className="text-sm font-semibold">{error.message}</p>
          </div>
        )}

        {/* 칸/주차 */}
        {type === "cells" && zone && (
          <Section n={1} title="예약할 칸">
            <div data-field="cells" className="rounded-xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 font-bold">
                  <MapPin size={16} className="text-accent" /> {zone.name}
                  <span className="chip bg-paper-2 text-ink-2">{TIER_LABEL[zone.tier]}</span>
                </p>
                <Link href={`/zones/${zone.id}`} className="link text-sm">구역 바꾸기</Link>
              </div>
              <WeekTabs weeks={weeks} week={week} onChange={(w) => { setWeek(w); setCells([]); }} />
              <div className="mt-4 grid max-w-md gap-2" style={{ gridTemplateColumns: `repeat(${zone.grid_cols}, minmax(0,1fr))` }}>
                {Array.from({ length: zone.total }).map((_, i) => {
                  const t = takenNow.has(i);
                  const s = cells.includes(i);
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={t}
                      aria-pressed={s}
                      aria-label={`${i + 1}번 칸${t ? " 예약됨" : ""}`}
                      onClick={() => setCells((cs) => (s ? cs.filter((x) => x !== i) : [...cs, i].sort((a, b) => a - b)))}
                      className={`grid aspect-[3/4] place-items-center rounded-md border text-sm font-black transition focus-visible:outline-2 focus-visible:outline-accent ${
                        t ? "cursor-not-allowed border-transparent bg-paper-2 text-muted/50" : s ? "border-accent bg-accent text-white" : "border-line bg-white hover:border-ink"
                      }`}
                    >
                      {t ? <Lock size={14} /> : s ? <Check size={16} strokeWidth={3} /> : i + 1}
                    </button>
                  );
                })}
              </div>
              {fieldErr("cells") && <FieldError>{fieldErr("cells")}</FieldError>}
            </div>
          </Section>
        )}

        {type === "dorm" && (
          <Section n={1} title="기숙사 자리">
            <div data-field="dorm" className="rounded-xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold">덕고관 · {weeks.find((w) => w.value === dorm?.week)?.label} {dorm ? weekRange(dorm.week) : ""}</p>
                <Link href="/dorm" className="link text-sm">자리 바꾸기</Link>
              </div>
              {dorm?.labels.length ? (
                <ul className="mt-3 grid max-h-56 gap-1 overflow-y-auto text-sm sm:grid-cols-2">
                  {dorm.labels.map((l) => (
                    <li key={l} className="flex items-center gap-1.5"><Check size={13} className="shrink-0 text-accent" strokeWidth={3} />{l}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted">선택한 자리가 없어요. <Link href="/dorm" className="link">덕고관 평면도에서 고르기</Link></p>
              )}
              {dorm?.problems.map((p) => <FieldError key={p}>{p}</FieldError>)}
              {fieldErr("dorm") && <FieldError>{fieldErr("dorm")}</FieldError>}
              <p className="mt-3 text-xs text-muted">결제가 확인되면 운영진이 광고 내용을 심사한 뒤 층 담당자가 붙여요. 거주자 동의한 자리만 판매돼요.</p>
            </div>
          </Section>
        )}

        {type === "package" && (
          <Section n={1} title="게시 주차와 칸 배정">
            <div data-field="week" className="rounded-xl border border-line bg-white p-4">
              <WeekTabs weeks={weeks} week={week} onChange={setWeek} />
              {!pkgAvail && <FieldError>이 주차에는 패키지로 배정할 칸이 부족해요. 다른 주차를 골라주세요.</FieldError>}
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <Choice checked={autoAssign} onClick={() => setAutoAssign(true)} title="칸 자동 배정 (추천)" desc="남은 칸 중 노출 좋은 자리로 분산 배정해요." />
                <Choice checked={!autoAssign} onClick={() => setAutoAssign(false)} title="구역 직접 고르기" desc="원하는 구역을 고르면 그 안에서 배정해요." />
              </div>
              {!autoAssign && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="label">프리미엄 1칸</span>
                    <select className="input" value={prefP} onChange={(e) => setPrefP(e.target.value)}>
                      <option value="">상관없음</option>
                      {premiumZones.map((z) => (
                        <option key={z.id} value={z.id} disabled={!remaining(z, week)}>
                          {z.name} ({remaining(z, week) ? `${remaining(z, week)}칸 남음` : "마감"})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="label">일반 2칸</span>
                    <select className="input" value={prefS} onChange={(e) => setPrefS(e.target.value)}>
                      <option value="">상관없음</option>
                      {standardZones.map((z) => (
                        <option key={z.id} value={z.id} disabled={!remaining(z, week)}>
                          {z.name} ({remaining(z, week) ? `${remaining(z, week)}칸 남음` : "마감"})
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="text-xs text-muted sm:col-span-2">고른 구역이 그새 마감되면 비슷한 다른 구역으로 배정돼요.</p>
                </div>
              )}
            </div>
          </Section>
        )}

        {type === "subscription" && (
          <div className="mt-8 rounded-xl bg-paper-2 p-4 text-sm leading-relaxed text-ink-2">
            월 구독은 <b>행사 홍보 패키지를 한 달에 2회</b> 이용할 수 있어요. 결제 확인 후 운영진이 연락드려 게시 일정을 잡아요.
            포스터는 지금 올려도 되고, 나중에 보내주셔도 돼요.
          </div>
        )}

        {/* 신청자 정보 */}
        <Section n={type === "online_only" || type === "subscription" ? 1 : 2} title="신청자 정보">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="이름" required field="name" error={fieldErr("name")}>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="홍길동" aria-invalid={!!fieldErr("name")} />
            </Field>
            <Field label="연락처" required field="contact" error={fieldErr("contact")} hint="결제 확인·게시 안내를 드려요">
              <input className="input" value={contact} onChange={(e) => setContact(e.target.value)} autoComplete="tel" placeholder="010-0000-0000 또는 인스타 아이디" aria-invalid={!!fieldErr("contact")} />
            </Field>
            <Field label={type === "online_only" ? "업체명" : "단체/동아리명"} field="org" className="sm:col-span-2">
              <input className="input" value={org} onChange={(e) => setOrg(e.target.value)} placeholder={type === "online_only" ? "교문 앞 분식" : "밴드부 ○○○"} />
            </Field>
          </div>
        </Section>

        {/* 광고 정보 */}
        <Section n={type === "online_only" || type === "subscription" ? 2 : 3} title="광고 내용">
          <div className="grid gap-4">
            <Field label="광고 제목" required field="adTitle" error={fieldErr("adTitle")}>
              <input className="input" value={adTitle} onChange={(e) => setAdTitle(e.target.value)} placeholder="12/5(금) 밴드부 정기공연" aria-invalid={!!fieldErr("adTitle")} />
            </Field>
            <Field label="링크 URL" field="adUrl" error={fieldErr("adUrl")} hint="QR 코드가 연결될 곳이에요 (신청 폼, 인스타 등). 없으면 비워두세요.">
              <input className="input" value={adUrl} onChange={(e) => setAdUrl(e.target.value)} inputMode="url" placeholder="https://forms.gle/..." aria-invalid={!!fieldErr("adUrl")} />
            </Field>

            {type !== "online_only" && (
              <div data-field="poster">
                <span className="label">
                  포스터 파일 {needsPoster ? <span className="text-accent">*</span> : <span className="font-medium text-muted">(선택)</span>}
                </span>
                <input ref={fileRef} type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} tabIndex={-1} />
                {poster.state === "done" ? (
                  <div className="flex items-center gap-3 rounded-xl border border-ok/30 bg-ok/5 px-4 py-3">
                    <FileText size={20} className="shrink-0 text-ok" />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{poster.name}</span>
                    <span className="chip bg-ok/10 text-ok"><Check size={12} strokeWidth={3} />업로드 완료</span>
                    <button type="button" onClick={() => fileRef.current?.click()} className="rounded-md p-1.5 text-muted hover:bg-white hover:text-ink focus-visible:outline-2 focus-visible:outline-accent" aria-label="다른 파일로 바꾸기">
                      <RefreshCw size={16} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      onFile(e.dataTransfer.files?.[0]);
                    }}
                    disabled={poster.state === "uploading"}
                    className={`flex w-full flex-col items-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition hover:border-ink hover:bg-white focus-visible:outline-2 focus-visible:outline-accent ${
                      fieldErr("poster") || poster.state === "error" ? "border-danger/50 bg-danger/5" : "border-line bg-paper"
                    }`}
                  >
                    {poster.state === "uploading" ? (
                      <>
                        <Spinner size={22} className="text-accent" />
                        <span className="mt-2 text-sm font-semibold">{poster.name} 올리는 중…</span>
                      </>
                    ) : (
                      <>
                        <Paperclip size={22} className="text-muted" />
                        <span className="mt-2 font-bold">파일 선택 또는 끌어다 놓기</span>
                        <span className="mt-1 text-xs text-muted">PDF · PNG · JPG, 10MB 이하 · A4 비율 권장</span>
                      </>
                    )}
                  </button>
                )}
                {poster.state === "error" && <FieldError>{poster.message}</FieldError>}
                {fieldErr("poster") && poster.state !== "error" && <FieldError>{fieldErr("poster")}</FieldError>}
                <p className="mt-1.5 text-xs text-muted">디자인은 제공하지 않아요. 완성된 파일을 올려주세요.</p>
              </div>
            )}
          </div>
        </Section>

        {/* 온라인 게시 */}
        {type !== "subscription" && (
          <Section n={type === "online_only" ? 3 : 4} title="온라인 게시 대행">
            <div data-field="intro" className="space-y-3">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition hover:border-ink ${
                  onlinePost ? "border-ink bg-white" : "border-line bg-white"
                } ${type === "online_only" ? "cursor-default" : ""}`}
              >
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-[#ff5a1f]"
                  checked={onlinePost}
                  disabled={type === "online_only"}
                  onChange={(e) => setOnlinePost(e.target.checked)}
                />
                <span className="flex-1">
                  <span className="flex items-center justify-between gap-2 font-bold">
                    먹사팔·광고 게시판에 대신 올리기 <span className="tnum text-accent">+{won(PRICES.online)}</span>
                  </span>
                  <span className="mt-0.5 block text-sm text-muted">
                    {type === "online_only" ? "온라인 게시만 신청하는 주문이에요." : "포스터와 함께 교내 온라인 게시판에도 홍보해요."}
                  </span>
                </span>
              </label>

              {onlinePost && (
                <div className="rounded-xl border border-line bg-white p-4">
                  <p className="text-sm font-bold">소개글 <span className="text-accent">*</span></p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <Choice checked={introMode === "write"} onClick={() => setIntroMode("write")} title="직접 쓸게요" desc="보내주신 글을 그대로 올려요." />
                    <Choice
                      checked={introMode === "request"}
                      onClick={() => setIntroMode("request")}
                      title={`작성 요청 +${won(PRICES.intro)}`}
                      desc="학생들이 읽는 말투로 대신 써드려요."
                      icon={<Sparkles size={14} className="text-accent" />}
                    />
                  </div>
                  {introMode && (
                    <div className="mt-3">
                      <textarea
                        className="input min-h-32 resize-y"
                        value={introText}
                        onChange={(e) => setIntroText(e.target.value)}
                        maxLength={3000}
                        aria-invalid={!!fieldErr("intro")}
                        placeholder={
                          introMode === "write"
                            ? "게시판에 올라갈 소개글을 입력해주세요."
                            : "(선택) 꼭 들어가야 할 내용을 적어주세요. 예: 메뉴, 할인 조건, 영업시간, 위치"
                        }
                      />
                      <p className="mt-1 text-right text-xs text-muted tnum">{introText.length}/3000</p>
                    </div>
                  )}
                  {fieldErr("intro") && <FieldError>{fieldErr("intro")}</FieldError>}
                </div>
              )}
            </div>
          </Section>
        )}

        {/* 동의 */}
        <div data-field="agree" className="mt-8 rounded-xl bg-paper-2 p-4">
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-[#ff5a1f]" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span className="text-sm">
              <b>개인정보 수집·이용에 동의합니다 (필수)</b>
              <span className="mt-1 block text-muted">
                수집 항목: 이름, 연락처, 단체명 · 목적: 주문 처리 및 게시 안내 · 보유 기간: 게시 종료 후 30일 (해커톤 종료 후 파기)
              </span>
            </span>
          </label>
          {fieldErr("agree") && <FieldError>{fieldErr("agree")}</FieldError>}
        </div>
      </div>

      {/* 요약 */}
      <aside>
        <div className="card sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto">
          <div className="bg-ink p-5 text-paper">
            <p className="text-xs font-bold text-paper/60">주문 요약</p>
            <p className="mt-1 text-lg font-black">{ORDER_TYPE_LABEL[type]}</p>
            {(type === "cells" || type === "package" || type === "dorm") && (
              <p className="text-sm text-paper/70">{weeks.find((w) => w.value === week)?.label} · {weekRange(week)}</p>
            )}
          </div>
          <div className="p-5">
            {type === "cells" && zone && (
              <p className="mb-3 text-sm text-ink-2">
                {zone.name} · {cells.length ? <b className="tnum">{cells.map((c) => c + 1).join(", ")}번</b> : <span className="text-danger">칸 미선택</span>}
              </p>
            )}
            {type === "package" && (
              <p className="mb-3 text-sm text-ink-2">{autoAssign ? "칸 자동 배정" : "선호 구역 기준 배정"} · 프리미엄 1 + 일반 2 · QR 리포트</p>
            )}
            <ul className="space-y-2 text-sm">
              {price.lines.map((l) => (
                <li key={l.label} className="flex justify-between gap-3">
                  <span className="text-ink-2">{l.label}</span>
                  <span className="font-semibold tnum">{won(l.amount)}</span>
                </li>
              ))}
              {!price.lines.length && <li className="text-muted">항목을 선택하세요</li>}
            </ul>
            <div className="mt-4 flex items-baseline justify-between border-t border-dashed border-line pt-4">
              <span className="font-bold">결제 금액</span>
              <span className="text-3xl font-black tnum text-ink">{won(price.total)}</span>
            </div>
            <button type="submit" disabled={submitting || poster.state === "uploading"} className="btn btn-primary mt-5 w-full py-4 text-base">
              {submitting ? (
                <>
                  <Spinner /> 신청 중…
                </>
              ) : (
                <>
                  신청하고 결제하기 <ArrowRight size={18} />
                </>
              )}
            </button>
            <p className="mt-3 flex items-start gap-1.5 text-xs text-muted">
              <ShieldCheck size={14} className="mt-px shrink-0" />
              주문이 저장되면 Groble 결제창에서 카드·간편결제로 결제해요. 금액은 서버에서 다시 계산돼요.
            </p>
          </div>
        </div>
      </aside>
    </form>
  );
}

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="mb-4 flex items-center gap-3 text-lg font-black">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-sm text-paper tnum">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Field({
  label,
  required,
  hint,
  error,
  field,
  className = "",
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string | null;
  field: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label data-field={field} className={`block ${className}`}>
      <span className="label">
        {label} {required && <span className="text-accent">*</span>}
      </span>
      {children}
      {error ? <FieldError>{error}</FieldError> : hint ? <span className="mt-1.5 block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

function FieldError({ children }: { children: React.ReactNode }) {
  return (
    <span className="mt-1.5 flex items-center gap-1 text-sm font-semibold text-danger">
      <X size={14} /> {children}
    </span>
  );
}

function Choice({ checked, onClick, title, desc, icon }: { checked: boolean; onClick: () => void; title: string; desc: string; icon?: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onClick}
      className={`flex items-start gap-3 rounded-lg border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-accent ${
        checked ? "border-accent bg-accent-soft/50" : "border-line bg-white hover:border-ink"
      }`}
    >
      <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 ${checked ? "border-accent" : "border-line"}`}>
        {checked && <span className="h-2 w-2 rounded-full bg-accent" />}
      </span>
      <span>
        <span className="flex items-center gap-1 text-sm font-bold">{icon}{title}</span>
        <span className="block text-xs text-muted">{desc}</span>
      </span>
    </button>
  );
}

function WeekTabs({ weeks, week, onChange }: { weeks: { value: string; label: string }[]; week: string; onChange: (w: string) => void }) {
  return (
    <div role="tablist" aria-label="주차" className="mt-3 flex w-full rounded-lg bg-paper-2 p-1 sm:w-auto sm:inline-flex">
      {weeks.map((w) => (
        <button
          key={w.value}
          type="button"
          role="tab"
          aria-selected={week === w.value}
          onClick={() => onChange(w.value)}
          className={`flex-1 whitespace-nowrap rounded-md px-3 py-2 text-[13px] font-bold transition focus-visible:outline-2 focus-visible:outline-accent sm:text-sm ${
            week === w.value ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
          }`}
        >
          {w.label} <span className="font-medium text-muted tnum">{weekRange(w.value)}</span>
        </button>
      ))}
    </div>
  );
}
