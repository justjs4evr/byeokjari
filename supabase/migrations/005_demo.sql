-- 005: 데모 모드 주문 표시 (집계 제외·일괄 삭제용) — 재실행 안전
alter table public.orders add column if not exists is_demo boolean not null default false;
create index if not exists orders_is_demo_idx on public.orders (is_demo) where is_demo;
