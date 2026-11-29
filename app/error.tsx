"use client";
import { ErrorState } from "@/components/States";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container-x py-16">
      <ErrorState
        message={error.message === "NOT_CONFIGURED" ? "서버 설정이 아직 끝나지 않았어요." : "잠시 후 다시 시도해주세요. 문제가 계속되면 문의처로 연락주세요."}
        action={
          <button onClick={reset} className="btn btn-ink">
            다시 시도
          </button>
        }
      />
    </div>
  );
}
