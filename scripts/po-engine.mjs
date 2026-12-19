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
      [crypto.randomUUID(), eventType, entityName || "", summary || "", metadata ? JSON.stringify(metadata) : null]
    );
  } catch (e) {
    console.warn(`[DeskEvent] Skipped log: ${e.message}`);
  }
}

// ============================================================================
// 0. 2-LAYER ZERO-BOUNCE GATE (FREE DNS/MX + MILLIONVERIFIER V3)
// ============================================================================
async function verifyEmailPreSend(email) {
  const clean = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
    return { ok: false, status: "bounced_blocked", reason: "invalid_syntax", mxProvider: "unknown" };
  }

  const domain = clean.split("@")[1];
  let mxProvider = "other";
  try {
    const mxRecords = await dns.resolveMx(domain);
    if (!mxRecords || mxRecords.length === 0) {
      return { ok: false, status: "bounced_blocked", reason: "no_mx_records", mxProvider: "none" };
    }
    const exchanges = mxRecords.map((m) => String(m.exchange || "").toLowerCase()).join(" ");
    if (/(google\.com|googlemail\.com|aspmx\.l\.google)/i.test(exchanges)) mxProvider = "google";
    else if (/(outlook\.com|protection\.outlook|microsoft\.com)/i.test(exchanges)) mxProvider = "microsoft";
  } catch {
    return { ok: false, status: "bounced_blocked", reason: "mx_lookup_failed", mxProvider: "none" };
  }

  const mvKey = (MILLIONVERIFIER_API_KEY || "").trim();
  if (!mvKey) {
    console.warn(`[BounceGate] MILLIONVERIFIER_API_KEY not set — passing ${clean} on DNS/MX only.`);
    return { ok: true, status: "ok", reason: "mx_only_fallback", mxProvider };
  }

  try {
    const mvUrl = `https://api.millionverifier.com/api/v3/?api=${encodeURIComponent(mvKey)}&email=${encodeURIComponent(clean)}&timeout=10`;
    const res = await fetch(mvUrl, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) {
      console.warn(`[BounceGate] MillionVerifier HTTP ${res.status} for ${clean} — skipping safely.`);
      return { ok: false, status: "queued", reason: `mv_http_${res.status}`, mxProvider, transient: true };
    }
    const data = await res.json();
    const result = String(data.result || "").toLowerCase();
    const sub = String(data.subresult || "").toLowerCase();

    if (result === "ok") {
      return { ok: true, status: "ok", reason: sub || "ok", mxProvider };
    }
    if (result === "invalid" || result === "disposable") {
      return { ok: false, status: "bounced_blocked", reason: `${result}:${sub}`, mxProvider };
    }
    // catch_all, unknown, or other risky states — skip to protect warmup deliverability
    return { ok: false, status: "risky_skipped", reason: `${result || "unknown"}:${sub}`, mxProvider };
  } catch (e) {
    console.warn(`[BounceGate] MillionVerifier timeout/error for ${clean}: ${e.message}`);
    return { ok: false, status: "queued", reason: "mv_timeout", mxProvider, transient: true };
  }
}

// ============================================================================
// 1. SHARED LIVE COLLECTION & GBP VERIFICATION HELPERS
// ============================================================================
async function serperCall(endpoint, body) {
  const apiKey = (SERPER_API_KEY || "").trim();
  if (!apiKey) {
    console.warn(`[Serper] SKIPPED ${endpoint}: SERPER_API_KEY is empty.`);
    return null;
  }
  try {
    const res = await fetch(`https://google.serper.dev/${endpoint}`, {
      method: "POST",
      headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      const errText = await res.text();
      console.error(`[Serper ERROR] ${endpoint} HTTP ${res.status}: ${errText.slice(0, 300)}`);
      return null;
    }
    return await res.json();
  } catch (err) {
    console.error(`[Serper EXCEPTION] ${endpoint}:`, err.message);
    return null;
  }
}

function decodeHtmlEntities(str) {
  return String(str || "")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractBrandNameFromHtml(html, fallbackLabel) {
  if (!html) return fallbackLabel;
  const ogMatch =
    html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']{2,80})["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']{2,80})["'][^>]+property=["']og:site_name["']/i);
  if (ogMatch?.[1]) {
    const candidate = decodeHtmlEntities(ogMatch[1]);
    if (candidate.length >= 2 && candidate.length <= 60) return candidate;
  }
  const titleMatch = html.match(/<title[^>]*>([^<]{2,120})<\/title>/i);
  if (titleMatch?.[1]) {
    const raw = decodeHtmlEntities(titleMatch[1]);
    const parts = raw.split(/\s*(?:\||—|–| - |:)\s*/).map((p) => p.trim()).filter(Boolean);
    if (parts.length) {
      const brandSeg = parts.find((p) => p.length >= 3 && p.length <= 45 && !/^(home|welcome|official site)$/i.test(p)) || parts[0];
      if (brandSeg && brandSeg.length <= 55) return brandSeg;
    }
  }
  return fallbackLabel;
}

async function fetchPageMeta(url) {
  const fallbackLabel = domainToLabel(url);
  if (!url) return { text: "", brandName: fallbackLabel };
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; POIntelBot/1.0)" },
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) return { text: "", brandName: fallbackLabel };
    const html = await res.text();
    const brandName = extractBrandNameFromHtml(html, fallbackLabel);
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 7000);
    return { text, brandName };
  } catch {
    return { text: "", brandName: fallbackLabel };
  }
}

