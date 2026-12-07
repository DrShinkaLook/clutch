// Pure grading helpers: no AI, no database, so they can be unit-tested (see tests/).
export const clip = (s, n) => String(s ?? "").slice(0, n);
export const shortQ = (q) => { const s = String(q || ""); if (s.length <= 140) return s; const cut = s.slice(0, 140); return cut.slice(0, cut.lastIndexOf(" ")) + "..."; };

// Public name on the leaderboard and share page: first name and last initial ("Kobi D."), unless the person opted in.
export function shortName(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] || "Anonymous";
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

// How well the resume covers this posting. The score is plain keyword matching, not AI,
// and every suggested rewrite must start from a line that is really in the resume.
export function resumeMatch(resume, r, extra) {
  const text = " " + String(resume).toLowerCase().replace(/\s+/g, " ") + " ";
  const terms = [...(extra || []), ...(Array.isArray(r.keywords) ? r.keywords : [])]
    .map((k) => (typeof k === "string" ? { term: k, variants: [] } : k))
    .filter((k, i, arr) => k && k.term && arr.findIndex((x) => String(x.term).toLowerCase() === String(k.term).toLowerCase()) === i)
    .slice(0, 16);
  const esc = (s) => String(s).toLowerCase().trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const has = (k) => [k.term, ...(k.variants || [])].some((v) => v && new RegExp(`[^a-z0-9]${esc(v)}[^a-z0-9]`).test(text));
  const matched = terms.filter(has).map((k) => clip(k.term, 40));
  const missing = terms.filter((k) => !has(k)).map((k) => clip(k.term, 40));
  const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9%$ ]+/g, " ").replace(/\s+/g, " ").trim();
  const rn = norm(resume);
  const rewrites = (Array.isArray(r.resume_rewrites) ? r.resume_rewrites : [])
    .filter((x) => x && norm(x.before).length > 12 && rn.includes(norm(x.before)) && norm(x.after) !== norm(x.before))
    .slice(0, 3)
    .map((x) => ({ before: clip(x.before, 300), after: clip(x.after, 300) }));
  return { score: terms.length ? Math.round((matched.length / terms.length) * 100) : 0, matched, missing: missing.slice(0, 8), rewrites };
}

// Keep only evidence quotes that really appear in the answer, so feedback can't invent what you said.
export function verifyEvidence(ev, answer) {
  const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();
  const a = norm(answer);
  const out = {};
  for (const k of ["clarity", "structure", "depth", "relevance"]) {
    const q = clip(ev && typeof ev === "object" ? ev[k] : "", 200).trim().replace(/^["“']|["”']$/g, "");
    const n = norm(q);
    out[k] = n.split(" ").length >= 3 && a.includes(n) ? q : "";
  }
  return out;
}

export function nextSteps(groups, lang) {
  const es = lang === "es";
  const useful = (f) => f && !/^\s*(none|n\/a|nothing|no (?:changes|fixes|improvements?) needed|continue to)/i.test(f);
  const steps = [...groups].filter((g) => g.best < 85).sort((a, b) => a.best - b.best).slice(0, 3).map((g) => ({
    task: es ? `Responde otra vez: "${shortQ(g.q)}"` : `Answer this one again: "${shortQ(g.q)}"`,
    fix: clip((g.fixes || []).find(useful) || (es ? "Termina con lo que pasó al final." : "Finish with what happened in the end."), 200),
    score: g.best,
  }));
  const top = [...groups].sort((a, b) => b.best - a.best)[0];
  if (steps.length < 3 && top && top.best >= 85) steps.push({ task: es ? `Guarda tu mejor respuesta en "Mis historias": "${shortQ(top.q)}"` : `Save your best answer to My stories: "${shortQ(top.q)}"`, fix: es ? "Podrás reutilizarla en la entrevista real." : "You can reuse that story in the real interview.", score: top.best });
  if (steps.length < 3) steps.push({ task: es ? "Responde la pregunta del día tres días seguidos." : "Answer the Question of the day three days in a row.", fix: es ? "Una pregunta al día mantiene tus respuestas listas." : "One question a day keeps your answers ready.", score: null });
  return steps;
}
