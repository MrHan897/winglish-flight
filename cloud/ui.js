import { lib, endpoint } from "./library.js?v=25";
import { mountInstallCard, keepsAway } from "./install.js";
import { stopSpeaking } from "./speak.js";
import { asking, called, known, replay } from "./kids.js";
import {
  closeRecorder,
  faces,
  forgetVoice,
  openRecorder,
  pickList,
  playVoice,
  recording,
  topSaid,
  wording,
} from "./letters.js";
import { canRecord } from "./voice.js";
import { clean, enOk, koOk } from "./phrases.js";
import { applyEnglish, askData, forKid, noDrafts, outdated, sent, teachData, typeAsk, typeLine } from "./drafts.js";
import { askBox, phraseList, teachBox } from "./phrases-ui.js";
import { togetherCard } from "./together.js?v=25";
import { mountBasic, leaveBasic, playing, STAGES } from "./basic-ui.js";
import {
  minimumLength,
  lengthError,
  newPasswordError,
} from "./password-policy.js";
import { levels, bands, icons, messages, moods, replies, situations, topics } from "./shared.js?v=25";
const isDirect = endpoint === "peer";
let directMode;
const phone = isDirect ? null : window.winglishPhone;
const details = (title, html) =>
  '<details class="key-help guardian-help"><summary>' +
  title +
  "</summary>" +
  html +
  "</details>";
const directCheck = isDirect
  ? ""
  : '<a class="phone-entry" href="./check.html">서울 서버 연결 확인</a><a class="phone-entry" href="' +
    (document.getElementById("direct-connection")?.href ||
      endpoint + "/connection") +
    '" target="_blank" rel="noopener noreferrer">서버에서 접속 번호 직접 보기</a>';
const main = document.querySelector("#main"),
  topbar = document.querySelector("#top"),
  notice = document.querySelector("#notice");
const esc = (str) =>
  String(str ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icon = (name) =>
  `<svg aria-hidden="true" class="ic"><use href="static/app/icons.svg#${name}"/></svg>`;
const pic = (name, alt = "") =>
  `<img src="static/media/${esc(name)}.png" alt="${esc(alt)}">`;
const btn = (label, go, c = "secondary") =>
  `<button type="button" class="${c}" data-go="${esc(go)}">${label}</button>`;
const act = (label, op, c = "primary", data = {}) =>
  `<button type="button" class="${c}" data-op="${op}" data-payload="${esc(JSON.stringify(data))}">${label}</button>`;
const form = (op, html, title) =>
  `<form data-op="${op}" method="post" class="stack">${html}<button class="primary">${title}</button></form>`;
const options = (arr, current) =>
  Object.entries(arr)
    .map(
      ([id, text]) =>
        `<option value="${id}" ${id === current ? "selected" : ""}>${text}</option>`,
    )
    .join("");
const select = (name, label, opts, current) =>
  `<label>${label}<select name="${name}">${options(opts, current)}</select></label>`;
const card = (title, content, css = "") =>
  `<section class="panel stack ${css}"><h2>${title}</h2>${content}</section>`;
const solo = (title, content) =>
  `<section class="panel stack solo"><h1>${title}</h1>${content}</section>`;
const lead = (tag, title, copy) =>
  `<div class="welcome-flight"><span class="trip-tag">${icon("plane")} ${tag}</span><h1>${title}</h1><p>${copy}</p></div>`;
const line = (title, extra) =>
  `<div class="line"><span>${title}</span><strong>${extra}</strong></div>`;
const jump = (text, go, toy, copy) =>
  `<button type="button" class="panel" aria-label="${text}" data-go="${go}"><span class="toy toy-${toy}" aria-hidden="true"></span><span><strong>${text}</strong>${copy}</span>${icon("arrow-right")}</button>`;
// A visit to the cloud app must never upload an existing direct session or draft.
const space = isDirect ? "winglish.4a" : "winglish.4a.cloud",
  todayKey = space + ".device.v1",
  tempKey = space + ".temporary.v1",
  progressKey = space + ".screen.v1",
  draftKey = space + ".draft.v1";
const cloudHost = endpoint.startsWith("https://")
  ? new URL(endpoint).hostname
  : "";
const vault = cloudHost
  ? "https://supabase.com/dashboard/project/" +
    cloudHost.split(".")[0] +
    "/integrations/vault/secrets"
  : "";
const kst = (stamp) =>
  new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(stamp));
const read = (k, store) => {
  try {
    return (store || localStorage).getItem(k) || "";
  } catch {
    return "";
  }
};
function put(k, v, store) {
  try {
    store ||= localStorage;
    v ? store.setItem(k, v) : store.removeItem(k);
  } catch {
    warn("브라우저가 저장을 차단했어요. 창을 닫으면 다시 연결해야 해요.");
  }
}
let tab;
try {
  tab = sessionStorage;
} catch {
  tab = { getItem: () => "", setItem: () => {}, removeItem: () => {} };
}
let token = read(todayKey) || (isDirect ? "" : read(tempKey, tab)),
  screen = read(progressKey, tab) || "home",
  s = null,
  busy = false,
  code = "",
  echo = read("winglish/echo", tab) === "on";
let selected = null,
  answerTiles = [],
  hinted = false,
  storyReply = "",
  review = false,
  finished = "",
  polling = false;
// Which child the guardian is looking at. A child's own device ignores this on the server.
const kidKey = space + ".kid.v1";
let kid = read(kidKey, tab) === "2" ? 2 : 1;
function setKid(n) {
  kid = n === 2 ? 2 : 1;
  put(kidKey, kid === 2 ? "2" : "", tab);
}
// An unavailable optional player must never prevent a guardian connection.
const stop = window.attachModelAudio?.(document.body) || (() => {});
const parent = () => s?.role === "parent";
// A child who starts from the alphabet has a different front page.
const basicOn = () => s?.basic?.on === true;
const island = () => s?.role === "child" && basicOn();
let accepted = 0;
// The sentence being written in the post office.
let about = "칭찬",
  chosen = null,
  openPhrase = "",
  allPhrases = false,
  forgetting = "",
  allSentences = false,
  letterId = "",
  // News came while a child was recording. Show it once the box is closed.
  late = false,
  dropping = "";
let drafts = noDrafts(),
  // The form that was used last. Its messages are shown inside it.
  near = "";
const voiceOn = () => s?.role === "child" && s.voice?.on === true && canRecord();
// A place for the recorder and the button that opens it.
const recordButton = (label, sentence, op = "", what = {}) =>
  `<div data-recorder></div><button type="button" class="secondary" data-go="record" data-record="${esc(JSON.stringify({ sentence, op, what }))}">${icon("mic")} ${label}</button>`;
async function save(op, data) {
  const before = accepted;
  await send(op, data);
  return accepted > before;
}
const lineAt = (id) => `[data-line="${CSS.escape(id)}"]`;
const typingElsewhere = () => {
  const field = main.querySelector("input:focus");
  return Boolean(field && !field.closest(near));
};
function warn(text = "") {
  const inline =
    main.querySelector("#invite-error") ||
    main.querySelector("[data-phone-warning]:not(details:not([open]) *)") ||
    (near && main.querySelector(near + " [data-note]"));
  if (inline) {
    inline.textContent = text;
    inline.hidden = !text;
    if (text && (inline.id === "invite-error" || ("note" in inline.dataset && !typingElsewhere())))
      inline.scrollIntoView({ block: "nearest" });
  }
  notice.textContent = text;
  notice.hidden = Boolean(inline) || !text;
}
function audio(text) {
  if (!window.attachModelAudio)
    return "<p>음원을 불러오지 못했어요. 연결을 확인하고 새로고침해 주세요.</p>";
  const src = lib.audio[text];
  if (!src) return "";
  const [file, label, replay] = src;
  const controls = `data-audio="static/audio/${file}" data-replay="${replay}" aria-pressed="false"`;
  return `<div data-audio-scope><div class="listen audio-row"><button type="button" ${controls}>${icon("volume-2")}${label} 두 번 듣기</button><button type="button" ${controls} data-rate="0.75">더 느리게</button>
 <button type="button" role="switch" aria-checked="${echo}" data-echo-toggle>따라 말할 시간</button><button type="button" hidden data-stop-listening>멈추기</button></div><span role="status" class="audio-status"></span></div>`;
}
function inputAlert(field, message) {
  if (!field) return warn(message);
  if (document.getElementById("input-alert")) return;
  const refocus = () => {
    if (!field.isConnected) return;
    field.focus({ preventScroll: true });
    field.scrollIntoView({ block: "center" });
  };
  const popup = document.createElement("dialog");
  if (typeof popup.showModal !== "function") {
    window.alert(message);
    return refocus();
  }
  popup.id = "input-alert";
  popup.setAttribute("role", "alertdialog");
  popup.setAttribute("aria-labelledby", "input-title");
  popup.setAttribute("aria-describedby", "input-reason");
  popup.innerHTML =
    '<h2 id="input-title">입력 내용을 확인해 주세요</h2><p id="input-reason"></p><button type="button" class="primary" autofocus>확인</button>';
  popup.querySelector("p").textContent = message;
  popup.querySelector("button").onclick = () => popup.close();
  popup.addEventListener(
    "close",
    () => {
      popup.remove();
      refocus();
    },
    { once: true },
  );
  document.body.append(popup);
  popup.showModal();
}
const inviteMessage = `보호자 파일에서 시작 번호 16자리를 불러와 주세요. 직접 정하는 비밀번호는 ${minimumLength}자부터 쓸 수 있어요.`;
const mismatchMessage =
  "두 비밀번호가 일치하지 않아요. 새 비밀번호와 똑같이 입력해 주세요.";
const passwordField = (label, name, fresh = false) =>
  `<label>${label}<input name="${name}" type="password" autocomplete="${fresh ? "new-password" : "current-password"}" autocapitalize="none" spellcheck="false" minlength="${minimumLength}" required></label>`;
const passwordFields = () =>
  passwordField("새 비밀번호", "newPassword", true) +
  `<p class="login-hint">${minimumLength}자 이상 입력하세요. 숫자만 써도 돼요. 길고 추측하기 어려울수록 안전해요.</p>` +
  passwordField("새 비밀번호 확인", "repeat", true);
const rememberChoice =
  '<label class="choice"><input name="remember" type="checkbox" checked>이 기기에서 자동 로그인</label><p class="login-hint">보호자만 쓰는 기기에서 켜 주세요.</p>';
// Only the screen name survives a refresh. Strip provider credentials
// before the first request and never display provider-supplied messages.
let resetTicket = "";
let initialPassword = false,
  requireInvite = false,
  dispatch = null;
const inviteField = `<div class="invite-entry">
    <div class="invite-title"><label for="invite-number">보호자 시작 번호</label><span id="invite-count" aria-hidden="true">0 / 16</span></div>
    <input name="token" id="invite-number" inputmode="numeric" type="password" maxlength="64" placeholder="숫자 16자리" autocomplete="one-time-code" required aria-describedby="invite-help">
    <p id="invite-help" role="status">처음 받은 보호자 파일의 숫자 16자리를 입력해 주세요.</p>
    <input type="file" id="invite-file" accept=".txt,text/plain" hidden>
    <button type="button" data-go="readInvite" class="invite-load">파일에서 시작 번호 불러오기</button>
  </div>`;
const startDigits = (value) => value.replace(/[\s-]/g, "");
function checkInvite(field, submitted = false, imported = false) {
  const value = startDigits(field.value);
  const count = value.replace(/\D/g, "").length;
  const valid = /^\d{16}$/.test(value);
  const help = main.querySelector("#invite-help");
  main.querySelector("#invite-count").textContent = count + " / 16";
  field.setAttribute("aria-invalid", String(!valid && (submitted || !!value)));
  const missing = 16 - count;
  const message = valid
    ? imported
      ? "시작 번호 16자리를 불러왔어요."
      : "16자리를 입력했어요."
    : missing > 0 && /^\d*$/.test(value)
      ? "숫자 " + missing + "자리를 더 입력해 주세요."
      : "보호자 파일에 있는 숫자 16자리만 입력해 주세요.";
  help.textContent =
    (submitted && !valid && field.form.dataset.op === "beginEnrollment"
      ? "아직 메일을 요청하지 않았어요. "
      : "") + message;
  if (submitted && !valid) {
    field.focus({ preventScroll: true });
    field.closest(".invite-entry").scrollIntoView({ block: "center" });
  }
  return valid;
}
// Read the private text locally. Only the normal number field has a form name.
async function readInviteFile(picker) {
  const file = picker.files?.[0];
  if (!file) return;
  picker.value = "";
  const field = main.querySelector("#invite-number");
  const before = field.value;
  warn();
  try {
    if (!/\.txt$/i.test(file.name) || file.size > 8192) throw Error();
    const contents = await file.text();
    const candidates = contents.match(/(?<!\d)(?:\d[ -]?){15}\d(?!\d)/g);
    if (candidates?.length !== 1) throw Error();
    if (!field.isConnected || field.value !== before || busy) return;
    field.value = startDigits(candidates[0]);
    checkInvite(field, false, true);
  } catch {
    if (!field.isConnected || field.value !== before || busy) return;
    field.value = "";
    checkInvite(field, true);
    main.querySelector("#invite-help").textContent =
      "보호자 파일을 확인해 주세요. winglish-guardian-start.txt에서 시작 번호 16자리를 찾을 수 있어요.";
  }
}
const seoul = cloudHost === "cxbzutimkcrgstyloqyh.supabase.co";
const serverName = seoul ? "윙글리시 · 서울" : cloudHost || "로컬 테스트";
const receiptLabel = (seoul ? "서울 서버" : serverName) + " 기록 확인됨";
function takeEmailReturn() {
  const url = new URL(location.href);
  const query = url.searchParams;
  const fragment = new URLSearchParams(url.hash.slice(1));
  const failed = ["error", "error_code", "access_token"].some(
    (name) => query.has(name) || fragment.has(name),
  );
  if (!failed && !query.has("code")) return null;
  history.replaceState(null, "", url.pathname);
  const values = query.getAll("code");
  return !failed &&
    values.length === 1 &&
    /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(values[0])
    ? values[0]
    : "";
}
const addressInput =
  '<label>보호자 이메일<input type="email" name="email" maxlength="254" autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="name@example.com" required></label>';
