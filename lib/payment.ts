import "server-only";
import { PRICES, type OrderType } from "./pricing";

export interface PayStep {
  label: string;
  amount: number;
  url: string;
}

/**
 * Groble 결제창으로 결제하는 순서 만들기 (서버 전용 환경변수).
 * 결제창은 가격이 하나로 고정이라, 주문 금액을 있는 결제창들로 나눠 순서대로 결제하게 한다.
 *  1) GROBLE_LINKS_BY_AMOUNT (선택, JSON {"3000":"https://..."}) 에 주문 금액과 같은 결제창이 있으면 한 번에
 *  2) 아니면 주문 내용대로 나눔: 패키지/월 구독/칸(등급별 × 칸 수)/온라인 게시/소개글 작성
 *     GROBLE_URL_PACKAGE · GROBLE_URL_SUBSCRIPTION · GROBLE_URL_CELLS_PREMIUM · GROBLE_URL_CELLS_STANDARD · GROBLE_URL_ONLINE
 *     기숙사: GROBLE_URL_DORM_DOOR(500) · GROBLE_URL_DORM_WARDROBE(300) · (선택) GROBLE_URL_DORM_FLOOR(3,000) · GROBLE_URL_DORM_ALL(20,000)
 *  3) 합계가 주문 금액과 맞지 않거나 필요한 결제창이 없으면 null
 * 모든 링크에 ?ref=주문번호 — 웹훅이 같은 주문번호 결제를 합산해 결제 완료 처리.
 */
export function grobleCheckoutPlan(o: {
  order_type: OrderType | string;
  total_price: number;
  code: string;
  tier?: "premium" | "standard" | null;
  cellCount?: number;
  online_post?: boolean;
  intro_request?: boolean;
  dorm?: { doors: number; wardrobes: number; floors: number; all: boolean } | null;
}): PayStep[] | null {
  const env = process.env;
  const withRef = (base: string | undefined) => {
    if (!base) return null;
    try {
      const u = new URL(base);
      u.searchParams.set("ref", o.code);
      return u.toString();
    } catch {
      return null;
    }
  };

  let byAmount: Record<string, string> = {};
  try {
    byAmount = JSON.parse(env.GROBLE_LINKS_BY_AMOUNT || "{}");
  } catch {}
  const exact = withRef(byAmount[String(o.total_price)]);
  if (exact) return [{ label: "결제", amount: o.total_price, url: exact }];

  const items: { label: string; amount: number; base: string | undefined }[] = [];
  switch (o.order_type) {
    case "package":
      items.push({ label: "행사 홍보 패키지", amount: PRICES.package, base: env.GROBLE_URL_PACKAGE });
      break;
    case "subscription":
      items.push({ label: "동아리 월 구독", amount: PRICES.subscription, base: env.GROBLE_URL_SUBSCRIPTION });
      break;
    case "online_only":
      items.push({ label: "온라인 게시 대행", amount: PRICES.online, base: env.GROBLE_URL_ONLINE });
      break;
    case "cells": {
      const n = Math.max(1, o.cellCount ?? 1);
      const premium = o.tier === "premium";
      for (let i = 1; i <= n; i++)
        items.push({
          label: `${premium ? "프리미엄" : "일반"} 칸${n > 1 ? ` ${i}/${n}` : ""}`,
          amount: premium ? PRICES.premium : PRICES.standard,
          base: premium ? env.GROBLE_URL_CELLS_PREMIUM : env.GROBLE_URL_CELLS_STANDARD,
        });
      break;
    }
    case "dorm": {
      // 방문 500원·옷장 300원 결제창으로 나눔. 층/전체 패키지는 전용 결제창이 있으면 그걸, 층 패키지는 없으면 방문 6장으로
      const d = o.dorm;
      if (!d) return null;
      if (d.all) {
        if (!env.GROBLE_URL_DORM_ALL) return null;
        items.push({ label: "덕고관 전체 방문 패키지", amount: PRICES.dorm_all, base: env.GROBLE_URL_DORM_ALL });
      }
      for (let f = 1; f <= d.floors; f++) {
        if (env.GROBLE_URL_DORM_FLOOR) items.push({ label: `층 패키지${d.floors > 1 ? ` ${f}` : ""}`, amount: PRICES.dorm_floor, base: env.GROBLE_URL_DORM_FLOOR });
        else {
          const n = PRICES.dorm_floor / PRICES.dorm_door;
          for (let i = 1; i <= n; i++) items.push({ label: `층 패키지${d.floors > 1 ? ` ${f}` : ""} (${i}/${n})`, amount: PRICES.dorm_door, base: env.GROBLE_URL_DORM_DOOR });
        }
      }
      for (let i = 1; i <= d.doors; i++) items.push({ label: `방문 앞${d.doors > 1 ? ` ${i}/${d.doors}` : ""}`, amount: PRICES.dorm_door, base: env.GROBLE_URL_DORM_DOOR });
      for (let i = 1; i <= d.wardrobes; i++) items.push({ label: `옷장${d.wardrobes > 1 ? ` ${i}/${d.wardrobes}` : ""}`, amount: PRICES.dorm_wardrobe, base: env.GROBLE_URL_DORM_WARDROBE });
      break;
    }
    default:
      return null;
  }
  if (o.online_post && o.order_type !== "online_only") items.push({ label: "온라인 게시 대행", amount: PRICES.online, base: env.GROBLE_URL_ONLINE });
  if (o.intro_request) items.push({ label: "소개글 작성", amount: PRICES.intro, base: env.GROBLE_URL_ONLINE });

  if (items.length > 24) return null; // 너무 잘게 나뉘면 결제창 안내 대신 문의로
  const steps: PayStep[] = [];
  for (const it of items) {
    const url = withRef(it.base);
    if (!url) return null;
    steps.push({ label: it.label, amount: it.amount, url });
  }
  return steps.reduce((a, s) => a + s.amount, 0) === o.total_price ? steps : null;
}
