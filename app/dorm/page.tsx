import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { getDormState } from "@/lib/dorm-data";
import { bookableWeeks } from "@/lib/week";
import { NotConfigured } from "@/components/States";
import { DormBooker } from "./DormBooker";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "덕고관 기숙사 광고" };

export default async function DormPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!isSupabaseConfigured())
    return (
      <div className="container-x py-16">
        <NotConfigured />
      </div>
    );
  const sp = await searchParams;
  const weeks = bookableWeeks();
  const state = await getDormState(weeks.map((w) => w.value));
  const f = Number(sp.floor);
  const firstOpen = state.floors.find((x) => x.approved && x.sellableDoors + x.sellableWardrobes > 0)?.floor ?? 8;
  const initialFloor = f >= 1 && f <= 10 ? f : firstOpen;

  return (
    <div className="container-x py-6 md:py-8">
      <div className="mb-5 flex flex-col justify-between gap-2 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">덕고관 · 기숙사 광고</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">방문 앞, 옷장 문까지.</h1>
        </div>
        <p className="max-w-md text-sm text-muted">
          거주자 전원이 동의한 방문과, 주인이 동의한 옷장에만 붙여요. 어떤 광고인지는 운영진이 미리 심사해요.{" "}
          <Link href="/dorm/consent" className="link">우리 방 동의하기</Link>
        </p>
      </div>
      <DormBooker state={state} weeks={weeks} initialFloor={initialFloor} />
    </div>
  );
}
