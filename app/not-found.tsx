import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-x flex min-h-[60vh] flex-col items-start justify-center py-16">
      <p className="text-8xl font-black tracking-tighter text-accent tnum">404</p>
      <h1 className="mt-4 text-3xl font-black">이 벽엔 아무것도 없어요.</h1>
      <p className="mt-2 text-ink-2">주소가 바뀌었거나 없는 페이지예요.</p>
      <div className="mt-8 flex gap-3">
        <Link href="/" className="btn btn-ink">홈으로</Link>
        <Link href="/orders" className="btn btn-ghost">주문 조회</Link>
      </div>
    </div>
  );
}
