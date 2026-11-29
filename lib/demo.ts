import "server-only";
import { cookies } from "next/headers";
import { isAdmin } from "./admin";

export const DEMO_COOKIE = "bj_demo"; // httpOnly — 서버 판단용
export const DEMO_UI_COOKIE = "bj_demo_ui"; // 화면 표시용 (보안 판단에 쓰지 않음)

/** 데모 모드: 관리자 세션 + 데모 쿠키가 모두 있어야 켜진 것으로 본다 */
export async function isDemo() {
  const c = await cookies();
  if (c.get(DEMO_COOKIE)?.value !== "1") return false;
  return isAdmin();
}
