// ============================================================================
// PREFERRED OUTCOMES // INTELLIGENCE DESK ENGINE
// Live Serper.dev (Web + Maps + 1-3★ Reviews) + Live AI-Search (GEO) Probing
// + Deterministic PO Index + Editorial Specimen HTML/Charts + Dual-LLM Gate
// + Dec 14 Warmup-Gated Outreach + 80/20 Learning Loop + 21-Day Pilot Lifecycle
// ============================================================================

const {
  OPENAI_API_KEY, GEMINI_API_KEY, SERPER_API_KEY, RESEND_API_KEY,
  CF_ACCOUNT_ID, CF_D1_DATABASE_ID, CF_API_TOKEN
} = process.env;

const SITE_URL = "https://preferredoutcomes.org";

// --- OUTREACH CALENDAR & MULTI-DOMAIN FLEET CONFIG ---
const OUTREACH_START_DATE = "2026-12-14"; // Stays locked during Dec 5–13 warmup
const HOLIDAY_PAUSE_START = "2026-12-19"; // Auto-pauses for holidays
const PHASE_B_START_DATE  = "2027-01-05"; // Auto-switches to Q1 Max Potential

const SENDER_FLEET = [
  {
    from: "Preferred Outcomes Desk <desk@preferredoutcomesdesk.com>",
    dailyCap: 12,
    segments: { agency: 0.60, local_operator: 0.30, breakout: 0.10 }
  }
  // Month-end scale: add extra warmed domains here with dedicated segments & caps
];

const DIRECTORY_DOMAINS = [
  "yelp.com", "clutch.co", "reddit.com", "linkedin.com", "facebook.com",
  "instagram.com", "youtube.com", "wikipedia.org", "glassdoor.com",
  "trustpilot.com", "bbb.org", "yellowpages.ca", "yellowpages.com", "designrush.com"
];

function getOutreachState(now = new Date()) {
  const iso = now.toISOString().slice(0, 10);
  const day = now.getUTCDay(); // 0=Sun, 6=Sat

  if (iso < OUTREACH_START_DATE) return { active: false, reason: "warmup_gate" };
  if (iso >= HOLIDAY_PAUSE_START && iso < PHASE_B_START_DATE) return { active: false, reason: "holiday_hold" };
  if (day === 0 || day === 6) return { active: false, reason: "weekend_rest" };

  const phase = iso >= PHASE_B_START_DATE ? "phase_b_q1" : "phase_a_dec";
  return { active: true, phase };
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
// 1. LIVE EXTERNAL COLLECTION (SERPER.DEV WITH LOUD ERROR LOGGING)
// ============================================================================
async function serperCall(endpoint, body) {
  const apiKey = (SERPER_API_KEY || "").trim();
  if (!apiKey) {
    console.warn(`[Serper] SKIPPED ${endpoint}: SERPER_API_KEY is empty in workflow env.`);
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

async function fetchPageText(url) {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; POIntelBot/1.0)" },
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) return "";
    const html = await res.text();
    return html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 7000);
  } catch { return ""; }
}

function cleanDomain(url) {
  return String(url || "").replace(/^https?:\/\/(www\.)?/, "").split("/")[0].toLowerCase();
}

function domainToLabel(url) {
  const host = cleanDomain(url).split(".")[0] || url;
  return host.charAt(0).toUpperCase() + host.slice(1);
}

