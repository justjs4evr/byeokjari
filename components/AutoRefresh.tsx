"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** 결제 대기 중 주문 페이지: 탭이 보일 때만 주기적으로 새로고침해 웹훅 반영을 보여준다 */
export function AutoRefresh({ everyMs = 6000, maxMinutes = 30 }: { everyMs?: number; maxMinutes?: number }) {
  const router = useRouter();
  useEffect(() => {
    const until = Date.now() + maxMinutes * 60_000;
    const id = setInterval(() => {
      if (Date.now() > until) return clearInterval(id);
      if (document.visibilityState === "visible") router.refresh();
    }, everyMs);
    const onFocus = () => router.refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [router, everyMs, maxMinutes]);
  return null;
}
