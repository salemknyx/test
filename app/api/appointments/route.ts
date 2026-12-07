import { db, logActivity, type AppointmentRow } from "@/lib/db";
import { fail, ok, readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  let rows: AppointmentRow[];
  if (from && to) {
    rows = db
      .prepare(
        "SELECT * FROM appointments WHERE starts_at >= ? AND starts_at <= ? ORDER BY starts_at ASC"
      )
      .all(from, to) as AppointmentRow[];
  } else {
    rows = db.prepare("SELECT * FROM appointments ORDER BY starts_at ASC").all() as AppointmentRow[];
  }
  return ok({ appointments: rows });
}

type NewAppt = {
  customer_id?: number | null;
  title?: string;
  type?: string;
  starts_at?: string;
  ends_at?: string;
  location?: string;
  notes?: string;
};

export async function POST(req: Request) {
  const body = await readJson<NewAppt>(req);
  if (!body.title || !body.starts_at || !body.ends_at) {
    return fail("title, starts_at and ends_at are required");
  }
  const result = db
    .prepare(
      "INSERT INTO appointments (customer_id, title, type, starts_at, ends_at, location, notes) VALUES (?, ?, ?, ?, ?, ?, ?)"
    )
    .run(
      body.customer_id ?? null,
      body.title,
      body.type ?? "follow_up",
      body.starts_at,
      body.ends_at,
      body.location ?? "",
      body.notes ?? ""
    );
  const id = Number(result.lastInsertRowid);
  if (body.customer_id) {
    logActivity(body.customer_id, "appointment", `Appointment scheduled: ${body.title}`);
  }
  const row = db.prepare("SELECT * FROM appointments WHERE id = ?").get(id);
  return ok({ appointment: row }, 201);
}
