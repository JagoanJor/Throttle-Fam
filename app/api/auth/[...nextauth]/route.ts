import { handlers } from "../../../../lib/auth";
import { adminEnabled } from "../../../../lib/hosting";
import type { NextRequest } from "next/server";
export function GET(request: NextRequest) {
  return adminEnabled()
    ? handlers.GET(request)
    : new Response(null, { status: 404 });
}
export function POST(request: NextRequest) {
  return adminEnabled()
    ? handlers.POST(request)
    : new Response(null, { status: 404 });
}
