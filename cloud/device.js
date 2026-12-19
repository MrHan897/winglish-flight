// A stored session id by itself cannot sign in. The matching private
// CryptoKey stays non-exportable in this browser's IndexedDB.
const name = "winglish.4a.cloud.keys.v1";
const base64 = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer)));
let current;

function openStore() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("keys");
    req.onsuccess = () => resolve(req.result);
    req.onerror = req.onblocked = () => reject(new Error("device"));
  });
}
async function getOrCreate() {
  const db = await openStore();
  const stored = (entry) =>
    new Promise((resolve, reject) => {
      const tx = db.transaction("keys", entry ? "readwrite" : "readonly");
      const store = tx.objectStore("keys");
      const req = entry ? store.add(entry, "device") : store.get("device");
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  try {
    const existing = await stored();
    if (existing) return existing;
    const keys = await crypto.subtle.generateKey(
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["sign", "verify"],
    );
    const device = base64(await crypto.subtle.exportKey("raw", keys.publicKey));
    try {
      await stored({ privateKey: keys.privateKey, device });
    } catch (e) {
      // A second tab may have registered the browser first.
      if (e?.name !== "ConstraintError") throw e;
    }
    return await stored();
  } finally {
    db.close();
  }
}
export async function signed(input) {
  try {
    current ||= getOrCreate();
    const { privateKey, device } = await current;
    const body = { ...input, device, at: Date.now() };
    const signature = await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      privateKey,
      new TextEncoder().encode(JSON.stringify(body)),
    );
    return { ...body, proof: base64(signature) };
  } catch {
    current = undefined;
    throw Error("device");
  }
}
