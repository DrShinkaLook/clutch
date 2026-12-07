// Grading benchmark: how consistent are Clutch's scores?
// Grades each practice answer in bench/answers.json several times and reports the average and the spread.
//
//   node scripts/bench-grading.mjs http://localhost:8787        (npx wrangler dev, in another terminal)
//   node scripts/bench-grading.mjs https://your-site.workers.dev 3
//
// Each grade uses AI time (about 8 answers x 3 tries = 24 grades). If the Turnstile bot check is on, run it against
// `npx wrangler dev`, where the check is off. Results are saved to bench/results-<date>.csv.
import { readFile, writeFile } from "node:fs/promises";

const base = (process.argv[2] || "http://localhost:8787").replace(/\/$/, "");
const tries = Math.max(1, Math.min(5, Number(process.argv[3]) || 3));
const { answers } = JSON.parse(await readFile(new URL("../bench/answers.json", import.meta.url), "utf8"));

async function post(path, body) {
  const r = await fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw new Error(`${path}: ${d.error || r.status}`);
  return d;
}

const rows = [["date", "kind", "question", "scores", "average", "spread", "your_score", "difference"]];
let spreads = [], diffs = [];
for (const a of answers) {
  const d = await post("/api/daily", { key: "pharm", date: a.date });
  const q = d.questions[0].q;
  const scores = [];
  for (let i = 0; i < tries; i++) scores.push((await post("/api/grade", { session_id: d.session_id, question: q, answer: a.answer, mode: "type" })).score);
  const avg = Math.round(scores.reduce((x, y) => x + y, 0) / scores.length);
  const spread = Math.max(...scores) - Math.min(...scores);
  spreads.push(spread);
  const diff = a.your_score == null ? "" : avg - a.your_score;
  if (diff !== "") diffs.push(Math.abs(diff));
  rows.push([a.date, a.kind, q.slice(0, 60), scores.join(" "), avg, spread, a.your_score ?? "", diff]);
  console.log(`${a.kind.padEnd(7)} ${scores.join(", ").padEnd(14)} avg ${avg}  spread ${spread}${diff !== "" ? `  vs you ${diff > 0 ? "+" : ""}${diff}` : ""}`);
}
const mean = (x) => (x.length ? (x.reduce((a, b) => a + b, 0) / x.length).toFixed(1) : "-");
console.log(`\nAverage spread: ${mean(spreads)} points (same answer, graded ${tries} times)`);
console.log(`Average gap from your scores: ${mean(diffs)} points${diffs.length ? "" : " (fill in your_score in bench/answers.json)"}`);
const file = new URL(`../bench/results-${new Date().toISOString().slice(0, 10)}.csv`, import.meta.url);
await writeFile(file, rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n"));
console.log(`Saved ${file.pathname}`);
