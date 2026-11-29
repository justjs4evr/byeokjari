// 항공사진 모드(NEXT_PUBLIC_SHOW_AERIAL=true)에서 쓰는 구역 핀 좌표.
// public/aerial.jpg 기준 퍼센트 좌표. 키는 구역 이름(zones.name).
// /admin → 구역 관리 → 항공사진을 클릭하면 이 형식의 한 줄이 복사돼요. 여기에 붙여넣고 재배포하세요.
export const AERIAL_PINS: Record<string, { x: number; y: number }> = {
  // "덕고관 기숙사 로비": { x: 18.5, y: 34.2 },
};
