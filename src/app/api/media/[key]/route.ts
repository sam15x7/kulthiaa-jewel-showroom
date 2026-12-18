import { NextResponse } from "next/server";
import { env } from "@/server/env";
import { getMemoryPublic } from "@/server/storage";

/** Photographs held in server memory (demo mode, or local work with no Blob token). Production serves them straight from Blob storage. */
export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const f = env.demo || !env.blobToken ? getMemoryPublic(decodeURIComponent(key)) : null;
  if (!f || !/^(products|collections)\//.test(decodeURIComponent(key)) || f.mime !== "image/webp") return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(f.bytes), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
}
