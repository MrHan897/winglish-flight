// The child's screens on the basic island: the starting check and today's play.
// Listening and tapping only. No typing, no microphone, and no score shown to the child.
import { PICTURES, CVC, DIAGNOSIS, plan, question, questions } from "./basic.js";

export const STAGES = ["소리 놀이", "글자 이름", "글자 소리", "낱말 읽기"];

// ---- rules without a screen ----
const SIZE = { 1: 8, 2: 8, 3: 4, 4: 6, 5: 4 };
const NEED = { 1: 0, 2: 5, 3: 3, 4: 4, 5: 3 };
const right = (answers) => answers.filter(Boolean).length;

export function nextStage(stage, answers) {
  if (stage > 1 && answers.length === 2 && !right(answers)) return "stop";
  if (answers.length < SIZE[stage]) return "more";
  return right(answers) >= NEED[stage] ? "pass" : "stop";
}
export const tally = (stages) => ({
  names: right(stages[2] || []),
  first: stages[3] ? right(stages[3]) : null,
  sounds: stages[4] ? right(stages[4]) : null,
  reading: stages[5] ? right(stages[5]) : null,
});
const WORDS = [...PICTURES, ...CVC];
const emoji = (word) => WORDS.find(([w]) => w === word)[1];
const wordOf = (picture) => WORDS.find(([, e]) => e === picture)?.[0];
export const exampleFor = (letter) =>
  WORDS.find(([word]) => (letter === "x" ? word === "box" : word[0] === letter));

// ---- questions ----
const shuffled = (items) => {
  const from = [...items],
    out = [];
  while (from.length) out.push(from.splice(Math.floor(Math.random() * from.length), 1)[0]);
  return out;
};
const practice = [
  { kind: "p", ko: "강아지를 눌러 볼까요?", options: ["🐱", "🐶"], answer: "🐶" },
  { kind: "p", ko: "사과를 눌러 볼까요?", options: ["🍎", "🚗"], answer: "🍎" },
];
const checkQuestions = () => [
  practice,
  DIAGNOSIS.words.map((w) => question("w:" + w)),
  DIAGNOSIS.names.map((c) => question("n:" + c)),
  DIAGNOSIS.first.map(({ word, answer, others }) => ({
    kind: "f",
    word,
    options: shuffled([answer, ...others]).map(emoji),
    answer: emoji(answer),
  })),
  DIAGNOSIS.sounds.map((c) => question("s:" + c)),
  DIAGNOSIS.reading.map((w) => question("r:" + w)),
];
const ASK = {
  w: "잘 듣고 그림을 눌러요.",
  n: "글자 이름을 듣고 글자를 눌러요.",
  s: "소리를 듣고 글자를 눌러요.",
  f: "첫소리가 같은 그림을 눌러요.",
  r: "읽어 보고 그림을 눌러요.",
};

// ---- sound ----
let turn = 0, // anything still playing from an older turn is ignored
  audio = null, // one player for every clip: iPhones allow sound per player, from a tap
  line = null; // kept so the browser does not drop it mid-sentence
function quiet() {
  turn++;
  audio?.pause();
  globalThis.speechSynthesis?.cancel();
}
const NO_VOICE = "이 기기에 영어 목소리가 없어요. 보호자에게 보여 주세요.";
const say = (text, lang, started = () => {}) =>
  new Promise((done, fail) => {
    const synth = globalThis.speechSynthesis;
    if (!synth) return fail();
    line = new SpeechSynthesisUtterance(text);
    line.lang = lang;
    line.rate = lang === "en-US" ? 0.8 : 1;
    const voices = synth.getVoices().filter((v) => v.lang.replace("_", "-").startsWith(lang.slice(0, 2)));
    const voice = voices.find((v) => v.localService && v.lang.replace("_", "-") === lang) || voices[0];
    if (voice) line.voice = voice;
    // A Korean voice reading English would teach the wrong sound. An empty list only means not loaded yet.
    else if (lang === "en-US" && synth.getVoices().length) return fail(NO_VOICE);
    // Some browsers accept a line and never speak it.
    const lost = setTimeout(fail, 4000);
    line.onstart = () => {
      clearTimeout(lost);
      started();
    };
    line.onend = () => {
      clearTimeout(lost);
      done();
    };
    line.onerror = () => {
      clearTimeout(lost);
      fail();
    };
    synth.speak(line);
  });
