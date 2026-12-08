import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { monthlyPayment } from "./finance";

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), "data");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const globalForDb = globalThis as unknown as { __crmDb?: Database.Database };

function sleepSync(ms: number) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function createDb(): Database.Database {
  let db: Database.Database | null = null;
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      db = new Database(path.join(DATA_DIR, "crm.db"));
      db.pragma("busy_timeout = 5000");
      db.pragma("journal_mode = WAL");
      db.pragma("foreign_keys = ON");
      break;
    } catch (err) {
      try {
        db?.close();
      } catch {
        // ignore close errors
      }
      db = null;
      if (attempt === 9) throw err;
      sleepSync(300);
    }
  }
  if (!db) throw new Error("Could not open database");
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

    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      stock_number TEXT NOT NULL,
      vin TEXT NOT NULL DEFAULT '',
      year INTEGER NOT NULL,
      make TEXT NOT NULL,
      model TEXT NOT NULL,
      trim TEXT NOT NULL DEFAULT '',
      mileage INTEGER NOT NULL DEFAULT 0,
      color TEXT NOT NULL DEFAULT '',
      cost INTEGER,
      asking_price INTEGER,
      status TEXT NOT NULL DEFAULT 'in_stock',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS deals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
      deal_type TEXT NOT NULL DEFAULT 'finance',
      selling_price INTEGER,
      down_payment INTEGER,
      trade_value INTEGER,
      term_months INTEGER,
      apr REAL,
      monthly_payment INTEGER,
      lender TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'structuring',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lenders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      portal_url TEXT NOT NULL DEFAULT '',
      contact_email TEXT NOT NULL DEFAULT '',
      min_monthly_income INTEGER,
      min_down_pct INTEGER,
      max_term_months INTEGER,
      active INTEGER NOT NULL DEFAULT 1,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS deal_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deal_id INTEGER NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
      lender_id INTEGER NOT NULL REFERENCES lenders(id),
      turbopass_report_id INTEGER REFERENCES turbopass_reports(id),
      income_source TEXT NOT NULL DEFAULT '',
      verified_income INTEGER,
      status TEXT NOT NULL DEFAULT 'submitted',
      response_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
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

export type VehicleRow = {
  id: number;
  stock_number: string;
  vin: string;
  year: number;
  make: string;
  model: string;
  trim: string;
  mileage: number;
  color: string;
  cost: number | null;
  asking_price: number | null;
  status: string;
  notes: string;
  created_at: string;
  updated_at: string;
};

export type DealRow = {
  id: number;
  customer_id: number;
  vehicle_id: number | null;
  deal_type: string;
  selling_price: number | null;
  down_payment: number | null;
  trade_value: number | null;
  term_months: number | null;
  apr: number | null;
  monthly_payment: number | null;
  lender: string;
  status: string;
  notes: string;
  created_at: string;
};

export type LenderRow = {
  id: number;
  name: string;
  portal_url: string;
  contact_email: string;
  min_monthly_income: number | null;
  min_down_pct: number | null;
  max_term_months: number | null;
  active: number;
  notes: string;
  created_at: string;
};

