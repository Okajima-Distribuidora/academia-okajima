import { timingSafeEqual } from "node:crypto";
import { cleanupLibrary } from "@/lib/library/server";
export async function GET(request: Request) {
  const expected = process.env.CRON_SECRET;
  const actual = request.headers.get("authorization") ?? "";
  if (!expected || Buffer.byteLength(actual) !== Buffer.byteLength(`Bearer ${expected}`) || !timingSafeEqual(Buffer.from(actual), Buffer.from(`Bearer ${expected}`))) return new Response(null, { status: 401 });
  await cleanupLibrary(); return Response.json({ ok: true });
}
