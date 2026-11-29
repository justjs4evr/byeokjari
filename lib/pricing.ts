// 가격은 이 파일에서만 정의한다. 서버는 항상 이 함수로 재계산한다.
export type Tier = "premium" | "standard";
export type OrderType = "cells" | "package" | "online_only" | "subscription" | "dorm";

export const PRICES = {
  premium: 2000, // 프리미엄 칸 1주
  standard: 1000, // 일반 칸 1주
  package: 5000, // 프리미엄1 + 일반2, 1주, QR 리포트
  online: 1000, // 온라인 게시 대행
  intro: 1000, // 소개글 작성 요청
  subscription: 8000, // 동아리 월 구독 (패키지 월 2회)
  // 덕고관(기숙사)
  dorm_door: 500, // 방문 앞 A4 1장 / 문·주
  dorm_wardrobe: 300, // 옷장 문 바깥쪽 A4 1장 / 옷장·주
  dorm_floor: 3000, // 한 층의 판매 가능한 방문 전체 / 층·주
  dorm_all: 20000, // 덕고관 판매 가능한 모든 방문 / 1주
} as const;

export const PACKAGE_CELLS = { premium: 1, standard: 2 } as const;

export const ORDER_TYPE_LABEL: Record<OrderType, string> = {
  cells: "칸 직접 예약",
  package: "행사 홍보 패키지",
  online_only: "온라인 게시 대행",
  subscription: "동아리 월 구독",
  dorm: "덕고관 기숙사 광고",
};

export const TIER_LABEL: Record<Tier, string> = { premium: "프리미엄", standard: "일반" };

export interface PriceInput {
  type: OrderType;
  cellTiers?: Tier[]; // cells 주문일 때 선택한 칸들의 등급
  onlinePost?: boolean;
  introRequest?: boolean;
  // dorm 주문: 서버가 실제 칸 집합을 확정한 뒤 개수로 넘긴다
  dorm?: { doors: number; wardrobes: number; floors: number; all: boolean };
}

export interface PriceLine {
  label: string;
  amount: number;
}

export function normalizeOptions(i: PriceInput) {
  const onlinePost = i.type === "online_only" ? true : i.type === "subscription" ? false : !!i.onlinePost;
  const introRequest = onlinePost && !!i.introRequest;
  return { onlinePost, introRequest };
}

export function calcPrice(i: PriceInput): { total: number; lines: PriceLine[] } {
  const lines: PriceLine[] = [];
  const { onlinePost, introRequest } = normalizeOptions(i);

  if (i.type === "cells") {
    const tiers = i.cellTiers ?? [];
    const p = tiers.filter((t) => t === "premium").length;
    const s = tiers.length - p;
    if (p) lines.push({ label: `프리미엄 칸 ${p}개 × 1주`, amount: p * PRICES.premium });
    if (s) lines.push({ label: `일반 칸 ${s}개 × 1주`, amount: s * PRICES.standard });
  } else if (i.type === "package") {
    lines.push({ label: "행사 홍보 패키지 (프리미엄1 + 일반2)", amount: PRICES.package });
  } else if (i.type === "dorm") {
    const d = i.dorm ?? { doors: 0, wardrobes: 0, floors: 0, all: false };
    if (d.all) lines.push({ label: "덕고관 전체 방문 패키지", amount: PRICES.dorm_all });
    if (d.floors) lines.push({ label: `층 패키지 ${d.floors}개층`, amount: d.floors * PRICES.dorm_floor });
    if (d.doors) lines.push({ label: `방문 앞 ${d.doors}개`, amount: d.doors * PRICES.dorm_door });
    if (d.wardrobes) lines.push({ label: `옷장 ${d.wardrobes}개`, amount: d.wardrobes * PRICES.dorm_wardrobe });
  } else if (i.type === "subscription") {
    lines.push({ label: "동아리 월 구독 (패키지 월 2회)", amount: PRICES.subscription });
  }

  if (onlinePost) lines.push({ label: "온라인 게시 대행", amount: PRICES.online });
  if (introRequest) lines.push({ label: "소개글 작성 요청", amount: PRICES.intro });

  return { total: lines.reduce((a, l) => a + l.amount, 0), lines };
}

export function won(n: number) {
  return `${n.toLocaleString("ko-KR")}원`;
}
