// 주차 계산 (한국 시간 기준, 월요일 시작)
const DAY = 86_400_000;

function kstDate(now = new Date()) {
  const k = new Date(now.getTime() + 9 * 3600_000);
  return new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate()));
}

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function weekStart(offset = 0, now = new Date()): string {
  const d = kstDate(now);
  const dow = (d.getUTCDay() + 6) % 7; // 월=0
  return iso(new Date(d.getTime() - dow * DAY + offset * 7 * DAY));
}

export function bookableWeeks(now = new Date()) {
  return [
    { value: weekStart(0, now), label: "이번 주" },
    { value: weekStart(1, now), label: "다음 주" },
  ];
}

export function isBookableWeek(w: string) {
  return bookableWeeks().some((b) => b.value === w);
}

export function weekRange(ws: string) {
  const start = new Date(ws + "T00:00:00Z");
  const end = new Date(start.getTime() + 6 * DAY);
  const f = (d: Date) => `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
  return `${f(start)}(월) – ${f(end)}(일)`;
}

export function weekLabel(ws: string) {
  const b = bookableWeeks().find((x) => x.value === ws);
  return b ? `${b.label} · ${weekRange(ws)}` : weekRange(ws);
}

export function kstTodayStartISO(now = new Date()) {
  // 오늘 00:00 KST 의 UTC ISO
  return new Date(kstDate(now).getTime() - 9 * 3600_000).toISOString();
}