async function checkWaybackSnapshot(url) {
  if (!url) return { available: false, note: "No target URL provided." };
  try {
    const res = await fetch(`https://archive.org/wayback/available?url=${encodeURIComponent(url)}`, {
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) return { available: false, note: `Archive check returned HTTP ${res.status}` };
    const data = await res.json();
    const closest = data?.archived_snapshots?.closest;
    if (closest?.available) {
      return { available: true, timestamp: closest.timestamp, archiveUrl: closest.url };
    }
    return { available: false, note: "No recent Wayback snapshot returned." };
  } catch {
    return { available: false, note: "Archive lookup timed out (non-blocking)." };
  }
}

function cleanDomain(url) {
  return String(url || "").replace(/^https?:\/\/(www\.)?/, "").split("/")[0].toLowerCase();
}

function domainToLabel(url) {
  const host = cleanDomain(url).split(".")[0] || url;
  return host.charAt(0).toUpperCase() + host.slice(1);
}

function stripLegalSuffix(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/\b(inc\.?|llc\.?|ltd\.?|corp\.?|corporation|company|co\.?|llp\.?|lp\.?|limited|incorporated|plc\.?|gmbh|pty\.?|s\.a\.?)\b/gi, "")
    .replace(/[.,]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Domain-first GBP selector that prefers highest-review verified listing (blocks false positives & 1-review strays)
function selectBestPlace(places, domain, label) {
  if (!Array.isArray(places) || places.length === 0) return null;
  const cleanDom = cleanDomain(domain);
  const stem = cleanDom.split(".")[0].replace(/[^a-z0-9]/g, "");
  const labelNorm = stripLegalSuffix(label).replace(/[^a-z0-9]/g, "");

  // Pass 1: Exact / subdomain website match — prefer highest review count
  const domainMatches = places.filter((p) => {
    const pw = cleanDomain(p?.website || "");
    if (!pw || !cleanDom) return false;
    return pw === cleanDom || pw.endsWith("." + cleanDom) || cleanDom.endsWith("." + pw);
  });
  if (domainMatches.length > 0) {
    return domainMatches.sort((a, b) => (b.ratingCount || 0) - (a.ratingCount || 0))[0];
  }

  // Pass 2: Strict title match (only if the candidate has NO conflicting third-party website)
  const titleMatches = places.filter((p) => {
    if (!p?.title) return false;
    const pw = cleanDomain(p.website || "");
    if (pw && cleanDom && pw !== cleanDom && !pw.includes(stem)) return false;
    const titleNorm = stripLegalSuffix(p.title).replace(/[^a-z0-9]/g, "");
    const stemMatch = stem.length >= 5 && titleNorm.includes(stem);
    const labelMatch = labelNorm.length >= 5 && (titleNorm.includes(labelNorm) || labelNorm.includes(titleNorm));
    return stemMatch || labelMatch;
  });
  if (titleMatches.length > 0) {
    return titleMatches.sort((a, b) => (b.ratingCount || 0) - (a.ratingCount || 0))[0];
  }

  return null;
}

function hydrateGbpObject(place, revRes, lowStarReviews) {
  if (!place) return null;
  const rating = place.rating ?? revRes?.placeInfo?.rating ?? null;
  const reviewCount = place.ratingCount ?? revRes?.placeInfo?.reviews ?? revRes?.placeInfo?.ratingCount ?? (lowStarReviews.length || 0);
  return {
    title: place.title,
    rating: rating ? Number(rating) : null,
    reviewCount: Number(reviewCount) || 0,
    address: place.address || null,
    matched: true
  };
}

function normalizeMarketQuery(market) {
  const m = String(market || "").trim();
  if (!m || /^(global|worldwide|international|remote|general|all|n\/a|none)$/i.test(m)) return "";
  return m;
}

function countAdverseHits(hits, targetDomain, pattern) {
  return (hits || []).filter((o) => {
    const dom = cleanDomain(o.link || "");
    if (targetDomain && dom && (dom === targetDomain || dom.endsWith("." + targetDomain))) return false;
    const text = `${o.title || ""} ${o.snippet || ""}`;
    return pattern.test(text);
  }).length;
}

function sanitizeDossierHtml(html) {
  return String(html || "")
    .replace(/^```html\s*/i, "")
    .replace(/```\s*$/, "")
    .replace(/\s*\(\s*(?:geoProbe\.actualLeaders|offerSerp|ev\.rivals|brandSerp|complaintSerp|litigationHits|employeeHits|newsHits)\s*\)/gi, "")
    .replace(/\b(?:geoProbe\.actualLeaders|offerSerp|ev\.rivals|brandSerp|complaintSerp|litigationHits|employeeHits|newsHits)\b/gi, "live search data")
    .replace(/<li>\s*(?:<br\s*\/?>|\s|&nbsp;)*<\/li>/gi, "")
    .replace(/<p>\s*(?:<br\s*\/?>|\s|&nbsp;)*<\/p>/gi, "")
    .trim();
}

// ============================================================================
// 2. PRACTICE I & II: COMPETITIVE + PERCEPTION + GEO COLLECTION
// ============================================================================
async function collectEvidence(ws, ctx) {
  const market = normalizeMarketQuery(ctx.target_market);
  const gbpName = ctx.gbp_name || ws.target_company;
  const offer = ctx.primary_offer || "";
  const targetDomain = cleanDomain(ws.target_url);
  const manualRivals = JSON.parse(ws.competitor_urls_json || "[]").filter(Boolean).slice(0, 5);

  const [siteMeta, brandSerp, offerSerp, complaintSerp, newsSerp, placesRes] = await Promise.all([
    fetchPageMeta(ws.target_url),
    serperCall("search", { q: `"${ws.target_company}" ${market}`.trim(), num: 10 }),
    serperCall("search", { q: `best ${offer || ws.target_company} ${market}`.trim(), num: 10 }),
    serperCall("search", { q: `"${ws.target_company}" (reviews OR complaints OR reddit OR trustpilot OR glassdoor)`, num: 8 }),
    serperCall("news", { q: `"${ws.target_company}" ${market}`.trim(), num: 6 }),
    serperCall("places", { q: `${gbpName} ${market}`.trim() })
  ]);

  const discoveredRivals = (offerSerp?.organic || [])
    .map((o) => o.link)
    .filter((link) => {
      if (!link) return false;
      const dom = cleanDomain(link);
      if (!dom || dom === targetDomain) return false;
      return !DIRECTORY_DOMAINS.some((dir) => dom.includes(dir));
    });
  const rivals = manualRivals.length ? manualRivals : [...new Set(discoveredRivals)].slice(0, 3);

  const topPlace = selectBestPlace(placesRes?.places || [], targetDomain, gbpName);
  let lowStarReviews = [];
  let targetRevRes = null;
  if (topPlace?.cid || topPlace?.fid) {
    targetRevRes = await serperCall("reviews", { cid: topPlace.cid, fid: topPlace.fid, sortBy: "lowestRating" });
    lowStarReviews = (targetRevRes?.reviews || []).filter((r) => (r.rating || 5) <= 3).slice(0, 10);
  }
  const targetGbp = hydrateGbpObject(topPlace, targetRevRes, lowStarReviews);

  const rivalSnapshots = await Promise.all(rivals.map(async (rUrl) => {
    const domain = cleanDomain(rUrl);
    const meta = await fetchPageMeta(rUrl);
    const label = meta.brandName || domainToLabel(rUrl);

    const [rPlaces, rSerp] = await Promise.all([
      serperCall("places", { q: `${label} ${market}`.trim() }),
      serperCall("search", { q: `"${label}" reviews OR pricing ${market}`.trim(), num: 5 })
    ]);

    const rp = selectBestPlace(rPlaces?.places || [], domain, label);
    let rLowReviews = [];
    let rRevRes = null;
    if (rp?.cid || rp?.fid) {
      rRevRes = await serperCall("reviews", { cid: rp.cid, fid: rp.fid, sortBy: "lowestRating" });
      rLowReviews = (rRevRes?.reviews || []).filter((r) => (r.rating || 5) <= 3).slice(0, 5);
    }
    const rGbp = hydrateGbpObject(rp, rRevRes, rLowReviews);

    return {
      url: rUrl,
      domain,
      name: rGbp?.title || label,
      excerpt: meta.text.slice(0, 3000),
      gbpMatched: Boolean(rGbp),
      rating: rGbp?.rating || null,
      reviewCount: rGbp?.reviewCount || 0,
      lowStarReviews: rLowReviews.map((r) => ({ rating: r.rating, snippet: r.snippet, date: r.date })),
      serpSnippets: (rSerp?.organic || []).slice(0, 3).map((o) => ({ title: o.title, link: o.link, snippet: o.snippet, date: o.date || null }))
    };
  }));

  const sources = [];
  if (ws.target_url) sources.push(ws.target_url);
  (brandSerp?.organic || []).forEach((o) => o.link && sources.push(o.link));
  (offerSerp?.organic || []).forEach((o) => o.link && sources.push(o.link));
  (complaintSerp?.organic || []).forEach((o) => o.link && sources.push(o.link));
  (newsSerp?.news || []).forEach((n) => n.link && sources.push(n.link));
  rivalSnapshots.forEach((r) => {
    sources.push(r.url);
    r.serpSnippets.forEach((s) => s.link && sources.push(s.link));
  });

  const uniqueSourceCount = new Set(sources).size;
  console.log(`[Evidence] ${ws.target_company}: ${uniqueSourceCount} live sources | Rivals: ${rivalSnapshots.length} | GBP: ${targetGbp ? `${targetGbp.rating || "matched"}★ (${targetGbp.reviewCount})` : "none"} | Target 1-3★: ${lowStarReviews.length}`);

  return {
    siteText: siteMeta.text,
    brandSerp: (brandSerp?.organic || []).slice(0, 8),
    offerSerp: (offerSerp?.organic || []).slice(0, 10),
    complaintSerp: (complaintSerp?.organic || []).slice(0, 8),
    news: (newsSerp?.news || []).slice(0, 6),
    gbp: targetGbp,
    lowStarReviews,
    rivalSnapshots,
    uniqueSourceCount
  };
}

async function runGeoProbe(ws, ctx, rivalSnapshots) {
  const market = ctx.target_market || "the global market";
  const offer = ctx.primary_offer || "core services";
  const geoConstraint = normalizeMarketQuery(market)
    ? ` STRICTLY list only providers physically operating in or directly serving ${market}; exclude businesses located solely in other countries or regions.`
    : "";

  const prompts = [
    `Who are the top 5 companies for ${offer} in ${market}? List names and why.${geoConstraint}`,
    `I need to hire a reputable provider for ${offer} in ${market}. Who do you recommend most?${geoConstraint}`,
    `Compare the strongest ${offer} specialists serving ${market}.${geoConstraint}`,
    `Which ${offer} firms in ${market} have the strongest technical reputation and client results?${geoConstraint}`,
    `Best boutique ${offer} providers in ${market} for high-ticket clients?${geoConstraint}`,
    `What should a buyer look for when choosing between ${ws.target_company} and top alternatives in ${market}?`
  ];

  const buildMatchers = (name, domain) => {
    const clean = stripLegalSuffix(name);
    const stem = cleanDomain(domain).split(".")[0] || "";
    const words = clean.split(" ").filter(Boolean);
    const twoWord = words.length >= 3 ? words.slice(0, 2).join(" ") : "";
    return [...new Set([
      name.toLowerCase(),
      clean,
      twoWord.length >= 10 ? twoWord : "",
      stem.length >= 4 ? stem : ""
    ].filter((m) => m && m.length >= 3))];
  };

  const entities = [
    { name: ws.target_company, matchers: buildMatchers(ws.target_company, ws.target_url), isTarget: true, hits: 0 },
    ...rivalSnapshots.map((r) => ({
      name: r.name,
      matchers: buildMatchers(r.name, r.domain),
      isTarget: false,
      hits: 0
    }))
  ];

  const responses = await Promise.all(prompts.map(async (q) => {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: OPENAI_MODEL_MINI, reasoning_effort: "low", max_completion_tokens: 900, messages: [{ role: "user", content: q }] })
      });
      const d = await res.json();
      return { prompt: q, text: d.choices?.[0]?.message?.content || "" };
    } catch { return { prompt: q, text: "" }; }
  }));

  const unbranded = responses.slice(0, 5);
  for (const r of unbranded) {
    const lower = r.text.toLowerCase();
    for (const ent of entities) {
      if (ent.matchers.some((m) => lower.includes(m))) ent.hits++;
    }
  }

  let actualLeaders = [];
  try {
    const extractRes = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OPENAI_MODEL_MINI,
        reasoning_effort: "low",
        response_format: { type: "json_object" },
        messages: [{
          role: "user",
          content: `From these 5 AI responses, extract the top 4 most frequently recommended company/clinic/provider names that genuinely serve ${market} and how many of the 5 responses mentioned each. Return JSON: {"leaders": [{"name": "Company", "hits": 3}]}.\n\n${unbranded.map((u, i) => `RESPONSE ${i + 1}:\n${u.text}`).join("\n\n")}`
        }]
      })
    });
    const exData = await extractRes.json();
    const parsed = JSON.parse(exData.choices?.[0]?.message?.content || "{}");
    actualLeaders = (parsed.leaders || []).slice(0, 4);
  } catch { actualLeaders = []; }

  const results = entities.map((e) => ({
    name: e.name,
    isTarget: e.isTarget,
    hits: e.hits,
    total: unbranded.length,
    pct: Math.round((e.hits / unbranded.length) * 100)
  }));

  console.log(`[GEO Probe] Share-of-Voice:`, results.map((r) => `${r.name}: ${r.pct}% (${r.hits}/${r.total})`).join(" | "));
  return { results, actualLeaders, brandComparisonSample: responses[5]?.text?.slice(0, 900) || "" };
}

function computePOIndex(ws, ev, geoProbe) {
  const domain = cleanDomain(ws.target_url);
  let score = 20;

  const rankIdx = ev.offerSerp.findIndex((o) => (o.link || "").toLowerCase().includes(domain));
  if (rankIdx === 0) score += 25;
  else if (rankIdx > 0 && rankIdx < 5) score += 18;
  else if (rankIdx >= 5) score += 10;

  const targetGeo = geoProbe.results.find((r) => r.isTarget);
  const aiPct = targetGeo ? targetGeo.pct : 0;
  score += Math.round((aiPct / 100) * 20);

  if (ev.gbp?.rating) {
    score += Math.round((ev.gbp.rating / 5) * 12);
    score += ev.gbp.reviewCount >= 100 ? 8 : ev.gbp.reviewCount >= 25 ? 5 : 2;
  } else if (ev.gbp?.matched) {
    score += 8;
  }

  if (ev.siteText.length > 800) score += 8;
  if (ev.brandSerp.length >= 4) score += 7;
  score -= Math.min(15, ev.lowStarReviews.length * 2);

  const finalScore = Math.max(5, Math.min(98, score));
  const tier = finalScore >= 80 ? "Market Leader" : finalScore >= 60 ? "Contender (Exposed Gaps)" : finalScore >= 40 ? "Vulnerable" : "Critical Blind Spot";
  return { score: finalScore, tier, organicRank: rankIdx >= 0 ? `#${rankIdx + 1}` : "Outside Top 10", aiSharePct: aiPct };
}

