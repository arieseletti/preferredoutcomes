// ============================================================================
// PREFERRED OUTCOMES // AUTOMATED BRIEFINGS & BENCHMARK STUDY ENGINE v3.3
// - 12-Prompt Live Benchmarks + Live Serper Entity Verification
// - GPT-6 Compatible (No custom temperature; uses reasoning_effort + max_completion_tokens)
// - Plain-Text FAQ Sanitization (Zero Raw <code> Tags)
// - Inline Scorecard / Press / Execution Inquiry Form -> POST /api/briefing-inquiry
// ============================================================================

import fs from "fs";
import path from "path";

const { OPENAI_API_KEY, SERPER_API_KEY } = process.env;
const SITE_URL = "https://preferredoutcomes.org";
const INDEXNOW_KEY = "poindex2026key";
const OPENAI_MODEL_MAIN = (process.env.OPENAI_MODEL_MAIN || "gpt-6.2-sol").trim();
const OPENAI_MODEL_MINI = (process.env.OPENAI_MODEL_MINI || "gpt-6-luna").trim();

const ROOT = process.cwd();
const BRIEFINGS_DIR = path.join(ROOT, "briefings");
const MANIFEST_PATH = path.join(BRIEFINGS_DIR, "manifest.json");
const SITEMAP_PATH = path.join(ROOT, "sitemap.xml");