export type DealSubmissionRow = {
  id: number;
  deal_id: number;
  lender_id: number;
  turbopass_report_id: number | null;
  income_source: string;
  verified_income: number | null;
  status: string;
  response_notes: string;
  created_at: string;
  updated_at: string;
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

  const insertVehicle = db.prepare(`
    INSERT INTO vehicles (stock_number, vin, year, make, model, trim, mileage, color, cost, asking_price, status, notes)
    VALUES (@stock_number, @vin, @year, @make, @model, @trim, @mileage, @color, @cost, @asking_price, @status, @notes)
  `);
  const vehicles: Array<Record<string, string | number | null>> = [
    { stock_number: "44291", vin: "4T3W1RFV3PU012345", year: 2023, make: "Toyota", model: "RAV4", trim: "XLE AWD", mileage: 31400, color: "Blueprint", cost: 24800, asking_price: 28995, status: "reserved", notes: "Held for Maria Santos" },
    { stock_number: "44302", vin: "1FTFW1E85NFA55621", year: 2022, make: "Ford", model: "F-150", trim: "XLT SuperCrew", mileage: 42850, color: "Agate Black", cost: 31200, asking_price: 36495, status: "reserved", notes: "Held for James Whitfield" },
    { stock_number: "44315", vin: "5J6RW2H85RA018734", year: 2024, make: "Honda", model: "CR-V", trim: "LX", mileage: 12700, color: "Platinum White", cost: 27400, asking_price: 31995, status: "in_stock", notes: "" },
    { stock_number: "44320", vin: "2C3CDXHG6MH541102", year: 2021, make: "Dodge", model: "Charger", trim: "GT", mileage: 51200, color: "Torred", cost: 23900, asking_price: 27795, status: "in_stock", notes: "" },
    { stock_number: "44326", vin: "1C4HJXDG4MW582237", year: 2022, make: "Jeep", model: "Wrangler", trim: "Sport", mileage: 28900, color: "Sting-Gray", cost: 29600, asking_price: 34495, status: "in_stock", notes: "" },
    { stock_number: "44188", vin: "5XYZUDLB4PG214806", year: 2023, make: "Hyundai", model: "Tucson", trim: "SEL", mileage: 35600, color: "Shimmering Silver", cost: 23100, asking_price: 26895, status: "sold", notes: "Delivered to Angela Boyd" },
    { stock_number: "44331", vin: "3GNKBLRS3MS512904", year: 2021, make: "Chevrolet", model: "Trailblazer", trim: "LT", mileage: 47300, color: "Cayenne Orange", cost: 19200, asking_price: 22795, status: "in_stock", notes: "Fresh trade, needs detail" },
    { stock_number: "44335", vin: "KM8KRDAF4RU096311", year: 2024, make: "Hyundai", model: "Santa Fe", trim: "SE", mileage: 8400, color: "Twilight Black", cost: 29800, asking_price: 34295, status: "incoming", notes: "ETA next week" },
  ];
  const vehicleIds: number[] = [];
  for (const v of vehicles) vehicleIds.push(Number(insertVehicle.run(v).lastInsertRowid));

  const insertDeal = db.prepare(`
    INSERT INTO deals (customer_id, vehicle_id, deal_type, selling_price, down_payment, trade_value, term_months, apr, monthly_payment, lender, status, notes)
    VALUES (@customer_id, @vehicle_id, @deal_type, @selling_price, @down_payment, @trade_value, @term_months, @apr, @monthly_payment, @lender, @status, @notes)
  `);
  insertDeal.run({
    customer_id: ids[0], vehicle_id: vehicleIds[0], deal_type: "finance", selling_price: 28995,
    down_payment: 2000, trade_value: 8500, term_months: 60, apr: 7.4,
    monthly_payment: monthlyPayment(28995, 2000, 8500, 7.4, 60), lender: "Westlake Financial",
    status: "structuring", notes: "Needs TurboPass-equivalent income docs? No - W2 paystubs collected.",
  });
  insertDeal.run({
    customer_id: ids[1], vehicle_id: vehicleIds[1], deal_type: "finance", selling_price: 36495,
    down_payment: 3500, trade_value: 11000, term_months: 72, apr: 11.9,
    monthly_payment: monthlyPayment(36495, 3500, 11000, 11.9, 72), lender: "Credit Acceptance",
    status: "pending_lender", notes: "Waiting on TurboPass banking report before submission.",
  });
  insertDeal.run({
    customer_id: ids[4], vehicle_id: vehicleIds[5], deal_type: "finance", selling_price: 26895,
    down_payment: 3000, trade_value: 9200, term_months: 60, apr: 6.2,
    monthly_payment: monthlyPayment(26895, 3000, 9200, 6.2, 60), lender: "Ally Financial",
    status: "funded", notes: "Funded and delivered. Referral ask scheduled.",
  });

  const insertLender = db.prepare(`
    INSERT INTO lenders (name, portal_url, contact_email, min_monthly_income, min_down_pct, max_term_months, active, notes)
    VALUES (@name, @portal_url, @contact_email, @min_monthly_income, @min_down_pct, @max_term_months, @active, @notes)
  `);
  const lenders = [
    { name: "Westlake Financial", portal_url: "https://dealer.westlakefinancial.com", contact_email: "deals@westlake.example.com", min_monthly_income: 2200, min_down_pct: 10, max_term_months: 72, active: 1, notes: "Strong with TurboPass banking reports." },
    { name: "Credit Acceptance", portal_url: "https://creditacceptance.com/dealers", contact_email: "portfolio@ca.example.com", min_monthly_income: 1800, min_down_pct: 10, max_term_months: 72, active: 1, notes: "Subprime portfolio lender." },
    { name: "Santander Consumer USA", portal_url: "https://dealer.santanderconsumerusa.com", contact_email: "sales@santander.example.com", min_monthly_income: 2000, min_down_pct: 12, max_term_months: 66, active: 1, notes: "" },
    { name: "Ally Financial", portal_url: "https://allydealerservices.com", contact_email: "dealer@ally.example.com", min_monthly_income: 2800, min_down_pct: 10, max_term_months: 75, active: 1, notes: "Prefers prime paper." },
    { name: "GM Financial", portal_url: "https://gmfinancial.com/dealers", contact_email: "dealer@gmfinancial.example.com", min_monthly_income: 2500, min_down_pct: 8, max_term_months: 72, active: 0, notes: "Paused until Q3." },
  ];
  const lenderIds: number[] = [];
  for (const l of lenders) lenderIds.push(Number(insertLender.run(l).lastInsertRowid));
}

seed();