// This panel is built from a fresh signed read. Do not save its contents,
// the address, or an authenticated result across tabs or page reloads.
let registrationCheck = null;
let resumeCheck = false;
let serverProbe = null;
async function freshReceipt(initial = false) {
  const result =
    initial && phone
      ? await phone.next()
      : await window.verifyWinglishRoute?.();
  if (result?.recorded === true && result.connection) return result;
  return {
    message:
      result?.message ||
      "이번 접속의 저장 기록을 확인하지 못했어요. 새로 열어 주세요.",
  };
}
function receiptTime(stamp) {
  // The server, not the device clock, supplies this instant. Seoul uses UTC+9.
  return new Date(stamp + 9 * 3600_000)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");
}
function connectionStamp() {
  if (!serverProbe?.recorded) return "";
  const prior = serverProbe.previous;
  return `<div class="server-stamp phone-stamp${prior ? " offline" : ""}">
    <div class="phone-server"><span>${esc(prior || receiptLabel)}</span><time>${receiptTime(serverProbe.checkedAt).slice(5)}</time></div>
    <div class="phone-reference"><button type="button" data-go="copyReceipt" aria-label="접속 번호와 시각 복사"><span>${prior ? "이전 접속 번호" : "접속 번호"}</span> <strong class="connection-code">${esc(serverProbe.connection)}</strong><small aria-live="polite">복사</small></button>
    <button type="button" data-go="recheckPhone" aria-label="접속 다시 확인">다시 확인</button></div>
    <p data-copy-help role="status" hidden></p>
    <p data-phone-warning role="status" hidden></p>
  </div>`;
}
async function copyReceipt(button) {
  const receipt = serverProbe;
  if (!receipt?.recorded || activeReceipt) return;
  // Construct the text only from the anonymous receipt, never the surrounding form.
  const text =
    "접속 번호 " +
    receipt.connection +
    " · 서울 시간 " +
    receiptTime(receipt.checkedAt);
  const help = button.closest(".phone-stamp").querySelector("[data-copy-help]");
  const label = button.querySelector("small");
  help.hidden = true;
  try {
    await navigator.clipboard.writeText(text);
    if (receipt === serverProbe) label.textContent = "복사됨";
  } catch {
    if (receipt !== serverProbe) return;
    label.textContent = "길게 누르기";
    help.textContent = text;
    help.hidden = false;
  }
}
function previousReceipt(stamp, label) {
  if (serverProbe) serverProbe.previous = label;
  stamp.classList.add("offline");
  stamp.querySelector("[data-copy-help]").hidden = true;
  stamp.querySelector("small").textContent = "복사";
  stamp.querySelector(".phone-server span").textContent = label;
  stamp.querySelector(".phone-reference span").textContent = "이전 접속 번호";
}
let activeReceipt = null;
let recoveryCount = 0;
// An unauthenticated guardian has no polling session. A restored tab must
// recheck reachability without reading, sending or resetting any input fields.
function resumeGuardian() {
  if (
    isDirect ||
    document.hidden ||
    ![
      "connect",
      "connectSent",
      "registration",
      "firstMail",
      "guardian",
    ].includes(screen)
  )
    return poll();
  if (busy || window !== window.top) return;
  const stamp = main.querySelector(".phone-stamp");
  if (!stamp || registrationCheck?.error) {
    if (
      registrationCheck?.error === "server" ||
      registrationCheck?.error === "device"
    ) {
      return inspectRegistration(
        screen === "firstMail",
        ["connect", "connectSent"].includes(screen),
        screen === "guardian",
      );
    }
    return poll();
  }
  if (activeReceipt === stamp) return;
  // Preserve the normal session refresh for already signed-in guardians.
  if (s && token) poll();
  activeReceipt = stamp;
  previousReceipt(stamp, "서울 서버 확인 중");
  freshReceipt()
    .then((fresh) => {
      if (!stamp.isConnected || busy || activeReceipt !== stamp) return;
      if (!fresh.connection) return previousReceipt(stamp, "연결 확인 실패");
      serverProbe = fresh;
      stamp.querySelector(".phone-server span").textContent = receiptLabel;
      stamp.querySelector("time").textContent = receiptTime(
        fresh.checkedAt,
      ).slice(5);
      stamp.querySelector(".phone-reference span").textContent = "접속 번호";
      stamp.querySelector(".connection-code").textContent = fresh.connection;
      stamp.classList.remove("offline");
    })
    .finally(() => {
      if (activeReceipt === stamp) activeReceipt = null;
    });
}
async function recheckPhone(button) {
  if (busy || !serverProbe) return;
  activeReceipt = null;
  // If there are no inputs to protect, refresh the entire result, including
  // any browser error shown after a successful reachability check.
  if (!main.querySelector("form"))
    return inspectRegistration(
      screen === "firstMail",
      ["connect", "connectSent"].includes(screen),
      screen === "guardian",
    );
  const stamp = button.closest(".phone-stamp");
  busy = true;
  button.disabled = true;
  button.textContent = "확인 중";
  previousReceipt(stamp, "서버 확인 중");
  warn();
  try {
    const fresh = await freshReceipt();
    if (!fresh.connection) {
      previousReceipt(stamp, "연결 확인 실패");
      return warn(fresh.message || "응답을 받지 못했어요. 다시 확인해 주세요.");
    }
    const read = await api({ op: "read", token, checkRegistration: true });
    serverProbe = fresh;
    stamp.outerHTML = connectionStamp();
    if (read.error)
      return warn(
        "접속 번호는 받았지만 등록 상태를 확인하지 못했어요. " +
          (errors[read.error] || errors.server),
      );
    if (read.role && read.role !== "parent") return warn(errors.emailDevice);
    if (read.checkedAt) {
      registrationCheck = read;
      if (read.role) s = read;
    }
  } finally {
    busy = false;
    if (button.isConnected) {
      button.disabled = false;
      button.textContent = "다시 확인";
    }
    main
      .querySelector('[data-go="recheckPhone"]')
      ?.focus({ preventScroll: true });
  }
}
function connectPanel(check, stamp) {
  if (check.loginRequired)
    return solo(
      "보호자 비밀번호 저장",
      stamp +
        "<p>위 접속 번호는 연결 확인용이에요. 아래에는 보호자 파일 맨 위에 있는 시작 번호 16자리를 입력하세요.</p>" +
        form(
          "login",
          inviteField +
            addressInput +
            passwordFields() +
            '<p class="login-hint">처음 메일을 받은 주소를 입력하세요. 서버에서 저장을 확인한 뒤 이 주소로 인증과 비밀번호 재설정을 위한 메일 한 통을 보내요.</p>' +
            rememberChoice,
          "비밀번호 저장하고 메일 받기",
        ) +
        btn("이미 저장했다면 로그인하고 확인", "inspect") +
        btn("처음 메일부터 받기", "firstMail", "quiet"),
    );
  if (parent() && s.passwordSet && s.setupRecoveryPending) {
    const sent = screen === "connectSent" && dispatch;
    return solo(
      "비밀번호 저장 확인",
      stamp +
        "<p>가족 서버에 비밀번호가 저장됐어요.</p>" +
        (sent
          ? '<div class="mail-tip"><strong>접수번호 ' +
            esc(dispatch.reference) +
            "</strong><br>" +
            esc(kst(dispatch.acceptedAt)) +
            " · Supabase에서 메일 요청을 받았어요.</div>"
          : "") +
        (s.emailBinding === "pending"
          ? '<div class="mail-instruction">' +
            icon("mail") +
            "<div><strong>메일에서 이메일 인증하기</strong><p>5분 안에 최신 메일에서 ‘이메일 인증하기’ 또는 ‘보호자 인증하기’를 누르세요. 영문 메일에서는 Confirm email address 또는 Sign in을 누르세요. 복구 이메일이 연결되고 새 비밀번호 설정 화면이 열려요. 방금 저장한 비밀번호를 유지하려면 변경하지 않아도 돼요.</p></div></div>" +
            btn("인증 상태 다시 확인", "connect", "primary") +
            '<details class="key-help"><summary>메일이 오지 않았나요?</summary><p>스팸함을 확인하세요. 새로 요청하면 이전 링크는 만료돼요.</p>' +
            retryBindingForm() +
            "</details>"
          : "<p>복구 이메일 인증이 남았어요. 처음 요청한 이메일과 방금 저장한 비밀번호를 입력하세요.</p>" +
            retryBindingForm()) +
        btn("보호자 홈", "home", "quiet"),
    );
  }
  return "";
}
function retryBindingForm() {
  return form(
    "bindEmail",
    addressInput + passwordField("윙글리시 비밀번호", "currentPassword"),
    "인증과 재설정 메일 받기",
  );
}
function registrationPanel() {
  const connecting = ["connect", "connectSent"].includes(screen);
  const checkAgain = btn(
    "다시 확인",
    screen === "guardian"
      ? "guardian"
      : connecting
        ? "connect"
        : screen === "firstMail"
          ? "firstMail"
          : "inspect",
    "secondary",
  );
  const back = btn(parent() ? "보호자 홈" : "처음으로", "home", "quiet");
  const check = registrationCheck;
  if (!check?.checkedAt || check.error)
    return solo(
      serverProbe?.connection
        ? "이 브라우저에서 확인하지 못했어요"
        : "저장 상태를 확인하지 못했어요",
      connectionStamp() +
        "<p>" +
        esc(check?.detail || errors[check?.error] || errors.server) +
        "</p>" +
        directCheck +
        checkAgain +
        back,
    );
  const stamp =
    connectionStamp() ||
    '<div class="server-stamp">' +
      icon("lock-keyhole") +
      "<span>가족 서버 연결됨 · " +
      esc(serverName) +
      "</span><time>" +
      esc(kst(check.checkedAt)) +
      " 확인</time></div>";
  if (screen === "guardian" && check.loginRequired) return guardianLogin(stamp);
  if (connecting) {
    const connect = connectPanel(check, stamp);
    if (connect) return connect;
  }
  if (check.loginRequired && screen === "firstMail")
    return solo(
      "처음 시작하기",
      `<p>보호자 파일의 시작 번호와 이메일을 입력하세요. 비밀번호는 메일 인증 후 ${minimumLength}자부터 정할 수 있어요.</p>` +
        form(
          "beginEnrollment",
          inviteField +
            addressInput +
            '<p id="invite-error" role="alert" hidden></p>',
          "첫 설정 메일 받기",
        ) +
        btn("이미 등록했다면 비밀번호 찾기", "forgot", "quiet") +
        details(
          "다른 방법",
          btn("첫 설정 이어하기", "connect") +
            btn("로그인으로", "login", "quiet"),
        ) +
        details("연결 정보", stamp),
    );
  if (check.loginRequired)
    return solo(
      "보호자 등록 확인",
      stamp +
        "<p>등록한 비밀번호로 로그인하면 복구 이메일이 서버에 저장됐는지 확인할 수 있어요.</p>" +
        form(
          "login",
          passwordField("윙글리시 비밀번호", "password") + rememberChoice,
          "로그인하고 확인",
        ) +
        btn("비밀번호를 잊었어요", "forgot", "quiet") +
        btn("첫 설정 메일을 받은 뒤 이어하기", "connect") +
        '<div class="first-login"><p>클라우드에서 처음 설정하시나요?</p>' +
        btn("시작 번호로 처음 등록하기", "enroll") +
        "</div>" +
        back,
    );
  if (!parent()) return guest();
  let title, summary, action;
  if (!s.passwordSet) {
    title = "비밀번호를 설정해 주세요";
    summary = "비밀번호를 만든 다음 복구 이메일을 등록할 수 있어요.";
    action = btn("비밀번호 만들기", "passwordSettings", "primary");
  } else if (s.emailBinding === "pending") {
    title = "이메일 인증을 기다리고 있어요";
    summary =
      "보호자 메일함에서 가장 최근에 받은 등록 링크를 눌러 주세요. 이미 누르셨다면 다시 확인해 주세요.";
    action = btn("이메일 주소 다시 입력", "emailSettings");
  } else if (check.recoveryStatus === "unavailable") {
    title = "인증 상태를 확인하지 못했어요";
    summary = errors.mailLookup;
    action = "";
  } else if (check.recoveryStatus === "verified" && s.recoveryEmail) {
    title = "서버 등록 확인 완료";
    summary =
      "비밀번호와 복구 이메일이 등록돼 있어요. 아래 주소로 재설정 메일을 받을 수 있어요.";
    action =
      '<div class="mail-tip">복구 이메일 · <strong>' +
      esc(s.recoveryEmail) +
      "</strong></div>" +
      act("재설정 메일 받기", "sendReset");
  } else if (check.recoveryStatus === "mismatch") {
    title = "이메일을 다시 인증해 주세요";
    summary = errors.mailMismatch;
    action = btn("다시 인증하기", "emailSettings", "primary");
  } else {
    title = "복구 이메일을 등록해 주세요";
    summary =
      s.emailBinding === "expired"
        ? "인증 시간이 지났어요. 새 메일을 요청해 주세요."
        : "비밀번호는 저장됐어요. 이메일 등록을 마치면 메일 링크로 비밀번호를 바꿀 수 있어요.";
    action = btn("복구 이메일 등록", "emailSettings", "primary");
  }
  return solo(
    title,
    stamp + "<p>" + esc(summary) + "</p>" + action + checkAgain + back,
  );
}
async function inspectRegistration(
  first = false,
  connecting = false,
  guided = false,
) {
  if (isDirect || busy) return;
  const before = recoveryCount;
  busy = true;
  registrationCheck = null;
  serverProbe = null;
  main.setAttribute("aria-busy", "true");
  main.textContent = "가족 서버에서 등록 상태를 확인하고 있어요.";
  warn();
  try {
    if (connecting || !first || phone) {
      serverProbe = await freshReceipt(true);
      if ((connecting || guided) && !serverProbe.connection) {
        registrationCheck = {
          error: "server",
          detail: errors.server + " " + serverProbe.message,
        };
        return nav(guided ? "guardian" : "connect");
      }
    }
    const check = () => api({ op: "read", token, checkRegistration: true });
    let fresh = await check();
    if (fresh.error === "auth" && token) {
      clear();
      fresh = await check();
    }
    if (fresh.role) s = fresh;
    if (s && !parent()) {
      nav("home");
      return warn(errors.emailDevice);
    }
    if (fresh.role === "parent" && fresh.setupRecoveryPending)
      connecting = true;
    if (fresh.role === "parent" && !connecting && (guided || first)) {
      resumeCheck = false;
      return nav("home");
    }
    if (fresh.role === "parent" && !fresh.configured && !connecting) {
      resumeCheck = true;
      return nav("home");
    }
    resumeCheck = !guided && !first && fresh.loginRequired === true;
    registrationCheck = fresh;
    nav(
      connecting
        ? "connect"
        : guided
          ? "guardian"
          : first && !parent()
            ? "firstMail"
            : "registration",
    );
  } finally {
    busy = false;
    main.setAttribute("aria-busy", "false");
    if (before !== recoveryCount && registrationCheck?.error === "server")
      resumeGuardian();
  }
}
function emailSettings() {
  const linked = s.recoveryEmail;
  if (screen === "removeEmail")
    return solo(
      "복구 이메일을 해제할까요?",
      `<p>${esc(linked)} 주소로 더 이상 비밀번호를 재설정할 수 없어요. 아이의 연결과 학습 기록은 유지돼요.</p>` +
        form(
          "removeEmail",
          passwordField("현재 비밀번호", "currentPassword"),
          "해제하기",
        ) +
        btn("취소", "settings"),
    );
  return solo(
    linked ? "복구 이메일 변경" : "복구 이메일 등록",
    `<p>${linked ? `현재 주소는 <b>${esc(linked)}</b>예요. 새 주소를 인증한 뒤 변경돼요.` : "비밀번호를 잊어도 이메일 인증으로 다시 정할 수 있어요."}</p>
    <p class="mail-tip"><strong>Supabase 프로젝트에 등록된 보호자 이메일</strong>을 사용하세요. 무료 메일은 해당 주소로만 보낼 수 있어요.</p>` +
      form(
        "bindEmail",
        addressInput +
          passwordField("현재 윙글리시 비밀번호", "currentPassword") +
          '<p class="login-hint">인증을 위해 보호자 이메일을 Supabase Auth에 등록해요. 아이 이메일은 입력하지 마세요.</p>',
        "인증 메일 받기",
      ) +
      btn("돌아가기", "settings", "secondary") +
      (linked ? btn("복구 이메일 해제", "removeEmail", "quiet") : ""),
  );
}
function emailFlow() {
  const back = parent() ? "settings" : "login";
  if (screen === "resetPassword" && resetTicket)
    return solo(
      initialPassword ? "첫 비밀번호 설정" : "새 비밀번호 설정",
      '<p class="guardian-verified">' +
        icon("mail") +
        "이메일 인증 완료</p>" +
        (requireInvite
          ? "<p>처음 한 번만 보호자 파일의 시작 번호를 입력하세요.</p>"
          : "") +
        form(
          "login",
          (requireInvite ? inviteField : "") +
            passwordFields() +
            (initialPassword ? familyDetails() : "") +
            rememberChoice,
          initialPassword ? "저장하고 시작하기" : "재설정하고 로그인",
        ) +
        btn("취소", back, "quiet"),
    );
  if (screen === "emailExpired" || screen === "resetPassword")
    return solo(
      "링크를 다시 요청해 주세요",
      "<p>인증 시간이 지났거나 이미 사용한 링크예요. 새 메일의 링크를 열어 주세요.</p>" +
        btn(
          "새 메일 요청하기",
          parent() && (!s.recoveryEmail || s.emailBinding === "expired")
            ? "emailSettings"
            : "forgot",
          "primary",
        ) +
        (!parent() ? btn("이메일로 처음 설정하기", "firstMail") : "") +
        btn("돌아가기", back, "quiet"),
    );
  if (
    ["emailConfirm", "recoveryConfirm", "firstMailConfirm"].includes(screen)
  ) {
    const bind = screen === "emailConfirm" && parent();
    const initial = screen === "firstMailConfirm";
    const toSaved = screen === "recoveryConfirm" && parent() && dispatch;
    const retry = bind
      ? "emailSettings"
      : initial
        ? "firstMail"
        : toSaved
          ? "inspect"
          : "forgot";
    const receipt = dispatch
      ? '<div class="mail-tip"><strong>접수번호 ' +
        esc(dispatch.reference) +
        "</strong><br>" +
        esc(serverName) +
        " · " +
        esc(kst(dispatch.acceptedAt)) +
        "<br>Supabase에서 요청을 받았어요. 도착 여부는 메일함에서 확인하세요.</div>"
      : "";
    return solo(
      initial && dispatch
        ? "첫 설정 메일을 요청했어요"
        : dispatch
          ? "메일 발송 요청이 접수됐어요"
          : "비밀번호 찾기 요청",
      (dispatch
        ? toSaved
          ? "<p>등록된 " +
            esc(s.recoveryEmail) +
            " 주소로 재설정 메일을 요청했어요.</p>"
          : ""
        : "<p>이미 등록된 보호자 이메일로만 보내요. 개인정보 보호를 위해 이 화면에서는 발송 여부를 확인할 수 없어요.</p>") +
        `<div class="mail-instruction">${icon("mail")}<div><strong>${initial || bind ? "5분 안에 " : ""}메일의 링크를 눌러 주세요</strong><p>최신 메일에서 <b>보호자 인증하기</b> 또는 <b>이메일 인증하기</b>를 누르면 ${bind ? "등록이 끝나요." : initial ? "첫 설정으로 이어져요." : "새 비밀번호를 정할 수 있어요."}</p><p>영문 메일은 Sign in 또는 Confirm email address를 누르세요.</p></div></div>` +
        (dispatch?.gmail
          ? '<a class="primary mail-open" href="https://mail.google.com/mail/" target="_blank" rel="noopener noreferrer">Gmail 열기 ↗</a>'
          : "") +
        details(
          "메일이 도착하지 않았나요?",
          "<p>스팸함도 확인해 주세요. 기본 발송 서비스는 시간당 최대 2통이에요.</p>" +
            receipt +
            btn("주소 확인 · 다시 요청", retry, "secondary"),
        ) +
        (!dispatch && !parent()
          ? btn("이메일로 처음 설정하기", "firstMail")
          : "") +
        btn("돌아가기", back, "quiet"),
    );
  }
  return solo(
    "이메일로 비밀번호 찾기",
    "<p>등록한 이메일로 새 비밀번호를 정할 수 있는 링크를 보내요.</p>" +
      form("requestRecovery", addressInput, "인증 메일 받기") +
      (parent()
        ? btn("돌아가기", "settings", "quiet")
        : btn("이메일로 처음 설정하기", "firstMail", "quiet") +
          details(
            "다른 방법",
            btn("로그인으로", "login", "quiet") +
              btn("이메일을 사용할 수 없어요", "recover", "quiet"),
          )),
  );
}
function guardianLogin(stamp = "") {
  if (screen === "login" || screen === "guardian")
    return solo(
      "보호자 로그인",
      form(
        "login",
        passwordField("비밀번호", "password") + rememberChoice,
        "로그인",
      ) +
        '<div class="guardian-actions">' +
        btn("처음 시작하기", "firstMail", "quiet") +
        btn("비밀번호를 잊었어요", "forgot", "quiet") +
        "</div>" +
        details(
          "다른 방법",
          btn("비밀번호 만들기", "enroll") +
            btn("이전 설정 이어하기", "connect", "quiet") +
            btn("처음으로", "home", "quiet"),
        ) +
        (stamp ? details("연결 정보", stamp) : ""),
    );
  const reset = screen === "recover";
  const owner = reset
    ? '<label>보호자 열쇠<input name="token" autocomplete="off" autocapitalize="none" spellcheck="false" type="password" maxlength="128" required></label>'
    : inviteField;
  const info = reset
    ? `<p>보호자 열쇠로 본인 확인 후 새 비밀번호를 정하세요. 아이의 학습 기록과 연결은 그대로 유지돼요.</p>
       ${vault ? `<details class="key-help"><summary>보호자 열쇠 찾기</summary><p><a href="${vault}" target="_blank" rel="noopener noreferrer">Supabase 보관함 열기 ↗</a><br><b>winglish_parent</b> 옆 눈 모양을 누르고 값을 복사하세요. 관리자 비밀번호나 다른 키를 넣지 마세요.</p></details>` : ""}`
    : "<p>보호자 전용 파일의 시작 번호는 처음 한 번만 필요해요. 다음부터는 비밀번호로 로그인하세요.</p>";
  return solo(
    reset ? "비밀번호 재설정" : "비밀번호 만들기",
    `${info}${form("login", owner + passwordFields() + rememberChoice, reset ? "재설정하고 로그인" : "저장하고 시작하기")}
    ${btn("로그인으로 돌아가기", "login", "secondary")}
    ${reset ? "" : btn("시작 번호가 없어요", "recover", "quiet")}`,
  );
}
function passwordSettings() {
  return solo(
    s.passwordSet ? "비밀번호 변경" : "비밀번호 만들기",
    form(
      "changePassword",
      (s.passwordSet ? passwordField("현재 비밀번호", "currentPassword") : "") +
        passwordFields(),
      "비밀번호 저장",
    ) +
      (s.recoveryEmail ? btn("비밀번호를 잊었어요", "forgot", "quiet") : "") +
      btn("돌아가기", "settings"),
  );
}
function guest() {
  if (screen === "login" && isDirect) {
    const present = directMode.existing();
    return solo(
      present ? "보호자 로그인" : "보호자 기기 설정",
      `<p>${present ? "처음 설정한 비밀번호로 이 기기에서 로그인하세요." : "이 기기에 학습 기록을 저장해요. 보호자만 사용하는 휴대폰이나 태블릿에서 새 비밀번호를 정해 주세요."}</p>
 ${form(
   "login",
   `<label>보호자 비밀번호<input type="password" name="token" minlength="8" maxlength="128" required autocomplete="${present ? "current-password" : "new-password"}" placeholder="8자 이상"></label>
 ${present ? "" : '<label>비밀번호 확인<input type="password" name="repeat" minlength="8" maxlength="128" required autocomplete="new-password"></label><p>비밀번호를 잊어버리거나 이 브라우저의 저장 공간을 지우면 복구할 수 없어요. 시크릿 창은 피해주세요.</p>'}`,
   present ? "로그인" : "비밀번호 설정",
 )}
 ${btn("처음으로", "home")}`,
    );
  }
  if (!isDirect && ["login", "enroll", "recover"].includes(screen))
    return guardianLogin();
  if (screen === "join")
    return solo(
      "아이 기기 연결",
      `<p>보호자 화면에서 만든 8자리 번호를 5분 안에 입력해요.${isDirect ? "" : " 연결한 뒤에는 같은 브라우저에서 바로 공부할 수 있어요."}</p>${form("join", '<label>연결 번호<input name="code" type="text" inputmode="numeric" autocomplete="one-time-code" placeholder="0000 0000" maxlength="9" required></label>' + (isDirect ? '<label class="choice"><input type="checkbox" name="consent" required>보호자와 함께 두 기기 연결에 동의해요. PeerJS가 연결을 돕고 기기 간에 학습 내용이 전달돼요.</label>' : ""), "연결 요청")}${btn("처음으로", "home")}`,
    );
  return `<section class="family-welcome">${lead(`여행 미션 · ${lib.lessons.length}개`, "우리 가족의<br>영어 여행", "평일엔 듣고 말하고,<br>주말엔 배운 단어를 떠올려요.")}
 <nav>${jump(isDirect && !directMode.existing() ? "보호자 시작" : "보호자 로그인", "login", "3", isDirect ? "아이와 연결하고 응원을 보내요." : "아이와 연결하고 학습 기록을 봐요.")}${jump("아이 기기 연결", "join", "7", "보호자가 만든 번호를 입력해요.")}</nav>
 <p class="welcome-notice">${icon("lock-keyhole")}${isDirect ? "두 기기에서 같은 주소를 여세요. 연결 중에는 보호자 화면을 켜 두세요." : "연결 후엔 보호자 화면을 꺼도 아이가 혼자 공부할 수 있어요."}</p></section>`;
}
const pics = () =>
  `<div data-pics>${s.pictures.map((x) => `<div>${pic(x)}${icons[x]}</div>`).join("")}</div>`;
