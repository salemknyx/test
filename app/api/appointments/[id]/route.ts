import { db } from "@/lib/db";
import { fail, ok, readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

export async function PATCH(req: Request, { params }: Params) {
  const id = Number(params.id);
  const existing = db.prepare("SELECT * FROM appointments WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existing) return fail("Appointment not found", 404);
  const body = await readJson<{ status?: string; starts_at?: string; ends_at?: string }>(req);
  const next = { ...existing, ...body };
  db.prepare(
    "UPDATE appointments SET status = ?, starts_at = ?, ends_at = ? WHERE id = ?"
  ).run(next.status as string, next.starts_at as string, next.ends_at as string, id);
  return ok({ appointment: db.prepare("SELECT * FROM appointments WHERE id = ?").get(id) });
}

export async function DELETE(_req: Request, { params }: Params) {
  db.prepare("DELETE FROM appointments WHERE id = ?").run(Number(params.id));
  return ok({ deleted: true });
}
