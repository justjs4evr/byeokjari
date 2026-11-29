import type { Metadata } from "next";
import { OrderLookup } from "./OrderLookup";

export const metadata: Metadata = { title: "주문 조회" };

export default function OrdersPage() {
  return (
    <div className="container-x flex min-h-[60vh] items-center py-16">
      <div className="mx-auto w-full max-w-md">
        <p className="eyebrow">주문 조회</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">주문번호를 입력하세요</h1>
        <p className="mt-2 text-ink-2">신청할 때 받은 6자리 번호예요. 결제 후 이 페이지로 돌아왔다면 방금 주문이 아래에 떠요.</p>
        <OrderLookup />
      </div>
    </div>
  );
}
