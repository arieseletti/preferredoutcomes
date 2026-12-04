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
    form.append(`line_items[${idx}][price_data][currency]`, "usd");
    form.append(`line_items[${idx}][price_data][unit_amount]`, String(item.amountCents));
    form.append(`line_items[${idx}][price_data][product_data][name]`, item.name);
    if (item.type === "recurring") {
      form.append(`line_items[${idx}][price_data][recurring][interval]`, item.interval || "month");
      if (item.intervalCount) form.append(`line_items[${idx}][price_data][recurring][interval_count]`, String(item.intervalCount));
    }
    form.append(`line_items[${idx}][quantity]`, "1");
    idx++;

    // Additional Locations (35% off Multi-Location Extension Rate for non-WL services)
    const isWL = key.includes("wl-");
    if (extraLocations > 0 && !isWL && item.type === "one_time") {
      const extCents = Math.round(item.amountCents * EXTRA_LOCATION_MULTIPLIER);
      form.append(`line_items[${idx}][price_data][currency]`, "usd");
      form.append(`line_items[${idx}][price_data][unit_amount]`, String(extCents));
      form.append(`line_items[${idx}][price_data][product_data][name]`, `${item.name} — Multi-Location Extension (35% Off)`);
      form.append(`line_items[${idx}][quantity]`, String(extraLocations));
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
        subject: `Turnkey Licensing Inquiry — ${company}`,
        html: `<p><strong>Principal:</strong> ${escapeHtml(name)}<br><strong>Email:</strong> ${escapeHtml(email)}<br><strong>Company:</strong> ${escapeHtml(company)}<br><strong>Context:</strong> ${escapeHtml(context || "None")}</p>`
      });
      return jsonResponse({ mode: "inquiry", message: "Licensing inquiry received." });
    }

    const validServices = services.filter((s) => CATALOG_MAP[s]);
    if (!validServices.length) return jsonResponse({ error: "No valid payable services selected." }, 400);

    const recurringServices = validServices.filter((s) => CATALOG_MAP[s].type === "recurring");
    const oneTimeServices = validServices.filter((s) => CATALOG_MAP[s].type === "one_time");

    let highestOneTimeCents = 0;
    let highestOneTimeId = "";
    for (const id of oneTimeServices) {
      if (CATALOG_MAP[id].amountCents > highestOneTimeCents) {
        highestOneTimeCents = CATALOG_MAP[id].amountCents;
        highestOneTimeId = id;
      }
    }

    const siteUrl = env.SITE_URL || "https://preferredoutcomes.org";
    const form = new URLSearchParams();
    form.append("mode", recurringServices.length > 0 ? "subscription" : "payment");
    form.append("customer_email", email);
    form.append("success_url", `${siteUrl}/onboard/?session_id={CHECKOUT_SESSION_ID}`);
    form.append("cancel_url", `${siteUrl}/#select-services`);
    form.append("metadata[contact_name]", name.slice(0, 200));
    form.append("metadata[company_name]", company.slice(0, 200));
    form.append("metadata[services]", validServices.join(","));
    form.append("metadata[location_count]", String(locCount));
    form.append("metadata[highest_one_time_id]", highestOneTimeId);
    form.append("metadata[highest_one_time_cents]", String(highestOneTimeCents));
    form.append("metadata[context]", (context || "").slice(0, 450));

    appendDynamicLineItems(form, validServices, locCount);

    if (recurringServices.length === 2) {
      form.append("discounts[0][coupon]", COUPON_2_RECURRING);
    } else if (recurringServices.length >= 3) {
      form.append("discounts[0][coupon]", COUPON_3_RECURRING);
    } else {
      form.append("allow_promotion_codes", "true");
    }

    const stripeRes = await stripePost(env, "/v1/checkout/sessions", form);
    if (stripeRes.error) return jsonResponse({ error: stripeRes.error.message || "Stripe checkout error." }, 500);
    return jsonResponse({ url: stripeRes.url });
  } catch (err) {
    return jsonResponse({ error: "Checkout initialization failed." }, 500);
  }
}

