"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Zap, X } from "lucide-react";
import { setDemoMode } from "@/app/actions/demo";

/** 데모 모드 표시 (화면용 쿠키만 읽음 — 실제 판단은 서버가 관리자 세션 + httpOnly 쿠키로) */
export function DemoBadge() {
  const router = useRouter();
  const [on, setOn] = useState(false);
  useEffect(() => {
    const read = () => setOn(document.cookie.split("; ").some((c) => c === "bj_demo_ui=1"));
    read();
    const id = setInterval(read, 2000);
    return () => clearInterval(id);
  }, []);
  if (!on) return null;
  return (
    <div className="fixed bottom-4 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#7a3db8] py-2 pl-4 pr-2 text-sm font-bold text-white shadow-xl">
      <Zap size={15} /> 데모 모드 · 결제 없이 자동 완료
      <button
        onClick={async () => {
          await setDemoMode(false);
          setOn(false);
          router.refresh();
        }}
        className="flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-xs hover:bg-white/30 focus-visible:outline-2 focus-visible:outline-white"
      >
        끄기 <X size={12} />
      </button>
    </div>
  );
}
