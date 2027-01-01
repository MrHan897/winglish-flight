// Family letters have no recordings, so the device's own English voice reads them.
// Listen, say it yourself, listen again. No scoring; recording is in letters.js.
let turn = 0;

export function stopSpeaking(synth = globalThis.speechSynthesis) {
  turn++;
  synth?.cancel();
}

export async function listenAndRepeat(
  text,
  {
    synth = globalThis.speechSynthesis,
    Utterance = globalThis.SpeechSynthesisUtterance,
    wait = (ms) => new Promise((done) => setTimeout(done, ms)),
    rate = 0.9,
    once = false,
    // Words a family wrote. They are read only by a voice inside the device.
    own = false,
    status,
  },
) {
  if (!synth || !Utterance)
    return status("이 브라우저는 읽어주기를 지원하지 않아요. Safari 또는 Chrome에서 열어 주세요.");
  stopSpeaking(synth);
  const mine = turn;
  const english = () => synth.getVoices().filter((v) => /^en/i.test(v.lang));
  const inside = () => {
    const local = english().filter((v) => v.localService);
    return local.find((v) => v.lang.replace("_", "-") === "en-US") || local[0];
  };
  // Some browsers give their voices a moment after the page opens.
  if (own && !inside()) {
    await wait(500);
    if (mine !== turn) return;
    if (!inside()) return status("이 기기에는 영어 목소리가 없어요. 소리 내어 읽어 주세요.");
  }
  // A Korean voice reading English would teach the wrong sound. An empty list only means not loaded yet.
  if (synth.getVoices().length && !english().length)
    return status("이 기기에는 영어 목소리가 없어요. 소리 내어 읽어 주세요.");
  const say = () =>
    new Promise((done, fail) => {
      const line = new Utterance(text);
      line.lang = "en-US";
      line.rate = rate;
      const voice = inside() || english()[0];
      if (voice) line.voice = voice;
      line.onend = done;
      line.onerror = fail;
      synth.speak(line);
    });
  try {
    status(once ? "" : "먼저 들어요.");
    await say();
    if (mine !== turn || once) return;
    status("내 차례! 따라 말해요.");
    await wait(4000);
    if (mine !== turn) return;
    status("한 번 더 들어요.");
    await say();
    if (mine === turn) status("따라 말해 봤나요?");
  } catch {
    if (mine === turn) status("소리를 재생하지 못했어요. 다시 눌러 주세요.");
  }
}

if (typeof document !== "undefined") {
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-say]");
    if (!button) return;
    const note = button.closest("article").querySelector(".audio-status");
    document.body.dispatchEvent(new Event("winglish:stop-audio"));
    listenAndRepeat(button.dataset.say, {
      rate: Number(button.dataset.rate || 0.9),
      own: "own" in button.dataset,
      status: (message) => (note.textContent = message),
    });
  });
  document.addEventListener("visibilitychange", () => document.hidden && stopSpeaking());
  addEventListener("pagehide", () => stopSpeaking());
}
