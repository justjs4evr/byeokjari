import type { Metadata } from "next";
import { Clock, MessageSquare, Store } from "lucide-react";
import { CONTACT } from "@/lib/env";
import { ContactForm } from "./ContactForm";

export const metadata: Metadata = { title: "광고 문의" };

export default function ContactPage() {
  return (
    <div className="container-x grid gap-10 py-10 md:py-16 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
      <div>
        <p className="eyebrow">광고 문의 · 사전 신청</p>
        <h1 className="mt-3 text-4xl font-black leading-tight tracking-tight sm:text-5xl">
          무엇이든
          <br />
          물어보세요.
        </h1>
        <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-2">
          학교 근처 가게·외부 업체라면 여기 남겨주세요. 어떤 게시판에, 어떤 문구로 올리면 좋을지 먼저 상담해드려요.
        </p>
        <ul className="mt-8 space-y-4">
          {[
            { icon: Store, t: "외부 업체 사전 신청", d: "교내 게시판에 직접 못 올리는 가게·업체" },
            { icon: MessageSquare, t: "단체·대량 문의", d: "여러 주 연속, 학생회·학교 행사 등" },
            { icon: Clock, t: "보통 하루 안에 답장", d: `급하면 ${CONTACT}` },
          ].map((x) => (
            <li key={x.t} className="flex gap-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink text-paper"><x.icon size={18} /></span>
              <span>
                <span className="block font-bold">{x.t}</span>
                <span className="text-sm text-muted">{x.d}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <ContactForm />
    </div>
  );
}
