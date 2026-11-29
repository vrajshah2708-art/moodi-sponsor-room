import { chromium } from "/opt/npm-tools/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const pg = await b.newPage();
await pg.goto("file://" + process.cwd() + "/readme.html", { waitUntil: "networkidle" });
await pg.evaluate(() => document.fonts.ready);
await pg.pdf({ path: "readme.pdf", format: "A4", printBackground: true, displayHeaderFooter: true, headerTemplate: "<span></span>",
  footerTemplate: '<div style="width:100%;font-family:sans-serif;font-size:8px;color:#151a5e;padding:0 14mm;display:flex;justify-content:space-between"><span>Banked · Sponsor cash room for Mood Indigo 2026</span><b>Purvi Rathore (23B2163) · RISA Labs Growth APM · <span class="pageNumber"></span> / <span class="totalPages"></span></b></div>',
  margin: { top: "16mm", bottom: "16mm", left: "14mm", right: "14mm" } });
await b.close();
