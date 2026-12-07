// ============================================================================
// PREFERRED OUTCOMES // AUTOMATED BRIEFINGS & BENCHMARK STUDY ENGINE
// Modes:
//   - seed : Publishes the 10-article launch seed (3 live benchmark studies + 7 research notes)
//   - drip : Publishes 1 next queued briefing/study (for automated Tue/Thu schedule)
// Automatically updates briefings/manifest.json, sitemap.xml, and pings IndexNow.
// ============================================================================

import fs from "fs";
import path from "path";

const { OPENAI_API_KEY, SERPER_API_KEY } = process.env;
const SITE_URL = "https://preferredoutcomes.org";
const INDEXNOW_KEY = "poindex2026key";

const ROOT = process.cwd();
const BRIEFINGS_DIR = path.join(ROOT, "briefings");
const MANIFEST_PATH = path.join(BRIEFINGS_DIR, "manifest.json");
const SITEMAP_PATH = path.join(ROOT, "sitemap.xml");

// ============================================================================
// 1. EDITORIAL QUEUE (FIRST 10 = LAUNCH SEED; REMAINDER = AUTOMATED TUE/THU DRIP)
// ============================================================================
const BRIEFING_QUEUE = [
  // --- LAUNCH SEED (1-10) ---
  {
    slug: "ai-search-visibility-boutique-hotels-london",
    type: "benchmark",
    category: "Benchmark Study",
    title: "AI-Search Visibility Across Independent London Boutique Hotels: Why 4.7★ Ratings Still Score 0% in ChatGPT",
    market: "Soho & Central London, UK",
    offer: "Luxury Boutique Hotel & Rooftop Bar",
    serperQuery: "best luxury boutique hotels Soho London",
    recommendedSku: "svc-mirror-audit",
    ctaLabel: "Request Your Property's Private AI-Search & Review Scorecard"
  },
  {
    slug: "ai-search-gap-cosmetic-dentistry-austin",
    type: "benchmark",
    category: "Benchmark Study",
    title: "Austin Cosmetic & Implant Dentistry Benchmark: The Hidden Gap Between 5.0★ Google Reviews and AI Recommendations",
    market: "Austin, TX",
    offer: "Porcelain Veneers & Dental Implants",
    serperQuery: "best cosmetic dentist porcelain veneers Austin TX",
    recommendedSku: "svc-geo-audit",
    ctaLabel: "Request Your Practice's Private GEO & Local Pack Scorecard"
  },
  {
    slug: "b2b-3pl-wms-ai-citation-benchmark-us",
    type: "benchmark",
    category: "Benchmark Study",
    title: "US 3PL & Warehouse Management Software (WMS) AI Citation Benchmark: Who Actually Owns Unbranded Buyer Prompts",
    market: "United States",
    offer: "3PL Warehouse Management Software (WMS)",
    serperQuery: "best 3PL warehouse management software WMS United States",
    recommendedSku: "svc-teardown",
    ctaLabel: "Request Your Platform's Private Competitive & AI-Search Teardown"
  },
  {
    slug: "why-chatgpt-recommends-competitors-over-5-star-businesses",
    type: "research",
    category: "AI-Search & GEO",
    title: "Why ChatGPT and Perplexity Recommend Rivals Over 5-Star Local Leaders (And How Citation Share Works)",
    market: "Global",
    offer: "AI-Search Visibility (GEO)",
    serperQuery: "AI search citation share local business ChatGPT recommendations",
    recommendedSku: "svc-geo-audit",
    ctaLabel: "Run an AI-Search (GEO) Visibility Audit on Your Market"
  },
  {
    slug: "white-label-client-intelligence-agency-retention-playbook",
    type: "research",
    category: "Competitive Intel",
    title: "The White-Label Intelligence Playbook: How Boutique Agencies Use Monday Client Dossiers to Cut Churn and Pitch Retainer Sprints",
    market: "North America & UK",
    offer: "White-Label Agency Intelligence",
    serperQuery: "SEO agency client retention reporting white label competitive intelligence",
    recommendedSku: "svc-wl-full-5",
    ctaLabel: "Activate a 21-Day White-Label Habit Test ($0)"
  },
  {
    slug: "low-star-review-clusters-as-competitive-acquisition-wedges",
    type: "research",
    category: "AI-Search & GEO",
    title: "Weaponizing Verified 1–3★ Rival Review Clusters: Turning Competitor Friction Into Direct Landing-Page Conversion",
    market: "Global",
    offer: "Competitive Perception & Review Intelligence",
    serperQuery: "analyzing competitor negative reviews customer friction positioning",
    recommendedSku: "svc-mirror-audit",
    ctaLabel: "Commission a 'Mirror' Perception Audit Against Your Top 5 Rivals"
  },
  {
    slug: "pre-acquisition-osint-checklist-mid-market-buyers",
    type: "research",
    category: "Due Diligence",
    title: "The Pre-LOI OSINT Due Diligence Checklist: 5 Public-Record Signals That Surface Before Formal Data Rooms Open",
    market: "North America & UK",
    offer: "Acquisition & Vendor OSINT Due Diligence",
    serperQuery: "OSINT commercial due diligence acquisition red flags public records",
    recommendedSku: "svc-target-osint",
    ctaLabel: "Commission a Confidential Target OSINT Dossier"
  },
  {
    slug: "commercial-lease-and-vendor-due-diligence-red-flags",
    type: "research",
    category: "Due Diligence",
    title: "Before You Sign a 3-Year Vendor or Commercial Lease: Auditing Billing Disputes, Liens, and Municipal Signals",
    market: "North America",
    offer: "Vendor & Commercial Site Diligence",
    serperQuery: "commercial lease landlord due diligence vendor billing dispute red flags",
    recommendedSku: "svc-target-osint",
    ctaLabel: "Run a Pre-Contract Vendor or Site OSINT Check"
  },
  {
    slug: "tracking-competitor-pricing-shifts-without-enterprise-bloat",
    type: "research",
    category: "Competitive Intel",
    title: "Tracking Competitor Pricing Shifts, Feature Velocity, and Hiring Signals Without a $40,000 Enterprise Software Stack",
    market: "Global",
    offer: "B2B Competitive Monitoring",
    serperQuery: "B2B competitive intelligence pricing changes tracking mid market",
    recommendedSku: "svc-weekly-brief",
    ctaLabel: "Start a Weekly Competitor Brief (Monday 06:00 Local)"
  },
  {
    slug: "executive-offer-diligence-reading-public-turnover-signals",
    type: "research",
    category: "Due Diligence",
    title: "Executive Offer Diligence: How Senior Hires Audit Post-Acquisition Restructuring, Leadership Turnover, and Customer Churn",
    market: "Global",
    offer: "Executive & Employer Diligence",
    serperQuery: "executive job offer due diligence post acquisition restructuring turnover signals",
    recommendedSku: "svc-employer-diligence",
    ctaLabel: "Commission a 24-Hour Executive & Employer Diligence Dossier"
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
    ctaLabel: "Request Your Clinic's Private AI-Search & Review Scorecard"
  },
  {
    slug: "ai-search-visibility-medspas-toronto-gta",
    type: "benchmark",
    category: "Benchmark Study",
    title: "Toronto & GTA Aesthetic Medspa Benchmark: How Regional Consolidators Capture 80% of Unbranded AI Prompts",
    market: "Toronto & Greater Toronto Area, ON",
    offer: "Injectables & Medical Aesthetics",
    serperQuery: "best medspa injectables laser Toronto GTA",
    recommendedSku: "svc-mirror-audit",
    ctaLabel: "Request Your Clinic's Private AI-Search Scorecard"
  },
  {
    slug: "b2b-legal-tech-ai-citation-benchmark-north-america",
    type: "benchmark",
    category: "Benchmark Study",
    title: "Legal Practice Management Software Benchmark: Which Mid-Market Platforms Dominate AI Buyer Shortlists",
    market: "United States & Canada",
    offer: "Legal Practice Management Software",
    serperQuery: "best legal practice management software mid size law firms",
    recommendedSku: "svc-teardown",
    ctaLabel: "Commission a Competitive & AI-Search Teardown"
  },
  {
    slug: "commercial-hvac-roofing-review-friction-benchmark",
    type: "benchmark",
    category: "Benchmark Study",
    title: "Commercial HVAC & Roofing Operators: How Unresolved Dispatch and Billing Reviews Erode Local AI Trust",
    market: "United States",
    offer: "Commercial HVAC & Roofing Maintenance",
    serperQuery: "commercial HVAC roofing contractor reviews facility maintenance",
    recommendedSku: "svc-local-audit",
    ctaLabel: "Run a Local Business & Perception Audit"
  }
];

