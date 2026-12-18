/* Some licensed recordings must be distributed in their original form. */
window.attachModelAudio = function (root, resolveSource = value => value) {
  let active = null;
  let errorStatus = null;
  const echoKey = "winglish/echo";
  let echo = false;
  try { echo = sessionStorage.getItem(echoKey) === "on"; }
  catch { /* Practice still works with storage disabled. */ }

  function syncMode() {
    for (const control of root.querySelectorAll?.("[data-echo-toggle]") || []) {
      control.setAttribute("aria-checked", String(echo));
    }
  }
  syncMode();

  function stop() {
    if (errorStatus) {
      errorStatus.textContent = "";
      errorStatus = null;
    }
    if (!active) return;
    const { sound, button, status, timer, cancel } = active;
    active = null;
    clearTimeout(timer);
    sound.onended = sound.onerror = sound.ontimeupdate = null;
    sound.pause();
    button.classList.remove("is-playing");
    button.setAttribute("aria-pressed", "false");
    if (status) status.textContent = "";
    if (cancel) {
      if (document.activeElement === cancel) button.focus();
      cancel.hidden = true;
    }
  }

  function statusFor(button, scope) {
    const local = scope || button.closest(".wingo-audio, dialog");
    if (local) return local.querySelector(".audio-status");

    // A page may have many independent dialogue lines or letters. Announce
    // playback beside the selected controls, never inside a different line.
    const row = button.closest(".audio-row, .speaking-audio, .mail-audio, .share-audio");
    if (!row) return root.querySelector(".audio-status");
    if (row.nextElementSibling?.matches(".audio-status")) return row.nextElementSibling;
    const status = document.createElement("span");
    status.className = "audio-status";
    status.setAttribute("role", "status");
    row.after(status);
    return status;
  }

  root.addEventListener("click", event => {
    if (event.target.closest("[data-stop-listening]")) return stop();
    if (event.target.closest("[data-echo-toggle]")) {
      stop();
      echo = !echo;
      syncMode();
      try {
        if (echo) sessionStorage.setItem(echoKey, "on");
        else sessionStorage.removeItem(echoKey);
      } catch { /* Keep this page's setting. */ }
      return;
    }

    const button = event.target.closest("[data-audio]");
    if (!button) return;
    const scope = button.closest("[data-audio-scope]");
    const row = button.closest(".audio-row, .speaking-audio, .share-audio, .word-listening") || scope;
    const cancel = row?.querySelector("[data-stop-listening]");
    if (active?.button === button) {
      // Legacy lesson buttons without a stop control ignore accidental double taps.
      if (scope || cancel) stop();
      return;
    }
    stop();
    const sound = new Audio(resolveSource(button.dataset.audio));
    const status = statusFor(button, scope);
    const spaced = echo && row?.querySelector("[data-echo-toggle]");
    active = { sound, button, status, timer: null, cancel };
    sound.playbackRate = Number(button.dataset.rate || 1);
    sound.preservesPitch = true;
    button.classList.add("is-playing");
    button.setAttribute("aria-pressed", "true");
    if (cancel) cancel.hidden = false;
    if (status) status.textContent = spaced ? "먼저 들어요. 다음은 내 차례예요." : "두 번 들려줘요.";

    function finish(message) {
      if (active?.sound !== sound) return;
      stop();
      if (status && message) {
        errorStatus = status;
        status.textContent = message;
      }
    }
    const failed = () => finish("소리를 재생하지 못했어요. 듣기 버튼을 다시 눌러 주세요.");
    function play() {
      sound.play()?.catch(failed);
    }

    function waitForSecond(readingLength, rewind = false) {
      // Reserve at least four seconds, or a full reading at the chosen speed
      // plus a breath for a long sentence. Never need a microphone.
      const length = Number.isFinite(readingLength) ? readingLength : 0;
      const seconds = Math.max(4, Math.ceil(length / sound.playbackRate) + 1);
      const delay = spaced ? seconds * 1000 : 1100;
      if (status) status.textContent = spaced ?
        "내 차례! " + seconds + "초 동안 따라 말해요." : "잠깐 쉬고 다시 들어요.";
      active.timer = setTimeout(() => {
        if (active?.sound !== sound) return;
        if (status) status.textContent = "한 번 더 들어요.";
        if (rewind) sound.currentTime = 0;
        play();
      }, delay);
    }

    let repeatOriginal = button.dataset.replay === "player";
    if (spaced && !repeatOriginal) {
      // Bundled double readings have a verified silent interval at the midpoint.
      // Resume the same file in place. Don't pause inside speech if a busy
      // device delivered timeupdate after the second reading had already begun.
      sound.ontimeupdate = () => {
        if (active?.sound !== sound || !Number.isFinite(sound.duration)) return;
        const middle = sound.duration / 2;
        if (sound.currentTime < middle - 0.2) return;
        sound.ontimeupdate = null;
        if (sound.currentTime > middle + 0.3) return;
        sound.pause();
        waitForSecond(middle);
      };
    }
    sound.onended = () => {
      if (active?.sound !== sound) return;
      if (!repeatOriginal) return finish("");
      repeatOriginal = false;
      waitForSecond(sound.duration, true);
    };
    sound.onerror = failed;
    play();
  });
  root.addEventListener("winglish:stop-audio", stop);
  root.addEventListener("submit", stop);
  root.addEventListener("toggle", event => {
    if (active && !event.target.open && event.target.contains(active.button)) stop();
  }, true);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  window.addEventListener("pagehide", stop);
  window.addEventListener("offline", stop);
  return stop;
};