const clip = (name, started = () => {}) =>
  new Promise((done, fail) => {
    audio.src = `static/audio/basic/${name}.mp3`;
    audio.onplaying = started;
    audio.onended = done;
    audio.onerror = fail;
    audio.play().catch(fail);
  });
const english = (text, started) => say(text, "en-US", started);
const letterName = (c, started) => {
  const mine = turn;
  return clip("name-" + c, started).catch((why) => {
    // Stopped because the child moved on, not because the file is broken.
    if (mine !== turn) throw why;
    return english(c.toUpperCase(), started);
  });
};

// ---- one run: null while the child is on the island's front page ----
let run = null,
  root = null,
  view = null,
  save = null;
export const playing = () => Boolean(run);
export function leaveBasic() {
  if (run) quiet();
  run = root = null;
}
const current = () => (run.kind === "check" ? run.all[run.stage][run.at] : run.cards[run.at]);

function start(kind) {
  audio ||= new Audio();
  audio.src = "static/audio/basic/name-a.mp3";
  audio.load();
  root.parentElement.querySelector("#install-card")?.remove();
  if (kind === "check") run = { kind, all: checkQuestions(), stage: 0, at: 0, answers: {} };
  else {
    const keys = plan(view.basic, view.today);
    // Something never seen is shown once before it is asked.
    const meet = keys.filter((key) => !view.basic.items[key]).map((key) => ({ kind: "meet", key }));
    run = { kind, cards: [...meet, ...questions(keys)], at: 0, results: [], asked: 0 };
  }
  show();
}
// Called from a tap, so phones allow the sound.
function show() {
  const q = current();
  run.heard = q.kind === "r" || q.kind === "p" || q.kind === "meet";
  run.picked = null;
  run.lost = "";
  run.shown = Date.now();
  draw();
  listen(run.lastKind !== q.kind);
  run.lastKind = q.kind;
}
async function listen(guide) {
  quiet();
  const mine = turn,
    q = current();
  const live = () => mine === turn && run;
  const heard = () => {
    if (!live() || run.heard) return;
    run.heard = true;
    draw();
  };
  if (run.lost) {
    run.lost = "";
    draw();
  }
  try {
    if (q.kind === "p") return await say(q.ko, "ko-KR");
    // The spoken guide is a help. Its absence must not stop the question.
    if (guide && ASK[q.kind]) await say(ASK[q.kind], "ko-KR").catch(() => {});
    if (!live()) return;
    if (q.kind === "meet") await introduce(q.key, live);
    if (q.kind === "w") await english(q.word, heard);
    if (q.kind === "n") await letterName(q.letter, heard);
    if (q.kind === "s") await clip("sound-" + q.letter, heard);
    if (q.kind === "f") {
      await english(q.word, heard);
      for (const picture of q.options) {
        if (!live()) return;
        mark(picture);
        await english(wordOf(picture));
      }
      if (live()) mark(null);
    }
    if (live()) heard();
  } catch (why) {
    if (!live()) return;
    mark(null);
    run.lost = why === NO_VOICE ? why : "소리를 못 틀었어요. 듣기를 다시 눌러 주세요.";
    draw();
  }
}
async function introduce(key, live) {
  const [kind, target] = key.split(":");
  if (kind === "w" || kind === "r") return english(target);
  if (kind === "n") return letterName(target);
  await clip("sound-" + target);
  const example = exampleFor(target);
  if (example && live()) await english(example[0]);
}
function mark(picture) {
  for (const b of root?.querySelectorAll("[data-pick]") || [])
    b.classList.toggle("speaking", b.dataset.pick === picture);
}

