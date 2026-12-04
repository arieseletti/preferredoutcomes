// ============================================================================
// PREFERRED OUTCOMES // INTELLIGENCE DESK — CLOUDFLARE WORKER
// Dynamic Stripe Pricing + 35% Multi-Location Extension + Editorial Email
// ============================================================================

const CATALOG_MAP = {
  // --- 11 Core Homepage Services ---
  "svc-teardown":           { name: "Competitor & Market Teardown",             type: "one_time",  amountCents: 100000 },
  "svc-weekly-brief":       { name: "Weekly Competitor Brief",                  type: "recurring", amountCents: 100000, interval: "month" },
  "svc-disruption":         { name: "Live Disruption & Trigger Radar",          type: "recurring", amountCents: 75000,  interval: "month" },
  "svc-local-audit":        { name: "Local Business & Venue Audit",             type: "one_time",  amountCents: 40000  },
  "svc-geo-audit":          { name: "AI-Search (GEO) Visibility Audit",         type: "one_time",  amountCents: 45000  },
  "svc-mirror-audit":       { name: "The 'Mirror' Perception Audit",            type: "one_time",  amountCents: 65000  },
  "svc-sentinel":           { name: "Continuous Sentiment & Crisis Sentinel",   type: "recurring", amountCents: 50000,  interval: "month" },
  "svc-employer-diligence": { name: "Executive & Employer Diligence",           type: "one_time",  amountCents: 35000  },
  "svc-target-osint":       { name: "Acquisition, Vendor & Site OSINT Dossier", type: "one_time",  amountCents: 120000 },
  "svc-wl-single":          { name: "Single-Track White-Label Desk (5 Seats)",  type: "recurring", amountCents: 150000, interval: "month" },
  "svc-wl-full":            { name: "Full-Desk White-Label Partner (10 Seats)", type: "recurring", amountCents: 450000, interval: "month" },

  // --- Off-Menu Recurring, Seasonal & High-Ticket Apex Kits ---
  "off-quarterly-pulse":    { name: "Quarterly Pulse Audit",                    type: "recurring", amountCents: 90000,  interval: "month", intervalCount: 3 },
  "off-year-end":           { name: "Annual / Year-End Strategic Benchmark",    type: "one_time",  amountCents: 180000 },
  "apex-rival-displacement":{ name: "Rival Displacement Kit",                   type: "one_time",  amountCents: 250000 },
  "apex-geo-takeover":      { name: "AI-Search Takeover Sprint",                type: "one_time",  amountCents: 300000 },
  "apex-negotiation-file":  { name: "Negotiation Leverage Counter-File",        type: "one_time",  amountCents: 350000 },

  // --- Annual Prepay Variants (12 Months for 10) ---
  "yr-weekly-brief":        { name: "Weekly Competitor Brief (Annual Prepay)",  type: "recurring", amountCents: 1000000, interval: "year" },
  "yr-disruption":          { name: "Live Disruption Radar (Annual Prepay)",    type: "recurring", amountCents: 750000,  interval: "year" },
  "yr-sentinel":            { name: "Sentiment Sentinel (Annual Prepay)",       type: "recurring", amountCents: 500000,  interval: "year" },
  "yr-wl-single":           { name: "Single-Track White-Label (Annual Prepay)", type: "recurring", amountCents: 1500000, interval: "year" },
  "yr-wl-full":             { name: "Full-Desk White-Label (Annual Prepay)",    type: "recurring", amountCents: 4500000, interval: "year" }
};

const COUPON_2_RECURRING = "PO_MULTI_10";
const COUPON_3_RECURRING = "PO_MULTI_15";
const EXTRA_LOCATION_MULTIPLIER = 0.65; // 35% off Multi-Location Extension Rate

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "https://preferredoutcomes.org",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS" && url.pathname.startsWith("/api/")) {
      return new Response(null, { headers: CORS_HEADERS });
    }
    if (url.pathname === "/api/checkout" && request.method === "POST") return handleCheckout(request, env);
    if (url.pathname === "/api/pay" && request.method === "GET") return handleOneClickPay(url, env);
    if (url.pathname === "/api/webhook/stripe" && request.method === "POST") return handleStripeWebhook(request, env);
    if (url.pathname === "/api/onboard/session" && request.method === "GET") return handleGetOnboardSession(url, env);
    if (url.pathname === "/api/onboard/submit" && request.method === "POST") return handleSubmitOnboard(request, env);
    return env.ASSETS.fetch(request);
  }
};

function appendDynamicLineItems(form, serviceKeys, locationCount = 1) {
  let idx = 0;
  const extraLocations = Math.max(0, locationCount - 1);

  for (const key of serviceKeys) {
    const item = CATALOG_MAP[key];
    // Primary Location (100% — covers primary brand architecture & scoring setup)
    form.append(`line_items[${idx}][price_data][currency]`, "usd"); form.append(`line_items[${idx}][price_data][unit_amount]`, String(item.amountCents));
    form.append(`line_items[${idx}][price_data][product_data][name]`, item.name); if (item.type === "recurring") { form.append(`line_items[${idx}][price_data][recurring][interval]`, item.interval || "month");
      if (item.intervalCount) form.append(`line_items[${idx}][price_data][recurring][interval_count]`, String(item.intervalCount)); } form.append(`line_items[${idx}][quantity]`, "1");
    idx++;

    // Additional Locations (35% off Multi-Location Extension Rate for non-WL services)
    const isWL = key.includes("wl-");
    if (extraLocations > 0 && !isWL && item.type === "one_time") {
      const extCents = Math.round(item.amountCents * EXTRA_LOCATION_MULTIPLIER);
      form.append(`line_items[${idx}][price_data][currency]`, "usd"); form.append(`line_items[${idx}][price_data][unit_amount]`, String(extCents));
      form.append(`line_items[${idx}][price_data][product_data][name]`, `${item.name} — Multi-Location Extension (35% Off)`);
      form.append(`line_items[\${idx}][quantity]`, String(extraLocations));
      idx++;
    }
  }
}

async function handleCheckout(request, env) {
  try {
    const { name, email, company, context, services, location_count } = await request.json();
    const locCount = Math.max(1, Math.min(25, parseInt(location_count || "1", 10)));

    if (!name || !email || !company || !Array.isArray(services) || services.length === 0) {
      return jsonResponse({ error: "Missing required fields or service selection." }, 400);
    }

    if (services.includes("svc-license")) {
      await sendResendEmail(env, {
        to: "desk@preferredoutcomes.org",
        subject: `Turnkey Licensing Inquiry — ${company}`, html: `<p><strong>Principal:</strong> ${escapeHtml(name)}<br><strong>Email:</strong> ${escapeHtml(email)}<br><strong>Company:</strong>${escapeHtml(company)}<br><strong>Context:
