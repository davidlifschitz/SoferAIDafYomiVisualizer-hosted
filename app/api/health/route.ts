import { NextResponse } from "next/server";

import { getServiceReadiness } from "@/lib/config/readiness";

export async function GET() {
  const readiness = await getServiceReadiness();

  return NextResponse.json(readiness, {
    status: readiness.ok ? 200 : 503,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
