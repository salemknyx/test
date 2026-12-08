import { db, type VehicleRow } from "@/lib/db";
import { fail, ok, readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const status = new URL(req.url).searchParams.get("status");
  const rows = (
    status
      ? db.prepare("SELECT * FROM vehicles WHERE status = ? ORDER BY created_at DESC").all(status)
      : db.prepare("SELECT * FROM vehicles ORDER BY created_at DESC").all()
  ) as VehicleRow[];
  return ok({ vehicles: rows });
}

type NewVehicle = {
  stock_number?: string;
  vin?: string;
  year?: number;
  make?: string;
  model?: string;
  trim?: string;
  mileage?: number;
  color?: string;
  cost?: number | null;
  asking_price?: number | null;
  status?: string;
  notes?: string;
};

export async function POST(req: Request) {
  const body = await readJson<NewVehicle>(req);
  if (!body.stock_number || !body.year || !body.make || !body.model) {
    return fail("stock_number, year, make and model are required");
  }
  const result = db
    .prepare(
      `INSERT INTO vehicles (stock_number, vin, year, make, model, trim, mileage, color, cost, asking_price, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      body.stock_number,
      body.vin ?? "",
      body.year,
      body.make,
      body.model,
      body.trim ?? "",
      body.mileage ?? 0,
      body.color ?? "",
      body.cost ?? null,
      body.asking_price ?? null,
      body.status ?? "in_stock",
      body.notes ?? ""
    );
  const row = db.prepare("SELECT * FROM vehicles WHERE id = ?").get(Number(result.lastInsertRowid));
  return ok({ vehicle: row }, 201);
}