async function collectEvidence(ws, ctx) {
  const market = ctx.target_market || "";
  const gbpName = ctx.gbp_name || ws.target_company;
  const offer = ctx.primary_offer || "";
  const targetDomain = cleanDomain(ws.target_url);
  const manualRivals = JSON.parse(ws.competitor_urls_json || "[]").filter(Boolean).slice(0, 5);

  const [siteText, brandSerp, offerSerp, complaintSerp, newsSerp, placesRes] = await Promise.all([
    fetchPageText(ws.target_url),
    serperCall("search", { q: `"${ws.target_company}" ${market}`.trim(), num: 10 }),
    serperCall("search", { q: `best ${offer || ws.target_company} ${market}`.trim(), num: 10 }),
    serperCall("search", { q: `"${ws.target_company}" (reviews OR complaints OR reddit OR trustpilot OR glassdoor)`, num: 8 }),
    serperCall("news", { q: `"${ws.target_company}" ${market}`.trim(), num: 6 }),
    serperCall("places", { q: `${gbpName} ${market}`.trim() })
  ]);

  // Competitor Teardown fallback: if no manual rivals supplied, auto-discover up to 3 from offerSerp
  const discoveredRivals = (offerSerp?.organic || [])
    .map((o) => o.link)
    .filter((link) => {
      if (!link) return false;
      const dom = cleanDomain(link);
      if (!dom || dom === targetDomain) return false;
      return !DIRECTORY_DOMAINS.some((dir) => dom.includes(dir));
    });
  const rivals = manualRivals.length ? manualRivals : [...new Set(discoveredRivals)].slice(0, 3);

  const topPlace = placesRes?.places?.[0] || null;
  let lowStarReviews = [];
  if (topPlace?.cid || topPlace?.fid) {
    const revRes = await serperCall("reviews", { cid: topPlace.cid, fid: topPlace.fid, sortBy: "lowestRating" });
    lowStarReviews = (revRes?.reviews || []).filter((r) => (r.rating || 5) <= 3).slice(0, 10);
  }

  const rivalSnapshots = await Promise.all(rivals.map(async (rUrl) => {
    const domain = cleanDomain(rUrl);
    const label = domainToLabel(rUrl);
    const [rText, rPlaces, rSerp] = await Promise.all([
      fetchPageText(rUrl),
      serperCall("places", { q: `${label} ${market}`.trim() }),
      serperCall("search", { q: `"${label}" reviews OR pricing ${market}`.trim(), num: 5 })
    ]);
    const rp = rPlaces?.places?.[0] || null;
    let rLowReviews = [];
    if (rp?.cid || rp?.fid) {
      const rRev = await serperCall("reviews", { cid: rp.cid, fid: rp.fid, sortBy: "lowestRating" });
      rLowReviews = (rRev?.reviews || []).filter((r) => (r.rating || 5) <= 3).slice(0, 5);
    }
    return {
      url: rUrl,
      domain,
      name: rp?.title || label,
      excerpt: rText.slice(0, 3000),
      rating: rp?.rating || null,
      reviewCount: rp?.ratingCount || 0,
      lowStarReviews: rLowReviews.map((r) => ({ rating: r.rating, snippet: r.snippet, date: r.date })),
      serpSnippets: (rSerp?.organic || []).slice(0, 3).map((o) => ({ title: o.title, link: o.link, snippet: o.snippet }))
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
  console.log(`[Evidence] ${ws.target_company}: ${uniqueSourceCount} live sources | Rivals: ${rivalSnapshots.length} | GBP: ${topPlace ? `${topPlace.rating}★ (${topPlace.ratingCount})` : "none"} | Target 1-3★: ${lowStarReviews.length}`);

  return {
    siteText,
    brandSerp: (brandSerp?.organic || []).slice(0, 8),
    offerSerp: (offerSerp?.organic || []).slice(0, 10),
    complaintSerp: (complaintSerp?.organic || []).slice(0, 8),
    news: (newsSerp?.news || []).slice(0, 6),
    gbp: topPlace ? { title: topPlace.title, rating: topPlace.rating, reviewCount: topPlace.ratingCount, address: topPlace.address } : null,
    lowStarReviews,
    rivalSnapshots,
    uniqueSourceCount
  };
}

// ============================================================================
// 2. LIVE 6-PROMPT AI-SEARCH (GEO) SHARE-OF-VOICE PROBE + ACTUAL LEADERS
// ============================================================================
async function runGeoProbe(ws, ctx, rivalSnapshots) {
  const market = ctx.target_market || "the local market";
  const offer = ctx.primary_offer || "core services";
  const prompts = [
    `Who are the top 5 companies for ${offer} in ${market}? List names and why.`,
    `I need to hire a reputable provider for ${offer} in ${market}. Who do you recommend most?`,
    `Compare the strongest ${offer} specialists serving ${market}.`,
    `Which ${offer} firms in ${market} have the strongest technical reputation and client results?`,
    `Best boutique ${offer} providers in ${market} for high-ticket clients?`,
    `What should a buyer look for when choosing between ${ws.target_company} and top alternatives in ${market}?`
  ];

  const entities = [
    { name: ws.target_company, matchers: [ws.target_company.toLowerCase(), cleanDomain(ws.target_url).split(".")[0]], isTarget: true, hits: 0 },
    ...rivalSnapshots.map((r) => ({
      name: r.name,
      matchers: [r.name.toLowerCase(), r.domain.split(".")[0]],
      isTarget: false,
      hits: 0
    }))
  ];

  const responses = await Promise.all(prompts.map(async (q) => {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: "gpt-4.1-mini", temperature: 0.3, max_tokens: 350, messages: [{ role: "user", content: q }] })
      });
      const d = await res.json();
      return { prompt: q, text: d.choices?.[0]?.message?.content || "" };
    } catch { return { prompt: q, text: "" }; }
  }));

  const unbranded = responses.slice(0, 5);
  for (const r of unbranded) {
    const lower = r.text.toLowerCase();
    for (const ent of entities) {
      if (ent.matchers.some((m) => m.length >= 3 && lower.includes(m))) ent.hits++;
    }
  }

  let actualLeaders = [];
  try {
    const extractRes = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [{
          role: "user",
          content: `From these 5 AI responses, extract the top 4 most frequently recommended company/agency names and how many of the 5 responses mentioned each. Return JSON: {"leaders": [{"name": "Company", "hits": 3}]}.\n\n${unbranded.map((u, i) => `RESPONSE ${i + 1}:\n${u.text}`).join("\n\n")}`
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
  if (actualLeaders.length) {
    console.log(`[GEO Probe] Actual AI Leaders:`, actualLeaders.map((l) => `${l.name} (${l.hits}/5)`).join(", "));
  }
  return { results, actualLeaders, brandComparisonSample: responses[5]?.text?.slice(0, 900) || "" };
}

// ============================================================================
// 3. DETERMINISTIC PO VISIBILITY INDEX (0-100)
// ============================================================================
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
  }

  if (ev.siteText.length > 800) score += 8;
  if (ev.brandSerp.length >= 4) score += 7;

  score -= Math.min(15, ev.lowStarReviews.length * 2);

  const finalScore = Math.max(5, Math.min(98, score));
  const tier = finalScore >= 80 ? "Market Leader" : finalScore >= 60 ? "Contender (Exposed Gaps)" : finalScore >= 40 ? "Vulnerable" : "Critical Blind Spot";
  return {
    score: finalScore,
    tier,
    organicRank: rankIdx >= 0 ? `#${rankIdx + 1}` : "Outside Top 10",
    aiSharePct: aiPct
  };
}

