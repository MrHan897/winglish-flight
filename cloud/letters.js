// The family post office: which sentences to show, and the box where a child
// records, listens, and only then chooses to send.
import { easy, messages, situations } from "./shared.js?v=23"; // same number as ui.js
import { listenAndRepeat, stopSpeaking } from "./speak.js";
import { MAX_SECONDS, record, toBase64, toWav } from "./voice.js";

export const faces = {
  칭찬: "👍",
  아침: "🌞",
  학교: "🏫",
  밥: "🍚",
  "떨어져 있을 때": "💌",
  숙제: "✏️",
  기분: "😊",
  놀이: "⚽",
  잠: "🌙",
};
export function pickList(situation, role, basic) {
  const all = situations[situation][role];
  const first = basic ? all.filter((key) => easy.has(key)) : all;
  return first.length ? { first, more: all.filter((key) => !first.includes(key)) } : { first: all, more: [] };
}
// [Korean, English], or undefined for a sentence this screen does not know yet.
export const wording = (letter) => letter.text || messages[letter.from]?.[letter.item];

let box = null;
export const recording = () => Boolean(box);
export const closeRecorder = () => box?.close();

// Without `send` the child only listens to their own voice. `closed` runs once the box is gone.
export function openRecorder(root, { sentence: [ko, en], own, send, closed }) {
  closeRecorder();
  const player = new Audio();
  const mine = { close };
  let take, clip, url, timer;
  root.className = "recorder";
  root.replaceChildren();
  const title = root.appendChild(document.createElement("strong"));
  title.lang = "en";
  title.textContent = en;
  root.appendChild(document.createElement("span")).textContent = ko;
  const note = root.appendChild(document.createElement("p"));
  note.setAttribute("role", "status");
  const count = root.appendChild(document.createElement("b"));
  count.setAttribute("aria-hidden", "true");
  const row = root.appendChild(document.createElement("div"));
  row.className = "row";
  box = mine;
  ready("이름, 학교, 주소는 말하지 않아요.");

  function show(message, ...buttons) {
    const shown = Date.now();
    note.textContent = message;
    count.textContent = "";
    row.replaceChildren(
      ...buttons.map(([label, css, act]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = css;
        button.textContent = label;
        // The second tap of a double tap lands on the button that took its place.
        button.onclick = () => Date.now() - shown > 400 && act();
        return button;
      }),
    );
    row.firstChild?.focus({ preventScroll: true });
    root.scrollIntoView({ block: "nearest" });
  }
  function quiet() {
    document.body.dispatchEvent(new Event("winglish:stop-audio"));
    stopSpeaking();
    player.pause();
  }
  function original() {
    quiet();
    listenAndRepeat(en, { once: true, own, status: (text) => box === mine && (note.textContent = text) });
  }
  function ready(message, label = "🎤 말하기") {
    show(message, [label, "primary", start], ["🔊 원래 소리", "secondary", original], ["닫기", "secondary", close]);
  }
  async function start() {
    quiet();
    take = record({
      onstart() {
        let left = MAX_SECONDS;
        show("지금 말해요!", ["⏹ 다 말했어요", "primary", () => take.stop()]);
        count.textContent = left;
        timer = setInterval(() => (count.textContent = Math.max(0, --left)), 1000);
      },
    });
    show("마이크를 켜고 있어요.", ["그만두기", "secondary", () => take.cancel()]);
    try {
      clip = await take.done;
    } catch {
      clip = undefined;
    }
    clearInterval(timer);
    if (box !== mine) return;
    if (clip === undefined) return ready("마이크를 쓸 수 없어요. 듣고 따라 말해 보세요.", "🎤 다시 해 보기");
    if (!clip) return ready("녹음을 멈췄어요. 다시 말해 볼까요?");
    if (clip.silent) return ready("소리가 안 들려요. 다시 해 볼까요?", "🎤 다시 말하기");
    // One number per recording: sending it again must not make a second letter.
    clip.id = crypto.randomUUID();
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(new Blob([clip.wav], { type: "audio/wav" }));
    player.src = url;
    heard("잘했어요! 내 소리를 들어 봐요.");
  }
  function heard(message, label = "💌 보내기") {
    show(
      message,
      ["▶ 내 소리", "secondary", listen],
      ["🔊 원래 소리", "secondary", original],
      ["🎤 다시 하기", "secondary", start],
      send ? [label, "primary", deliver] : ["다 했어요", "primary", close],
    );
  }
  function listen() {
    quiet();
    player.currentTime = 0;
    player.play().catch(() => box === mine && (note.textContent = "소리를 재생하지 못했어요. 다시 눌러 주세요."));
  }
  async function deliver() {
    quiet();
    show("보내고 있어요.");
    const sent = await send(toBase64(clip.wav), clip.id);
    if (box !== mine) return; // the screen has already moved on
    if (sent) close();
    else heard("아직 보내지 못했어요. 녹음은 그대로 있어요.", "💌 다시 보내기");
  }
  function close() {
    if (box !== mine) return;
    box = null;
    take?.cancel();
    clearInterval(timer);
    quiet();
    if (url) URL.revokeObjectURL(url);
    root.className = "";
    root.replaceChildren();
    closed?.();
  }
}

// Most used first; the order of the list breaks a tie.
export const topSaid = (said, role, n = 5) =>
  Object.keys(messages[role])
    .filter((key) => said?.[key])
    .map((key) => [key, said[key]])
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);

// ---- listening to a letter that was sent ----
let speaker,
  kept = {},
  quiet = () => {},
  turn = 0;
export function stopVoice() {
  turn++;
  speaker?.pause();
  quiet();
}
export function forgetVoice() {
  stopVoice();
  if (kept.url) URL.revokeObjectURL(kept.url);
  kept = {};
}
// `load` gives the recording, null when it is gone, undefined when the server did not answer.
export async function playVoice(id, load, status) {
  document.body.dispatchEvent(new Event("winglish:stop-audio"));
  stopSpeaking();
  if (kept.id !== id) forgetVoice();
  stopVoice();
  const mine = turn;
  quiet = () => status("");
  speaker ||= new Audio();
  speaker.onended = null;
  if (!kept.id) {
    // An iPhone only lets a player speak later if it started during the tap.
    const blank = URL.createObjectURL(new Blob([toWav(new Float32Array(1600))], { type: "audio/wav" }));
    speaker.src = blank;
    speaker.play().catch(() => {});
    status("목소리를 가져오고 있어요.");
    const audio = await load();
    URL.revokeObjectURL(blank);
    if (mine !== turn) return;
    if (!audio)
      return status(audio === null ? "이 목소리는 이미 지워졌어요." : "목소리를 가져오지 못했어요. 다시 눌러 주세요.");
    const bytes = Uint8Array.from(atob(audio), (c) => c.charCodeAt(0));
    kept = { id, url: URL.createObjectURL(new Blob([bytes], { type: "audio/wav" })) };
  }
  speaker.src = kept.url;
  speaker.onended = quiet;
  status("듣고 있어요.");
  await speaker.play().catch(() => mine === turn && status("소리가 준비됐어요. 한 번 더 눌러 주세요."));
}
if (typeof document !== "undefined") {
  document.addEventListener("winglish:stop-audio", stopVoice, true);
  document.addEventListener("visibilitychange", () => document.hidden && stopVoice());
}
