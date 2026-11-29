import type { Metadata } from "next";
import { db, isSupabaseConfigured } from "@/lib/supabase/server";
import { NotConfigured } from "@/components/States";
import { ConsentForm } from "./ConsentForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "기숙사 광고 동의" };

export default async function ConsentPage() {
  if (!isSupabaseConfigured())
    return (
      <div className="container-x py-16">
        <NotConfigured />
      </div>
    );
  const { data: floors } = await db().from("dorm_floors").select("floor, rooms").order("floor");
  return (
    <div className="container-x py-10 md:py-14">
      <div className="mx-auto max-w-2xl">
        <p className="eyebrow">덕고관 · 광고 동의</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">우리 방문, 내 옷장에 광고 받기</h1>
        <p className="mt-3 leading-relaxed text-ink-2">
          방문 광고는 그 방에 사는 <b>6명 전원</b>이 동의해야 열려요. 옷장 광고는 <b>옷장 주인 본인</b>의 동의만 있으면 돼요(방문 동의가 먼저 필요해요).
          대리 동의를 막기 위해 신청은 운영진이 본인 확인 후 반영해요.
        </p>
        <ConsentForm floors={(floors ?? []) as { floor: number; rooms: number }[]} />
      </div>
    </div>
  );
}
