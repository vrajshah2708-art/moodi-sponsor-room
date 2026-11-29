import { chromium } from "/opt/npm-tools/node_modules/playwright/index.mjs";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const pg = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await pg.goto("file://" + process.cwd() + "/deck.html", { waitUntil: "networkidle" });
await pg.evaluate(() => document.fonts.ready);
const over = await pg.evaluate(() => [...document.querySelectorAll("section.s")].map((s, i) => {
  const r = s.getBoundingClientRect(); const bad = [];
  s.querySelectorAll("*").forEach(e => { const q = e.getBoundingClientRect(); if (q.bottom > r.bottom + 1 || q.right > r.right + 1) bad.push(e.tagName + "." + e.className + ":" + Math.round(q.bottom - r.top)); });
  const foot = s.querySelector(".foot").getBoundingClientRect(); let maxB = 0;
  s.querySelectorAll(".grid, .card, .sowhat").forEach(e => { if (!e.closest(".foot")) maxB = Math.max(maxB, e.getBoundingClientRect().bottom - r.top); });
  return { slide: i + 1, overflow: bad.slice(0, 5), contentBottom: Math.round(maxB), footTop: Math.round(foot.top - r.top) };
}));
console.log(JSON.stringify(over));
const secs = await pg.$$("section.s");
for (let i = 0; i < secs.length; i++) await secs[i].screenshot({ path: `p${i + 1}.png` });
await pg.pdf({ path: "deck.pdf", width: "1920px", height: "1080px", printBackground: true });
await b.close();