function pair() {
  if (s.role === "waiting")
    return solo(
      "같은 그림인지 확인해요",
      `${pics()}<p>옆에 있는 보호자가 두 그림의 순서를 확인하면 수업이 열려요.</p>${btn("새로 확인", "refresh")}${act("요청 취소", "signout", "quiet")}`,
    );
  if (screen === "revoke")
    return solo(
      "아이 기기 연결을 끊을까요?",
      `<p>다시 연결할 때까지 보호자만 기록을 볼 수 있어요. 학습 내용은 남아 있어요.</p>${act("끊을게요", "revoke")}${btn("돌아가기", "pair")}`,
    );
  const link = s.pictures
    ? `<p>아이 화면과 두 그림의 순서가 같을 때만 연결하세요.</p>${pics()}${act("그림이 같아요", "confirm", "primary", { pictures: s.pictures })}`
    : code && s.until
      ? `<p>아이 기기에서 같은 주소를 열고 <b>아이 기기 연결</b>을 누른 뒤 아래 번호를 입력하세요.</p><output>${code.slice(0, 4)} ${code.slice(4)}</output><p>5분 안에 한 번만 사용해요. 이 창을 열어 두세요.</p>`
      : `<p>${!isDirect && s.linked ? (s.childPersistent ? "같은 브라우저에서는 다시 연결할 필요가 없어요." : "기존 연결은 " + kst(s.childUntil) + "까지예요. 그 전에 아이 기기에서 앱을 열어 주세요.") + " 새 기기를 승인하면 이전 기기의 연결이 끊겨요." : "아이 기기에서 같은 주소를 열어 주세요. 한 번에 한 대만 연결할 수 있어요."}</p>`;
  return solo(
    "아이 기기 연결",
    `${s.linked ? '<strong class="ok">아이 기기와 연결됨</strong>' : ""}${link}${act(code || s.until ? "새 번호 만들기" : "연결 번호 만들기", "invite", s.pictures || code ? "secondary" : "primary")}${s.linked || s.until ? btn("연결 끊기", "revoke", "quiet") : ""}${btn("보호자 홈", "home", "quiet")}`,
  );
}
function familyDetails() {
  return (
    '<fieldset class="grade-pick"><legend>아이 학년대</legend><div>' +
    Object.entries(bands)
      .map(
        ([key, label]) =>
          `<label><input type="radio" name="grade" aria-label="${label}" value="${key}" ${key === "3-4" ? "checked" : ""}><span>${label.replace("초등 ", "")}</span></label>`,
      )
      .join("") +
    '</div></fieldset><label class="choice family-consent"><input type="checkbox" name="consent" required>별명 ‘하늘’의 학습 기록과 가족 활동을 서울 서버에 저장하는 데 동의합니다.</label>'
  );
}
function setup() {
  if (!isDirect)
    return solo(
      "우리 가족 첫 설정",
      (s.passwordSet
        ? '<p class="guardian-verified">' +
          icon("lock-keyhole") +
          (s.recoveryEmail
            ? "비밀번호와 복구 이메일 저장 완료"
            : "비밀번호 저장 완료") +
          "</p>"
        : "") +
        form("setup", familyDetails(), "시작하기") +
        btn("저장 정보 확인", "privacy", "quiet"),
    );

  return solo(
    "우리 가족 첫 설정",
    `<p>비행기 여행을 시작할 아이의 학년대를 선택하세요. 별명은 ‘하늘’로 표시해요.</p>${form("setup", select("grade", "학년대", bands, "3-4") + `<label class="choice"><input type="checkbox" name="consent" required>보호자로서 이 별명 프로필의 학습 기록과 가족 활동을 ${isDirect ? "이 기기에 보관하고 PeerJS를 이용해 아이 기기를 연결하는" : "서울 리전의 Supabase 서버에 보관하는"} 데 동의합니다.</label>${btn("저장 정보 확인", "privacy", "quiet")}`, "시작하기")}`,
  );
}
function addKid() {
  return solo(
    "둘째 아이 추가",
    `<p>별명은 ‘바다’로 표시해요. 아이 기기를 연결하면 시작할 수 있어요.</p>${form("addKid", select("grade", "학년대", bands, "1-2") + '<label class="choice"><input type="checkbox" name="basic" checked>ABC부터 시작 (아직 영어 글자를 모르는 아이)</label><label class="choice"><input type="checkbox" name="consent" required>보호자로서 둘째 별명 프로필의 학습 기록과 가족 활동을 서울 리전의 Supabase 서버에 보관하는 데 동의합니다.</label>', "추가하기")}${btn("보호자 홈", "home", "quiet")}`,
  );
}
const placedAt = () => (s.basic.placed ? STAGES[s.basic.level] + " 섬" : "출발할 섬 찾기 전");
function basicSettings() {
  if (isDirect) return "";
  const stage = basicOn() && s.basic.placed;
  return `<h2>기초 섬</h2><p>영어 글자를 아직 모르는 아이가 소리와 그림으로 배워요. 켜면 아이 화면이 기초 섬으로 바뀌고, 끄면 원래 미션으로 돌아와요. 기록은 남아요.</p>${form(
    "basicSet",
    `<label class="choice"><input type="checkbox" name="on" ${basicOn() ? "checked" : ""}>ABC부터 시작</label>${stage ? select("level", "지금 단계", STAGES, String(s.basic.level)) : basicOn() ? "<p>아이가 ‘출발할 섬 찾기’를 마치면 단계를 바꿀 수 있어요.</p>" : ""}`,
    "기초 섬 저장",
  )}${stage ? btn("출발할 섬 다시 찾기", "basicRedo", "quiet") : ""}`;
}
// Off until the guardian has read what is kept, where and for how long.
function voiceSettings() {
  if (isDirect || !s.voice) return "";
  return `<h2>목소리 편지</h2>${
    s.voice.on
      ? `<p>켜져 있어요. ${called(s.child.nickname)}가 듣고 고른 목소리만 가족 우체국으로 와요.</p>${btn("목소리 편지 끄기", "voiceOff", "quiet")}`
      : form(
          "voiceSet",
          `<p>아이가 영어로 말하고, 자기 소리를 들어 본 뒤 보내기를 눌러요. 발음 점수는 매기지 않아요.</p><label class="choice"><input type="checkbox" name="consent" required>${called(s.child.nickname)}가 보낸 목소리를 서울 서버에 7일 동안 보관하는 데 동의해요. 언제든 지우거나 끌 수 있어요.</label>`,
          "목소리 편지 켜기",
        )
  }`;
}
function voiceOff() {
  if (!s.voice?.on) return settings();
  return solo(
    "목소리 편지를 끌까요?",
    `<p>${called(s.child.nickname)}가 보낸 목소리를 모두 지워요. 되돌릴 수 없어요. 편지 글은 남아요.</p>${act("끄고 모두 지우기", "voiceSet", "primary", { on: false })}${btn("취소", "settings")}`,
  );
}
// Off until the guardian has read where a question is kept and what may leave.
function askSettings() {
  if (isDirect || !s.ask) return "";
  const name = called(s.child.nickname);
  return `<h2>직접 물어보기</h2>${
    s.ask.on
      ? `<p>켜져 있어요. ${name}가 “영어로 뭐예요?”라고 물어보면 가족 우체국에서 알려 줄 수 있어요.</p>${btn("직접 물어보기 끄기", "askOff", "quiet")}`
      : form(
          "askSet",
          `<p>아이가 하고 싶은 말을 한국어로 쓰면, 보호자가 보고 영어로 알려 줘요.</p><label class="choice"><input type="checkbox" name="consent" required>${name}가 쓴 글은 서울 서버에 보관하고, 보호자가 번역하기를 누른 글만 Microsoft로 보내는 데 동의해요. 언제든 끌 수 있어요.</label>`,
          "직접 물어보기 켜기",
        )
  }`;
}
function askOff() {
  if (!s.ask?.on) return settings();
  return solo(
    "직접 물어보기를 끌까요?",
    `<p>${called(s.child.nickname)}가 물어보고 기다리는 말을 지워요. 되돌릴 수 없어요. 우리 가족 문장은 남아요.</p>${act("끄기", "askSet", "primary", { on: false })}${btn("취소", "settings")}`,
  );
}
function basicRedo() {
  if (!basicOn()) return settings();
  return solo(
    "출발할 섬을 다시 찾을까요?",
    `<p>${called(s.child.nickname)}가 지금까지 익힌 글자와 낱말 기록을 지우고 처음부터 확인해요. 모은 별은 남아요. 되돌릴 수 없어요.</p>${act("네, 다시 찾을게요", "basicSet", "primary", { on: true, redo: true })}${btn("취소", "settings")}`,
  );
}
function settings() {
  if (screen === "erase")
    return solo(
      "가족 기록 삭제",
      form(
        "erase",
        '<p>기기 연결과 모든 학습·가족 기록을 지워요. 이 작업은 되돌릴 수 없어요.</p><label>보호자 열쇠<input name="confirm" type="password" required autocomplete="current-password"></label>',
        "기록 영구 삭제",
      ) + btn("취소", "settings"),
    );
  return solo(
    "학습 설정",
    (basicOn()
      ? ""
      : form(
          "settings",
          select("grade", "학년대", bands, s.child.grade_band) +
            select("level", "시작 난이도", levels, s.child.level) +
            "<p>진행 중인 수업은 그대로 두고 다음 수업부터 반영해요. 첫 수준 확인을 마치면 추천 난이도가 적용돼요.</p>",
          "설정 저장",
        )) +
      basicSettings() +
      voiceSettings() +
      askSettings() +
      (isDirect
        ? ""
        : btn(
            s.passwordSet ? "비밀번호 변경" : "비밀번호 만들기",
            "passwordSettings",
          )) +
      (!isDirect && s.passwordSet
        ? (s.recoveryEmail
            ? `<p class="mail-tip">복구 이메일 · <strong>${esc(s.recoveryEmail)}</strong></p>`
            : "") +
          btn(
            s.recoveryEmail ? "복구 이메일 변경" : "복구 이메일 등록",
            "emailSettings",
          )
        : "") +
      (isDirect ? "" : btn("서버 등록 상태 확인", "inspect")) +
      btn("가족 기록 삭제", "erase", "quiet"),
  );
}
// A suggestion is extra: a record it cannot read must not keep the front page from opening.
function together() {
  if (isDirect) return "";
  try {
    return togetherCard(s, lib, icon("volume-2"));
  } catch {
    return "";
  }
}
function overview() {
  const o = s.overview;
  const hero = parent()
    ? lead(
        "보호자 · " + bands[s.child.grade_band],
        `${called(s.child.nickname)}의<br>영어 여행`,
        s.linked
          ? isDirect
            ? "아이 기기와 연결되어 있어요."
            : "보호자 화면을 꺼도<br>아이가 공부할 수 있어요."
          : "아이 기기를 연결해 보세요.",
      )
    : lead(
        s.weekend ? "토·일 중 하루" : "평일 미션 · " + levels[s.child.level],
        s.weekend
          ? "주말 단어 시험"
          : o.done_today
            ? "오늘 미션 완료"
            : s.question
              ? "이어서 해 볼까요?"
              : !s.child.diagnosed
                ? "출발 준비!"
                : lib.lessons[o.next_lesson - 1] || "배운 단어 복습",
        s.weekend
          ? "이번 주에 공부한 단어를 떠올려요."
          : "듣고, 따라 말하고, 기억해 봐요.",
      );
  const task = parent()
    ? s.linked
      ? btn("성장 기록 보기", "growth", "primary")
      : btn("연결 번호 만들기", "newPair", "primary")
    : s.weekend
      ? btn("주말 시험 보기", "exams", "primary")
      : o.done_today
        ? btn("오늘 배운 단어 보기", "words", "primary")
        : s.question
          ? btn("미션 이어하기", "question", "primary")
          : btn("오늘 미션 시작", "start", "primary");
  const nudges = `${parent() && !isDirect && s.kids?.length === 1 ? `<div class="mail-nudge"><p>아이가 한 명 더 있나요?</p>${btn("둘째 아이 추가", "addKid", "secondary")}</div>` : ""}
 ${parent() && !isDirect && s.passwordSet && !s.recoveryEmail ? `<div class="mail-nudge"><p>비밀번호를 잊어도 이메일로 다시 정할 수 있어요.</p>${btn("복구 이메일 등록", "emailSettings", "secondary")}</div>` : ""}`;
  if (parent() && basicOn())
    return `<section class="family-welcome">${lead(
      "보호자 · " + bands[s.child.grade_band],
      `${called(s.child.nickname)}의<br>기초 섬`,
      s.linked ? "보호자 화면을 꺼도<br>아이가 공부할 수 있어요." : "아이 기기를 연결해 보세요.",
    )}
 ${together()}<div class="flightstrip panel"><div><b>${placedAt()}</b><p>별 ${s.basic.stars}개 · ${s.basic.last ? "마지막 놀이 " + s.basic.last.replaceAll("-", ".") : "아직 놀이 기록이 없어요"}</p></div>${task}</div>
 <nav>${jump("가족 우체국", "mail", "3", mailNews())}${jump("학습 설정", "settings", "cards", "단계 바꾸기 · 기초 섬 끄기")}</nav></section>${nudges}`;
  return `<section class="family-welcome">${hero}
 ${together()}<div class="flightstrip panel"><div><b>여행 미션 ${o.completed} / ${lib.lessons.length}</b><progress value="${o.completed}" max="${lib.lessons.length}"></progress><p>이번 주 ${o.week_count}단어 · 오늘 복습 ${o.due_count}단어</p></div>${task}</div>
 <nav>${jump("가족 우체국", "mail", "3", mailNews())}${jump("함께 말하기", "team", "talk", "번갈아 대화하고 메달을 모아요.")}${parent() ? jump("여행 영어", "story", "7", "연습할 표현을 아이에게 보내요.") + jump("학습 설정", "settings", "cards", bands[s.child.grade_band] + " · " + levels[s.child.level]) : jump("여행 영어", "story", "7", "윙고와 공항에서 대화해요.") + jump("단어 보관함", "words", "cards", "내 단어를 듣고 연습해요.")}</nav></section>
 ${nudges}`;
}
function diagnosis() {
  return solo(
    "시작 수준 확인",
    `<p>듣기, 단어, 짧은 대화를 여섯 문제로 연습해요. 시작 난이도를 정하는 활동이에요.</p>${act("수준 확인 시작", "start", "primary", { kind: "diagnosis" })}${act("건너뛰기", "skip", "secondary")}`,
  );
}
function interest() {
  return solo(
    "좋아하는 주제는 무엇인가요?",
    form(
      "interest",
      select(
        "topic",
        "관심사",
        Object.fromEntries(topics.map((t) => [t, t])),
        "비행기",
      ) +
        select(
          "seat",
          "비행기에서 앉고 싶은 자리",
          { window: "창가 쪽", aisle: "통로 쪽" },
          s.child.scenario,
        ) +
        "<p>첫 여행은 비행기예요. 고른 자리에 따라 다섯 번째 미션이 바뀌어요.</p>",
      "비행기 여행 시작",
    ),
  );
}
function exams() {
  const o = s.overview;
  return solo(
    "주말 단어 시험",
    `<p>서울 시간으로 토요일이나 일요일 중 첫 답을 낸 날에만 시험을 봐요. 평일에 마친 미션의 단어만 나와요.</p>${line("이번 주 단어", o.week_count + "개")}${o.chosen_day ? line("선택한 시험일", o.chosen_day) : ""}${o.weekly_available ? act("주간 시험 시작", "start", "primary", { kind: "weekly" }) : `<p>${o.weekly_done ? "이번 주 시험을 마쳤어요." : o.week_count ? "다음 시험일에 만나요." : "아직 이번 주에 완료한 평일 미션이 없어요."}</p>`}
 <h2>월간 점검</h2>${o.monthly_available ? act("월간 점검 시작", "start", "primary", { kind: "monthly" }) : `<p>${o.monthly_done ? "이번 달 점검을 마쳤어요." : "지난달에 배운 단어가 3개 이상이면 첫 시험 주말에 열려요."}</p>`}${btn("홈으로", "home")}`,
  );
}
function question() {
  const q = s.question;
  if (!q) return overview();
  const choice = q.options
    ?.map(
      (item, i) =>
        `<label class="choice"><input type="radio" name="value" value="${esc(item)}">${q.images ? pic(q.images[i], item) : esc(item)}</label>`,
    )
    .join("");
  const answer = q.feedback
    ? `<aside class="feedback ${q.feedback.correct === false ? "retry" : ""}">${esc(q.feedback.message)}${q.feedback.answer ? `<b>정답 · ${esc(q.feedback.answer)}</b>` : ""}</aside>${act("다음", "next")}`
    : q.kind === "speak" || q.kind === "learn"
      ? act(
          q.kind === "speak" ? "말해 봤어요" : "연습했어요",
          "answer",
          "primary",
          { value: "continue" },
        )
      : `${form("answer", choice || '<label>영어 단어<input autocomplete="off" autocapitalize="none" spellcheck="false" type="text" name="value" maxlength="45" placeholder="여기에 적어 보세요"></label>', "답 제출")}
 <div class="row">${q.canHint ? act("힌트 보기", "hint", "secondary") : ""}${act("모르겠어요", "answer", "secondary", { value: "__unknown__" })}</div>`;
  const scene =
    q.kind === "speak"
      ? "pilot"
      : q.section === "weekly"
        ? "exam"
        : "headphones";
  return `<section class="split"><div class="visual">${pic(q.picture || scene || "pilot")}<b>${esc(q.scene || q.situation || "여행 미션")}</b></div>
 <section class="panel stack"><div class="line"><b>${{ diagnosis: "시작 수준 확인", mission: "오늘 미션", weekly: "주간 시험", monthly: "월간 점검" }[q.section]}</b>${q.position + 1} / ${q.count}</div>
 <progress max="${q.count}" value="${q.position + 1}"></progress><h1>${esc(q.prompt)}</h1>
 ${q.english ? `<strong class="english" lang="en">${esc(q.english)}</strong>` : ""}${q.translation ? `<p>${esc(q.translation)}</p>` : ""}
 ${audio(lib.tracks[q.track])}${q.tip ? `<p>${esc(q.tip)}</p>` : ""}${q.example ? `<p lang="en">${esc(q.example)}</p>` : ""}
 ${q.extension ? `<strong lang="en">${esc(q.extension)}</strong><p>${esc(q.extension_ko)} ${esc(q.challenge)}</p>` : ""}
 ${q.hint ? `<p class="feedback">${esc(q.hint)}</p>` : ""}${q.kind === "speak" && !q.feedback && voiceOn() ? recordButton("말해서 보내기", [q.translation || "", q.english], "sayAloud") : ""}${answer}${btn("나중에 이어하기", "home", "quiet")}</section></section>`;
}
function finish() {
  const diag = finished === "diagnosis";
  return solo(
    {
      mission: "오늘 미션 완료",
      diagnosis: "수준 확인 완료",
      weekly: "주간 시험 완료",
      monthly: "월간 점검 완료",
    }[finished] || "활동 완료",
    `<div class="medal">${pic("medal")}</div><p>${diag ? "추천 난이도 · " + levels[s.child.level] : "한 번 더 만나야 할 단어는 복습할 때 다시 알려 줄게요."}</p>${diag ? btn("관심사 고르기", "interest", "primary") : btn("홈으로", "home", "primary")}`,
  );
}

