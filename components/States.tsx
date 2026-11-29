import Link from "next/link";
import { AlertTriangle, Inbox, Loader2 } from "lucide-react";

export function ErrorState({ title = "문제가 생겼어요", message, action }: { title?: string; message?: string; action?: React.ReactNode }) {
  return (
    <div role="alert" className="card flex flex-col items-center px-6 py-14 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-accent-soft text-accent">
        <AlertTriangle size={22} />
      </span>
      <p className="mt-4 text-lg font-black">{title}</p>
      {message && <p className="mt-1 max-w-md text-ink-2">{message}</p>}
      <div className="mt-6">{action ?? <Link href="/" className="btn btn-ghost">홈으로</Link>}</div>
    </div>
  );
}

export function EmptyState({ title, message, action }: { title: string; message?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      <Inbox size={26} className="text-muted" />
      <p className="mt-3 font-bold">{title}</p>
      {message && <p className="mt-1 text-sm text-muted">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Spinner({ size = 18, className = "" }: { size?: number; className?: string }) {
  return <Loader2 size={size} className={`animate-spin ${className}`} aria-hidden />;
}

export function PageLoading({ label = "불러오는 중" }: { label?: string }) {
  return (
    <div className="container-x flex min-h-[50vh] items-center justify-center gap-3 text-muted" aria-busy="true">
      <Spinner /> <span className="font-semibold">{label}…</span>
    </div>
  );
}

export function NotConfigured() {
  return (
    <ErrorState
      title="아직 준비 중이에요"
      message="서버 설정(Supabase)이 완료되지 않아 데이터를 불러올 수 없어요. 잠시 후 다시 시도해주세요."
    />
  );
}
