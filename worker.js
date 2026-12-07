// ============================================================================
// PREFERRED OUTCOMES // INTELLIGENCE DESK — CLOUDFLARE WORKER
// Dynamic Stripe Pricing + 35% Multi-Location + White-Label Isolation
// + Self-Serve Multi-Seat & Seat-Limit Upsells + 21-Day Pilot + Partner ?ref=
// + Gmail Inbound Bridge + Briefing Inquiries + 1-Tap Phone Approve
// ============================================================================

const OUTREACH_FROM = "Preferred Outcomes Desk <desk@preferredoutcomesdesk.com>";
const AUTO_SEND_WARM = true;

const CATALOG_MAP = {
  // --- Core Homepage Services ---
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
  "svc-wl-full-5":          { name: "Full-Desk Boutique Partner (5 Seats)",     type: "recurring", amountCents: 250000, interval: "month" },
  "svc-wl-full":            { name: "Full-Desk White-Label Partner (10 Seats)", type: "recurring", amountCents: 450000, interval: "month" },

  // --- Self-Serve Seat Expansion Packs (Triggered at Seat Cap) ---
  "svc-wl-extra-seat":      { name: "Additional White-Label Client Seat (+1 Seat)",    type: "recurring", amountCents: 25000,  interval: "month", addSeats: 1 },
  "svc-wl-extra-5":         { name: "White-Label 5-Seat Expansion Pack (+5 Seats)",    type: "recurring", amountCents: 100000, interval: "month", addSeats: 5 },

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
  "yr-wl-full-5":           { name: "Full-Desk Boutique 5-Seat (Annual Prepay)",type: "recurring", amountCents: 2500000, interval: "year" },
  "yr-wl-full":             { name: "Full-Desk White-Label (Annual Prepay)",    type: "recurring", amountCents: 4500000, interval: "year" }
};

const COUPON_2_RECURRING = "PO_MULTI_10";
const COUPON_3_RECURRING = "PO_MULTI_15";
const EXTRA_LOCATION_MULTIPLIER = 0.65; // 35% off Multi-Location Extension Rate

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "https://preferredoutcomes.org",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-PO-Secret"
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
    if (url.pathname === "/api/onboard/upgrade" && request.method === "POST") return handleOnboardUpgrade(request, env);
    if (url.pathname === "/api/onboard/pilot" && request.method === "POST") return handlePilotOnboard(request, env);
    if (url.pathname === "/api/briefing-inquiry" && request.method === "POST") return handleBriefingInquiry(request, env);

    // Inbound Gmail Apps Script Bridge + 1-Tap Phone Approval Link
    if (url.pathname === "/api/inbound/reply" && request.method === "POST") return handleInboundReplyWebhook(request, env);
    if (url.pathname === "/api/approve" && request.method === "GET") return handleOneTapApprove(url, env);

    // /desk/ Dashboard APIs (Protected by Cloudflare Access)
    if (url.pathname === "/api/desk/replies" && request.method === "GET") return handleGetPendingReplies(env);
    if (url.pathname === "/api/desk/replies/approve" && request.method === "POST") return handleApproveReply(request, env);
    if (url.pathname === "/api/desk/replies/revise" && request.method === "POST") return handleReviseReply(request, env);
    if (url.pathname === "/api/desk/partners" && request.method === "GET") return handleGetPartners(env);

    return env.ASSETS.fetch(request);
  },

  async email(message, env, ctx) {
    const fromEmail = (message.from || "").toLowerCase();
    const subject = message.headers.get("subject") || "(No Subject)";
    const rawText = await new Response(message.raw).text();
    const bodyText = rawText.split(/\r?\n\r?\n/).slice(1).join("\n\n").slice(0, 4000).trim();
    await processInboundProspectReply(env, { fromEmail, subject, bodyText });
  }
};

// --- SHARED INBOUND REPLY PROCESSOR (Apps Script + Email Routing) ---
function extractEmailAddress(raw) {
  const match = String(raw || "").match(/<([^>]+)>/);
  return (match ? match[1] : String(raw || "")).trim().toLowerCase();
}

async function handleInboundReplyWebhook(request, env) {
  const secret = (request.headers.get("X-PO-Secret") || "").trim();
  if (!env.INBOUND_SECRET || secret !== env.INBOUND_SECRET.trim()) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }
  try {
    const { from, subject, body } = await request.json();
    const fromEmail = extractEmailAddress(from);
    if (!fromEmail) return jsonResponse({ error: "Missing sender email" }, 400);
    await processInboundProspectReply(env, {
      fromEmail,
      subject: subject || "(No Subject)",
      bodyText: String(body || "").slice(0, 4000).trim()
    });
    return jsonResponse({ ok: true });
  } catch (e) {
    return jsonResponse({ error: "Inbound processing failed" }, 500);
  }
}

function buildFallbackBriefingDraft({ name, companyOrUrl, inquiryType, briefingSlug, siteUrl }) {
  const firstName = name.split(/\s+/)[0] || "there";
  const isPress = /press|dataset/i.test(inquiryType);
  const isPilot = /pilot|white-label/i.test(inquiryType);
  const isExecution = /execution|implementation/i.test(inquiryType);
  const briefingUrl = `${siteUrl}/briefings/${briefingSlug}/`;

  if (isPress) {
    return `Hi ${firstName},\n\nThanks for reaching out regarding our briefing (${briefingUrl}). You are welcome to cite any aggregate figures or charts with link attribution to Preferred Outcomes.\n\nIf you need a custom market cut, verified methodology notes, or brief analyst commentary on deadline, let me know your target angle and timing.\n\nPreferred Outcomes Desk`;
  }
  if (isPilot) {
    return `Hi ${firstName},\n\nThanks for reaching out about the 21-Day White-Label Habit Test for ${companyOrUrl}. We run 1 live client seat under your agency's brand at $0 for 21 days so you can evaluate client response firsthand.\n\nYou can lock in your pilot client target here:\n${siteUrl}/onboard/?pilot=true&ref=briefing_${briefingSlug}\n\nPreferred Outcomes Desk`;
  }
  if (isExecution) {
    return `Hi ${firstName},\n\nThanks for reaching out regarding ${companyOrUrl}. We deliver fixed-scope diagnostics in 24–48 hours along with concrete counter-moves and implementation scopes.\n\nReply with your primary market and top 2–3 competitors, or review our fee schedule directly here:\n${siteUrl}/#select-services\n\nPreferred Outcomes Desk`;
  }
  return `Hi ${firstName},\n\nThanks for requesting a private company scorecard for ${companyOrUrl}. Our desk benchmarks your visibility, competitive positioning, and 1–3 star review friction against named local rivals within 24–48 hours.\n\nYou can select your diagnostic scope directly here, or reply with your primary market and we will confirm the best fit:\n${siteUrl}/#select-services\n\nPreferred Outcomes Desk`;
}

