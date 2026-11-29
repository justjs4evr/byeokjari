"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Spinner } from "@/components/States";

const RE = /^[A-HJ-NP-Z2-9]{6}$/;

export function OrderLookup() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState<string | null>(null);
  // 신청 직후 Groble 결제창 → /orders 로 돌아왔을 때 방금 주문을 바로 보여준다
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem("bj_last_order") || "null");
      if (v && RE.test(v.code) && Date.now() - v.at < 3 * 86400_000) setRecent(v.code); // eslint-disable-line react-hooks/set-state-in-effect
    } catch {}
  }, []);
  return (
    <>
    {recent && (
      <button type="button" onClick={() => router.push(`/orders/${recent}`)} className="mt-8 flex w-full items-center justify-between rounded-xl border-2 border-accent bg-accent-soft/50 px-4 py-4 text-left transition hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent">
        <span>
          <span className="block text-xs font-bold text-accent-dark">방금 신청한 주문</span>
          <span className="font-mono text-2xl font-black tracking-[0.15em]">{recent}</span>
        </span>
        <span className="flex items-center gap-1 text-sm font-bold">진행 상황 보기 <ArrowRight size={16} /></span>
      </button>
    )}
    <form
      className="mt-8"
      onSubmit={(e) => {
        e.preventDefault();
        const c = code.trim().toUpperCase();
        if (!RE.test(c)) return setErr("주문번호는 영문 대문자·숫자 6자리예요 (0, O, 1, I 제외).");
        setErr("");
        setBusy(true);
        router.push(`/orders/${c}`);
      }}
    >
      <label htmlFor="code" className="label">주문번호</label>
      <div className="flex gap-2">
        <input
          id="code"
          className="input font-mono text-xl font-bold uppercase tracking-[0.25em]"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
          placeholder="ABC234"
          autoComplete="off"
          autoCapitalize="characters"
          aria-invalid={!!err}
        />
        <button className="btn btn-ink" disabled={busy || code.length < 6}>
          {busy ? <Spinner /> : <ArrowRight size={18} />}
          <span className="sr-only sm:not-sr-only">조회</span>
        </button>
      </div>
      {err && <p className="mt-2 text-sm font-semibold text-danger">{err}</p>}
    </form>
    </>
  );
}
