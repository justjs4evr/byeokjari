// 덕고관(기숙사) 공통 규칙 — 클라이언트·서버 공용
import type { Zone } from "./types";

export const DORM_FLOORS = Array.from({ length: 10 }, (_, i) => i + 1); // 1~10층 거주
export const WARDROBE_SLOTS = [1, 2, 3, 4, 5, 6];
export const ROOM_OCCUPANTS = 6;
export const TEACHER_ROOM = 1; // 각 층 1호실 = 지도교사실 (판매 불가)

export const roomLabel = (floor: number, room: number) => `${floor}${String(room).padStart(2, "0")}호`;

export function dormLabel(z: Pick<Zone, "kind" | "floor" | "room_no" | "slot_no">) {
  if (!z.floor || !z.room_no) return "";
  const base = `${z.floor}층 ${roomLabel(z.floor, z.room_no)}`;
  return z.kind === "wardrobe" ? `${base} 옷장 ${z.slot_no}번` : `${base} 방문`;
}

type SellZone = Pick<Zone, "kind" | "room_no" | "approved_floor" | "consent_status" | "status">;

/**
 * 판매 가능 판정 (한 곳에서만 정의). 서버 주문 생성도 이 함수를 쓴다.
 * - board: 승인된 구역
 * - dorm_door: 층 승인 + 1호실 아님 + 방 인원 전원 동의(granted)
 * - wardrobe: 위 방문 조건(같은 방 방문 동의 포함) + 그 옷장 주인 동의
 */
export function isSellable(z: SellZone, roomDoor?: SellZone | null): boolean {
  const kind = z.kind ?? "board";
  if (kind === "board") return z.status === "approved";
  if (z.room_no === TEACHER_ROOM || !z.approved_floor) return false;
  if (kind === "dorm_door") return z.consent_status === "granted";
  // wardrobe
  return z.consent_status === "granted" && !!roomDoor && isSellable(roomDoor);
}
