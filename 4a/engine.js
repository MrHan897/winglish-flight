/* Calendar and progress shared by the daily learner and the fictional demo. */
import * as reviews from "./review.js";
import { shared, bands } from "./catalog.js";
const defaultCourse = { ...shared, ...bands["3-4"] };
("use strict");
const DAY = 86400000;
const REVIEW_LIMIT = 4;
const kinds = {
  diagnosis: "시작 수준 확인",
  mission: "오늘의 미션",
  weekly: "주간 단어 시험",
  monthly: "월간 점검",
};
const levels = { easy: "기초", basic: "기본", challenge: "도전" };
const statuses = {
  new: "처음 학습",
  scheduled: "복습 예정",
  difficult: "아직 어려움",
  settled: "정착",
  recheck: "다시 점검",
};

const utc = (day) => new Date(day + "T00:00:00Z");
const iso = (time) => new Date(time).toISOString().slice(0, 10);
const add = (day, count) => iso(utc(day).getTime() + count * DAY);
const weekday = (day) => (utc(day).getUTCDay() + 6) % 7;
const saturday = (day) => add(day, 5 - weekday(day));
const nextEligible = (day) =>
  weekday(day) < 5 ? day : add(day, 7 - weekday(day));
const isExam = (kind) => kind === "weekly" || kind === "monthly";
const semantic = (item) =>
  item.kind === "recall" && ["vocabulary", "application"].includes(item.skill);
const fresh = () => ({
  version: 1,
  date: "2026-01-26",
  started: false,
  serial: 0,
  child: {
    pk: 1,
    nickname: "하늘",
    grade_band: "3-4",
    diagnosed: false,
    level: "basic",
    interest: "",
    scenario: "window",
  },
  runs: [],
  words: {},
});

const clockError =
  "서울 날짜를 확인할 수 없어요. 기기의 날짜와 시간을 확인해 주세요.";
