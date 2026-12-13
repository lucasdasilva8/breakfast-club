import { NextRequest, NextResponse } from "next/server";
import { isAllowedCoverUrl } from "@/lib/covers";

export const runtime = "nodejs";

const UA =
  "BreakfastClub/1.0 (chapter book club; https://github.com/lucasdasilva8/breakfast-club)";

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("u") || "";
  let url = "";
  try {
    url = decodeURIComponent(raw);
  } catch {
    return new NextResponse("Bad cover URL", { status: 400 });
  }

  if (!isAllowedCoverUrl(url)) {
    return new NextResponse("Cover host not allowed", { status: 400 });
  }

  try {
    const upstream = await fetch(url, {
      headers: {
        "User-Agent": UA,
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
      next: { revalidate: 60 * 60 * 24 * 7 },
    });

    if (!upstream.ok) {
      return new NextResponse("Cover unavailable", { status: 404 });
    }

    const contentType = upstream.headers.get("content-type") || "image/jpeg";
    if (!contentType.startsWith("image/")) {
      return new NextResponse("Not an image", { status: 502 });
    }

    const bytes = await upstream.arrayBuffer();
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=604800, stale-while-revalidate=86400",
      },
    });
  } catch {
    return new NextResponse("Cover fetch failed", { status: 502 });
  }
}