function words() {
  const html = s.words
    .map((w) =>
      card(
        esc(w.word) + " · " + esc(lib.words[w.word]),
        line(moods[w.status], w.next_due) +
          audio(w.word) +
          (!parent() && !s.weekend
            ? act("보호자에게 퀴즈 보내기", "quiz", "secondary", {
                word: w.word,
              })
            : ""),
      ),
    )
    .join("");
  return `<h1>단어 보관함</h1><div class="grid">${html || "<p>수업에서 만난 단어가 여기에 모여요.</p>"}</div>`;
}
const pct = (n, d) =>
  d < 2
    ? "기록이 쌓이는 중 · " + d + "회"
    : Math.round((n / d) * 100) + "% · " + n + "/" + d + "회";
function talkCard() {
  if (!s.said) return "";
  const list = (role, name) => {
    const top = topSaid(s.said, role);
    return top.length
      ? `<h3>${name}</h3>${top.map(([key, n]) => line(messages[role][key][0], n + "번")).join("")}`
      : "";
  };
  return card(
    "자주 쓴 말",
    (list("child", s.child.nickname) + list("parent", "보호자") || "<p>가족 우체국에서 편지를 보내면 여기에 나와요.</p>") +
      (s.spoke ? line("목소리 편지", s.spoke + "번") : ""),
  );
}
function basicGrowth() {
  const { known: sure, again } = known(s.basic);
  const kinds = { n: "글자 이름", s: "글자 소리", w: "들으면 아는 낱말", r: "읽는 낱말" };
  const show = (groups, none) =>
    Object.entries(kinds)
      .filter(([kind]) => groups[kind].length)
      .map(([kind, label]) => `<p><b>${label} ${groups[kind].length}개</b><br><span lang="en">${groups[kind].join(", ")}</span></p>`)
      .join("") || `<p>${none}</p>`;
  return `<h1>${called(s.child.nickname)}의 성장 기록</h1><div class="grid">
 ${card("지금", line("단계", placedAt()) + line("모은 별", s.basic.stars + "개") + line("마지막 놀이", s.basic.last ? s.basic.last.replaceAll("-", ".") : "아직 없어요"))}
 ${card("아는 것", show(sure, "같은 것을 두 번 맞히면 여기에 나와요."))}
 ${card("다음에 다시 볼 것", show(again, "지금은 다시 볼 것이 없어요."))}${talkCard()}</div>`;
}
function growth() {
  if (basicOn()) return basicGrowth();
  const g = s.growth;
  const stat = (arr) =>
    arr
      .slice(-4)
      .map((r) => line(r.label, pct(r.correct, r.total)))
      .join("") || "<p>기록이 쌓이는 중</p>";
  const rows = {
    delayed: "3일 이상 지난 뒤 회상",
    listening: "듣기",
    application: "문장 적용",
  };
  const names = {
    diagnosis: "수준 확인",
    weekly: "주간 단어 시험",
    monthly: "월간 점검",
  };
  const recent = (s.activity || []).map((r) => {
    const name =
      names[r.kind] ||
      (r.lesson
        ? "미션 " + r.lesson + " · " + lib.lessons[r.lesson - 1]
        : "단어 복습");
    return `<li><div><time datetime="${esc(r.day)}">${esc(r.day.replaceAll("-", "."))}</time><b>${esc(name)}</b></div>
      <div><span class="phase ${r.done ? "done" : ""}">${r.done ? "완료" : "진행 중"}</span><span>${r.answered}/${r.count}단계 · 힌트 ${r.hints}회</span></div></li>`;
  });
  const timeline = !isDirect
    ? `<section class="panel stack activity" data-activity>
    <div class="line"><h2>최근 학습</h2>${btn("새로 확인", "refresh", "quiet")}</div>
    ${recent.length ? "<ul>" + recent.slice(0, 3).join("") + "</ul>" : "<p>아이가 첫 문항을 제출하면 여기에 기록돼요.</p>"}
    ${recent.length > 3 ? "<details><summary>이전 학습 " + (recent.length - 3) + "건 보기</summary><ul>" + recent.slice(3).join("") + "</ul></details>" : ""}
    <p>서울 날짜 기준 · 마지막으로 제출한 단계까지 저장해요.</p>
    </section>`
    : "";
  return `<h1>${called(s.child.nickname)}의 성장 기록</h1>${timeline}<div class="grid">
 ${card("힌트 없이 떠올린 단어", `<strong class="english">${pct(g.recall_correct, g.recall_total)}</strong><p>단어와 문장 빈칸을 혼자 쓴 응답이에요. 출석과 말하기 횟수는 제외해요.</p>${btn("단어 보관함", "words")}`)}
 ${card("다음 복습", g.review_plan.map((w) => line(esc(w.word) + " · " + esc(w.reason), w.next_due)).join("") || "<p>수업을 마치면 다시 볼 단어가 나와요.</p>")}
 ${card("첫 진단과 이후 응답", g.comparison.map((r) => line(r.label, r.ready ? pct(r.baseline_correct, r.baseline_total) + " → " + pct(r.current_correct, r.current_total) : "기록이 쌓이는 중")).join(""))}
 ${card(
   "지난달 → 이번 달",
   Object.entries(s.month)
     .map(([id, [a, b, c, d]]) => line(rows[id], pct(a, b) + " → " + pct(c, d)))
     .join(""),
 )}
 ${card("주간 회상", stat(g.weeks))}${card("월간 회상", stat(g.months))}${talkCard()}</div>`;
}
const mailNews = () =>
  parent() && s.asks?.length ? `<b>물어본 말 ${s.asks.length}개</b>` : "서로 영어로 마음을 전해요.";
