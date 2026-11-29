import type { OrderType, Tier } from "./pricing";

export type OrderStatus = "pending_payment" | "paid" | "reviewing" | "posted" | "ended" | "cancelled";
export type ZoneKind = "board" | "dorm_door" | "wardrobe";
export type ConsentStatus = "none" | "granted" | "revoked";

export interface Zone {
  id: string;
  name: string;
  building: string | null;
  x_pct: number;
  y_pct: number;
  tier: Tier;
  photo_url: string | null;
  grid_cols: number;
  grid_rows: number;
  status: "approved" | "pending";
  submitted_by: string | null;
  note: string | null;
  created_at: string;
  kind?: ZoneKind;
  floor?: number | null;
  room_no?: number | null;
  slot_no?: number | null;
  consent_status?: ConsentStatus;
  approved_floor?: boolean;
}

export interface DormFloor {
  floor: number;
  rooms: number;
  approved: boolean;
  gender: "M" | "F" | null;
  manager_name: string | null;
  manager_contact: string | null;
}

export interface DormConsent {
  id: string;
  kind: "dorm_door" | "wardrobe";
  floor: number;
  room_no: number;
  slot_no: number | null;
  name: string;
  contact: string;
  status: "pending" | "approved" | "rejected" | "revoked";
  created_at: string;
}

export interface Booking {
  id: string;
  order_id: string;
  zone_id: string;
  cell_index: number;
  week_start: string;
}

export interface Order {
  id: string;
  code: string;
  order_type: OrderType;
  name: string;
  contact: string;
  org: string | null;
  ad_title: string;
  ad_url: string | null;
  poster_url: string | null;
  online_post: boolean;
  intro_text: string | null;
  intro_request: boolean;
  online_post_url: string | null;
  total_price: number;
  status: OrderStatus;
  proof_photo_url: string | null;
  admin_note: string | null;
  created_at: string;
}

export interface Lead {
  id: string;
  name: string;
  contact: string;
  org: string | null;
  message: string | null;
  created_at: string;
}

export interface ZoneWithAvail extends Zone {
  total: number;
  taken: Record<string, number[]>; // week_start -> 예약된 cell_index
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "결제 대기",
  paid: "결제 완료",
  reviewing: "심사 중",
  posted: "게시 중",
  ended: "종료",
  cancelled: "취소됨",
};

export const STATUS_FLOW: OrderStatus[] = ["pending_payment", "paid", "posted", "ended"];
/** 기숙사 주문은 결제 후 운영진 내용 심사를 거쳐야 게시된다 */
export const DORM_STATUS_FLOW: OrderStatus[] = ["pending_payment", "paid", "reviewing", "posted", "ended"];
export const flowFor = (orderType: string) => (orderType === "dorm" ? DORM_STATUS_FLOW : STATUS_FLOW);
