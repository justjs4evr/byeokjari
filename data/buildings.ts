// 3D 보기용 건물 양감 데이터.
// 위치·방향·크기: OpenStreetMap 건물 윤곽의 최소 외접 사각형 (2D 지도와 같은 x_pct/y_pct 좌표계).
// 층수·지붕: 학교 항공사진(reference/aerial.png, 사이트에 올리지 않음)을 보고 정함.
// w, d 는 지도 가로폭 대비 % (지도 가로 = 100), rot 은 화면 기준 시계방향 각도(도).
export interface Building {
  id: string;
  name: string;
  x_pct: number;
  y_pct: number;
  w: number;
  d: number;
  rot: number;
  floors: number;
  roof: "flat" | "hanok";
  inactive?: boolean; // 사용하지 않는 건물 (흐리게)
  zoneMatch?: string; // zones.building 이 이 문자열로 시작하면 이 건물의 구역
}

export const BUILDINGS: Building[] = [
  { id: "deokgo", name: "덕고관", x_pct: 84.4, y_pct: 69.8, w: 14.5, d: 4.6, rot: 0, floors: 12, roof: "flat", zoneMatch: "덕고관" },
  { id: "minjok", name: "민족교육관", x_pct: 57.8, y_pct: 73, w: 11.1, d: 12.5, rot: 59, floors: 2, roof: "hanok", zoneMatch: "민족교육관" },
  { id: "english", name: "영어교육관", x_pct: 69.5, y_pct: 72.5, w: 4.2, d: 7.1, rot: 62, floors: 2, roof: "hanok", zoneMatch: "영어교육관" },
  { id: "lecture", name: "공동강의실", x_pct: 60, y_pct: 84.8, w: 1.6, d: 3.9, rot: 57, floors: 2, roof: "hanok" },
  { id: "dasan", name: "다산관", x_pct: 63.3, y_pct: 19.3, w: 12.3, d: 10.8, rot: 73, floors: 3, roof: "hanok", zoneMatch: "다산관" },
  { id: "chungmu", name: "충무관", x_pct: 62.9, y_pct: 42.2, w: 12.1, d: 9.7, rot: 106, floors: 3, roof: "hanok", zoneMatch: "충무관" },
  { id: "gym", name: "체육관", x_pct: 13, y_pct: 80.3, w: 9.1, d: 6.4, rot: 113, floors: 3, roof: "flat", zoneMatch: "체육관" },
  { id: "gajeong", name: "가정교육관", x_pct: 8.8, y_pct: 51.6, w: 12.3, d: 2.2, rot: 57, floors: 2, roof: "hanok", inactive: true },
  { id: "sosa", name: "소사관", x_pct: 3.1, y_pct: 62.3, w: 9.3, d: 2.3, rot: 49, floors: 2, roof: "hanok", inactive: true },
  // 창의관은 현재 지도 범위(확대된 영역) 밖이라 3D에서 생략
];

export const DORM_BUILDING_ID = "deokgo";

export function buildingOfZone(zoneBuilding: string | null | undefined): Building | undefined {
  if (!zoneBuilding) return undefined;
  return BUILDINGS.find((b) => b.zoneMatch && zoneBuilding.startsWith(b.zoneMatch));
}