async function handleBriefingInquiry(request, env) {
  try {
    const body = await request.json();
    const name = String(body.name || "").trim().slice(0, 120);
    const email = extractEmailAddress(body.email);
    const companyOrUrl = String(body.company_or_url || "").trim().slice(0, 180);
    const inquiryType = String(body.inquiry_type || "Private Company Scorecard").trim().slice(0, 80);
    const note = String(body.note || "").trim().slice(0, 1500);
    const briefingSlug = String(body.briefing_slug || "").trim().slice(0, 120);
    const briefingTitle = String(body.briefing_title || "Preferred Outcomes Briefing").trim().slice(0, 220);
    const recommendedSku = String(body.recommended_sku || "svc-mirror-audit").trim().slice(0, 64);

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !companyOrUrl) {
      return jsonResponse({ error: "Missing required fields." }, 400);
    }

    const siteUrl = env.SITE_URL || "https://preferredoutcomes.org";
    const ownerEmail = (env.OWNER_EMAIL || "desk@preferredoutcomesdesk.com").trim();
    const replyId = crypto.randomUUID();
    const approvalToken = crypto.randomUUID();
    const isPress = /press|dataset/i.test(inquiryType);
    const isPilot = /pilot|white-label/i.test(inquiryType);
    const intent = isPress ? "QUESTION" : "HOT_READY";

    const subject = `Re: ${inquiryType} — ${companyOrUrl}`;
    const summaryBlock = [
      `Inquiry Type: ${inquiryType}`,
      `From: ${name} <${email}>`,
      `Company / Publication: ${companyOrUrl}`,
      `Source Briefing: ${briefingTitle} (${siteUrl}/briefings/${briefingSlug}/)`,
      note ? `Note: ${note}` : ""
    ].filter(Boolean).join("\n");

    const routingHint = isPress
      ? `Confirm they may cite aggregate figures with link attribution to ${siteUrl}/briefings/${briefingSlug}/ and offer custom dataset pulls or brief analyst commentary.`
      : isPilot
        ? `Offer the 21-Day White-Label Habit Test ($0, 1 client seat) and include the direct onboarding link: ${siteUrl}/onboard/?pilot=true&ref=briefing_${briefingSlug}`
        : `Acknowledge their inquiry for ${companyOrUrl}, confirm 24–48h turnaround for their private scorecard or fixed-scope execution brief, and include ${siteUrl}/#select-services (or ask 1 crisp scoping question if they requested custom execution).`;

    const prompt = `You are the Principal Analyst at Preferred Outcomes // Intelligence Desk.
Draft a concise, understated, plain-text reply (65 to 95 words MAX, zero hype, zero exclamation marks, signed "Preferred Outcomes Desk").
${routingHint}
Return strict JSON: {"draft":"..."}

INQUIRY:
${summaryBlock}`;

    const aiRes = await callAIJSON(env, prompt);
    const draftedReply = (aiRes.draft || "").trim() || buildFallbackBriefingDraft({
      name,
      companyOrUrl,
      inquiryType,
      briefingSlug,
      siteUrl
    });

    // 1. Log prospect in D1 as 'replied' so cold outreach never double-emails them
    await env.DB.prepare(
      `INSERT OR IGNORE INTO outreach_prospects (prospect_id, study_batch_slug, company_name, website_url, contact_name, contact_email, recommended_service_id, outreach_status, reply_sentiment)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'replied', 'briefing_inquiry')`
    ).bind(
      `inq_${crypto.randomUUID().slice(0, 12)}`,
      briefingSlug || null,
      companyOrUrl,
      companyOrUrl.startsWith("http") ? companyOrUrl : null,
      name,
      email,
      recommendedSku
    ).run().catch(() => {});

    // 2. Store in inbound_replies so it appears in /desk/ and supports 1-Tap Approve
    await env.DB.prepare(
      `INSERT INTO inbound_replies (reply_id, from_email, subject, body_text, intent, drafted_reply, approval_token, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending_approval')`
    ).bind(replyId, email, subject, summaryBlock, intent, draftedReply, approvalToken).run();

    await logDeskEvent(env.DB, "briefing_inquiry", companyOrUrl, `${inquiryType} from ${name} (${email}) via /briefings/${briefingSlug}/`);

    // 3. Send 1-Tap Phone Approval email to OWNER_EMAIL
    const approveUrl = `${siteUrl}/api/approve?token=${encodeURIComponent(approvalToken)}`;
    const deskUrl = `${siteUrl}/desk/`;
    await sendResendEmail(env, {
      to: ownerEmail,
      subject: `[BRIEFING INQUIRY: ${inquiryType}] ${companyOrUrl} (${name})`,
      html: `<div style="font-family:-apple-system,BlinkMacSystemFont,Inter,sans-serif;max-width:600px;color:#141413;">
        <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#14362B;font-weight:700;">PREFERRED OUTCOMES // BRIEFING INQUIRY (${escapeHtml(inquiryType)})</div>
        <div style="background:#F6F5F0;border-left:3px solid #14362B;padding:12px;font-size:13px;white-space:pre-wrap;margin:14px 0;">${escapeHtml(summaryBlock)}</div>
        <div style="font-size:12px;font-weight:700;color:#14362B;margin-bottom:6px;">PROPOSED DRAFT:</div>
        <div style="background:#FFFFFF;border:1px solid #D8D4C8;padding:12px;font-size:13px;white-space:pre-wrap;margin-bottom:18px;">${escapeHtml(draftedReply)}</div>
        <p>
          <a href="${approveUrl}" style="display:inline-block;background:#14362B;color:#FAF9F6;padding:11px 18px;text-decoration:none;font-weight:600;font-size:13px;margin-right:10px;">1-Tap Approve &amp; Send &rarr;</a>
          <a href="${deskUrl}" style="display:inline-block;background:#EAE6DA;color:#14362B;padding:11px 16px;text-decoration:none;font-weight:600;font-size:13px;">Edit / Re-Draft in Desk</a>
        </p>
      </div>`
    });

    return jsonResponse({ ok: true });
  } catch (e) {
    return jsonResponse({ error: "Inquiry submission failed." }, 500);
  }
}

