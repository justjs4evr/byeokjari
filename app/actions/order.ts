"use server";
import { db, isOurStorageUrl, isSupabaseConfigured } from "@/lib/supabase/server";
import { generateOrderCode } from "@/lib/code";
import { calcPrice, normalizeOptions, PACKAGE_CELLS, type OrderType, type Tier } from "@/lib/pricing";
import { isBookableWeek } from "@/lib/week";
import type { Zone } from "@/lib/types";
import { loadDormZones, sellableMap } from "@/lib/dorm-data";
import { TEACHER_ROOM } from "@/lib/dorm";
import { grobleCheckoutPlan } from "@/lib/payment";
import { isDemo } from "@/lib/demo";

export interface CreateOrderInput {
  type: OrderType;
  zoneId?: string;
  week?: string;
  cells?: number[];
  name: string;
  contact: string;
  org?: string;
  adTitle: string;
  adUrl?: string;
  posterUrl?: string;
  onlinePost?: boolean;
  introText?: string;
  introRequest?: boolean;
  autoAssign?: boolean;
  prefPremiumZone?: string;
  prefStandardZone?: string;
  agree: boolean;
  /** type=dorm: 개별 칸(zone id), 층 패키지(층 번호), 전체 방문 패키지 */
  dorm?: { items?: string[]; floors?: number[]; all?: boolean };
}

export type CreateOrderResult =
  | { ok: true; code: string; payUrl: string | null }
  | { ok: false; error: string; field?: string; conflict?: boolean; takenCells?: number[] };

const TYPES: OrderType[] = ["cells", "package", "online_only", "subscription", "dorm"];
const clean = (s: unknown, max = 200) => (typeof s === "string" ? s.trim().slice(0, max) : "");

function normalizeUrl(raw: string) {
  if (!raw) return null;
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(withScheme);
    if (!["http:", "https:"].includes(u.protocol) || !u.hostname.includes(".")) return undefined;
    return u.toString();
  } catch {
    return undefined;
  }
}

