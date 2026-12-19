// ============================================================================
// PREFERRED OUTCOMES // CONTINUOUS PRESS & TRADE JOURNAL OUTREACH ENGINE v2.2
// - Warmup-Gated (2026-12-14) + Holiday Hold (Dec 19 - Jan 4) + Weekday Schedule
// - 2-Layer Zero-Bounce Gate (Free DNS/MX + MillionVerifier v3 in live mode)
// - Beat-Based Continuous Matching (Auto-picks up new Tue/Thu Benchmark Studies)
// - 30-Day Per-Editor Cooldown + 1-Per-Outlet/Day + Automatic D1 Opt-Out Guard
// - News-Hook Subject Lines + Zero-Filler Editorial Data Notes
// - GPT-6 Compatible (No custom temperature; uses reasoning_effort)
// ============================================================================

import fs from "fs";
import path from "path";
import crypto from "crypto";
import dns from "dns/promises";

const {
  OPENAI_API_KEY,
  RESEND_API_KEY,
  MILLIONVERIFIER_API_KEY,
  CF_ACCOUNT_ID,
  CF_D1_DATABASE_ID,
  CF_API_TOKEN
} = process.env;

const SITE_URL = "https://preferredoutcomes.org";
const PRESS_FROM = "Preferred Outcomes Desk <desk@preferredoutcomesdesk.com>";
const OPENAI_MODEL_MINI = (process.env.OPENAI_MODEL_MINI || "gpt-6-luna").trim();

// Aligns with your cold-outreach warmup & holiday calendar
const PRESS_START_DATE = "2026-12-14";
const HOLIDAY_PAUSE_START = "2026-12-19";
const PHASE_B_START_DATE = "2027-01-05";
const EDITOR_COOLDOWN_DAYS = 30;

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, "briefings", "manifest.json");
const TARGETS_PATH = path.join(ROOT, "config", "press-targets.json");
const SENT_LOG_PATH = path.join(ROOT, "config", "press-sent.json");

function getCalendarState(now = new Date()) {
  const iso = now.toISOString().slice(0, 10);
  const day = now.getUTCDay();
  if (iso < PRESS_START_DATE) return { active: false, reason: `warmup_gate (unlocks ${PRESS_START_DATE})` };
  if (iso >= HOLIDAY_PAUSE_START && iso < PHASE_B_START_DATE) return { active: false, reason: `holiday_hold (resumes ${PHASE_B_START_DATE})` };
  if (day === 0 || day === 6) return { active: false, reason: "weekend_rest" };
  return { active: true, reason: "live_window" };
}

function inferStudyBeats(study) {
  const hay = `${study.slug || ""} ${study.title || ""} ${study.category || ""} ${study.market || ""}`.toLowerCase();
  const beats = [];
  if (/(hotel|hospitality|venue|restaurant|rooftop)/.test(hay)) beats.push("hospitality");
  if (/(dentist|dentistry|veneer|implant)/.test(hay)) beats.push("dental");
  if (/(dermatology|medspa|aesthetic|laser|injectable)/.test(hay)) beats.push("aesthetics");
  if (/(3pl|wms|warehouse|logistics|supply chain|freight)/.test(hay)) beats.push("logistics");
  if (/(legal|law firm|practice management)/.test(hay)) beats.push("legal_tech");
  if (/(hvac|roofing|contractor|commercial lease)/.test(hay)) beats.push("commercial_trades");
  if (/(white-label|agency|agencies|retainer)/.test(hay)) beats.push("agency_trade");
  return beats;
}

async function verifyPressEmail(email, isLive) {
  const clean = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
    return { ok: false, reason: "invalid_syntax" };
  }

  const domain = clean.split("@")[1];
  try {
    const mxRecords = await dns.resolveMx(domain);
    if (!mxRecords || mxRecords.length === 0) {
      return { ok: false, reason: "no_mx_records" };
    }
  } catch {
    return { ok: false, reason: "mx_lookup_failed" };
  }

  // In dry_run mode, only run free DNS/MX check so we don't spend API credits
  const mvKey = (MILLIONVERIFIER_API_KEY || "").trim();
  if (!isLive || !mvKey) {
    return { ok: true, reason: isLive ? "mx_only_fallback" : "dry_run_mx_ok" };
  }

  try {
    const mvUrl = `https://api.millionverifier.com/api/v3/?api=${encodeURIComponent(mvKey)}&email=${encodeURIComponent(clean)}&timeout=10`;
    const res = await fetch(mvUrl, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) return { ok: false, reason: `mv_http_${res.status}` };
    const data = await res.json();
    const result = String(data.result || "").toLowerCase();
    const sub = String(data.subresult || "").toLowerCase();

    // Block hard bounces; allow ok and catch_all on hand-verified newsroom/editorial desks
    if (result === "invalid" || result === "disposable") {
      return { ok: false, reason: `${result}:${sub}` };
    }
    return { ok: true, reason: `${result || "ok"}:${sub}` };
  } catch (e) {
    return { ok: false, reason: `mv_error:${e.message}` };
  }
}

