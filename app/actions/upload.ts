"use server";
import { randomUUID } from "crypto";
import { BUCKET, db, isSupabaseConfigured, publicUrl } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/admin";

const RULES = {
  poster: { max: 10 * 1024 * 1024, types: ["application/pdf", "image/png", "image/jpeg"] },
  zone: { max: 10 * 1024 * 1024, types: ["image/png", "image/jpeg", "image/webp", "image/heic", "image/heif"] },
  proof: { max: 10 * 1024 * 1024, types: ["image/png", "image/jpeg", "image/webp", "image/heic", "image/heif"] },
} as const;

export type UploadKind = keyof typeof RULES;

export async function createUploadUrl(kind: UploadKind, fileName: string, size: number, type: string) {
  if (!isSupabaseConfigured()) return { error: "서버 설정이 아직 끝나지 않았어요. 잠시 후 다시 시도해주세요." };
  const rule = RULES[kind];
  if (!rule) return { error: "잘못된 요청이에요." };
  if (kind === "proof" && !(await isAdmin())) return { error: "권한이 없어요." };
  if (size > rule.max) return { error: "파일은 10MB 이하만 올릴 수 있어요." };
  if (!(rule.types as readonly string[]).includes(type)) return { error: "지원하지 않는 파일 형식이에요." };

  const ext = (fileName.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5);
  const path = `${kind}/${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${ext}`;
  const { data, error } = await db().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { error: "업로드 준비에 실패했어요. 다시 시도해주세요." };
  return { path, token: data.token, publicUrl: publicUrl(path) };
}
