-- 벽자리 schema — Supabase SQL Editor에 그대로 붙여넣고 실행하세요. (재실행해도 안전)

create extension if not exists pgcrypto;

-- ───────────────────────── zones
create table if not exists public.zones (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  building text,
  x_pct numeric not null default 50 check (x_pct between 0 and 100),
  y_pct numeric not null default 50 check (y_pct between 0 and 100),
  tier text not null default 'standard' check (tier in ('premium','standard')),
  photo_url text,
  grid_cols int not null default 3 check (grid_cols between 1 and 12),
  grid_rows int not null default 2 check (grid_rows between 1 and 12),
  status text not null default 'approved' check (status in ('approved','pending')),
  submitted_by text,
  note text,
  created_at timestamptz not null default now()
);

-- ───────────────────────── orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  order_type text not null check (order_type in ('cells','package','online_only','subscription')),
  name text not null,
  contact text not null,
  org text,
  ad_title text not null,
  ad_url text,
  poster_url text,
  online_post boolean not null default false,
  intro_text text,
  intro_request boolean not null default false,
  online_post_url text,
  total_price int not null check (total_price >= 0),
  status text not null default 'pending_payment'
    check (status in ('pending_payment','paid','posted','ended','cancelled')),
  proof_photo_url text,
  admin_note text,
  created_at timestamptz not null default now()
);
create index if not exists orders_created_at_idx on public.orders (created_at desc);

-- ───────────────────────── bookings
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  zone_id uuid not null references public.zones(id) on delete cascade,
  cell_index int not null check (cell_index >= 0),
  week_start date not null,
  unique (zone_id, cell_index, week_start)
);
create index if not exists bookings_week_idx on public.bookings (week_start);
create index if not exists bookings_order_idx on public.bookings (order_id);

-- ───────────────────────── scans
create table if not exists public.scans (
  id bigserial primary key,
  order_code text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists scans_code_idx on public.scans (order_code);
create index if not exists scans_created_idx on public.scans (created_at desc);

-- ───────────────────────── leads
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact text not null,
  org text,
  message text,
  created_at timestamptz not null default now()
);

-- ───────────────────────── 주문 취소 시 칸 해제
create or replace function public.release_bookings_on_cancel()
returns trigger language plpgsql as $$
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    delete from public.bookings where order_id = new.id;
  end if;
  return new;
end $$;

drop trigger if exists orders_release_bookings on public.orders;
create trigger orders_release_bookings
  after update of status on public.orders
  for each row execute function public.release_bookings_on_cancel();

-- ───────────────────────── RLS
alter table public.zones    enable row level security;
alter table public.orders   enable row level security;
alter table public.bookings enable row level security;
alter table public.scans    enable row level security;
alter table public.leads    enable row level security;

drop policy if exists "anon read approved zones" on public.zones;
create policy "anon read approved zones" on public.zones
  for select to anon, authenticated using (status = 'approved');

drop policy if exists "anon read bookings" on public.bookings;
create policy "anon read bookings" on public.bookings
  for select to anon, authenticated using (true);
-- orders / scans / leads: 정책 없음 → service role(서버)만 접근

-- ───────────────────────── Storage
insert into storage.buckets (id, name, public)
values ('images', 'images', true)
on conflict (id) do update set public = true;
-- 업로드는 서버가 발급한 signed upload URL로만 합니다(별도 insert 정책 불필요).

-- ───────────────────────── seed: 민족사관고등학교 (지도: public/campus-map.svg, © OpenStreetMap contributors) (zones 테이블이 비어 있을 때만)
insert into public.zones (name, building, x_pct, y_pct, tier, grid_cols, grid_rows, note)
select * from (values
  ('민족교육관 중앙 현관', '민족교육관',      58.5::numeric, 76::numeric,   'premium',  3, 2, '등하교·수업 이동 동선이 모두 지나는 본관 현관.'),
  ('덕고관 기숙사 로비',   '덕고관 (기숙사)', 84.5::numeric, 77.5::numeric, 'premium',  3, 2, '점호 전후·주말에 가장 오래 머무는 기숙사 로비.'),
  ('충무관 도서관 앞',     '충무관',          69::numeric, 45.5::numeric,   'standard', 3, 3, '자습·시험 기간 유동 인구 최다.'),
  ('다산관 1층 복도',      '다산관',          69.5::numeric, 22.5::numeric, 'standard', 3, 2, '다산관 1층 게시판.'),
  ('체육관 출입구',        '체육관',          19.5::numeric, 79::numeric,   'standard', 3, 2, '방과후·주말 운동부 동선.'),
  ('영어교육관 복도',      '영어교육관',      69::numeric, 74.5::numeric,   'standard', 3, 2, '영어 수업 이동 동선.')
) as v(name, building, x_pct, y_pct, tier, grid_cols, grid_rows, note)
where not exists (select 1 from public.zones);