function mail() {
  const labels = messages[s.role];
  const { first, more } = pickList(about, s.role, basicOn());
  const listed = allSentences || more.includes(chosen) ? [...first, ...more] : first;
  const say = (en, own) =>
    `<button type="button" class="secondary"${own ? " data-own" : ""} data-say="${esc(en)}">${icon("volume-2")} 듣고 따라 말하기</button><button type="button" class="secondary"${own ? " data-own" : ""} data-say="${esc(en)}" data-rate="0.65">천천히</button>`;
  const composer = () => {
    const [ko, en] = labels[chosen];
    return `<article class="letter" id="chosen" tabindex="-1"><strong lang="en">${esc(en)}</strong><span>${ko}</span><div class="row">${say(en)}</div><span role="status" class="audio-status"></span>${voiceOn() ? recordButton("목소리로 보내기", [ko, en], "card", { item: chosen }) : ""}${act(voiceOn() ? "그냥 보내기" : "보내기", "card", "primary", { item: chosen, id: letterId })}</article>`;
  };
  const q = s.challenge;
  const ask = q
    ? `<p>${lib.words[q.word]} · 영어로 뭘까요?</p>${q.result ? line(q.word, q.result === "correct" ? "맞혔어요!" : "다시 연습해요") : parent() && !s.weekend ? form("reply", '<input aria-label="영어 단어" name="value" required autocomplete="off" maxlength="40">', "답장하기") : "보호자 답장 기다리는 중"}`
    : parent()
      ? "<p>아이가 단어 보관함에서 퀴즈를 보내면 여기에 표시돼요.</p>"
      : btn("단어 퀴즈 고르기", "words");
  const r = s.practice;
  let reviewBox = r
    ? r.results
        .map((v, i) =>
          line(
            r.words[i],
            { correct: "혼자 성공", hint: "힌트로 성공", retry: "다시 연습" }[
              v
            ],
          ),
        )
        .join("")
    : "";
  if (parent()) {
    if (r && r.results.length < r.words.length)
      reviewBox += "<p>보낸 단어 · " + r.words.join(", ") + "</p>";
    if (
      !s.weekend &&
      s.words.length &&
      (!r || r.results.length === r.words.length)
    )
      reviewBox += form(
        "assign",
        `<p>복습할 단어를 1~3개 골라요.</p><div class="row">${s.words.map((w) => `<label class="choice"><input type="checkbox" name="words" value="${w.word}">${w.word}</label>`).join("")}</div>`,
        "복습 미션 보내기",
      );
  } else if (r && r.results.length < r.words.length && !s.weekend) {
    const word = r.words[r.results.length];
    reviewBox +=
      form(
        "practice",
        `<label>영어로 써 보세요: ${lib.words[word]}<input name="value" required maxlength="40" autocomplete="off" spellcheck="false"></label>`,
        "답 보내기",
      ) +
      (r.hinted
        ? `<b>첫 글자: ${word[0].toUpperCase()}</b>`
        : act("힌트 보기", "assist", "secondary"));
  }
  return `<h1>가족 우체국</h1><div class="grid">
 ${card(
   "마음 보내기",
   `<div class="row situations" role="group" aria-label="상황 고르기">${Object.keys(situations)
     .map(
       (name) =>
         `<button type="button" data-go="about-${name}" aria-pressed="${name === about}"><span aria-hidden="true">${faces[name]}</span>${name}</button>`,
     )
     .join("")}</div>
 <div class="row" id="sentences" tabindex="-1" role="group" aria-label="${about} 문장">${listed
     .map(
       (key) =>
         `<button type="button" class="secondary" data-go="choose-${key}" aria-pressed="${key === chosen}">${labels[key][0]}</button>`,
     )
     .join("")}${listed.length < first.length + more.length ? btn("더 보기", "allSentences", "quiet") : ""}</div>${chosen && listed.includes(chosen) ? composer() : ""}`,
 )}
 ${askBox(s, drafts.ask)}${teachBox(s, drafts)}
 ${phraseList(s, {
   open: openPhrase,
   all: allPhrases,
   forgetting,
   letterId,
   say,
   record: ({ id, ko, en }) => (voiceOn() ? recordButton("목소리로 보내기", [ko, en], "card", { phrase: id }) : ""),
 })}
 ${card(
   "주고받은 편지",
   (s.letters ?? s.cards)
     .map((c) => {
       if (!wording(c)) return "";
       const [ko, en] = wording(c);
       const fromMe = c.from === s.role;
       const answers = fromMe ? [] : replies(c.item, c.from);
       const voice =
         c.voice === true
           ? `<div class="row"><button type="button" class="primary" data-go="hear-${esc(c.id)}">${icon("play")} ${fromMe ? "내" : called(s.child.nickname) + "의"} 목소리 듣기</button>${parent() && dropping !== c.id ? btn("지우기", "drop-" + esc(c.id), "quiet") : ""}</div>${parent() && dropping === c.id ? `<p>이 목소리를 지울까요? 되돌릴 수 없어요. 편지 글은 남아요.</p><div class="row">${act("네, 지워요", "dropVoice", "secondary", { id: c.id })}${btn("그대로 두기", "drop-", "quiet")}</div>` : ""}`
           : c.voice
             ? "<small>목소리는 7일이 지나 들을 수 없어요.</small>"
             : "";
       return `<article class="letter" data-letter="${esc(c.id)}"><small>${c.from === "parent" ? "보호자" : s.child.nickname} · ${c.day}</small><strong lang="en">${esc(en)}</strong>${esc(ko)}${voice}<div class="row">${say(en, Boolean(c.text))}</div><span role="status" class="audio-status"></span>${!fromMe && voiceOn() ? recordButton("말하고 내 소리 듣기", [ko, en]) : ""}${answers.length ? `<div class="row" role="group" aria-label="답하기"><b>답하기</b>${answers.map((key) => btn(labels[key][0], "choose-" + key)).join("")}${parent() ? btn("다른 말 고르기", "about-" + about, "quiet") : ""}</div>` : ""}</article>`;
     })
     .join("") || "<p>가족에게 첫 인사를 보내 보세요.</p>",
 )}
 ${basicOn() ? "" : card("아이가 낸 퀴즈", ask) + card("보호자가 보낸 복습", reviewBox || "<p>평일에 배운 단어로 복습할 수 있어요.</p>")}</div>`;
}
function team() {
  const t = s.team,
    scene = lib.team[t.scene];
  const turn = parent() === [0, 3].includes(t.step);
  const med = `<p>이번 주 함께 말하기 ${t.done.length} / 2 ${t.done.length >= 2 ? "· 메달을 받았어요!" : ""}</p>`;
  if (s.weekend)
    return solo(
      "함께 말하기",
      med +
        "<p>주말에는 쉬어요. 월요일에 다시 만나요.</p>" +
        btn("홈으로", "home"),
    );
  if (!scene)
    return solo(
      "함께 말하기",
      med +
        (parent()
          ? Object.entries(lib.team)
              .filter(([id]) => !t.done.includes(id))
              .map(([id, v]) =>
                act(v.title, "team", "secondary", { scene: id }),
              )
              .join("")
          : "<p>보호자가 장면을 고르면 대화가 시작돼요.</p>") +
        btn("새로 확인", "refresh", "quiet"),
    );
  const [phrase, meaning, ...others] = scene.lines[t.step];
  const prior = scene.lines[t.step - 1];
  others.splice((t.step + 1) % 3, 0, phrase);
  return solo(
    scene.title,
    med +
      line(
        "대화 " + (t.step + 1) + " / 4",
        t.step < 2 === parent() ? scene.first : scene.second,
      ) +
      (prior ? `<p>${esc(prior[0])}</p>${audio(prior[0])}` : "") +
      (turn
        ? `<b>${meaning}</b><p>소리 내어 말한 다음 알맞은 문장을 골라요.</p>${others.map((c) => act(esc(c), "turn", "secondary", { choice: c })).join("")}`
        : "<p>상대방이 말할 차례예요. 답하면 자동으로 바뀌어요.</p>") +
      btn("새로 확인", "refresh", "quiet"),
  );
}
function story() {
  if (parent())
    return `<h1>여행 영어</h1><p>문장을 골라 ${called(s.child.nickname)}에게 연습을 보내요.</p><div class="grid">${Object.entries(
      lib.scenes,
    )
      .map(([id, scene]) =>
        card(
          scene.title,
          Object.entries(lib.story)
            .filter(([i]) =>
              Object.entries(scene.routes).some(([k, v]) =>
                [k, ...Object.keys(v), ...Object.values(v)].includes(i),
              ),
            )
            .map(
              ([item, x]) =>
                `<div class="stack"><strong>${esc(x.chunks.join(" "))}</strong>${act(s.pending.some((j) => j.item === item) ? "연습 목록에 담김" : "표현 보내기", "send", "secondary", { item })}</div>`,
            )
            .join(""),
        ),
      )
      .join("")}</div>`;
  if (s.weekend)
    return solo(
      "여행 영어",
      "<p>대화 미션은 평일에 열려요. 오늘은 소리를 듣고 단어를 복습해 볼까요?</p>" +
        btn("단어 보관함", "words"),
    );
  const a = s.story;
  const active = a && a.picks.length < 3;
  if (storyReply) {
    const x = lib.story[storyReply];
    return solo(
      "윙고의 대답",
      `<b>${esc(x.reply)}</b><p>${esc(x.replyKo)}</p>${audio(x.reply)}${btn(review ? "연습 마치기" : active ? "다음 대화" : "대화 마치기", "continueStory", "primary")}`,
    );
  }
  if (selected) {
    const item = lib.story[selected];
    const current = answerTiles.map((i) => item.chunks[i]).join(" ");
    const ok = current === item.chunks.join(" ");
    return solo(
      item.label,
      `<b>윙고 · ${esc(item.prompt)}</b>${audio(item.prompt)}
  <p>${esc(item.ko)} · 조각을 골라 영어로 만들어 봐요.</p><p class="feedback">${esc(current) || "…"}</p>
  <div class="row">${item.chunks
    .map((x, i) => (answerTiles.includes(i) ? "" : btn(esc(x), "tile-" + i)))
    .reverse()
    .join("")}</div>
  ${ok ? `${audio(current)}<p>${esc(item.tip)}</p>${act("말해 봤어요", "say", "primary", { item: selected, review, hinted })}` : hinted ? `<p>${esc(item.chunks.join(" "))}</p>` : btn("도와줘", "help")}
  ${btn("다시 맞추기", "reset", "quiet")}`,
    );
  }
  let content = "";
  if (active) {
    const sc = lib.scenes[a.scene],
      [x, y] = a.picks;
    const choices = !x
      ? Object.keys(sc.routes)
      : !y
        ? Object.keys(sc.routes[x])
        : [sc.routes[x][y]];
    content = card(
      sc.title,
      `<p>${sc.steps[a.picks.length]} · ${a.picks.length + 1} / 3</p>${choices.map((k) => btn(lib.story[k].label, "pick-" + k, "primary")).join("")}`,
    );
  }
  return `<h1>윙고와 여행 영어</h1>${content}<div class="grid">${card(
    "장면 고르기",
    Object.entries(lib.scenes)
      .map(([scene, v]) => act(v.title, "story", "secondary", { scene }))
      .join(""),
  )}
 ${card("표현 다시 연습하기", s.pending.map((x) => btn(lib.story[x.item].label, "review-" + x.item)).join("") || "<p>도움을 받은 표현과 가족이 보낸 문장이 여기에 모여요.</p>")}</div>`;
}
function sources() {
  const c = lib.credits;
  const link = (url, text) =>
    `<a href="${esc(url)}" rel="noreferrer">${esc(text)}</a>`;
  const sourceFiles = (rows) =>
    rows
      .map(
        (a) =>
          link(a.url, a.text) +
          (a.download ? " " + link(a.download, "MP3") : ""),
      )
      .join(" · ");
  return solo(
    "음성 출처",
    `<p>실제 녹음과 합성한 모델 발음을 구분해요. 마이크를 켜지 않고 녹음을 두 번 들을 수 있어요.</p>${audio("window")}
 <h2>단어와 인사</h2><p>Wikimedia Commons 녹음의 음량과 여백을 조절하고, 짧은 단어를 천천히 두 번 담았어요. 수정본에도 원본과 같은 이용 조건을 적용합니다.</p>${c.recording_groups.map((g) => `<div><b>${esc(g.author)} · ${link(g.license_url, g.license)}</b><p>${sourceFiles(g.files)}</p></div>`).join("")}
 <h2>기초 섬 글자</h2><p>글자 이름은 Wikimedia Commons 녹음을 mp3로 바꾼 것이에요. Twocs · Dvortygirl · Logictheo · Neskaya ${link("https://creativecommons.org/licenses/by-sa/3.0/", "CC BY-SA 3.0")} (바꾼 파일도 같은 조건), Xnux · Geoff Sebastian 퍼블릭 도메인. 글자 소리는 ${link("https://github.com/purplecomputerorg/openlettersounds", "openlettersounds")}의 합성 음성이에요 (CC0). ${link("https://github.com/MrHan897/winglish-flight/blob/gh-pages/cloud/static/audio/basic/CREDITS.md", "파일별 출처")}</p>
 <h2>문장 원본 MP3</h2><p>${link("https://www.manythings.org/tatoeba/", "48kbps MP3 Files of English Sentences from Tatoeba.org")} by Charles Kelly · ${link("https://creativecommons.org/licenses/by-nc-nd/3.0/", "CC BY-NC-ND 3.0")} · Tatoeba Project 문장 ${link("https://creativecommons.org/licenses/by/2.0/fr/", "CC BY 2.0 FR")}</p>
 <p>${sourceFiles(c.sentence_sources)}</p><p>${link("https://tatoeba.org/en/user/profile/rul", "rul (AKA Them)")} · ${link("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0")} · ToxicFriu 문장 CC BY 2.0 FR</p><p>${sourceFiles(c.rul_sources)}</p><a href="licenses/Pronunciation-recordings.txt">녹음 전체 출처</a>${btn("홈으로", "home")}`,
  );
}
const privacyVoice = `<h2>목소리 편지 · 선택 사항</h2><p>보호자가 켠 아이만 쓸 수 있고 처음에는 꺼져 있어요. 아이가 말하기를 누를 때만 마이크를 켜고, 끝나면 바로 꺼요. 보내지 않은 녹음은 기기 밖으로 나가지 않아요. 아이가 보내기를 누른 목소리만 서울 지역 서버에 보관하고, 보호자와 그 아이만 들을 수 있어요. 발음 점수를 매기거나 음성 분석 회사에 보내지 않아요.</p>
 <p>목소리는 7일이 지나면 들을 수 없고 서버에서 지워요. 아이마다 최근 20개까지만 두어요. 보호자는 하나씩 지울 수 있고, 기능을 끄면 그 아이의 목소리를 모두 지워요. 가족 기록을 삭제하면 목소리도 함께 지워요. 가족이 1주일 넘게 앱을 쓰지 않으면 서버가 쉴 수 있어요. 그동안에는 지우는 일도 멈추고, 서버가 다시 켜진 뒤에 지워요. 이름, 학교, 주소는 말하지 않도록 도와주세요.</p>`;
const privacyAsk = `<h2>직접 물어보기와 번역 · 선택 사항</h2><p>보호자가 켠 아이만 쓸 수 있고 처음에는 꺼져 있어요. 아이가 한국어로 쓴 짧은 글은 서울 지역 서버에 보관하고, 보호자와 그 아이만 볼 수 있어요. 기다리는 말은 30일이 지난 뒤 앱에서 무언가 저장할 때 지워요. 보호자가 알려 준 우리 가족 문장은 보호자가 지울 때까지 남고, 편지로 보낸 글은 최대 30일 남아요. 기능을 끄면 기다리는 말을 지워요.</p>
 <p>아이가 쓴 글은 저절로 밖으로 나가지 않아요. 보호자가 번역하기를 누른 글만 Microsoft Translator로 보내고, 일본이나 동남아시아에 있는 서버에서 처리해요. Microsoft는 번역하려고 보낸 글을 저장하지 않는다고 밝히고 있어요. 별명이나 학습 기록은 함께 보내지 않아요. 가족이 쓴 문장은 기기 안에 있는 목소리로만 읽어요. 이름, 학교, 주소는 보호자가 지운 뒤에 번역해 주세요.</p>`;