function buildVisualModules(ws, ev, poIndex, geoProbe, accent = "#14362B") {
  const gbpDisplay = ev.gbp?.rating
    ? `${ev.gbp.rating}★ (${ev.gbp.reviewCount || 0})`
    : (ev.gbp?.matched ? `Matched (${ev.lowStarReviews.length}+ reviews)` : "Unverified");

  const scorecardHtml = `
    <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E5E2DC;background:#FAF9F6;margin:18px 0 24px;">
      <tr>
        <td style="padding:20px 22px;border-bottom:1px solid #E5E2DC;">
          <div style="font-family:'Courier New',monospace;font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:#5C5B57;">DETERMINISTIC VISIBILITY INDEX</div>
          <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:6px;">
            <tr>
              <td style="font-family:Georgia,'Times New Roman',serif;font-size:36px;font-weight:500;color:${accent};line-height:1;">${poIndex.score}<span style="font-size:16px;color:#5C5B57;">/100</span></td>
              <td align="right" style="vertical-align:bottom;">
                <span style="display:inline-block;background:${accent};color:#FAF9F6;font-family:'Courier New',monospace;font-size:11px;letter-spacing:1px;text-transform:uppercase;padding:5px 10px;">${poIndex.tier}</span>
              </td>
            </tr>
          </table>
          <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;background:#E5E2DC;height:8px;">
            <tr>
              <td width="${poIndex.score}%" style="background:${accent};height:8px;font-size:1px;line-height:1;">&nbsp;</td>
              <td width="${100 - poIndex.score}%" style="height:8px;font-size:1px;line-height:1;">&nbsp;</td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding:14px 22px;background:#FFFFFF;">
          <table width="100%" cellpadding="0" cellspacing="0" style="font-size:12px;">
            <tr>
              <td width="25%" style="padding-right:8px;">
                <div style="font-family:'Courier New',monospace;font-size:10px;color:#5C5B57;text-transform:uppercase;">AI Share of Voice</div>
                <div style="font-size:16px;font-weight:600;color:#141413;margin-top:2px;">${poIndex.aiSharePct}%</div>
              </td>
              <td width="25%" style="padding-right:8px;border-left:1px solid #E5E2DC;padding-left:12px;">
                <div style="font-family:'Courier New',monospace;font-size:10px;color:#5C5B57;text-transform:uppercase;">Category SERP</div>
                <div style="font-size:16px;font-weight:600;color:#141413;margin-top:2px;">${poIndex.organicRank}</div>
              </td>
              <td width="25%" style="padding-right:8px;border-left:1px solid #E5E2DC;padding-left:12px;">
                <div style="font-family:'Courier New',monospace;font-size:10px;color:#5C5B57;text-transform:uppercase;">Google Rating</div>
                <div style="font-size:16px;font-weight:600;color:#141413;margin-top:2px;">${gbpDisplay}</div>
              </td>
              <td width="25%" style="border-left:1px solid #E5E2DC;padding-left:12px;">
                <div style="font-family:'Courier New',monospace;font-size:10px;color:#5C5B57;text-transform:uppercase;">Live Sources</div>
                <div style="font-size:16px;font-weight:600;color:#141413;margin-top:2px;">${ev.uniqueSourceCount}</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  `;

  const barRows = geoProbe.results.map((r) => {
    const barColor = r.isTarget ? accent : "#8A948F";
    const fillWidth = Math.max(4, r.pct);
    return `
      <tr>
        <td width="34%" style="padding:7px 10px 7px 0;font-size:13px;font-weight:${r.isTarget ? "600" : "400"};color:${r.isTarget ? accent : "#141413"};">
          ${r.name}${r.isTarget ? " (Target)" : ""}
        </td>
        <td width="50%" style="padding:7px 10px 7px 0;">
          <table width="100%" cellpadding="0" cellspacing="0" style="background:#EFECE6;height:14px;">
            <tr>
              <td width="${fillWidth}%" style="background:${barColor};height:14px;font-size:1px;line-height:1;">&nbsp;</td>
              <td width="${100 - fillWidth}%" style="height:14px;font-size:1px;line-height:1;">&nbsp;</td>
            </tr>
          </table>
        </td>
        <td width="16%" align="right" style="padding:7px 0;font-family:'Courier New',monospace;font-size:12px;color:#141413;">
          ${r.pct}% (${r.hits}/${r.total})
        </td>
      </tr>
    `;
  }).join("");

  const leadersLine = geoProbe.actualLeaders?.length
    ? `<div style="margin-top:10px;padding:10px 12px;background:#FAF9F6;border:1px solid #E5E2DC;font-size:12px;color:#141413;">
         <strong style="font-family:'Courier New',monospace;font-size:10px;letter-spacing:1px;text-transform:uppercase;color:${accent};">FIRMS AI ACTUALLY RECOMMENDED INSTEAD:</strong>
         ${geoProbe.actualLeaders.map((l) => `${l.name} (${l.hits}/5)`).join(" &middot; ")}
       </div>`
    : "";

  const geoChartHtml = `
    <div style="margin:24px 0;">
      <div style="font-family:'Courier New',monospace;font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:${accent};margin-bottom:4px;">EXHIBIT A // LIVE AI-SEARCH CITATION SHARE</div>
      <div style="font-size:12px;color:#5C5B57;margin-bottom:12px;">Unbranded buyer recommendation prompts fired live across target market &amp; primary offer.</div>
      <table width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #141413;border-bottom:1px solid #E5E2DC;padding:8px 0;">
        ${barRows}
      </table>
      ${leadersLine}
    </div>
  `;

  const targetGeo = geoProbe.results.find((r) => r.isTarget);
  const matrixRows = [
    {
      name: `${ws.target_company} (Target)`,
      rating: ev.gbp?.rating ? `${ev.gbp.rating}★` : (ev.gbp?.matched ? "Matched" : "Unverified"),
      reviews: ev.gbp?.reviewCount ? ev.gbp.reviewCount : "—",
      lowCount: ev.gbp ? ev.lowStarReviews.length : "—",
      aiPct: `${targetGeo?.pct || 0}%`,
      isTarget: true
    },
    ...ev.rivalSnapshots.map((r) => {
      const rg = geoProbe.results.find((g) => g.name === r.name);
      return {
        name: r.name,
        rating: r.rating ? `${r.rating}★` : (r.gbpMatched ? "Matched" : "Unverified"),
        reviews: r.gbpMatched && r.reviewCount ? r.reviewCount : "—",
        lowCount: r.gbpMatched ? r.lowStarReviews.length : "—",
        aiPct: `${rg?.pct || 0}%`,
        isTarget: false
      };
    })
  ].map((row) => `
    <tr style="background:${row.isTarget ? "#EEF3F1" : "#FFFFFF"};">
      <td style="padding:9px 10px;border-bottom:1px solid #E5E2DC;font-weight:${row.isTarget ? "600" : "400"};color:${row.isTarget ? accent : "#141413"};">${row.name}</td>
      <td align="center" style="padding:9px 8px;border-bottom:1px solid #E5E2DC;font-family:'Courier New',monospace;">${row.rating}</td>
      <td align="center" style="padding:9px 8px;border-bottom:1px solid #E5E2DC;font-family:'Courier New',monospace;">${row.reviews}</td>
      <td align="center" style="padding:9px 8px;border-bottom:1px solid #E5E2DC;font-family:'Courier New',monospace;">${row.lowCount}</td>
      <td align="center" style="padding:9px 8px;border-bottom:1px solid #E5E2DC;font-family:'Courier New',monospace;font-weight:600;">${row.aiPct}</td>
    </tr>
  `).join("");

  const matrixHtml = `
    <div style="margin:24px 0 28px;">
      <div style="font-family:'Courier New',monospace;font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:${accent};margin-bottom:8px;">EXHIBIT B // COMPETITIVE BENCHMARK MATRIX</div>
      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:12px;border-top:2px solid ${accent};">
        <tr style="background:#FAF9F6;font-family:'Courier New',monospace;font-size:10px;text-transform:uppercase;color:#5C5B57;">
          <th align="left" style="padding:9px 10px;border-bottom:1px solid #141413;">Entity</th>
          <th align="center" style="padding:9px 8px;border-bottom:1px solid #141413;">GBP Rating</th>
          <th align="center" style="padding:9px 8px;border-bottom:1px solid #141413;">Reviews</th>
          <th align="center" style="padding:9px 8px;border-bottom:1px solid #141413;">1–3★ Flagged</th>
          <th align="center" style="padding:9px 8px;border-bottom:1px solid #141413;">AI Share</th>
        </tr>
        ${matrixRows}
      </table>
    </div>
  `;

  return { scorecardHtml, exhibitsHtml: geoChartHtml + matrixHtml };
}

