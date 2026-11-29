"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart } from "lucide-react";
import { CONTACT } from "@/lib/env";
import { Logo } from "./Logo";

export function SiteFooter() {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");
  return (
    <footer className={`mt-auto bg-ink text-paper ${isAdmin ? "" : "pt-4"}`}>
      {!isAdmin && (
        <div className="container-x grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo light />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-paper/70">
              교내 광고 구역과 온라인 게시판에 포스터·홍보글을 대신 붙이고, 올리고, 떼어드립니다.
            </p>
          </div>
          <div className="text-sm">
            <p className="mb-3 font-bold text-paper/50">서비스</p>
            <ul className="space-y-2">
              <li><Link className="hover:text-accent focus-visible:outline-2 focus-visible:outline-accent" href="/map">광고 자리 보기</Link></li>
              <li><Link className="hover:text-accent focus-visible:outline-2 focus-visible:outline-accent" href="/apply?type=package">행사 홍보 패키지</Link></li>
              <li><Link className="hover:text-accent focus-visible:outline-2 focus-visible:outline-accent" href="/apply?type=online_only">온라인 게시 대행</Link></li>
              <li><Link className="hover:text-accent focus-visible:outline-2 focus-visible:outline-accent" href="/submit-zone">광고 구역 제보</Link></li>
            </ul>
          </div>
          <div className="text-sm">
            <p className="mb-3 font-bold text-paper/50">문의</p>
            <p className="leading-relaxed">{CONTACT}</p>
            <Link href="/contact" className="mt-3 inline-block font-bold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent">
              광고 문의 남기기 →
            </Link>
          </div>
        </div>
      )}
      <div className="border-t border-paper/10">
        <div className="container-x flex flex-col gap-2 py-5 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 font-semibold">
            <Heart size={16} className="shrink-0 fill-accent text-accent" />
            해커톤 종료 후 수익 전액은 학생회를 통해 학교에 기부됩니다.
          </p>
          <p className="text-paper/50">© 벽자리 · 문의 {CONTACT}</p>
        </div>
      </div>
    </footer>
  );
}
