import { visionLeft } from "@/lib/budget";

export const runtime = "nodejs";

export async function GET() {
  return Response.json(
    { vision: await visionLeft() },
    { headers: { "Cache-Control": "public, s-maxage=30" } },
  );
}