export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  if (!isSupabaseConfigured()) return { ok: false, error: "서버 설정이 아직 끝나지 않았어요. 문의처로 연락주세요." };

  const type = input.type;
  if (!TYPES.includes(type)) return { ok: false, error: "잘못된 주문 유형이에요." };

  const name = clean(input.name, 40);
  const contact = clean(input.contact, 80);
  const org = clean(input.org, 60) || null;
  const adTitle = clean(input.adTitle, 100);
  if (!name) return { ok: false, error: "이름을 입력해주세요.", field: "name" };
  if (!contact) return { ok: false, error: "연락처를 입력해주세요.", field: "contact" };
  if (!adTitle) return { ok: false, error: "광고 제목을 입력해주세요.", field: "adTitle" };
  if (!input.agree) return { ok: false, error: "개인정보 수집·이용에 동의해주세요.", field: "agree" };

  const adUrl = normalizeUrl(clean(input.adUrl, 500));
  if (adUrl === undefined) return { ok: false, error: "링크 주소 형식이 올바르지 않아요.", field: "adUrl" };

  const needsPoster = type === "cells" || type === "package" || type === "dorm";
  const posterUrl = clean(input.posterUrl, 500) || null;
  if (needsPoster && !posterUrl) return { ok: false, error: "포스터 파일을 올려주세요.", field: "poster" };
  if (posterUrl && !isOurStorageUrl(posterUrl)) return { ok: false, error: "포스터 파일을 다시 올려주세요.", field: "poster" };

  const { onlinePost, introRequest } = normalizeOptions({ type, onlinePost: input.onlinePost, introRequest: input.introRequest });
  const introText = onlinePost ? clean(input.introText, 3000) || null : null;
  if (onlinePost && !introText && !introRequest)
    return { ok: false, error: "소개글을 입력하거나 '소개글 작성 요청'을 선택해주세요.", field: "intro" };

  const week = clean(input.week, 10);
  if (needsPoster && !isBookableWeek(week)) return { ok: false, error: "예약 가능한 주차가 아니에요. 다시 선택해주세요.", field: "week" };

  // ── 칸 검증 + 가격 재계산
  let cellZone: Zone | null = null;
  let cells: number[] = [];
  if (type === "cells") {
    const { data: z } = await db().from("zones").select("*").eq("id", clean(input.zoneId, 40)).eq("status", "approved").eq("kind", "board").maybeSingle();
    if (!z) return { ok: false, error: "구역을 찾을 수 없어요. 지도에서 다시 골라주세요." };
    cellZone = z as Zone;
    const max = cellZone.grid_cols * cellZone.grid_rows;
    cells = [...new Set((input.cells ?? []).map(Number))].filter((n) => Number.isInteger(n) && n >= 0 && n < max).sort((a, b) => a - b);
    if (!cells.length) return { ok: false, error: "칸을 하나 이상 선택해주세요.", field: "cells" };
  }

  // ── 기숙사: 판매 가능·미예약 칸 확정 (isSellable 단일 규칙)
  let dormZoneIds: string[] = [];
  let dormCounts = { doors: 0, wardrobes: 0, floors: 0, all: false };
  if (type === "dorm") {
    const r = await resolveDorm(week, input.dorm ?? {});
    if ("error" in r && r.error) return { ok: false, error: r.error, field: "dorm", conflict: r.conflict };
    if (!("ids" in r) || !r.ids || !r.counts) return { ok: false, error: "자리를 다시 골라주세요.", field: "dorm" };
    dormZoneIds = r.ids;
    dormCounts = r.counts;
  }

  const { total } = calcPrice({
    type,
    cellTiers: cellZone ? cells.map(() => cellZone!.tier) : [],
    onlinePost,
    introRequest,
    dorm: dormCounts,
  });

  // ── 주문 저장 (주문번호 충돌 시 재시도)
  let order: { id: string; code: string } | null = null;
  for (let i = 0; i < 6 && !order; i++) {
    const { data, error } = await db()
      .from("orders")
      .insert({
        code: generateOrderCode(),
        order_type: type,
        name,
        contact,
        org,
        ad_title: adTitle,
        ad_url: adUrl,
        poster_url: posterUrl,
        online_post: onlinePost,
        intro_text: introText,
        intro_request: introRequest,
        total_price: total,
        price_detail: { cells: cells.length, tier: cellZone?.tier ?? null, online: onlinePost, intro: introRequest, dorm: type === "dorm" ? dormCounts : null },
      })
      .select("id, code")
      .single();
    if (data) order = data;
    else if (error?.code !== "23505") return { ok: false, error: "주문 저장에 실패했어요. 잠시 후 다시 시도해주세요." };
  }
  if (!order) return { ok: false, error: "주문 저장에 실패했어요. 다시 시도해주세요." };

  const rollback = () => db().from("orders").delete().eq("id", order!.id);

  // ── 예약
  if (type === "cells" && cellZone) {
    const { error } = await db()
      .from("bookings")
      .insert(cells.map((c) => ({ order_id: order!.id, zone_id: cellZone!.id, cell_index: c, week_start: week })));
    if (error) {
      await rollback();
      if (error.code === "23505") {
        const { data: now } = await db().from("bookings").select("cell_index").eq("zone_id", cellZone.id).eq("week_start", week);
        const takenNow = (now ?? []).map((b) => b.cell_index as number);
        return {
          ok: false,
          conflict: true,
          takenCells: takenNow,
          error: `방금 다른 분이 예약한 칸이에요 (${cells.filter((c) => takenNow.includes(c)).map((c) => c + 1).join(", ")}번). 칸을 다시 선택해주세요.`,
        };
      }
      return { ok: false, error: "예약 저장에 실패했어요. 다시 시도해주세요." };
    }
  }

  if (type === "dorm") {
    const { error } = await db()
      .from("bookings")
      .insert(dormZoneIds.map((zid) => ({ order_id: order!.id, zone_id: zid, cell_index: 0, week_start: week })));
    if (error) {
      await rollback();
      if (error.code === "23505") return { ok: false, conflict: true, field: "dorm", error: "방금 다른 분이 예약한 자리가 있어요. 자리를 다시 골라주세요." };
      return { ok: false, field: "dorm", error: "판매할 수 없는 자리가 포함돼 있어요. 새로고침 후 다시 골라주세요." };
    }
  }

  if (type === "package") {
    let assigned = false;
    for (let attempt = 0; attempt < 4 && !assigned; attempt++) {
      const plan = await planPackage(week, input.autoAssign === false ? input.prefPremiumZone : undefined, input.autoAssign === false ? input.prefStandardZone : undefined);
      if (!plan) {
        await rollback();
        return { ok: false, error: "선택한 주차에 패키지로 배정할 칸이 부족해요. 다른 주차를 골라주세요.", field: "week" };
      }
      const { error } = await db().from("bookings").insert(plan.map((p) => ({ ...p, order_id: order!.id, week_start: week })));
      if (!error) assigned = true;
      else if (error.code !== "23505") break;
    }
    if (!assigned) {
      await rollback();
      return { ok: false, error: "예약이 몰려 칸 배정에 실패했어요. 다시 시도해주세요." };
    }
  }

  // 데모 모드(관리자 브라우저에서만): 결제 없이 바로 결제 완료 처리
  if (await isDemo()) {
    await db()
      .from("orders")
      .update({ status: type === "dorm" ? "reviewing" : "paid", is_demo: true, admin_note: "[데모] 결제 없이 결제 완료 처리" })
      .eq("id", order.id);
    return { ok: true, code: order.code, payUrl: null };
  }

  // 저장(pending_payment) 후 상품에 맞는 그로블 결제창으로 이동시킨다
  const plan = grobleCheckoutPlan({ order_type: type, total_price: total, code: order.code, tier: cellZone?.tier ?? null, cellCount: cells.length, online_post: onlinePost, intro_request: introRequest, dorm: type === "dorm" ? dormCounts : null });
  // 결제창 하나로 끝나면 바로 이동, 여러 번이면 주문 페이지에서 순서대로 안내
  const payUrl = plan && plan.length === 1 ? plan[0].url : null;
  return { ok: true, code: order.code, payUrl };
}