async function handleOneClickPay(url, env) {
  const skuParam = url.searchParams.get("sku") || "";
  const email = url.searchParams.get("email") || "";
  const company = url.searchParams.get("company") || "";
  const locCount = Math.max(1, Math.min(25, parseInt(url.searchParams.get("locations") || "1", 10)));
  const skus = skuParam.split(",").map((s) => s.trim()).filter((s) => CATALOG_MAP[s]);
  if (!skus.length) return new Response("Invalid or missing service SKU.", { status: 400 });

  const recurringServices = skus.filter((s) => CATALOG_MAP[s].type === "recurring");
  const oneTimeServices = skus.filter((s) => CATALOG_MAP[s].type === "one_time");
  const highestOneTimeCents = oneTimeServices.length ? Math.max(...oneTimeServices.map((id) => CATALOG_MAP[id].amountCents)) : 0;
  const highestOneTimeId = oneTimeServices.find((id) => CATALOG_MAP[id].amountCents === highestOneTimeCents) || "";

  const siteUrl = env.SITE_URL || "https://preferredoutcomes.org";
  const form = new URLSearchParams();
  form.append("mode", recurringServices.length > 0 ? "subscription" : "payment");
  if (email) form.append("customer_email", email);
  form.append("success_url", `${siteUrl}/onboard/?session_id={CHECKOUT_SESSION_ID}`);
  form.append("cancel_url", `${siteUrl}/#select-services`);
  form.append("metadata[company_name]", company.slice(0, 200));
  form.append("metadata[services]", skus.join(","));
  form.append("metadata[location_count]", String(locCount));
  form.append("metadata[highest_one_time_id]", highestOneTimeId);
  form.append("metadata[highest_one_time_cents]", String(highestOneTimeCents));

  appendDynamicLineItems(form, skus, locCount);

  if (recurringServices.length === 2) form.append("discounts[0][coupon]", COUPON_2_RECURRING);
  else if (recurringServices.length >= 3) form.append("discounts[0][coupon]", COUPON_3_RECURRING);
  else form.append("allow_promotion_codes", "true");

  const stripeRes = await stripePost(env, "/v1/checkout/sessions", form);
  if (stripeRes.url) return Response.redirect(stripeRes.url, 302);
  return new Response("Unable to create payment session.", { status: 500 });
}

