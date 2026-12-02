// Sends the homework alert to every subscribed phone.
// Secrets: VAPID_PRIVATE_KEY, PUSH_SUBSCRIPTIONS (one or more subscription codes from the app).
import fs from "node:fs";
import webpush from "web-push";

const PUBLIC_KEY = "BD_IEfpUsTgh64Hlt6nuSdcK-giLrlT1WYlDAAuIAuGU-WvCgPMNqOXWtfTsG5vwPJpGJX1mZGh6T6KlYfwld3M";
const test = process.env.TEST === "true";
const H = JSON.parse(fs.readFileSync("homework.json", "utf8"));
const kst = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
const keys = Object.keys(H.days).sort();
let key = keys.includes(kst) ? kst : null;
if (!key && test) key = keys.find(k => k >= kst) || keys[keys.length - 1];
if (!key) { console.log(`No homework entry for ${kst}. Nothing sent.`); process.exit(0); }
const kstHour = new Date(Date.now() + 9 * 3600 * 1000).getUTCHours();
const last = fs.existsSync("push/last_sent.txt") ? fs.readFileSync("push/last_sent.txt", "utf8").trim() : "";
if (!test && last === kst) { console.log(`Already sent today (${kst}).`); process.exit(0); }
if (!test && kstHour < 14) { console.log("Too early; waiting for the next try."); process.exit(0); }
const d = H.days[key];

const short = s => s.split(/(?<=\.)\s+(?=[A-Z(])/)[0];
const body = d.items.slice(0, 3).map(x => "• " + short(x)).join("\n") + (d.items.length > 3 ? `\n+${d.items.length - 3} more · Tap to see all` : "\nTap to see all");
const payload = JSON.stringify({ title: `📚 Homework time! ${d.title}${test ? " (test)" : ""}`, body, url: "./?hw=1" });

const raw = (process.env.PUSH_SUBSCRIPTIONS || "").trim();
if (!raw) { console.log("No subscriptions yet."); process.exit(0); }
let subs = [];
try { const j = JSON.parse(raw); subs = Array.isArray(j) ? j : [j]; }
catch { subs = raw.split(/\n(?=\s*\{)/).map(s => JSON.parse(s)); }

webpush.setVapidDetails("mailto:ashleysong486@gmail.com", PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
let ok = 0;
for (const s of subs) {
  try { await webpush.sendNotification(s, payload, { TTL: 6 * 3600, urgency: "high" }); ok++; }
  catch (e) { console.log("Failed for one phone:", e.statusCode, e.body || e.message); }
}
console.log(`Sent ${d.title} to ${ok}/${subs.length} phone(s).`);
if (ok && !test) fs.writeFileSync("push/last_sent.txt", kst + "\n");
if (!ok) process.exit(1);
