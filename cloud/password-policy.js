// Count normalized characters consistently in the form and on the server.
// Keep the existing password representation for users returning to log in.
export const minimumLength = 4;

export function lengthError(value) {
  if (typeof value === "string" && value.length > 128)
    return "비밀번호는 128자 이내로 입력해 주세요.";
  if (
    typeof value !== "string" ||
    Array.from(value.normalize("NFC").trim()).length < minimumLength
  )
    return `비밀번호는 ${minimumLength}자 이상 입력해 주세요. 숫자만 사용해도 돼요.`;
  return "";
}

export function newPasswordError(value) {
  const error = lengthError(value);
  if (error) return error;
  const text = value.normalize("NFC").trim();
  if (/^(.)\1+$/u.test(text))
    return "같은 숫자나 글자만 반복할 수 없어요. 다른 글자를 섞어 주세요.";
  // Counting up or down (digits wrap 9 to 0), a short block repeated, or the keypad's middle column.
  const run = (abc) => abc.includes(text.toLowerCase());
  const counting = [
    "01234567890123456789",
    "98765432109876543210",
    "abcdefghijklmnopqrstuvwxyz",
    "zyxwvutsrqponmlkjihgfedcba",
  ].some(run);
  if (
    counting ||
    /^(..|...)\1+$/u.test(text) ||
    /^(?:password\d*|1234567890+|qwertyuiop|2580|0852)$/i.test(text)
  )
    return "너무 쉬운 비밀번호예요. 다른 비밀번호를 정해 주세요.";
  return "";
}
