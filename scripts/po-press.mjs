// ============================================================================
// PREFERRED OUTCOMES // PRESS & TRADE JOURNAL OUTREACH RUNNER
// - Matches verified editorial desks in config/press-targets.json to live
//   Benchmark Studies in briefings/manifest.json.
// - Sends 3-4 concise, zero-hype data notes per day (no double-pitching).
// - Tracks sent history in config/press-sent.json + logs to D1 dashboard_events.
// ============================================================================

import fs from "fs";
import path from "path";
import crypto from "crypto";

const {
  OPENAI_API_KEY,
  RESEND_API_KEY,
  CF_ACCOUNT_ID,
  CF_D1_DATABASE_ID,
  CF_API_TOKEN
} = process.env;

const SITE_URL = "https://preferredoutcomes.org";
const PRESS_FROM = "Preferred Outcomes Desk <desk@preferredoutcomesdesk.com>";

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, "briefings", "manifest.json");
const TARGETS_PATH = path.join(ROOT, "config", "press-targets.json");
const SENT_LOG_PATH = path.join(ROOT, "config", "press-sent.json");

async function logDeskEvent(entityName, summary) {
  if (!CF_ACCOUNT_ID || !CF_D1_DATABASE_ID || !CF_API_TOKEN) return;
  try {
    await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/d1/database/${CF_D1_DATABASE_ID}/query`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${CF_API_TOKEN}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          sql: "INSERT INTO dashboard_events (event_id, event_type, entity_name, summary) VALUES (?, 'press_pitch_sent', ?, ?)",
          params: [crypto.randomUUID(), entityName, summary]
        })
      }
    );
  } catch {}
}

async function draftEditorialNote(target, study) {
  const studyUrl = `${SITE_URL}/briefings/${study.slug}/`;
  const greeting = target.contact_name && !/desk|team/i.test(target.contact_name)
    ? `Hi ${target.contact_name},`
    : `Hi ${target.publication} editorial team,`;

  if (!OPENAI_API_KEY) {
    return {
      subject: `Data note: ${study.market} benchmark (${study.category})`,
      body: `${greeting}\n\nWe just published a live 12-prompt discovery benchmark covering ${study.market} (${study.title}).\n\nKey finding: ${study.headlineStat || study.summary}\n\nFull study and chart (free to cite with attribution to Preferred Outcomes):\n${studyUrl}\n\nHappy to share a custom cut or brief commentary if you cover this beat.\n\nPreferred Outcomes Desk`
    };
  }

  const prompt = `Write a concise, plain-text editorial data note to a trade journalist/editor (65 to 90 words MAX).

STRICT RULES:
1. Start with "${greeting}"
2. Tone: calm, factual research desk sharing original data — ZERO sales pitch, ZERO hype, ZERO exclamation marks, ZERO PR buzzwords ("thrilled", "excited", "groundbreaking").
3. Mention the exact study focus and key finding grounded strictly in the JSON below.
4. Include the direct study URL (${studyUrl}) on its own line and note they are welcome to cite the aggregate figures/chart with attribution to Preferred Outcomes.
5. End with a 1-line offer for custom dataset cuts or brief analyst commentary, signed "Preferred Outcomes Desk".
6. Subject line: understated, factual, 6-10 words (no clickbait, no ALL CAPS).
7. Return strict JSON: {"subject":"...", "body":"..."}

TARGET: ${target.publication} (${target.role})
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
      model: "gpt-4.1-mini",
      temperature: 0.25,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt }]
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`OpenAI draft failed: ${JSON.stringify(data)}`);
  const parsed = JSON.parse(data.choices?.[0]?.message?.content || "{}");
  return {
    subject: (parsed.subject || `Benchmark data: ${study.market}`).trim(),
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

  if (!fs.existsSync(MANIFEST_PATH)) throw new Error("Missing briefings/manifest.json.");
  if (!fs.existsSync(TARGETS_PATH)) throw new Error("Missing config/press-targets.json.");

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const targets = JSON.parse(fs.readFileSync(TARGETS_PATH, "utf8"));
  const sentLog = fs.existsSync(SENT_LOG_PATH)
    ? JSON.parse(fs.readFileSync(SENT_LOG_PATH, "utf8"))
    : [];

  const studyMap = new Map(manifest.map((m) => [m.slug, m]));
  const sentKeys = new Set(sentLog.map((s) => `${s.email.toLowerCase()}::${s.study_slug}`));

  // Pick up to dailyCap unsent targets whose study is actually live in manifest.json
  // Rotate across publications so we don't hit two editors at the same outlet on the same day
  const queued = [];
  const usedPublicationsToday = new Set();

  for (const t of targets) {
    if (queued.length >= dailyCap) break;
    if (!t.email || !t.study_slug) continue;
    if (!studyMap.has(t.study_slug)) continue;
    const key = `${t.email.toLowerCase()}::${t.study_slug}`;
    if (sentKeys.has(key)) continue;
    const pubKey = String(t.publication || "").toLowerCase();
    if (usedPublicationsToday.has(pubKey)) continue;

    queued.push({ target: t, study: studyMap.get(t.study_slug) });
    usedPublicationsToday.add(pubKey);
  }

  console.log(`[PO Press] Mode: ${mode} | Cap: ${dailyCap} | Eligible today: ${queued.length}`);
  if (!queued.length) {
    console.log("[PO Press] Nothing to send today (all matched targets already pitched or studies not yet published).");
    return;
  }

  for (const { target, study } of queued) {
    const draft = await draftEditorialNote(target, study);
    console.log("------------------------------------------------------------");
    console.log(`TO:      ${target.publication} <${target.email}>`);
    console.log(`SUBJECT: ${draft.subject}`);
    console.log(`BODY:\n${draft.body}`);

    if (mode === "live") {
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
        await logDeskEvent(target.publication, `Sent press data note to ${target.email} (${study.slug})`);
        console.log(`[PO Press] SENT -> ${target.email}`);
      } catch (e) {
        console.error(`[PO Press] FAILED -> ${target.email}: ${e.message}`);
      }
    }
  }

  if (mode === "live") {
    fs.writeFileSync(SENT_LOG_PATH, JSON.stringify(sentLog, null, 2), "utf8");
    console.log(`[PO Press] Saved send log (${sentLog.length} total sent).`);
  }
}

main().catch((err) => {
  console.error("[PO Press Fatal]", err);
  process.exit(1);
});