// ---- taps ----
function pick(value) {
  const q = current();
  // The second half of a double tap must not answer the next question.
  if (run.picked !== null || !run.heard || Date.now() - run.shown < 400) return;
  const ok = value === q.answer;
  quiet();
  if (run.kind === "check") return checked(ok);
  run.picked = value;
  run.results.push({ key: q.key, ok });
  draw();
  // Hear it again with the answer in view. A lost sound here costs nothing.
  const again = q.word ? english(q.word) : q.kind === "n" ? letterName(q.letter) : clip("sound-" + q.letter);
  again.catch(() => {});
}
function checked(ok) {
  if (run.stage === 0) {
    if (!ok) return listen();
    if (++run.at < practice.length) return show();
    run.stage = 1;
    run.at = 0;
    return show();
  }
  const answers = (run.answers[run.stage] ||= []);
  answers.push(ok);
  const next = nextStage(run.stage, answers);
  if (next === "more") run.at++;
  else if (next === "pass" && run.stage < 5) {
    run.stage++;
    run.at = 0;
  } else return finish();
  show();
}
async function finish() {
  quiet();
  run.phase = "saving";
  draw();
  const mine = run;
  const ok = await (run.kind === "check"
    ? save("basicPlace", { answers: tally(run.answers) })
    : save("basicDone", { results: together(run.results) }));
  if (run !== mine) return;
  // Already saved, or the guardian started the check again: sending this once more can never work.
  if (!ok && (run.kind === "check") === view.basic.placed) {
    leaveRun();
    return draw();
  }
  run.phase = ok ? "saved" : "unsaved";
  draw();
}
// One result per item: right only if every question about it was right.
function together(results) {
  const out = new Map();
  for (const { key, ok } of results) out.set(key, ok && out.get(key) !== false);
  return [...out].map(([key, ok]) => ({ key, ok }));
}
function tap(event) {
  const b = event.target.closest("button");
  if (!b || !root) return;
  const { play, pick: value, letter } = b.dataset;
  if (value !== undefined) return pick(value);
  if (letter) {
    quiet();
    return void clip("sound-" + letter).catch(() => {});
  }
  if (play === "check" || play === "today") return start(play);
  if (play === "listen") return void listen();
  if (play === "save") return void finish();
  if (play === "home") {
    leaveRun();
    return draw();
  }
  if (play === "next") {
    if (++run.at < run.cards.length) return show();
    return void finish();
  }
}
function leaveRun() {
  quiet();
  run = null;
}

// ---- drawing ----
const big = (label, play, css = "primary") =>
  `<button type="button" class="${css} basic-go" data-play="${play}">${label}</button>`;
const stars = (n) => `<p class="basic-stars" aria-label="모은 별 ${n}개">⭐ ${n}</p>`;

export function mountBasic(element, state, send) {
  root = element;
  view = state;
  save = send;
  root.addEventListener("click", tap);
  // The guardian started the check again, or it is already done: this run no longer fits.
  if (run && !run.phase && (run.kind === "check") === view.basic.placed) leaveRun();
  draw();
}
function draw() {
  if (!root) return;
  const focus = root.contains(document.activeElement) ? document.activeElement.dataset : null;
  root.innerHTML = !run ? front() : run.phase ? ending() : asking();
  // Redrawing must not throw a keyboard or switch user back to the top.
  if (focus?.play) root.querySelector(`[data-play="${focus.play}"]`)?.focus({ preventScroll: true });
}
function front() {
  const { placed, level, stars: n, last } = view.basic;
  if (!placed)
    return `<section class="panel basic-front"><span class="basic-art" aria-hidden="true">🏝️</span><h1>출발할 섬 찾기</h1><p>소리를 듣고 그림과 글자를 눌러요.<br>모르면 ‘몰라요’를 눌러도 괜찮아요.</p>${big("시작", "check")}</section>`;
  const done = last === view.today;
  return `<section class="panel basic-front"><span class="basic-art" aria-hidden="true">🏝️</span><small>${STAGES[level]} 섬</small><h1>${done ? "오늘 놀이 끝!" : "오늘 놀이"}</h1>${stars(n)}<p>${done ? "오늘 별을 받았어요. 더 놀아도 좋아요." : "끝까지 하면 별을 하나 받아요."}</p>${big(done ? "한 번 더 놀기" : "오늘 놀이 시작", "today")}</section>`;
}
function ending() {
  const art = (picture, title, copy, button) =>
    `<section class="panel basic-front" role="status"><span class="basic-art" aria-hidden="true">${picture}</span><h1>${title}</h1>${copy}${button}</section>`;
  if (run.phase === "saving") return art("🛟", "저장하고 있어요", "<p>잠깐만 기다려요.</p>", "");
  if (run.phase === "unsaved")
    return art("🛟", "아직 저장하지 못했어요", "<p>인터넷을 확인하고 다시 눌러요.</p>", big("다시 저장", "save"));
  if (run.kind === "check")
    return art("🏝️", "섬을 찾았어요!", `<p>${STAGES[view.basic.level]} 섬에서 출발해요.</p>`, big("좋아요", "home"));
  return art("⭐", "끝까지 해냈어요!", stars(view.basic.stars), big("좋아요", "home"));
}
const letters = (word) =>
  `<div class="basic-word" lang="en"><span>${[...word.slice(0, 2)].map(sounder).join("")}</span><span>${sounder(word.slice(2))}</span></div>`;
