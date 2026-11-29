"use client";
import { createUploadUrl, type UploadKind } from "@/app/actions/upload";
import { browserDb } from "./supabase/client";

/** 서버에서 signed URL을 받아 브라우저에서 Storage로 직접 업로드. 공개 URL 반환 */
export async function uploadFile(file: File, kind: UploadKind): Promise<string> {
  const res = await createUploadUrl(kind, file.name, file.size, file.type);
  if ("error" in res) throw new Error(res.error);
  const { error } = await browserDb().storage.from("images").uploadToSignedUrl(res.path!, res.token!, file, {
    contentType: file.type,
  });
  if (error) throw new Error("업로드에 실패했어요. 네트워크를 확인하고 다시 시도해주세요.");
  return res.publicUrl!;
}