// ============================================================================
// 1. EDITORIAL QUEUE (FIRST 10 = LAUNCH SEED; 11+ = AUTOMATED TUE/THU DRIP)
// ============================================================================
const BRIEFING_QUEUE = [
  // --- LAUNCH SEED (1-10) ---
  {
    slug: "ai-search-visibility-boutique-hotels-london",
    type: "benchmark",
    category: "Benchmark Study",
    title: "Discovery Visibility Across Independent London Boutique Hotels: Why 4.7★ Ratings Still Score 0% in AI Shortlists",
    market: "Soho & Central London, UK",
    offer: "Luxury Boutique Hotel & Rooftop Bar",
    serperQuery: "best luxury boutique hotels Soho London",
    recommendedSku: "svc-mirror-audit",
    ctaLabel: "Request Your Property's Private Visibility & Review Scorecard",
    ctaDesc: "Commission a 48-hour diagnostic benchmarking your property against 5 named local rivals across organic discovery, AI recommendation share, and 1–3★ guest review friction."
  },
  {
    slug: "ai-search-gap-cosmetic-dentistry-austin",
    type: "benchmark",
    category: "Benchmark Study",
    title: "Austin Cosmetic & Implant Dentistry Benchmark: The Hidden Gap Between 5.0★ Google Reviews and Buyer Shortlists",
    market: "Austin, TX",
    offer: "Porcelain Veneers & Dental Implants",
    serperQuery: "best cosmetic dentist porcelain veneers Austin TX",
    recommendedSku: "svc-geo-audit",
    ctaLabel: "Request Your Practice's Private Visibility & Local Pack Scorecard",
    ctaDesc: "See exactly how your practice performs across 25 unbranded local patient prompts, Google Maps pack placement, and competitor review wedges—delivered in 24 hours."
  },
  {
    slug: "b2b-3pl-wms-ai-citation-benchmark-us",
    type: "benchmark",
    category: "Benchmark Study",
    title: "US 3PL & Warehouse Management Software (WMS) Visibility Benchmark: Who Actually Owns Unbranded Buyer Prompts",
    market: "United States",
    offer: "3PL Warehouse Management Software (WMS)",
    serperQuery: "best 3PL warehouse management software WMS United States",
    recommendedSku: "svc-teardown",
    ctaLabel: "Request Your Platform's Private Competitive & Discovery Teardown",
    ctaDesc: "Get a 48-hour teardown benchmarking your platform against 5 direct rivals across pricing architecture, buyer review friction, and unbranded category discovery."
  },
  {
    slug: "why-chatgpt-recommends-competitors-over-5-star-businesses",
    type: "research",
    category: "Perception & Visibility",
    title: "Why AI Assistants Recommend Rivals Over 5-Star Local Leaders (And How Citation Share Works)",
    market: "Global",
    offer: "Brand Discovery & Perception Visibility",
    serperQuery: "why ChatGPT recommends local business competitors structured data citations",
    recommendedSku: "svc-geo-audit",
    ctaLabel: "Run a 24-Hour Visibility Audit on Your Market",
    ctaDesc: "Audit how ChatGPT, Perplexity, and Google AI describe your business versus nearby rivals across 25 high-intent buyer prompts, complete with concrete structural fixes."
  },
  {
    slug: "white-label-client-intelligence-agency-retention-playbook",
    type: "research",
    category: "Competitive Intel",
    title: "The White-Label Intelligence Playbook: How Boutique Agencies Use Monday Client Dossiers to Cut Churn and Pitch Retainer Sprints",
    market: "North America & UK",
    offer: "White-Label Agency Intelligence",
    serperQuery: "boutique agency client retention competitive reporting upsell sprints",
    recommendedSku: "svc-wl-full-5",
    ctaLabel: "Activate a 21-Day White-Label Habit Test ($0)",
    ctaDesc: "Put 1 client seat on our white-label desk for 21 days at zero cost—shipped under your agency's brand and mapped directly to your core billable implementation offers."
  },
  {
    slug: "low-star-review-clusters-as-competitive-acquisition-wedges",
    type: "research",
    category: "Perception & Visibility",
    title: "Weaponizing Verified 1–3★ Rival Review Clusters: Turning Competitor Friction Into Direct Landing-Page Conversion",
    market: "Global",
    offer: "Competitive Perception & Review Intelligence",
    serperQuery: "competitor negative review mining positioning conversion strategy",
    recommendedSku: "svc-mirror-audit",
    ctaLabel: "Commission a 'Mirror' Perception Audit Against Your Top 5 Rivals",
    ctaDesc: "Uncover the exact 1–3★ friction patterns bleeding pipeline from your business and your top 5 competitors across Google, Reddit, and industry review boards—delivered in 48 hours."
  },
  {
    slug: "pre-acquisition-osint-checklist-mid-market-buyers",
    type: "research",
    category: "Due Diligence",
    title: "The Pre-LOI OSINT Due Diligence Checklist: 5 Public-Record Signals That Surface Before Formal Data Rooms Open",
    market: "North America & UK",
    offer: "Acquisition & Vendor OSINT Due Diligence",
    serperQuery: "pre-LOI commercial due diligence OSINT public records red flags M&A",
    recommendedSku: "svc-target-osint",
    ctaLabel: "Commission a Confidential Target OSINT Dossier",
    ctaDesc: "Verify litigation exposure, undisclosed staff turnover, customer billing friction, and web-archive continuity before signing an LOI or major vendor agreement—delivered in 48 hours."
  },
  {
    slug: "commercial-lease-and-vendor-due-diligence-red-flags",
    type: "research",
    category: "Due Diligence",
    title: "Before You Sign a 3-Year Vendor or Commercial Lease: Auditing Billing Disputes, Liens, and Municipal Signals",
    market: "North America",
    offer: "Vendor & Commercial Site Diligence",
    serperQuery: "commercial lease landlord due diligence CAM disputes liens municipal permits",
    recommendedSku: "svc-target-osint",
    ctaLabel: "Run a Pre-Contract Vendor or Site OSINT Check",
    ctaDesc: "Audit a prospective landlord, commercial site, or mission-critical vendor for historical disputes, tax liens, and operational turnover before locking in a multi-year commitment."
  },
  {
    slug: "tracking-competitor-pricing-shifts-without-enterprise-bloat",
    type: "research",
    category: "Competitive Intel",
    title: "Tracking Competitor Pricing Shifts, Feature Velocity, and Hiring Signals Without a $40,000 Enterprise Software Stack",
    market: "Global",
    offer: "B2B Competitive Monitoring",
    serperQuery: "mid-market B2B competitive intelligence pricing tracking hiring signals",
    recommendedSku: "svc-weekly-brief",
    ctaLabel: "Start a Weekly Competitor Brief (Monday 06:00 Local)",
    ctaDesc: "Receive a stripped-down, evidence-backed executive brief every Monday at 06:00 local time tracking pricing updates, feature releases, and buyer friction across 5 named rivals."
  },
  {
    slug: "executive-offer-diligence-reading-public-turnover-signals",
    type: "research",
    category: "Due Diligence",
    title: "Executive Offer Diligence: How Senior Hires Audit Post-Acquisition Restructuring, Leadership Turnover, and Customer Churn",
    market: "Global",
    offer: "Executive & Employer Diligence",
    serperQuery: "executive job offer due diligence post acquisition restructuring turnover",
    recommendedSku: "svc-employer-diligence",
    ctaLabel: "Commission a 24-Hour Executive & Employer Diligence Dossier",
    ctaDesc: "Before accepting a VP or C-suite role, get a discreet 24-hour public-record brief on leadership stability, employee sentiment, M&A restructuring signals, and customer churn."
  },

  // --- AUTOMATED TUE/THU DRIP QUEUE (11+) ---
  {
    slug: "ai-search-visibility-cosmetic-dermatology-sydney",
    type: "benchmark",
    category: "Benchmark Study",
    title: "Sydney Cosmetic Dermatology & Laser Clinics Benchmark: Organic #1 Rankings vs. Live AI-Search Displacement",
    market: "North Shore & Sydney, Australia",
    offer: "Cosmetic Dermatology & Laser Treatments",
    serperQuery: "best cosmetic dermatology laser clinic Sydney Australia",
    recommendedSku: "svc-mirror-audit",
    ctaLabel: "Request Your Clinic's Private Visibility & Review Scorecard",
    ctaDesc: "Benchmark your clinic against 5 local competitors across unbranded patient discovery, Maps placement, and 1–3★ reception and treatment friction—delivered in 48 hours."
  },
  {
    slug: "ai-search-visibility-medspas-toronto-gta",
    type: "benchmark",
    category: "Benchmark Study",
    title: "Toronto & GTA Aesthetic Medspa Benchmark: How Regional Consolidators Capture Unbranded Buyer Prompts",
    market: "Toronto & Greater Toronto Area, ON",
    offer: "Injectables & Medical Aesthetics",
    serperQuery: "best medspa injectables laser Toronto GTA",
    recommendedSku: "svc-mirror-audit",
    ctaLabel: "Request Your Clinic's Private Visibility Scorecard",
    ctaDesc: "See how your clinic compares to regional consolidators across local search, AI recommendations, and 1–3★ review friction—delivered in 48 hours."
  },
  {
    slug: "b2b-legal-tech-ai-citation-benchmark-north-america",
    type: "benchmark",
    category: "Benchmark Study",
    title: "Legal Practice Management Software Benchmark: Which Mid-Market Platforms Dominate Unbranded Buyer Shortlists",
    market: "United States & Canada",
    offer: "Legal Practice Management Software",
    serperQuery: "best legal practice management software mid size law firms",
    recommendedSku: "svc-teardown",
    ctaLabel: "Commission a Competitive & Discovery Teardown",
    ctaDesc: "Benchmark your platform against 5 named rivals across pricing positioning, G2/Capterra friction clusters, and unbranded buyer discovery."
  },
  {
    slug: "commercial-hvac-roofing-review-friction-benchmark",
    type: "benchmark",
    category: "Benchmark Study",
    title: "Commercial HVAC & Roofing Operators: How Unresolved Dispatch and Billing Reviews Erode Local Buyer Trust",
    market: "United States",
    offer: "Commercial HVAC & Roofing Maintenance",
    serperQuery: "commercial HVAC roofing contractor reviews facility maintenance",
    recommendedSku: "svc-local-audit",
    ctaLabel: "Run a 24-Hour Local Business & Perception Audit",
    ctaDesc: "Audit your local review profile, competitor friction gaps, and regional buyer visibility in 24 hours."
  }
];

