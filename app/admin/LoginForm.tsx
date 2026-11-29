"use client";
import { useActionState } from "react";
import { Lock } from "lucide-react";
import { login } from "@/app/actions/admin";
import { Spinner } from "@/components/States";
import { Logo } from "@/components/Logo";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, {});
  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4 py-16">
      <form action={action} className="card w-full max-w-sm p-8">
        <Logo />
        <h1 className="mt-6 flex items-center gap-2 text-2xl font-black">
          <Lock size={20} /> 운영진 로그인
        </h1>
        <label htmlFor="pw" className="label mt-6">비밀번호</label>
        <input id="pw" name="password" type="password" className="input" autoFocus autoComplete="current-password" required aria-invalid={!!state.error} />
        {state.error && <p role="alert" className="mt-2 text-sm font-semibold text-danger">{state.error}</p>}
        <button className="btn btn-ink mt-6 w-full" disabled={pending}>
          {pending ? <Spinner /> : null} 로그인
        </button>
      </form>
    </div>
  );
}
