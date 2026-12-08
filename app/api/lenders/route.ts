import { db, type LenderRow } from "@/lib/db";
import { fail, ok, readJson } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const activeOnly = new URL(req.url).searchParams.get("active") === "1";
  const rows = (
    activeOnly
      ? db.prepare("SELECT * FROM lenders WHERE active = 1 ORDER BY name").all()
      : db.prepare("SELECT * FROM lenders ORDER BY name").all()
  ) as LenderRow[];
  return ok({ lenders: rows });
}

type NewLender = {
  name?: string;
  portal_url?: string;
  contact_email?: string;
  min_monthly_income?: number | null;
  min_down_pct?: number | null;
  max_term_months?: number | null;
  active?: boolean;
  notes?: string;
};

export async function POST(req: Request) {
  const body = await readJson<NewLender>(req);
  if (!body.name) return fail("name is required");
  const result = db
    .prepare(
      `INSERT INTO lenders (name, portal_url, contact_email, min_monthly_income, min_down_pct, max_term_months, active, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      body.name,
      body.portal_url ?? "",
      body.contact_email ?? "",
      body.min_monthly_income ?? null,
      body.min_down_pct ?? null,
      body.max_term_months ?? null,
      body.active === false ? 0 : 1,
      body.notes ?? ""
    );
  return ok({ lender: db.prepare("SELECT * FROM lenders WHERE id = ?").get(Number(result.lastInsertRowid)) }, 201);
}

export async function PATCH(req: Request) {
  const body = await readJson<{ lender_id?: number } & NewLender>(req);
  const id = Number(body.lender_id);
  const existing = db.prepare("SELECT * FROM lenders WHERE id = ?").get(id) as LenderRow | undefined;
  if (!existing) return fail("Lender not found", 404);
  const next = { ...existing, ...body, active: body.active === undefined ? existing.active : body.active ? 1 : 0 };
  db.prepare(
    `UPDATE lenders SET name = ?, portal_url = ?, contact_email = ?, min_monthly_income = ?, min_down_pct = ?,
     max_term_months = ?, active = ?, notes = ? WHERE id = ?`
  ).run(
    next.name,
    next.portal_url,
    next.contact_email,
    next.min_monthly_income ?? null,
    next.min_down_pct ?? null,
    next.max_term_months ?? null,
    next.active,
    next.notes,
    id
  );
  return ok({ lender: db.prepare("SELECT * FROM lenders WHERE id = ?").get(id) });
}