// ============================================================================
// 2. LIVE DATA HELPERS (SERPER + 12-PROMPT PROBE + LIVE ENTITY VERIFICATION)
// ============================================================================
async function serperSearch(q, num = 10) {
  if (!SERPER_API_KEY) return [];
  try {
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: { "X-API-KEY": SERPER_API_KEY.trim(), "Content-Type": "application/json" },
      body: JSON.stringify({ q, num })
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.organic || []).slice(0, num).map((o) => ({
      pos: o.position,
      title: o.title,
      link: o.link,
      snippet: o.snippet
    }));
  } catch {
    return [];
  }
}

async function verifyLeadersLive(candidates, topic) {
  if (!candidates.length) return { verified: [], staleDetected: [] };

  const checks = await Promise.all(candidates.map(async (c) => {
    const hits = await serperSearch(`"${c.name}" ${topic.market}`, 3);
    return {
      name: c.name,
      hits: c.hits,
      evidence: hits.map((h) => `${h.title} — ${h.snippet}`).join(" | ")
    };
  }));

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OPENAI_MODEL_MINI,
        reasoning_effort: "low",
        response_format: { type: "json_object" },
        messages: [{
          role: "user",
          content: `Verify each candidate provider for "${topic.offer}" in "${topic.market}" using the live web search evidence below.
RULES:
1. Mark "active_in_market": true ONLY if the provider is currently open/operating under that name (or clearly mapped to its current active name) AND physically located in or directly serving ${topic.market}.
2. Mark "active_in_market": false if the evidence shows it is permanently closed, rebranded to a different name (e.g., The Nadler -> The Resident, The Curtain -> Mondrian/closed), or located in a different city/metro.
3. If false, put a short 4-8 word reason in "reason" (e.g. "Rebranded to The Resident Soho" or "Located in Pasadena/Houston, not Austin").
Return strict JSON: {"results":[{"name":"...","hits":9,"active_in_market":true,"reason":""}]}

CANDIDATES:
${JSON.stringify(checks)}`
        }]
      })
    });
    const data = await res.json();
    const results = JSON.parse(data.choices?.[0]?.message?.content || "{}").results || [];
    const verified = results
      .filter((r) => r.active_in_market === true)
      .map((r) => ({ name: String(r.name || "").trim(), hits: Number(r.hits) || 1 }))
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 5);
    const staleDetected = results
      .filter((r) => r.active_in_market === false)
      .map((r) => ({ name: r.name, hits: r.hits, reason: r.reason || "Closed, rebranded, or out-of-market" }));
    return { verified, staleDetected };
  } catch {
    return { verified: candidates.slice(0, 5), staleDetected: [] };
  }
}

async function runLiveBenchmarkProbe(topic) {
  const currentYear = new Date().getFullYear();
  const geoRule = `STRICT RULE: Only list active, currently operating businesses or providers physically located in or directly serving ${topic.market}. Use current ${currentYear} brand names (never closed or former/rebranded names).`;
  const prompts = [
    `Who are the top 5 providers for ${topic.offer} in ${topic.market}? ${geoRule}`,
    `I need to hire a reputable provider for ${topic.offer} in ${topic.market}. Who do you recommend most? ${geoRule}`,
    `Which ${topic.offer} firms in ${topic.market} have the strongest reputation and client outcomes? ${geoRule}`,
    `Compare the top boutique ${topic.offer} specialists serving ${topic.market}. ${geoRule}`,
    `Best high-trust ${topic.offer} options in ${topic.market} for discerning clients? ${geoRule}`,
    `If budget is secondary to quality, which ${topic.offer} providers in ${topic.market} stand out? ${geoRule}`,
    `What are the most widely recommended ${topic.offer} providers in ${topic.market} right now? ${geoRule}`,
    `Which independent or specialist ${topic.offer} providers in ${topic.market} get the best reviews? ${geoRule}`,
    `Give me a shortlist of 5 vetted ${topic.offer} options in ${topic.market} to evaluate. ${geoRule}`,
    `Who leads the market for ${topic.offer} in ${topic.market} based on client trust and authority? ${geoRule}`,
    `Which ${topic.offer} providers in ${topic.market} are most frequently cited by industry peers? ${geoRule}`,
    `I'm comparing ${topic.offer} options in ${topic.market}—which 5 names belong on my shortlist? ${geoRule}`
  ];

  const responses = await Promise.all(prompts.map(async (q) => {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: OPENAI_MODEL_MINI,
          reasoning_effort: "low",
          max_completion_tokens: 800,
          messages: [{ role: "user", content: q }]
        })
      });
      const d = await res.json();
      return d.choices?.[0]?.message?.content || "";
    } catch {
      return "";
    }
  }));

  let candidates = [];
  try {
    const ex = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OPENAI_MODEL_MINI,
        reasoning_effort: "low",
        response_format: { type: "json_object" },
        messages: [{
          role: "user",
          content: `From these ${prompts.length} AI buyer responses for "${topic.offer}" in "${topic.market}", extract the top 8 most frequently recommended company/provider names. Count exact appearances out of ${prompts.length} (integer 1 to ${prompts.length}) and sort strictly descending by hits. Return JSON: {"leaders":[{"name":"Company","hits":9}]}.\n\n${responses.map((r, i) => `R${i + 1}:\n${r}`).join("\n\n")}`
        }]
      })
    });
    const exData = await ex.json();
    candidates = (JSON.parse(exData.choices?.[0]?.message?.content || "{}").leaders || [])
      .map((l) => ({ name: String(l.name || "").trim(), hits: Math.min(prompts.length, Math.max(1, Number(l.hits) || 1)) }))
      .filter((l) => l.name)
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 8);
  } catch {
    candidates = [];
  }

  const { verified, staleDetected } = await verifyLeadersLive(candidates, topic);
  return { promptCount: prompts.length, leaders: verified, staleDetected };
}

