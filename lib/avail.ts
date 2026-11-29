import type { ZoneWithAvail } from "./types";

export function remaining(z: ZoneWithAvail, week: string) {
  return Math.max(0, z.total - (z.taken[week]?.length ?? 0));
}
