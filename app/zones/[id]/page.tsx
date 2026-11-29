import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ImageOff, MapPin } from "lucide-react";
import { attachAvail } from "@/lib/data";
import { db, isSupabaseConfigured } from "@/lib/supabase/server";
import { bookableWeeks } from "@/lib/week";
import { PRICES, TIER_LABEL, won } from "@/lib/pricing";
import type { Zone } from "@/lib/types";
import { NotConfigured } from "@/components/States";
import { ZoneBooker } from "./ZoneBooker";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f-]{36}$/i;

export default async function ZonePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!isSupabaseConfigured())
    return (
      <div className="container-x py-16">
        <NotConfigured />
      </div>
    );
  if (!UUID_RE.test(id)) notFound();

  const weeks = bookableWeeks();
  const [{ data: zone }, { data: bookings }] = await Promise.all([
    db().from("zones").select("*").eq("id", id).eq("status", "approved").eq("kind", "board").maybeSingle(),
    db().from("bookings").select("zone_id, cell_index, week_start").eq("zone_id", id).in("week_start", weeks.map((w) => w.value)),
  ]);
  if (!zone) notFound();
  const [z] = attachAvail([zone as Zone], bookings ?? [], weeks.map((w) => w.value));
  const initialWeek = typeof sp.week === "string" && weeks.some((w) => w.value === sp.week) ? sp.week : weeks[0].value;

  return (
    <div className="container-x py-8 md:py-10">
      <Link href="/map" className="inline-flex items-center gap-1 rounded-md text-sm font-bold text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-accent">
        <ChevronLeft size={16} /> 지도로 돌아가기
      </Link>
      <ZoneBooker zone={z} weeks={weeks} initialWeek={initialWeek}>
          <div className="flex flex-col gap-6 sm:flex-row">
            <div className="aspect-[4/3] w-full shrink-0 overflow-hidden rounded-2xl bg-paper-2 sm:w-72">
              {z.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={z.photo_url} alt={`${z.name} 사진`} className="h-full w-full object-cover" />
              ) : (
                <div className="grid h-full place-items-center text-muted">
                  <span className="flex flex-col items-center gap-2 text-sm"><ImageOff size={26} />사진 준비 중</span>
                </div>
              )}
            </div>
            <div>
              <span className={`chip ${z.tier === "premium" ? "bg-accent text-white" : "bg-paper-2 text-ink-2"}`}>
                {TIER_LABEL[z.tier]} · {won(PRICES[z.tier])}/칸·주
              </span>
              <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">{z.name}</h1>
              <p className="mt-1 flex items-center gap-1 text-muted"><MapPin size={15} /> {z.building}</p>
              {z.note && <p className="mt-4 max-w-md leading-relaxed text-ink-2">{z.note}</p>}
              <p className="mt-4 text-sm text-muted">
                게시판 {z.grid_cols}×{z.grid_rows} = 총 {z.total}칸 · 1칸 = A4 1장 · 인쇄·부착·철거 포함
              </p>
              {z.submitted_by && <p className="mt-1 text-sm text-muted">제보: {z.submitted_by} 님</p>}
            </div>
          </div>
      </ZoneBooker>
    </div>
  );
}
