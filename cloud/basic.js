// "기초 섬": what a child who does not know the alphabet yet learns, and when it comes back.
// Shared by the server and the screens; pages/cloud/basic.js must be a byte-for-byte copy.
const list = (text) => text.split(",").map((pair) => pair.trim().split(" "));

export const PICTURES = list(
  "cat 🐱,dog 🐶,pig 🐷,cow 🐮,duck 🦆,fish 🐟,bird 🐦,bee 🐝,ant 🐜,frog 🐸,lion 🦁,bear 🐻,rabbit 🐰,horse 🐴,monkey 🐵," +
    "apple 🍎,banana 🍌,grape 🍇,egg 🥚,milk 🥛,bread 🍞,cake 🍰,sun ☀️,moon 🌙,star ⭐,tree 🌳,flower 🌸,rain 🌧️," +
    "book 📖,ball ⚽,bag 🎒,hat 🧢,shoe 👟,cup 🥤,key 🔑,bed 🛏️,car 🚗,bus 🚌,ship 🚢,house 🏠",
);
export const CVC = list(
  "cat 🐱,bat 🦇,hat 🧢,man 👨,map 🗺️,can 🥫,bag 🎒,pig 🐷,six 6️⃣,pin 📌,dog 🐶,fox 🦊," +
    "box 📦,pot 🍲,log 🪵,sun ☀️,bus 🚌,cup 🥤,bug 🐛,nut 🥜,bed 🛏️,hen 🐔,pen 🖊️,web 🕸️",
);
const ALPHABET = "abcdefghijklmnopqrstuvwxyz";
export const SOUND_GROUPS = ["matdocgi", "nhspe", "buwjyxk", "lrfvzq"];
export const DIAGNOSIS = {
  words: ["dog", "apple", "car", "sun", "book", "fish", "milk", "house"],
  names: ["a", "m", "s", "t", "e", "o", "k", "p"],
  first: [
    { word: "moon", answer: "monkey", others: ["cat", "sun"] },
    { word: "bus", answer: "bear", others: ["dog", "pig"] },
    { word: "dog", answer: "duck", others: ["cat", "moon"] },
    { word: "cat", answer: "cow", others: ["dog", "bus"] },
  ],
  sounds: ["m", "s", "t", "b", "k", "a"],
  reading: ["cat", "pig", "sun", "bed"],
};

const LEVELS = [
  PICTURES.map(([word]) => "w:" + word),
  [...ALPHABET].map((c) => "n:" + c),
  [...SOUND_GROUPS.join("")].map((c) => "s:" + c),
  CVC.map(([word]) => "r:" + word),
];
const known = new Set(LEVELS.flat());
export const keysFor = (level) => LEVELS[level];

export const fresh = () => ({ on: true, level: 0, placed: false, items: {}, stars: 0, last: "" });

const later = (day, days) => new Date(Date.parse(day) + days * 86400000).toISOString().slice(0, 10);

// null means the child never reached that stage.
export function placeLevel({ names, first, sounds, reading }) {
  const level = !(names >= 3) ? 0 : names < 5 || !(first >= 3) ? 1 : !(sounds >= 4) ? 2 : 3;
  return { level, skipHalf: level === 3 && reading >= 3 };
}

export function place(basic, answers, today) {
  const { level, skipHalf } = placeLevel(answers);
  const items = { ...basic.items };
  if (skipHalf)
    for (const key of LEVELS[3].slice(0, 12)) items[key] = { step: 2, due: later(today, 3) };
  return { ...basic, placed: true, level, items };
}

// Today's items: reviews that are due first, then a little that is new.
export function plan(basic, today) {
  const reachable = LEVELS.slice(0, basic.level + 1).flat();
  const due = reachable
    .filter((key) => basic.items[key]?.due <= today)
    .sort((a, b) => basic.items[a].due.localeCompare(basic.items[b].due));
  const cap = basic.level === 1 || basic.level === 2 ? 2 : 5;
  const unseen = LEVELS[basic.level].filter((key) => !basic.items[key]).slice(0, cap);
  // Reviews never stop coming, so new items keep their places.
  const chosen = [...due.slice(0, 10 - unseen.length), ...unseen];
  if (chosen.length) return chosen;
  return reachable
    .filter((key) => basic.items[key])
    .sort((a, b) => basic.items[a].step - basic.items[b].step)
    .slice(0, 5);
}

// c and k make the same sound, so one is never offered against the other.
const alike = { c: "k", k: "c" };
export function question(key, random = Math.random) {
  const kind = key[0],
    target = key.slice(2);
  const source = kind === "w" ? PICTURES : CVC;
  const picture = kind === "w" || kind === "r";
  const answer = picture ? source.find(([word]) => word === target)[1] : target;
  const pool = picture
    ? source.map(([, emoji]) => emoji).filter((emoji) => emoji !== answer)
    : [...ALPHABET].filter((c) => c !== target && !(kind === "s" && c === alike[target]));
  const options = [];
  for (let i = kind === "r" ? 2 : 3; i > 0; i--)
    options.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  options.splice(Math.floor(random() * (options.length + 1)), 0, answer);
  return { key, kind, ...(picture ? { word: target } : { letter: target }), options, answer };
}

// Ten questions, going round today's items.
export const questions = (keys, random = Math.random) =>
  keys.length ? Array.from({ length: 10 }, (_, i) => question(keys[i % keys.length], random)) : [];

// Only an item that is new or due moves, so sending the same results twice changes nothing.
export function record(basic, results, today) {
  if (!results.every((r) => known.has(r?.key) && typeof r.ok === "boolean")) throw new Error("invalid");
  const items = { ...basic.items };
  const right = new Map();
  for (const { key, ok } of results) right.set(key, ok && right.get(key) !== false);
  let finished = false;
  for (const [key, ok] of right) {
    const prior = items[key];
    if (prior && prior.due > today) continue;
    const step = ok ? Math.min((prior?.step || 0) + 1, 3) : 0;
    items[key] = { step, due: later(today, ok ? [1, 3, 7][step - 1] : 1) };
    finished ||= step === 3 && prior?.step !== 3 && LEVELS[basic.level].includes(key);
  }
  const star = results.length > 0 && basic.last !== today;
  // Only finishing something now moves the child up, so a stage the guardian lowered stays.
  // Every item met and 90% learned: one slip must not hold the whole stage back.
  const stage = LEVELS[basic.level];
  const done =
    finished &&
    stage.every((key) => items[key]) &&
    stage.filter((key) => items[key].step >= 3).length >= stage.length * 0.9;
  return {
    ...basic,
    items,
    level: done ? Math.min(basic.level + 1, 3) : basic.level,
    stars: basic.stars + Number(star),
    last: star ? today : basic.last,
  };
}