/** 패키지 칸 자동 배정: 프리미엄 1 + 일반 2. 선호 구역 우선, 일반은 가능한 서로 다른 구역에 */
async function planPackage(week: string, prefPremium?: string, prefStandard?: string) {
  const [{ data: zones }, { data: bookings }] = await Promise.all([
    db().from("zones").select("id, tier, grid_cols, grid_rows").eq("status", "approved").eq("kind", "board"),
    db().from("bookings").select("zone_id, cell_index").eq("week_start", week),
  ]);
  const taken = new Map<string, Set<number>>();
  for (const b of bookings ?? []) {
    if (!taken.has(b.zone_id)) taken.set(b.zone_id, new Set());
    taken.get(b.zone_id)!.add(b.cell_index);
  }
  const free = (z: { id: string; grid_cols: number; grid_rows: number }) => {
    const t = taken.get(z.id) ?? new Set();
    return Array.from({ length: z.grid_cols * z.grid_rows }, (_, i) => i).filter((i) => !t.has(i));
  };
  const pick = (tier: Tier, count: number, pref?: string) => {
    const list = (zones ?? [])
      .filter((z) => z.tier === tier)
      .map((z) => ({ id: z.id as string, cells: free(z) }))
      .filter((z) => z.cells.length)
      .sort((a, b) => (a.id === pref ? -1 : b.id === pref ? 1 : b.cells.length - a.cells.length));
    const out: { zone_id: string; cell_index: number }[] = [];
    // 1차: 구역당 1칸씩 분산
    for (const z of list) {
      if (out.length >= count) break;
      out.push({ zone_id: z.id, cell_index: z.cells.shift()! });
    }
    // 2차: 부족하면 남은 칸으로 채움
    for (const z of list) {
      while (out.length < count && z.cells.length) out.push({ zone_id: z.id, cell_index: z.cells.shift()! });
    }
    return out.length === count ? out : null;
  };
  const p = pick("premium", PACKAGE_CELLS.premium, prefPremium);
  const s = pick("standard", PACKAGE_CELLS.standard, prefStandard);
  return p && s ? [...p, ...s] : null;
}

/** 기숙사 주문 칸 확정. 패키지가 덮는 방문은 개별 요금에서 뺀다. */
async function resolveDorm(week: string, sel: { items?: string[]; floors?: number[]; all?: boolean }) {
  const { floors, zones } = await loadDormZones();
  const sell = sellableMap(floors, zones);
  const ids = zones.map((z) => z.id);
  const { data: bk } = await db().from("bookings").select("zone_id").eq("week_start", week).in("zone_id", ids);
  const taken = new Set((bk ?? []).map((b) => b.zone_id as string));
  const byId = new Map(zones.map((z) => [z.id, z]));
  const ok = (z: (typeof zones)[number]) => z.room_no !== TEACHER_ROOM && sell.get(z.id) === true;

  const chosen = new Set<string>();
  let floorsN = 0;
  const all = !!sel.all;
  if (all) {
    const doors = zones.filter((z) => z.kind === "dorm_door" && ok(z));
    if (!doors.length) return { error: "아직 판매 가능한 방문이 없어요." };
    if (doors.some((z) => taken.has(z.id))) return { error: "이미 예약된 방문이 있어 이 주차엔 전체 패키지를 신청할 수 없어요.", conflict: true };
    doors.forEach((z) => chosen.add(z.id));
  }
  for (const f of [...new Set((sel.floors ?? []).map(Number))]) {
    if (all) break; // 전체 패키지가 이미 모든 방문을 포함
    const doors = zones.filter((z) => z.kind === "dorm_door" && z.floor === f && ok(z));
    if (!doors.length) return { error: `${f}층은 아직 판매 가능한 방문이 없어요.` };
    if (doors.some((z) => taken.has(z.id))) return { error: `${f}층에 이미 예약된 방문이 있어 층 패키지를 신청할 수 없어요.`, conflict: true };
    doors.forEach((z) => chosen.add(z.id));
    floorsN++;
  }
  const packaged = new Set(chosen);
  let doorsN = 0;
  let wardN = 0;
  for (const id of [...new Set(sel.items ?? [])].slice(0, 600)) {
    const z = byId.get(id);
    if (!z || !ok(z)) return { error: "판매할 수 없는 자리가 포함돼 있어요. 새로고침 후 다시 골라주세요." };
    if (taken.has(z.id)) return { error: "방금 다른 분이 예약한 자리가 있어요. 자리를 다시 골라주세요.", conflict: true };
    if (packaged.has(z.id)) continue;
    chosen.add(z.id);
    if (z.kind === "dorm_door") doorsN++;
    else wardN++;
  }
  if (!chosen.size) return { error: "자리를 하나 이상 골라주세요." };
  return { ids: [...chosen], counts: { doors: doorsN, wardrobes: wardN, floors: floorsN, all } };
}
