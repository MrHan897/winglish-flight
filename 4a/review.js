/* Recommendations are derived from submitted answers. Never persist a score or a priority. */
import { context as bank } from "./catalog.js";
("use strict");
const HISTORY_DAYS = 3,
  SUPPORT_DAYS = 2,
  WAIT_WEEKDAYS = 3;
const catalogs = new WeakMap();

// Stable per-course references let a restored question keep its original difficulty.
function variants(course) {
  if (catalogs.has(course)) return catalogs.get(course);
  const result = new Map();
  if (course.id === "flight" && course.version === 1) {
    for (const [word, original] of Object.entries(course.review)) {
      const text = bank[word];
      if (!text) continue;
      const meaning = course.words[word].meaning;
      result.set(word, {
        support: {
          ...original,
          reviewMode: "support",
          prompt: "‘" + meaning + "’에 맞는 영어 단어를 써 봐요.",
          hint:
            "첫 글자는 " +
            word[0].toUpperCase() +
            ", 모두 " +
            word.length +
            "글자예요.",
        },
        context: {
          ...original,
          reviewMode: "context",
          skill: "application",
          prompt: "빈칸에 들어갈 단어를 써 봐요.",
          english: text.english,
          translation: text.korean,
        },
      });
    }
  }
  catalogs.set(course, result);
  return result;
}

function identifyReviews() {
  return (q) => Boolean(q.reviewMode);
}
function question(entry, course) {
  const alternate = variants(course).get(entry.word)?.[entry.mode];
  return alternate || { ...course.review[entry.word], reviewMode: "recall" };
}

// A paused Friday run may receive Monday answers after a newer weekend run.
// Aggregate by response date, including only the most recent graded dates.
function histories(state) {
  const history = new Map();
  for (const run of state.runs)
    for (const a of run.attempts) {
      if (
        !a.word ||
        typeof a.correct !== "boolean" ||
        !a.day ||
        a.day > state.date
      )
        continue;
      if (!history.has(a.word)) history.set(a.word, new Map());
      const recent = history.get(a.word);
      if (!recent.has(a.day)) {
        recent.set(a.day, { miss: false, hint: false });
        if (recent.size > HISTORY_DAYS)
          recent.delete([...recent.keys()].sort()[0]);
      }
      const day = recent.get(a.day);
      if (!day) continue;
      day.miss ||= !a.correct;
      day.hint ||= a.hinted === true;
    }
  return history;
}

function explain(w, mode, hintDays, missDays) {
  if (mode === "context") return "혼자 떠올린 단어를 새 문장에 써 봐요.";
  if (w.status === "difficult") {
    if (hintDays && missDays) return "힌트를 쓰거나 답을 찾기 어려웠어요.";
    if (hintDays) return "힌트 없이 한 번 더 떠올려 봐요.";
    return "어려웠던 단어를 다시 연습해요.";
  }
  return w.streak
    ? "시간을 두고 기억을 확인해요."
    : "뜻을 보고 직접 떠올려 봐요.";
}

function waited(due, today) {
  // Only mission days count. A Friday due date is one study day late on Monday.
  const date = new Date(due + "T00:00:00Z");
  let elapsed = 0;
  while (elapsed < WAIT_WEEKDAYS) {
    date.setUTCDate(date.getUTCDate() + 1);
    const weekday = date.getUTCDay();
    if (weekday >= 1 && weekday <= 5) elapsed++;
  }
  return date.getTime() <= Date.parse(today);
}

function plan(state, course, limit) {
  const history = histories(state);
  const options = variants(course);
  const entries = [];
  for (const w of Object.values(state.words)) {
    if (!Object.hasOwn(course.review, w.word)) continue;
    const recent = [...(history.get(w.word)?.values() || [])];
    const hintDays = recent.filter((d) => d.hint).length;
    const missDays = recent.filter((d) => d.miss).length;
    const difficultDays = recent.filter((d) => d.hint || d.miss).length;
    let mode = "recall";
    if (options.has(w.word)) {
      if (w.status === "difficult" && difficultDays >= SUPPORT_DAYS)
        mode = "support";
      else if (w.status !== "difficult" && w.streak >= 1) mode = "context";
    }
    entries.push({
      ...w,
      mode,
      days: recent.length,
      hintDays,
      missDays,
      difficultDays,
      protected: false,
      reason: explain(w, mode, hintDays, missDays),
    });
  }
  const scheduled = (a, b) =>
    a.next_due.localeCompare(b.next_due) || a.word.localeCompare(b.word);
  const rank = (w) =>
    w.next_due > state.date ? 2 : w.status === "difficult" ? 0 : 1;
  entries.sort((a, b) => {
    const order = rank(a) - rank(b);
    if (order) return order;
    if (rank(a) === 0 && a.difficultDays !== b.difficultDays)
      return b.difficultDays - a.difficultDays;
    return scheduled(a, b);
  });
  // Keep one place for the longest wait. Remaining places still target recent difficulties.
  const due = entries.filter((w) => w.next_due <= state.date);
  if (due.length > limit) {
    const oldest = due.sort(scheduled)[0];
    if (waited(oldest.next_due, state.date)) {
      oldest.protected = true;
      oldest.reason = "복습일이 오래 지나 먼저 만나요.";
      entries.splice(entries.indexOf(oldest), 1);
      entries.unshift(oldest);
    }
  }
  return entries;
}
export { plan, identifyReviews, question };