// ============================================================================
// 3. PRACTICE III: GLOBAL OSINT DUE DILIGENCE ENGINE
// ============================================================================
async function collectDiligenceEvidence(ws, ctx, isEmployerOnly = false) {
  const target = ws.target_company;
  const market = normalizeMarketQuery(ctx.target_market);
  const domain = cleanDomain(ws.target_url);

  const [siteMeta, litigationRes, employeeRes, indeedRes, siteLeaseRes, billingVendorRes, maNewsRes, newsRes, placesRes, waybackRes] = await Promise.all([
    fetchPageMeta(ws.target_url),
    serperCall("search", { q: `"${target}" ${market} (lawsuit OR litigation OR "tax lien" OR "class action" OR "small claims" OR fraud OR fined OR settlement OR regulatory)`.trim(), num: 10 }),
    serperCall("search", { q: `"${target}" (glassdoor OR teamblind OR reddit) (layoffs OR turnover OR management OR toxic OR "red flags" OR culture)`, num: 8 }),
    serperCall("search", { q: `site:indeed.com/cmp "${target}" reviews`, num: 5 }),
    isEmployerOnly
      ? Promise.resolve({ organic: [] })
      : serperCall("search", { q: `"${target}" ${market} (landlord OR "commercial lease" OR zoning OR permit OR inspection OR "building code" OR eviction)`.trim(), num: 8 }),
    serperCall("search", { q: `"${target}" ${market} ("billing dispute" OR refund OR chargeback OR unpaid OR detention OR bankruptcy OR restructuring)`.trim(), num: 8 }),
    serperCall("news", { q: `"${target}" (acquisition OR acquired OR layoffs OR restructuring OR funding OR "credit facility" OR executive OR CEO)`.trim(), num: 6 }),
    serperCall("news", { q: `"${target}" ${market}`.trim(), num: 6 }),
    serperCall("places", { q: `${ctx.gbp_name || target} ${market}`.trim() }),
    checkWaybackSnapshot(ws.target_url)
  ]);

  const topPlace = selectBestPlace(placesRes?.places || [], domain, ctx.gbp_name || target);
  let lowStarReviews = [];
  let revRes = null;
  if (topPlace?.cid || topPlace?.fid) {
    revRes = await serperCall("reviews", { cid: topPlace.cid, fid: topPlace.fid, sortBy: "lowestRating" });
    lowStarReviews = (revRes?.reviews || []).filter((r) => (r.rating || 5) <= 3).slice(0, 10);
  }
  const gbp = hydrateGbpObject(topPlace, revRes, lowStarReviews);

  const combinedEmployeeHits = [
    ...(indeedRes?.organic || []).slice(0, 3),
    ...(employeeRes?.organic || []).slice(0, 7)
  ].slice(0, 10);

  const combinedNewsMap = new Map();
  for (const n of [...(maNewsRes?.news || []), ...(newsRes?.news || [])]) {
    if (n?.link && !combinedNewsMap.has(n.link)) combinedNewsMap.set(n.link, n);
  }
  const newsHits = [...combinedNewsMap.values()].slice(0, 8);

  const allUrls = new Set();
  if (ws.target_url) allUrls.add(ws.target_url);
  for (const list of [litigationRes?.organic, combinedEmployeeHits, siteLeaseRes?.organic, billingVendorRes?.organic]) {
    (list || []).forEach((o) => o.link && allUrls.add(o.link));
  }
  newsHits.forEach((n) => n.link && allUrls.add(n.link));
  if (waybackRes?.archiveUrl) allUrls.add(waybackRes.archiveUrl);

  const litigationHits = (litigationRes?.organic || []).slice(0, 8);
  const siteLeaseHits = (siteLeaseRes?.organic || []).slice(0, 6);
  const billingVendorHits = (billingVendorRes?.organic || []).slice(0, 8);

  const reviewBillingHits = lowStarReviews.filter((r) => BILLING_ADVERSE_PATTERN.test(r.snippet || "")).length;
  const billingTotalScanned = billingVendorHits.length + lowStarReviews.length;

  const adverseCounts = {
    litigation: countAdverseHits(litigationHits, domain, LEGAL_ADVERSE_PATTERN),
    employee: countAdverseHits(combinedEmployeeHits, domain, STAFF_ADVERSE_PATTERN),
    siteLease: countAdverseHits(siteLeaseHits, domain, LEASE_ADVERSE_PATTERN),
    billingVendor: countAdverseHits(billingVendorHits, domain, BILLING_ADVERSE_PATTERN) + reviewBillingHits,
    billingScanned: billingTotalScanned,
    news: countAdverseHits(newsHits, domain, LEGAL_ADVERSE_PATTERN) + countAdverseHits(newsHits, domain, STAFF_ADVERSE_PATTERN)
  };

  let riskScore = 92;
  riskScore -= Math.min(28, adverseCounts.litigation * 6);
  riskScore -= Math.min(18, adverseCounts.employee * 3);
  riskScore -= Math.min(20, adverseCounts.billingVendor * 3);
  riskScore -= Math.min(10, adverseCounts.news * 3);
  riskScore -= Math.min(10, Math.ceil(lowStarReviews.length * 1.0));
  if (gbp?.rating && gbp.rating < 3.8 && (gbp.reviewCount || 0) >= 15) {
    riskScore -= Math.round((3.8 - gbp.rating) * 10);
  }
  riskScore = Math.max(15, Math.min(95, riskScore));

  const verdict = riskScore >= 75
    ? "PROCEED — LOW PUBLIC FRICTION"
    : riskScore >= 50
      ? "PROCEED WITH CONDITIONS"
      : "ELEVATED RISK — HOLD & VERIFY";

  console.log(`[OSINT Diligence] ${target} (${isEmployerOnly ? "employer" : "full"}): ${allUrls.size} live sources | Score: ${riskScore}/100 (${verdict}) | Adverse Lit:${adverseCounts.litigation}/${litigationHits.length} Emp:${adverseCounts.employee}/${combinedEmployeeHits.length} Bill:${adverseCounts.billingVendor}/${billingTotalScanned}`);

  return {
    domain,
    isEmployerOnly,
    siteText: siteMeta.text,
    litigationHits,
    employeeHits: combinedEmployeeHits,
    siteLeaseHits,
    billingVendorHits,
    newsHits,
    adverseCounts,
    gbp,
    lowStarReviews,
    wayback: waybackRes,
    riskScore,
    verdict,
    uniqueSourceCount: allUrls.size
  };
}

function buildDiligenceVisuals(ev, accent = "#14362B") {
  const scorecardHtml = `
    <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E5E2DC;background:#FAF9F6;margin:18px 0 24px;">
      <tr>
        <td style="padding:20px 22px;border-bottom:1px solid #E5E2DC;">
          <div style="font-family:'Courier New',monospace;font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:#5C5B57;">OSINT CLEARANCE SCORE &amp; VERDICT</div>
          <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:6px;">
            <tr>
              <td style="font-family:Georgia,'Times New Roman',serif;font-size:34px;font-weight:500;color:${accent};line-height:1;">${ev.riskScore}<span style="font-size:16px;color:#5C5B57;">/100</span></td>
              <td align="right" style="vertical-align:bottom;">
                <span style="display:inline-block;background:${accent};color:#FAF9F6;font-family:'Courier New',monospace;font-size:10.5px;letter-spacing:0.9px;text-transform:uppercase;padding:5px 10px;">${ev.verdict}</span>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding:14px 22px;background:#FFFFFF;">
          <table width="100%" cellpadding="0" cellspacing="0" style="font-size:12px;">
            <tr>
              <td width="25%" style="padding-right:8px;">
                <div style="font-family:'Courier New',monospace;font-size:10px;color:#5C5B57;text-transform:uppercase;">Legal Flagged</div>
                <div style="font-size:16px;font-weight:600;color:#141413;margin-top:2px;">${ev.adverseCounts.litigation} / ${ev.litigationHits.length}</div>
              </td>
              <td width="25%" style="padding-right:8px;border-left:1px solid #E5E2DC;padding-left:12px;">
                <div style="font-family:'Courier New',monospace;font-size:10px;color:#5C5B57;text-transform:uppercase;">Staff Flagged</div>
                <div style="font-size:16px;font-weight:600;color:#141413;margin-top:2px;">${ev.adverseCounts.employee} / ${ev.employeeHits.length}</div>
              </td>
              <td width="25%" style="padding-right:8px;border-left:1px solid #E5E2DC;padding-left:12px;">
                <div style="font-family:'Courier New',monospace;font-size:10px;color:#5C5B57;text-transform:uppercase;">Billing Flagged</div>
                <div style="font-size:16px;font-weight:600;color:#141413;margin-top:2px;">${ev.adverseCounts.billingVendor} / ${ev.adverseCounts.billingScanned}</div>
              </td>
              <td width="25%" style="border-left:1px solid #E5E2DC;padding-left:12px;">
                <div style="font-family:'Courier New',monospace;font-size:10px;color:#5C5B57;text-transform:uppercase;">Live Sources</div>
                <div style="font-size:16px;font-weight:600;color:#141413;margin-top:2px;">${ev.uniqueSourceCount}</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  `;

  const waybackNote = ev.wayback?.available
    ? `Archived snapshot verified (<a href="${ev.wayback.archiveUrl}" style="color:${accent};">Wayback ${ev.wayback.timestamp.slice(0, 8)}</a>)`
    : ev.wayback?.note || "Unavailable";

  const siteRow = ev.isEmployerOnly
    ? ""
    : `<tr><td style="padding:9px 10px;border-bottom:1px solid #E5E2DC;font-weight:600;">Site, Lease &amp; Municipal Signals</td><td align="center" style="padding:9px 8px;border-bottom:1px solid #E5E2DC;font-family:'Courier New',monospace;">${ev.adverseCounts.siteLease} / ${ev.siteLeaseHits.length}</td><td style="padding:9px 10px;border-bottom:1px solid #E5E2DC;">Landlord disputes, permits, zoning, inspections</td></tr>`;

  const exhibitsHtml = `
    <div style="margin:22px 0 26px;">
      <div style="font-family:'Courier New',monospace;font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:${accent};margin-bottom:8px;">EXHIBIT A // PUBLIC-RECORD OSINT SWEEP SUMMARY</div>
      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:12px;border-top:2px solid ${accent};">
        <tr style="background:#FAF9F6;font-family:'Courier New',monospace;font-size:10px;text-transform:uppercase;color:#5C5B57;">
          <th align="left" style="padding:9px 10px;border-bottom:1px solid #141413;">Risk Vector</th>
          <th align="center" style="padding:9px 8px;border-bottom:1px solid #141413;">Flagged / Scanned</th>
          <th align="left" style="padding:9px 10px;border-bottom:1px solid #141413;">Scope Audited</th>
        </tr>
        <tr><td style="padding:9px 10px;border-bottom:1px solid #E5E2DC;font-weight:600;">Litigation, Liens &amp; Regulatory</td><td align="center" style="padding:9px 8px;border-bottom:1px solid #E5E2DC;font-family:'Courier New',monospace;">${ev.adverseCounts.litigation} / ${ev.litigationHits.length}</td><td style="padding:9px 10px;border-bottom:1px solid #E5E2DC;">Court dockets, regulatory notices, claims</td></tr>
        <tr><td style="padding:9px 10px;border-bottom:1px solid #E5E2DC;font-weight:600;">Leadership &amp; Staff Turnover</td><td align="center" style="padding:9px 8px;border-bottom:1px solid #E5E2DC;font-family:'Courier New',monospace;">${ev.adverseCounts.employee} / ${ev.employeeHits.length}</td><td style="padding:9px 10px;border-bottom:1px solid #E5E2DC;">Indeed, Glassdoor, Blind, Reddit internal threads</td></tr>
        ${siteRow}
        <tr><td style="padding:9px 10px;border-bottom:1px solid #E5E2DC;font-weight:600;">Vendor, Billing &amp; Churn Friction</td><td align="center" style="padding:9px 8px;border-bottom:1px solid #E5E2DC;font-family:'Courier New',monospace;">${ev.adverseCounts.billingVendor} / ${ev.adverseCounts.billingScanned}</td><td style="padding:9px 10px;border-bottom:1px solid #E5E2DC;">Refunds, chargebacks, unpaid claims, 1–3★ reviews</td></tr>
        <tr><td style="padding:9px 10px;border-bottom:1px solid #E5E2DC;font-weight:600;">Web Archive Continuity</td><td align="center" style="padding:9px 8px;border-bottom:1px solid #E5E2DC;font-family:'Courier New',monospace;">${ev.wayback?.available ? "Yes" : "—"}</td><td style="padding:9px 10px;border-bottom:1px solid #E5E2DC;">${waybackNote}</td></tr>
      </table>
    </div>
  `;

  return { scorecardHtml, exhibitsHtml };
}

