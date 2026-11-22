import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import postgres from "postgres";
import { loadEnv } from "./backup-db.ts";
import { siteConfig } from "../config/site.ts";

/**
 * Keepsake: builds a PDF of every message guests left for the couple
 * (rsvp_records.message). Read-only against the database.
 *
 * Usage: pnpm export:messages [--include-declined]
 * Output: exports/guest-messages.pdf (gitignored, contains PII)
 */

const CHROME =
  process.env.CHROME_PATH ||
  path.join(
    os.homedir(),
    ".cache/puppeteer/chrome-headless-shell/mac_arm-126.0.6478.182/chrome-headless-shell-mac-arm64/chrome-headless-shell",
  );

function parseData(data: any) {
  while (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      break;
    }
  }
  return data && typeof data === "object" ? data : {};
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function nameOf(d: any): string {
  const lead = String(d.leadName || "").trim();
  const spouse = d.hasSpouse && d.spouseName ? String(d.spouseName).trim() : "";
  return spouse ? `${lead} + ${spouse}` : lead;
}

async function main() {
  const includeDeclined = process.argv.includes("--include-declined");
  loadEnv();
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL not set. Check .env.local.");
  if (!fs.existsSync(CHROME)) throw new Error(`Chrome not found at ${CHROME}. Set CHROME_PATH.`);

  const sql = postgres(process.env.DATABASE_URL, { ssl: "prefer" });
  let rows: any[];
  try {
    rows = await sql.unsafe(`SELECT data FROM "collection_rsvp_records"`);
  } finally {
    await sql.end();
  }

  const messages = rows
    .map((r) => parseData(r.data))
    .filter((d) => d.message && String(d.message).trim())
    .filter((d) => includeDeclined || d.attending === true || d.attending === "true")
    .map((d) => ({ name: nameOf(d), text: String(d.message).trim(), at: String(d.submittedAt || "") }))
    .filter((m) => m.name)
    .sort((a, b) => a.name.localeCompare(b.name));

  if (!messages.length) throw new Error("No messages found.");

  const { person1, person2, hashtag } = siteConfig.couple;
  const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Upright:wght@400;600&family=Crimson+Pro:ital,wght@0,400;1,400&display=swap" rel="stylesheet">
<style>
@page { size: A5; margin: 0 }
* { box-sizing: border-box }
body { margin: 0; background: #FFFFFF; color: #1A1216; font-family: 'Crimson Pro', Georgia, serif; -webkit-print-color-adjust: exact; print-color-adjust: exact }
.page { width: 148mm; height: 210mm; padding: 18mm 16mm; page-break-after: always; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center }
.cover, .end { background: #462137; color: #FFFFFF; border: 3mm solid #462137; outline: 0.4mm solid #D4AF37; outline-offset: -7mm }
.cover h1 { font-family: 'Cormorant Upright', serif; font-weight: 400; font-size: 44pt; margin: 0; color: #D4AF37 }
.cover h2 { font-family: 'Cormorant Upright', serif; font-weight: 400; font-size: 20pt; margin: 14mm 0 4mm; color: #FFFFFF }
.cover p, .end p { font-size: 13pt; margin: 2mm 0; color: #F5EDF1 }
.rule { width: 30mm; height: 0.4mm; background: #D4AF37; margin: 8mm 0 }
.msgs { display: block; padding: 14mm 14mm 10mm; text-align: left }
.msg { background: #FFFFFF; border: 0.3mm solid #D4AF37; border-left: 1.6mm solid #653853; border-radius: 6px; padding: 6mm 7mm; margin-bottom: 6mm; break-inside: avoid }
.msg p { margin: 0 0 3mm; font-size: 12.5pt; line-height: 1.45; white-space: pre-wrap; color: #1A1216 }
.msg .from { font-family: 'Cormorant Upright', serif; font-size: 13pt; color: #653853; font-weight: 600 }
.end h2 { font-family: 'Cormorant Upright', serif; font-weight: 400; font-size: 26pt; color: #D4AF37; margin: 0 }
</style></head><body>
<section class="page cover"><h1>${esc(person1)} &amp; ${esc(person2)}</h1><div class="rule"></div>
<p>${esc(siteConfig.weddingDateText)}</p><h2>Words from the people who love you</h2>
<p>${messages.length} messages</p><p style="margin-top:10mm;color:#D4AF37">${esc(hashtag)}</p></section>
<section class="msgs">${messages
    .map((m) => `<div class="msg"><p>${esc(m.text)}</p><div class="from">— ${esc(m.name)}</div></div>`)
    .join("")}</section>
<section class="page end"><h2>With all our love</h2><div class="rule"></div><p>Thank you for letting us celebrate with you.</p><p style="color:#D4AF37">${esc(hashtag)}</p></section>
</body></html>`;

  const outDir = path.resolve(process.cwd(), "exports");
  fs.mkdirSync(outDir, { recursive: true });
  const htmlPath = path.join(outDir, "guest-messages.html");
  const pdfPath = path.join(outDir, "guest-messages.pdf");
  fs.writeFileSync(htmlPath, html);
  execFileSync(
    CHROME,
    ["--no-sandbox", "--no-pdf-header-footer", "--virtual-time-budget=10000", `--print-to-pdf=${pdfPath}`, `file://${htmlPath}`],
    { stdio: "ignore" },
  );
  console.log(`Wrote ${messages.length} messages to ${pdfPath}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
