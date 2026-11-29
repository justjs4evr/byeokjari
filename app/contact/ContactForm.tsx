"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, Send } from "lucide-react";
import { createLead } from "@/app/actions/public";
import { Spinner } from "@/components/States";

export function ContactForm() {
  const [f, setF] = useState({ name: "", contact: "", org: "", message: "", agree: false });
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [err, setErr] = useState<{ text: string; field?: string } | null>(null);

  if (state === "done")
    return (
      <div className="card flex flex-col items-start p-8 sm:p-10">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-ok text-white"><Check size={24} strokeWidth={3} /></span>
        <h2 className="mt-5 text-2xl font-black">문의가 접수됐어요.</h2>
        <p className="mt-2 text-ink-2">남겨주신 연락처로 곧 연락드릴게요. 바로 신청하고 싶다면 아래 버튼을 눌러주세요.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/apply?type=online_only" className="btn btn-primary">온라인 게시 신청</Link>
          <Link href="/" className="btn btn-ghost">홈으로</Link>
        </div>
      </div>
    );

  return (
    <form
      noValidate
      className="card p-6 sm:p-8"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!f.name.trim()) return setErr({ text: "이름을 입력해주세요.", field: "name" });
        if (!f.contact.trim()) return setErr({ text: "연락처를 입력해주세요.", field: "contact" });
        if (!f.agree) return setErr({ text: "개인정보 수집·이용에 동의해주세요.", field: "agree" });
        setErr(null);
        setState("sending");
        try {
          const r = await createLead(f);
          if (r.ok) return setState("done");
          setErr({ text: r.error, field: r.field });
        } catch {
          setErr({ text: "네트워크 오류가 발생했어요. 다시 시도해주세요." });
        }
        setState("idle");
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          <span className="label">이름 <span className="text-accent">*</span></span>
          <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-invalid={err?.field === "name"} autoComplete="name" />
        </label>
        <label>
          <span className="label">연락처 <span className="text-accent">*</span></span>
          <input className="input" value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} aria-invalid={err?.field === "contact"} placeholder="전화번호 또는 인스타" />
        </label>
        <label className="sm:col-span-2">
          <span className="label">단체/업체명</span>
          <input className="input" value={f.org} onChange={(e) => setF({ ...f, org: e.target.value })} placeholder="교문 앞 분식" />
        </label>
        <label className="sm:col-span-2">
          <span className="label">문의 내용</span>
          <textarea className="input min-h-36" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} maxLength={2000} placeholder="홍보하고 싶은 내용, 원하는 기간, 궁금한 점을 적어주세요." />
        </label>
      </div>
      <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-lg bg-paper p-3 text-sm">
        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#ff5a1f]" checked={f.agree} onChange={(e) => setF({ ...f, agree: e.target.checked })} />
        <span>개인정보(이름·연락처·단체명)를 문의 응대 목적으로 수집·이용하는 데 동의합니다. (필수, 해커톤 종료 후 파기)</span>
      </label>
      {err && <p role="alert" className="mt-3 text-sm font-semibold text-danger">{err.text}</p>}
      <button className="btn btn-ink mt-5 w-full py-4" disabled={state === "sending"}>
        {state === "sending" ? <Spinner /> : <Send size={16} />} 문의 보내기
      </button>
    </form>
  );
}
