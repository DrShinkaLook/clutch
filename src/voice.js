// Interviewer voices, warmest first. All run on Workers AI's free daily allowance.
// Deepgram Aura-2 sounds the most like a real person but costs 2,727 neurons per 1,000 characters,
// so voicePlan() uses it while today's budget has room, and always for question audio that is cached and reused.
export const TTS_AURA2 = { en: "@cf/deepgram/aura-2-en", es: "@cf/deepgram/aura-2-es" };
export const TTS_AURA1 = "@cf/deepgram/aura-1";
export const TTS_MELO = "@cf/myshell-ai/melotts";
export const SPEAKER = { en: "athena", es: "estrella" }; // calm, smooth voices

// Which voices to try, best first. `used` is today's AI use from 0 to 1.
// Cached lines are made once and replayed for free, so they get the best voice unless the day is nearly used up.
// VOICE = "aura" always uses Aura; VOICE = "melo" always uses MeloTTS.
export function voicePlan(lang, used, cache, pinned = "") {
  const lg = lang === "es" ? "es" : "en";
  if (pinned === "melo") return [TTS_MELO];
  const best = [TTS_AURA2[lg], ...(lg === "en" ? [TTS_AURA1] : []), TTS_MELO];
  if (pinned === "aura" || (cache && used < 0.7) || used < 0.35) return best;
  if (used < 0.55 && lg === "en") return [TTS_AURA1, TTS_MELO];
  return [TTS_MELO];
}

// Neurons a line of speech costs (Cloudflare's published rates).
export function voiceCost(model, chars) {
  if (model === TTS_MELO) return (chars / 900) * 18.63;
  return (chars / 1000) * (model.includes("aura-2") ? 2727.27 : 1363.64);
}
