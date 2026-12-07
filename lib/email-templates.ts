import type { AppointmentRow, CustomerRow } from "./db";
import { APPT_TYPE_LABELS } from "./format";

export type TemplateAudience = "new_lead" | "sales_customer";

export type TemplateDef = {
  key: string;
  label: string;
  audience: TemplateAudience;
  description: string;
  subject: string;
  body: string;
};

export const TEMPLATES: TemplateDef[] = [
  {
    key: "new_lead_intro",
    label: "New lead intro",
    audience: "new_lead",
    description: "First touch after a walk-in, call, or web lead",
    subject: "Great meeting you{{context}} — your {{vehicle}} search",
    body: `Hi {{first_name}},

Thanks for reaching out about the {{vehicle}}. I'd love to put together a couple of options that fit what you're looking for — payment, features, and timing.

Would a quick call or a short visit this week work? I can have everything ready so it takes 15 minutes, not an hour.

{{signature}}`,
  },
  {
    key: "new_lead_first_time",
    label: "First-time buyer",
    audience: "new_lead",
    description: "For buyers new to the financing process",
    subject: "Your first {{vehicle}} — here's how we make it easy",
    body: `Hi {{first_name}},

First off — exciting times! Buying your first vehicle is easier than most people think, and my job is to walk you through every step.

Here's all we'd need to get you approved:
- Driver's license
- Proof of income (a recent paystub works — or I can verify it in ~5 minutes with TurboPass, no paperwork needed)
- Proof of insurance

Want to stop by this week? Reply and I'll have everything staged when you arrive.

{{signature}}`,
  },
  {
    key: "new_lead_test_drive_invite",
    label: "Test drive invite",
    audience: "new_lead",
    description: "Invite a lead to come drive the vehicle",
    subject: "The {{vehicle}} is ready when you are",
    body: `Hi {{first_name}},

The {{vehicle}} is still available and I'd love for you to get behind the wheel. Nothing sells a vehicle like the first 30 seconds of a test drive.

I have openings {{appointment_details}}

{{signature}}`,
  },
  {
    key: "sales_doc_request",
    label: "Document request",
    audience: "sales_customer",
    description: "Ask for license, insurance, paystub and other deal docs",
    subject: "Documents needed to keep your {{vehicle}} deal moving",
    body: `Hi {{first_name}},

To keep your deal on track, I need a few documents. You can reply with photos or PDFs — whatever is easiest:

1. Driver's license
2. Proof of insurance
3. Recent paystub (or bank statement if you're self-employed)

As soon as these land, I'll push your deal to the lender the same day.

{{signature}}`,
  },
  {
    key: "sales_turbopass_invite",
    label: "TurboPass income invite",
    audience: "sales_customer",
    description: "Send the no-paperwork income verification invite",
    subject: "Verify your income in ~5 minutes (no paperwork)",
    body: `Hi {{first_name}},

Good news — instead of hunting down paystubs or bank statements, you can verify your income securely in about 5 minutes with TurboPass, right from your phone.

I've sent a secure invite to this number/email. Just tap the link, connect your bank or employer, and you're done. It's the fastest way to get you approved and in the {{vehicle}}.

{{signature}}`,
  },
  {
    key: "sales_payment_followup",
    label: "Payment follow-up",
    audience: "sales_customer",
    description: "Follow up after sending numbers on a deal",
    subject: "Following up on your {{vehicle}} numbers",
    body: `Hi {{first_name}},

I wanted to follow up on the numbers I sent over for the {{vehicle}}. If anything in there doesn't look right — payment, term, or down payment — tell me what you'd like it to look like and I'll go to work with the lender.

Deals like this move fast, so a quick reply keeps your options open.

{{signature}}`,
  },
  {
    key: "sales_trade_offer",
    label: "Trade appraisal follow-up",
    audience: "sales_customer",
    description: "Share trade value and nudge to next step",
    subject: "Your {{trade_in}} appraisal is in",
    body: `Hi {{first_name}},

Good news on your {{trade_in}} — I have a solid trade value for you, and it pairs well with the {{vehicle}} you've been looking at.

Come by and I'll show you both numbers side by side: your trade value and your new payment. Takes about 20 minutes.

{{signature}}`,
  },
  {
    key: "sales_win_back",
    label: "Win-back",
    audience: "sales_customer",
    description: "Re-engage a lead that went cold",
    subject: "Still thinking it over? The {{vehicle}} is still here",
    body: `Hi {{first_name}},

I haven't wanted to bother you, but the {{vehicle}} you were interested in is still available — and I'd hate for you to miss it if it's still the right one.

If timing or numbers were the holdup, tell me honestly and I'll see what I can do. If it's just not the right vehicle, that's okay too — and I'll keep an eye out for one that is.

{{signature}}`,
  },
  {
    key: "appt_test_drive_confirm",
    label: "Test drive confirmation",
    audience: "sales_customer",
    description: "Confirms a scheduled test drive (attach an appointment)",
    subject: "Confirmed: {{vehicle}} test drive {{appointment_when}}",
    body: `Hi {{first_name}},

You're booked! Here are the details:

{{appointment_details}}

I'll have the {{vehicle}} pulled up front and the paperwork started, so all you need to bring is your driver's license. If anything changes, just reply here.

{{signature}}`,
  },
  {
    key: "appt_test_drive_reminder",
    label: "Test drive reminder",
    audience: "sales_customer",
    description: "Send the day before a test drive",
    subject: "Reminder: your {{vehicle}} test drive {{appointment_when}}",
    body: `Hi {{first_name}},

Quick reminder about your test drive:

{{appointment_details}}

Can't make it? Reply and we'll find a better time — no problem at all.

{{signature}}`,
  },
  {
    key: "appt_delivery_confirm",
    label: "Delivery confirmation",
    audience: "sales_customer",
    description: "Confirms a delivery/f&i appointment",
    subject: "Delivery day: your {{vehicle}} {{appointment_when}}",
    body: `Hi {{first_name}},

Delivery day is set! Details:

{{appointment_details}}

Please bring:
- Driver's license
- Proof of insurance
- Your down payment (card or cashier's check)

Plan on about 45 minutes to sign and get your keys. See you soon!

{{signature}}`,
  },
  {
    key: "sales_referral",
    label: "Referral request",
    audience: "sales_customer",
    description: "Ask a happy customer for referrals",
    subject: "Enjoying the {{vehicle}}? Do me a quick favor",
    body: `Hi {{first_name}},

How's the {{vehicle}} treating you? If you're happy with it, would you send me the name of one friend or family member who's shopping? I'll treat them the way I treated you — no pressure, straight numbers.

Referrals are how I get to keep doing this the right way, and it means a lot.

{{signature}}`,
  },
];