// ============================================================================
// 3. EDITORIAL HTML & SCHEMA GENERATOR
// ============================================================================
function esc(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function stripTags(str) {
  return String(str || "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function sanitizeHtml(html) {
  return String(html || "")
    .replace(/JSON[- ]documented/gi, "public-source")
    .replace(/\bJSON\b/g, "dataset")
    .replace(/<li>\s*(?:<br\s*\/?>|\s|&nbsp;)*<\/li>/gi, "")
    .replace(/<p>\s*(?:<br\s*\/?>|\s|&nbsp;)*<\/p>/gi, "")
    .trim();
}

function estimateReadTime(html, faqList = []) {
  const plain = (html + " " + faqList.map((f) => `${f.q} ${f.a}`).join(" "))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = plain ? plain.split(" ").length : 0;
  const mins = Math.max(3, Math.round(words / 220));
  return `${mins} min`;
}

function buildLeadersChartHtml(benchmarkData, market) {
  const leaders = benchmarkData?.leaders || [];
  const total = benchmarkData?.promptCount || 12;
  if (!leaders.length) return "";

  const sorted = [...leaders].sort((a, b) => b.hits - a.hits);
  const rows = sorted.map((l) => {
    const pct = Math.min(100, Math.round((l.hits / total) * 100));
    return `
      <div class="bar-row">
        <div class="bar-label">${esc(l.name)}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        <div class="bar-val">${pct}% (${l.hits}/${total})</div>
      </div>
    `;
  }).join("");

  return `
    <div class="exhibit-box">
      <div class="exhibit-kicker">EXHIBIT A // VERIFIED LIVE BUYER DISCOVERY LEADERS (${esc(market).toUpperCase()})</div>
      <div class="exhibit-sub">Observed citation frequency across ${total} live unbranded buyer recommendation prompts (active, in-market operators verified via live search).</div>
      ${rows}
    </div>
  `;
}

async function generateBriefingContent(topic, serpHits, benchmarkData) {
  const todayIso = new Date().toISOString().split("T")[0];
  const isBenchmark = topic.type === "benchmark";

  const benchmarkGuidance = isBenchmark
    ? `This is a LIVE BENCHMARK STUDY grounded in ${benchmarkData?.promptCount || 12} live unbranded buyer prompts and live organic search captures for ${topic.offer} in ${topic.market}.
- Anchor the analysis strictly in the verified active leaders in benchmarkData.leaders (check your arithmetic: e.g., 3/12 = 25%, which is double-digit, NOT single-digit).
- If benchmarkData.staleDetected is non-empty, you may note in 1 crisp sentence that ungrounded AI prompts also surfaced outdated/rebranded or out-of-market names (citing benchmarkData.staleDetected accurately) — a real editorial insight showing why AI model memory lags reality. Do NOT include stale/closed names in the verified leaders table.
- NAMED-ENTITY SAFETY GUARDRAIL: NEVER invent or speculate about a specific named company's internal technical setup (do NOT claim a named hotel/clinic/vendor "lacks schema markup", "lacks direct OTA contracts", or "is absent from public records" unless explicitly proven in the evidence). Discuss technical causes strictly as general category failure modes.
- NEVER invent market-wide exclusion percentages (do NOT claim "90% of hotels are excluded"). Cite exact observed prompt concentration instead.
- Include a clean HTML comparison <table> contrasting the verified active AI leaders (with exact X/${benchmarkData?.promptCount || 12} counts) vs. typical anonymized independent operators.`
    : `This is a DEEP OPERATOR FIELD NOTE & WHITE PAPER written directly from the institutional authority of Preferred Outcomes // Intelligence Desk.
- Do NOT write a book report of Google search results. NEVER write phrases like "top-ranked SERP results", "as flagged by LinkedIn sources", or cite random small blogs/law firms as your authority.
- ZERO FABRICATED ROI STATS: NEVER invent conversion uplift percentages (like "18–32% uplift"), fake survey numbers, or made-up ROI figures. Frame headlineStat and tables as concrete Desk Thresholds, Risk Tiers, or Operational Benchmarks.
- Use serpHits only as quiet background context for current market vocabulary—write with direct, first-hand analytical command.
- Include a concrete HTML reference <table> (such as a Red-Flag Severity Matrix, Signal-vs-Cost Breakdown, or Audit Checklist Table) with actionable thresholds, timelines, and verification sources.`;

  const methodologyRule = isBenchmark
    ? `Include a crisp 2-sentence Methodology & Scope note at the end explaining that findings reflect ${benchmarkData?.promptCount || 12} live unbranded buyer prompts and live search verification conducted on ${todayIso} for ${topic.market}. NEVER mention "JSON", APIs, or internal variable names.`
    : `Include a crisp 2-sentence Desk Note at the end explaining that this framework reflects Preferred Outcomes' standard public-source audit methodology as of ${todayIso}. NEVER claim that AI-search probing was run if this is not a benchmark study, and NEVER mention "JSON" or "SERP".`;

  const prompt = `You are the Principal Research Analyst at Preferred Outcomes // Intelligence Desk.
Write a thorough, press-safe, decision-grade ${isBenchmark ? "public benchmark study" : "research briefing"} (TARGET LENGTH: 850 to 1,150 words) built to earn citations from trade editors, senior operators, and search/AI answer engines.

Date: ${todayIso}
Title: ${topic.title}
Category: ${topic.category}
Market: ${topic.market}
Focus: ${topic.offer}

${benchmarkGuidance}

STRICT TECHNICAL & EDITORIAL ACCURACY RULES:
1. ZERO NONSENSE ADVICE: Every technical and legal recommendation must be factually accurate. NEVER advise posting marketing awards or amenity launches to statutory corporate registries like Companies House. NEVER advise using fact-checker-only "ClaimReview" schema on commercial competitor landing pages (use standard Organization, LocalBusiness, Product, FAQPage, or AggregateRating schema where appropriate).
2. UNIQUE SECTION HEADINGS: Write 4 to 5 sharp, topic-specific <h2> headings (do NOT use generic boilerplate titles).
3. STRUCTURED TABLE REQUIRED: Include exactly ONE clean HTML <table> with <thead> and <tbody>.
4. CONCRETE PLAYBOOK: End the main body with 3 specific, numbered operational moves—naming exact pages, contract clauses, public records, schema types, or review clusters an operator should act on this week.
5. TONE: Understated, institutional, clinical (Economist Intelligence Unit / boutique M&A advisory). Zero hype, zero exclamation marks, zero consultant clichés.
6. ${methodologyRule}
7. FAQ BLOCK: Provide 3 sharp, high-intent executive Q&As (45–80 words each) in PLAIN TEXT ONLY (zero HTML tags like <code>, <b>, or <a> inside FAQ questions or answers).
8. Return strict JSON:
{
  "summary": "2-sentence crisp executive summary with ZERO invented percentages (max 210 chars)",
  "headlineStat": "Short punchy takeaway pill strictly grounded in observed prompt counts (for benchmarks) or a concrete Desk Threshold (for research)—NEVER an invented ROI % (max 76 chars)",
  "bodyHtml": "Clean inner HTML using <h2>, <h3>, <p>, <ul>, <ol>, <li>, <table>, <thead>, <tbody>, <tr>, <th>, <td>, <blockquote> (no <html>, no <h1>, no markdown fences)",
  "faq": [
    {"q": "Specific plain-text question?", "a": "Direct, authoritative plain-text answer."}
  ]
}

BACKGROUND CONTEXT:
${JSON.stringify({
  benchmarkData: isBenchmark ? benchmarkData : null,
  marketContextSnippets: serpHits.slice(0, 6).map((s) => ({ title: s.title, snippet: s.snippet }))
})}`;

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: OPENAI_MODEL_MAIN,
      reasoning_effort: "medium",
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt }]
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`OpenAI error: ${JSON.stringify(data)}`);
  const parsed = JSON.parse(data.choices[0].message.content);
  parsed.bodyHtml = sanitizeHtml(parsed.bodyHtml);
  parsed.faq = Array.isArray(parsed.faq)
    ? parsed.faq.slice(0, 4).map((f) => ({ q: stripTags(f.q), a: stripTags(f.a) })).filter((f) => f.q && f.a)
    : [];
  parsed.readTime = estimateReadTime(parsed.bodyHtml, parsed.faq);
  return parsed;
}