// ============================================================================
// 2. LIVE DATA HELPERS (SERPER + AI-SEARCH BENCHMARK PROBER)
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

async function runLiveBenchmarkProbe(topic) {
  const prompts = [
    `Who are the top 5 providers for ${topic.offer} in ${topic.market}? Strictly list only providers physically operating in or directly serving ${topic.market}.`,
    `I need to hire a reputable provider for ${topic.offer} in ${topic.market}. Who do you recommend most?`,
    `Which ${topic.offer} firms in ${topic.market} have the strongest reputation and client outcomes?`,
    `Compare the top boutique ${topic.offer} specialists serving ${topic.market}.`,
    `Best high-trust ${topic.offer} options in ${topic.market}?`
  ];

  const responses = await Promise.all(prompts.map(async (q) => {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "gpt-4.1-mini",
          temperature: 0.3,
          max_tokens: 300,
          messages: [{ role: "user", content: q }]
        })
      });
      const d = await res.json();
      return d.choices?.[0]?.message?.content || "";
    } catch {
      return "";
    }
  }));

  let leaders = [];
  try {
    const ex = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [{
          role: "user",
          content: `From these 5 AI buyer responses for ${topic.offer} in ${topic.market}, extract the top 5 most frequently recommended company names and how many of the 5 responses mentioned each (1 to 5). Return JSON: {"leaders":[{"name":"Company","hits":4}]}.\n\n${responses.map((r, i) => `R${i + 1}:\n${r}`).join("\n\n")}`
        }]
      })
    });
    const exData = await ex.json();
    leaders = (JSON.parse(exData.choices?.[0]?.message?.content || "{}").leaders || []).slice(0, 5);
  } catch {
    leaders = [];
  }

  return { promptCount: prompts.length, leaders };
}