function privacy() {
  if (isDirect)
    return solo(
      "개인정보 안내",
      `<p>보호자 한 명과 별명 ‘하늘’·‘바다’로 이용하는 가족용 4-A입니다. 실제 이름, 학교, 이메일이나 연락처는 입력하지 마세요. 자유 채팅과 마이크를 사용하지 않아요.</p>
 <h2>보호자 기기에 보관해요</h2><p>비밀번호 확인값, 연결 정보, 동의 날짜, 학년대, 난이도, 관심사, 학습 진행, 채점 결과, 힌트와 복습 일정을 이 브라우저에 저장해요. 입력 중인 답은 아이 기기의 탭에 임시 보관하고 제출하면 보호자 기기에서 채점해요. 답안 원문은 기록하지 않아요.</p>
 <p>기기 저장소 자체는 암호화되지 않아요. 기기 잠금을 사용하고 다른 사람과 브라우저를 공유하지 마세요. 브라우저 데이터를 지우면 학습 기록과 연결 정보가 사라지고 복구할 수 없어요.</p>
 <h2>두 기기 연결</h2><p>GitHub Pages가 앱과 음원을 제공해요. GitHub는 IP 주소를 기록할 수 있어요. 번호를 만들거나 연결하면 PeerJS Cloud와 Google STUN이 접속 IP 및 연결 정보를 처리할 수 있어요. 가족끼리만 번호를 주고받고 두 화면의 그림을 확인해 주세요.</p>
 <p>학습 정보는 WebRTC의 암호화된 통신을 통해 가족 기기 간에 전달합니다. 네트워크에 따라 PeerJS의 중계 서버를 사용할 수 있어요. 공용 연결 서비스는 무료이며 연결이 지연되거나 중단될 수 있어요. 자동 클라우드 백업은 제공하지 않아요.</p>
 <h2>기한과 삭제</h2><p>번호는 5분간 한 번, 기기 연결은 최대 7일간 사용할 수 있어요. 편지 20개와 가족 활동은 최대 30일간 표시하며 다음 저장 시 정리해요. 보호자 화면에서 연결을 해제하거나 학습 설정에서 전체 기록을 삭제할 수 있어요. 아이 기기를 다른 사람에게 줄 때는 연결을 먼저 종료하세요.</p>
 <a href="PeerJS-LICENSE.txt" rel="noreferrer">PeerJS 이용 조건</a>${btn("홈으로", "home")}`,
    );

  return solo(
    "개인정보 안내",
    `<p>한 가족이 별명 ‘하늘’·‘바다’로 연습해요. 아이의 실제 이름, 이메일, 생년월일, 학교, 위치는 입력하지 마세요. 자유 채팅이나 자동 발음 평가는 없어요. 보호자가 켠 아이만 보호자에게 짧은 글로 물어볼 수 있어요.</p>
 <h2>사이트와 학습 기록</h2><p>GitHub Pages는 웹 화면과 음원 파일을 제공합니다. GitHub는 방문자의 IP를 기록할 수 있어요. 가족 기기 연결과 응답은 서울 지역 Supabase 프로젝트에서 처리해요. 서비스 운영을 위해 접속 정보가 처리될 수 있어요.</p>
 <p>비밀번호는 서버에서 확인용 값으로 변환해 저장해요. 앱은 비밀번호 원문을 학습 기록이나 기기 저장소에 보관하지 않아요. 보호자 전용 열쇠는 비상 복구와 가족 기록 삭제에 쓰며 별도의 암호화 보관함에 보관해요.</p><h2>복구 이메일 · 선택 사항</h2><p>주소를 등록하면 Supabase Auth가 보호자 이메일로 본인 확인 메일을 보내요. 앱 서버는 인증 계정 번호, 주소 확인값과 일부 가린 주소를 관리하고 아이에게는 보내지 않아요. 학습 설정에서 해제하거나 가족 기록을 지우면 연결된 인증 계정 삭제도 요청해요. 인증을 끝내지 않은 주소는 관리자가 Supabase Auth에서 별도로 삭제할 수 있어요.</p><h2>학습 정보</h2><p> 학습 기록에는 동의 날짜, 학년대, 난이도, 관심사, 학습 진행, 선택한 표현과 정답 여부, 힌트와 복습 일정을 저장해요. 제출한 단어는 채점에만 사용해요. 입력 중인 답은 이 브라우저 탭에만 남겨요. 가족 우체국에서 고른 문장의 횟수도 세어 성장 기록에 보여 줘요. 보호자 첫 화면의 놀이 제안은 학습 기록을 보고 보호자 기기 안에서 골라요. 따로 저장하거나 보내지 않아요.</p>
 ${privacyVoice}
 ${privacyAsk}
 <h2>연결과 삭제</h2><p>자동 로그인을 선택한 보호자와 연결한 아이 기기는 한 대씩 유지해요. 브라우저에 기기 확인용 키와 로그인 정보를 저장해요. 자동 로그인을 끄면 보호자는 현재 탭에서 최대 12시간 동안만 사용할 수 있어요. 보호자 시작 번호는 첫 등록에만, 아이 연결 번호는 5분 안에 한 번만 쓸 수 있어요. 가족 대화·카드는 최대 30일 동안 표시하고 이후 저장할 때 정리해요. 최근 편지 40개를 볼 수 있어요. 기기를 공유한다면 사용 후 로그아웃해 주세요. 보호자가 로그아웃해도 연결된 아이 기기는 계속 이용할 수 있어요.</p>
 <p>보호자는 연결 관리에서 아이 기기를 끊고, 학습 설정에서 학습 기록과 연결을 모두 삭제할 수 있어요. 다시 시작할 때 쓰는 보호자 열쇠는 프로젝트의 Vault에 유지해요. 기존 기기와 PC판의 데이터는 자동으로 옮기지 않아요.</p>${btn("홈으로", "home")}`,
  );
}

const basicPlace = () => '<div id="basic-island"></div>';
function render() {
  stop();
  late = false;
  closeRecorder();
  if (screen !== "mail") {
    forgetVoice();
    dropping = forgetting = "";
  }
  if (screen !== "mail" && !playing()) stopSpeaking();
  const route = (name, t) =>
    btn(t, name, "tab" + (screen === name ? " here" : ""));
  const member = s?.configured && s.role !== "waiting";
  const nav = island()
    ? `<nav>${btn("오늘 놀이", "home", "tab" + (screen === "mail" ? "" : " here"))}${route("mail", "가족 우체국")}</nav>`
    : member
    ? `<nav>${route("home", parent() ? "보호자 홈" : "오늘의 미션")}${parent() ? route("pair", "연결 관리") + route("growth", "성장 기록") : route("words", "단어 보관함") + route("exams", "주말 시험")}${route("mail", "가족 우체국")}${basicOn() ? "" : route("team", "함께 말하기")}</nav>`
    : "";
  topbar.innerHTML = `<div><button class="brand" data-go="home"><span class="toy toy-logo"></span>윙글리시</button><span class="edition">${isDirect ? "4-A" : "4-A 클라우드"}</span>${nav}${s ? btn(parent() ? "로그아웃" : "연결 종료", "leave", "quiet") : '<span class="badge">가족 영어</span>'}</div>`;
  const common = { privacy, sources };
  if (!isDirect && (!s || parent()))
    common.guardian =
      common.connectSent =
      common.connect =
      common.firstMail =
      common.registration =
        registrationPanel;
  let show = common[screen];
  if (
    !isDirect &&
    (!s || parent()) &&
    [
      "forgot",
      "emailConfirm",
      "recoveryConfirm",
      "firstMailConfirm",
      "resetPassword",
      "emailExpired",
    ].includes(screen)
  )
    show = emailFlow;
  if (screen === "leave" && s)
    show = () =>
      solo(
        parent() ? "로그아웃할까요?" : "연결을 종료할까요?",
        `<p>${parent() ? (isDirect ? "아이 기기의 학습도 멈춰요. 다음에는 이 기기에서 보호자 비밀번호로 다시 로그인하세요." : s.passwordSet ? "다음에는 보호자 비밀번호로 로그인하세요. 아이 기기는 계속 연결돼요." : "아직 비밀번호가 없어요. 로그아웃 전에 학습 설정에서 비밀번호를 만들면 다음에 바로 로그인할 수 있어요.") : "다시 들어올 때 보호자가 만든 번호가 필요해요."}</p>${act("네, 종료할게요", "signout")}${btn("취소", "home")}`,
      );
  if (typeof show !== "function") {
    if (!s) show = guest;
    else if (s.role === "waiting") show = pair;
    else if (!s.configured) show = setup;
    else if (island()) show = screen === "mail" ? mail : basicPlace;
    else
      show =
        {
          mail,
          // These need reading and writing, so a child on the basic island has none of them.
          ...(basicOn() ? {} : { words, team, story }),
          ...(parent()
            ? {
                growth,
                addKid,
                pair,
                revoke: pair,
                settings,
                basicRedo: isDirect ? settings : basicRedo,
                voiceOff: isDirect ? settings : voiceOff,
                askOff: isDirect ? settings : askOff,
                erase: settings,
                ...(!isDirect
                  ? {
                      passwordSettings,
                      emailSettings,
                      removeEmail: emailSettings,
                    }
                  : {}),
              }
            : { diagnosis, question, finish, interest, exams }),
        }[screen] || overview;
  }
  const switcher =
    member && parent() && s.kids?.length === 2
      ? `<div class="kid-switch" role="group" aria-label="아이 고르기">${s.kids
          .map(
            (c) =>
              `<button type="button" data-go="kid-${c.kid}" aria-pressed="${c.kid === s.kid}">${c.nickname} · ${bands[c.grade_band]}</button>`,
          )
          .join("")}</div>`
      : "";
  main.innerHTML = switcher + show();
  const place = main.querySelector("#basic-island");
  if (place) mountBasic(place, s, save);
  else leaveBasic();
  if (window === window.top && !playing())
    mountInstallCard(main, keepsAway({ signedIn: Boolean(s || token), screen }));
  phone?.finish();
  if (isDirect && parent()) {
    const label = main.querySelector("input[name=confirm]")?.parentElement;
    if (label) label.firstChild.nodeValue = "보호자 비밀번호";
    if (s.linked || s.until)
      main.insertAdjacentHTML(
        "afterbegin",
        '<p class="live">' +
          (s.reach === false
            ? "연결 서비스가 응답하지 않아요. 잠시 뒤 다시 확인해 주세요."
            : "아이와 연결하려면 이 화면을 켜 두세요. 잠금 화면에서는 연결이 멈출 수 있어요.") +
          "</p>",
      );
  }
  if (screen === "question" && s?.question && !s.question.feedback) {
    let draft;
    try {
      draft = JSON.parse(read(draftKey, tab));
    } catch {}
    if (draft && draft.id === qid())
      for (const el of main.querySelectorAll("[name=value]")) {
        if (el.type === "radio") el.checked = el.value === draft.value;
        else el.value = draft.value;
      }
  }
  put(progressKey, screen, tab);
}
const qid = () =>
  token.slice(0, 8) + "-" + s.question.id + "-" + s.question.position;
