import test from "node:test";
import assert from "node:assert/strict";
import { voicePlan, voiceCost, TTS_AURA2, TTS_AURA1, TTS_MELO } from "../src/voice.js";
import { safetyCheck } from "../src/bank.js";

test("warm Aura voice first while the day's budget has room", () => {
  assert.deepEqual(voicePlan("en", 0.1, false), [TTS_AURA2.en, TTS_AURA1, TTS_MELO]);
  assert.deepEqual(voicePlan("es", 0.1, false), [TTS_AURA2.es, TTS_MELO]);
});
test("cheaper voices as the day fills up, so grading keeps its budget", () => {
  assert.deepEqual(voicePlan("en", 0.45, false), [TTS_AURA1, TTS_MELO]);
  assert.deepEqual(voicePlan("en", 0.6, false), [TTS_MELO]);
  assert.deepEqual(voicePlan("es", 0.45, false), [TTS_MELO]);
});
test("cached question audio gets the best voice unless the day is nearly used up", () => {
  assert.equal(voicePlan("en", 0.6, true)[0], TTS_AURA2.en);
  assert.deepEqual(voicePlan("en", 0.75, true), [TTS_MELO]);
});
test("VOICE setting pins a voice", () => {
  assert.deepEqual(voicePlan("en", 0.9, false, "melo"), [TTS_MELO]);
  assert.equal(voicePlan("en", 0.9, false, "aura")[0], TTS_AURA2.en);
});
test("voice cost follows Cloudflare's rates", () => {
  assert.ok(Math.abs(voiceCost(TTS_AURA2.en, 1000) - 2727.27) < 0.01);
  assert.ok(Math.abs(voiceCost(TTS_AURA1, 1000) - 1363.64) < 0.01);
  assert.ok(voiceCost(TTS_MELO, 900) < 19);
});
test("other healthcare roles get credit for naming who they'd bring in", () => {
  const r = safetyCheck("I would stop and tell my paramedic partner and call medical control.", "generic");
  assert.equal(r.items.find((x) => x.label === "Escalation").level, "ok");
});