async function processInboundProspectReply(env, { fromEmail, subject, bodyText }) {
  const prompt = `You are the B2B Desk Analyst for Preferred Outcomes.
Classify this inbound prospect reply into ONE intent: HOT_READY, WARM_SEND_IT, QUESTION, NOT_NOW, UNSUBSCRIBE, OTHER.
Then write a concise, plain-text reply (max 80 words, zero fluff, signed "Preferred Outcomes Desk").
If WARM_SEND_IT or HOT_READY for an agency, include their 21-Day Pilot link: https://preferredoutcomes.org/onboard/?pilot=true
Return strict JSON: {"intent":"...", "draft":"..."}

From: ${fromEmail}
Subject: ${subject}
Body:
${bodyText}`;

  const aiRes = await callAIJSON(env, prompt);
  const intent = ["HOT_READY", "WARM_SEND_IT", "QUESTION", "NOT_NOW", "UNSUBSCRIBE", "OTHER"].includes(aiRes.intent)
    ? aiRes.intent
    : "OTHER";
  const draftedReply = (aiRes.draft || "").trim();
  const replyId = crypto.randomUUID();
  const approvalToken = crypto.randomUUID();
  const siteUrl = env.SITE_URL || "https://preferredoutcomes.org";
  const ownerEmail = (env.OWNER_EMAIL || "desk@preferredoutcomes.org").trim();

  if (intent === "UNSUBSCRIBE") {
    await env.DB.prepare(`UPDATE outreach_prospects SET outreach_status='unsubscribed', reply_sentiment='unsubscribe' WHERE contact_email=?`)
      .bind(fromEmail).run().catch(() => {});
    await env.DB.prepare(`INSERT INTO inbound_replies (reply_id, from_email, subject, body_text, intent, drafted_reply, approval_token, status) VALUES (?,?,?,?,?,?,?,'suppressed')`)
      .bind(replyId, fromEmail, subject, bodyText, intent, "", approvalToken).run();
    return;
  }

  await env.DB.prepare(`UPDATE outreach_prospects SET outreach_status='replied', reply_sentiment=? WHERE contact_email=?`)
    .bind(intent.toLowerCase(), fromEmail).run().catch(() => {});

  if (AUTO_SEND_WARM && intent === "WARM_SEND_IT" && draftedReply) {
    await sendResendPlainText(env, {
      from: OUTREACH_FROM,
      to: fromEmail,
      subject: subject.startsWith("Re:") ? subject : `Re: ${subject}`,
      text: draftedReply
    });
    await env.DB.prepare(`INSERT INTO inbound_replies (reply_id, from_email, subject, body_text, intent, drafted_reply, approval_token, status) VALUES (?,?,?,?,?,?,?,'sent')`)
      .bind(replyId, fromEmail, subject, bodyText, intent, draftedReply, approvalToken).run();
    await logDeskEvent(env.DB, "auto_reply_sent", fromEmail, `Auto-sent WARM reply to ${fromEmail}`);
    return;
  }

  await env.DB.prepare(`INSERT INTO inbound_replies (reply_id, from_email, subject, body_text, intent, drafted_reply, approval_token, status) VALUES (?,?,?,?,?,?,?,'pending_approval')`)
    .bind(replyId, fromEmail, subject, bodyText, intent, draftedReply, approvalToken).run();
  await logDeskEvent(env.DB, "reply_pending", fromEmail, `New ${intent} reply from ${fromEmail} awaiting approval`);

  const approveUrl = `${siteUrl}/api/approve?token=${encodeURIComponent(approvalToken)}`;
  const deskUrl = `${siteUrl}/desk/`;
  await sendResendEmail(env, {
    to: ownerEmail,
    subject: `[${intent}] Reply from ${fromEmail}`,
    html: `
      <div style="font-family:-apple-system,BlinkMacSystemFont,Inter,sans-serif;max-width:600px;color:#141413;">
        <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#14362B;font-weight:700;">PREFERRED OUTCOMES // INBOUND REPLY (${intent})</div>
        <p style="font-size:13px;color:#555;"><strong>From:</strong> ${escapeHtml(fromEmail)}<br/><strong>Subject:</strong> ${escapeHtml(subject)}</p>
        <div style="background:#F6F5F0;border-left:3px solid #14362B;padding:12px;font-size:13px;white-space:pre-wrap;margin-bottom:16px;">${escapeHtml(bodyText)}</div>
        <div style="font-size:12px;font-weight:700;color:#14362B;margin-bottom:6px;">PROPOSED AI DRAFT:</div>
        <div style="background:#FFFFFF;border:1px solid #D8D4C8;padding:12px;font-size:13px;white-space:pre-wrap;margin-bottom:18px;">${escapeHtml(draftedReply || "(No draft generated — open Desk to reply manually)")}</div>
        <p>
          <a href="${approveUrl}" style="display:inline-block;background:#14362B;color:#FAF9F6;padding:11px 18px;text-decoration:none;font-weight:600;font-size:13px;margin-right:10px;">1-Tap Approve &amp; Send &rarr;</a>
          <a href="${deskUrl}" style="display:inline-block;background:#EAE6DA;color:#14362B;padding:11px 16px;text-decoration:none;font-weight:600;font-size:13px;">Edit / Re-Draft in Desk</a>
        </p>
      </div>
    `
  });
}

