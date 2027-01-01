// "오늘 같이 해 보세요": one short thing a guardian can do with the child today, picked from
// what the server already sends. Nothing is stored or sent, and the texts are the design's own.
import { CVC, PICTURES, keysFor } from "./basic.js";

// One for each lesson word. A word without one is never suggested.
export const PLAYS = {
  plane: '두 팔을 벌려 비행기가 되어 방을 한 바퀴 돌며 "plane"이라고 말해 보세요.',
  pilot: '한 사람은 조종사, 한 사람은 손님이에요. "pilot!" 하고 부르면 조종사가 손을 흔들어요. 역할도 바꿔 보세요.',
  sky: '창밖의 하늘을 같이 보며 "sky"라고 말하고, 오늘 하늘 색을 이야기해 보세요.',
  wing: '한 팔씩 날개처럼 펴면서 "wing", "wing" 하고 말해 보세요.',
  gate: '방문을 탑승구로 정해요. 문을 지날 때마다 "gate"라고 말해 보세요.',
  map: '종이에 우리 집 지도를 간단히 그리고 "map"이라고 크게 써 보세요.',
  sign: '집 안이나 창밖에서 표지판이나 안내 그림을 하나 찾아 "sign"이라고 말해 보세요.',
  left: '"left" 하면 왼손 들기! 번갈아 말하며 세 번 해 보세요.',
  ticket: '작은 종이로 표를 만들어 "ticket"이라고 쓰고, 소파에 앉을 때 내 보세요.',
  pass: '종이로 탑승권을 만들어요. "pass" 하고 보여 주면 방에 들어갈 수 있어요.',
  name: '좋아하는 인형에게 영어 이름을 지어 주고 "name"이라고 말해 보세요.',
  bag: '아이 가방을 들고 "bag"이라고 말해요. 집에 있는 가방을 하나씩 찾아볼까요?',
  seat: '의자 하나를 비행기 자리로 정하고, 앉을 때마다 "seat"라고 말해 보세요.',
  row: '인형이나 블록을 한 줄로 세우고 줄을 가리키며 "row"라고 말해 보세요.',
  number: '집 안에서 숫자를 하나 찾아 가리키며 "number"라고 말해 보세요. 시계도 좋아요.',
  belt: '의자에 앉아 안전벨트 매는 흉내를 내며 "belt"라고 말해 보세요.',
  window: '창문을 같이 가리키며 번갈아 "window"라고 말해 보세요.',
  aisle: '의자 두 개 사이를 통로로 정해요. 그 사이를 걸으며 "aisle"이라고 말해 보세요.',
  please: '오늘 간식이나 물건을 부탁할 때 끝에 "please"를 붙여 보세요. 보호자도 같이 해요.',
  water: '물을 마실 때 컵을 들고 "water"라고 말해 보세요.',
  juice: '빈 컵으로 주스 가게 놀이를 해요. "juice!" 하면 따라 주는 흉내를 내 보세요.',
  cup: '가장 좋아하는 컵을 하나 골라 들고 "cup"이라고 말해 보세요.',
  milk: '흰 종이를 우유라고 정하고 "milk" 하며 컵에 따르는 흉내를 내 보세요.',
  suitcase: '여행을 간다면 무엇을 넣을까요? "suitcase"라고 말하고 세 가지를 골라 보세요.',
  tag: '종이 이름표를 만들어 가방이나 인형에 붙이며 "tag"라고 말해 보세요.',
  blue: '집 안에서 파란 것 세 가지를 찾아 찾을 때마다 "blue"라고 말해 보세요.',
  mine: '양말을 섞어 놓고 내 것을 찾으면 "mine!" 하고 외쳐 보세요.',
};

// Two for each kind, so the same letter does not always come with the same thing to do.
const ISLAND = {
  n: [
    '종이에 "○" 글자를 크게 쓰고, 이름을 말하며 손가락으로 따라 써 보세요.',
    '과자 봉지나 책 표지에서 "○" 글자를 하나 찾아보세요. 작은 글자여도 좋아요.',
  ],
  s: [
    "먼저 소리를 같이 듣고, 번갈아 세 번씩 따라 해 보세요.",
    "소리를 듣고 한 번은 작게, 한 번은 크게 따라 해 보세요.",
  ],
  w: [
    '아이에게 "○" 하고 들려주고 그림으로 그려 보게 해 주세요. 잘 그리지 않아도 돼요.',
    '소리를 듣고 집이나 책에서 "○" 찾기를 해 보세요. 없으면 몸짓으로 흉내 내도 좋아요.',
  ],
  r: [
    '종이에 "○" 낱말을 크게 쓰고, 한 글자씩 짚으며 같이 소리 내 읽어 보세요.',
    '종이에 "○" 낱말을 쓰고 한 글자를 가린 뒤, 어떤 글자가 숨었는지 맞혀 보세요.',
  ],
};
const word = {
  2: '소리를 같이 듣고 "○" 하고 한 번씩 말해 보세요. 오늘은 이것 하나면 충분해요.',
  3: '아이에게 "○" 뜻을 물어보세요. 보호자가 소리 내어 말해 보고, 잘했는지도 물어보세요.',
};
const KNOWN = {
  n: {
    2: '소리를 같이 듣고 "○" 글자를 손가락으로 한 번 써 보세요. 오늘은 이것 하나면 충분해요.',
    3: '아이에게 "○"의 이름을 물어보세요. 보호자가 따라 말해 보고, 잘했는지도 물어보세요.',
  },
  s: {
    2: "소리를 같이 듣고 한 번씩 따라 해 보세요. 오늘은 이것 하나면 충분해요.",
    3: '아이에게 "○" 글자가 어떤 소리를 내는지 물어보세요. 보호자가 따라 해 보고, 잘했는지도 물어보세요.',
  },
  w: word,
  r: word,
};
const WHY = {
  2: "며칠 쉬었어요. 아는 것으로 가볍게 시작해요.",
  3: "잘하고 있어요. 이번에는 아이가 선생님이에요.",
};

