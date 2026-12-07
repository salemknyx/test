export const REPORT_TYPES: Record<string, { label: string; description: string }> = {
  banking: {
    label: "Banking Report",
    description: "Verifies income and employment from the customer's bank account",
  },
  paystub: {
    label: "PayStub Report",
    description: "Verifies income from employer paystubs with YTD details",
  },
  employment: {
    label: "Employment Report",
    description: "Verifies current employment status and rate of pay",
  },
  identity: {
    label: "Identity Report",
    description: "Verifies the customer's identity",
  },
  residence: {
    label: "Residence Report",
    description: "Verifies the customer's proof of residence",
  },
  insurance: {
    label: "Insurance Report",
    description: "Verifies active auto insurance",
  },
};

export const REPORT_STATUSES = [
  "invitation_sent",
  "customer_started",
  "customer_working",
  "customer_submitted",
  "report_processing",
  "report_completed",
  "report_failed",
  "customer_declined",
  "customer_unresponsive",
] as const;