async function d1Query(sql, params = []) {
  if (!CF_ACCOUNT_ID || !CF_D1_DATABASE_ID || !CF_API_TOKEN) return [];
  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/d1/database/${CF_D1_DATABASE_ID}/query`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${CF_API_TOKEN}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ sql, params })
      }
    );
    const data = await res.json();
    return data?.result?.[0]?.results || [];
  } catch {
    return [];
  }
}

async function getSuppressedEmails() {
  const suppressed = new Set();
  const rows1 = await d1Query(
    `SELECT DISTINCT lower(from_email) as email FROM inbound_replies WHERE status = 'suppressed' OR intent IN ('UNSUBSCRIBE', 'NOT_NOW')`
  );
  const rows2 = await d1Query(
    `SELECT DISTINCT lower(contact_email) as email FROM outreach_prospects WHERE outreach_status IN ('unsubscribed', 'not_now')`
  );
  for (const r of [...rows1, ...rows2]) {
    if (r?.email) suppressed.add(r.email.trim().toLowerCase());
  }
  return suppressed;
}

async function logDeskEvent(eventType, entityName, summary) {
  await d1Query(
    `INSERT INTO dashboard_events (event_id, event_type, entity_name, summary) VALUES (?, ?, ?, ?)`,
    [crypto.randomUUID(), eventType, entityName, summary]
  );
}

async function draftEditorialNote(target, study) {
  const studyUrl = `${SITE_URL}/briefings/${study.slug}/`;
  const greeting = target.contact_name && !/desk|team/i.test(target.contact_name)
    ? `Hi ${target.contact_name},`
    : `Hi ${target.publication} team,`;

  if (!OPENAI_API_KEY) {
    return {
      subject: `Data: ${study.market} AI shortlist gap`,
      body: `${greeting}\n\n${study.headlineStat || study.summary}\n\nFull chart and methodology (free to cite with attribution to Preferred Outcomes):\n${studyUrl}\n\nHappy to pull a specific company cut or share a 2-sentence analyst quote if you cover this.\n\nResearch Desk, Preferred Outcomes`
    };
  }

  const prompt = `Write a sharp, human, plain-text editorial data tip to a busy trade editor (55 to 75 words MAX).

STRICT STYLE & ANTI-AI RULES:
1. SUBJECT LINE: Write a crisp news-hook subject line starting with "Data:" (6 to 10 words, concrete tension or gap — e.g., "Data: 4.7★ Soho hotels scoring 0% in AI shortlists"). NEVER write academic/paper titles like "AI Visibility Study of...".
2. GREETING: Start with "${greeting}".
3. SENTENCE 1 (LEAD WITH THE ANOMALY): Drop straight into the exact verified numbers/tension from the study JSON. STRICTLY BANNED openings: "Our recent study examined...", "We recently published...", "I wanted to share...", "I hope this finds you well...".
4. ZERO AI FILLER: Strictly ban commentary fluff like "This indicates a concentrated visibility pattern", "highlights the importance of", "reveals a critical gap", or "in today's landscape". Let the raw numbers do all the work.
5. LINK & ATTRIBUTION: Put one short line: "Full chart and methodology (free to cite with attribution to Preferred Outcomes):" followed immediately on the next line by ${studyUrl}
6. CLOSING: One short, natural line offering to pull a specific local/category company or share a 2-sentence analyst quote if they cover this beat. Sign off simply as "Research Desk, Preferred Outcomes".
7. ZERO exclamation marks, ZERO sales pitch, ZERO invented stats outside the JSON below.
8. Return strict JSON: {"subject":"...", "body":"..."}

TARGET OUTLET: ${target.publication} (${target.role}, ${target.region || "Global"})
STUDY JSON:
${JSON.stringify({
  title: study.title,
  market: study.market,
  headlineStat: study.headlineStat,
  summary: study.summary,
  url: studyUrl
})}`;

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: OPENAI_MODEL_MINI,
      reasoning_effort: "low",
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt }]
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`OpenAI draft failed: ${JSON.stringify(data)}`);
  const parsed = JSON.parse(data.choices?.[0]?.message?.content || "{}");
  return {
    subject: (parsed.subject || `Data: ${study.market} benchmark`).trim(),
    body: (parsed.body || "").trim()
  };
}

async function sendPlainText(to, subject, text) {
  if (!RESEND_API_KEY) throw new Error("Missing RESEND_API_KEY.");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: PRESS_FROM,
      to: [to],
      subject,
      text
    })
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Resend HTTP ${res.status}: ${errText}`);
  }
  return true;
}