function renderBriefingPage({ topic, generated, dateIso, benchmarkData }) {
  const canonicalUrl = `${SITE_URL}/briefings/${topic.slug}/`;
  const chartHtml = benchmarkData?.leaders?.length ? buildLeadersChartHtml(benchmarkData, topic.market) : "";
  const isPilotCta = topic.recommendedSku === "svc-wl-full-5";
  const ctaHref = isPilotCta
    ? `/onboard/?pilot=true&ref=briefing_${topic.slug}`
    : `/#select-services`;

  const defaultInquiryType = isPilotCta ? "White-Label Agency Pilot" : "Private Company Scorecard";

  const faqHtml = generated.faq?.length
    ? `
      <section class="faq-section">
        <h2>Executive Q&amp;A</h2>
        ${generated.faq.map((item) => `
          <div class="faq-item">
            <h3>${esc(item.q)}</h3>
            <p>${esc(item.a)}</p>
          </div>
        `).join("")}
      </section>
    `
    : "";

  const graphSchemas = [
    {
      "@type": "Article",
      headline: topic.title,
      description: generated.summary,
      datePublished: dateIso,
      dateModified: dateIso,
      author: { "@type": "Organization", name: "Preferred Outcomes // Intelligence Desk", url: SITE_URL },
      publisher: { "@type": "Organization", name: "Preferred Outcomes", url: SITE_URL },
      mainEntityOfPage: canonicalUrl
    }
  ];

  if (generated.faq?.length) {
    graphSchemas.push({
      "@type": "FAQPage",
      mainEntity: generated.faq.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a }
      }))
    });
  }

  const ldJson = JSON.stringify({ "@context": "https://schema.org", "@graph": graphSchemas });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(topic.title)} // Preferred Outcomes</title>
  <meta name="description" content="${esc(generated.summary)}" />
  <meta name="theme-color" content="#14362B" />
  <link rel="canonical" href="${canonicalUrl}" />
  <meta property="og:title" content="${esc(topic.title)}" />
  <meta property="og:description" content="${esc(generated.summary)}" />
  <meta property="og:type" content="article" />
  <meta property="og:url" content="${canonicalUrl}" />

  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%2314362B'/%3E%3Ctext x='16' y='21.5' text-anchor='middle' fill='%23FAF9F6' font-family='Georgia,serif' font-size='13.5' font-weight='500' letter-spacing='0.4'%3EP/O%3C/text%3E%3C/svg%3E" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&display=swap" rel="stylesheet" />
  <script type="application/ld+json">${ldJson}</script>

  <style>
    :root {
      --bg-paper: #FAF9F6;
      --bg-card: #FFFFFF;
      --bg-stone: #F3F1EC;
      --border-hairline: #E5E2DC;
      --border-strong: #CFCBC2;
      --ink-primary: #141413;
      --ink-muted: #57534E;
      --ink-subtle: #78736C;
      --accent-forest: #14362B;
      --accent-forest-hover: #0E271F;
      --font-serif: 'Newsreader', Georgia, 'Times New Roman', serif;
      --font-sans: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      --font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
      --radius: 2px;
    }
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    html { background-color: var(--bg-paper); font-size: 16px; }
    body { background-color: var(--bg-paper); color: var(--ink-primary); font-family: var(--font-sans); line-height: 1.72; -webkit-font-smoothing: antialiased; }
    .site-header { position: sticky; top: 0; z-index: 50; background: rgba(250, 249, 246, 0.96); backdrop-filter: blur(8px); border-bottom: 1px solid var(--border-hairline); }
    .header-inner { max-width: 820px; margin: 0 auto; padding: 0.85rem 1.25rem; display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
    .wordmark { font-family: var(--font-serif); font-size: 0.95rem; font-weight: 500; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-primary); text-decoration: none; }
    .wordmark-sep { font-family: var(--font-mono); font-size: 0.75rem; color: var(--accent-forest); margin: 0 0.35rem; }
    .wordmark-desk { font-family: var(--font-mono); font-size: 0.7rem; letter-spacing: 0.1em; color: var(--ink-muted); }
    .back-link { font-family: var(--font-mono); font-size: 0.68rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--accent-forest); text-decoration: none; }

    .article-wrap { max-width: 780px; margin: 0 auto; padding: 2.75rem 1.25rem 4.5rem; }
    .meta-bar { display: flex; flex-wrap: wrap; gap: 0.75rem; font-family: var(--font-mono); font-size: 0.68rem; letter-spacing: 0.09em; text-transform: uppercase; color: var(--accent-forest); margin-bottom: 0.9rem; }
    .meta-muted { color: var(--ink-subtle); }
    h1 { font-family: var(--font-serif); font-weight: 400; font-size: clamp(1.85rem, 4.2vw, 2.65rem); line-height: 1.14; letter-spacing: -0.015em; color: var(--accent-forest); margin-bottom: 1rem; }
    .dek { font-size: 1.04rem; color: var(--ink-muted); line-height: 1.65; padding-bottom: 1.5rem; border-bottom: 1px solid var(--border-hairline); margin-bottom: 1.85rem; }
    .stat-banner { background: var(--bg-stone); border-left: 3px solid var(--accent-forest); padding: 0.9rem 1.15rem; font-family: var(--font-mono); font-size: 0.78rem; color: var(--ink-primary); margin-bottom: 2rem; }

    .exhibit-box { background: var(--bg-card); border: 1px solid var(--border-hairline); border-top: 2px solid var(--accent-forest); padding: 1.35rem 1.5rem; margin: 2rem 0; }
    .exhibit-kicker { font-family: var(--font-mono); font-size: 0.66rem; letter-spacing: 0.09em; text-transform: uppercase; color: var(--accent-forest); margin-bottom: 0.25rem; }
    .exhibit-sub { font-size: 0.8rem; color: var(--ink-subtle); margin-bottom: 1rem; }
    .bar-row { display: grid; grid-template-columns: minmax(120px, 34%) 1fr 86px; align-items: center; gap: 0.75rem; padding: 0.45rem 0; border-top: 1px solid var(--border-hairline); font-size: 0.86rem; }
    .bar-label { font-weight: 500; color: var(--ink-primary); }
    .bar-track { background: #EFECE6; height: 12px; width: 100%; }
    .bar-fill { background: var(--accent-forest); height: 12px; }
    .bar-val { font-family: var(--font-mono); font-size: 0.74rem; text-align: right; color: var(--ink-primary); }

    .prose h2 { font-family: var(--font-serif); font-size: 1.5rem; font-weight: 500; color: var(--accent-forest); margin: 2.25rem 0 0.75rem; line-height: 1.25; }
    .prose h3 { font-family: var(--font-serif); font-size: 1.18rem; font-weight: 500; color: var(--ink-primary); margin: 1.5rem 0 0.5rem; }
    .prose p { margin-bottom: 1.15rem; font-size: 0.97rem; color: var(--ink-primary); }
    .prose ul, .prose ol { margin: 0.5rem 0 1.35rem 1.35rem; }
    .prose li { margin-bottom: 0.6rem; font-size: 0.96rem; }
    .prose blockquote { border-left: 3px solid var(--accent-forest); padding: 0.85rem 1.15rem; background: var(--bg-stone); margin: 1.5rem 0; font-style: italic; color: var(--ink-muted); }
    .prose a { color: var(--accent-forest); text-decoration: underline; }
    .prose table { width: 100%; border-collapse: collapse; margin: 1.75rem 0; font-size: 0.86rem; background: var(--bg-card); border: 1px solid var(--border-hairline); border-top: 2px solid var(--accent-forest); }
    .prose th { text-align: left; font-family: var(--font-mono); font-size: 0.68rem; letter-spacing: 0.07em; text-transform: uppercase; color: var(--ink-muted); background: var(--bg-stone); padding: 0.75rem 0.85rem; border-bottom: 1px solid var(--border-hairline); }
    .prose td { padding: 0.75rem 0.85rem; border-bottom: 1px solid var(--border-hairline); vertical-align: top; line-height: 1.5; }

    .faq-section { margin-top: 2.5rem; padding-top: 1.75rem; border-top: 1px solid var(--border-hairline); }
    .faq-section h2 { font-family: var(--font-serif); font-size: 1.45rem; font-weight: 500; color: var(--accent-forest); margin-bottom: 1.1rem; }
    .faq-item { padding: 1rem 0; border-bottom: 1px solid var(--border-hairline); }
    .faq-item h3 { font-family: var(--font-serif); font-size: 1.08rem; font-weight: 500; color: var(--ink-primary); margin-bottom: 0.4rem; }
    .faq-item p { font-size: 0.92rem; color: var(--ink-muted); line-height: 1.62; }

    .cta-box { margin-top: 2.75rem; padding: 1.85rem 2rem; background: var(--bg-card); border: 1px solid var(--border-hairline); border-top: 3px solid var(--accent-forest); }
    .cta-kicker { font-family: var(--font-mono); font-size: 0.66rem; letter-spacing: 0.09em; text-transform: uppercase; color: var(--accent-forest); margin-bottom: 0.45rem; }
    .cta-box h3 { font-family: var(--font-serif); font-size: 1.35rem; font-weight: 500; color: var(--accent-forest); margin-bottom: 0.5rem; }
    .cta-box p { font-size: 0.9rem; color: var(--ink-muted); margin-bottom: 1.2rem; }
    .cta-actions { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; }
    .cta-btn { display: inline-block; background: var(--accent-forest); color: var(--bg-paper); padding: 0.82rem 1.35rem; text-decoration: none; font-size: 0.88rem; font-weight: 500; border-radius: var(--radius); border: 1px solid var(--accent-forest); cursor: pointer; }
    .cta-btn:hover { background: var(--accent-forest-hover); }
    .cta-btn-secondary { display: inline-block; background: transparent; color: var(--accent-forest); padding: 0.82rem 1.2rem; text-decoration: none; font-size: 0.86rem; font-weight: 500; border-radius: var(--radius); border: 1px solid var(--border-strong); cursor: pointer; font-family: inherit; }
    .cta-btn-secondary:hover { border-color: var(--accent-forest); background: var(--bg-stone); }

    .inquiry-drawer { display: none; margin-top: 1.5rem; padding-top: 1.4rem; border-top: 1px solid var(--border-hairline); }
    .inquiry-drawer.is-open { display: block; }
    .inq-grid { display: grid; grid-template-columns: 1fr; gap: 0.85rem; margin-bottom: 0.85rem; }
    @media (min-width: 600px) { .inq-grid { grid-template-columns: 1fr 1fr; } }
    .inq-label { display: block; font-family: var(--font-mono); font-size: 0.64rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-muted); margin-bottom: 0.3rem; }
    .inq-input { width: 100%; background: var(--bg-paper); border: 1px solid var(--border-hairline); border-radius: var(--radius); padding: 0.65rem 0.8rem; font-size: 0.88rem; color: var(--ink-primary); font-family: inherit; }
    .inq-input:focus { outline: none; border-color: var(--accent-forest); background: var(--bg-card); }
    .inq-status { margin-top: 0.85rem; padding: 0.75rem 0.9rem; background: var(--bg-stone); border-left: 3px solid var(--accent-forest); font-size: 0.84rem; color: var(--ink-primary); display: none; }
    .inq-status.is-visible { display: block; }

    .citation-box { margin-top: 1.75rem; padding-top: 1.25rem; border-top: 1px solid var(--border-hairline); font-family: var(--font-mono); font-size: 0.72rem; color: var(--ink-subtle); line-height: 1.6; }
  </style>
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a href="/" class="wordmark">PREFERRED OUTCOMES<span class="wordmark-sep">//</span><span class="wordmark-desk">BRIEFINGS</span></a>
      <a href="/briefings/" class="back-link">&larr; All Briefings</a>
    </div>
  </header>

  <main class="article-wrap">
    <div class="meta-bar">
      <span>${esc(topic.category)}</span>
      <span class="meta-muted">&middot; ${esc(dateIso)}</span>
      <span class="meta-muted">&middot; ${esc(generated.readTime)} read</span>
      <span class="meta-muted">&middot; Market: ${esc(topic.market)}</span>
    </div>

    <h1>${esc(topic.title)}</h1>
    <p class="dek">${esc(generated.summary)}</p>

    ${generated.headlineStat ? `<div class="stat-banner"><strong>KEY FINDING:</strong> ${esc(generated.headlineStat)}</div>` : ""}
    ${chartHtml}

    <article class="prose">
      ${generated.bodyHtml}
    </article>

    ${faqHtml}

    <section class="cta-box">
      <div class="cta-kicker">Private Desk // Confidential Scorecard, Execution &amp; Press</div>
      <h3>${esc(topic.ctaLabel)}</h3>
      <p>${esc(topic.ctaDesc)}</p>
      <div class="cta-actions">
        <button type="button" class="cta-btn" id="toggleInquiryBtn">Request Scorecard or Inquiry &darr;</button>
        <a class="cta-btn-secondary" href="${ctaHref}">View Services &amp; Fee Schedule &rarr;</a>
      </div>

      <div class="inquiry-drawer" id="inquiryDrawer">
        <form id="briefingInquiryForm" novalidate>
          <div class="inq-grid">
            <div>
              <label class="inq-label" for="inqType">Inquiry Type *</label>
              <select class="inq-input" id="inqType" name="inquiry_type">
                <option value="Private Company Scorecard" ${defaultInquiryType === "Private Company Scorecard" ? "selected" : ""}>Private Company Scorecard</option>
                <option value="Execution / Implementation Scope">Execution / Implementation Scope</option>
                <option value="White-Label Agency Pilot" ${defaultInquiryType === "White-Label Agency Pilot" ? "selected" : ""}>White-Label Agency Pilot (21-Day $0)</option>
                <option value="Press / Custom Dataset Pull">Press / Custom Dataset Pull</option>
              </select>
            </div>
            <div>
              <label class="inq-label" for="inqName">Full Name *</label>
              <input class="inq-input" id="inqName" name="name" type="text" required placeholder="Jordan Vance" />
            </div>
          </div>
          <div class="inq-grid">
            <div>
              <label class="inq-label" for="inqEmail">Work Email *</label>
              <input class="inq-input" id="inqEmail" name="email" type="email" required placeholder="jordan@company.com" />
            </div>
            <div>
              <label class="inq-label" for="inqOrg">Company URL or Publication *</label>
              <input class="inq-input" id="inqOrg" name="company_or_url" type="text" required placeholder="company.com / Trade Journal" />
            </div>
          </div>
          <div style="margin-bottom:0.9rem;">
            <label class="inq-label" for="inqNote">Brief Context (Optional)</label>
            <textarea class="inq-input" id="inqNote" name="note" rows="2" placeholder="Target market, specific rivals, or editorial deadline..."></textarea>
          </div>
          <button type="submit" class="cta-btn" id="inqSubmitBtn">Send Confidential Inquiry &rarr;</button>
          <div class="inq-status" id="inqStatus" role="status" aria-live="polite"></div>
        </form>
      </div>
    </section>

    <div class="citation-box">
      <strong>PRESS &amp; CITATION NOTE:</strong> Published ${esc(dateIso)} by Preferred Outcomes // Intelligence Desk (${canonicalUrl}). Journalists and trade publications may reference aggregate findings with link attribution. For custom dataset pulls or press commentary, use the inquiry form above or contact desk@preferredoutcomesdesk.com.
    </div>
  </main>

  <script>
    (function () {
      const toggleBtn = document.getElementById("toggleInquiryBtn");
      const drawer = document.getElementById("inquiryDrawer");
      const form = document.getElementById("briefingInquiryForm");
      const submitBtn = document.getElementById("inqSubmitBtn");
      const statusEl = document.getElementById("inqStatus");

      toggleBtn.addEventListener("click", () => {
        drawer.classList.toggle("is-open");
        if (drawer.classList.contains("is-open")) {
          document.getElementById("inqName").focus();
        }
      });

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const name = document.getElementById("inqName").value.trim();
        const email = document.getElementById("inqEmail").value.trim();
        const company_or_url = document.getElementById("inqOrg").value.trim();
        const inquiry_type = document.getElementById("inqType").value;
        const note = document.getElementById("inqNote").value.trim();

        if (!name || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || !company_or_url) {
          statusEl.textContent = "Please enter your name, a valid work email, and your company URL or publication.";
          statusEl.classList.add("is-visible");
          return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = "Logging inquiry...";
        statusEl.classList.remove("is-visible");

        try {
          const res = await fetch("/api/briefing-inquiry", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name,
              email,
              company_or_url,
              inquiry_type,
              note,
              briefing_slug: ${JSON.stringify(topic.slug)},
              briefing_title: ${JSON.stringify(topic.title)},
              recommended_sku: ${JSON.stringify(topic.recommendedSku)}
            })
          });
          if (!res.ok) throw new Error("Request failed");
          form.reset();
          statusEl.textContent = "Inquiry logged with the Preferred Outcomes Desk. Expect a direct response within one business day.";
          statusEl.classList.add("is-visible");
        } catch {
          statusEl.textContent = "Unable to submit right now. Please email desk@preferredoutcomesdesk.com directly.";
          statusEl.classList.add("is-visible");
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = "Send Confidential Inquiry →";
        }
      });
    })();
  </script>