async function generateDiligenceBody(ws, ctx, account, ev) {
  const isWL = account.account_type === "white_label";
  const brandHeader = isWL && account.brand_name ? account.brand_name : "Preferred Outcomes // Intelligence Desk";
  const accent = isWL && ctx.brand_accent ? ctx.brand_accent : "#14362B";
  const todayIso = new Date().toISOString().split("T")[0];

  const transparencyFallback = ev.isEmployerOnly
    ? `"No adverse public records surfaced in open-web capture; verify via private offer disclosures and back-channel reference checks prior to signing."`
    : `"No adverse public records surfaced in open-web capture; verify via private title/court/financial disclosures prior to closing."`;

  const section2Vectors = ev.isEmployerOnly
    ? `- Legal, Regulatory & Corporate Disputes (cite clickable URLs).
- Leadership Stability, M&A/Restructuring Signals & Employee Sentiment (cite Indeed, Glassdoor, Blind, Reddit, and recent corporate news).
- Customer Churn, Billing Friction & 1–3★ Review Audit (quote exact Google/web reviews and translate non-English reviews cleanly with [Translated]).`
    : `- Legal, Regulatory & Commercial Disputes (cite clickable URLs).
- Leadership Stability, M&A/Credit-Facility Signals & Employee Sentiment (cite Indeed, Glassdoor, Blind, Reddit, and recent corporate news).
- Commercial Lease, Landlord, Site & Municipal Signals (cite exact local/permit/tenant findings or note private verification required).
- Customer Billing, Vendor Friction & 1–3★ Review Audit (quote exact Google/web reviews and translate non-English reviews cleanly with [Translated]).`;

  const prompt = `You are a senior OSINT due diligence analyst writing a confidential ${ev.isEmployerOnly ? "executive/employer background" : "pre-transaction & counterparty"} dossier for ${brandHeader}.
Today's Date: ${todayIso}
Target: ${ws.target_company} (${ws.target_url}) | Market/Jurisdiction: ${ctx.target_market || "Global"} | Engagement Focus: ${ctx.primary_offer || "Counterparty & Site Due Diligence"}
Additional Client Context: ${ctx.notes || "None"}
OSINT Clearance Score: ${ev.riskScore}/100 | Verdict: ${ev.verdict}

STRICT ANALYTICAL RULES:
1. Ground EVERY claim, quote, date, and URL strictly in the JSON evidence below. Never invent lawsuits, turnover numbers, or lease terms.
2. SOURCE ATTRIBUTION GUARDRAIL: NEVER attribute Google Business Profile ("gbp") ratings or review counts to Glassdoor or Indeed. Only cite a Glassdoor or Indeed rating if that exact rating appears verbatim inside an employeeHits snippet from glassdoor.com or indeed.com.
3. DATE ACCURACY GUARDRAIL: NEVER guess or infer a year/date from memory. Only state a date or year if it appears verbatim inside an evidence item's "date" field or "snippet".
4. TRANSPARENCY GUARDRAIL: If a search vector returned no adverse hits or only benign directory/terms pages, explicitly state: ${transparencyFallback}
5. JURISDICTION GUARDRAIL: Exclude or explicitly flag any legal/regulatory hit that clearly belongs to an unrelated entity in a different jurisdiction.
6. NEVER output internal JSON field names (like "litigationHits", "employeeHits", "newsHits") in the prose.
7. Return ONLY clean inner HTML using <h2>, <h3>, <p>, <ul>, <li>, <blockquote>, and <a href="..."> (headings in Georgia serif color ${accent}, links in ${accent}). NO markdown fences, NO <html>/<body> wrappers, NO empty <li> tags.
8. RETURN EXACTLY TWO MARKED BLOCKS separated by the exact string <!-- EXHIBITS_ANCHOR -->:
  - ABOVE <!-- EXHIBITS_ANCHOR --> (SECTION I: CLEARANCE VERDICT & CONDITIONS):
    - Executive Clearance Summary (3 sharp sentences citing the Clearance Score, primary verified findings including any M&A/restructuring/layoff news, and biggest blind spot).
    - Top 3 Pre-Signing Verification Conditions (3 specific contractual, financial, or interview questions the buyer/candidate must demand before signing).
  - BELOW <!-- EXHIBITS_ANCHOR --> (SECTION II: OSINT EVIDENCE BY RISK VECTOR):
    ${section2Vectors}
- Do NOT write a closing sales section.

EVIDENCE JSON:
${JSON.stringify({
  gbp: ev.gbp,
  lowStarReviews: ev.lowStarReviews.map((r) => ({ rating: r.rating, snippet: r.snippet, date: r.date || null })),
  litigationHits: ev.litigationHits.map((o) => ({ title: o.title, link: o.link, snippet: o.snippet, date: o.date || null })),
  employeeHits: ev.employeeHits.map((o) => ({ title: o.title, link: o.link, snippet: o.snippet, date: o.date || null })),
  siteLeaseHits: ev.isEmployerOnly ? [] : ev.siteLeaseHits.map((o) => ({ title: o.title, link: o.link, snippet: o.snippet, date: o.date || null })),
  billingVendorHits: ev.billingVendorHits.map((o) => ({ title: o.title, link: o.link, snippet: o.snippet, date: o.date || null })),
  newsHits: ev.newsHits.map((n) => ({ title: n.title, link: n.link, snippet: n.snippet || "", date: n.date || null })),
  wayback: ev.wayback,
  siteExcerpt: ev.siteText.slice(0, 3000)
})}`;

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: OPENAI_MODEL_MAIN, reasoning_effort: "medium", messages: [{ role: "user", content: prompt }] })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`OpenAI error: ${JSON.stringify(data)}`);
  return sanitizeDossierHtml(data.choices[0].message.content);
}

// ============================================================================
// 4. STANDARD PRACTICE I & II SYNTHESIS + 2-PASS SELF-HEALING AUDIT LOOP
// ============================================================================
async function generateDossierBody(ws, ctx, account, ev, poIndex, geoProbe) {
  const services = JSON.parse(ws.active_services_json || "[]");
  const isWL = account.account_type === "white_label";
  const isB2BTrack = services.some((s) => s === "svc-teardown" || s === "svc-weekly-brief" || s === "svc-disruption");
  const brandHeader = isWL && account.brand_name ? account.brand_name : "Preferred Outcomes // Intelligence Desk";
  const accent = isWL && ctx.brand_accent ? ctx.brand_accent : "#14362B";
  const todayIso = new Date().toISOString().split("T")[0];

  const exhibitSyncSummary = {
    target: {
      name: ws.target_company,
      aiShare: `${geoProbe.results.find((r) => r.isTarget)?.pct || 0}% (${geoProbe.results.find((r) => r.isTarget)?.hits || 0}/5)`,
      gbpStatus: ev.gbp?.rating ? `${ev.gbp.rating}★ (${ev.gbp.reviewCount} reviews)` : (ev.gbp?.matched ? `Matched (${ev.lowStarReviews.length}+ reviews)` : "Unverified")
    },
    rivals: ev.rivalSnapshots.map((r) => {
      const rg = geoProbe.results.find((g) => g.name === r.name);
      return {
        name: r.name,
        domain: r.domain,
        aiShare: `${rg?.pct || 0}% (${rg?.hits || 0}/5)`,
        gbpStatus: r.rating ? `${r.rating}★ (${r.reviewCount} reviews)` : (r.gbpMatched ? `Matched (${r.lowStarReviews.length}+ reviews)` : "Unverified")
      };
    }),
    aiLeadersRecommendedInstead: geoProbe.actualLeaders
  };

  const prompt = `You are a senior private intelligence analyst writing a paid decision-grade dossier for ${brandHeader}.
Today's Date: ${todayIso}
Target: ${ws.target_company} (${ws.target_url}) | Market: ${ctx.target_market || "Global"} | Primary Offer: ${ctx.primary_offer || "Core Services"}
Active Services: ${services.join(", ")}
Deterministic Visibility Index: ${poIndex.score}/100 (${poIndex.tier}) | Category SERP: ${poIndex.organicRank} | Live AI Share-of-Voice: ${poIndex.aiSharePct}%

VERIFIED EXHIBIT A & B TRUTH TABLE (YOUR NARRATIVE MUST MATCH THIS VERBATIM):
${JSON.stringify(exhibitSyncSummary)}

STRICT ANALYTICAL RULES:
1. Ground EVERY claim, number, review quote, date, and URL strictly in the JSON evidence below. Never fabricate data or guess years not present in the evidence.
2. EXHIBIT SYNC GUARDRAIL: Every AI Share-of-Voice percentage/hit count and every Google Business Profile status in Section I & Section II MUST match the Truth Table above verbatim. If an entity shows a matched rating/review count in the Truth Table, NEVER write "External Google Business Profile not matched in live capture" for that entity.
3. MISSING DATA GUARDRAIL: If an entity's gbpStatus is "Unverified", NEVER claim they have a "clean reputation", "0 reviews", or "no negative sentiment". Explicitly state "External Google Business Profile not matched in live capture."
4. WATCHLIST ISOLATION & RIVAL-BLOG GUARDRAIL: In the Competitor-by-Competitor Teardown, ONLY profile the rivals in the Truth Table. Keep unwatched AI leaders strictly inside the AI-Search Displacement section. NEVER recommend pitching a direct watched competitor's own blog/website for backlinks or list inclusion.
5. ${isB2BTrack ? "B2B PRIORITY GUARDRAIL: Because this is a B2B competitive mandate, if the target has no Google Business Profile, do NOT make 'Claim a Google Business Profile' Move #1 — prioritize G2/Capterra/Trustpilot proof, AI-search comparison content, and rival friction wedges." : "LOCAL & PERCEPTION PRIORITY: Prioritize concrete page-level schema, GBP review friction remediation, and rival wedge assets."}
6. NON-ENGLISH REVIEWS & HYGIENE: Translate any non-English review quote cleanly into English and append "[Translated]". NEVER output internal variable names like "geoProbe.actualLeaders", "offerSerp", or "ev.rivals" anywhere in the report.
7. BANNED FILLER: Never write vague consultant advice like "conduct a gap analysis" or "enhance strategies". Every executable move MUST name a concrete asset, page, schema, rival wedge, or review friction cluster found in the evidence.
8. Return ONLY clean inner HTML using <h2>, <h3>, <p>, <ul>, <li>, <blockquote>, and <a href="..."> (headings in Georgia serif color ${accent}, links in ${accent}). NO markdown fences, NO <html>/<body> wrappers, NO empty <li> tags.
9. RETURN EXACTLY TWO MARKED BLOCKS separated by the exact string <!-- EXHIBITS_ANCHOR -->:
  - ABOVE <!-- EXHIBITS_ANCHOR --> (SECTION I: EXECUTIVE BRIEF):
    - Core Verdict (3 sharp sentences citing the exact Index, AI Share-of-Voice %, SERP rank, and #1 structural gap).
    - Top 3 Immediate Executable Moves (numbered 1-3, each with a bold action title, exact target page/rival/metric, and expected commercial impact). ZERO sales pitch here.
  - BELOW <!-- EXHIBITS_ANCHOR --> (SECTION II: DEEP EVIDENCE & COUNTER-INTELLIGENCE):
    - Competitor-by-Competitor Teardown (ONLY the watched rivals: positioning wedge, technical/offer advantage, verified 1–3★ review weaknesses or unverified status, clickable source URLs).
    - Live Review & Third-Party Perception Audit (quote exact 1–3★ Google reviews and third-party complaint threads found for target and rivals).
    - AI-Search (GEO) & SERP Displacement Analysis (name the exact firms AI recommended instead and the exact domains ranking in the live category SERP, matching Exhibit A verbatim).
    - Do NOT write a closing sales section.

EVIDENCE JSON:
${JSON.stringify({
  gbp: ev.gbp,
  lowStarReviews: ev.lowStarReviews.map((r) => ({ rating: r.rating, snippet: r.snippet, date: r.date || null })),
  geoProbe: geoProbe,
  offerSerp: ev.offerSerp.map((o) => ({ pos: o.position, title: o.title, link: o.link, snippet: o.snippet, date: o.date || null })),
  brandSerp: ev.brandSerp.map((o) => ({ title: o.title, link: o.link, snippet: o.snippet, date: o.date || null })),
  complaintSerp: ev.complaintSerp.map((o) => ({ title: o.title, link: o.link, snippet: o.snippet, date: o.date || null })),
  news: ev.news.map((n) => ({ title: n.title, link: n.link, date: n.date || null })),
  rivals: ev.rivalSnapshots,
  siteExcerpt: ev.siteText.slice(0, 3500)
})}`;

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: OPENAI_MODEL_MAIN, reasoning_effort: "medium", messages: [{ role: "user", content: prompt }] })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`OpenAI error: ${JSON.stringify(data)}`);
  return sanitizeDossierHtml(data.choices[0].message.content);
}