async function main() {
  const mode = (process.argv[2] || process.env.PRESS_MODE || "dry_run").toLowerCase();
  const dailyCap = Math.max(1, Math.min(10, parseInt(process.argv[3] || process.env.PRESS_DAILY_CAP || "4", 10)));
  const isLive = mode === "live";

  const cal = getCalendarState();
  if (isLive && !cal.active) {
    console.log(`[PO Press] Live sending paused (${cal.reason}). Run with mode=dry_run to preview drafts anytime.`);
    return;
  }

  if (!fs.existsSync(MANIFEST_PATH)) throw new Error("Missing briefings/manifest.json.");
  if (!fs.existsSync(TARGETS_PATH)) throw new Error("Missing config/press-targets.json.");

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const targets = JSON.parse(fs.readFileSync(TARGETS_PATH, "utf8"));
  const sentLog = fs.existsSync(SENT_LOG_PATH)
    ? JSON.parse(fs.readFileSync(SENT_LOG_PATH, "utf8"))
    : [];

  const suppressedEmails = await getSuppressedEmails();
  const sentPairs = new Set(sentLog.map((s) => `${String(s.email).toLowerCase()}::${s.study_slug}`));
  const lastContactByEmail = new Map();
  for (const s of sentLog) {
    const em = String(s.email || "").toLowerCase();
    const ts = Date.parse(s.sent_at || "") || 0;
    if (ts > (lastContactByEmail.get(em) || 0)) lastContactByEmail.set(em, ts);
  }

  // Only pitch Benchmark Studies + high-signal Agency Playbook (newest first)
  const pitchableStudies = manifest
    .filter((m) => m.category === "Benchmark Study" || m.slug === "white-label-client-intelligence-agency-retention-playbook")
    .map((m) => ({ ...m, beats: inferStudyBeats(m) }))
    .filter((m) => m.beats.length > 0);

  const nowMs = Date.now();
  const cooldownMs = EDITOR_COOLDOWN_DAYS * 86400 * 1000;
  const queued = [];
  const usedPublicationsToday = new Set();

  for (const t of targets) {
    if (queued.length >= dailyCap) break;
    const email = String(t.email || "").trim().toLowerCase();
    if (!email || !Array.isArray(t.beats) || !t.beats.length) continue;

    if (suppressedEmails.has(email)) {
      console.log(`[PO Press] Auto-skipped suppressed contact: ${email}`);
      continue;
    }

    const lastSent = lastContactByEmail.get(email) || 0;
    if (lastSent && (nowMs - lastSent) < cooldownMs) continue;

    const pubKey = String(t.publication || "").toLowerCase();
    if (usedPublicationsToday.has(pubKey)) continue;

    const matchingStudy = pitchableStudies.find(
      (s) => s.beats.some((b) => t.beats.includes(b)) && !sentPairs.has(`${email}::${s.slug}`)
    );
    if (!matchingStudy) continue;

    // 2-Layer Zero-Bounce Gate
    const check = await verifyPressEmail(email, isLive);
    if (!check.ok) {
      console.log(`[PO Press BounceGate] BLOCKED ${t.publication} <${email}> (${check.reason})`);
      if (isLive) {
        await logDeskEvent("press_blocked_bounce", t.publication, `Blocked ${email} (${check.reason})`);
      }
      continue;
    }

    queued.push({ target: t, study: matchingStudy, verifyReason: check.reason });
    usedPublicationsToday.add(pubKey);
  }

  console.log(`[PO Press] Mode: ${mode} | Calendar: ${cal.reason} | Cap: ${dailyCap} | Verified Eligible: ${queued.length}`);
  if (!queued.length) {
    console.log("[PO Press] Queue clear — all beat-matched editors are either within 30-day cooldown or already pitched on current studies.");
    return;
  }

  for (const { target, study, verifyReason } of queued) {
    const draft = await draftEditorialNote(target, study);
    console.log("------------------------------------------------------------");
    console.log(`TO:      ${target.publication} (${target.region || "Global"}) <${target.email}> [${verifyReason}]`);
    console.log(`STUDY:   ${study.slug}`);
    console.log(`SUBJECT: ${draft.subject}`);
    console.log(`BODY:\n${draft.body}`);

    if (isLive) {
      try {
        await sendPlainText(target.email, draft.subject, draft.body);
        sentLog.push({
          id: target.id,
          publication: target.publication,
          email: target.email,
          study_slug: study.slug,
          subject: draft.subject,
          sent_at: new Date().toISOString()
        });
        await logDeskEvent("press_pitch_sent", target.publication, `Sent press data note to ${target.email} (${study.slug})`);
        console.log(`[PO Press] SENT -> ${target.email}`);
      } catch (e) {
        console.error(`[PO Press] FAILED -> ${target.email}: ${e.message}`);
      }
    }
  }

  if (isLive) {
    fs.writeFileSync(SENT_LOG_PATH, JSON.stringify(sentLog, null, 2), "utf8");
    console.log(`[PO Press] Saved send log (${sentLog.length} total sent).`);
  }
}

main().catch((err) => {
  console.error("[PO Press Fatal]", err);
  process.exit(1);
});
