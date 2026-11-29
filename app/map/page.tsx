import type { Metadata } from "next";
import { getZonesWithAvail } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { bookableWeeks } from "@/lib/week";
import { NotConfigured } from "@/components/States";
import { MapExplorer } from "./MapExplorer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "광고 자리 보기" };

export default async function MapPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const v = (await searchParams).view;
  const initialView = v === "3d" || v === "aerial" ? v : "2d";
  if (!isSupabaseConfigured())
    return (
      <div className="container-x py-16">
        <NotConfigured />
      </div>
    );
  const zones = await getZonesWithAvail();
  return (
    <div className="container-x py-6 md:py-7">
      <div className="mb-4 flex flex-col justify-between gap-2 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">광고 자리</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-[34px]">어디에 붙일까요?</h1>
        </div>
        <p className="text-sm text-muted">핀이나 목록을 눌러 구역을 고르고, 칸을 선택하세요.</p>
      </div>
      <MapExplorer zones={zones} weeks={bookableWeeks()} initialView={initialView} />
    </div>
  );
}