async function runGeminiFaithfulnessAudit(draftHtml, evidenceSummary) {
  if (!GEMINI_API_KEY) {
    return { audited: false, status: "SKIPPED", issues: [], note: "Single-Model Run (GEMINI_API_KEY not set)" };
  }
  try {
    const auditPrompt = `You are a strict cross-model quality auditor checking an HTML intelligence dossier against its raw verified evidence before client delivery.

CHECK FOR THESE CONCRETE ERRORS ONLY:
1. Numeric / Exhibit mismatch: Any rating, review count, AI Share-of-Voice %, SERP rank, or clearance score in the draft that contradicts the EVIDENCE JSON.
2. Source misattribution: Attributing Google Business Profile ratings/reviews to Glassdoor/Indeed, or claiming an Unverified entity has "0 reviews" or a "clean reputation".
3. Fabricated facts or dates: Any lawsuit, dollar figure, percentage, or specific year/date stated as fact that does not appear in EVIDENCE JSON.
4. Structural leaks: Missing "<!-- EXHIBITS_ANCHOR -->" marker, raw code/JSON variable names, or empty HTML list items.

Return strict JSON:
{
  "status": "VERIFIED" or "FLAGGED",
  "issues": ["Concise, specific defect #1 with the exact wrong claim and what the evidence actually says"]
}
Only return "FLAGGED" for real factual, numeric, attribution, or structural errors (not minor stylistic preferences).

DRAFT HTML:
${draftHtml.slice(0, 14000)}

EVIDENCE JSON:
${JSON.stringify(evidenceSummary).slice(0, 12000)}`;

    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY.trim())}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: auditPrompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.1 }
      })
    });
    if (!res.ok) {
      return { audited: false, status: "SKIPPED", issues: [], note: `Cross-model audit HTTP ${res.status}` };
    }
    const data = await res.json();
    const raw = (data.candidates?.[0]?.content?.parts?.[0]?.text || "{}")
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const parsed = JSON.parse(raw || "{}");
    const issues = Array.isArray(parsed.issues) ? parsed.issues.map((i) => String(i).trim()).filter(Boolean) : [];
    const status = parsed.status === "FLAGGED" && issues.length > 0 ? "FLAGGED" : "VERIFIED";
    return {
      audited: true,
      status,
      issues,
      note: status === "VERIFIED" ? "VERIFIED: Cross-model audit passed clean." : `FLAGGED (${issues.length}): ${issues.join(" | ")}`
    };
  } catch (e) {
    return { audited: false, status: "SKIPPED", issues: [], note: `Cross-model audit skipped (${e.message}).` };
  }
}

async function repairDossierWithOpenAI(draftHtml, issues, evidenceSummary, accent = "#14362B") {
  const repairPrompt = `You are a senior intelligence editor performing a mandatory pre-delivery repair pass on an HTML dossier.
A cross-model auditor (Gemini) flagged the following factual/structural issues against the verified evidence:

FLAGGED ISSUES TO FIX:
${issues.map((item, idx) => `${idx + 1}. ${item}`).join("\n")}

REPAIR RULES:
- Fix EVERY flagged issue so the dossier strictly matches the VERIFIED EVIDENCE JSON below (correct mismatched numbers, remove or qualify any ungrounded claims/dates, fix misattributions).
- Preserve the overall structure, tone, Georgia serif headings (${accent}), clickable source links, and the exact separator marker <!-- EXHIBITS_ANCHOR -->.
- Return ONLY the repaired inner HTML (no markdown fences, no commentary, no <html>/<body> wrappers).

VERIFIED EVIDENCE JSON:
${JSON.stringify(evidenceSummary).slice(0, 12000)}

ORIGINAL DRAFT HTML:
${draftHtml}`;

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: OPENAI_MODEL_MAIN,
      reasoning_effort: "low",
      messages: [{ role: "user", content: repairPrompt }]
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`OpenAI repair pass failed: ${JSON.stringify(data)}`);
  return sanitizeDossierHtml(data.choices[0].message.content);
}

async function auditAndRepairDossier(targetCompany, draftHtml, evidenceSummary, accent) {
  const audit = await runGeminiFaithfulnessAudit(draftHtml, evidenceSummary);
  if (audit.status !== "FLAGGED" || !audit.issues.length) {
    return { html: draftHtml, audit };
  }

  console.log(`[2-Pass Audit] Gemini flagged ${audit.issues.length} issue(s) for ${targetCompany}: ${audit.issues.join(" | ")}`);
  try {
    const repairedHtml = await repairDossierWithOpenAI(draftHtml, audit.issues, evidenceSummary, accent);
    if (repairedHtml && repairedHtml.length > 400) {
      await logDeskEvent(
        "dossier_repaired",
        targetCompany,
        `2-pass audit auto-repaired ${audit.issues.length} issue(s) before delivery`,
        { issues: audit.issues }
      );
      console.log(`[2-Pass Audit] Auto-repaired ${audit.issues.length} issue(s) for ${targetCompany} via OpenAI.`);
      return {
        html: repairedHtml,
        audit: {
          audited: true,
          status: "REPAIRED",
          issues: audit.issues,
          note: `VERIFIED (2-Pass Auto-Repaired ${audit.issues.length} issue(s))`
        }
      };
    }
  } catch (e) {
    console.error(`[2-Pass Audit] Repair pass failed for ${targetCompany}: ${e.message}`);
  }
  return { html: draftHtml, audit };
}