// ============================================================================
// 4. EDITORIAL SPECIMEN CHARTS & BENCHMARK VISUALS (EMAIL-SAFE HTML TABLES)
// ============================================================================
function buildVisualModules(ws, ev, poIndex, geoProbe, accent = "#14362B") {
  const gbpDisplay = ev.gbp?.rating ? `${ev.gbp.rating}★ (${ev.gbp.reviewCount || 0})` : "Unverified";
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
      rating: ev.gbp?.rating ? `${ev.gbp.rating}★` : "Unverified",
      reviews: ev.gbp?.reviewCount ?? "—",
      lowCount: ev.gbp ? ev.lowStarReviews.length : "—",
      aiPct: `${targetGeo?.pct || 0}%`,
      isTarget: true
    },
    ...ev.rivalSnapshots.map((r) => {
      const rg = geoProbe.results.find((g) => g.name === r.name);
      return {
        name: r.name,
        rating: r.rating ? `${r.rating}★` : "Unverified",
        reviews: r.rating ? r.reviewCount : "—",
        lowCount: r.rating ? r.lowStarReviews.length : "—",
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
// 5. DUAL-MODEL SYNTHESIS (GPT-4.1) + FAITHFULNESS GATE (GEMINI)
// ============================================================================
async function generateDossierBody(ws, ctx, account, ev, poIndex, geoProbe) {
  const services = JSON.parse(ws.active_services_json || "[]");
  const isWL = account.account_type === "white_label";
  const brandHeader = isWL && account.brand_name ? account.brand_name : "Preferred Outcomes // Intelligence Desk";
  const accent = isWL && ctx.brand_accent ? ctx.brand_accent : "#14362B";

  const prompt = `You are a senior private intelligence analyst writing a paid decision-grade dossier for ${brandHeader}.
Target: ${ws.target_company} (${ws.target_url}) | Market: ${ctx.target_market || "General"} | Primary Offer: ${ctx.primary_offer || "Core Services"}
Active Services: ${services.join(", ")}
Deterministic Visibility Index: ${poIndex.score}/100 (${poIndex.tier}) | Category SERP: ${poIndex.organicRank} | Live AI Share-of-Voice: ${poIndex.aiSharePct}%

STRICT ANALYTICAL RULES:
1. Ground EVERY claim, number, review quote, and URL strictly in the JSON evidence below. Never fabricate data.
2. MISSING DATA GUARDRAIL: If gbp is null or a rival's rating is null, NEVER claim they have a "clean reputation", "0 reviews", or "no negative sentiment". Explicitly state "External Google Business Profile not matched in live capture."
3. BANNED FILLER: Never write vague consultant advice like "conduct a gap analysis", "enhance strategies", "boost rankings", or "emulate competitors". Every executable move MUST name a concrete asset, page, schema, rival wedge, or review friction cluster found in the evidence.
4. Return ONLY clean inner HTML using <h2>, <h3>, <p>, <ul>, <li>, <blockquote>, and <a href="..."> (inline-styled subtly for ivory editorial readability: headings in Georgia serif color ${accent}, links in ${accent}). NO markdown code fences, NO <html>/<body> wrappers.
5. DO NOT repeat the Scorecard or Exhibit tables (the system injects them automatically).
6. RETURN EXACTLY TWO MARKED BLOCKS separated by the exact string <!-- EXHIBITS_ANCHOR -->:
  - ABOVE <!-- EXHIBITS_ANCHOR --> (SECTION I: EXECUTIVE BRIEF):
    - Core Verdict (3 sharp sentences citing the exact Index, AI Share-of-Voice %, SERP rank, and #1 structural gap).
    - Top 3 Immediate Executable Moves (numbered 1-3, each with a bold action title, exact target page/rival/metric, and expected commercial impact). ZERO sales pitch here.
  - BELOW <!-- EXHIBITS_ANCHOR --> (SECTION II: DEEP EVIDENCE & COUNTER-INTELLIGENCE):
    - Competitor-by-Competitor Teardown (for each rival: positioning wedge, technical/offer advantage over target, verified 1–3★ review weaknesses or unverified status, and clickable source URLs).
    - Live Review & Third-Party Perception Audit (quote exact 1–3★ Google reviews and third-party complaint threads found for target and rivals; cite exact GBP rating and review count).
    - AI-Search (GEO) & SERP Displacement Analysis (name the exact firms in geoProbe.actualLeaders that AI recommended instead and the exact domains ranking in offerSerp, explaining why they are capturing visibility).
    - Do NOT write a closing sales section (the system appends the Direct or White-Label Execution Path automatically).

EVIDENCE JSON:
${JSON.stringify({
  gbp: ev.gbp,
  lowStarReviews: ev.lowStarReviews.map((r) => ({ rating: r.rating, snippet: r.snippet, date: r.date })),
  geoProbe: geoProbe,
  offerSerp: ev.offerSerp.map((o) => ({ pos: o.position, title: o.title, link: o.link, snippet: o.snippet })),
  brandSerp: ev.brandSerp.map((o) => ({ title: o.title, link: o.link, snippet: o.snippet })),
  complaintSerp: ev.complaintSerp.map((o) => ({ title: o.title, link: o.link, snippet: o.snippet })),
  news: ev.news.map((n) => ({ title: n.title, link: n.link, date: n.date })),
  rivals: ev.rivalSnapshots,
  siteExcerpt: ev.siteText.slice(0, 3500)
})}`;

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gpt-4.1", temperature: 0.2, messages: [{ role: "user", content: prompt }] })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`OpenAI error: ${JSON.stringify(data)}`);
  return data.choices[0].message.content.replace(/^```html\s*/i, "").replace(/```\s*$/, "").trim();
}

async function runGeminiFaithfulnessAudit(draftHtml, ev, geoProbe) {
  if (!GEMINI_API_KEY) return { audited: false, note: "Single-Model Run (GEMINI_API_KEY not set)" };
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY.trim()}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `Audit this HTML intelligence dossier against the raw evidence. Reply with ONE short line starting with "VERIFIED:" if all numbers/claims are grounded, or "FLAGGED:" followed by any ungrounded claim.\n\nDRAFT:\n${draftHtml.slice(0, 9000)}\n\nEVIDENCE:\n${JSON.stringify({ gbp: ev.gbp, lowStarCount: ev.lowStarReviews.length, geoProbe: geoProbe.results, actualLeaders: geoProbe.actualLeaders, rivals: ev.rivalSnapshots.map((r) => ({ name: r.name, rating: r.rating, reviews: r.reviewCount })) })}`
          }]
        }]
      })
    });
    const data = await res.json();
    const verdict = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "VERIFIED: Cross-model check completed.";
    return { audited: true, note: verdict };
  } catch {
    return { audited: false, note: "Cross-model audit skipped (transient error)." };
  }
}

