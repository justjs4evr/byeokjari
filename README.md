# Byeokjari (벽자리)

**Live:** [byeokjari.vercel.app](https://byeokjari.vercel.app) · [English](#english) · [한국어](#한국어)

<a id="english"></a>

## English

Byeokjari ("a spot on the wall") is a campus advertising service built for a school hackathon at Korean Minjok Leadership Academy (KMLA). Students and clubs book poster slots on school bulletin boards, and we print, post, and remove the posters for them. Each poster gets a QR code that tracks scans. We also post ads on the school's online boards for them. All profits after the hackathon go to the school through the student council.

### Features

- **Campus map**: a 2D map built from OpenStreetMap data, with an optional 3D view (React Three Fiber, loaded only when you turn it on). It shows each ad zone and which slots are free each week.
- **Slot booking**: book slots by week on a grid. You can also pick a package (1 premium + 2 standard slots, spread across zones), online-only posting, or a monthly subscription.
- **Dorm ads**: dorm room doors and wardrobes. A slot can only be sold when that floor is approved and every resident has given consent. This rule is checked in one shared function (`lib/dorm.ts`) and again by a database trigger.
- **Payments**: fixed-price Groble checkout links. A signed webhook (HMAC-SHA256, ±5 min timestamp window, duplicate events ignored) marks an order as paid automatically when the amount matches.
- **QR tracking**: `/q/[code]` logs each scan, then redirects to the advertiser's link.
- **Admin dashboard**: manage orders, zones, dorm floors and consents, leads, printable install sheets, and QR PNG downloads. There is also a demo mode for live presentations; demo orders are left out of revenue totals.

### Tech stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · Supabase (Postgres + Storage, with all writes done on the server using the service role) · three.js / @react-three/fiber · Vercel

### Run locally

```bash
npm install
cp .env.example .env.local   # fill in Supabase keys, ADMIN_PASSWORD, Groble links
npm run dev                  # http://localhost:3000
```

To set up the database, run `supabase/schema.sql` in the Supabase SQL editor, then run the files in `supabase/migrations/` in order (002 → 005). Every script is safe to run again. The Korean section below has the full list of environment variables, the operating workflow, and the design assumptions.

### Project layout

```
app/          pages, server actions, QR redirect, Groble webhook, admin
components/   map (2D/3D), header/footer, shared UI
lib/          pricing (single source of truth), week math (KST), dorm rules, Supabase clients
data/         3D building footprints, aerial pins
supabase/     schema + migrations
```

---

<a id="한국어"></a>

## 한국어

교내 오프라인 광고 구역(포스터 인쇄·부착·철거·QR 리포트)과 교내 온라인 게시판(먹사팔·광고 게시판) 게시 대행 서비스.
해커톤 종료 후 수익 전액은 학생회를 통해 학교에 기부합니다.

- Next.js 16 (App Router) · TypeScript · Tailwind CSS v4
- Supabase (Postgres + Storage), DB 쓰기는 전부 서버에서 service role로만
- qrcode, lucide-react · 배포: Vercel

## 로컬 실행

```bash
npm install
cp .env.example .env.local   # 값 채우기 (아래 환경변수 참고)
npm run dev                  # http://localhost:3000
```

Supabase 설정 전이라도 화면은 뜹니다(데이터 페이지는 "준비 중" 상태로 표시).

## Supabase 설정 순서

1. https://supabase.com 에서 새 프로젝트 생성 (Region: Northeast Asia (Seoul) 추천)
2. **SQL Editor** → `supabase/schema.sql` 전체를 붙여넣고 Run, 이어서 `supabase/migrations/` 의 파일을 번호 순서대로(002 → 003 → 004 → 005) 각각 Run
   - 테이블 5개, RLS, 취소 시 칸 해제 트리거, `images` 공개 버킷, 샘플 구역 6개가 생성됩니다
   - 재실행해도 안전합니다 (seed는 zones가 비어 있을 때만 들어감)
3. **Project Settings → API** 에서 `Project URL`, `anon public`, `service_role` 키를 복사해 `.env.local`에 입력
4. (선택) **Storage → images** 버킷이 Public인지 확인

## Vercel 배포 순서

1. 이 폴더를 GitHub 저장소에 push
2. Vercel → Add New Project → 저장소 선택 (Framework: Next.js 자동 인식)
3. Environment Variables에 아래 8개 전부 입력 (`NEXT_PUBLIC_SITE_URL`은 배포 도메인, 예: `https://byeokjari.vercel.app`)
4. Deploy. 도메인이 정해진 뒤 `NEXT_PUBLIC_SITE_URL`을 바꿨다면 **Redeploy** (QR 주소와 공개 변수는 빌드 시점에 고정됨)

## 환경변수

| 이름 | 설명 |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon 키 (브라우저에서 signed URL 업로드에만 사용) |
| `SUPABASE_SERVICE_ROLE_KEY` | service role 키. **서버 전용, 절대 공개 금지** |
| `ADMIN_PASSWORD` | `/admin` 로그인 비밀번호 |
| `NEXT_PUBLIC_SITE_URL` | 사이트 주소 (QR이 가리키는 `/q/[코드]`의 기준) |
| `NEXT_PUBLIC_CONTACT` | 문의 연락처 (푸터·주문 페이지에 표시) |
| `GROBLE_URL_PACKAGE` · `GROBLE_URL_CELLS_PREMIUM` · `GROBLE_URL_CELLS_STANDARD` · `GROBLE_URL_ONLINE` · `GROBLE_URL_SUBSCRIPTION` | 상품 종류별 Groble 결제창 링크 (서버 전용). 결제창은 고정가라 주문 금액이 그 상품 기본가(5,000 / 2,000 / 1,000 / 1,000 / 8,000원)와 같을 때만 연결 |
| `GROBLE_URL_DORM_DOOR` · `GROBLE_URL_DORM_WARDROBE` | 기숙사 방문 500원 · 옷장 300원 결제창. (선택) `GROBLE_URL_DORM_FLOOR`(3,000원), `GROBLE_URL_DORM_ALL`(20,000원) — 층 패키지는 없으면 방문 결제창 6번, 전체 패키지는 전용 결제창 필요 |
| `GROBLE_LINKS_BY_AMOUNT` | (선택) 금액별 결제창 JSON. 예: `{"3000":"https://www.groble.im/payment/..."}` — 칸 여러 개·옵션 추가·기숙사처럼 금액이 다른 주문용. 없으면 주문 페이지에 "결제 링크를 보내드려요" 안내 |
| `GROBLE_WEBHOOK_SECRET` | 그로블 Pro 웹훅 시크릿 (서버 전용) |
| `NEXT_PUBLIC_SHOW_AERIAL` | `true`면 지도에 항공사진 탭 표시 (기본 꺼짐) |

## 마이그레이션 · seed

| 파일 | 내용 |
| --- | --- |
| `supabase/schema.sql` | 기본 테이블·RLS·버킷·게시판 구역 seed |
| `supabase/migrations/002_groble_payments.sql` | 그로블 웹훅 기록(`payment_events`), `orders.groble_merchant_uid` |
| `supabase/migrations/005_demo.sql` | 데모 주문 표시(`orders.is_demo`) |
| `supabase/migrations/004_price_detail.sql` | 주문 금액 구성(`orders.price_detail`) — 나눠 결제 순서 계산용 |
| `supabase/migrations/003_dorm.sql` | 기숙사: `zones.kind/floor/room_no/slot_no/consent_status/approved_floor`, `dorm_floors`, `dorm_consents`, 주문 유형 `dorm`·상태 `reviewing`, 1호실 예약 차단 트리거, **seed(1~10층 × 8호실 × 방문1+옷장6 = 560개, 전부 미승인·미동의)** |

모두 재실행해도 안전합니다. SQL Editor에 순서대로 붙여넣고 Run 하면 됩니다. 호실 수를 바꾸면 `/admin → 기숙사 → 층 설정`에서 저장할 때 모자란 방문·옷장 레코드가 자동으로 생깁니다.

## 데모 모드 (발표용)

- `/admin` 상단 **데모 모드** 버튼으로 켜고 끕니다(관리자 로그인한 브라우저에서만, 12시간 유지). 켜진 동안 화면 아래에 "데모 모드" 배지가 보입니다.
- 켜진 브라우저에서 "신청하고 결제하기" → Groble로 가지 않고 바로 **결제 완료**(기숙사는 심사 중). 결제 대기 주문 페이지엔 "데모 결제" 버튼이 뜹니다.
- 데모 주문은 `is_demo`로 표시돼 매출·기부 예정액 집계에서 빠지고, `/admin`의 **데모 주문 정리**로 한 번에 지울 수 있습니다(잡아둔 칸도 풀림). 발표 후 꼭 정리하세요.
- 서버가 관리자 세션 + httpOnly 쿠키를 함께 확인하므로 일반 방문자는 데모 결제를 할 수 없습니다.

## 기숙사(덕고관) 광고

- 판매 조건은 `lib/dorm.ts`의 `isSellable` 한 곳에서 정의하고, 서버 주문 생성·`/dorm`·관리자 화면이 모두 이 함수를 씁니다. DB 트리거가 한 번 더 막습니다(1호실·미동의·미승인 층).
- 방문: 층 승인 + 1호실 아님 + 방 인원 6명 전원 동의(관리자 승인된 동의 6건). 옷장: 거기에 더해 그 옷장 주인 동의.
- 동의 신청(`/dorm/consent`)은 관리자가 승인해야 반영됩니다(대리 동의 방지). 철회는 연락처가 맞으면 즉시 반영되고, 진행 중 주문은 관리자 화면에 **철거 필요**로 표시됩니다.
- 기숙사 주문은 결제 후 `reviewing(심사 중)` → 관리자 "광고 내용 승인" → `posted`. 서버가 심사 없이 게시로 넘어가는 것을 막습니다.
- 부착 작업표: `/admin → 기숙사 → 부착 작업표`(층별 페이지로 인쇄).

## 그로블 Pro 결제 자동 확인

1. 그로블 **내 스토어 → 연동**에서 웹훅 URL `https://byeokjari.vercel.app/api/groble/webhook` 등록, 이벤트 `payment.completed`, `payment.refunded`, `payment.cancel_requested` 선택
2. 발급된 **시크릿 키**(한 번만 보여줌)를 Vercel 환경변수 `GROBLE_WEBHOOK_SECRET`에 넣고 재배포
3. 그로블의 **테스트 발송**으로 확인 → `/admin` 주문 메모에 기록이 남음
- 결제 링크에 `?ref=주문번호`가 붙어 `sellerReference`로 돌아오고, `finalAmount`가 주문 금액과 같으면 자동으로 `결제 완료`(기숙사는 `심사 중`). 금액이 다르면 상태는 그대로 두고 메모에 경고를 남깁니다. `ref`가 없으면 설문 답변에서 6자리 주문번호를 찾습니다.
- 서명 `HEX(HMAC-SHA256(secret, "{timestamp}.{raw_body}"))`, 타임스탬프 ±5분, 이벤트 id로 중복 처리 방지.
- 결제창에 이동 페이지를 설정할 필요는 없습니다. 주문 페이지가 결제 대기 중에 자동으로 상태를 다시 확인합니다.

## 3D 보기 · 항공사진

- `/map`의 "3D 보기" 토글(기본 2D, `?view=3d` 공유 가능). three/@react-three/fiber/drei는 토글을 눌렀을 때만 로드됩니다. WebGL이 없거나 화면 폭 768px 미만이면 토글이 숨겨집니다.
- 건물 양감은 `data/buildings.ts`(OSM 윤곽 + 항공사진 참고 층수·지붕). 바닥은 `public/campus-map-3d.svg`(건물 이름 없는 버전).
- 항공사진 모드: `NEXT_PUBLIC_SHOW_AERIAL=true` + `public/aerial.jpg`(학교 허락 후). 핀 좌표는 `data/aerial-pins.ts` — `/admin → 구역 관리`에서 사진을 클릭하면 붙여넣을 한 줄이 복사됩니다(서버리스라 파일을 직접 쓰지 못해 재배포 필요).
- `reference/`의 참고 자료(항공사진, 기숙사 안내)는 `.gitignore`·`.vercelignore`로 업로드에서 제외됩니다.

## 구조

```
app/
  page.tsx              랜딩
  map/                  지도 + 구역 리스트 + 상세 패널(모바일 하단 시트)
  zones/[id]/           칸 그리드 예약
  apply/                신청 폼 (cells | package | online_only | subscription)
  orders/, orders/[code] 주문 조회 / 입금 안내 / 진행 상황
  contact/              광고 문의(leads)
  submit-zone/          구역 제보(status=pending)
  admin/                운영진 대시보드 (주문 · 구역 관리 · 문의)
  q/[code]/route.ts     QR 스캔 기록 → ad_url로 302
  api/admin/qr/[code]   QR PNG 다운로드 (관리자 전용)
  actions/              Server Actions (order, admin, public, upload)
lib/
  pricing.ts            ★ 가격은 여기서만 정의. 서버가 항상 재계산
  week.ts               주차 계산 (KST, 월요일 시작)
  code.ts               주문번호 생성 (0/O/1/I 제외 6자리)
  supabase/server.ts    service role 클라이언트 (server-only)
  supabase/client.ts    anon 클라이언트 (업로드용)
supabase/schema.sql     스키마 + RLS + 트리거 + 버킷 + seed
public/campus-map.svg   지도 플레이스홀더
```

## 운영 흐름

1. 고객이 신청 → 주문(`pending_payment`) + 칸 예약 생성 → `/orders/[코드]`에서 입금 안내
2. 고객은 신청 직후 Groble 결제창으로 이동해 카드·간편결제로 결제 (주문번호는 `?ref=`로 전달)
3. 운영진이 Groble 판매 내역에서 주문번호·금액 확인 → `/admin`에서 **결제 완료** (그로블 웹훅이 금액 일치 건은 자동 처리)
3. 드로어에서 포스터·QR PNG 다운로드 → QR을 포스터 구석에 붙여 인쇄 → 부착
4. 인증샷 업로드 (결제 완료 상태면 자동으로 **게시 중**) · 온라인 게시 링크 입력
5. 주가 끝나면 철거 후 **종료**. **취소**하면 예약된 칸이 즉시 풀림

## 결제 (Groble 결제창)

1. 그로블 Pro에서 상품 종류별 **결제창**을 만들고(가격 = 상품 기본가), 링크를 `GROBLE_URL_*` 환경변수에 넣고 재배포
2. 결제창 설정: 진입 페이지 `https://byeokjari.vercel.app/apply?type=…`, 이동 페이지 `https://byeokjari.vercel.app/orders` (돌아오면 방금 주문이 바로 보임)
3. 고객: "신청하고 결제하기" → 주문 저장(`pending_payment`) → 해당 결제창으로 이동(`?ref=주문번호`) → 카드·간편결제
4. 운영진: Groble 판매 내역에서 주문번호(ref)·금액 확인 → `/admin`에서 **결제 완료**. 웹훅을 등록해두면 금액이 일치하는 건은 자동으로 바뀜
5. 결제창은 고정가라 주문을 상품별 결제창으로 **나눠 결제**합니다(예: 일반 칸 1,000 + 온라인 게시 1,000). 하나로 끝나면 신청 직후 바로 이동, 여러 번이면 주문 페이지에 순서대로 버튼이 뜨고 웹훅이 같은 주문번호 결제를 합산해 결제 완료 처리. 금액 구성은 `orders.price_detail`(마이그레이션 004)에 저장. `GROBLE_LINKS_BY_AMOUNT`에 같은 금액 결제창이 있으면 한 번에 결제

## 가정

- **캠퍼스 지도**: 민족사관고등학교. `public/campus-map.svg`는 OpenStreetMap 건물·도로 데이터로 생성했습니다(© OpenStreetMap contributors, ODbL — 지도 안 표기 유지 필요). 소사관·가정교육관·창의관은 사용하지 않는 건물이라 이름 없이 흐리게 표시합니다. 덕고관=기숙사, 충무관 안에 도서관. 구역 6개(민족교육관 현관·덕고관 로비=프리미엄, 충무관 도서관 앞·다산관·체육관·영어교육관=일반)는 실제 게시판 위치를 확인한 것이 아니므로 `/admin → 구역 관리`에서 이름·좌표·칸 수를 맞춰주세요. `public/campus-map.png`를 넣으면 그 이미지가 우선 사용됩니다(10:7 비율).
- **주차/시간대**: 모든 주차는 한국 시간(KST) 기준 월요일 시작입니다. "이번 주"는 일요일에도 예약할 수 있습니다(스펙대로 이번 주/다음 주 모두 허용). 운영 상 막고 싶다면 `lib/week.ts`의 `bookableWeeks`만 바꾸면 됩니다.
- **패키지 칸 선택**: 기본은 자동 배정(프리미엄 1칸 + 일반 2칸, 일반은 가능한 서로 다른 구역에 분산). "직접 고르기"는 칸 단위가 아니라 **선호 구역**을 고르는 방식이며, 그새 마감되면 다른 구역으로 배정합니다.
- **칸 주문 + 온라인 게시**: 칸 주문/패키지에도 온라인 게시 대행(+1,000원)과 소개글 작성(+1,000원)을 추가할 수 있습니다. 월 구독에는 온라인 옵션을 붙이지 않습니다(운영진이 수동 처리).
- **소개글 작성 요청**을 고른 경우 입력란은 "꼭 들어갈 내용" 메모(선택)로 쓰이고 `intro_text`에 저장됩니다.
- **포스터 업로드**: Vercel 서버리스 요청 크기 제한(4.5MB)을 피하려고, 서버가 Supabase **signed upload URL**을 발급하고 브라우저가 Storage로 직접 올립니다. 서버는 저장된 URL이 우리 버킷 주소인지 검증합니다. 월 구독은 포스터가 선택 사항입니다.
- **주문 조회 보안**: 주문 페이지는 주문번호(32^6 ≈ 10억 조합)를 아는 사람만 볼 수 있다는 전제입니다. 연락처는 고객 페이지에 노출하지 않습니다.
- **Groble 결제 확인**: 기본은 운영진 수동 확인입니다. 링크의 `ref` 값은 구매자가 바꿀 수 있으니 금액·주문번호를 함께 확인하세요.
- **QR**: `{SITE_URL}/q/{코드}`를 가리키며, 스캔할 때마다 `scans`에 기록하고 `ad_url`(없으면 주문 페이지)로 302 리다이렉트합니다.
- **관리자 인증**: 비밀번호가 맞으면 `sha256(비밀번호)` 기반 토큰을 httpOnly 쿠키(7일)에 저장합니다. 비밀번호를 바꾸면 기존 세션은 자동 무효화됩니다.
- **기부 예정액** = 입금 확인 금액(결제 완료·게시 중·종료 주문의 합) 전액.
- **구역 제보**: 제보는 일반 등급·3×2칸으로 저장되고, 승인할 때 관리자가 등급·칸 수·좌표를 정합니다. 제보자 연락처는 `note`에 들어가므로 승인 전에 지워주세요(메모는 공개됨).
- **환불 정책**(FAQ): 부착 전 전액 환불, 부착 후 불가로 가정했습니다.
- 개인정보는 게시 종료 후 30일 / 해커톤 종료 후 파기한다고 안내합니다.