const DAY = 86400000;
const pictures = new Map([...CVC, ...PICTURES]);
const islandKeys = new Set([0, 1, 2, 3].flatMap(keysFor));

// Three days missed between the last one and today. Lessons only open on weekdays.
export function rested(last, today, weekdaysOnly) {
  let missed = 0;
  for (let t = Date.parse(last) + DAY; t < Date.parse(today) && missed < 3; t += DAY)
    if (!weekdaysOnly || new Date(t).getUTCDay() % 6) missed++;
  return missed === 3;
}

export function tip(s) {
  const day = Date.parse(s?.today) / DAY;
  if (s?.role !== "parent" || !Number.isInteger(day)) return null;
  const island = s.basic?.on === true;
  if (island && !s.basic.placed) return null;
  const met = island
    ? Object.entries(s.basic.items || {})
        // The starting check gives the first reading words step 2 unseen, and nothing tells them
        // from words answered right twice, so a reading word waits here until step 3.
        .filter(([key, { step }]) => islandKeys.has(key) && !(key[0] === "r" && step === 2))
        .map(([key, { step }]) => ({ key, hard: step === 0, sure: step >= 2 }))
    : (s.words || [])
        .filter((w) => Object.hasOwn(PLAYS, w.word))
        .map((w) => ({ key: w.word, hard: w.status === "difficult", sure: w.status === "settled" }));
  if (!met.length) return null;

  const hard = met.filter((m) => m.hard);
  const sure = met.filter((m) => m.sure);
  const last = island ? s.basic.last : s.activity?.[0]?.day;
  const rule = hard.length ? 1 : !sure.length ? 4 : rested(last, s.today, !island) ? 2 : 3;
  const keys = (hard.length ? hard : sure.length ? sure : met).map((m) => m.key).sort();
  const key = keys[day % keys.length];

  const kind = island ? key[0] : "w";
  const name = island ? key.slice(2) : key;
  const letter = kind === "n" || kind === "s";
  const en = letter ? `${name.toUpperCase()} ${name}` : name;
  const play =
    rule > 1 ? KNOWN[kind][rule === 4 ? 2 : rule] : island ? ISLAND[kind][Math.floor(day / keys.length) % 2] : PLAYS[key];
  return {
    rule,
    key,
    en,
    note: !island ? "" : letter ? (kind === "n" ? "글자 이름" : "글자 소리") : pictures.get(name),
    why:
      WHY[rule] ||
      (rule === 4 &&
        `지금까지 만난 ${!island ? "단어예요" : letter ? "글자예요" : "낱말이에요"}. 같이 한 번 더 들어 봐요.`) ||
      (!island
        ? "아이가 아직 어려워하는 단어예요."
        : letter
          ? "한 번 더 만나면 좋은 글자예요."
          : "한 번 더 만나면 좋은 낱말이에요."),
    play: play.replace("○", en),
  };
}

// The box on the guardian's front page. Every text here is ours or the lesson's, never the family's.
export function togetherCard(s, lib, icon) {
  const t = tip(s);
  if (!t) return "";
  const lesson = t.note ? null : lib.audio[t.key];
  const clip = { n: "name", s: "sound" }[t.note && t.key[0]];
  const source = lesson
    ? `data-audio="static/audio/${lesson[0]}" data-replay="${lesson[2]}" aria-pressed="false"`
    : clip
      ? `data-audio="static/audio/basic/${clip}-${t.key[2]}.mp3" data-replay="player" aria-pressed="false"`
      : `data-say="${t.en}"`;
  const en = `<span lang="en">${t.en}</span>`;
  return `<section class="panel together"><h2>오늘 같이 해 보세요 <small>1분</small></h2><article data-audio-scope><strong>${en} · ${t.note || lib.words[t.key]}</strong><p>${t.why}</p><p>${t.play.replaceAll(t.en, en)}</p><button type="button" class="secondary" ${source}>${icon} 들어 보기</button><span role="status" class="audio-status"></span></article></section>`;
}