export const TEMPLATE_KEYS = new Set(TEMPLATES.map((t) => t.key));

export function getTemplate(key: string): TemplateDef | undefined {
  return TEMPLATES.find((t) => t.key === key);
}

type RenderInput = {
  customer: CustomerRow;
  template: TemplateDef;
  appointment?: AppointmentRow | null;
  dealership: string;
};

function renderAppointmentDetails(appointment: AppointmentRow, dealership: string): string {
  const when = new Date(appointment.starts_at).toLocaleString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const type = APPT_TYPE_LABELS[appointment.type] ?? appointment.type;
  const where = appointment.location || dealership;
  return `📅 ${type}
🗓️ ${when}
📍 ${where}`;
}

export function renderTemplate({ customer, template, appointment, dealership }: RenderInput): {
  subject: string;
  body: string;
} {
  const fullName = `${customer.first_name} ${customer.last_name}`.trim();
  const appointmentDetails = appointment
    ? renderAppointmentDetails(appointment, dealership)
    : "whatever time suits you this week — reply with a couple of options and I'll lock one in.";
  const appointmentWhen = appointment
    ? new Date(appointment.starts_at).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "";

  const vars: Record<string, string> = {
    first_name: customer.first_name,
    last_name: customer.last_name,
    full_name: fullName,
    vehicle: customer.vehicle_interest || "vehicle",
    trade_in: customer.trade_in || "current vehicle",
    budget: customer.monthly_budget ? `$${customer.monthly_budget.toLocaleString()}/mo` : "your budget",
    credit_tier: customer.credit_tier,
    dealership,
    signature: `— Your sales consultant, ${dealership}`,
    appointment_details: appointmentDetails,
    appointment_when: appointmentWhen,
    context: customer.vehicle_interest ? "" : "",
  };

  const fill = (text: string) => text.replace(/\{\{(\w+)\}\}/g, (_, k: string) => vars[k] ?? "");
  return { subject: fill(template.subject), body: fill(template.body) };
}