// ============================================================================
// 3. ARTICLE & BENCHMARK HTML GENERATOR
// ============================================================================
function esc(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildLeadersChartHtml(leaders, market) {
  if (!leaders || !leaders.length) return "";
  const rows = leaders.map((l) => {
    const pct = Math.min(100, Math.round(((l.hits || 1) / 5) * 100));
    return `
      <div class="bar-row">
        <div class="bar-label">${esc(l.name)}</div>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        <div class="bar-val">${pct}% (${l.hits}/5)</div>
      </div>
    `;
  }).join("");

  return `
    <div class="exhibit-box">
      <div class="exhibit-kicker">EXHIBIT A // LIVE UNBRANDED AI-SEARCH CITATION LEADERS (${esc(market).toUpperCase()})</div>
      <div class="exhibit-sub">Observed citation frequency across 5 live unbranded buyer recommendation prompts.</div>
      ${rows}
    </div>
  `;
}

async function generateBriefingContent(topic, serpHits, benchmarkData) {
  const todayIso = new Date().toISOString().split("T")[0];
  const prompt = `You are the Chief Research Analyst at Preferred Outcomes // Intelligence Desk.
Write an authoritative, editorial, zero-fluff ${topic.type === "benchmark" ? "public benchmark study" : "operator research briefing"} designed to be cited by trade journalists, industry newsletters, and AI search engines.

Date: ${todayIso}
Title: ${topic.title}
Category: ${topic.category}
Market: ${topic.market}
Focus: ${topic.offer}

STRICT RULES:
1. Ground every named firm, SERP observation, and AI-citation metric strictly in the JSON evidence below. NEVER invent survey percentages or fake study counts (do not claim "we surveyed 500 companies" — cite the exact live prompt/SERP evidence provided).
2. Keep underperforming local operators anonymized unless referencing the top observed AI/SERP leaders from the evidence.
3. Tone: understated, institutional, sharp (think Economist / McKinsey / boutique intelligence desk). Zero hype, zero exclamation marks, zero generic filler.
4. Structure the HTML body cleanly with <h2>, <h3>, <p>, <ul>, <li>, and <blockquote>. Include:
   - Executive Findings (3 crisp bullets with bold lead-ins)
   - Market Mechanics & Where Buyers Actually Look
   - Structural Blind Spots Observed in Live Capture
   - 3 Executable Counter-Moves for Operators & Agencies
   - Methodology & Verification Note (2 sentences explaining live SERP + unbranded AI-search probing)
5. Return strict JSON:
{
  "summary": "2-sentence crisp meta/card summary (max 190 chars)",
  "headlineStat": "Short punchy metric pill grounded in evidence (max 68 chars)",
  "readTime": "5 min",
  "bodyHtml": "Clean inner HTML only (no <html>, no <h1>, no markdown fences)"
}

EVIDENCE JSON:
${JSON.stringify({ serpHits: serpHits.slice(0, 8), benchmarkData })}`;

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4.1",
      temperature: 0.25,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt }]
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`OpenAI error: ${JSON.stringify(data)}`);
  return JSON.parse(data.choices[0].message.content);
}

