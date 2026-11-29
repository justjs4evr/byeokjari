// 공개 설정값 (NEXT_PUBLIC_*는 빌드 시점에 인라인됨)
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
export const CONTACT = process.env.NEXT_PUBLIC_CONTACT || "문의처 준비 중";
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
