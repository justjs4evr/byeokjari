-- 002: 그로블 결제 웹훅 연동 (재실행 안전)
alter table public.orders add column if not exists groble_merchant_uid text;
create index if not exists orders_groble_uid_idx on public.orders (groble_merchant_uid);

create table if not exists public.payment_events (
  id text primary key,               -- 그로블 이벤트 id (evt_...)
  type text not null,
  merchant_uid text,
  seller_reference text,
  order_code text,
  amount int,
  result text,                       -- matched / mismatch / no_order / already / noted / ignored
  payload jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.payment_events enable row level security;
