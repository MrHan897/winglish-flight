// Record one short clip on this device. Nothing here sends anything anywhere.
// Phones record in different formats, so every clip becomes the same WAV.
export const RATE = 16000;
export const MAX_SECONDS = 10;

export function toWav(samples) {
  const count = Math.min(samples.length, RATE * MAX_SECONDS);
  const wav = new Uint8Array(44 + count * 2);
  const view = new DataView(wav.buffer);
  const text = (at, word) => [...word].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + count * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, count * 2, true);
  for (let i = 0; i < count; i++)
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
  return wav;
}

// Loudness (RMS) of each 20 ms.
export function levels(samples) {
  const size = RATE / 50;
  const out = [];
  for (let at = 0; at + size <= samples.length; at += size) {
    let sum = 0;
    for (let i = at; i < at + size; i++) sum += samples[i] ** 2;
    out.push(Math.sqrt(sum / size));
  }
  return out;
}
// shortcut: 0.01 is a guess, set it from the values mic-check.html shows on real phones.
// The server takes nothing shorter than 0.3 seconds.
export const isSilent = (samples) => samples.length < RATE * 0.3 || levels(samples).filter((v) => v > 0.01).length < 5;

export function toBase64(bytes) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 32768)
    text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
}

export const canRecord = () =>
  Boolean(
    globalThis.navigator?.mediaDevices?.getUserMedia &&
      globalThis.MediaRecorder &&
      globalThis.OfflineAudioContext,
  );

async function decode(blob) {
  if (!blob.size) return new Float32Array(0);
  // Decoding also converts to the rate of the context.
  const audio = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await blob.arrayBuffer());
  const mono = new Float32Array(audio.length);
  for (let c = 0; c < audio.numberOfChannels; c++)
    audio.getChannelData(c).forEach((v, i) => (mono[i] += v / audio.numberOfChannels));
  return mono;
}

// `done` gives { wav, silent }, or null when cancelled. It fails with Error("mic").
export function record({ onstart } = {}) {
  let recorder, stream, timer;
  let cancelled = false;
  const finish = () => recorder?.state === "recording" && recorder.stop();
  const cancel = () => {
    cancelled = true;
    finish();
  };
  const hidden = () => document.hidden && cancel();
  async function run() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // The child may have left while the permission question was open.
      if (cancelled || document.hidden) return null;
      recorder = new MediaRecorder(stream);
      const parts = [];
      const stopped = new Promise((done, fail) => {
        recorder.ondataavailable = (event) => parts.push(event.data);
        recorder.onstop = done;
        recorder.onerror = (event) => fail(event.error);
      });
      document.addEventListener("visibilitychange", hidden);
      addEventListener("pagehide", cancel);
      stream.getTracks().forEach((track) => track.addEventListener("ended", cancel));
      recorder.start();
      timer = setTimeout(finish, MAX_SECONDS * 1000);
      onstart?.();
      await stopped;
      release();
      if (cancelled) return null;
      const samples = await decode(new Blob(parts, { type: recorder.mimeType }));
      return cancelled ? null : { wav: toWav(samples), silent: isSilent(samples) };
    } catch (cause) {
      if (cancelled) return null;
      throw new Error("mic", { cause });
    } finally {
      release();
    }
  }
  function release() {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", hidden);
    removeEventListener("pagehide", cancel);
    stream?.getTracks().forEach((track) => track.stop());
  }
  // Pressing stop before the microphone has opened means "never mind".
  return { stop: () => (recorder ? finish() : cancel()), cancel, done: run() };
}
