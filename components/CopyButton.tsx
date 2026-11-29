"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({ text, label = "복사", className = "" }: { text: string; label?: string; className?: string }) {
  const [state, setState] = useState<"idle" | "ok" | "err">("idle");
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setState("ok");
        } catch {
          setState("err");
        }
        setTimeout(() => setState("idle"), 1600);
      }}
      className={`btn btn-ghost btn-sm shrink-0 ${className}`}
      aria-live="polite"
    >
      {state === "ok" ? <Check size={15} className="text-ok" /> : <Copy size={15} />}
      {state === "ok" ? "복사됨" : state === "err" ? "길게 눌러 복사" : label}
    </button>
  );
}
