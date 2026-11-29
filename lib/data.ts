import "server-only";
import { db, isSupabaseConfigured } from "./supabase/server";
import type { Booking, Zone, ZoneWithAvail } from "./types";
import { bookableWeeks } from "./week";

export async function getZonesWithAvail(): Promise<ZoneWithAvail[]> {
  if (!isSupabaseConfigured()) throw new Error("NOT_CONFIGURED");
  const weeks = bookableWeeks().map((w) => w.value);
  const [{ data: zones, error: e1 }, { data: bookings, error: e2 }] = await Promise.all([
    db().from("zones").select("*").eq("status", "approved").eq("kind", "board").order("tier").order("name"),
    db().from("bookings").select("zone_id, cell_index, week_start").in("week_start", weeks),
  ]);
  if (e1 || e2) throw new Error((e1 || e2)!.message);
  return attachAvail((zones ?? []) as Zone[], (bookings ?? []) as Booking[], weeks);
}

export function attachAvail(zones: Zone[], bookings: Pick<Booking, "zone_id" | "cell_index" | "week_start">[], weeks: string[]): ZoneWithAvail[] {
  return zones.map((z) => {
    const taken: Record<string, number[]> = {};
    for (const w of weeks) taken[w] = [];
    for (const b of bookings) if (b.zone_id === z.id && taken[b.week_start]) taken[b.week_start].push(b.cell_index);
    return { ...z, x_pct: Number(z.x_pct), y_pct: Number(z.y_pct), total: z.grid_cols * z.grid_rows, taken };
  });
}

export { remaining } from "./avail";