async function handleOneTapApprove(url, env) {
  const token = (url.searchParams.get("token") || "").trim();
  if (!token) return new Response("Missing approval token.", { status: 400 });

  const row = await env.DB.prepare(`SELECT * FROM inbound_replies WHERE approval_token = ?`).bind(token).first();
  if (!row) return new Response("Invalid or expired approval link.", { status: 404 });
  if (row.status === "sent") {
    return new Response(`<html><body style="font-family:sans-serif;padding:40px;background:#FAF9F6;color:#14362B;"><h2>Already Sent</h2><p>Your reply to ${escapeHtml(row.from_email)} was already dispatched.</p></body></html>`, { headers: { "Content-Type": "text/html" } });
  }
  if (!row.drafted_reply || !row.drafted_reply.trim()) {
    return new Response(`<html><body style="font-family:sans-serif;padding:40px;background:#FAF9F6;color:#14362B;"><h2>Draft Empty</h2><p>No draft text is attached to this inquiry. Please open <a href="/desk/">/desk/</a> to write and send your reply.</p></body></html>`, { status: 400, headers: { "Content-Type": "text/html" } });
  }

  await sendResendPlainText(env, {
    from: OUTREACH_FROM,
    to: row.from_email,
    subject: row.subject?.startsWith("Re:") ? row.subject : `Re: ${row.subject || "Quick follow-up"}`,
    text: row.drafted_reply
  });
  await env.DB.prepare(`UPDATE inbound_replies SET status = 'sent' WHERE reply_id = ?`).bind(row.reply_id).run();
  await logDeskEvent(env.DB, "reply_approved", row.from_email, `1-tap approved & sent reply to ${row.from_email}`);

  return new Response(`<html><body style="font-family:sans-serif;padding:40px;background:#FAF9F6;color:#14362B;"><h2>Approved &amp; Dispatched</h2><p>Reply sent to <strong>${escapeHtml(row.from_email)}</strong> from desk@preferredoutcomesdesk.com.</p></body></html>`, { headers: { "Content-Type": "text/html" } });
}

