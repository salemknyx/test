import { getSetting, setSetting } from "@/lib/db";
import { fail, ok, readJson } from "@/lib/api";
import { turboPassMode, verifyOrganization } from "@/lib/turbopass";

export const dynamic = "force-dynamic";

export async function GET() {
  return ok({
    mode: turboPassMode(),
    organization_uuid: getSetting("TURBOPASS_ORGANIZATION_UUID"),
    webhook_url: getSetting("TURBOPASS_WEBHOOK_URL"),
    smtp_configured: Boolean(getSetting("SMTP_HOST")),
    token_set: Boolean(getSetting("TURBOPASS_ACCESS_TOKEN")),
  });
}

export async function POST(req: Request) {
  const body = await readJson<{
    access_token?: string;
    organization_uuid?: string;
    webhook_url?: string;
    verify?: boolean;
  }>(req);

  if (body.access_token !== undefined) setSetting("TURBOPASS_ACCESS_TOKEN", body.access_token.trim());
  if (body.organization_uuid !== undefined) setSetting("TURBOPASS_ORGANIZATION_UUID", body.organization_uuid.trim());
  if (body.webhook_url !== undefined) setSetting("TURBOPASS_WEBHOOK_URL", body.webhook_url.trim());

  let verification: { ok: boolean; detail: string } | null = null;
  if (body.verify && turboPassMode() === "real") {
    const orgUuid = getSetting("TURBOPASS_ORGANIZATION_UUID");
    if (!orgUuid) return fail("Organization UUID required to verify");
    try {
      await verifyOrganization(orgUuid);
      verification = { ok: true, detail: "Organization verified with TurboPass API" };
    } catch (err) {
      verification = { ok: false, detail: (err as Error).message };
    }
  }

  return ok({ mode: turboPassMode(), verification });
}
