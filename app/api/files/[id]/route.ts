import fs from "fs";
import path from "path";
import { db } from "@/lib/db";
import { fail, ok } from "@/lib/api";
import type { FileRow } from "@/lib/db";

export const dynamic = "force-dynamic";

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads");

type Params = { params: { id: string } };

export async function GET(req: Request, { params }: Params) {
  const row = db.prepare("SELECT * FROM files WHERE id = ?").get(Number(params.id)) as
    | FileRow
    | undefined;
  if (!row) return fail("File not found", 404);

  const filePath = path.join(UPLOAD_DIR, row.stored_name);
  if (!fs.existsSync(filePath)) return fail("Stored file missing", 410);

  const download = new URL(req.url).searchParams.get("download") === "1";
  const data = fs.readFileSync(filePath);
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": row.mime || "application/octet-stream",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${row.filename.replace(/"/g, "")}"`,
    },
  });
}

export async function DELETE(_req: Request, { params }: Params) {
  const row = db.prepare("SELECT * FROM files WHERE id = ?").get(Number(params.id)) as
    | FileRow
    | undefined;
  if (!row) return fail("File not found", 404);
  const filePath = path.join(UPLOAD_DIR, row.stored_name);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  db.prepare("DELETE FROM files WHERE id = ?").run(row.id);
  return ok({ deleted: true });
}