function appendDynamicLineItems(form, serviceKeys, locationCount = 1) {
  let idx = 0;
  const extraLocations = Math.max(0, locationCount - 1);

  for (const key of serviceKeys) {
    const item = CATALOG_MAP[key];
    form.append(`line_items[${idx}][price_data][currency]`, "usd");
    form.append(`line_items[${idx}][price_data][unit_amount]`, String(item.amountCents));
    form.append(`line_items[${idx}][price_data][product_data][name]`, item.name);
    if (item.type === "recurring") {
      form.append(`line_items[${idx}][price_data][recurring][interval]`, item.interval || "month");
      if (item.intervalCount) form.append(`line_items[${idx}][price_data][recurring][interval_count]`, String(item.intervalCount));
    }
    form.append(`line_items[${idx}][quantity]`, "1");
    idx++;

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
    const { name, email, company, context, services, location_count, ref_partner } = await request.json();
    const locCount = Math.max(1, Math.min(25, parseInt(location_count || "1", 10)));
    const refClean = (ref_partner || "").trim().toLowerCase().slice(0, 64);

    if (!name || !email || !company || !Array.isArray(services) || services.length === 0) {
      return jsonResponse({ error: "Missing required fields or service selection." }, 400);
    }

    if (services.includes("svc-license")) {
      const ownerEmail = (env.OWNER_EMAIL || "desk@preferredoutcomes.org").trim();
      await sendResendEmail(env, {
        to: ownerEmail,
        subject: `Turnkey Licensing Inquiry — ${company}`,
        html: `<p><strong>Principal:</strong> ${escapeHtml(name)}<br><strong>Email:</strong> ${escapeHtml(email)}<br><strong>Company:</strong> ${escapeHtml(company)}<br><strong>Partner Ref:</strong> ${escapeHtml(refClean || "direct")}<br><strong>Context:</strong> ${escapeHtml(context || "None")}</p>`
      });
      await logDeskEvent(env.DB, "license_inquiry", company, `Turnkey Engine Licensing inquiry from ${name} (${email})`);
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
    const mode = recurringServices.length > 0 ? "subscription" : "payment";
    const form = new URLSearchParams();
    form.append("mode", mode);
    if (mode === "subscription") {
      form.append("payment_method_collection", "if_required");
    }
    form.append("customer_email", email);
    form.append("success_url", `${siteUrl}/onboard/?session_id={CHECKOUT_SESSION_ID}`);
    form.append("cancel_url", `${siteUrl}/#select-services`);
    form.append("metadata[contact_name]", name.slice(0, 200));
    form.append("metadata[company_name]", company.slice(0, 200));
    form.append("metadata[services]", validServices.join(","));
    form.append("metadata[location_count]", String(locCount));
    form.append("metadata[highest_one_time_id]", highestOneTimeId);
    form.append("metadata[highest_one_time_cents]", String(highestOneTimeCents));
    form.append("metadata[ref_partner]", refClean || "direct");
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
  const refClean = (url.searchParams.get("ref") || "").trim().toLowerCase().slice(0, 64);
  const locCount = Math.max(1, Math.min(25, parseInt(url.searchParams.get("locations") || "1", 10)));
  const skus = skuParam.split(",").map((s) => s.trim()).filter((s) => CATALOG_MAP[s]);
  if (!skus.length) return new Response("Invalid or missing service SKU.", { status: 400 });

  const recurringServices = skus.filter((s) => CATALOG_MAP[s].type === "recurring");
  const oneTimeServices = skus.filter((s) => CATALOG_MAP[s].type === "one_time");
  const highestOneTimeCents = oneTimeServices.length ? Math.max(...oneTimeServices.map((id) => CATALOG_MAP[id].amountCents)) : 0;
  const highestOneTimeId = oneTimeServices.find((id) => CATALOG_MAP[id].amountCents === highestOneTimeCents) || "";

  const siteUrl = env.SITE_URL || "https://preferredoutcomes.org";
  const mode = recurringServices.length > 0 ? "subscription" : "payment";
  const form = new URLSearchParams();
  form.append("mode", mode);
  if (mode === "subscription") {
    form.append("payment_method_collection", "if_required");
  }
  if (email) form.append("customer_email", email);
  form.append("success_url", `${siteUrl}/onboard/?session_id={CHECKOUT_SESSION_ID}`);
  form.append("cancel_url", `${siteUrl}/#select-services`);
  form.append("metadata[company_name]", company.slice(0, 200));
  form.append("metadata[services]", skus.join(","));
  form.append("metadata[location_count]", String(locCount));
  form.append("metadata[highest_one_time_id]", highestOneTimeId);
  form.append("metadata[highest_one_time_cents]", String(highestOneTimeCents));
  form.append("metadata[ref_partner]", refClean || "direct");

  appendDynamicLineItems(form, skus, locCount);

  if (recurringServices.length === 2) form.append("discounts[0][coupon]", COUPON_2_RECURRING);
  else if (recurringServices.length >= 3) form.append("discounts[0][coupon]", COUPON_3_RECURRING);
  else form.append("allow_promotion_codes", "true");

  const stripeRes = await stripePost(env, "/v1/checkout/sessions", form);
  if (stripeRes.url) return Response.redirect(stripeRes.url, 302);
  return new Response("Unable to create payment session.", { status: 500 });
}

// --- SELF-SERVE SEAT EXPANSION CHECKOUT (/api/onboard/upgrade) ---
async function handleOnboardUpgrade(request, env) {
  try {
    const { session_id, target_sku } = await request.json();
    if (!session_id || !CATALOG_MAP[target_sku]) {
      return jsonResponse({ error: "Invalid upgrade selection." }, 400);
    }

    const account = await env.DB.prepare(`
      SELECT account_id, stripe_customer_id, contact_email, company_name, seat_limit, ref_partner
      FROM accounts WHERE stripe_checkout_session_id = ?
    `).bind(session_id).first();

    if (!account) return jsonResponse({ error: "Account session not found." }, 404);

    const siteUrl = env.SITE_URL || "https://preferredoutcomes.org";
    const item = CATALOG_MAP[target_sku];
    const form = new URLSearchParams();
    form.append("mode", item.type === "recurring" ? "subscription" : "payment");
    if (item.type === "recurring") {
      form.append("payment_method_collection", "if_required");
    }
    if (account.stripe_customer_id && account.stripe_customer_id.startsWith("cus_")) {
      form.append("customer", account.stripe_customer_id);
    } else if (account.contact_email) {
      form.append("customer_email", account.contact_email);
    }
    form.append("success_url", `${siteUrl}/onboard/?session_id=${encodeURIComponent(session_id)}&upgraded=1`);
    form.append("cancel_url", `${siteUrl}/onboard/?session_id=${encodeURIComponent(session_id)}`);
    form.append("metadata[upgrade_for_account_id]", account.account_id);
    form.append("metadata[upgrade_parent_session_id]", session_id);
    form.append("metadata[company_name]", (account.company_name || "").slice(0, 200));
    form.append("metadata[services]", target_sku);
    form.append("metadata[ref_partner]", account.ref_partner || "direct");
    form.append("allow_promotion_codes", "true");

    appendDynamicLineItems(form, [target_sku], 1);

    const stripeRes = await stripePost(env, "/v1/checkout/sessions", form);
    if (stripeRes.error) return jsonResponse({ error: stripeRes.error.message || "Upgrade checkout failed." }, 500);
    return jsonResponse({ url: stripeRes.url });
  } catch (err) {
    return jsonResponse({ error: "Unable to initiate seat expansion." }, 500);
  }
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
    const refPartner = (meta.ref_partner || "").trim().toLowerCase();

    // --- SELF-SERVE SEAT EXPANSION / TIER UPGRADE PATH ---
    if (meta.upgrade_for_account_id) {
      const existingAcc = await env.DB.prepare(`
        SELECT account_id, seat_limit, purchased_services_json, company_name, contact_email
        FROM accounts WHERE account_id = ?
      `).bind(meta.upgrade_for_account_id).first();

      if (existingAcc) {
        let newSeatLimit = existingAcc.seat_limit;
        for (const sku of services) {
          if (CATALOG_MAP[sku]?.addSeats) {
            newSeatLimit += CATALOG_MAP[sku].addSeats;
          } else if (sku === "svc-wl-full" || sku === "yr-wl-full") {
            newSeatLimit = Math.max(newSeatLimit, 10);
          } else if (sku === "svc-wl-full-5" || sku === "yr-wl-full-5" || sku === "svc-wl-single" || sku === "yr-wl-single") {
            newSeatLimit = Math.max(newSeatLimit, 5);
          }
        }
        const prevServices = JSON.parse(existingAcc.purchased_services_json || "[]");
        const mergedServices = Array.from(new Set([...prevServices, ...services]));

        await env.DB.prepare(`
          UPDATE accounts
          SET seat_limit = ?, purchased_services_json = ?, onboarding_completed = 0
          WHERE account_id = ?
        `).bind(newSeatLimit, JSON.stringify(mergedServices), existingAcc.account_id).run();

        await logDeskEvent(env.DB, "seat_upgrade", existingAcc.company_name || email, `Expanded seats to ${newSeatLimit} via ${services.join(", ")}`);
        await sendResendEmail(env, {
          to: env.OWNER_EMAIL || "desk@preferredoutcomes.org",
          subject: `Seat Expansion Unlocked — ${existingAcc.company_name || email}`,
          html: `<p><strong>${escapeHtml(existingAcc.company_name || email)}</strong> upgraded via self-serve portal (${escapeHtml(services.join(", "))}).<br>New seat limit: <strong>${newSeatLimit}</strong>.</p>`
        });
      }
      return new Response("OK", { status: 200 });
    }

    // --- STANDARD NEW CHECKOUT PATH ---
    const isWhiteLabel = services.some((s) => s.includes("wl-"));
    const baseSeatLimit = services.some((s) => s === "svc-wl-full" || s === "yr-wl-full") ? 10 : isWhiteLabel ? 5 : 1;
    const seatLimit = Math.max(baseSeatLimit, locCount);

    await env.DB.prepare(`
      INSERT INTO accounts (
        account_id, account_type, stripe_customer_id, stripe_checkout_session_id,
        contact_name, contact_email, company_name, purchased_services_json, seat_limit, ref_partner
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(stripe_customer_id) DO UPDATE SET
        stripe_checkout_session_id = excluded.stripe_checkout_session_id,
        purchased_services_json = excluded.purchased_services_json,
        seat_limit = MAX(accounts.seat_limit, excluded.seat_limit),
        ref_partner = COALESCE(NULLIF(excluded.ref_partner, ''), accounts.ref_partner),
        onboarding_completed = 0
    `).bind(
      crypto.randomUUID(), isWhiteLabel ? "white_label" : "direct", customerId, session.id,
      meta.contact_name || session.customer_details?.name || "", email, meta.company_name || "",
      JSON.stringify(services), seatLimit, refPartner === "direct" ? "" : refPartner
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
      const seatNote = seatLimit > 1
        ? ` Bookmark this private portal link—you can return anytime to activate your remaining seats or expand your desk as you onboard new clients.`
        : "";
      await sendResendEmail(env, {
        to: email,
        subject: "Preferred Outcomes — Private Onboarding Portal",
        html: `<div style="font-family:Inter,-apple-system,sans-serif;max-width:600px;background:#FAF9F6;padding:28px;border:1px solid #E5E2DC;"><div style="font-family:'Courier New',monospace;font-size:11px;letter-spacing:1.4px;color:#14362B;margin-bottom:10px;">PREFERRED OUTCOMES // INTELLIGENCE DESK</div><h2 style="font-family:Georgia,serif;color:#14362B;margin:0 0 12px;">Desk Provisioned — Lock Your Targets</h2><p style="font-size:14px;line-height:1.6;color:#141413;">Your engagement with Preferred Outcomes has been cleared and your isolated workspace is provisioned. Use the private portal below to submit your target details and watchlist. Automated collection and dual-model verification begin immediately upon submission.${seatNote}</p><p style="margin:22px 0;"><a href="${siteUrl}/onboard/?session_id=${session.id}" style="display:inline-block;background:#14362B;color:#FAF9F6;padding:12px 20px;text-decoration:none;font-weight:600;font-size:14px;">Open Private Onboarding Portal &rarr;</a></p><p style="font-size:12px;color:#57534E;border-top:1px solid #E5E2DC;padding-top:12px;">All submitted targets, watchlists, and resulting dossiers are held in strict confidence and never shared or cross-referenced.</p></div>`
      });
    }

    await logDeskEvent(env.DB, "sale_completed", meta.company_name || email, `New checkout ($${((session.amount_total || 0) / 100).toFixed(0)}) via ${refPartner || "direct"}`);

    if (env.MAKE_WEBHOOK_URL) {
      await fetch(env.MAKE_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "sale_completed", amount_usd: (session.amount_total || 0) / 100, email, company: meta.company_name || "", services, locations: locCount, ref_partner: refPartner || "direct" })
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
           brand_name, purchased_services_json, seat_limit, onboarding_completed
    FROM accounts WHERE stripe_checkout_session_id = ?
  `).bind(sessionId).first();

  if (!account) return jsonResponse({ pending: true, error: "Finalizing payment record. Please refresh in a few seconds." }, 404);

  const { results: existingWs } = await env.DB.prepare(`
    SELECT workspace_id, target_company, target_url, status, context_notes, created_at
    FROM workspaces
    WHERE parent_account_id = ? AND status != 'paused'
    ORDER BY created_at ASC
  `).bind(account.account_id).all();

  const configuredWorkspaces = (existingWs || []).map((w) => ({
    workspace_id: w.workspace_id,
    target_company: w.target_company,
    target_url: w.target_url,
    status: w.status,
    created_at: w.created_at
  }));

  let savedAccent = "#14362B";
  let savedAgencyServices = "";
  if (existingWs && existingWs.length > 0) {
    try {
      const latestCtx = JSON.parse(existingWs[existingWs.length - 1].context_notes || "{}");
      if (latestCtx.brand_accent) savedAccent = latestCtx.brand_accent;
      if (latestCtx.agency_services) savedAgencyServices = latestCtx.agency_services;
    } catch (_) {}
  }

  const usedSeats = configuredWorkspaces.length;
  const remainingSeats = Math.max(0, account.seat_limit - usedSeats);
  const purchasedServices = JSON.parse(account.purchased_services_json || "[]");

  return jsonResponse({
    account_id: account.account_id,
    account_type: account.account_type,
    contact_name: account.contact_name,
    contact_email: account.contact_email,
    company_name: account.company_name,
    brand_name: account.brand_name || "",
    brand_accent: savedAccent,
    agency_services: savedAgencyServices,
    purchased_services: purchasedServices,
    seat_limit: account.seat_limit,
    used_seats: usedSeats,
    remaining_seats: remainingSeats,
    configured_workspaces: configuredWorkspaces,
    onboarding_completed: remainingSeats === 0
  });
}

async function handleSubmitOnboard(request, env) {
  try {
    const { session_id, brand_name, brand_accent, agency_services, ref_partner, workspaces } = await request.json();
    if (!session_id || !Array.isArray(workspaces) || workspaces.length === 0) {
      return jsonResponse({ error: "Missing session or workspace details." }, 400);
    }

    const account = await env.DB.prepare(`
      SELECT account_id, account_type, contact_email, purchased_services_json, seat_limit, ref_partner
      FROM accounts WHERE stripe_checkout_session_id = ?
    `).bind(session_id).first();

    if (!account) return jsonResponse({ error: "Invalid onboarding session." }, 404);

    const usedRow = await env.DB.prepare(`
      SELECT COUNT(*) as cnt FROM workspaces WHERE parent_account_id = ? AND status != 'paused'
    `).bind(account.account_id).first();
    const usedSeats = usedRow?.cnt || 0;
    const remainingSeats = Math.max(0, account.seat_limit - usedSeats);

    if (remainingSeats <= 0) {
      return jsonResponse({
        error: "All included client seats are currently active. Expand your seat limit below to add more clients.",
        seat_limit_reached: true
      }, 403);
    }

    const allowedWorkspaces = workspaces.slice(0, remainingSeats);
    const purchasedServices = JSON.parse(account.purchased_services_json || "[]");
    const finalRef = (account.ref_partner || ref_partner || "").trim().toLowerCase();

    const monthlyValueUsd = Math.round(
      purchasedServices.reduce((sum, id) => {
        const item = CATALOG_MAP[id];
        if (!item || item.type !== "recurring") return sum;
        return sum + (item.interval === "year" ? item.amountCents / 1200 : item.amountCents / 100);
      }, 0)
    );

    if (account.account_type === "white_label" && brand_name) {
      await env.DB.prepare(`UPDATE accounts SET brand_name = ? WHERE account_id = ?`)
        .bind(brand_name.trim(), account.account_id).run();
    }

    for (let i = 0; i < allowedWorkspaces.length; i++) {
      const ws = allowedWorkspaces[i];
      const servicesForWs = Array.isArray(ws.services) && ws.services.length > 0 ? ws.services : purchasedServices;
      const hasRecurring = servicesForWs.some((id) => CATALOG_MAP[id]?.type === "recurring");
      const schedule = hasRecurring ? "weekly_mon" : "one_time";

      const structuredContext = JSON.stringify({
        target_market: (ws.target_market || "").trim(),
        gbp_name: (ws.gbp_name || ws.target_company || "").trim(),
        primary_offer: (ws.primary_offer || "").trim(),
        brand_accent: (brand_accent || "#14362B").trim(),
        agency_services: account.account_type === "white_label" ? (agency_services || "").trim() : "",
        notes: (ws.context_notes || "").trim()
      });

      await env.DB.prepare(`
        INSERT INTO workspaces (
          workspace_id, parent_account_id, target_company, target_url,
          competitor_urls_json, active_services_json, delivery_emails_json,
          locale, timezone, schedule, context_notes, ref_partner, monthly_value, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
      `).bind(
        crypto.randomUUID(), account.account_id, (ws.target_company || "").trim(), (ws.target_url || "").trim(),
        JSON.stringify((ws.competitor_urls || []).slice(0, 5)), JSON.stringify(servicesForWs),
        JSON.stringify(ws.delivery_emails?.length ? ws.delivery_emails : [account.contact_email]),
        ws.locale || "en-US", ws.timezone || "America/New_York", schedule, structuredContext,
        finalRef, (usedSeats === 0 && i === 0) ? monthlyValueUsd : 0
      ).run();
    }

    const totalNowUsed = usedSeats + allowedWorkspaces.length;
    const isNowFull = totalNowUsed >= account.seat_limit;
    await env.DB.prepare(`UPDATE accounts SET onboarding_completed = ? WHERE account_id = ?`)
      .bind(isNowFull ? 1 : 0, account.account_id).run();

    await sendResendEmail(env, {
      to: env.OWNER_EMAIL || "desk@preferredoutcomes.org",
      subject: `Workspace Activated — ${account.account_type.toUpperCase()} (${totalNowUsed}/${account.seat_limit} seats)`,
      html: `<p>Account <strong>${escapeHtml(account.contact_email)}</strong> activated ${allowedWorkspaces.length} new isolated workspace(s) (${totalNowUsed} of ${account.seat_limit} seats used). Partner ref: <strong>${escapeHtml(finalRef || "direct")}</strong>.</p>`
    });

    return jsonResponse({
      ok: true,
      workspaces_created: allowedWorkspaces.length,
      used_seats: totalNowUsed,
      seat_limit: account.seat_limit,
      remaining_seats: Math.max(0, account.seat_limit - totalNowUsed)
    });
  } catch (err) {
    return jsonResponse({ error: "Unable to save onboarding details." }, 500);
  }
}

async function handlePilotOnboard(request, env) {
  try {
    const { agency_email, contact_name, brand_name, brand_accent, agency_services, ref_partner, workspaces } = await request.json();
    if (!agency_email || !contact_name || !Array.isArray(workspaces) || !workspaces.length) {
      return jsonResponse({ error: "Please enter your agency name, work email, and 1 client target." }, 400);
    }

    const countRow = await env.DB.prepare(`SELECT COUNT(*) as cnt FROM pilot_workspaces WHERE status = 'active'`).first();
    if (countRow && countRow.cnt >= 3) {
      return jsonResponse({ error: "All 3 active 21-Day Pilot seats are currently full. Please email desk@preferredoutcomesdesk.com to reserve the next slot." }, 429);
    }

    const accountId = crypto.randomUUID();
    const workspaceId = crypto.randomUUID();
    const pilotId = crypto.randomUUID();
    const ws = workspaces[0];
    const cleanEmail = agency_email.trim().toLowerCase();
    const cleanAgency = (brand_name || contact_name).trim();
    const cleanRef = (ref_partner || "").trim().toLowerCase();

    await env.DB.prepare(`
      INSERT INTO accounts (
        account_id, account_type, stripe_customer_id, stripe_checkout_session_id,
        contact_name, contact_email, company_name, purchased_services_json,
        brand_name, seat_limit, onboarding_completed, ref_partner
      ) VALUES (?, 'white_label', ?, ?, ?, ?, ?, '["svc-geo-audit","svc-mirror-audit"]', ?, 1, 1, ?)
    `).bind(
      accountId, `pilot_${pilotId}`, `pilot_sess_${pilotId}`,
      contact_name.trim(), cleanEmail, cleanAgency, cleanAgency, cleanRef
    ).run();

    const structuredContext = JSON.stringify({
      target_market: (ws.target_market || "").trim(),
      gbp_name: (ws.gbp_name || ws.target_company || "").trim(),
      primary_offer: (ws.primary_offer || "").trim(),
      brand_accent: (brand_accent || "#14362B").trim(),
      agency_services: (agency_services || "").trim(),
      notes: (ws.context_notes || "").trim(),
      is_pilot: true
    });

    await env.DB.prepare(`
      INSERT INTO workspaces (
        workspace_id, parent_account_id, target_company, target_url,
        competitor_urls_json, active_services_json, delivery_emails_json,
        locale, timezone, schedule, context_notes, ref_partner, monthly_value, status
      ) VALUES (?, ?, ?, ?, ?, '["svc-geo-audit","svc-mirror-audit"]', ?, 'en-US', ?, 'weekly_mon', ?, ?, 0, 'active')
    `).bind(
      workspaceId, accountId, (ws.target_company || "").trim(), (ws.target_url || "").trim(),
      JSON.stringify((ws.competitor_urls || []).slice(0, 5)),
      JSON.stringify(ws.delivery_emails?.length ? ws.delivery_emails : [cleanEmail]),
      ws.timezone || "America/New_York", structuredContext, cleanRef
    ).run();

    await env.DB.prepare(`
      INSERT INTO pilot_workspaces (pilot_id, workspace_id, agency_email, agency_name, client_name, last_milestone, status)
      VALUES (?, ?, ?, ?, ?, 'day_0_agreed', 'active')
    `).bind(pilotId, workspaceId, cleanEmail, cleanAgency, (ws.target_company || "").trim()).run();

    await logDeskEvent(env.DB, "pilot_started", cleanAgency, `21-Day Pilot activated for ${ws.target_company} (ref: ${cleanRef || "direct"})`);

    await sendResendEmail(env, {
      to: env.OWNER_EMAIL || "desk@preferredoutcomes.org",
      subject: `21-Day Pilot Activated — ${cleanAgency}`,
      html: `<p><strong>Agency:</strong> ${escapeHtml(cleanAgency)} (${escapeHtml(cleanEmail)})<br><strong>Client Target:</strong> ${escapeHtml(ws.target_company)}<br><strong>Partner Ref:</strong> ${escapeHtml(cleanRef || "direct")}</p>`
    });

    return jsonResponse({ ok: true, pilot_id: pilotId, workspaces_created: 1 });
  } catch (err) {
    return jsonResponse({ error: "Unable to activate pilot right now." }, 500);
  }
}

// --- /desk/ DASHBOARD HANDLERS ---
async function handleGetPendingReplies(env) {
  const { results } = await env.DB.prepare(`
    SELECT * FROM inbound_replies WHERE status = 'pending_approval' ORDER BY created_at DESC LIMIT 30
  `).all();
  return jsonResponse({ replies: results || [] });
}

async function handleApproveReply(request, env) {
  const { reply_id, edited_draft } = await request.json();
  const row = await env.DB.prepare(`SELECT * FROM inbound_replies WHERE reply_id = ?`).bind(reply_id).first();
  if (!row) return jsonResponse({ error: "Not found" }, 404);

  const finalBody = (edited_draft || row.drafted_reply || "").trim();
  if (!finalBody) return jsonResponse({ error: "Reply body cannot be empty." }, 400);

  await sendResendPlainText(env, {
    from: OUTREACH_FROM,
    to: row.from_email,
    subject: row.subject?.startsWith("Re:") ? row.subject : `Re: ${row.subject || "Quick follow-up"}`,
    text: finalBody
  });
  await env.DB.prepare(`UPDATE inbound_replies SET drafted_reply = ?, status = 'sent' WHERE reply_id = ?`)
    .bind(finalBody, reply_id).run();
  await logDeskEvent(env.DB, "reply_approved", row.from_email, `Approved & sent reply to ${row.from_email}`);
  return jsonResponse({ ok: true });
}

async function handleReviseReply(request, env) {
  const { reply_id, feedback } = await request.json();
  const row = await env.DB.prepare(`SELECT * FROM inbound_replies WHERE reply_id = ?`).bind(reply_id).first();
  if (!row) return jsonResponse({ error: "Not found" }, 404);

  const prompt = `Rewrite this B2B reply based strictly on the founder's feedback. Keep it plain-text, concise (max 80 words), and natural.
Prospect Email: ${row.body_text}
Previous Draft: ${row.drafted_reply}
Founder Feedback: ${feedback}
Return strict JSON: {"draft":"..."}`;

  const aiRes = await callAIJSON(env, prompt);
  const revised = (aiRes.draft || row.drafted_reply || "").trim();
  await env.DB.prepare(`UPDATE inbound_replies SET drafted_reply = ? WHERE reply_id = ?`).bind(revised, reply_id).run();
  return jsonResponse({ ok: true, draft: revised });
}

async function handleGetPartners(env) {
  const { results } = await env.DB.prepare(`
    SELECT ref_partner, COUNT(*) as clients, COALESCE(SUM(monthly_value), 0) as mrr
    FROM workspaces
    WHERE ref_partner IS NOT NULL AND ref_partner != '' AND status = 'active'
    GROUP BY ref_partner
    ORDER BY mrr DESC
  `).all();
  return jsonResponse({ partners: results || [] });
}

// --- HELPERS (GEMINI -> OPENAI FALLBACK) ---
function parseJsonSafely(raw) {
  try {
    const cleaned = String(raw || "").replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    return JSON.parse(cleaned || "{}");
  } catch {
    return {};
  }
}

async function callAIJSON(env, prompt) {
  if (env.GEMINI_API_KEY) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY.trim())}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.3 }
        })
      });
      if (res.ok) {
        const data = await res.json();
        const parsed = parseJsonSafely(data?.candidates?.[0]?.content?.parts?.[0]?.text);
        if (parsed && Object.keys(parsed).length > 0) return parsed;
      }
    } catch {}
  }

  if (env.OPENAI_API_KEY) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.OPENAI_API_KEY.trim()}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "gpt-4.1-mini",
          temperature: 0.3,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: prompt }]
        })
      });
      if (res.ok) {
        const data = await res.json();
        const parsed = parseJsonSafely(data?.choices?.[0]?.message?.content);
        if (parsed && Object.keys(parsed).length > 0) return parsed;
      }
    } catch {}
  }

  return {};
}

async function logDeskEvent(db, eventType, entityName, summary, metadata = null) {
  try {
    await db.prepare(`INSERT INTO dashboard_events (event_id, event_type, entity_name, summary, metadata_json) VALUES (?, ?, ?, ?, ?)`)
      .bind(crypto.randomUUID(), eventType, entityName || "", summary || "", metadata ? JSON.stringify(metadata) : null).run();
  } catch (e) {}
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

async function sendResendPlainText(env, { from, to, subject, text }) {
  if (!env.RESEND_API_KEY) return;
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: from || OUTREACH_FROM, to: [to], subject, text })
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
