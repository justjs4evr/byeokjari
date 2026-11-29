import QRCode from "qrcode";
import { isAdmin } from "@/lib/admin";
import { CODE_RE } from "@/lib/code";
import { SITE_URL } from "@/lib/env";

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  if (!(await isAdmin())) return new Response("Unauthorized", { status: 401 });
  const { code } = await params;
  if (!CODE_RE.test(code)) return new Response("Bad code", { status: 400 });
  const png = await QRCode.toBuffer(`${SITE_URL}/q/${code}`, { width: 1024, margin: 2, errorCorrectionLevel: "M" });
  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="byeokjari-qr-${code}.png"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