function nav(to) {
  if (
    ![
      "registration",
      "firstMail",
      "connect",
      "connectSent",
      "guardian",
    ].includes(to)
  ) {
    registrationCheck = null;
    serverProbe = null;
  }
  if (to === "home" && !s) resumeCheck = false;
  if (to !== "resetPassword") {
    resetTicket = "";
    initialPassword = requireInvite = false;
  }
  if (
    ![
      "emailConfirm",
      "recoveryConfirm",
      "firstMailConfirm",
      "connectSent",
    ].includes(to)
  )
    dispatch = null;
  warn();
  screen = to;
  render();
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
function clear() {
  s = null;
  token = "";
  code = "";
  finished = "";
  storyReply = "";
  selected = null;
  openPhrase = "";
  drafts = noDrafts();
  setKid(1);
  put(todayKey, "");
  put(tempKey, "", tab);
  put(draftKey, "", tab);
}
const errors = {
  passwordSave:
    "비밀번호가 서버에 저장됐는지 확인하지 못했어요. 다시 로그인해 확인하세요.",
  email: "보호자 이메일 주소를 확인해 주세요.",
  mailSave:
    "서버에 복구 이메일이 저장됐는지 다시 확인해 주세요. 기존 비밀번호는 그대로예요.",
  mailLookup:
    "이메일 인증 서비스의 응답을 받지 못했어요. 잠시 뒤 다시 확인해 주세요.",
  mailMismatch:
    "저장된 주소와 인증 정보가 일치하지 않아요. 보호자 비밀번호로 이메일을 다시 등록해 주세요.",
  emailLink: "인증 시간이 지났어요. 새 메일의 링크를 열어 주세요.",
  emailDevice:
    "아이 기기에서는 보호자 비밀번호를 바꿀 수 없어요. 보호자 기기에서 다시 요청해 주세요.",
  mailLimit:
    "메일 발송 횟수를 초과했어요. 1분 뒤 다시 시도하고, 2통을 받았다면 한 시간 뒤에 요청하세요.",
  mailAddress:
    "이 주소로 보낼 수 없어요. Supabase 프로젝트에 등록된 보호자 이메일을 사용해 주세요.",
  mailDelivery:
    "인증 메일을 보내지 못했어요. Supabase 계정 이메일과 발송 한도를 확인해 주세요.",
  mailCleanup:
    "앱에서 이메일을 해제했지만 인증 계정 삭제를 확인하지 못했어요. Supabase의 Authentication → Users에서 확인해 주세요.",
  offline:
    "보호자 화면이 열려 있는지 확인해 주세요. 같은 Wi-Fi에서 인터넷 연결과 번호를 확인하고 다시 시도해 주세요.",
  same: "이미 보호자용으로 설정한 브라우저예요. 아이 기기에서 같은 주소를 열어 주세요.",
  auth: "열쇠를 확인해 주세요. 연결이 만료됐다면 새로 연결해 주세요.",
  pair: "번호를 확인하고 보호자에게 새 번호를 요청해 주세요.",
  device:
    "기기 정보를 저장할 수 없어요. 일반 브라우저에서 사이트 저장을 허용한 뒤 다시 시도하세요.",
  activation:
    "시작 번호가 일치하지 않아요. 보호자 파일에서 다시 불러와 주세요. 다섯 번 틀리면 번호를 쓸 수 없어요.",
  credentials: "비밀번호를 확인해 주세요.",
  locked:
    "비밀번호를 여러 번 틀렸어요. 시간을 두고 다시 시도해 주세요. 틀릴수록 기다리는 시간이 길어져요. 이메일을 등록했다면 이메일로 새 비밀번호를 정할 수 있어요. 아이의 학습은 계속할 수 있어요.",
  weak: "시작 번호나 보호자 열쇠와 다른 비밀번호를 정해 주세요.",
  different: "현재 비밀번호와 다른 비밀번호를 정해 주세요.",
  clock: "기기 날짜와 시간을 자동으로 설정한 후 다시 시도해 주세요.",
  server: "가족 서버와 연결할 수 없어요. 잠시 후 다시 확인해 주세요.",
  invalid:
    "지금은 진행할 수 없어요. 입력 내용과 평일·주말 일정을 확인해 주세요.",
  words: "긴 숫자나 주소는 빼고 짧게 써 주세요.",
  askFull: "엄마 아빠가 먼저 볼 때까지 기다려 주세요.",
  phraseFull: "우리 가족 문장 30개가 찼어요. 안 쓰는 문장을 지워 주세요.",
  translateLimit: "오늘은 번역을 다 썼어요. 영어를 직접 써도 돼요.",
  retry: "천천히 다시 읽고 다른 문장을 골라 보세요.",
  stale:
    "다른 화면에서 기록이 바뀌었어요. 최신 기록을 불러왔어요. 다시 눌러 주세요.",
};
async function api(input) {
  if (isDirect) return directMode.direct(input);
  const { kid: picked, ...rest } = input;
  input = asking({ kid: picked }, s, kid) === 2 ? { ...rest, kid: 2 } : rest;
  try {
    if (input.op === "join" || input.op === "login") {
      const storage =
        input.op === "login" && !input.remember ? sessionStorage : localStorage;
      storage.setItem(space + ".probe", "1");
      storage.removeItem(space + ".probe");
    }
    let timeout;
    try {
      input = await Promise.race([
        import("./device.js").then((device) => device.signed(input)),
        new Promise((_, reject) => {
          timeout = setTimeout(() => reject(Error("device")), 8000);
        }),
      ]);
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return { error: "device" };
  }
  // Recordings are large, so they go to their own address and may take longer.
  const url = endpoint + (input.voice ? "/voice" : "");
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), input.voice || input.op === "hear" ? 30000 : 15000);
  try {
    const response = await fetch(
      cloudHost ? url + "?forceFunctionRegion=ap-northeast-2" : url,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        body: JSON.stringify(input),
        signal: controller.signal,
      },
    );
    const body = await response.json();
    return body.role ||
      body.error ||
      body.exit ||
      body.loginRequired ||
      body.mailRequested ||
      body.resetTicket ||
      body.emailVerified
      ? body
      : { error: "server" };
  } catch {
    return { error: "server" };
  } finally {
    clearTimeout(timer);
  }
}
async function send(op, data = {}, silent = false, firstGrade = null) {
  if (busy || (silent && polling)) return;
  if (silent) polling = true;
  else {
    busy = true;
    main.setAttribute("aria-busy", "true");
    warn();
  }
  const old = s,
    stamp = token;
  let result;
  try {
    result = await api({ token, version: s?.version, ...data, op });
    if (silent && (busy || stamp !== token || old !== s)) return;
    // The remembered second child is gone: fall back to the first one.
    if (result.error === "invalid" && ["read", "login"].includes(op) && asking(data, s, kid) === 2) {
      setKid(1);
      busy = polling = false;
      return await send(op, { ...data, kid: 1 }, silent, firstGrade);
    }
    if (result.role === "parent" && result.kid) setKid(result.kid);
    if (result.error) {
      const form = main.querySelector(`form[data-op="${op}"]`);
      const fields = form?.elements;
      if (
        result.error === "mailMismatch" &&
        (data.setupEmail || data.resetAfterBind)
      )
        return warn("첫 설정 메일을 처음 요청한 이메일 주소를 확인해 주세요.");
      if (
        ["changePassword", "bindEmail", "removeEmail", "sendReset"].includes(
          op,
        ) &&
        result.version &&
        s
      )
        s.version = result.version;
      if (result.error === "emailLink" && op === "login")
        return nav("emailExpired");
      if (["weak", "different"].includes(result.error))
        return inputAlert(fields?.newPassword, errors[result.error]);
      if (["credentials", "locked"].includes(result.error))
        return inputAlert(
          fields?.currentPassword || fields?.password,
          errors[result.error],
        );
      if (result.error === "activation" && fields?.token)
        return inputAlert(fields.token, errors.activation);
      if (
        result.error === "auth" &&
        (op === "beginEnrollment" || initialPassword || data.activate)
      )
        return inputAlert(
          fields?.token,
          "시작 번호를 사용할 수 없어요. 이미 등록했다면 비밀번호 찾기를 이용하세요.",
        );
      if (isDirect && result.error === "offline" && s && !parent()) {
        if (op === "signout") {
          clear();
          nav("home");
          return;
        }
        warn(errors.offline);
        return;
      }
      if (result.error === "auth" && op !== "login" && op !== "erase") {
        clear();
        nav("home");
      } else if (result.error === "stale") {
        const fresh = await api({ token, op: "read" });
        if (fresh.role) {
          s = fresh;
          drafts = forKid(drafts, old, s);
          if (!silent && !data.rebased && replay(op, old, fresh)) {
            busy = false;
            return await send(op, { ...data, rebased: true });
          }
          // Keep a recording that can still be sent.
          if (recording() && replay(op, old, fresh)) late = true;
          else render();
        }
      } else if (!s && token) {
        main.innerHTML = solo(
          "가족 기록을 열 수 없어요",
          btn("다시 연결", "refresh", "primary") +
            btn("이 기기에서 나가기", "exit"),
        );
      }
      // The guardian turned asking off or removed the sentence a moment ago.
      const goneNow =
        result.error === "invalid" &&
        ((op === "translate" && noEnglish) ||
          (op === "ask" && !s?.ask?.on && "보호자가 물어보기를 껐어요.") ||
          (data.phrase &&
            !s?.phrases?.some((p) => p.id === data.phrase) &&
            "보호자가 지운 문장이에요. 다른 문장을 골라 주세요."));
      if (goneNow && op !== "translate" && !recording()) render();
      if (silent) near = "";
      if (
        op === "setup" &&
        parent() &&
        !s.configured &&
        screen === "resetPassword"
      ) {
        nav("home");
        const choice = main.querySelector('form[data-op="setup"]')?.elements
          .grade;
        if (choice) choice.value = data.grade;
      }
      warn(
        isDirect && result.error === "auth"
          ? "비밀번호와 기기 연결을 확인해 주세요."
          : !isDirect &&
              result.error === "auth" &&
              !["login", "erase"].includes(op)
            ? "이 기기의 연결이 종료됐어요. 보호자는 비밀번호로 로그인하고 아이는 새 번호로 연결해 주세요."
            : goneNow || errors[result.error] || errors.server,
      );
      return;
    }
    if (["bindEmail", "beginEnrollment", "sendReset"].includes(op)) {
      if (!result.dispatch?.reference || !result.dispatch.acceptedAt)
        return warn(
          "메일 접수 여부를 확인하지 못했어요. 잠시 뒤 다시 확인해 주세요.",
        );
      dispatch = {
        ...result.dispatch,
        gmail: /@gmail\.com$/i.test(
          (data.email || s?.recoveryEmail || "").trim(),
        ),
      };
    }
    if (result.mailRequested) {
      if (op === "sendReset" && s) s.version = result.version;
      return nav(
        op === "beginEnrollment" ? "firstMailConfirm" : "recoveryConfirm",
      );
    }
    if (result.exit) {
      clear();
      nav("home");
      if (result.mailCleanupFailed) warn(errors.mailCleanup);
      return;
    }
    if (result.token) {
      token = result.token;
      const temporary =
        !isDirect && result.role === "parent" && !result.remembered;
      put(temporary ? tempKey : todayKey, token, temporary ? tab : undefined);
      if (temporary) put(todayKey, "");
      if (!isDirect && !temporary) {
        put(tempKey, "", tab);
        navigator.storage?.persist?.().catch(() => {});
      }
      delete result.token;
    }
    if (result.code) code = result.code;
    if (!result.until || result.pictures) code = "";
    s = result;
    drafts = forKid(drafts, old, s);
    if (!silent) {
      accepted++;
      near = "";
    }
    // The answer goes into one field. Nothing else on the screen changes.
    if (op === "translate") return;
    // A single submit after the email callback. Keep the grade and the
    // guardian's consent out of the login payload. Re-read the signed session
    // before creating a child profile; never replay a password or email.
    if (
      firstGrade &&
      op === "login" &&
      initialPassword &&
      data.method === "email"
    ) {
      resetTicket = "";
      initialPassword = requireInvite = resumeCheck = false;
      main.textContent = "서울 서버에서 저장을 확인하고 있어요.";
      const fresh = await api({ op: "read", token, checkRegistration: true });
      if (
        !result.passwordSavedAt ||
        fresh.role !== "parent" ||
        !fresh.passwordSet ||
        !fresh.checkedAt ||
        fresh.recoveryStatus !== "verified" ||
        !fresh.recoveryReceipt ||
        fresh.recoveryReceipt !== result.recoveryReceipt
      ) {
        registrationCheck = { error: "passwordSave" };
        return nav("registration");
      }
      s = fresh;
      if (fresh.configured) return nav("home");
      main.textContent = "아이 학년대를 저장하고 있어요.";
      busy = false;
      return await send("setup", { grade: firstGrade, consent: true });
    }
    if (op === "login" && data.setupEmail) {
      // The session was just issued. Read it back from storage on the service
      // before submitting a separate authenticated mail request.
      const fresh = await api({ op: "read", token, checkRegistration: true });
      if (
        !result.passwordSavedAt ||
        fresh.role !== "parent" ||
        !fresh.passwordSet ||
        !fresh.setupRecoveryPending ||
        !fresh.checkedAt
      ) {
        registrationCheck = { error: "passwordSave" };
        return nav("connect");
      }
      s = registrationCheck = fresh;
      resumeCheck = false;
      nav("connect");
      busy = false;
      return await send("bindEmail", {
        email: data.setupEmail,
        currentPassword: data.newPassword,
        resetAfterBind: true,
      });
    }
    if (op === "bindEmail" && data.resetAfterBind) return nav("connectSent");
    if (op === "login" && s.setupRecoveryPending) {
      busy = false;
      return await inspectRegistration(false, true);
    }
    if (
      resumeCheck &&
      parent() &&
      s.configured &&
      ["login", "setup"].includes(op)
    ) {
      busy = false;
      return await inspectRegistration();
    }
    if (
      screen === "emailConfirm" &&
      op === "read" &&
      parent() &&
      s.emailBinding === "expired"
    )
      return nav("emailExpired");
    if (
      screen === "emailConfirm" &&
      op === "read" &&
      parent() &&
      !s.emailBinding
    ) {
      nav("settings");
      if (
        old?.bindingReceipt &&
        s.recoveryReceipt === old.bindingReceipt &&
        s.recoveryEmail
      )
        warn("복구 이메일 등록을 마쳤어요.");
      else if (old?.bindingReceipt) warn(errors.mailSave);
      return;
    }
    if (silent) {
      if ([errors.offline, errors.server].includes(notice.textContent)) warn();
      if (
        old?.version === s.version &&
        old?.reach === s.reach &&
        old?.role === s.role &&
        old?.today === s.today &&
        old?.linked === s.linked &&
        old?.until === s.until
      )
        return;
      // News for the family must not interrupt a question.
      if (playing() && island() && old?.basic?.placed === s.basic.placed) return;
      if (recording() && old?.role === s.role && old?.today === s.today) {
        late = true;
        return;
      }
      if (old?.role !== s.role) return nav("home");
      if (old?.today !== s.today) return nav("home");
      if (
        ["pair", "team", "home", "growth"].includes(screen) ||
        (screen === "mail" &&
          !main.querySelector("input:checked,input:focus")) ||
        s.role === "waiting"
      )
        render();
      else warn("새 소식이 있어요. 메뉴를 다시 누르면 확인할 수 있어요.");
      return;
    }
    if (["answer", "next"].includes(op)) put(draftKey, "", tab);
    if (s.finished) {
      finished = s.finished;
      nav("finish");
      return;
    }
    if (op === "interest") {
      busy = false;
      return await send("start", { kind: "mission" });
    }
    if (op === "say") {
      storyReply = selected;
      selected = null;
    }
    if (op === "story") selected = null;
    if (op === "card") {
      chosen = null;
      openPhrase = "";
    }
    sent(drafts, op, data);
    if (op === "dropPhrase") openPhrase = forgetting = "";
    if (["voiceSet", "dropVoice"].includes(op)) forgetVoice();
    if (op === "dropVoice") dropping = "";
    const dest = {
      setup: "home",
      addKid: "home",
      login: "home",
      join: "home",
      invite: "pair",
      confirm: "home",
      revoke: "home",
      skip: "interest",
      start: "question",
      answer: "question",
      next: "question",
      hint: "question",
      quiz: "mail",
      settings: "home",
      basicSet: "home",
      changePassword: "settings",
      voiceSet: "settings",
      askSet: "settings",
      bindEmail: "emailConfirm",
      removeEmail: "settings",
    };
    const resumeHome =
      op === "read" &&
      (["login", "recover", "enroll"].includes(screen) ||
        (screen === "finish" && !finished));
    nav(dest[op] || (resumeHome ? "home" : screen));
    if (
      op === "setup" &&
      !isDirect &&
      parent() &&
      s.configured &&
      s.passwordSet &&
      s.recoveryEmail
    )
      warn("비밀번호와 복구 이메일, 학년대를 서울 서버에 저장했어요.");
    if (op === "removeEmail")
      warn(
        result.mailCleanupFailed
          ? errors.mailCleanup
          : "복구 이메일을 해제했어요.",
      );
    if (op === "changePassword") warn("새 비밀번호를 저장했어요.");
    if (op === "login" && data.newPassword)
      warn("비밀번호를 저장했어요. 다음부터 비밀번호로 로그인하세요.");
    if (op === "confirm")
      warn(
        isDirect
          ? "아이 기기와 연결됐어요."
          : s.childPersistent
            ? "연결됐어요. 이제 화면을 꺼도 돼요. 아이는 같은 기기에서 계속 공부할 수 있어요."
            : "아이 기기에서 새로고침하면 연결이 계속 유지돼요.",
      );
    if (op === "send") warn("아이의 연습 목록에 담았어요.");
    if (op === "card") warn(data.voice ? "목소리 편지를 보냈어요." : "편지를 보냈어요.");
    if (op === "ask") warn("물어봤어요. 엄마 아빠가 알려 주면 ‘우리 가족 문장’에 나와요.");
    if (op === "teach") warn(data.send ? "보냈어요. ‘우리 가족 문장’에도 담았어요." : "아이에게 알려 줬어요.");
    if (op === "dropPhrase") warn("문장을 지웠어요.");
    if (op === "askSet")
      warn(s.ask.on ? "직접 물어보기를 켰어요. 아이 화면의 가족 우체국에 물어보는 칸이 생겨요." : "직접 물어보기를 끄고 기다리는 말을 지웠어요.");
    if (op === "sayAloud") warn("목소리를 보냈어요. 이제 ‘말해 봤어요’를 눌러요.");
    if (op === "voiceSet")
      warn(s.voice.on ? "목소리 편지를 켰어요. 아이 화면의 가족 우체국에 말하기 버튼이 생겨요." : "목소리 편지를 끄고 보관한 목소리를 모두 지웠어요.");
    if (op === "dropVoice") warn("목소리를 지웠어요.");
    if (op === "assign") warn("복습을 보냈어요.");
    if (op === "practice") warn("답을 보냈어요.");
  } finally {
    if (silent) polling = false;
    else {
      busy = false;
      main.setAttribute("aria-busy", "false");
    }
  }
}
const koreanRule = "한국어로 40자까지 써 주세요. 그림 글자, 긴 숫자, 인터넷 주소는 쓸 수 없어요.";
const noEnglish = "지금은 번역할 수 없어요. 영어를 직접 써도 돼요.";
// Keep what is typed at one desk, so that drawing the screen again loses nothing.
function readLine(form) {
  const { ko, en } = form.elements;
  return (form.dataset.line = typeLine(drafts, form.dataset.line, ko.value, en.value));
}
function showLine(form) {
  const line = drafts.lines[form.dataset.line],
    empty = !clean(line.en);
  form.querySelector("[data-changed]").hidden = !outdated(line);
  form.querySelector(".primary").disabled = empty;
  const listen = form.querySelector("[data-say]");
  listen.disabled = empty;
  listen.dataset.say = line.en;
}
// The only place where a sentence is sent out to be translated.
async function translate(form) {
  const id = readLine(form);
  const { ko: text, en } = drafts.lines[id];
  const ko = clean(text);
  near = lineAt(id);
  if (!koOk(ko)) return warn(koreanRule);
  const asked = save("translate", { ko });
  warn("번역하고 있어요.");
  if (!(await asked)) return;
  const { english } = s;
  delete s.english;
  const how = applyEnglish(drafts, id, { ko, en }, english);
  if (how === "gone") return;
  near = lineAt(id);
  // Drawing the screen would take the cursor from someone writing at another desk.
  const writing = typingElsewhere();
  if (!writing) render();
  const desk = main.querySelector(near);
  if (how === "ok" && desk) {
    desk.elements.en.value = english;
    showLine(desk);
  }
  warn(how === "none" ? noEnglish : how === "changed" ? "그사이 글이 바뀌었어요. 번역하기를 다시 눌러 주세요." : "");
  if (writing || !desk) return;
  desk.elements.en.focus({ preventScroll: true });
  desk.elements.en.scrollIntoView({ block: "center" });
}
document.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button || busy) return;
  if (button.hasAttribute("data-echo-toggle")) echo = !echo;
  const { go, op, payload } = button.dataset;
  if (go === "readInvite") return main.querySelector("#invite-file")?.click();
  if (op) return send(op, JSON.parse(payload));
  if (!go) return;
  if (go === "exit") {
    clear();
    return nav("home");
  }
  if (!isDirect && (go === "guardian" || (go === "login" && !s)))
    return inspectRegistration(false, false, true);
  if (go === "inspect") return inspectRegistration();
  if (go === "copyReceipt") return copyReceipt(button);
  if (go === "recheckPhone") return recheckPhone(button);
  if (go === "connect") return inspectRegistration(false, true);
  if (go === "firstMail") return inspectRegistration(true);
  if (go === "kid-1" || go === "kid-2") {
    const next = Number(go.slice(4));
    if (next === s.kid) return;
    // The screen changes only once the server has answered for the other child.
    return send("read", { kid: next }).then(() => {
      if (s?.kid !== next) return;
      code = finished = storyReply = openPhrase = "";
      selected = null;
      nav("home");
    });
  }
  if (go === "refresh") return send("read");
  if (go.startsWith("hear-")) {
    const id = go.slice(5);
    // Listening changes nothing, so the screen stays as it is.
    return playVoice(
      id,
      async () => {
        const result = await api({ token, op: "hear", id });
        // Refused means the letter no longer has a recording.
        return result.error === "invalid" ? null : result.audio;
      },
      (text) => {
        const place = main.querySelector(`[data-letter="${CSS.escape(id)}"] .audio-status`);
        if (place) place.textContent = text;
      },
    );
  }
  if (go.startsWith("drop-")) {
    dropping = go.slice(5);
    const place = button.closest("[data-letter]").dataset.letter;
    render();
    return main.querySelector(`[data-letter="${CSS.escape(place)}"] ${dropping ? "[data-op=dropVoice]" : "[data-go^=drop-]"}`)?.focus({ preventScroll: true });
  }
  if (go === "record") {
    const { sentence, op, what } = JSON.parse(button.dataset.record);
    return openRecorder(button.previousElementSibling, {
      sentence,
      own: Boolean(what.phrase),
      closed: () => late && render(),
      send:
        op &&
        (async (voice, id) => {
          const sent = await save(op, { id, voice, ...what });
          const gone = what.phrase && !s?.phrases?.some((p) => p.id === what.phrase);
          if (!sent && s && (gone || !voiceOn())) {
            render();
            if (!voiceOn()) warn("보호자가 목소리 편지를 껐어요. 글로는 보낼 수 있어요.");
          }
          return sent;
        }),
    });
  }
  if (go === "ownLine") {
    delete drafts.lines[drafts.ownId];
    drafts.ownId = drafts.ownId ? "" : crypto.randomUUID();
    render();
    return main.querySelector(`[data-line="${drafts.ownId}"] [name=ko]`)?.focus();
  }
  if (go === "translate") return translate(button.form);
  if (go.startsWith("forget-")) {
    forgetting = go.slice(7);
    render();
    return main.querySelector("#chosen")?.focus({ preventScroll: true });
  }
  if (go.startsWith("phrase-") || go === "allPhrases") {
    forgetting = "";
    if (go === "allPhrases") allPhrases = true;
    openPhrase = go === "allPhrases" || go.slice(7) === openPhrase ? "" : go.slice(7);
    chosen = null;
    letterId = crypto.randomUUID();
    render();
    const next = main.querySelector(openPhrase ? "#chosen" : "#phrases");
    next.focus({ preventScroll: true });
    return next.scrollIntoView({ block: "nearest" });
  }
  if (go.startsWith("about-") || go.startsWith("choose-") || go === "allSentences") {
    openPhrase = "";
    if (go === "allSentences") allSentences = true;
    else if (go.startsWith("about-")) {
      about = go.slice(6);
      chosen = null;
      allSentences = false;
    } else {
      chosen = go.slice(7);
      // One number per choice: pressing again after a lost reply is still one letter.
      letterId = crypto.randomUUID();
      about = Object.keys(situations).find((name) => situations[name][s.role].includes(chosen));
    }
    render();
    const next = main.querySelector(chosen ? "#chosen" : "#sentences");
    next.focus({ preventScroll: true });
    return next.scrollIntoView({ block: "nearest" });
  }
  if (go === "newPair") return send("invite");
  if (go === "start") {
    if (!s.child.diagnosed) return nav("diagnosis");
    if (!s.child.interest) return nav("interest");
    return send("start", { kind: "mission" });
  }
  if (go === "continueStory" || go === "story") {
    storyReply = "";
    selected = null;
    return nav("story");
  }
  if (go.startsWith("pick-") || go.startsWith("review-")) {
    selected = go.split("-")[1];
    review = go.startsWith("review-");
    answerTiles = [];
    hinted = false;
    return nav("story");
  }
  if (go.startsWith("tile-")) {
    answerTiles.push(Number(go.split("-")[1]));
    if (
      answerTiles.length === lib.story[selected].chunks.length &&
      answerTiles.some((i, n) => i !== n)
    ) {
      hinted = true;
      answerTiles = [];
    }
    return render();
  }
  if (go === "help") {
    hinted = true;
    return render();
  }
  if (go === "reset") {
    answerTiles = [];
    return render();
  }
  nav(go);
  if (["growth", "mail", "team", "pair", "home"].includes(go)) poll();
});
// Required fields and malformed email addresses can stop a submit event
// before it reaches our handler. Explain just the first invalid field.
main.addEventListener(
  "invalid",
  (e) => {
    if (isDirect) return;
    if (document.getElementById("input-alert")) return e.preventDefault();
    const field = e.target;
    let message;
    if (field.id === "invite-number") message = inviteMessage;
    else if (field.name === "email") message = errors.email;
    else if (field.name === "repeat")
      message = field.value
        ? mismatchMessage
        : "새 비밀번호를 한 번 더 입력해 주세요.";
    else if (field.name === "currentPassword" && !field.value)
      message = "현재 비밀번호를 입력해 주세요.";
    else if (
      ["password", "newPassword", "currentPassword"].includes(field.name)
    )
      message = lengthError(field.value);
    if (!message) return;
    e.preventDefault();
    inputAlert(field, message);
  },
  true,
);
document.addEventListener("submit", (e) => {
  e.preventDefault();
  if (busy) return;
  const op = e.target.dataset.op;
  const fd = new FormData(e.target);
  const data = Object.fromEntries(fd);
  const fields = e.target.elements;
  if (
    !isDirect &&
    ["connect", "connectSent"].includes(screen) &&
    op === "bindEmail"
  )
    data.resetAfterBind = true;
  if (op === "login" && isDirect) {
    data.token = data.token.trim();
    if (fd.has("repeat")) {
      if (data.token !== data.repeat || data.token.length < 8)
        return warn("8자 이상으로 두 비밀번호를 똑같이 입력하세요.");
      data.enroll = true;
      delete data.repeat;
    }
  }
  if (
    !isDirect &&
    (op === "beginEnrollment" ||
      (op === "login" &&
        (screen === "enroll" || screen === "connect" || requireInvite)))
  ) {
    warn();
    if (!checkInvite(fields.token, true))
      return inputAlert(fields.token, inviteMessage);
    data.token = startDigits(data.token);
  }
  if (!isDirect && op === "login") {
    data.remember = fd.has("remember");
    if (screen === "resetPassword" && resetTicket) {
      data.method = "email";
      data.resetTicket = resetTicket;
    } else if (screen === "enroll" || screen === "connect") {
      data.activate = true;
      if (screen === "connect") {
        data.setupEmail = data.email;
        delete data.email;
      }
    } else if (screen === "recover") data.token = data.token.trim();
    else data.method = "password";
  }
  if (!isDirect && (fd.has("password") || fd.has("currentPassword"))) {
    const field = fields.password || fields.currentPassword;
    const error = lengthError(field.value);
    if (error) return inputAlert(field, error);
  }
  if (!isDirect && fd.has("newPassword")) {
    const error = newPasswordError(data.newPassword);
    if (error) return inputAlert(fields.newPassword, error);
    if (
      data.currentPassword?.normalize("NFC") ===
      data.newPassword.normalize("NFC")
    )
      return inputAlert(fields.newPassword, errors.different);
    if (
      fields.token?.id === "invite-number" &&
      startDigits(data.newPassword) === data.token
    )
      return inputAlert(fields.newPassword, errors.weak);
    if (data.newPassword !== data.repeat)
      return inputAlert(fields.repeat, mismatchMessage);
    delete data.repeat;
  }
  if (op === "erase") data.confirm = data.confirm.trim();
  if (op === "setup" || op === "addKid") data.consent = fd.has("consent");
  if (op === "addKid") data.basic = fd.has("basic");
  if (op === "ask") {
    near = '[data-op="ask"]';
    if (!koOk(clean(data.ko))) return warn(koreanRule);
    if (data.ko !== drafts.ask) typeAsk(drafts, data.ko);
    Object.assign(data, askData(drafts));
  }
  if (op === "teach") {
    const id = readLine(e.target),
      line = drafts.lines[id];
    near = lineAt(id);
    if (!koOk(clean(line.ko))) return warn(koreanRule);
    if (!enOk(clean(line.en))) return warn("영어로 80자까지 써 주세요. 그림 글자, 긴 숫자, 인터넷 주소는 쓸 수 없어요.");
    if (outdated(line)) {
      line.translated = clean(line.ko);
      showLine(e.target);
      return warn("한국어가 바뀌었어요. 영어가 맞으면 한 번 더 눌러 주세요.");
    }
    Object.assign(data, teachData(drafts, id));
  }
  if (["voiceSet", "askSet"].includes(op)) Object.assign(data, { on: true, consent: fd.has("consent") });
  if (op === "basicSet") {
    data.on = fd.has("on");
    // Unchanged on this form means leave it: the child may have moved up since it was opened.
    if (!fields.level || fields.level.selectedOptions[0].defaultSelected) delete data.level;
    else data.level = Number(data.level);
  }
  if (op === "join") data.code = data.code.replace(/\s+/g, "");
  if (op === "assign") {
    data.words = fd.getAll("words");
    if (data.words.length < 1 || data.words.length > 3)
      return warn("단어를 1~3개 선택해 주세요.");
  }
  if (op === "answer" && !data.value?.trim())
    return warn("답을 쓰거나 선택해 주세요.");
  if (op === "login" && data.method === "email" && initialPassword) {
    if (!fd.has("consent") || !Object.hasOwn(bands, data.grade)) return;
    const grade = data.grade;
    delete data.grade;
    delete data.consent;
    return send(op, data, false, grade);
  }
  send(op, data);
});
main.addEventListener("change", (e) => {
  if (e.target.id === "invite-file") readInviteFile(e.target);
});
main.addEventListener("input", (e) => {
  if (e.target.dataset.draft === "line") {
    readLine(e.target.form);
    showLine(e.target.form);
  }
  if (e.target.dataset.draft === "ask") {
    typeAsk(drafts, e.target.value);
    main.querySelector("[data-count]").textContent = [...e.target.value].length + "/40";
  }
  if (e.target.id === "invite-number") {
    warn();
    checkInvite(e.target);
  }
  if (screen === "question" && s?.question && e.target.name === "value")
    put(draftKey, JSON.stringify({ id: qid(), value: e.target.value }), tab);
});
function poll() {
  if (s && token && !document.hidden && !busy) send("read", {}, true);
}
// Only a visible, active screen needs to poll. Reading an idle dashboard
// does not require keeping a family server or another device awake.
let lastInteraction = Date.now(),
  lastCheck = 0;
