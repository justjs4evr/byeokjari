-- 003: 덕고관(기숙사) 광고 — 방문 앞 / 옷장 / 층 패키지 / 전체 방문 패키지 (재실행 안전)

-- 이전 실험용 칼럼 정리 (데이터 없음)
alter table public.zones drop constraint if exists zones_kind_chk;
alter table public.zones drop constraint if exists zones_floor_chk;
alter table public.zones drop column if exists room;

-- ── zones 확장
alter table public.zones add column if not exists kind text not null default 'board';
alter table public.zones add column if not exists floor int;
alter table public.zones add column if not exists room_no int;
alter table public.zones add column if not exists slot_no int;
alter table public.zones add column if not exists consent_status text not null default 'none';
alter table public.zones add column if not exists approved_floor boolean not null default false;
update public.zones set kind = 'board' where kind is null or kind not in ('board','dorm_door','wardrobe');

do $$ begin
  alter table public.zones add constraint zones_kind_chk check (kind in ('board','dorm_door','wardrobe'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.zones add constraint zones_consent_chk check (consent_status in ('none','granted','revoked'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.zones add constraint zones_dorm_fields_chk check (
    kind = 'board'
    or (floor between 1 and 10 and room_no >= 1 and (
         (kind = 'dorm_door' and slot_no is null) or (kind = 'wardrobe' and slot_no between 1 and 6))));
exception when duplicate_object then null; end $$;

create unique index if not exists zones_dorm_unique on public.zones (kind, floor, room_no, coalesce(slot_no, 0)) where kind <> 'board';
create index if not exists zones_kind_floor_idx on public.zones (kind, floor);

-- ── 층 설정 (호실 수, 판매 승인, 부착 담당자)
create table if not exists public.dorm_floors (
  floor int primary key check (floor between 1 and 10),
  rooms int not null default 8 check (rooms between 2 and 20),
  approved boolean not null default false,
  gender text check (gender in ('M','F')),
  manager_name text,
  manager_contact text,
  updated_at timestamptz not null default now()
);
alter table public.dorm_floors enable row level security;
insert into public.dorm_floors (floor) select g from generate_series(1, 10) g on conflict do nothing;

-- ── 동의 신청 (관리자 승인 후 반영)
create table if not exists public.dorm_consents (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('dorm_door','wardrobe')),
  floor int not null check (floor between 1 and 10),
  room_no int not null check (room_no >= 2),
  slot_no int check (slot_no between 1 and 6),
  name text not null,
  contact text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','revoked')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  revoked_at timestamptz
);
create index if not exists dorm_consents_target_idx on public.dorm_consents (kind, floor, room_no, slot_no);
alter table public.dorm_consents enable row level security;

-- ── 주문: 기숙사 유형 + 심사 단계
alter table public.orders drop constraint if exists orders_order_type_check;
alter table public.orders add constraint orders_order_type_check check (order_type in ('cells','package','online_only','subscription','dorm'));
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check check (status in ('pending_payment','paid','reviewing','posted','ended','cancelled'));

-- ── 1호실(지도교사실)은 어떤 경로로도 예약 불가 + 판매 조건 DB 레벨 재확인
create or replace function public.guard_dorm_booking()
returns trigger language plpgsql as $$
declare z record;
begin
  select kind, room_no, approved_floor, consent_status, floor into z from public.zones where id = new.zone_id;
  if z.kind in ('dorm_door','wardrobe') then
    if z.room_no = 1 then raise exception 'room 1 (지도교사실) is not bookable'; end if;
    if not z.approved_floor or z.consent_status <> 'granted' then raise exception 'dorm slot not sellable'; end if;
    if z.kind = 'wardrobe' and not exists (
      select 1 from public.zones d where d.kind = 'dorm_door' and d.floor = z.floor and d.room_no = z.room_no and d.consent_status = 'granted'
    ) then raise exception 'room door consent required for wardrobe'; end if;
  end if;
  return new;
end $$;
drop trigger if exists bookings_guard_dorm on public.bookings;
create trigger bookings_guard_dorm before insert on public.bookings for each row execute function public.guard_dorm_booking();

-- ── seed: 1~10층 × 호실(기본 8) × (방문 1 + 옷장 6). 전부 미승인·미동의로 시작
insert into public.zones (name, building, kind, floor, room_no, slot_no, tier, grid_cols, grid_rows, x_pct, y_pct, status, approved_floor, consent_status)
select
  case when s = 0 then format('덕고관 %s%s호 방문', f, lpad(r::text, 2, '0'))
       else format('덕고관 %s%s호 옷장 %s번', f, lpad(r::text, 2, '0'), s) end,
  '덕고관 (기숙사)',
  case when s = 0 then 'dorm_door' else 'wardrobe' end,
  f, r, nullif(s, 0), 'standard', 1, 1, 84.5, 77.5, 'approved', false, 'none'
from generate_series(1, 10) f, generate_series(1, 8) r, generate_series(0, 6) s
on conflict do nothing;
