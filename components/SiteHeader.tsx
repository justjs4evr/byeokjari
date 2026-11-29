"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "./Logo";

const NAV = [
  { href: "/map", label: "광고 자리 보기" },
  { href: "/dorm", label: "기숙사" },
  { href: "/#pricing", label: "가격" },
  { href: "/apply?type=online_only", label: "온라인 게시" },
  { href: "/orders", label: "주문 조회" },
  { href: "/contact", label: "광고 문의" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setOpen(false), [pathname]);

  if (pathname.startsWith("/admin")) return null;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur">
      <div className="container-x flex h-16 items-center justify-between gap-6">
        <Link href="/" className="rounded-md focus-visible:outline-2 focus-visible:outline-accent" aria-label="벽자리 홈">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="주요 메뉴">
          {NAV.map((n) => {
            // 쿼리가 붙은 링크(/apply?type=…)나 앵커는 활성 표시하지 않음 — /apply에서 "온라인 게시"가 선택돼 보이던 문제
            const active = !n.href.includes("?") && !n.href.includes("#") && (pathname === n.href || pathname.startsWith(n.href + "/"));
            return (
              <Link
                key={n.href}
                href={n.href}
                className={`rounded-md px-3 py-2 text-[15px] font-semibold transition hover:bg-paper-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent ${
                  active ? "bg-paper-2 text-ink" : "text-ink-2/80"
                }`}
              >
                {n.label}
              </Link>
            );
          })}
          <Link href="/apply?type=package" className="btn btn-primary btn-sm ml-2">
            패키지 신청
          </Link>
        </nav>
        <button
          className="-mr-2 rounded-md p-2 hover:bg-paper-2 focus-visible:outline-2 focus-visible:outline-accent lg:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "메뉴 닫기" : "메뉴 열기"}
          aria-expanded={open}
        >
          {open ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>
      {open && (
        <nav className="border-t border-line bg-paper lg:hidden" aria-label="모바일 메뉴">
          <div className="container-x flex flex-col py-2">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-3.5 text-lg font-bold hover:bg-paper-2 focus-visible:outline-2 focus-visible:outline-accent"
              >
                {n.label}
              </Link>
            ))}
            <Link href="/apply?type=package" onClick={() => setOpen(false)} className="btn btn-primary my-3">
              패키지 바로 신청
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
