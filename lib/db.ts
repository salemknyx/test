import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), "data");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const globalForDb = globalThis as unknown as { __crmDb?: Database.Database };

function createDb(): Database.Database {
  const db = new Database(path.join(DATA_DIR, "crm.db"));
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      stage TEXT NOT NULL DEFAULT 'new',
      vehicle_interest TEXT NOT NULL DEFAULT '',
      trade_in TEXT NOT NULL DEFAULT '',
      monthly_budget INTEGER,
      credit_tier TEXT NOT NULL DEFAULT 'unknown',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS emails (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      direction TEXT NOT NULL CHECK (direction IN ('out','in')),
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'sent',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'follow_up',
      starts_at TEXT NOT NULL,
      ends_at TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'scheduled',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      stored_name TEXT NOT NULL UNIQUE,
      doc_type TEXT NOT NULL DEFAULT 'other',
      mime TEXT NOT NULL DEFAULT '',
      size INTEGER NOT NULL DEFAULT 0,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS turbopass_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      uuid TEXT NOT NULL,
      report_type TEXT NOT NULL,
      last4_ssn TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'invitation_sent',
      mode TEXT NOT NULL DEFAULT 'mock',
      result TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      detail TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  return db;
}

export const db = globalForDb.__crmDb ?? createDb();
if (process.env.NODE_ENV !== "production") globalForDb.__crmDb = db;

export type CustomerRow = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  stage: string;
  vehicle_interest: string;
  trade_in: string;
  monthly_budget: number | null;
  credit_tier: string;
  notes: string;
  created_at: string;
  updated_at: string;
};

export type EmailRow = {
  id: number;
  customer_id: number;
  direction: "out" | "in";
  subject: string;
  body: string;
  status: string;
  created_at: string;
};

export type AppointmentRow = {
  id: number;
  customer_id: number | null;
  title: string;
  type: string;
  starts_at: string;
  ends_at: string;
  location: string;
  notes: string;
  status: string;
  created_at: string;
};

export type FileRow = {
  id: number;
  customer_id: number;
  filename: string;
  stored_name: string;
  doc_type: string;
  mime: string;
  size: number;
  uploaded_at: string;
};

export type TurboPassReportRow = {
  id: number;
  customer_id: number;
  uuid: string;
  report_type: string;
  last4_ssn: string;
  status: string;
  mode: "real" | "mock";
  result: string;
  created_at: string;
  updated_at: string;
};

export type ActivityRow = {
  id: number;
  customer_id: number;
  kind: string;
  detail: string;
  created_at: string;
};

export function getSetting(key: string): string {
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as
    | { value: string }
    | undefined;
  if (row && row.value !== "") return row.value;
  const envKey = key.toUpperCase();
  return process.env[envKey] || "";
}

export function setSetting(key: string, value: string) {
  db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(key, value);
}

export function logActivity(customerId: number, kind: string, detail: string) {
  db.prepare("INSERT INTO activities (customer_id, kind, detail) VALUES (?, ?, ?)").run(
    customerId,
    kind,
    detail
  );
}

