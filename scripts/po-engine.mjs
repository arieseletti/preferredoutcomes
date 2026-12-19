// ============================================================================
// PREFERRED OUTCOMES // INTELLIGENCE DESK ENGINE
// Practices I & II: Serper (Web + Maps + 1-3★ Reviews) + Geo-Locked AI Probing
// Practice III: Global OSINT Due Diligence (Split Employer vs. Acquisition/Site)
// + Domain-First GBP Matching + Exhibit Sync + 2-Pass Self-Healing Audit Loop
// + 2-Layer Zero-Bounce Gate (DNS/MX + MillionVerifier) + 60/30/10 Ratio
// + Holiday Agency Trickle (Dec 19 - Jan 4) + Delivery Gate + Mon 06:00 Local
// + Env-Overridable GPT-6 Series Models (Post-Jan 14 Ready)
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
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}\$/.test(clean)) {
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
      const brandSeg = parts.find((p) => p.length >= 3 && p.length <= 45 && !/^(home|welcome|official site)\$/i.test(p)) || parts[0];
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
  if (!m || /^(global|worldwide|international|remote|general|all|n\/a|none)\$/i.test(m)) return "";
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
        body: JSON.stringify({ model: OPENAI_MODEL_MINI, temperature: 0.3, max_tokens: 350, messages: [{ role: "user", content: q }] })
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
        temperature: 0,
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
              <td width="\${100 - fillWidth}%" style="height:14px;font-size:1px;line-height:1;">&nbsp;</td>
            </tr>
          </table>
        </td>
        <td width="16%" align="right" style="padding:7px 0;font-family:'Courier New',monospace;font-size:12px;color:#141413;">
          \${r.pct}% (${r.hits}/${r.total})
        </td>
      </tr>
    `;
  }).join("");

  const leadersLine = geoProbe.actualLeaders?.length
    ? `<div style="margin-top:10px;padding:10px 12px;background:#FAF9F6;border:1px solid #E5E2DC;font-size:12px;color:#141413;">
         <strong style="font-family:'Courier New',monospace;font-size:10px;letter-spacing:1px;text-transform:uppercase;color:\${accent};">FIRMS AI ACTUALLY RECOMMENDED INSTEAD:</strong>
         \${geoProbe.actualLeaders.map((l) => `${l.name} (${l.hits}/5)`).join(" &middot; ")}
       </div>`
    : "";

  const geoChartHtml = `
    <div style="margin:24px 0;">
      <div style="font-family:'Courier New',monospace;font-size:10px;letter-spacing:1.4px;text-transform:uppercase
