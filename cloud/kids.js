// Two children share one guardian account.
export const called = (nickname) => (nickname === "하늘" ? "하늘이" : nickname);

// Which child a request is for. What the guardian sees wins over what was last picked,
// so a switch that failed cannot send the next change to the other child.
export const asking = (data, view, remembered) =>
  data.kid ?? (view?.role === "parent" ? view.kid : undefined) ?? remembered;

// Another device saved first. Send again only if what this screen was answering is still there.
const steps = new Set("answer hint next turn quiz reply assign practice assist story say send interest skip start basicPlace basicDone".split(" "));
const spot = (v) =>
  JSON.stringify([
    v.question?.id,
    v.question?.position,
    Boolean(v.question?.feedback),
    v.team,
    v.challenge,
    v.practice,
    v.story,
    v.pending,
    v.basic,
  ]);
// Each of these names one letter or sentence by its number, so a second time changes nothing.
const numbered = new Set("card ask teach translate dropAsk dropPhrase".split(" "));
// A recording belongs to its question. Whatever else the guardian did must not throw it away.
const asked = (v) => v?.question && JSON.stringify([v.question.id, v.question.position]);
export const replay = (op, before, after) =>
  before?.kid === after.kid &&
  (numbered.has(op) ||
    (op === "sayAloud" && Boolean(asked(before)) && asked(before) === asked(after)) ||
    (steps.has(op) && Boolean(before) && spot(before) === spot(after)));

// What the guardian sees: twice right in a row counts as known. Letter names, letter sounds,
// words heard and words read are learned apart, so they are shown apart.
export function known(basic) {
  const out = { known: { w: [], n: [], s: [], r: [] }, again: { w: [], n: [], s: [], r: [] } };
  for (const [key, { step }] of Object.entries(basic.items))
    out[step >= 2 ? "known" : "again"][key[0]].push(key.slice(2));
  return out;
}
