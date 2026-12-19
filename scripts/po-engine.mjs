// ============================================================================
// PREFERRED OUTCOMES // INTELLIGENCE DESK ENGINE
// Practices I & II: Serper (Web + Maps + 1-3★ Reviews) + Geo-Locked AI Probing
// Practice III: Global OSINT Due Diligence (Split Employer vs. Acquisition/Site)
// + Domain-First GBP Matching + Exhibit Sync + 2-Pass Self-Healing Audit Loop
// + 2-Layer Zero-Bounce Gate (DNS/MX + MillionVerifier) + 60/30/10 Ratio
// + Holiday Agency Trickle (Dec 19 - Jan 4) + Delivery Gate + Mon 06:00 Local
// + GPT-6 Compatible (No custom temperature; uses reasoning_effort + max_completion_tokens)
// ============================================================================

import dns from "dns/promises";

const {
  OPENAI_API_KEY, GEMINI_API_KEY, SERPER_API_KEY, RESEND_API_KEY,
  MILLIONVERIFIER_API_KEY, CF_ACCOUNT_ID, CF_D1_DATABASE_ID, CF_API_TOKEN
} = process.env;

const SITE_URL = "https://preferredoutcomes.org";
const OPENAI_MODEL_MAIN = (process.env.OPENAI_MODEL_MAIN || "gpt-6.2-sol").trim();
const OPENAI_MODEL_MINI = (process.env.OPENAI_MODEL_MINI || "gpt-6-luna").trim();
const GEMINI_MODEL      = (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim();

// --- OUTREACH CALENDAR & MULTI-DOMAIN FLEET CONFIG ---
const OUTREACH_START_DATE = "2026-12-14";
const HOLIDAY_PAUSE_START = "2026-12-19";
const PHASE_B_START_DATE  = "2027-01-05";
const HOLIDAY_AGENCY_CAP  = 4;

const SENDER_FLEET = [
  {
    from: "Preferred Outcomes Desk <desk@preferredoutcomesdesk.com>",
    dailyCap: 6, // 6 B2B + 4 Press = 10/day combined max during warmup
    segments: { agency: 0.60, local_operator: 0.30, breakout: 0.10 }
  }
];

const DIRECTORY_DOMAINS = [
  "yelp.com", "clutch.co", "reddit.com", "linkedin.com", "facebook.com",
  "instagram.com", "youtube.com", "wikipedia.org", "glassdoor.com",
  "trustpilot.com", "bbb.org", "yellowpages.ca", "yellowpages.com",
  "designrush.com", "softwaresuggest.com", "digitalreference.co",
  "realestatebusinessreview.com", "g2.com", "capterra.com", "bark.com",
  "homestars.com", "threebestrated.ca", "threebestrated.com",
  "expertise.com", "upcity.com", "sortlist.com", "goodfirms.co"
];

const FAST_24H_SKUS = new Set(["svc-local-audit", "svc-geo-audit", "svc-employer-diligence"]);

// Tightened vector-specific adverse filters (avoids tripping on benign BBB/ToS/certification pages)
const LEGAL_ADVERSE_PATTERN = /\b(lawsuit|litigation|sued|indicted|convicted|fined|penalty|penalties|fraud|bankrupt|bankruptcy|insolvency|tax lien|mechanic'?s lien|judgment|class action|sanction|sanctioned|settlement|enforcement action|cease and desist|osha violation|citation|criminal charges|civil complaint|filed suit)\b/i;
const STAFF_ADVERSE_PATTERN = /\b(toxic|layoff|layoffs|rif|restructuring|high turnover|fired|micromanag|hot mess|avoid working|stay away|burnout|low morale|underpaid|no work[- ]life balance|poor leadership|bad management)\b/i;
const LEASE_ADVERSE_PATTERN = /\b(eviction|landlord dispute|lease dispute|fire code|building code violation|stop work order|zoning violation|condemned|failed inspection|permit violation|unpaid rent|mold|safety violation)\b/i;
const BILLING_ADVERSE_PATTERN = /\b(billing dispute|overcharged|hidden charge|hidden fee|unauthorized charge|chargeback|refused refund|won'?t refund|unpaid|non-payment|detention|scam|auto-renew|buyout|cancellation fee|ghosted|deposit|collection agency)\b/i;

function getOutreachState(now = new Date()) {
  const iso = now.toISOString().slice(0, 10);
  const day = now.getUTCDay();
  if (iso < OUTREACH_START_DATE) return { active: false, reason: "warmup_gate" };
  if (day === 0 || day === 6) return { active: false, reason: "weekend_rest" };
  if (iso >= HOLIDAY_PAUSE_START && iso < PHASE_B_START_DATE) {
    return {
      active: true,
      phase: "phase_a_dec",
      holidayAgencyOnly: true,
      capOverride: HOLIDAY_AGENCY_CAP,
      reason: "holiday_agency_trickle"
    };
  }
  const phase = iso >= PHASE_B_START_DATE ? "phase_b_q1" : "phase_a_dec";
  return { active: true, phase, holidayAgencyOnly: false, capOverride: null, reason: "live_window" };
}

function pickVariant(variants) {
  if (!variants || !variants.length) return null;
  const sorted = [...variants].sort((a, b) => {
    const rateA = a.sends > 0 ? a.positive_replies / a.sends : 0;
    const rateB = b.sends > 0 ? b.positive_replies / b.sends : 0;
    return rateB - rateA;
  });
  if (Math.random() < 0.80 || sorted.length === 1) return sorted[0];
  return sorted[1 + Math.floor(Math.random() * (sorted.length - 1))];
}

function parseD1Utc(ts) {
  if (!ts) return 0;
  const normalized = ts.includes("T") ? ts : ts.replace(" ", "T") + "Z";
  const ms = Date.parse(normalized);
  return Number.isNaN(ms) ? 0 : ms;
}

function shouldRunWorkspaceNow(ws, ctx, services) {
  if (process.env.GITHUB_EVENT_NAME === "workflow_dispatch") {
    return { run: true, reason: "manual_test_override" };
  }

  const nowMs = Date.now();
  const createdMs = parseD1Utc(ws.created_at);
  const hoursSinceCreated = createdMs ? (nowMs - createdMs) / 3600000 : 999;

  const hexByte = parseInt((ws.workspace_id || "").replace(/[^a-f0-9]/gi, "").slice(0, 2) || "0", 16);
  const jitter = Number.isNaN(hexByte) ? 3 : hexByte % 8;

  if (ws.schedule === "one_time") {
    const is24hOnly = services.length > 0 && services.every((s) => FAST_24H_SKUS.has(s));
    const targetHours = is24hOnly ? (18 + (jitter % 6)) : (28 + jitter);
    if (hoursSinceCreated < targetHours) {
      return { run: false, reason: `holding_${Math.round(hoursSinceCreated)}h_of_${targetHours}h` };
    }
    return { run: true, reason: `one_time_ready_${targetHours}h` };
  }

  if (ctx.is_pilot && !ws.last_delivered_at) {
    const pilotTargetHours = 18 + (jitter % 6);
    if (hoursSinceCreated < pilotTargetHours) {
      return { run: false, reason: `pilot_day1_holding_${Math.round(hoursSinceCreated)}h_of_${pilotTargetHours}h` };
    }
    return { run: true, reason: "pilot_day1_ready" };
  }

  if (hoursSinceCreated < 10) {
    return { run: false, reason: "new_signup_prep_window" };
  }

  if (ws.last_delivered_at) {
    const lastMs = parseD1Utc(ws.last_delivered_at);
    const daysSinceLast = (nowMs - lastMs) / 86400000;
    if (daysSinceLast < 5.5) {
      return { run: false, reason: `already_delivered_${daysSinceLast.toFixed(1)}d_ago` };
    }
  }

  try {
    const tz = ws.timezone || "America/New_York";
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      weekday: "short",
      hour: "numeric",
      hour12: false
    }).formatToParts(new Date(nowMs));
    const weekday = parts.find((p) => p.type === "weekday")?.value;
    const hour = parseInt(parts.find((p) => p.type === "hour")?.value || "0", 10);
    if (weekday === "Mon" && hour >= 6 && hour <= 7) {
      return { run: true, reason: `monday_0600_${tz}` };
    }
    return { run: false, reason: `waiting_for_mon_0600_${tz}_now_${weekday}_${hour}h` };
  } catch {
    return { run: false, reason: "invalid_timezone" };
  }
}

async function d1Query(sql, params = []) {
  if (!CF_ACCOUNT_ID || !CF_D1_DATABASE_ID || !CF_API_TOKEN) {
    throw new Error("Missing Cloudflare D1 credentials (CF_ACCOUNT_ID, CF_D1_DATABASE_ID, CF_API_TOKEN).");
  }
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/d1/database/${CF_D1_DATABASE_ID}/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${CF_API_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ sql, params })
  });
  const data = await res.json();
  if (!data.success) throw new Error(`D1 error: ${JSON.stringify(data.errors)}`);
  return data.result?.[0]?.results || [];
}

async function logDeskEvent(eventType, entityName, summary, metadata = null) {
  try {
    await d1Query(
      `INSERT INTO dashboard_events (event_id, event_type, entity_name, summary, metadata_json) VALUES (?, ?, ?, ?, ?)`,
      [crypto.randomUUID(), eventType, entityName || "", summary || "", metadata ? JSON.stringify(