for (const action of ["pointerdown", "keydown", "visibilitychange"])
  document.addEventListener(action, () => {
    lastInteraction = Date.now();
  });
setInterval(() => {
  const waiting = s?.role === "waiting" || (screen === "pair" && s?.until);
  if (
    !waiting &&
    !["team", "mail", "home", "growth", "pair", "emailConfirm"].includes(screen)
  )
    return;
  if (!isDirect) {
    if (document.hidden || !token || !s) return;
    const now = Date.now();
    if (!waiting && now - lastInteraction > 5 * 60000) return;
    const slow = !waiting && !["team", "mail"].includes(screen);
    if (slow && now - lastCheck < 30000) return;
    lastCheck = now;
  }
  poll();
}, 3200);
window.addEventListener("online", () => {
  recoveryCount++;
  resumeGuardian();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) resumeGuardian();
});
window.addEventListener("pageshow", (e) => {
  if (!e.persisted) return;
  if (
    !s &&
    !token &&
    !read(todayKey) &&
    !read(tempKey, tab) &&
    ["connect", "guardian", "firstMail"].includes(screen) &&
    !isDirect
  )
    return resumeGuardian();
  location.reload();
});
window.addEventListener("storage", (e) => {
  if (e.key === todayKey && e.newValue !== token) {
    put(tempKey, "", tab);
    location.reload();
  }
});
window.addEventListener("winglish:ended", () => {
  clear();
  nav("home");
  warn("보호자와의 연결이 종료됐어요.");
});
// The parent may read mail on another phone or in an in-app browser.
// A stale remembered login must not prevent a valid email from opening.
async function openEmailReturn(authCode) {
  function retry(reason) {
    main.innerHTML = solo(
      "이메일을 확인하지 못했어요",
      "<p>" +
        esc(errors[reason] || errors.server) +
        "</p>" +
        '<button type="button" class="primary">다시 시도</button>' +
        btn("처음으로", "home", "quiet"),
    );
    main
      .querySelector("button")
      .addEventListener("click", () => openEmailReturn(authCode), {
        once: true,
      });
  }
  busy = true;
  main.setAttribute("aria-busy", "true");
  main.textContent = "보호자 이메일을 확인하고 있어요.";
  try {
    if (token) {
      const current = await api({ token, op: "read" });
      if (current.role) s = current;
      else if (current.error === "auth") clear();
      else return retry(current.error);
      if (s && !parent()) {
        nav("home");
        warn(errors.emailDevice);
        return;
      }
    }
    if (!authCode) return nav("emailExpired");
    const result = await api({ op: "checkEmail", authCode, token: "" });
    if (result.resetTicket) {
      resetTicket = result.resetTicket;
      initialPassword = result.enrollment === true;
      requireInvite = initialPassword && result.requireInvite === true;
      return nav("resetPassword");
    }
    if (
      result.error === "mailSave" ||
      (result.emailVerified && !result.emailReceipt)
    ) {
      registrationCheck = { error: "mailSave" };
      return nav("registration");
    }
    if (result.emailVerified) {
      if (parent()) {
        const fresh = await api({ token, op: "read" });
        if (fresh.role) s = fresh;
        if (
          fresh.role !== "parent" ||
          !fresh.recoveryEmail ||
          fresh.recoveryReceipt !== result.emailReceipt
        ) {
          registrationCheck = { error: "mailSave" };
          return nav("registration");
        }
      }
      nav(parent() ? "settings" : "login");
      warn(
        result.mailCleanupFailed
          ? errors.mailCleanup
          : "복구 이메일 등록을 마쳤어요.",
      );
      return;
    }
    if (["server", "clock", "device", "stale"].includes(result.error))
      return retry(result.error);
    nav("emailExpired");
    if (result.error !== "emailLink")
      warn(errors[result.error] || errors.server);
  } finally {
    busy = false;
    main.setAttribute("aria-busy", "false");
  }
}
function startApp() {
  if (window !== window.top) {
    main.innerHTML = solo(
      "보호자 브라우저에서 열기",
      "<p>이 미리보기에서는 로그인이나 비밀번호 저장을 할 수 없어요. Safari 또는 Chrome에서 열어 주세요.</p>" +
        '<a target="_blank" rel="noopener noreferrer" href="' +
        esc(location.href) +
        '">새 창에서 열기</a>',
    );
    return;
  }
  if (!isDirect) {
    const authCode = takeEmailReturn();
    if (authCode !== null) return openEmailReturn(authCode);
    const mode = new URL(location.href).searchParams.get("guardian");
    if (
      mode === "connect" ||
      (!mode && ["connect", "connectSent"].includes(screen) && !phone?.phone)
    ) {
      history.replaceState(null, "", location.pathname);
      return inspectRegistration(false, true);
    }
    if (
      phone?.phone ||
      location.pathname.endsWith("/phone.html") ||
      (!mode && screen === "guardian")
    ) {
      history.replaceState(null, "", location.pathname);
      return inspectRegistration(false, false, true);
    }
    const first =
      mode === "mail" ||
      (!mode && ["firstMail", "firstMailConfirm"].includes(screen));
    if (
      first ||
      mode === "check" ||
      screen === "registration" ||
      (token && ["recoveryConfirm", "emailConfirm"].includes(screen))
    ) {
      history.replaceState(null, "", location.pathname);
      return inspectRegistration(first);
    }
  }
  if (token) return send("read");
  if (!isDirect && ["recoveryConfirm", "emailConfirm"].includes(screen))
    return nav("forgot");
  nav("home");
}
if (isDirect) {
  import("./direct.js")
    .then((module) => {
      directMode = module;
      startApp();
    })
    .catch(() => {
      main.textContent = "가족 연결을 불러오지 못했어요. 새로고침해 주세요.";
    });
} else startApp();
