// Home-screen card shown before login. An iOS home-screen app keeps its own storage and mail
// links open in Safari: a first sign-up finishes there, a child device installs before connecting.
const KEY = "winglish-install-later";
const title = "윙글리시를 홈 화면에 두세요";

// Leaving for the new icon here would lose the sign-in or the one-time mail step.
const mailSteps = ["connectSent", "emailConfirm", "recoveryConfirm", "firstMailConfirm", "resetPassword"];
export const keepsAway = ({ signedIn, screen }) => signedIn || mailSteps.includes(screen);

export function platform({ ua, touch, standalone }) {
  if (standalone) return "installed";
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && touch > 1);
  const embedded = /KAKAOTALK|FBAN|FBAV|Instagram|Line\/|NAVER\(|; wv\)|GSA\/|ChatGPT/i.test(ua);
  if (embedded || (ios && (!/Safari/i.test(ua) || /CriOS|FxiOS|EdgiOS/i.test(ua))))
    return "inapp";
  if (ios) return "ios";
  return /Android/i.test(ua) ? "android" : "desktop";
}

export function installCard({ kind, prompt, later, member }) {
  if (member || later || kind === "installed") return "";
  const button = (label, name, css) =>
    `<button type="button" class="${css}" data-install="${name}">${label}</button>`;
  let body = "";
  if (kind === "ios")
    body = "<p>① 공유 버튼 누르기<br>② ‘홈 화면에 추가’ 누르기</p><p>처음 등록하는 보호자는 첫 등록을 마친 뒤 추가하세요.<br>아이 기기는 먼저 추가한 뒤 아이콘에서 연결하세요.</p>";
  else if (kind === "inapp")
    body = `<p>Safari(아이폰) 또는 Chrome(안드로이드)에서 열어 주세요.</p>${button("주소 복사", "copy", "primary")}<p data-install-note role="status"></p>`;
  else if (prompt) body = button("앱 설치", "prompt", "primary");
  else if (kind === "android") body = "<p>브라우저 메뉴를 열고 ‘홈 화면에 추가’를 눌러 주세요.</p>";
  if (!body) return "";
  return `<section id="install-card" class="panel stack solo install-card"><h2>${title}</h2>${body}${button("나중에 하기", "later", "secondary")}</section>`;
}

export function readLater() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

let deferred = null,
  installed = false,
  dismissed = false,
  last = null;

export function mountInstallCard(main, member) {
  last = { main, member };
  main.querySelector("#install-card")?.remove();
  const kind = platform({
    ua: navigator.userAgent,
    touch: navigator.maxTouchPoints,
    standalone:
      installed || navigator.standalone || matchMedia("(display-mode: standalone)").matches,
  });
  const html = installCard({ kind, prompt: Boolean(deferred), later: dismissed || readLater(), member });
  if (!html) return;
  main.insertAdjacentHTML("afterbegin", html);
  main.querySelector("#install-card").addEventListener("click", press);
}
const redraw = () => last && mountInstallCard(last.main, last.member);

async function press(event) {
  const name = event.target.closest("[data-install]")?.dataset.install;
  if (name === "later") {
    dismissed = true;
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* Storage blocked: hidden until the next load. */
    }
    redraw();
  } else if (name === "prompt" && deferred) {
    const choice = deferred;
    deferred = null; // A browser prompt can only be used once.
    try {
      await choice.prompt();
      await choice.userChoice;
    } catch {
      /* The menu instructions take over. */
    }
    redraw();
  } else if (name === "copy") {
    // Never the query or hash, which can carry a mail sign-in code.
    const address = location.origin + location.pathname;
    const note = event.currentTarget.querySelector("[data-install-note]");
    try {
      await navigator.clipboard.writeText(address);
      note.textContent = "주소를 복사했어요. 브라우저 주소창에 붙여 넣어 주세요.";
    } catch {
      note.textContent = address;
    }
  }
}

if (typeof window !== "undefined") {
  addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event;
    redraw();
  });
  addEventListener("appinstalled", () => {
    installed = true;
    deferred = null;
    redraw();
  });
}
