import { db } from "@/lib/db";
import { fail, ok, readJson } from "@/lib/api";
import type { VehicleRow } from "@/lib/db";

export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

export async function PATCH(req: Request, { params }: Params) {
  const id = Number(params.id);
  const existing = db.prepare("SELECT * FROM vehicles WHERE id = ?").get(id) as VehicleRow | undefined;
  if (!existing) return fail("Vehicle not found", 404);

  const body = await readJson<Partial<VehicleRow>>(req);
  const next = { ...existing, ...body };
  db.prepare(
    `UPDATE vehicles SET stock_number = ?, vin = ?, year = ?, make = ?, model = ?, trim = ?, mileage = ?,
     color = ?, cost = ?, asking_price = ?, status = ?, notes = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(
    next.stock_number,
    next.vin,
    next.year,
    next.make,
    next.model,
    next.trim,
    next.mileage,
    next.color,
    next.cost ?? null,
    next.asking_price ?? null,
    next.status,
    next.notes,
    id
  );
  return ok({ vehicle: db.prepare("SELECT * FROM vehicles WHERE id = ?").get(id) });
}

export async function DELETE(_req: Request, { params }: Params) {
  db.prepare("DELETE FROM vehicles WHERE id = ?").run(Number(params.id));
  return ok({ deleted: true });
}
