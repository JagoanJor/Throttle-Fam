import { adminEnabled } from "../../../lib/hosting";
import { run } from "../../../lib/worker";
export const maxDuration = 240;
export async function GET(r: Request) {
  if (
    !adminEnabled() ||
    !process.env.CRON_SECRET ||
    r.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET
  )
    return new Response(null, { status: 401 });
  return Response.json({ processed: await run() });
}
