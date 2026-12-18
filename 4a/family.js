import { shared, bands, library } from "./catalog.js";
import L from "./engine.js";
import { icons, messages, topics } from "./shared.js";

const minute = 60000,
  day = 1440 * minute;
const courses = Object.fromEntries(
  Object.entries(bands).map(([k, v]) => [k, { ...shared, ...v }]),
);
const own = (obj, key) => typeof key === "string" && Object.hasOwn(obj, key);
export async function digest(value) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(hash), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
export const initial = (key) => ({ key, version: 0 });
function check(ok, reason = "invalid") {
  if (!ok) throw new Error(reason);
}
function pick(n) {
  return crypto.getRandomValues(new Uint32Array(1))[0] % n;
}
function monthReport(s) {
  const first = s.date.slice(0, 7),
    last = L.add(first + "-01", -1).slice(0, 7);
  const seen = {},
    rows = {
      delayed: [0, 0, 0, 0],
      listening: [0, 0, 0, 0],
      application: [0, 0, 0, 0],
    };
  const answers = s.runs
    .flatMap((r) =>
      r.attempts.map((a) => ({ ...a, diagnosis: r.kind === "diagnosis" })),
    )
    .sort((a, b) => a.day.localeCompare(b.day));
  for (const a of answers) {
    const prior = seen[a.word];
    if (a.word) seen[a.word] = a.day;
    if (a.diagnosis || a.correct === null || a.day < last) continue;
    const key =
      a.kind === "listen"
        ? "listening"
        : a.kind !== "recall"
          ? null
          : a.skill === "application"
            ? "application"
            : a.skill === "vocabulary" && prior && L.add(prior, 3) <= a.day
              ? "delayed"
              : null;
    if (!key) continue;
    const i = a.day.startsWith(first) ? 2 : 0;
    rows[key][i] += Number(a.correct && !a.hinted);
    rows[key][i + 1]++;
  }
  return rows;
}
function visible(s, r) {
  if (!r || (r.completed_on && !r.feedback)) return null;
  const item = r.items[r.cursor];
  if (!item) return null;
  const { answer, accepted, hint, word, audio, ...q } = item;
  if (audio) q.track = library.tracks.indexOf(audio);
  if (item.picture_choices)
    q.images = item.options.map(
      (label) =>
        library.pictures[
          Object.keys(shared.words).find(
            (k) => shared.words[k].meaning === label,
          )
        ],
    );
  if (item.reviewMode && !r.hinted) delete q.translation;
  if (item.kind === "listen") delete q.translation;
  if (item.kind === "learn" || item.kind === "speak")
    q.picture = library.pictures[word] || "airplane";
  return {
    ...q,
    id: r.pk,
    kind: item.kind,
    section: r.kind,
    position: r.cursor,
    count: r.items.length,
    lesson: r.lesson_number,
    canHint: Boolean(hint && !r.hinted && !r.feedback),
    hint: r.hinted ? hint : undefined,
    feedback: r.feedback,
  };
}
function view(room, role, today, now, extra = {}) {
  const parent = role === "parent";
  const invite = room.invite?.until > now ? room.invite : null;
  const common = { role, today, version: room.version, ...extra };
  if (role === "waiting")
    return { ...common, pictures: invite.pictures, until: invite.until };
  if (parent)
    Object.assign(common, {
      linked: room.child?.until > now,
      until: invite?.until,
      pictures: invite?.pictures,
      childUntil: room.child?.until,
    });
  if (!room.state) return common;
  const s = room.state;
  const course = courses[s.child.grade_band];
  const overview = L.overview(s, course);
  const active = s.runs.find((r) => r.pk === room.active);
  const open =
    active &&
    (active.kind === "diagnosis" ? !s.child.diagnosed : true) &&
    (L.isExam(active.kind)
      ? L.weekday(today) >= 5 &&
        L.saturday(today) === L.saturday(active.day) &&
        (!active.chosen_day || active.chosen_day === today)
      : L.weekday(today) < 5);
  delete overview.active;
  return {
    ...common,
    configured: true,
    child: s.child,
    overview,
    weekend: L.weekday(today) >= 5,
    question: !parent && open ? visible(s, active) : null,
    words: L.reviewPlan(s, course).map(
      ({ word, status, next_due, reason }) => ({
        word,
        status,
        next_due,
        reason,
      }),
    ),
    growth: parent ? L.growth(s) : undefined,
    month: parent ? monthReport(s) : undefined,
    cards: room.cards,
    team: room.team,
    challenge: room.challenge,
    story: room.story,
    pending: room.pending,
    practice: room.practice,
  };
}
function prepare(room, today) {
  if (!room.state) return;
  L.rollDay(room.state, today);
  const week = L.add(today, -L.weekday(today));
  if (room.team?.week !== week) room.team = { week, done: [] };
  const cutoff = L.add(today, -29);
  room.cards = room.cards.filter((c) => c.day >= cutoff);
  for (const k of ["challenge", "practice", "story"])
    if (room[k]?.day < cutoff) delete room[k];
  room.pending = room.pending.filter((p) => p.day >= cutoff);
}
function lesson(room, p, today) {
  const s = room.state,
    course = courses[s.child.grade_band];
  const r = s.runs.find((r) => r.pk === room.active);
  const weekday = L.weekday(today) < 5;
  switch (p.op) {
    case "skip":
      check(weekday && !s.child.diagnosed);
      s.child.diagnosed = true;
      delete room.active;
      return;
    case "interest":
      check(
        weekday &&
          s.child.diagnosed &&
          topics.includes(p.topic) &&
          ["window", "aisle"].includes(p.seat),
      );
      s.child.interest = p.topic;
      s.child.scenario = p.seat;
      return;
    case "start": {
      check(
        p.kind === "diagnosis"
          ? !s.child.diagnosed
          : s.child.diagnosed && s.child.interest,
      );
      check(own(L.kinds, p.kind));
      const run = L.start(s, p.kind, course);
      check(!run.completed_on || run.feedback);
      room.active = run.pk;
      return;
    }
    case "answer":
    case "hint":
    case "next": {
      check(r && r.cursor < r.items.length);
      L.requireOpen(s, r);
      if (p.op === "answer") {
        check(
          !r.feedback &&
            !r.completed_on &&
            typeof p.value === "string" &&
            p.value.length <= 150,
        );
        L.submit(s, r, r.cursor, p.value, course);
      } else if (p.op === "hint") {
        check(!r.feedback && !r.completed_on && r.items[r.cursor].hint);
        r.hinted = true;
      } else {
        check(r.feedback);
        L.advance(s, r, r.cursor, course);
        if (r.completed_on) {
          delete room.active;
          return { finished: r.kind };
        }
      }
      return;
    }
    default:
      check(false);
  }
}
function play(room, p, role, today) {
  const parent = role === "parent",
    s = room.state,
    t = room.team;
  const weekday = L.weekday(today) < 5;
  switch (p.op) {
    case "settings":
      check(parent && own(courses, p.grade) && own(L.levels, p.level));
      s.child.grade_band = p.grade;
      s.child.level = p.level;
      return;
    case "card":
      check(own(messages[role], p.item));
      room.cards.unshift({ from: role, item: p.item, day: today });
      room.cards.length = Math.min(20, room.cards.length);
      return;
    case "team":
      check(
        parent &&
          weekday &&
          !t.scene &&
          own(library.team, p.scene) &&
          !t.done.includes(p.scene),
      );
      t.scene = p.scene;
      t.step = 0;
      return;
    case "turn":
      check(weekday && t.scene && parent === [0, 3].includes(t.step));
      check(library.team[t.scene].lines[t.step][0] === p.choice, "retry");
      if (++t.step === 4) {
        t.done.push(t.scene);
        delete t.scene;
        delete t.step;
      }
      return;
    case "quiz":
      check(weekday && !parent && own(s.words, p.word));
      room.challenge = { day: today, word: p.word };
      return;
    case "reply":
      check(
        weekday &&
          parent &&
          room.challenge &&
          !room.challenge.result &&
          typeof p.value === "string",
      );
      room.challenge.result =
        p.value.toLowerCase().trim() === room.challenge.word
          ? "correct"
          : "retry";
      return;
    case "assign": {
      check(
        parent &&
          weekday &&
          Array.isArray(p.words) &&
          p.words.length > 0 &&
          p.words.length <= 3 &&
          new Set(p.words).size === p.words.length,
      );
      check(p.words.every((w) => own(s.words, w)));
      room.practice = { words: p.words, day: today, results: [] };
      return;
    }
    case "practice": {
      const r = room.practice;
      check(
        !parent &&
          weekday &&
          r &&
          r.results.length < r.words.length &&
          typeof p.value === "string",
      );
      const w = r.words[r.results.length];
      r.results.push(
        p.value.toLowerCase().trim() === w
          ? r.hinted
            ? "hint"
            : "correct"
          : "retry",
      );
      delete r.hinted;
      return;
    }
    case "assist":
      check(
        !parent &&
          weekday &&
          room.practice &&
          room.practice.results.length < room.practice.words.length,
      );
      room.practice.hinted = true;
      return;
    case "story": {
      check(!parent && weekday && own(library.scenes, p.scene));
      room.story = { day: today, scene: p.scene, picks: [] };
      return;
    }
    case "send":
      check(parent && weekday && own(library.story, p.item));
      room.pending = [
        { day: today, item: p.item },
        ...room.pending.filter((x) => x.item !== p.item),
      ];
      return;
    case "say": {
      const a = room.story;
      check(
        !parent &&
          weekday &&
          own(library.story, p.item) &&
          typeof p.hinted === "boolean",
      );
      if (p.review) {
        check(room.pending.some((x) => x.item === p.item));
      } else {
        check(a && a.picks.length < 3);
        const routes = library.scenes[a.scene].routes,
          [x, y] = a.picks;
        check(
          !x
            ? own(routes, p.item)
            : !y
              ? own(routes[x], p.item)
              : routes[x][y] === p.item,
        );
        a.picks.push(p.item);
        a.day = today;
      }
      room.pending = room.pending.filter((x) => x.item !== p.item);
      if (p.hinted) room.pending.unshift({ item: p.item, day: today });
      return;
    }
    default:
      check(!parent);
      return lesson(room, p, today);
  }
}
export async function handle(room, p, now = Date.now()) {
  const today = L.seoulDay(new Date(now)),
    { op, token } = p;
  check(typeof token === "string" && token.length <= 128, "auth");
  const hash = await digest(token);
  const invite = room.invite?.until > now ? room.invite : null;
  let role,
    extra = {};
  const session = async (who) => {
    const value = crypto.randomUUID();
    room[who] = { hash: await digest(value), until: now + 7 * day };
    extra.token = value;
  };
  if (op === "login") {
    check(hash === room.key, "auth");
    await session("parent");
    role = "parent";
  } else if (op === "join") {
    check(
      invite &&
        !invite.pictures &&
        invite.tries < 5 &&
        typeof p.code === "string" &&
        /^\d{8}$/.test(p.code),
      "pair",
    );
    if ((await digest(p.code)) !== invite.hash) {
      invite.tries++;
      room.version++;
      return { error: "pair", changed: true };
    }
    await session("waiting");
    const pool = Object.keys(icons);
    invite.pictures = [
      pool.splice(pick(pool.length), 1)[0],
      pool[pick(pool.length)],
    ];
    delete invite.hash;
    role = "waiting";
  } else {
    role = ["parent", "child", "waiting"].find(
      (k) => room[k]?.hash === hash && room[k].until > now,
    );
    check(role && (role !== "waiting" || invite?.pictures), "auth");
    if (op !== "read") check(p.version === room.version, "stale");
  }
  prepare(room, today);
  if (!["read", "login", "join"].includes(op)) {
    if (op === "signout") {
      delete room[role];
      if (role === "waiting") delete room.invite;
      room.version++;
      return { exit: true };
    }
    if (op === "setup") {
      check(
        role === "parent" &&
          !room.state &&
          p.consent === true &&
          own(courses, p.grade),
      );
      room.state = { ...L.fresh(), date: today, started: true, daily: true };
      room.state.child.grade_band = p.grade;
      Object.assign(room, { cards: [], pending: [], consent: today });
      prepare(room, today);
    } else {
      check(room.state && role !== "waiting", "auth");
      if (["invite", "confirm", "revoke", "erase"].includes(op))
        check(role === "parent");
      switch (op) {
        case "invite": {
          extra.code = pick(100000000).toString().padStart(8, "0");
          room.invite = {
            until: now + 5 * minute,
            hash: await digest(extra.code),
            tries: 0,
          };
          delete room.waiting;
          break;
        }
        case "confirm":
          check(
            invite?.pictures &&
              room.waiting &&
              JSON.stringify(p.pictures) === JSON.stringify(invite.pictures),
            "pair",
          );
          room.child = { ...room.waiting, until: now + 7 * day };
          delete room.waiting;
          delete room.invite;
          break;
        case "revoke":
          delete room.child;
          delete room.waiting;
          delete room.invite;
          break;
        case "erase": {
          check(
            typeof p.confirm === "string" &&
              (await digest(p.confirm)) === room.key,
            "auth",
          );
          const { version, key } = room;
          for (const k of Object.keys(room)) delete room[k];
          Object.assign(room, { key, version: version + 1 });
          return { exit: true };
        }
        default:
          extra = play(room, p, role, today) || {};
      }
    }
  }
  if (op !== "read") room.version++;
  return view(room, role, today, now, extra);
}
