"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Zap } from "lucide-react";
import { demoPay } from "@/app/actions/demo";
import { Spinner } from "./States";

export function DemoPayButton({ code }: { code: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <div className="mt-2">
      <button
        className="btn w-full bg-[#7a3db8] py-3.5 text-white hover:bg-[#6b2fb0]"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr("");
          const r = await demoPay(code);
          if (r.ok) router.refresh();
          else setErr(r.error);
          setBusy(false);
        }}
      >
        {busy ? <Spinner /> : <Zap size={16} />} 데모 결제 (결제 없이 완료)
      </button>
      {err && <p className="mt-1 text-sm font-semibold text-danger">{err}</p>}
    </div>
  );
}
