import { createHmac, timingSafeEqual } from "crypto";
import { db, isSupabaseConfigured } from "@/lib/supabase/server";
import { CODE_RE } from "@/lib/code";

export const dynamic = "force-dynamic";

// 그로블 웹훅: signature = HEX(HMAC-SHA256(secret, "{timestamp}.{raw_body}")), 타임스탬프 ±5분
const TOLERANCE_SEC = 5 * 60;

function safeEqualHex(a: string, b: string) {
  const x = Buffer.from(a.toLowerCase());
  const y = Buffer.from(b.toLowerCase());
  return x.length === y.length && timingSafeEqual(x, y);
}

function verify(raw: string, ts: string | null, sigs: (string | null)[]) {
  const secrets = [process.env.GROBLE_WEBHOOK_SECRET, process.env.GROBLE_WEBHOOK_SECRET_PREVIOUS].filter(Boolean) as string[];
  if (!secrets.length || !ts) return false;
  const t = Number(ts);
  if (!Number.isFinite(t) || Math.abs(Date.now() / 1000 - t) > TOLERANCE_SEC) return false;
  const expected = secrets.map((s) => createHmac("sha256", s).update(`${ts}.${raw}`).digest("hex"));
  return sigs.some((sig) => sig && expected.some((e) => safeEqualHex(e, sig)));
}

type Obj = Record<string, unknown>;
const get = (o: unknown, path: string): unknown => path.split(".").reduce<unknown>((a, k) => (a && typeof a === "object" ? (a as Obj)[k] : undefined), o);

/** sellerReference(=주문번호) 우선, 없으면 설문 답변에서 6자리 주문번호를 찾는다 */
function findOrderCode(obj: unknown): string | null {
  const ref = get(obj, "sellerReference");
  if (typeof ref === "string" && CODE_RE.test(ref.toUpperCase())) return ref.toUpperCase();
  const answers = get(obj, "questionAnswers");
  if (Array.isArray(answers)) {
    for (const a of answers) {
      const m = String((a as Obj)?.answer ?? "").toUpperCase().match(/[A-HJ-NP-Z2-9]{6}/);
      if (m && CODE_RE.test(m[0])) return m[0];
    }
  }
  return null;
}

async function appendNote(orderId: string, prev: string | null, line: string) {
  const stamp = new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
  return db().from("orders").update({ admin_note: [prev, `[${stamp}] ${line}`].filter(Boolean).join("\n") }).eq("id", orderId);
}

export async function POST(req: Request) {
  const raw = await req.text(); // 서명 검증은 파싱 전 원문으로
  if (!verify(raw, req.headers.get("x-groble-timestamp"), [req.headers.get("x-groble-signature"), req.headers.get("x-groble-signature-previous")]))
    return new Response("invalid signature", { status: 401 });
  if (!isSupabaseConfigured()) return new Response("not configured", { status: 503 }); // 그로블이 재시도함

  let evt: Obj;
  try {
    evt = JSON.parse(raw);
  } catch {
    return new Response("bad json", { status: 400 });
  }
  const id = String(evt.id ?? req.headers.get("x-groble-idempotency-key") ?? "");
  const type = String(evt.type ?? "");
  const obj = get(evt, "data.object");
  const merchantUid = (get(obj, "merchantUid") as string | undefined) ?? null;
  if (!id) return new Response("missing id", { status: 400 });

  // 중복 수신 방지: 이미 처리한 이벤트면 바로 200
  const { data: seen } = await db().from("payment_events").select("id").eq("id", id).maybeSingle();
  if (seen) return Response.json({ ok: true, duplicate: true });

  let code: string | null = null;
  let amount: number | null = null;
  let result = "ignored";

  try {
    if (type === "payment.completed") {
      code = findOrderCode(obj);
      amount = Number(get(obj, "pricing.finalAmount") ?? NaN);
      const { data: order } = code ? await db().from("orders").select("id, status, total_price, admin_note, order_type").eq("code", code).maybeSingle() : { data: null };
      if (!order) result = "no_order";
      else if (order.status !== "pending_payment") {
        result = "already";
        await appendNote(order.id, order.admin_note, `그로블 결제 추가 수신 ${amount}원 (merchantUid ${merchantUid}) — 이미 '${order.status}' 상태라 변경 안 함`);
      } else {
        // 결제창이 상품별로 나뉘어 있어 한 주문을 여러 번 나눠 결제할 수 있다 → 같은 주문번호 결제를 합산
        const { data: prev } = await db().from("payment_events").select("amount").eq("order_code", code).eq("type", "payment.completed");
        const sum = (prev ?? []).reduce((acc, e) => acc + (e.amount ?? 0), 0) + (Number.isFinite(amount) ? amount : 0);
        const uid = merchantUid ? `${merchantUid}` : "";
        if (sum >= order.total_price) {
          result = sum === order.total_price ? "matched" : "overpaid";
          await db().from("orders").update({ status: order.order_type === "dorm" ? "reviewing" : "paid", groble_merchant_uid: uid || null }).eq("id", order.id);
          await appendNote(
            order.id,
            order.admin_note,
            sum === order.total_price
              ? `그로블 결제 자동 확인 ${amount}원 (누적 ${sum}원 / 주문 ${order.total_price}원, merchantUid ${uid})`
              : `⚠ 그로블 초과 결제: 누적 ${sum}원 / 주문 ${order.total_price}원 (merchantUid ${uid}) — 차액 환불 확인`,
          );
        } else {
          result = "partial";
          await db().from("orders").update({ groble_merchant_uid: uid || null }).eq("id", order.id);
          await appendNote(order.id, order.admin_note, `그로블 부분 결제 ${amount}원 (누적 ${sum}원 / 주문 ${order.total_price}원, merchantUid ${uid})`);
        }
      }
    } else if (type === "payment.refunded" || type === "payment.cancel_requested") {
      amount = Number(get(obj, "refund.amount") ?? get(obj, "pricing.finalAmount") ?? NaN);
      // 나눠 결제한 경우가 있어 결제 기록(payment_events)에서 주문번호를 먼저 찾는다
      const { data: ev } = merchantUid
        ? await db().from("payment_events").select("order_code").eq("merchant_uid", merchantUid).eq("type", "payment.completed").not("order_code", "is", null).limit(1).maybeSingle()
        : { data: null };
      const { data: order } = ev?.order_code
        ? await db().from("orders").select("id, code, admin_note").eq("code", ev.order_code).maybeSingle()
        : merchantUid
          ? await db().from("orders").select("id, code, admin_note").eq("groble_merchant_uid", merchantUid).maybeSingle()
          : { data: null };
      code = order?.code ?? null;
      result = order ? "noted" : "no_order";
      if (order)
        await appendNote(
          order.id,
          order.admin_note,
          type === "payment.refunded" ? `그로블 환불 ${amount}원 처리됨 — 필요하면 주문을 '취소'로 바꿔 칸을 풀어주세요` : `그로블 취소 요청 접수: ${get(obj, "cancelRequest.detailReason") ?? ""}`,
        );
    }
  } catch (e) {
    console.error("groble webhook", e);
    return new Response("error", { status: 500 }); // 재시도
  }

  await db()
    .from("payment_events")
    .insert({ id, type, merchant_uid: merchantUid, seller_reference: (get(obj, "sellerReference") as string) ?? null, order_code: code, amount: Number.isFinite(amount) ? amount : null, result, payload: evt });

  return Response.json({ ok: true, result });
}