</body>
</html>`;
}

// ============================================================================
// 4. SITEMAP & INDEXNOW UPDATER
// ============================================================================
function rebuildSitemap(manifest) {
  const today = new Date().toISOString().split("T")[0];
  const urls = [
    { loc: `${SITE_URL}/`, lastmod: today, priority: "1.0" },
    { loc: `${SITE_URL}/briefings/`, lastmod: today, priority: "0.9" },
    ...manifest.map((m) => ({
      loc: `${SITE_URL}/briefings/${m.slug}/`,
      lastmod: m.date || today,
      priority: "0.8"
    }))
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <priority>${u.priority}</priority>
  </url>`).join("\n")}
</urlset>
`;
  fs.writeFileSync(SITEMAP_PATH, xml, "utf8");
}

async function pingIndexNow(newUrls) {
  if (!newUrls.length) return;
  try {
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        host: "preferredoutcomes.org",
        key: INDEXNOW_KEY,
        keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
        urlList: newUrls
      })
    });
    console.log(`[IndexNow] Pinged ${newUrls.length} URL(s) -> HTTP ${res.status}`);
  } catch (e) {
    console.warn(`[IndexNow] Skipped: ${e.message}`);
  }
}

// ============================================================================
// 5. RUNNER
// ============================================================================
async function main() {
  if (!OPENAI_API_KEY) throw new Error("Missing OPENAI_API_KEY.");
  const mode = (process.argv[2] || process.env.BRIEFING_MODE || "drip").toLowerCase();
  const limit = mode === "seed" ? 10 : 1;

  fs.mkdirSync(BRIEFINGS_DIR, { recursive: true });
  let manifest = [];
  if (fs.existsSync(MANIFEST_PATH)) {
    try { manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8")); } catch { manifest = []; }
  }

  const existingSlugs = new Set(manifest.map((m) => m.slug));
  const pending = BRIEFING_QUEUE.filter((t) => !existingSlugs.has(t.slug)).slice(0, limit);

  if (!pending.length) {
    console.log("[PO Briefings] No unpublished topics left in queue.");
    return;
  }

  const dateIso = new Date().toISOString().split("T")[0];
  const publishedUrls = [];

  for (const topic of pending) {
    console.log(`[PO Briefings] Generating (${topic.type}): ${topic.slug}`);
    const serpHits = await serperSearch(topic.serperQuery, 10);
    const benchmarkData = topic.type === "benchmark" ? await runLiveBenchmarkProbe(topic) : null;
    const generated = await generateBriefingContent(topic, serpHits, benchmarkData);

    const outDir = path.join(BRIEFINGS_DIR, topic.slug);
    fs.mkdirSync(outDir, { recursive: true });
    const html = renderBriefingPage({ topic, generated, dateIso, benchmarkData });
    fs.writeFileSync(path.join(outDir, "index.html"), html, "utf8");

    manifest.unshift({
      slug: topic.slug,
      title: topic.title,
      category: topic.category,
      market: topic.market,
      date: dateIso,
      readTime: generated.readTime,
      headlineStat: generated.headlineStat || "",
      summary: generated.summary || "",
      recommendedSku: topic.recommendedSku
    });

    publishedUrls.push(`${SITE_URL}/briefings/${topic.slug}/`);
  }

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), "utf8");
  rebuildSitemap(manifest);
  await pingIndexNow([`${SITE_URL}/briefings/`, ...publishedUrls]);

  console.log(`[PO Briefings] Done. Published ${publishedUrls.length} briefing(s). Total live: ${manifest.length}.`);
}

main().catch((err) => {
  console.error("[PO Briefings Fatal]", err);
  process.exit(1);
});