function renderBriefingPage({ topic, generated, dateIso, benchmarkData }) {
  const canonicalUrl = `${SITE_URL}/briefings/${topic.slug}/`;
  const chartHtml = benchmarkData?.leaders?.length ? buildLeadersChartHtml(benchmarkData.leaders, topic.market) : "";
  const isPilotCta = topic.recommendedSku === "svc-wl-full-5";
  const ctaHref = isPilotCta
    ? `/onboard/?pilot=true&ref=briefing_${topic.slug}`
    : `/#select-services`;

  const ldJson = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Article",
    headline: topic.title,
    description: generated.summary,
    datePublished: dateIso,
    dateModified: dateIso,
    author: { "@type": "Organization", name: "Preferred Outcomes // Intelligence Desk", url: SITE_URL },
    publisher: { "@type": "Organization", name: "Preferred Outcomes", url: SITE_URL },
    mainEntityOfPage: canonicalUrl
  });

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
    .bar-row { display: grid; grid-template-columns: minmax(120px, 34%) 1fr 78px; align-items: center; gap: 0.75rem; padding: 0.45rem 0; border-top: 1px solid var(--border-hairline); font-size: 0.86rem; }
    .bar-label { font-weight: 500; color: var(--ink-primary); }
    .bar-track { background: #EFECE6; height: 12px; width: 100%; }
    .bar-fill { background: var(--accent-forest); height: 12px; }
    .bar-val { font-family: var(--font-mono); font-size: 0.74rem; text-align: right; color: var(--ink-primary); }

    .prose h2 { font-family: var(--font-serif); font-size: 1.5rem; font-weight: 500; color: var(--accent-forest); margin: 2.1rem 0 0.75rem; line-height: 1.25; }
    .prose h3 { font-family: var(--font-serif); font-size: 1.18rem; font-weight: 500; color: var(--ink-primary); margin: 1.5rem 0 0.5rem; }
    .prose p { margin-bottom: 1.1rem; font-size: 0.97rem; color: var(--ink-primary); }
    .prose ul, .prose ol { margin: 0.5rem 0 1.25rem 1.35rem; }
    .prose li { margin-bottom: 0.55rem; font-size: 0.96rem; }
    .prose blockquote { border-left: 3px solid var(--accent-forest); padding: 0.75rem 1.1rem; background: var(--bg-stone); margin: 1.4rem 0; font-style: italic; color: var(--ink-muted); }
    .prose a { color: var(--accent-forest); text-decoration: underline; }

    .cta-box { margin-top: 2.75rem; padding: 1.85rem 2rem; background: var(--bg-card); border: 1px solid var(--border-hairline); border-top: 3px solid var(--accent-forest); }
    .cta-kicker { font-family: var(--font-mono); font-size: 0.66rem; letter-spacing: 0.09em; text-transform: uppercase; color: var(--accent-forest); margin-bottom: 0.45rem; }
    .cta-box h3 { font-family: var(--font-serif); font-size: 1.35rem; font-weight: 500; color: var(--accent-forest); margin-bottom: 0.5rem; }
    .cta-box p { font-size: 0.9rem; color: var(--ink-muted); margin-bottom: 1.2rem; }
    .cta-btn { display: inline-block; background: var(--accent-forest); color: var(--bg-paper); padding: 0.82rem 1.35rem; text-decoration: none; font-size: 0.9rem; font-weight: 500; border-radius: var(--radius); }
    .cta-btn:hover { background: var(--accent-forest-hover); }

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
      <span class="meta-muted">&middot; ${esc(generated.readTime || "5 min")} read</span>
      <span class="meta-muted">&middot; Market: ${esc(topic.market)}</span>
    </div>

    <h1>${esc(topic.title)}</h1>
    <p class="dek">${esc(generated.summary)}</p>

    ${generated.headlineStat ? `<div class="stat-banner"><strong>KEY FINDING:</strong> ${esc(generated.headlineStat)}</div>` : ""}
    ${chartHtml}

    <article class="prose">
      ${generated.bodyHtml}
    </article>

    <section class="cta-box">
      <div class="cta-kicker">Private Desk // Confidential Scorecard &amp; Execution</div>
      <h3>${esc(topic.ctaLabel)}</h3>
      <p>
        Want to see exactly where your business or client roster lands against local and AI-search rivals—or need a confidential OSINT or competitive brief delivered in 24–48 hours?
      </p>
      <a class="cta-btn" href="${ctaHref}">${esc(topic.ctaLabel)} &rarr;</a>
    </section>

    <div class="citation-box">
      <strong>PRESS &amp; CITATION NOTE:</strong> Published ${esc(dateIso)} by Preferred Outcomes // Intelligence Desk (${canonicalUrl}). Journalists and trade publications may reference aggregate findings with link attribution. For custom dataset pulls or press commentary, contact desk@preferredoutcomesdesk.com.
    </div>
  </main>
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
      readTime: generated.readTime || "5 min",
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