function seed() {
  const count = (db.prepare("SELECT COUNT(*) AS c FROM customers").get() as { c: number }).c;
  if (count > 0) return;

  const now = new Date();
  const iso = (d: Date) => d.toISOString();

  const insertCustomer = db.prepare(`
    INSERT INTO customers (first_name, last_name, email, phone, stage, vehicle_interest, trade_in, monthly_budget, credit_tier, notes, created_at)
    VALUES (@first_name, @last_name, @email, @phone, @stage, @vehicle_interest, @trade_in, @monthly_budget, @credit_tier, @notes, @created_at)
  `);

  const customers: Array<Record<string, string | number | null>> = [
    {
      first_name: "Maria",
      last_name: "Santos",
      email: "maria.santos@example.com",
      phone: "(281) 555-0142",
      stage: "negotiation",
      vehicle_interest: "2023 Toyota RAV4 XLE",
      trade_in: "2016 Honda Civic",
      monthly_budget: 450,
      credit_tier: "good",
      notes: "Wants AWD, needs it before the 25th for the new job commute.",
      created_at: iso(new Date(now.getTime() - 6 * 86400000)),
    },
    {
      first_name: "James",
      last_name: "Whitfield",
      email: "jwhitfield@example.com",
      phone: "(713) 555-0198",
      stage: "deal_pending",
      vehicle_interest: "2022 Ford F-150 XLT",
      trade_in: "2018 Chevy Silverado",
      monthly_budget: 620,
      credit_tier: "fair",
      notes: "Self-employed. Income verification in progress before lender submission.",
      created_at: iso(new Date(now.getTime() - 3 * 86400000)),
    },
    {
      first_name: "Priya",
      last_name: "Raman",
      email: "priya.raman@example.com",
      phone: "(832) 555-0117",
      stage: "new",
      vehicle_interest: "2024 Honda CR-V LX",
      trade_in: "",
      monthly_budget: 400,
      credit_tier: "unknown",
      notes: "Walk-in from Saturday. First-time buyer, needs education on options.",
      created_at: iso(new Date(now.getTime() - 1 * 86400000)),
    },
    {
      first_name: "Dominic",
      last_name: "Cole",
      email: "d.cole@example.com",
      phone: "(346) 555-0173",
      stage: "working",
      vehicle_interest: "2021 Dodge Charger GT",
      trade_in: "2015 Nissan Altima",
      monthly_budget: 500,
      credit_tier: "subprime",
      notes: "TurboPass invite sent. Reply-heavy customer, prefers texting.",
      created_at: iso(new Date(now.getTime() - 2 * 86400000)),
    },
    {
      first_name: "Angela",
      last_name: "Boyd",
      email: "angela.boyd@example.com",
      phone: "(281) 555-0155",
      stage: "sold",
      vehicle_interest: "2023 Hyundai Tucson SEL",
      trade_in: "2019 Kia Sorento",
      monthly_budget: 430,
      credit_tier: "good",
      notes: "Funded and delivered. Ask for referrals in 30 days.",
      created_at: iso(new Date(now.getTime() - 12 * 86400000)),
    },
    {
      first_name: "Kevin",
      last_name: "Doyle",
      email: "kdoyle@example.com",
      phone: "(713) 555-0164",
      stage: "working",
      vehicle_interest: "2022 Jeep Wrangler Sport",
      trade_in: "",
      monthly_budget: 550,
      credit_tier: "good",
      notes: "Comparing against a Wrangler at another store. Follow up Monday.",
      created_at: iso(new Date(now.getTime() - 4 * 86400000)),
    },
  ];

  const ids: number[] = [];
  for (const c of customers) ids.push(Number(insertCustomer.run(c).lastInsertRowid));

  const insertEmail = db.prepare(
    "INSERT INTO emails (customer_id, direction, subject, body, status, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  );
  insertEmail.run(
    ids[0],
    "in",
    "Still thinking about the RAV4",
    "Hi, I drove the RAV4 on Saturday and liked it. Can we talk numbers on Wednesday after 5pm?",
    "received",
    iso(new Date(now.getTime() - 2 * 86400000 + 3600000))
  );
  insertEmail.run(
    ids[0],
    "out",
    "Wednesday works - RAV4 numbers",
    "Hi Maria, absolutely. I'll have a payment sheet ready for the XLE AWD when you come by at 5:15 Wednesday. If you can, bring your insurance card and driver's license.",
    "sent",
    iso(new Date(now.getTime() - 2 * 86400000 + 5400000))
  );
  insertEmail.run(
    ids[1],
    "in",
    "Bank info submitted",
    "I finished the TurboPass banking steps you texted me. Let me know what's next.",
    "received",
    iso(new Date(now.getTime() - 3600000))
  );

  const insertAppt = db.prepare(
    "INSERT INTO appointments (customer_id, title, type, starts_at, ends_at, location, notes) VALUES (?, ?, ?, ?, ?, ?, ?)"
  );
  const tomorrow9 = new Date(now.getTime() + 86400000);
  tomorrow9.setHours(17, 15, 0, 0);
  insertAppt.run(
    ids[0],
    "Maria Santos - RAV4 numbers",
    "test_drive",
    tomorrow9.toISOString(),
    new Date(tomorrow9.getTime() + 2700000).toISOString(),
    "Showroom",
    "Payment sheet ready, XLE AWD stock #44291"
  );
  const thursday = new Date(now.getTime() + 3 * 86400000);
  thursday.setHours(10, 0, 0, 0);
  insertAppt.run(
    ids[1],
    "James Whitfield - F-150 delivery",
    "delivery",
    thursday.toISOString(),
    new Date(thursday.getTime() + 3600000).toISOString(),
    "Delivery bay 2",
    "Pending TurboPass completion"
  );
  const friday = new Date(now.getTime() + 4 * 86400000);
  friday.setHours(14, 30, 0, 0);
  insertAppt.run(
    ids[3],
    "Dominic Cole - Charger test drive",
    "test_drive",
    friday.toISOString(),
    new Date(friday.getTime() + 1800000).toISOString(),
    "Lot",
    ""
  );

  insertEmail.run(
    ids[2],
    "out",
    "Great meeting you today",
    "Hi Priya, thanks for stopping by! Here's the CR-V info we discussed. Want to set up a test drive this weekend?",
    "sent",
    iso(new Date(now.getTime() - 7200000))
  );

  logActivity(ids[0], "stage", "Moved to Negotiation");
  logActivity(ids[1], "turbopass", "TurboPass banking report ordered");
  logActivity(ids[1], "file", "Signed credit application received");
}

seed();
