import type { Metadata } from "next";
import { getZonesWithAvail } from "@/lib/data";
import { SubmitZoneForm } from "./SubmitZoneForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "광고 구역 제보" };

export default async function SubmitZonePage() {
  let pins: { id: string; name: string; x_pct: number; y_pct: number; tier: "premium" | "standard" }[] = [];
  try {
    pins = (await getZonesWithAvail()).map((z) => ({ id: z.id, name: z.name, x_pct: z.x_pct, y_pct: z.y_pct, tier: z.tier }));
  } catch {}
  return (
    <div className="container-x py-10 md:py-14">
      <p className="eyebrow">광고 구역 제보</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">좋은 벽, 알고 계신가요?</h1>
      <p className="mt-3 max-w-xl text-ink-2">
        사람이 많이 지나가는데 아직 지도에 없는 게시판이나 벽을 알려주세요.{" "}
        <b className="text-ink">승인되면 제보자 이름을 구역에 남겨드려요.</b>
      </p>
      <SubmitZoneForm pins={pins} />
    </div>
  );
}