function validDate(day) {
  if (
    typeof day !== "string" ||
    !/^\d{4}-\d\d-\d\d$/.test(day) ||
    day < "0001-01-01"
  )
    return false;
  const date = utc(day);
  return Number.isFinite(date.getTime()) && iso(date) === day;
}
let seoulCalendar;
function seoulDay(now = new Date()) {
  try {
    const time = Date.prototype.getTime.call(now);
    seoulCalendar ||= new Intl.DateTimeFormat("en", {
      timeZone: "Asia/Seoul",
      era: "short",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = Object.fromEntries(
      seoulCalendar.formatToParts(time).map((p) => [p.type, p.value]),
    );
    const day = [parts.year.padStart(4, "0"), parts.month, parts.day].join("-");
    if (parts.era === "AD" && validDate(day)) return day;
  } catch {
    /* An invalid clock or missing time zone must stop daily saves. */
  }
  throw Error(clockError);
}

function chosenDay(state, sat, sun) {
  return state.runs.find(
    (r) => isExam(r.kind) && r.chosen_day >= sat && r.chosen_day <= sun,
  )?.chosen_day;
}

function rollDay(state, today) {
  if (!validDate(today) || !validDate(state.date) || today < state.date)
    throw Error(clockError);
  if (
    state.runs.some(
      (r) =>
        r.day > today ||
        r.planned_on > today ||
        r.completed_on > today ||
        r.chosen_day > today ||
        r.attempts?.at(-1)?.day > today,
    )
  )
    throw Error(clockError);
  const sat = saturday(today);
  const chosen = chosenDay(state, sat, add(sat, 1));
  let changed = state.date !== today;
  for (const run of state.runs) {
    if (!isExam(run.kind) || !run.draft) continue;
    if (
      run.completed_on ||
      saturday(run.day) !== sat ||
      (chosen && chosen !== today)
    ) {
      run.draft = "";
      changed = true;
    }
  }
  state.date = today;
  return changed;
}

function periodWords(state, first, last, bank) {
  const seen = new Set();
  const complete = state.runs.filter(
    (r) =>
      r.kind === "mission" && r.completed_on >= first && r.completed_on <= last,
  );
  complete.sort(
    (a, b) => a.completed_on.localeCompare(b.completed_on) || a.pk - b.pk,
  );
  for (const r of complete)
    for (const a of r.attempts)
      if (a.word && Object.hasOwn(bank, a.word)) seen.add(a.word);
  return Array.from(seen);
}

function reviewPlan(state, course = defaultCourse) {
  return reviews.plan(state, course, REVIEW_LIMIT);
}

function dueList(state, course = defaultCourse) {
  return reviewPlan(state, course).map((w) => state.words[w.word]);
}

function backlog(state, due) {
  const prev = add(state.date, weekday(state.date) === 0 ? -3 : -1);
  const attended = state.runs.some(
    (r) => r.kind === "mission" && r.completed_on === prev,
  );
  return (
    due.filter(
      (w) =>
        w.status === "difficult" ||
        (attended ? w.next_due < prev : w.next_due <= prev),
    ).length >= REVIEW_LIMIT
  );
}

function examWindow(state, course = defaultCourse) {
  const sat = saturday(state.date);
  const sun = add(sat, 1);
  const first = sat.slice(0, 8) + "01";
  const lastMonth = add(first, -1);
  const chosen = chosenDay(state, sat, sun);
  const weekly = state.runs.find((r) => r.kind === "weekly" && r.key === sat);
  const monthly =
    Number(sat.slice(8)) <= 7
      ? state.runs.find(
          (r) => r.kind === "monthly" && r.key === lastMonth.slice(0, 7),
        )
      : null;
  return {
    sat,
    sun,
    chosen,
    weekly,
    monthly,
    eligible: !chosen || chosen === state.date,
    weekend: weekday(state.date) >= 5,
    monthlyWeekend: Number(sat.slice(8)) <= 7,
    weeklyWords: periodWords(state, add(sat, -5), add(sat, -1), course.weekly),
    monthlyWords: periodWords(
      state,
      lastMonth.slice(0, 8) + "01",
      lastMonth,
      course.monthly,
    ),
    monthKey: lastMonth.slice(0, 7),
  };
}

// The original demo saved display numbers before course and lesson IDs existed.
const inCourse = (run, course) =>
  (run.course_id ?? defaultCourse.id) === course.id;
function lessonNumber(run, course) {
  if (run.lesson_id === undefined) return run.lesson_number;
  return course.lessons.findIndex((lesson) => lesson.id === run.lesson_id) + 1;
}

function overview(s, course = defaultCourse) {
  const ex = examWindow(s, course);
  const due = dueList(s, course).filter((w) => w.next_due <= s.date);
  const complete = new Set(
    s.runs
      .filter(
        (r) =>
          r.kind === "mission" &&
          inCourse(r, course) &&
          r.completed_on &&
          r.completed_on <= s.date,
      )
      .map((r) => lessonNumber(r, course))
      .filter(Boolean),
  );
  const pending = (r) => r && !r.completed_on && r.day <= s.date;
  const examDay = ex.weekend && ex.eligible;
  let active;
  const dayDone = s.runs.some(
    (r) => r.kind === "mission" && r.completed_on === s.date,
  );
  let number = course.lessons.findIndex((_, i) => !complete.has(i + 1)) + 1;
  if (examDay) active = [ex.weekly, ex.monthly].find(pending);
  if (!ex.weekend) {
    active = s.runs.find(
      (r) => r.kind === "mission" && inCourse(r, course) && pending(r),
    );
    if (active) number = lessonNumber(active, course);
    else if (!dayDone && backlog(s, due)) number = 0;
  }
  if (!active && !s.child.diagnosed && (s.daily !== true || !ex.weekend)) {
    active = s.runs.find((r) => r.kind === "diagnosis" && pending(r));
  }
  return {
    completed: complete.size,
    next_lesson: number,
    active,
    done_today: dayDone,
    due_count: due.length,
    week_count: ex.weeklyWords.length,
    chosen_day: ex.chosen || null,
    weekly_done: Boolean(ex.weekly?.completed_on),
    weekly_available:
      examDay && ex.weeklyWords.length > 0 && !ex.weekly?.completed_on,
    monthly_done: Boolean(ex.monthly?.completed_on),
    monthly_available:
      examDay &&
      ex.monthlyWeekend &&
      (ex.monthly || ex.monthlyWords.length >= 3) &&
      !ex.monthly?.completed_on,
  };
}

function checkDate(s, kind) {
  if (kind === "mission" && weekday(s.date) >= 5)
    throw Error("평일 미션은 다음 평일에 이어서 해요.");
  if (s.daily === true && kind === "diagnosis" && weekday(s.date) >= 5)
    throw Error("시작 수준 확인은 평일에 열려요.");
  if (isExam(kind)) {
    const ex = examWindow(s);
    if (!ex.weekend) throw Error("시험은 토요일이나 일요일에 열려요.");
    if (!ex.eligible)
      throw Error("이번 주 시험은 처음 답을 제출한 날에만 이어갈 수 있어요.");
    if (kind === "monthly" && !ex.monthlyWeekend)
      throw Error("월간 점검은 첫 토요일과 그다음 일요일에 열려요.");
  }
}

function requireOpen(s, run) {
  if (run.completed_on) return;
  checkDate(s, run.kind);
  if (run.kind === "diagnosis" && s.child.diagnosed)
    throw Error("시작 수준 확인을 마쳤어요.");
  if (isExam(run.kind) && saturday(run.day) !== saturday(s.date))
    throw Error("이번 시험의 응시 기간이 지났어요.");
}

function resume(s, run, course) {
  if (run.kind !== "mission" || run.completed_on || s.date <= run.planned_on)
    return;
  const current = run.items[run.cursor];
  const rest = run.items.slice(run.cursor + 1);
  const ordered = reviewPlan(s, course);
  const recalling =
    !run.feedback &&
    (!run.hinted || current.skill === "vocabulary") &&
    semantic(current);
  const review = reviews.identifyReviews(s, run, course);
  const used = new Set();
  run.attempts.forEach((a, i) => {
    if (a.day === s.date && review(run.items[i])) used.add(a.word);
  });
  if (!run.feedback && review(current)) used.add(current.word);
  const waiting = new Set(rest.filter(review).map((q) => q.word));
  const retries = ordered
    .filter(
      (w) =>
        (w.next_due <= s.date || waiting.has(w.word)) &&
        !used.has(w.word) &&
        !(recalling && w.word === current.word),
    )
    .slice(0, Math.max(0, REVIEW_LIMIT - used.size))
    .map((w) => reviews.question(w, course, s.daily));
  run.items = [
    ...run.items.slice(0, run.cursor + 1),
    ...merge(
      retries,
      rest.filter((q) => !review(q)),
    ),
  ];
  run.planned_on = s.date;
}

function merge(retries, lesson) {
  const vocab = (q) => q.kind === "recall" && q.skill === "vocabulary";
  const covered = new Set(retries.filter(vocab).map((q) => q.word));
  return [
    ...retries,
    ...lesson.filter((q) => !vocab(q) || !covered.has(q.word)),
  ];
}
function start(s, kind, course) {
  checkDate(s, kind);
  let items,
    key,
    number = 0,
    deferred = null;
  if (kind === "diagnosis") {
    const prior = s.runs.find((r) => r.kind === kind);
    if (s.child.diagnosed && !prior?.completed_on)
      throw Error("시작 수준 확인을 건너뛰었어요.");
    if (prior) return prior;
    items = course.diagnosis;
    key = "initial";
  } else if (kind === "mission") {
    const prior = s.runs.find(
      (r) => r.kind === kind && (r.completed_on === s.date || !r.completed_on),
    );
    if (prior) {
      if (!inCourse(prior, course))
        throw Error("다른 과정에서 시작한 미션을 확인해 주세요.");
      prior.lesson_number = lessonNumber(prior, course);
      resume(s, prior, course);
      return prior;
    }
    number = overview(s, course).next_lesson;
    const all = reviewPlan(s, course);
    let due = all.filter((w) => w.next_due <= s.date).slice(0, REVIEW_LIMIT);
    if (!number && !due.length) due = all.slice(0, REVIEW_LIMIT);
    items = due.map((w) => reviews.question(w, course, s.daily));
    if (number) {
      const form = number + "-" + s.child.level + "-" + s.child.scenario + "-";
      const introductions = course.forms[form + "0"].filter(
        (q) => q.kind === "learn",
      );
      const busy =
        due.length === REVIEW_LIMIT &&
        number < course.lessons.length &&
        introductions.length > 1;
      if (busy) deferred = introductions.at(-1);
      const carried =
        number > 1 &&
        s.runs.find(
          (r) =>
            r.kind === kind &&
            inCourse(r, course) &&
            lessonNumber(r, course) === number - 1 &&
            r.completed_on &&
            r.deferred,
        )?.deferred;
      if (carried) items.push(carried);
      items = merge(items, course.forms[form + Number(busy)]);
    }
    if (!items.length) throw Error("아직 복습할 단어가 없어요.");
    key = s.date;
  } else if (isExam(kind)) {
    const ex = examWindow(s, course);
    key = kind === "weekly" ? ex.sat : ex.monthKey;
    const prior = s.runs.find((r) => r.kind === kind && r.key === key);
    if (prior) return prior;
    if (kind === "weekly") {
      if (!ex.weeklyWords.length)
        throw Error("이번 주에 완료한 평일 미션의 단어가 아직 없어요.");
      const level = s.child.level === "easy" ? "easy" : "basic";
      items = ex.weeklyWords.map((w, i) => course.weekly[w][level][i % 4]);
    } else {
      if (ex.monthlyWords.length < 3)
        throw Error("지난달에 배운 단어가 세 개 이상이면 월간 점검이 열려요.");
      items = ex.monthlyWords.slice(0, 3).map((w, i) => course.monthly[w][i]);
    }
  } else throw Error("학습 종류를 찾을 수 없어요.");
  const run = {
    pk: ++s.serial,
    kind,
    key,
    day: s.date,
    planned_on: s.date,
    lesson_number: number,
    course_id: course.id,
    lesson_id: number ? course.lessons[number - 1].id : null,
    items: [...items],
    deferred,
    cursor: 0,
    draft: "",
    hinted: false,
    feedback: null,
    chosen_day: null,
    completed_on: null,
    attempts: [],
  };
  s.runs.push(run);
  return run;
}

function schedule(s, item, attempt) {
  if (!item.word) return;
  const day = attempt.day;
  const w = (s.words[item.word] ||= {
    word: item.word,
    status: "new",
    next_due: nextEligible(add(day, 3)),
    streak: 0,
    recall: "",
    lapse: "",
  });
  w.last_response = attempt;
  if (attempt.correct !== null && (!attempt.correct || attempt.hinted)) {
    Object.assign(w, {
      status: "difficult",
      next_due: nextEligible(add(day, 1)),
      streak: 0,
      recall: "",
      lapse: day,
    });
  } else if (
    attempt.correct &&
    semantic(item) &&
    w.recall < day &&
    w.lapse < day
  ) {
    w.streak = Math.min(w.streak + 1, 3);
    w.recall = day;
    if (w.status === "difficult" && (weekday(day) >= 5 || day < w.next_due))
      return;
    w.next_due = nextEligible(add(day, [3, 7, 14][w.streak - 1]));
    w.status = w.streak >= 2 ? "settled" : w.lapse ? "recheck" : "scheduled";
  }
}

function normalize(text) {
  return String(text || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/’/g, "'")
    .trim()
    .replace(/[.!?]+$/g, "")
    .trim()
    .replace(/\s+/g, " ");
}

function feedbackFor(item, attempt, course) {
  const { correct, hinted } = attempt;
  const message =
    correct === null
      ? "소리 내어 연습했어요."
      : correct && !hinted
        ? "혼자 답을 찾았어요."
        : (hinted && correct ? "힌트를 보고 맞혔어요. " : "") +
          (item.word
            ? item.word +
              " · " +
              course.words[item.word].meaning +
              ". 다음 평일에 다시 만나요."
            : "알맞은 표현을 읽고 따라 말해 봐요.");
  return { correct, answer: item.answer || "", message };
}

function submit(s, run, pos, answer, course) {
  if (run.completed_on || pos !== run.cursor || run.feedback) return;
  requireOpen(s, run);
  const item = run.items[pos],
    ungraded = ["learn", "speak"].includes(item.kind);
  if (ungraded && answer !== "continue")
    throw Error("연습을 마치면 확인 버튼을 눌러 주세요.");
  if (!ungraded && !String(answer || "").trim())
    throw Error("답을 쓰거나 ‘모르겠어요’를 눌러 주세요.");
  resume(s, run, course);
  const unknown = answer === "__unknown__";
  const correct = ungraded
    ? null
    : !unknown &&
      [item.answer, ...(item.accepted || [])].some(
        (a) => normalize(a) === normalize(answer),
      );
  const a = {
    kind: item.kind,
    skill: item.skill,
    word: item.word || "",
    day: s.date,
    correct,
    hinted: run.hinted,
    unknown,
  };
  run.attempts.push(a);
  if (isExam(run.kind)) run.chosen_day ||= s.date;
  schedule(s, item, a);
  run.feedback = feedbackFor(item, a, course);
  run.draft = "";
  if (isExam(run.kind) && pos === run.items.length - 1)
    run.completed_on = s.date;
}

function advance(s, run, pos, course) {
  if (pos !== run.cursor || !run.feedback) return;
  requireOpen(s, run);
  resume(s, run, course);
  run.cursor++;
  Object.assign(run, { feedback: null, hinted: false, draft: "" });
  if (run.cursor < run.items.length) return;
  run.completed_on = run.chosen_day || s.date;
  if (run.kind === "diagnosis") {
    const count = run.attempts.filter((a) => a.correct && !a.hinted).length;
    Object.assign(s.child, {
      level: count < 3 ? "easy" : count < 5 ? "basic" : "challenge",
      diagnosed: true,
    });
  }
}

function growth(s) {
  const baseline = s.runs.find((r) => r.kind === "diagnosis" && r.completed_on);
  const rows = Object.entries({
    vocabulary: "단어 회상",
    listening: "듣기",
    application: "상황 반응",
  }).map(([skill, label]) => ({
    skill,
    label,
    baseline_correct: 0,
    baseline_total: 0,
    current_correct: 0,
    current_total: 0,
  }));
  const weeks = new Map(),
    months = new Map();
  let total = 0,
    correct = 0;
  const increment = (table, label, credit) => {
    const bucket = table.get(label) || { label, total: 0, correct: 0 };
    bucket.total++;
    bucket.correct += credit;
    table.set(label, bucket);
  };
  for (const run of s.runs)
    for (const a of run.attempts) {
      if (a.correct === null) continue;
      const credit = Number(a.correct && !a.hinted);
      if (semantic(a)) {
        total++;
        correct += credit;
        increment(weeks, add(a.day, -weekday(a.day)) + " 주", credit);
        increment(months, a.day.slice(0, 7), credit);
      }
      if (
        !baseline ||
        (run.pk !== baseline.pk &&
          (run.pk < baseline.pk || run.kind === "diagnosis"))
      )
        continue;
      if (!baseline.items.some((q) => q.kind === a.kind && q.skill === a.skill))
        continue;
      const row = rows.find((r) => r.skill === a.skill);
      if (!row) continue;
      const group = run.pk === baseline.pk ? "baseline" : "current";
      row[group + "_total"]++;
      row[group + "_correct"] += credit;
    }
  for (const row of rows)
    row.ready = row.baseline_total >= 2 && row.current_total >= 2;
  const byLabel = (table) =>
    [...table.values()].sort((a, b) => a.label.localeCompare(b.label));
  const recommendations = reviewPlan(s).slice(0, REVIEW_LIMIT);
  return {
    recall_total: total,
    recall_correct: correct,
    weeks: byLabel(weeks),
    months: byLabel(months),
    comparison: rows,
    review_plan: recommendations,
    next_words: recommendations.map((w) => s.words[w.word]),
  };
}

const api = {
  kinds,
  levels,
  statuses,
  REVIEW_LIMIT,
  fresh,
  utc,
  add,
  weekday,
  saturday,
  nextEligible,
  validDate,
  seoulDay,
  rollDay,
  isExam,
  reviewPlan,
  dueList,
  examWindow,
  overview,
  requireOpen,
  start,
  submit,
  advance,
  growth,
  schedule,
  feedbackFor,
};
export default api;