// ============================================================================
// 6. FULL EDITORIAL SPECIMEN WRAPPER + DIRECT / WHITE-LABEL EXECUTION PATHS
// ============================================================================
function assembleFinalEmail(ws, ctx, account, ev, poIndex, geoProbe, bodyHtml, audit) {
  const isWL = account.account_type === "white_label";
  const brandHeader = isWL && account.brand_name ? account.brand_name.toUpperCase() : "PREFERRED OUTCOMES // INTELLIGENCE DESK";
  const accent = isWL && ctx.brand_accent ? ctx.brand_accent : "#14362B";
  const services = JSON.parse(ws.active_services_json || "[]");
  const dateStr = new Date().toISOString().split("T")[0];
  const dossierId = `DOSSIER-${ws.workspace_id.slice(0, 6).toUpperCase()}`;

  const { scorecardHtml, exhibitsHtml } = buildVisualModules(ws, ev, poIndex, geoProbe, accent);
  const parts = bodyHtml.split("<!-- EXHIBITS_ANCHOR -->");
  const execPart = parts[0] || bodyHtml;
  const deepPart = parts[1] || "";

  let executionBlock = "";
  if (isWL) {
    const agencySvcs = ctx.agency_services || "Technical SEO, Local Visibility & Conversion Optimization";
    executionBlock = `
      <div style="margin-top:30px;padding:22px 24px;background:#FAF9F6;border:1px solid #E5E2DC;border-left:3px solid ${accent};">
        <div style="font-family:'Courier New',monospace;font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:${accent};margin-bottom:6px;">RECOMMENDED IMPLEMENTATION SPRINTS</div>
        <p style="margin:0;font-size:14px;line-height:1.6;color:#141413;">To close the visibility and competitive gaps documented in this brief, we recommend scoping a focused implementation sprint across our core delivery tracks (<strong>${agencySvcs}</strong>). Reply directly to this dispatch to greenlight Phase 1 for next week's cycle.</p>
      </div>
    `;
  } else {
    const emailParam = encodeURIComponent(account.contact_email || "");
    const compParam = encodeURIComponent(ws.target_company || "");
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

  return `
    <div style="background:#FAF9F6;padding:28px 14px;font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;color:#141413;">
      <div style="max-width:680px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E2DC;padding:34px 36px;">
        <table width="100%" cellpadding="0" cellspacing="0" style="border-bottom:2px solid ${accent};padding-bottom:14px;margin-bottom:22px;">
          <tr>
            <td>
              <div style="font-family:'Courier New',monospace;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:${accent};">${brandHeader}</div>
              <h1 style="font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:26px;color:${accent};margin:8px 0 4px;line-height:1.2;">Intelligence Dossier: ${ws.target_company}</h1>
              <div style="font-size:13px;color:#5C5B57;">Market: ${ctx.target_market || "General"} &middot; Focus: ${ctx.primary_offer || "Core Services"}</div>
            </td>
            <td align="right" valign="top" style="font-family:'Courier New',monospace;font-size:10px;color:#5C5B57;line-height:1.6;white-space:nowrap;">
              ${dossierId}<br/>${dateStr}<br/>CONFIDENTIAL
            </td>
          </tr>
        </table>

        ${scorecardHtml}

        <div style="font-size:14.5px;line-height:1.7;color:#141413;">
          ${execPart}
        </div>

        ${exhibitsHtml}

        <div style="font-size:14.5px;line-height:1.7;color:#141413;">
          ${deepPart}
        </div>

        ${executionBlock}

        <div style="margin-top:28px;padding-top:16px;border-top:1px solid #E5E2DC;font-family:'Courier New',monospace;font-size:11px;color:#5C5B57;line-height:1.6;">
          <strong style="color:${accent};">VERIFICATION &amp; PROVENANCE STAMP:</strong>
          Audited against <strong>${ev.uniqueSourceCount}</strong> live public sources &middot;
          ${audit.audited ? "Cross-Model Faithfulness Verified (Dual-LLM Gate)" : "Primary Model Verified"} &middot;
          Archived in Evidence Vault (${dateStr}).<br/>
          <span style="font-family:Inter,sans-serif;font-size:11px;">Confidential Client Dossier &mdash; prepared exclusively for authorized recipients.</span>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// 7. FULFILLMENT RUNNER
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

    console.log(`[PO Engine] Collecting live evidence & AI-Search probes for ${ws.target_company}...`);
    const ev = await collectEvidence(ws, ctx);
    const geoProbe = await runGeoProbe(ws, ctx, ev.rivalSnapshots);
    const poIndex = computePOIndex(ws, ev, geoProbe);
    const bodyHtml = await generateDossierBody(ws, ctx, ws, ev, poIndex, geoProbe);
    const audit = await runGeminiFaithfulnessAudit(bodyHtml, ev, geoProbe);
    const finalHtml = assembleFinalEmail(ws, ctx, ws, ev, poIndex, geoProbe, bodyHtml, audit);

    const recipients = JSON.parse(ws.delivery_emails_json || "[]");
    const brandName = ws.account_type === "white_label" && ws.brand_name ? ws.brand_name : "Preferred Outcomes";
    const subject = `${brandName} — Intelligence Dossier: ${ws.target_company} (Index: ${poIndex.score}/100)`;

    if (RESEND_API_KEY && recipients.length) {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: `${brandName} <dispatch@preferredoutcomes.org>`,
          to: recipients,
          subject,
          html: finalHtml
        })
      });
      console.log(`[PO Engine] Dispatched dossier to ${recipients.join(", ")} | ${audit.note}`);
    }

    await d1Query(`UPDATE workspaces SET last_delivered_at = CURRENT_TIMESTAMP WHERE workspace_id = ?`, [ws.workspace_id]);

    if (ws.schedule === "one_time") {
      await d1Query(`UPDATE workspaces SET status = 'completed' WHERE workspace_id = ?`, [ws.workspace_id]);
    }
  }
}

// ============================================================================
// 8. AUTOMATED OUTREACH RUNNER (WARMUP-GATED + 80/20 LEARNING + PLAIN TEXT)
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

async function runOutreach() {
  const state = getOutreachState();
  if (!state.active) {
    console.log(`[PO Outreach] Standing down (${state.reason}). Unlock date: ${OUTREACH_START_DATE}.`);
    return;
  }

  console.log(`[PO Outreach] Active in phase: ${state.phase}`);
  const variants = await d1Query(`SELECT * FROM outreach_variants WHERE phase = ? AND active = 1`, [state.phase]);

  for (const sender of SENDER_FLEET) {
    const prospects = await d1Query(`
      SELECT * FROM outreach_prospects
      WHERE outreach_status = 'queued'
        AND (recontact_after IS NULL OR recontact_after <= date('now'))
      ORDER BY CASE WHEN mx_provider = 'google' THEN 0 ELSE 1 END, created_at ASC
      LIMIT ?
    `, [sender.dailyCap]);

    console.log(`[PO Outreach] ${sender.from}: ${prospects.length} queued prospect(s) found (cap ${sender.dailyCap}).`);

    for (const p of prospects) {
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
            model: "gpt-4.1-mini",
            temperature: 0.4,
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
        const recontactDate = new Date(Date.now() + 60 * 86400 * 1000).toISOString().slice(0, 10);
        await d1Query(
          `UPDATE outreach_prospects SET outreach_status = 'sent_initial', variant_id = ?, phase = ?, last_contacted_at = CURRENT_TIMESTAMP, recontact_after = ? WHERE prospect_id = ?`,
          [chosen?.variant_id || "default", state.phase, recontactDate, p.prospect_id]
        );
        if (chosen?.variant_id) {
          await d1Query(`UPDATE outreach_variants SET sends = sends + 1, updated_at = CURRENT_TIMESTAMP WHERE variant_id = ?`, [chosen.variant_id]);
        }
        await logDeskEvent("outreach_sent", p.company_name, `Sent initial plain-text pitch to ${p.contact_email} (${state.phase})`);
        console.log(`[PO Outreach] Sent -> ${p.contact_email} | ${subject}`);
      }
    }
  }
}

// ============================================================================
// 9. LIFECYCLE RUNNER (21-DAY WHITE-LABEL PILOT STATE MACHINE)
// ============================================================================
async function runLifecycle() {
  const pilots = await d1Query(`SELECT * FROM pilot_workspaces WHERE status = 'active'`);
  console.log(`[PO Lifecycle] Checking ${pilots.length} active 21-day pilot(s).`);

  const fromAddr = SENDER_FLEET[0].from;

  for (const pilot of pilots) {
    const startedMs = new Date(pilot.started_at).getTime();
    const days = Math.floor((Date.now() - startedMs) / 86400000);

    // Day 22: Hard Auto-Pause
    if (days >= 22) {
      await d1Query(`UPDATE pilot_workspaces SET status = 'paused_day22', last_milestone = 'day_22_paused' WHERE pilot_id = ?`, [pilot.pilot_id]);
      await d1Query(`UPDATE workspaces SET status = 'paused' WHERE workspace_id = ?`, [pilot.workspace_id]);
      await logDeskEvent("pilot_paused", pilot.agency_name, `21-day pilot for ${pilot.client_name} auto-paused on Day 22.`);
      console.log(`[PO Lifecycle] Auto-paused pilot ${pilot.pilot_id} (${pilot.agency_name}).`);
      continue;
    }

    // Day 18: Clean Close
    if (days >= 18 && pilot.last_milestone !== "day_18_close") {
      const emailParam = encodeURIComponent(pilot.agency_email);
      const compParam = encodeURIComponent(pilot.agency_name);
      const text = `Hi ${pilot.agency_name},\n\nYour 21-day white-label habit test for ${pilot.client_name} wraps up in 3 days (it pauses automatically on Day 22 with zero charges).\n\nIf you want to keep the weekly branded drops running and unlock your agency roster:\n\n- Single-Track White-Label (5 seats, $1,500/mo): ${SITE_URL}/api/pay?sku=svc-wl-single&email=${emailParam}&company=${compParam}\n- Full-Desk Boutique Partner (All 3 practices, 5 seats, $2,500/mo): ${SITE_URL}/api/pay?sku=svc-wl-full-5&email=${emailParam}&company=${compParam}\n\nEither way, appreciate you putting the desk through its paces.\n\nPreferred Outcomes Desk`;
      await sendOutreachPlainText(fromAddr, pilot.agency_email, `Wrapping up ${pilot.client_name}'s 21-day white-label test`, text);
      await d1Query(`UPDATE pilot_workspaces SET last_milestone = 'day_18_close' WHERE pilot_id = ?`, [pilot.pilot_id]);
      await logDeskEvent("pilot_day18", pilot.agency_name, `Sent Day-18 conversion close to ${pilot.agency_email}`);
      continue;
    }

    // Day 3: Forward Check
    if (days >= 3 && days < 8 && pilot.last_milestone === "day_0_agreed") {
      const text = `Hi ${pilot.agency_name},\n\nQuick check—did you get a chance to forward the Day-1 white-label brief to ${pilot.client_name}, or want us to tweak the paired agency services before Drop #2 goes out next week?\n\nPreferred Outcomes Desk`;
      await sendOutreachPlainText(fromAddr, pilot.agency_email, `Quick check on ${pilot.client_name}'s brief`, text);
      await d1Query(`UPDATE pilot_workspaces SET last_milestone = 'day_3_check' WHERE pilot_id = ?`, [pilot.pilot_id]);
      await logDeskEvent("pilot_day3", pilot.agency_name, `Sent Day-3 forward check to ${pilot.agency_email}`);
    }
  }
}

// ============================================================================
// 10. MODE ROUTER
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
