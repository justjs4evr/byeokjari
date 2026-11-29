import "server-only";
import { db } from "./supabase/server";
import { isSellable, ROOM_OCCUPANTS } from "./dorm";
import type { DormFloor, Zone } from "./types";

export interface DormSlot {
  id: string;
  kind: "dorm_door" | "wardrobe";
  floor: number;
  room_no: number;
  slot_no: number | null;
  consent: "none" | "granted" | "revoked";
  sellable: boolean;
  taken: Record<string, boolean>; // week -> 예약됨
}
export interface DormRoom {
  floor: number;
  room_no: number;
  teacher: boolean;
  door: DormSlot | null;
  wardrobes: DormSlot[];
  doorConsents: number; // 승인된 방문 동의 수 (/6)
}
export interface DormState {
  floors: (DormFloor & { sellableDoors: number; sellableWardrobes: number })[];
  rooms: Record<number, DormRoom[]>;
}

type DZ = Pick<Zone, "id" | "kind" | "floor" | "room_no" | "slot_no" | "consent_status" | "approved_floor" | "status">;

export async function loadDormZones() {
  const [{ data: floors, error: e1 }, { data: zones, error: e2 }] = await Promise.all([
    db().from("dorm_floors").select("*").order("floor"),
    db().from("zones").select("id, kind, floor, room_no, slot_no, consent_status, approved_floor, status").in("kind", ["dorm_door", "wardrobe"]).limit(5000),
  ]);
  if (e1 || e2) throw new Error((e1 || e2)!.message);
  return { floors: (floors ?? []) as DormFloor[], zones: (zones ?? []) as DZ[] };
}

/** 방 번호가 층의 호실 수 안에 있고, 판매 조건(isSellable)을 만족하는지 */
export function sellableMap(floors: DormFloor[], zones: DZ[]) {
  const roomsOf = new Map(floors.map((f) => [f.floor, f.rooms]));
  const doorOf = new Map<string, DZ>();
  for (const z of zones) if (z.kind === "dorm_door") doorOf.set(`${z.floor}-${z.room_no}`, z);
  const out = new Map<string, boolean>();
  for (const z of zones) {
    const inRange = (z.room_no ?? 0) <= (roomsOf.get(z.floor ?? 0) ?? 0);
    out.set(z.id, inRange && isSellable(z, doorOf.get(`${z.floor}-${z.room_no}`)));
  }
  return out;
}

export async function getDormState(weeks: string[]): Promise<DormState> {
  const { floors, zones } = await loadDormZones();
  const ids = zones.map((z) => z.id);
  const [{ data: bookings }, { data: consents }] = await Promise.all([
    ids.length ? db().from("bookings").select("zone_id, week_start").in("week_start", weeks).in("zone_id", ids) : Promise.resolve({ data: [] as { zone_id: string; week_start: string }[] }),
    db().from("dorm_consents").select("floor, room_no").eq("kind", "dorm_door").eq("status", "approved"),
  ]);
  const taken = new Set((bookings ?? []).map((b) => `${b.zone_id}|${b.week_start}`));
  const consentCount = new Map<string, number>();
  for (const c of consents ?? []) consentCount.set(`${c.floor}-${c.room_no}`, (consentCount.get(`${c.floor}-${c.room_no}`) ?? 0) + 1);
  const sell = sellableMap(floors, zones);

  const toSlot = (z: DZ): DormSlot => ({
    id: z.id,
    kind: z.kind as DormSlot["kind"],
    floor: z.floor!,
    room_no: z.room_no!,
    slot_no: z.slot_no ?? null,
    consent: (z.consent_status ?? "none") as DormSlot["consent"],
    sellable: sell.get(z.id) ?? false,
    taken: Object.fromEntries(weeks.map((w) => [w, taken.has(`${z.id}|${w}`)])),
  });

  const rooms: Record<number, DormRoom[]> = {};
  for (const f of floors) {
    rooms[f.floor] = Array.from({ length: f.rooms }, (_, i) => {
      const r = i + 1;
      const mine = zones.filter((z) => z.floor === f.floor && z.room_no === r);
      const door = mine.find((z) => z.kind === "dorm_door");
      return {
        floor: f.floor,
        room_no: r,
        teacher: r === 1,
        door: door ? toSlot(door) : null,
        wardrobes: mine.filter((z) => z.kind === "wardrobe").sort((a, b) => (a.slot_no ?? 0) - (b.slot_no ?? 0)).map(toSlot),
        doorConsents: Math.min(ROOM_OCCUPANTS, consentCount.get(`${f.floor}-${r}`) ?? 0),
      };
    });
  }
  return {
    floors: floors.map((f) => ({
      ...f,
      sellableDoors: (rooms[f.floor] ?? []).filter((r) => r.door?.sellable).length,
      sellableWardrobes: (rooms[f.floor] ?? []).reduce((a, r) => a + r.wardrobes.filter((w) => w.sellable).length, 0),
    })),
    rooms,
  };
}

/** 동의 신청/철회 후 해당 칸의 consent_status 재계산 */
export async function recomputeConsent(kind: "dorm_door" | "wardrobe", floor: number, room_no: number, slot_no: number | null) {
  let q = db().from("dorm_consents").select("status").eq("kind", kind).eq("floor", floor).eq("room_no", room_no);
  q = slot_no == null ? q.is("slot_no", null) : q.eq("slot_no", slot_no);
  const { data } = await q;
  const approved = (data ?? []).filter((c) => c.status === "approved").length;
  const revoked = (data ?? []).some((c) => c.status === "revoked");
  const need = kind === "dorm_door" ? ROOM_OCCUPANTS : 1;
  const status = approved >= need ? "granted" : revoked ? "revoked" : "none";
  let u = db().from("zones").update({ consent_status: status }).eq("kind", kind).eq("floor", floor).eq("room_no", room_no);
  u = slot_no == null ? u.is("slot_no", null) : u.eq("slot_no", slot_no);
  await u;
  return status;
}
