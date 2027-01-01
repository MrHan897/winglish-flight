// What a child may ask and a guardian may teach. The server and the screens use the same file.
export const KO_MAX = 40,
  EN_MAX = 80,
  ASKS = 5,
  PHRASES = 30;
export const clean = (text) => (typeof text === "string" ? text.normalize("NFC").trim().replace(/ {2,}/g, " ") : "");
// No phone numbers and no addresses. A name cannot be recognised, so the guardian reads every one.
const plain = (text, max) =>
  typeof text === "string" &&
  [...text].length <= max &&
  !/\d(?:[ .-]?\d){3}/.test(text) &&
  !/www\.|http|\.(com|net|org|kr)(?![a-z])/i.test(text);
export const koOk = (text) =>
  plain(text, KO_MAX) && /[가-힣]/.test(text) && /^[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9 .,!?:&%^~'"‘’“”…()-]+$/.test(text);
export const enOk = (text) =>
  plain(text, EN_MAX) && /[A-Za-z]/.test(text) && /^[A-Za-z0-9 .,!?:;&%'"‘’“”…()-]+$/.test(text);