const sounder = (c) =>
  `<button type="button" data-letter="${c}" aria-label="${c} 소리 듣기">${c}</button>`;

function asking() {
  const q = current(),
    check = run.kind === "check";
  const total = check ? 6 : run.cards.length,
    at = check ? run.stage : run.at;
  const bar = `<progress max="${total}" value="${at}" aria-label="놀이 진행"></progress>`;
  const speaker = (label = "듣기") =>
    `<button type="button" class="secondary basic-listen" data-play="listen">🔊 ${label}</button>`;
  const lost = run.lost ? `<p class="basic-lost" role="alert">${run.lost}</p>` : "";
  if (q.kind === "meet") {
    const [kind, target] = q.key.split(":");
    const example = kind === "s" ? exampleFor(target) : null;
    const face =
      kind === "w" || kind === "r"
        ? `<span class="basic-art">${emoji(target)}</span><b lang="en">${target}</b>`
        : `<b class="basic-letter" lang="en">${target.toUpperCase()} ${target}</b>${example ? `<span class="basic-example">${example[1]} <span lang="en">${example[0]}</span></span>` : ""}`;
    return `<section class="panel basic-play">${bar}<h1>새 친구를 만나요</h1><div class="basic-meet">${face}</div>${lost}${speaker("다시 듣기")}${big("다음", "next")}</section>`;
  }
  // Capital and small letters take turns; one question never mixes them.
  const upper = q.kind === "n" && run.at % 2 === 0;
  const picture = !["n", "s"].includes(q.kind);
  const answered = run.picked !== null;
  const buttons = q.options
    .map((o, i) => {
      const css = answered ? (o === q.answer ? "right" : o === run.picked ? "wrong" : "") : "";
      return `<button type="button" class="basic-choice ${css}" data-pick="${o}" ${picture ? `aria-label="그림 ${i + 1}"` : 'lang="en"'} ${answered || !run.heard ? "disabled" : ""}>${upper ? o.toUpperCase() : o}</button>`;
    })
    .join("");
  const prompt =
    q.kind === "r" ? (check ? `<p class="basic-word" lang="en">${q.word}</p>` : letters(q.word)) : "";
  const after = answered
    ? `<p class="basic-reply" role="status">${run.picked === q.answer ? "딩동댕! 잘했어요." : "괜찮아요. 이거였어요!"}</p>${big("다음", "next")}`
    : check && run.stage
      ? `<button type="button" class="quiet" data-pick="" ${run.heard ? "" : "disabled"}>몰라요</button>`
      : "";
  return `<section class="panel basic-play">${bar}<h1>${q.ko || ASK[q.kind]}</h1>${prompt}${q.kind === "r" ? "" : speaker()}${lost}<div class="basic-choices ${picture ? "pictures" : ""}">${buttons}</div>${after}</section>`;
}
