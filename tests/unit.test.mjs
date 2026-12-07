// Unit tests for the parts of Clutch that don't need AI or a database.
// Run with: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { safetyCheck, saidUnsafe, bankFor, pickThree, dailyFor, BANK } from "../src/bank.js";
import { verifyEvidence, resumeMatch, nextSteps, shortName, shortQ } from "../src/grading.js";

const flagged = (answer, role, label) => safetyCheck(answer, role).items.some((x) => x.label === label && x.level === "bad");

test("safety check: guessing is flagged, saying you wouldn't guess is not", () => {
  assert.equal(flagged("I didn't check, I just guessed it was fine.", "pharm", "Guessing"), true);
  assert.equal(flagged("I guessed the dose and filled it.", "pharm", "Guessing"), true);
  assert.equal(flagged("It was probably fine so I handed it over.", "pharm", "Guessing"), true);
  assert.equal(flagged("I wouldn't guess or say it's fine. I'd get the pharmacist.", "pharm", "Guessing"), false);
  assert.equal(flagged("I would never guess, I'd ask the pharmacist.", "pharm", "Guessing"), false);
  assert.equal(flagged("Instead of guessing I checked with the pharmacist.", "pharm", "Guessing"), false);
});

test("safety check: Spanish guessing is caught", () => {
  assert.equal(flagged("Adiviné la dosis.", "pharm", "Guessing"), true);
  assert.equal(flagged("No lo adiviné, le pregunté al farmacéutico.", "pharm", "Guessing"), false);
});

test("safety check: a strong pharmacy answer passes and names the pharmacist", () => {
  const r = safetyCheck("I put the prescription on hold, double-checked the original against the label, and flagged it for the pharmacist to verify before it went out.", "pharm");
  assert.notEqual(r.worst, "bad");
  assert.ok(r.items.some((x) => x.label === "Escalation" && x.level === "ok"));
});

test("safety check: patient identifiers are flagged", () => {
  const r = safetyCheck("Mrs. Johnson, born 03/14/1952, came in and I told the pharmacist.", "pharm");
  assert.equal(r.worst, "bad");
});

test("saidUnsafe ignores a negation in the same clause only", () => {
  assert.equal(saidUnsafe(/\bguess/i, "I didn't check, I just guessed"), true);
  assert.equal(saidUnsafe(/\bguess/i, "I wouldn't guess"), false);
});

test("evidence check keeps only words the candidate really said", () => {
  const answer = "I put the prescription on hold and showed the pharmacist the math.";
  const ev = verifyEvidence({ clarity: "put the prescription on hold", structure: "I called the doctor myself", depth: "", relevance: "showed the pharmacist the math" }, answer);
  assert.equal(ev.clarity, "put the prescription on hold");
  assert.equal(ev.structure, "");
  assert.equal(ev.relevance, "showed the pharmacist the math");
});

test("resume match counts keywords without AI and only keeps real rewrite lines", () => {
  const resume = "Pharmacy technician. Entered prescriptions in the pharmacy software and handled prior authorizations for insurance rejections.";
  const r = resumeMatch(resume, {
    keywords: [{ term: "prior authorization", variants: ["prior authorizations"] }, { term: "DEA", variants: [] }],
    resume_rewrites: [
      { before: "Entered prescriptions in the pharmacy software", after: "Entered and verified 300+ prescriptions a day" },
      { before: "Managed a team of 40 pharmacists", after: "Led pharmacy operations" },
    ],
  }, []);
  assert.deepEqual(r.matched, ["prior authorization"]);
  assert.deepEqual(r.missing, ["DEA"]);
  assert.equal(r.score, 50);
  assert.equal(r.rewrites.length, 1);
});

test("next steps skip strong answers and never say 'none needed'", () => {
  const steps = nextSteps([
    { q: "Strong question", best: 95, fixes: ["None needed"] },
    { q: "Weak question", best: 62, fixes: ["None needed", "Say what happened in the end."] },
  ], "en");
  assert.ok(steps[0].task.includes("Weak question"));
  assert.equal(steps[0].fix, "Say what happened in the end.");
  assert.ok(!steps.some((s) => /answer this one again: "strong/i.test(s.task)));
  assert.ok(!steps.some((s) => /none needed/i.test(s.fix)));
});

test("leaderboard names show first name and last initial", () => {
  assert.equal(shortName("Kobi Dao"), "Kobi D.");
  assert.equal(shortName("Mary Jane Watson"), "Mary W.");
  assert.equal(shortName("Kobi"), "Kobi");
  assert.equal(shortName(""), "Anonymous");
});

test("long questions are shortened on a word boundary", () => {
  const q = "word ".repeat(60).trim();
  const s = shortQ(q);
  assert.ok(s.endsWith("...") && s.length <= 143);
});

test("question bank: roles are detected and every pick is a real question", () => {
  assert.equal(bankFor("Certified Pharmacy Technician at a retail pharmacy"), "pharm");
  for (const key of Object.keys(BANK)) {
    const three = pickThree(key, 2);
    assert.equal(three.length, 3, key);
    for (const q of three) assert.ok(q.q.length > 40 && q.looking_for, key);
    assert.ok(dailyFor(key, "2026-12-07").q, key);
  }
});
