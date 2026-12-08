import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { db, logActivity, type FileRow } from "@/lib/db";
import { fail, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads");

const DOC_TYPES = ["license", "insurance", "paystub", "bank_statement", "credit_app", "title", "other"];

function guessDocType(filename: string): string {
  const n = filename.toLowerCase();
  if (n.includes("licen") || n.includes("id_") || n.startsWith("dl")) return "license";
  if (n.includes("insur")) return "insurance";
  if (n.includes("payst") || n.includes("stub")) return "paystub";
  if (n.includes("bank") || n.includes("statement")) return "bank_statement";
  if (n.includes("credit") || n.includes("app")) return "credit_app";
  if (n.includes("title")) return "title";
  return "other";
}

export async function GET(req: Request) {
  const customerId = new URL(req.url).searchParams.get("customer_id");
  const rows = (
    customerId
      ? db.prepare("SELECT * FROM files WHERE customer_id = ? ORDER BY uploaded_at DESC").all(Number(customerId))
      : db.prepare("SELECT * FROM files ORDER BY uploaded_at DESC LIMIT 200").all()
  ) as FileRow[];
  return ok({ files: rows, doc_types: DOC_TYPES });
}

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  if (!form) return fail("multipart/form-data body required");

  const customerId = Number(form.get("customer_id"));
  const file = form.get("file");
  if (!customerId || !(file instanceof File)) return fail("customer_id and file are required");
  if (!db.prepare("SELECT id FROM customers WHERE id = ?").get(customerId)) {
    return fail("Customer not found", 404);
  }
  if (file.size > 25 * 1024 * 1024) return fail("File exceeds 25MB limit");

  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const storedName = `${customerId}-${randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, storedName), Buffer.from(await file.arrayBuffer()));

  const docType = String(form.get("doc_type") || guessDocType(file.name));
  db.prepare(
    "INSERT INTO files (customer_id, filename, stored_name, doc_type, mime, size) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(customerId, file.name, storedName, docType, file.type || "application/octet-stream", file.size);

  const row = db
    .prepare("SELECT * FROM files WHERE id = last_insert_rowid()")
    .get() as FileRow;
  logActivity(customerId, "file", `Uploaded ${docType}: ${file.name}`);
  return ok({ file: row }, 201);
}