async function handleStripeWebhook(request, env) {
  const payload = await request.text();
  const sigHeader = request.headers.get("stripe-signature");
  const valid = await verifyStripeSignature(payload, sigHeader, env.STRIPE_WEBHOOK_SECRET);
  if (!valid) return new Response("Invalid signature", { status: 400 });

  const event = JSON.parse(payload);
  const siteUrl = env.SITE_URL || "https://preferredoutcomes.org";

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const customerId = session.customer || `guest_${session.id}`;
    const email = (session.customer_details?.email || session.customer_email || "").toLowerCase();
    const meta = session.metadata || {};
    const services = (meta.services || "").split(",").filter(Boolean);
    const locCount = Math.max(1, parseInt(meta.location_count || "1", 10));
    const highestOneTimeCents = parseInt(meta.highest_one_time_cents || "0", 10);
    const highestOneTimeId = meta.highest_one_time_id || "";

    const isWhiteLabel = services.some((s) => s.includes("wl-"));
    const baseSeatLimit = services.some((s) => s.includes("wl-full")) ? 10 : isWhiteLabel ? 5 : 1;
    const seatLimit = Math.max(baseSeatLimit, locCount);

    await env.DB.prepare(`
      INSERT INTO accounts (
        account_id, account_type, stripe_customer_id, stripe_checkout_session_id,
        contact_name, contact_email, company_name, purchased_services_json, seat_limit
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(stripe_customer_id) DO UPDATE SET
        stripe_checkout_session_id = excluded.stripe_checkout_session_id,
        purchased_services_json = excluded.purchased_services_json,
        seat_limit = MAX(accounts.seat_limit, excluded.seat_limit),
        onboarding_completed = 0
    `).bind(
      crypto.randomUUID(), isWhiteLabel ? "white_label" : "direct", customerId, session.id,
      meta.contact_name || session.customer_details?.name || "", email, meta.company_name || "",
      JSON.stringify(services), seatLimit
    ).run();

    if (highestOneTimeCents > 0) {
      const expiresAt = new Date(Date.now() + 14 * 86400 * 1000).toISOString();
      const existing = await env.DB.prepare(`
        SELECT credit_id, original_amount_cents FROM diagnostic_credits
        WHERE contact_email = ? AND status IN ('available', 'active')
      `).bind(email).first();

      if (!existing) {
        await env.DB.prepare(`
          INSERT INTO diagnostic_credits (
            credit_id, stripe_customer_id, contact_email, source_service_id,
            original_amount_cents, remaining_cents, active_subscription_id, expires_at, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          crypto.randomUUID(), customerId, email, highestOneTimeId,
          highestOneTimeCents, highestOneTimeCents, session.subscription || null,
          expiresAt, session.subscription ? "active" : "available"
        ).run();
      } else if (highestOneTimeCents > existing.original_amount_cents) {
        await env.DB.prepare(`
          UPDATE diagnostic_credits SET source_service_id = ?, original_amount_cents = ?, remaining_cents = ?, expires_at = ?, updated_at = CURRENT_TIMESTAMP
          WHERE credit_id = ?
        `).bind(highestOneTimeId, highestOneTimeCents, highestOneTimeCents, expiresAt, existing.credit_id).run();
      }
    }

    if (session.subscription) {
      await env.DB.prepare(`
        UPDATE diagnostic_credits SET status = 'active', active_subscription_id = ?, stripe_customer_id = ?, updated_at = CURRENT_TIMESTAMP
        WHERE contact_email = ? AND status = 'available' AND expires_at > datetime('now')
      `).bind(session.subscription, customerId, email).run();
    }

    if (email) {
      await sendResendEmail(env, {
        to: email,
        subject: "Preferred Outcomes — Private Onboarding Portal",
        html: `
          <div style="background:#FAF9F6;padding:32px 16px;font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;color:#141413;">
            <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E2DC;padding:32px 36px;">
              <div style="border-bottom:2px solid #14362B;padding-bottom:14px;margin-bottom:24px;">
                <div style="font-family:'Courier New',monospace;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#14362B;">PREFERRED OUTCOMES // INTELLIGENCE DESK</div>
                <h1 style="font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:24px;color:#14362B;margin:8px 0 0;">Desk Provisioned — Lock Your Targets</h1>
              </div>
              <p style="font-size:15px;line-height:1.65;margin:0 0 16px;">Your engagement with Preferred Outcomes has been cleared and your isolated workspace is provisioned.</p>
              <p style="font-size:15px;line-height:1.65;margin:0 0 24px;">Use the private portal below to submit your exact target/branch URL, Google Business Profile name, target market, and competitor watchlist. Automated collection and dual-model verification begin immediately upon submission.</p>
              <a href="${siteUrl}/onboard/?session_id=${session.id}" style="display:inline-block;background:#14362B;color:#FAF9F6;text-decoration:none;padding:13px 24px;font-size:14px;font-weight:600;border-radius:2px;">Open Private Onboarding Portal &rarr;</a>
              <div style="margin-top:28px;padding-top:16px;border-top:1px solid #E5E2DC;font-size:12px;color:#5C5B57;line-height:1.5;">
                <strong style="color:#141413;text-transform:uppercase;letter-spacing:0.8px;font-size:10px;">Confidentiality Covenant</strong><br/>
                All submitted targets, watchlists, and resulting dossiers are held in strict confidence and never shared or cross-referenced.
              </div>
            </div>
          </div>
        `
      });
    }

    if (env.MAKE_WEBHOOK_URL) {
      await fetch(env.MAKE_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "sale_completed", amount_usd: (session.amount_total || 0) / 100, email, company: meta.company_name || "", services, locations: locCount })
      }).catch(() => {});
    }
  }

  if (event.type === "invoice.created") {
    const invoice = event.data.object;
    if (invoice.subscription && invoice.subtotal > 0 && invoice.status === "draft") {
      const credit = await env.DB.prepare(`
        SELECT credit_id, remaining_cents FROM diagnostic_credits
        WHERE active_subscription_id = ? AND status = 'active' AND remaining_cents > 0
      `).bind(invoice.subscription).first();

      if (credit) {
        const applyCents = Math.min(credit.remaining_cents, Math.floor(invoice.subtotal * 0.25));
        if (applyCents > 0) {
          const itemForm = new URLSearchParams();
          itemForm.append("customer", invoice.customer);
          itemForm.append("invoice", invoice.id);
          itemForm.append("amount", String(-applyCents));
          itemForm.append("currency", invoice.currency || "usd");
          itemForm.append("description", "Diagnostic Credit Applied (25% Monthly Cap)");
          await stripePost(env, "/v1/invoiceitems", itemForm);

          const newRemaining = credit.remaining_cents - applyCents;
          await env.DB.prepare(`
            UPDATE diagnostic_credits SET remaining_cents = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE credit_id = ?
          `).bind(newRemaining, newRemaining === 0 ? "exhausted" : "active", credit.credit_id).run();
        }
      }
    }
  }

  if (event.type === "customer.subscription.deleted") {
    const sub = event.data.object;
    await env.DB.prepare(`
      UPDATE diagnostic_credits SET remaining_cents = 0, status = 'forfeited', updated_at = CURRENT_TIMESTAMP
      WHERE active_subscription_id = ? AND status = 'active'
    `).bind(sub.id).run();
  }

  return new Response("OK", { status: 200 });
}

async function handleGetOnboardSession(url, env) {
  const sessionId = url.searchParams.get("session_id");
  if (!sessionId) return jsonResponse({ error: "Missing session_id." }, 400);

  const account = await env.DB.prepare(`
    SELECT account_id, account_type, contact_name, contact_email, company_name,
           purchased_services_json, seat_limit, onboarding_completed
    FROM accounts WHERE stripe_checkout_session_id = ?
  `).bind(sessionId).first();

  if (!account) return jsonResponse({ pending: true, error: "Finalizing payment record. Please refresh in a few seconds." }, 404);

  return jsonResponse({
    account_id: account.account_id,
    account_type: account.account_type,
    contact_name: account.contact_name,
    contact_email: account.contact_email,
    company_name: account.company_name,
    purchased_services: JSON.parse(account.purchased_services_json || "[]"),
    seat_limit: account.seat_limit,
    onboarding_completed: Boolean(account.onboarding_completed)
  });
}

async function handleSubmitOnboard(request, env) {
  try {
    const { session_id, brand_name, agency_services, workspaces } = await request.json();
    if (!session_id || !Array.isArray(workspaces) || workspaces.length === 0) {
      return jsonResponse({ error: "Missing session or workspace details." }, 400);
    }

    const account = await env.DB.prepare(`
      SELECT account_id, account_type, contact_email, purchased_services_json, seat_limit
      FROM accounts WHERE stripe_checkout_session_id = ?
    `).bind(session_id).first();

    if (!account) return jsonResponse({ error: "Invalid onboarding session." }, 404);

    const allowedWorkspaces = workspaces.slice(0, account.seat_limit);
    const purchasedServices = JSON.parse(account.purchased_services_json || "[]");

    if (account.account_type === "white_label" && brand_name) {
      await env.DB.prepare(`UPDATE accounts SET brand_name = ? WHERE account_id = ?`)
        .bind(brand_name.trim(), account.account_id).run();
    }

    for (const ws of allowedWorkspaces) {
      const servicesForWs = Array.isArray(ws.services) && ws.services.length > 0 ? ws.services : purchasedServices;
      const hasRecurring = servicesForWs.some((id) => CATALOG_MAP[id]?.type === "recurring");
      const schedule = hasRecurring ? "weekly_mon" : "one_time";

      // Store precision targeting fields cleanly as JSON inside context_notes (zero schema migration)
      const structuredContext = JSON.stringify({
        target_market: (ws.target_market || "").trim(),
        gbp_name: (ws.gbp_name || ws.target_company || "").trim(),
        primary_offer: (ws.primary_offer || "").trim(),
        agency_services: account.account_type === "white_label" ? (agency_services || "").trim() : "",
        notes: (ws.context_notes || "").trim()
      });

      await env.DB.prepare(`
        INSERT INTO workspaces (
          workspace_id, parent_account_id, target_company, target_url,
          competitor_urls_json, active_services_json, delivery_emails_json,
          locale, timezone, schedule, context_notes, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
      `).bind(
        crypto.randomUUID(), account.account_id, (ws.target_company || "").trim(), (ws.target_url || "").trim(),
        JSON.stringify((ws.competitor_urls || []).slice(0, 5)), JSON.stringify(servicesForWs),
        JSON.stringify(ws.delivery_emails?.length ? ws.delivery_emails : [account.contact_email]),
        ws.locale || "en-US", ws.timezone || "America/New_York", schedule, structuredContext
      ).run();
    }

    await env.DB.prepare(`UPDATE accounts SET onboarding_completed = 1 WHERE account_id = ?`).bind(account.account_id).run();

    await sendResendEmail(env, {
      to: "desk@preferredoutcomes.org",
      subject: `Onboarding Complete — ${account.account_type.toUpperCase()} (${allowedWorkspaces.length} workspace${allowedWorkspaces.length > 1 ? "s" : ""})`,
      html: `<p>Account <strong>${escapeHtml(account.contact_email)}</strong> completed onboarding with ${allowedWorkspaces.length} isolated workspace(s). Ready for fulfillment.</p>`
    });

    return jsonResponse({ ok: true, workspaces_created: allowedWorkspaces.length });
  } catch (err) {
    return jsonResponse({ error: "Unable to save onboarding details." }, 500);
  }
}

async function stripePost(env, path, formParams) {
  const res = await fetch(`https://api.stripe.com${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: formParams.toString()
  });
  return res.json();
}

async function sendResendEmail(env, { to, subject, html }) {
  if (!env.RESEND_API_KEY) return;
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: "Preferred Outcomes <dispatch@preferredoutcomes.org>", to: [to], subject, html })
  });
}

async function verifyStripeSignature(payload, header, secret) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=")));
  if (!parts.t || !parts.v1) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${parts.t}.${payload}`));
  const computed = [...new Uint8Array(sigBuf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return computed === parts.v1;
}

function escapeHtml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...CORS_HEADERS } });
}
