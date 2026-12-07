import { applyWebhook } from "@/lib/turbopass";
import { fail, ok, readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const payload = await readJson<{ uuid?: string; status?: string; result?: unknown }>(req);
  try {
    const applied = applyWebhook(payload);
    if (!applied) return ok({ received: true, matched: false });
    return ok({ received: true, matched: true, status: applied.status });
  } catch (err) {
    return fail((err as Error).message, 400);
  }
}
