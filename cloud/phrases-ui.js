// "How do you say this in English?", the guardian's answer, and the sentences a family
// has learned. HTML only, no state.
import { outdated } from "./drafts.js";
import { called } from "./kids.js";
import { ASKS, EN_MAX, KO_MAX, clean } from "./phrases.js";

const esc = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const act = (label, op, css, data) =>
  `<button type="button" class="${css}" data-op="${op}" data-payload="${JSON.stringify(data).replaceAll('"', "&quot;")}">${label}</button>`;
// Messages about a form appear inside it: the top of the page is out of sight here.
const note = '<p role="status" data-note hidden></p>';
const card = (title, html) => `<section class="panel stack"><h2>${title}</h2>${html}</section>`;

export function askBox(s, draft) {
  if (s.role !== "child" || !s.ask?.on || !s.phrases) return "";
  const write =
    s.asks.length < ASKS
      ? `<form data-op="ask" method="post" class="stack"><label>하고 싶은 말을 한국어로 써요. <small data-count>${[...draft].length}/${KO_MAX}</small><input name="ko" data-draft="ask" value="${esc(draft)}" maxlength="${KO_MAX}" autocomplete="off" enterkeyhint="send"></label><p>이름, 학교, 주소는 쓰지 않아요.</p>${note}<button class="primary">엄마 아빠에게 물어보기</button></form>`
      : "<p>엄마 아빠가 먼저 볼 때까지 기다려요.</p>";
  const waiting = s.asks
    .map((a) => `<div class="line"><span>${esc(a.ko)}</span>${act("취소", "dropAsk", "quiet", { id: a.id })}</div>`)
    .join("");
  return card("영어로 뭐예요?", write + (waiting && `<h3>기다리는 말</h3>${waiting}`));
}

// `lines` holds what the guardian is typing: { [id]: { ko, en, translated } }.
export function teachBox(s, { lines, ownId }) {
  if (s.role !== "parent" || !s.phrases) return "";
  const desk = (id, asked) => {
    const { ko = asked, en = "", translated } = lines[id] || {};
    const field = (name, label, value, max, lang) =>
      `<label>${label}<input name="${name}" lang="${lang}" data-draft="line" value="${esc(value)}" maxlength="${max}" autocomplete="off"></label>`;
    return `<article class="letter"><form data-op="teach" method="post" class="stack" data-line="${esc(id)}">${asked ? `<strong>${esc(asked)}</strong>` : ""}${field("ko", "한국어", ko, KO_MAX, "ko")}<p>${asked ? "이름, 학교, 주소가 있으면 지우거나 고쳐 주세요." : "이름, 학교, 주소는 쓰지 않아요."}</p>${s.canTranslate ? `<button type="button" class="secondary" data-go="translate">번역하기</button>` : ""}${note}${field("en", "영어", en, EN_MAX, "en")}<p role="status" data-changed${outdated({ ko, translated }) ? "" : " hidden"}>한국어가 바뀌었어요. 영어도 확인해 주세요.</p><p>쉬운 말로 고쳐도 좋아요.</p><button type="button" class="secondary" data-own data-say="${esc(en)}"${clean(en) ? "" : " disabled"}>들어 보기</button><span role="status" class="audio-status"></span><button class="primary"${clean(en) ? "" : " disabled"}>${asked ? "아이에게 알려 주기" : "보내기"}</button></form>${asked ? act("지우기", "dropAsk", "quiet", { id }) : `<button type="button" class="quiet" data-go="ownLine">닫기</button>`}</article>`;
  };
  return card(
    s.asks.length ? `${called(s.child.nickname)}가 물어본 말` : "하고 싶은 말",
    s.asks.map((a) => desk(a.id, a.ko)).join("") +
      (ownId
        ? desk(ownId, "")
        : `<button type="button" class="secondary" data-go="ownLine">하고 싶은 말 직접 쓰기</button>`),
  );
}

// Taught today or yesterday, after the child asked for it.
export const isNew = (phrase, today) =>
  phrase.from === "child" && Date.parse(today) - Date.parse(phrase.day) <= 86400000;

export function phraseList(s, { open, all, forgetting, letterId, say, record }) {
  if (!s.phrases?.length) return "";
  const shown = all ? s.phrases : s.phrases.slice(0, 6);
  const forget = (id) =>
    forgetting === id
      ? `<p>이 문장을 지울까요? 이미 보낸 편지는 최대 30일 남아요.</p><div class="row">${act("네, 지워요", "dropPhrase", "secondary", { id })}<button type="button" class="quiet" data-go="forget-">그대로 두기</button></div>`
      : `<button type="button" class="quiet" data-go="forget-${esc(id)}">지우기</button>`;
  const letter = (p) => {
    const voice = record(p);
    return `<article class="letter" id="chosen" tabindex="-1"><strong lang="en">${esc(p.en)}</strong><span>${esc(p.ko)}</span><div class="row">${say(p.en, true)}</div><span role="status" class="audio-status"></span>${voice}${act(voice ? "그냥 보내기" : "보내기", "card", "primary", { phrase: p.id, id: letterId })}${s.role === "parent" ? forget(p.id) : ""}</article>`;
  };
  const list = shown
    .map(
      (p) =>
        `<button type="button" class="secondary" data-go="phrase-${esc(p.id)}" aria-pressed="${p.id === open}">${isNew(p, s.today) ? "<b>새 말!</b> " : ""}${esc(p.ko)}</button>${p.id === open ? letter(p) : ""}`,
    )
    .join("");
  const more =
    shown.length < s.phrases.length
      ? `<button type="button" class="quiet" data-go="allPhrases">모두 보기 (${s.phrases.length})</button>`
      : "";
  return card(
    "우리 가족 문장",
    `<div class="row" id="phrases" tabindex="-1" role="group" aria-label="우리 가족 문장">${list}${more}</div>`,
  );
}
