// A throwaway page to try the recorder on real phones before building on it.
import { RATE, canRecord, levels, record } from "./voice.js";

const $ = (id) => document.getElementById(id);
const say = (text) => ($("status").textContent = text);
const player = new Audio();
let now, url;

function note(text) {
  const line = document.createElement("li");
  line.textContent = text;
  $("results").append(line);
}
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
$("where").textContent =
  "연 곳: " + (standalone ? "홈 화면 앱" : "브라우저") + " · 녹음 기능: " + (canRecord() ? "있음" : "없음");
$("talk").disabled = !canRecord();

$("talk").onclick = async () => {
  if (now) return now.stop();
  player.pause();
  globalThis.speechSynthesis?.cancel();
  $("mine").disabled = $("english").disabled = true;
  $("talk").textContent = "끝내기";
  say("마이크를 켜고 있어요.");
  const pressed = performance.now();
  let opened;
  now = record({
    onstart() {
      opened = performance.now();
      say("녹음 중이에요. 10초가 지나면 저절로 끝나요.");
    },
  });
  try {
    const clip = await now.done;
    if (!clip) {
      note("취소됨");
      say("녹음을 버리고 마이크를 껐어요.");
    } else {
      const pcm = new Int16Array(clip.wav.buffer, 44);
      const loud = levels(Float32Array.from(pcm, (v) => v / 32768));
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(new Blob([clip.wav], { type: "audio/wav" }));
      player.src = url;
      note(
        `${(pcm.length / RATE).toFixed(1)}초 · ${Math.round(clip.wav.length / 1024)}KB · ` +
          `가장 큰 소리 ${Math.max(0, ...loud).toFixed(4)} · ` +
          `소리 난 칸 ${loud.filter((v) => v > 0.01).length} · ${clip.silent ? "무음" : "소리 있음"} · ` +
          `켜는 데 ${((opened - pressed) / 1000).toFixed(1)}초`,
      );
      say("녹음했어요. 내 소리를 들어 보세요.");
    }
  } catch (error) {
    const why = error.cause || error;
    note(`실패: ${why.name} ${why.message}`);
    say("마이크를 쓸 수 없어요. 아래 결과를 캡처해 주세요.");
  } finally {
    now = undefined;
    $("talk").textContent = "말하기";
    $("mine").disabled = $("english").disabled = false;
  }
};
$("mine").onclick = () => {
  if (!url) return say("먼저 [말하기]로 녹음해 주세요.");
  player.currentTime = 0;
  player.play().catch((error) => note(`내 소리 재생 실패: ${error.name}`));
};
$("english").onclick = () => {
  player.pause();
  if (!globalThis.speechSynthesis) return note("읽어주기 기능 없음");
  speechSynthesis.cancel();
  const line = new SpeechSynthesisUtterance("I'm hungry!");
  line.lang = "en-US";
  line.rate = 0.9;
  line.onerror = (event) => note(`읽어주기 실패: ${event.error}`);
  speechSynthesis.speak(line);
};
