-- 004: 주문 금액 구성 저장 (결제창 나눠 결제 순서를 만들 때 사용) — 재실행 안전
alter table public.orders add column if not exists price_detail jsonb;