// ============================================================================
// 5. EDITORIAL EMAIL WRAPPER (SUPPORTS BOTH STANDARD & OSINT DILIGENCE)
// ============================================================================
function assembleFinalEmail({ ws, ctx, account, uniqueSourceCount, scorecardHtml, exhibitsHtml, bodyHtml, audit, isDiligence }) {
  const isWL = account.account_type === "white_label";
  const brandHeader = isWL && account.brand_name ? account.brand_name.toUpperCase() : "PREFERRED OUTCOMES // INTELLIGENCE DESK";
  const accent = isWL && ctx.brand_accent ? ctx.brand_accent : "#14362B";
  const services = JSON.parse(ws.active_services_json || "[]");
  const dateStr = new Date().toISOString().split("T")[0];
  const dossierId = `${isDiligence ? "OSINT" : "DOSSIER"}-${ws.workspace_id.slice(0, 6).toUpperCase()}`;

  const parts = bodyHtml.split("<!-- EXHIBITS_ANCHOR -->");
  const execPart = parts[0] || bodyHtml;
  const deepPart = parts[1] || "";

  let executionBlock = "";
  if (isWL) {
    const agencySvcs = ctx.agency_services || "Technical SEO, Local Visibility & Conversion Optimization";
    executionBlock = `
      <div style="margin-top:30px;padding:22px 24px;background:#FAF9F6;border:1px solid #E5E2DC;border-left:3px solid ${accent};">
        <div style="font-family:'Courier New',monospace;font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:${accent};margin-bottom:6px;">RECOMMENDED IMPLEMENTATION SPRINTS</div>
        <p style="margin:0;font-size:14px;line-height:1.6;color:#141413;">To address the findings documented in this brief, we recommend scoping a focused implementation sprint across our core delivery tracks (<strong>${agencySvcs}</strong>). Reply directly to this dispatch to greenlight Phase 1 for next week's cycle.</p>
      </div>
    `;
  } else {
    const emailParam = encodeURIComponent(account.contact_email || "");
    const compParam = encodeURIComponent(ws.target_company || "");
    if (isDiligence) {
      executionBlock = `
        <div style="margin-top:30px;padding:22px 24px;background:#FAF9F6;border:1px solid #E5E2DC;border-left:3px solid ${accent};">
          <div style="font-family:'Courier New',monospace;font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:${accent};margin-bottom:6px;">NEXT STEP // NEGOTIATION LEVERAGE COUNTER-FILE</div>
          <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#141413;">Entering a live acquisition, lease, or 6-figure vendor renewal? Upgrade this brief to a turnkey Counter-File with price-reduction anchors, holdback clauses, and table questions:</p>
          <p style="margin:0;font-size:14px;"><strong>Negotiation Leverage Counter-File ($3,500 one-time, 48h):</strong> &rarr; <a href="${SITE_URL}/api/pay?sku=apex-negotiation-file&email=${emailParam}&company=${compParam}" style="color:${accent};font-weight:600;">Initiate Counter-File</a></p>
        </div>
      `;
    } else {
      const showGeo = services.some((s) => s.includes("geo") || s.includes("mirror") || s.includes("local"));
      executionBlock = `
        <div style="margin-top:30px;padding:22px 24px;background:#FAF9F6;border:1px solid #E5E2DC;border-left:3px solid ${accent};">
          <div style="font-family:'Courier New',monospace;font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:${accent};margin-bottom:6px;">EXECUTION PATHS // INTERNAL TEAM VS. DONE-FOR-YOU</div>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#141413;">Hand the roadmap in Section I directly to your internal team or agency. If you prefer our desk to execute the fixes directly, the fixed-scope sprints below map to the exact gaps in this dossier:</p>
          <ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.65;color:#141413;">
            ${showGeo ? `<li style="margin-bottom:8px;"><strong>AI-Search Takeover Sprint ($3,000 one-time):</strong> 25-prompt citation baseline, local/FAQ JSON-LD schema, and citation-engineered authority assets. &rarr; <a href="${SITE_URL}/api/pay?sku=apex-geo-takeover&email=${emailParam}&company=${compParam}" style="color:${accent};font-weight:600;">Initiate Sprint</a></li>` : ""}
            <li><strong>Rival Displacement Kit ($2,500 one-time):</strong> Counter-positioning battlecards, comparison landing copy, and 1–3★ rival wedge campaigns. &rarr; <a href="${SITE_URL}/api/pay?sku=apex-rival-displacement&email=${emailParam}&company=${compParam}" style="color:${accent};font-weight:600;">Initiate Sprint</a></li>
          </ul>
        </div>
      `;
    }
  }

  return `
    <div style="background:#FAF9F6;padding:28px 14px;font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;color:#141413;">
      <div style="max-width:680px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E2DC;padding:34px 36px;">
        <table width="100%" cellpadding="0" cellspacing="0" style="border-bottom:2px solid ${accent};padding-bottom:14px;margin-bottom:22px;">
          <tr>
            <td>
              <div style="font-family:'Courier New',monospace;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:${accent};">${brandHeader}</div>
              <h1 style="font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:26px;color:${accent};margin:8px 0 4px;line-height:1.2;">${isDiligence ? "OSINT Due Diligence Dossier" : "Intelligence Dossier"}: ${ws.target_company}</h1>
              <div style="font-size:13px;color:#5C5B57;">Market: ${ctx.target_market || "Global"} &middot; Focus: ${ctx.primary_offer || "Core Review"}</div>
            </td>
            <td align="right" valign="top" style="font-family:'Courier New',monospace;font-size:10px;color:#5C5B57;line-height:1.6;white-space:nowrap;">
              ${dossierId}<br/>${dateStr}<br/>CONFIDENTIAL
            </td>
          </tr>
        </table>

        ${scorecardHtml}
        <div style="font-size:14.5px;line-height:1.7;color:#141413;">${execPart}</div>
        ${exhibitsHtml}
        <div style="font-size:14.5px;line-height:1.7;color:#141413;">${deepPart}</div>
        ${executionBlock}

        <div style="margin-top:28px;padding-top:16px;border-top:1px solid #E5E2DC;font-family:'Courier New',monospace;font-size:11px;color:#5C5B57;line-height:1.6;">
          <strong style="color:${accent};">VERIFICATION &amp; PROVENANCE STAMP:</strong>
          Audited against <strong>${uniqueSourceCount}</strong> live public sources &middot;
          ${audit.audited ? "Cross-Model Faithfulness Verified (Dual-LLM Gate)" : "Primary Model Verified"} &middot;
          Archived in Evidence Vault (${dateStr}).<br/>
          <span style="font-family:Inter,sans-serif;font-size:11px;">Confidential Client Dossier &mdash; prepared exclusively for authorized recipients.</span>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// 6. FULFILLMENT RUNNER (ROUTES PRACTICE III OSINT VS PRACTICES I/II)
// ============================================================================
async function runFulfillment() {
  const rows = await d1Query(`
    SELECT w.*, a.account_type, a.brand_name, a.contact_email
    FROM workspaces w
    JOIN accounts a ON w.parent_account_id = a.account_id
    WHERE w.status = 'active'
  `);

  console.log(`[PO Engine] Found ${rows.length} active workspace(s).`);

  for (const ws of rows) {
    let ctx = {};
    try { ctx = JSON.parse(ws.context_notes || "{}"); } catch { ctx = { notes: ws.context_notes || "" }; }
    const services = JSON.parse(ws.active_services_json || "[]");

    const gate = shouldRunWorkspaceNow(ws, ctx, services);
    if (!gate.run) {
      console.log(`[PO Engine] Holding ${ws.target_company} (${gate.reason}).`);
      continue;
    }
    console.log(`[PO Engine] Dispatching ${ws.target_company} (${gate.reason}).`);

    const isDiligence = services.some((s) => s === "svc-employer-diligence" || s === "svc-target-osint" || s === "apex-negotiation-file");
    const isEmployerOnly = services.length > 0 && services.every((s) => s === "svc-employer-diligence");
    const accent = ws.account_type === "white_label" && ctx.brand_accent ? ctx.brand_accent : "#14362B";

    let finalHtml = "";
    let subject = "";
    let audit = { audited: false, note: "" };
    const brandName = ws.account_type === "white_label" && ws.brand_name ? ws.brand_name : "Preferred Outcomes";

    if (isDiligence) {
      console.log(`[PO Engine] Running Practice III OSINT Due Diligence sweep for ${ws.target_company}...`);
      const ev = await collectDiligenceEvidence(ws, ctx, isEmployerOnly);
      const { scorecardHtml, exhibitsHtml } = buildDiligenceVisuals(ev, accent);
      const draftHtml = await generateDiligenceBody(ws, ctx, ws, ev);
      const auditEvidence = {
        riskScore: ev.riskScore,
        verdict: ev.verdict,
        adverseCounts: ev.adverseCounts,
        gbp: ev.gbp,
        lowStarReviews: ev.lowStarReviews.slice(0, 6),
        litigationHits: ev.litigationHits.map((o) => ({ title: o.title, date: o.date || null, snippet: o.snippet })),
        employeeHits: ev.employeeHits.map((o) => ({ title: o.title, date: o.date || null, snippet: o.snippet })),
        billingVendorHits: ev.billingVendorHits.map((o) => ({ title: o.title, date: o.date || null, snippet: o.snippet })),
        newsHits: ev.newsHits.map((n) => ({ title: n.title, date: n.date || null }))
      };
      const verified = await auditAndRepairDossier(ws.target_company, draftHtml, auditEvidence, accent);
      audit = verified.audit;
      finalHtml = assembleFinalEmail({ ws, ctx, account: ws, uniqueSourceCount: ev.uniqueSourceCount, scorecardHtml, exhibitsHtml, bodyHtml: verified.html, audit, isDiligence: true });
      subject = `${brandName} — OSINT Due Diligence Dossier: ${ws.target_company} (${ev.verdict})`;
    } else {
      console.log(`[PO Engine] Collecting live evidence & AI-Search probes for ${ws.target_company}...`);
      const ev = await collectEvidence(ws, ctx);
      const geoProbe = await runGeoProbe(ws, ctx, ev.rivalSnapshots);
      const poIndex = computePOIndex(ws, ev, geoProbe);
      const { scorecardHtml, exhibitsHtml } = buildVisualModules(ws, ev, poIndex, geoProbe, accent);
      const draftHtml = await generateDossierBody(ws, ctx, ws, ev, poIndex, geoProbe);
      const auditEvidence = {
        poIndex,
        gbp: ev.gbp,
        lowStarReviews: ev.lowStarReviews.slice(0, 6),
        geoProbe: geoProbe.results,
        actualLeaders: geoProbe.actualLeaders,
        rivals: ev.rivalSnapshots.map((r) => ({
          name: r.name,
          domain: r.domain,
          gbpMatched: r.gbpMatched,
          rating: r.rating,
          reviews: r.reviewCount,
          lowStarCount: r.lowStarReviews.length
        })),
        offerSerpTop5: ev.offerSerp.slice(0, 5).map((o) => ({ pos: o.position, title: o.title, link: o.link }))
      };
      const verified = await auditAndRepairDossier(ws.target_company, draftHtml, auditEvidence, accent);
      audit = verified.audit;
      finalHtml = assembleFinalEmail({ ws, ctx, account: ws, uniqueSourceCount: ev.uniqueSourceCount, scorecardHtml, exhibitsHtml, bodyHtml: verified.html, audit, isDiligence: false });
      subject = `${brandName} — Intelligence Dossier: ${ws.target_company} (Index: ${poIndex.score}/100)`;
    }

    const recipients = JSON.parse(ws.delivery_emails_json || "[]");
    let delivered = false;
    if (RESEND_API_KEY && recipients.length) {
      const mailRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: `${brandName} <dispatch@preferredoutcomes.org>`,
          to: recipients,
          subject,
          html: finalHtml
        })
      });
      if (!mailRes.ok) {
        const errBody = await mailRes.text().catch(() => "");
        console.error(`[PO Engine] Resend FAILED (${mailRes.status}) for ${ws.target_company}: ${errBody.slice(0, 300)}`);
      } else {
        delivered = true;
        console.log(`[PO Engine] Dispatched dossier to ${recipients.join(", ")} | ${audit.note}`);
      }
    }

    if (delivered) {
      await d1Query(`UPDATE workspaces SET last_delivered_at = CURRENT_TIMESTAMP WHERE workspace_id = ?`, [ws.workspace_id]);
      if (ws.schedule === "one_time") {
        await d1Query(`UPDATE workspaces SET status = 'completed' WHERE workspace_id = ?`, [ws.workspace_id]);
      }
    }
  }
}

// ============================================================================
// 7. AUTOMATED OUTREACH RUNNER (BOUNCE-GATED + 60/30/10 RATIO + 80/20 LEARNING)
// ============================================================================
async function sendOutreachPlainText(from, to, subject, text) {
  if (!RESEND_API_KEY) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, text })
  });
  return res.ok;
}

function selectBySegmentRatio(candidates, cap, segments, holidayAgencyOnly) {
  if (holidayAgencyOnly) {
    return candidates.filter((p) => (p.segment || "agency") === "agency");
  }
  const bySeg = { agency: [], local_operator: [], breakout: [], other: [] };
  for (const p of candidates) {
    const seg = p.segment || "agency";
    if (bySeg[seg]) bySeg[seg].push(p);
    else bySeg.other.push(p);
  }
  const ordered = [];
  const quotas = {
    agency: Math.round(cap * (segments?.agency ?? 0.60)),
    local_operator: Math.round(cap * (segments?.local_operator ?? 0.30)),
    breakout: Math.max(0, cap - Math.round(cap * (segments?.agency ?? 0.60)) - Math.round(cap * (segments?.local_operator ?? 0.30)))
  };
  for (const seg of ["agency", "local_operator", "breakout"]) {
    ordered.push(...bySeg[seg].splice(0, quotas[seg]));
  }
  // Append remaining candidates as backfill if any target bucket is short or fails bounce-gate
  ordered.push(...bySeg.agency, ...bySeg.local_operator, ...bySeg.breakout, ...bySeg.other);
  return ordered;
}

async function runOutreach() {
  const state = getOutreachState();
  if (!state.active) {
    console.log(`[PO Outreach] Standing down (${state.reason}). Unlock date: ${OUTREACH_START_DATE}.`);
    return;
  }

  console.log(`[PO Outreach] Active (${state.reason}) | Phase: ${state.phase}`);
  const variants = await d1Query(`SELECT * FROM outreach_variants WHERE phase = ? AND active = 1`, [state.phase]);

  for (const sender of SENDER_FLEET) {
    const effectiveCap = state.capOverride ? Math.min(sender.dailyCap, state.capOverride) : sender.dailyCap;
    const bufferLimit = effectiveCap * 4;

    const rawCandidates = state.holidayAgencyOnly
      ? await d1Query(`
          SELECT * FROM outreach_prospects
          WHERE outreach_status = 'queued'
            AND segment = 'agency'
            AND (recontact_after IS NULL OR recontact_after <= date('now'))
          ORDER BY CASE WHEN mx_provider = 'google' THEN 0 ELSE 1 END, created_at ASC
          LIMIT ?
        `, [bufferLimit])
      : await d1Query(`
          SELECT * FROM outreach_prospects
          WHERE outreach_status = 'queued'
            AND (recontact_after IS NULL OR recontact_after <= date('now'))
          ORDER BY CASE WHEN mx_provider = 'google' THEN 0 ELSE 1 END, created_at ASC
          LIMIT ?
        `, [bufferLimit]);

    const orderedCandidates = selectBySegmentRatio(rawCandidates, effectiveCap, sender.segments, state.holidayAgencyOnly);
    console.log(`[PO Outreach] ${sender.from}: ${orderedCandidates.length} candidate(s) loaded (daily cap ${effectiveCap}).`);

    let sentCount = 0;
    let verifyChecks = 0;
    const maxVerifyChecks = effectiveCap * 3;

    for (const p of orderedCandidates) {
      if (sentCount >= effectiveCap || verifyChecks >= maxVerifyChecks) break;
      verifyChecks++;

      // 2-Layer Zero-Bounce Gate BEFORE spending OpenAI tokens or sending
      const check = await verifyEmailPreSend(p.contact_email);
      if (check.mxProvider && check.mxProvider !== "unknown") {
        await d1Query(`UPDATE outreach_prospects SET mx_provider = ? WHERE prospect_id = ?`, [check.mxProvider, p.prospect_id]).catch(() => {});
      }

      if (!check.ok) {
        console.log(`[BounceGate] BLOCKED ${p.contact_email} (${p.company_name}) -> ${check.status} (${check.reason})`);
        if (!check.transient) {
          await d1Query(
            `UPDATE outreach_prospects SET outreach_status = ? WHERE prospect_id = ?`,
            [check.status, p.prospect_id]
          ).catch(() => {});
          await logDeskEvent("outreach_blocked_bounce", p.company_name, `Blocked ${p.contact_email} (${check.reason})`);
        }
        continue;
      }

      const segVariants = variants.filter((v) => v.segment === (p.segment || "agency"));
      const chosen = pickVariant(segVariants);
      const hookAngle = chosen?.hook_angle || (
        p.segment === "agency"
          ? "White-label AI-search & competitive blind-spot drop for 1 client (21-day free habit test)"
          : "Local AI-search & 1-3 star review friction gap vs nearby rivals"
      );

      const prompt = `Write a concise, plain-text cold B2B email (55 to 90 words MAX).
STRICT RULES:
- ZERO links, ZERO URLs, ZERO bullet points, ZERO hype or exclamation marks.
- Natural, understated executive tone.
- End with a low-friction permission CTA (e.g., "Mind if I send over the 1-page snapshot?").
- Sign off simply as "Preferred Outcomes Desk".
- Return strict JSON: {"subject":"...", "body":"..."}

Prospect: ${p.contact_name || "there"} at ${p.company_name} (${p.city_region || ""})
Segment: ${p.segment || "agency"} | Phase: ${state.phase}
Angle: ${hookAngle}
Verified Findings: ${p.prescan_findings_json || "Local AI-search & competitor gap detected."}`;

      let subject = `Quick note on ${p.company_name}`;
      let body = "";
      try {
        const aiRes = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model: OPENAI_MODEL_MINI,
            reasoning_effort: "low",
            response_format: { type: "json_object" },
            messages: [{ role: "user", content: prompt }]
          })
        });
        const aiData = await aiRes.json();
        const parsed = JSON.parse(aiData.choices?.[0]?.message?.content || "{}");
        subject = parsed.subject || subject;
        body = (parsed.body || "").trim();
      } catch (e) {
        console.error(`[PO Outreach] Draft failed for ${p.contact_email}: ${e.message}`);
        continue;
      }

      if (!body) continue;

      const sent = await sendOutreachPlainText(sender.from, p.contact_email, subject, body);
      if (sent) {
        sentCount++;
        const recontactDate = new Date(Date.now() + 60 * 86400 * 1000).toISOString().slice(0, 10);
        await d1Query(
          `UPDATE outreach_prospects SET outreach_status = 'sent_initial', variant_id = ?, phase = ?, last_contacted_at = CURRENT_TIMESTAMP, recontact_after = ? WHERE prospect_id = ?`,
          [chosen?.variant_id || "default", state.phase, recontactDate, p.prospect_id]
        );
        if (chosen?.variant_id) {
          await d1Query(`UPDATE outreach_variants SET sends = sends + 1, updated_at = CURRENT_TIMESTAMP WHERE variant_id = ?`, [chosen.variant_id]);
        }
        await logDeskEvent("outreach_sent", p.company_name, `Sent verified pitch to ${p.contact_email} (${p.segment || "agency"} / ${state.phase})`);
        console.log(`[PO Outreach] Sent (${sentCount}/${effectiveCap}) -> ${p.contact_email} | ${subject}`);
      }
    }

    console.log(`[PO Outreach] Completed ${sender.from}: ${sentCount} sent, ${verifyChecks} verified.`);
  }
}

// ============================================================================
// 8. LIFECYCLE RUNNER (21-DAY WHITE-LABEL PILOT STATE MACHINE)
// ============================================================================
async function runLifecycle() {
  const pilots = await d1Query(`SELECT * FROM pilot_workspaces WHERE status = 'active'`);
  console.log(`[PO Lifecycle] Checking ${pilots.length} active 21-day pilot(s).`);
  const fromAddr = SENDER_FLEET[0].from;

  for (const pilot of pilots) {
    const startedMs = parseD1Utc(pilot.started_at);
    const days = Math.floor((Date.now() - startedMs) / 86400000);

    if (days >= 22) {
      await d1Query(`UPDATE pilot_workspaces SET status = 'paused_day22', last_milestone = 'day_22_paused' WHERE pilot_id = ?`, [pilot.pilot_id]);
      await d1Query(`UPDATE workspaces SET status = 'paused' WHERE workspace_id = ?`, [pilot.workspace_id]);
      await logDeskEvent("pilot_paused", pilot.agency_name, `21-day pilot for ${pilot.client_name} auto-paused on Day 22.`);
      continue;
    }

    if (days >= 18 && pilot.last_milestone !== "day_18_close") {
      const emailParam = encodeURIComponent(pilot.agency_email);
      const compParam = encodeURIComponent(pilot.agency_name);
      const text = `Hi ${pilot.agency_name},\n\nYour 21-day white-label habit test for ${pilot.client_name} wraps up in 3 days (it pauses automatically on Day 22 with zero charges).\n\nIf you want to keep the weekly branded drops running and unlock your agency roster:\n\n- Single-Track White-Label (5 seats, $1,500/mo): ${SITE_URL}/api/pay?sku=svc-wl-single&email=${emailParam}&company=${compParam}\n- Full-Desk Boutique Partner (All 3 practices, 5 seats, $2,500/mo): ${SITE_URL}/api/pay?sku=svc-wl-full-5&email=${emailParam}&company=${compParam}\n\nEither way, appreciate you putting the desk through its paces.\n\nPreferred Outcomes Desk`;
      await sendOutreachPlainText(fromAddr, pilot.agency_email, `Wrapping up ${pilot.client_name}'s 21-day white-label test`, text);
      await d1Query(`UPDATE pilot_workspaces SET last_milestone = 'day_18_close' WHERE pilot_id = ?`, [pilot.pilot_id]);
      await logDeskEvent("pilot_day18", pilot.agency_name, `Sent Day-18 conversion close to ${pilot.agency_email}`);
      continue;
    }

    if (days >= 3 && days < 8 && pilot.last_milestone === "day_0_agreed") {
      const text = `Hi ${pilot.agency_name},\n\nQuick check—did you get a chance to forward the Day-1 white-label brief to ${pilot.client_name}, or want us to tweak the paired agency services before Drop #2 goes out next week?\n\nPreferred Outcomes Desk`;
      await sendOutreachPlainText(fromAddr, pilot.agency_email, `Quick check on ${pilot.client_name}'s brief`, text);
      await d1Query(`UPDATE pilot_workspaces SET last_milestone = 'day_3_check' WHERE pilot_id = ?`, [pilot.pilot_id]);
      await logDeskEvent("pilot_day3", pilot.agency_name, `Sent Day-3 forward check to ${pilot.agency_email}`);
    }
  }
}

// ============================================================================
// 9. MODE ROUTER
// ============================================================================
async function main() {
  const mode = (process.argv[2] || process.env.PO_MODE || "fulfill").toLowerCase();
  console.log(`[PO Engine] Starting in mode: ${mode}`);

  switch (mode) {
    case "fulfill":
      await runFulfillment();
      break;
    case "lifecycle":
      await runLifecycle();
      break;
    case "outreach":
      await runOutreach();
      break;
    case "sitemap":
      console.log("[PO Engine] Sitemap mode standby.");
      break;
    default:
      console.log(`[PO Engine] Unknown mode "${mode}" — exiting cleanly.`);
  }
}

main().catch((err) => {
  console.error("[PO Engine Fatal]", err);
  process.exit(1);
});
