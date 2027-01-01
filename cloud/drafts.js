// What is being typed in the post office. The screen is drawn again every few seconds,
// so it is kept here: { ask, askId, ownId, lines: { [id]: { ko, en, translated, tried } } }.
import { clean } from "./phrases.js";

const uuid = () => crypto.randomUUID();
const both = (ko, en) => clean(ko) + "\n" + clean(en);
export const noDrafts = () => ({ ask: "", askId: "", lines: {}, ownId: "" });
// Words written for one child never move to the other.
export const forKid = (drafts, before, now) => (before && before.kid !== now.kid ? noDrafts() : drafts);

export const typeAsk = (drafts, ask) => Object.assign(drafts, { ask, askId: "" });
// The same words sent again after a lost reply keep their number.
export const askData = (drafts, next = uuid) => ({ id: (drafts.askId ||= next()), ko: clean(drafts.ask) });

// Gives the number of the line. A guardian's own line that was already sent and then
// changed is another sentence: the first may have been saved although no reply came.
export function typeLine(drafts, id, ko, en, next = uuid) {
  const line = (drafts.lines[id] ||= {});
  if (id === drafts.ownId && line.tried !== undefined && line.tried !== both(ko, en)) {
    delete drafts.lines[id];
    delete line.tried;
    id = drafts.ownId = next();
    drafts.lines[id] = line;
  }
  // The guardian changed the English too, so it goes with the Korean of now.
  if (line.translated !== undefined && clean(line.en) !== clean(en)) line.translated = clean(ko);
  Object.assign(line, { ko, en });
  return id;
}
// The Korean changed after it was translated, and the English did not.
export const outdated = (line) => line?.translated !== undefined && clean(line.ko) !== line.translated;
export function teachData(drafts, id) {
  const line = drafts.lines[id];
  line.tried = both(line.ko, line.en);
  return { id, ko: clean(line.ko), en: clean(line.en), ...(id === drafts.ownId && { send: true }) };
}
// `asked` is the line as it was when the guardian pressed translate.
export function applyEnglish(drafts, id, asked, english) {
  const line = drafts.lines[id];
  if (!line) return "gone";
  if (!english) return "none";
  if (clean(line.ko) !== asked.ko || line.en !== asked.en) return "changed";
  Object.assign(line, { en: english, translated: asked.ko });
  return "ok";
}
// Saved. What was typed while waiting stays.
export function sent(drafts, op, { id }) {
  if (op === "ask" && drafts.askId === id) typeAsk(drafts, "");
  if (op !== "teach") return;
  delete drafts.lines[id];
  if (drafts.ownId === id) drafts.ownId = "";
}
