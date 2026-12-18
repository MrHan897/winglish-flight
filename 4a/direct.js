// A private family on two browsers. This module never uploads the family
// document. Only signaling IDs and WebRTC connection metadata reach PeerServer.
import { initial, handle, digest } from "./family.js";
const dbKey = "winglish.4a.direct.v1";
const encoder = new TextEncoder();
const rand = () => crypto.getRandomValues(new Uint8Array(12));
const saveState = (f) =>
  navigator.locks ? navigator.locks.request(dbKey, f) : f();
const load = () => JSON.parse(localStorage.getItem(dbKey) || "null");
export function existing() {
  try {
    return Boolean(load()?.key);
  } catch {
    return false;
  }
}
let peerLib,
  peer,
  client,
  awake,
  ownToken = "",
  opening;
const hosts = new Map();
const actions = new Set([
  "read",
  "signout",
  "join",
  "skip",
  "interest",
  "start",
  "answer",
  "hint",
  "next",
  "card",
  "turn",
  "story",
  "say",
  "quiz",
  "practice",
  "assist",
]);
const failure = (message) => {
  throw new Error(message);
};
async function password(input, salt) {
  const raw = await crypto.subtle.importKey(
    "raw",
    encoder.encode(input),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: encoder.encode(salt),
      iterations: 600000,
      hash: "SHA-256",
    },
    raw,
    256,
  );
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
function library() {
  if (!peerLib)
    peerLib = new Promise((ok, fail) => {
      const script = document.createElement("script");
      script.src = "./peer.min.js";
      script.onload = ok;
      script.onerror = fail;
      document.head.append(script);
    });
  return peerLib;
}
function wait(promise, ms = 12500) {
  let timer;
  const limit = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(Error("offline")), ms);
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}
async function connect(id) {
  await library();
  let p;
  try {
    return await wait(
      new Promise((ok, fail) => {
        p = new window.Peer(id, { secure: true, debug: 0 });
        p.on("open", () => ok(p));
        p.on("error", () => fail(Error("offline")));
      }),
    );
  } catch (e) {
    p?.destroy();
    throw e;
  }
}
// An unguessable, device-specific credential is issued over DTLS only after
// joining. Reconnects also authenticate the application messages independently
// of the signaling ID. Each request has a fresh nonce and expects it back.
async function address(value) {
  return "winglish-" + (await digest("4a-address:" + value)).slice(0, 40);
}
async function boxKey(value) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode("4a-session:" + value),
  );
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}
async function seal(key, obj) {
  const iv = rand(),
    data = encoder.encode(JSON.stringify(obj));
  const bytes = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data),
  );
  return btoa(String.fromCharCode(...iv, ...bytes));
}
async function open(key, text, max = 65536) {
  if (typeof text !== "string" || text.length > max) failure("auth");
  const bytes = Uint8Array.from(atob(text), (x) => x.charCodeAt(0));
  const msg = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(0, 12) },
    key,
    bytes.slice(12),
  );
  return JSON.parse(new TextDecoder().decode(msg));
}
async function hold() {
  if (!awake && !document.hidden && navigator.wakeLock)
    try {
      const lock = await navigator.wakeLock.request("screen");
      awake = lock;
      lock.onrelease = () => {
        if (awake === lock) awake = null;
      };
    } catch {}
}
function closeHost(id, host, notify = true) {
  hosts.delete(id);
  if (notify) for (const c of host.connections) if (c.open) c.send("closed");
  // The next parent refresh can arrive while a child's join reply is
  // still being encrypted. Give the one-time channel time to drain.
  setTimeout(() => host.node?.destroy(), host.invite ? 4500 : 400);
}
function stop(end) {
  for (const [id, host] of hosts) closeHost(id, host, end);
  peer?.destroy();
  peer = null;
  client = null;
  awake?.release().catch(() => {});
  awake = null;
}
async function serve(value, invite) {
  if (hosts.has(value)) return hosts.get(value).ready;
  const host = { invite, connections: new Set() };
  hosts.set(value, host);
  host.ready = (async () => {
    const key = await boxKey(value);
    const node = await connect(await address(value));
    if (hosts.get(value) !== host) {
      node.destroy();
      return;
    }
    host.node = node;
    node.on("disconnected", () => {
      if (!node.destroyed && hosts.get(value) === host)
        try {
          node.reconnect();
        } catch {}
    });
    node.on("connection", (c) => {
      if (host.connections.size >= 4) {
        c.close();
        return;
      }
      host.connections.add(c);
      const drop = () => host.connections.delete(c);
      c.on("close", drop);
      c.on("error", drop);
      c.on("data", async (payload) => {
        try {
          const { id, input } = await open(key, payload, 6000);
          if (
            typeof id !== "string" ||
            id.length > 50 ||
            !input ||
            !actions.has(input.op)
          )
            failure("auth");
          if (
            invite
              ? input.op !== "join" || input.code !== value
              : input.op === "join" || input.token !== value
          )
            failure("auth");
          const result = await local(input, true);
          if (c.open) c.send(await seal(key, { id, result }));
          // Do not make the one-time reply wait on a second network round trip.
          // A parent refresh retries the durable listener if registration fails.
          if (result.token && invite) serve(result.token, false).catch(() => {});
        } catch {
          c.close();
        }
      });
    });
    hold();
  })().catch((e) => {
    if (hosts.get(value) === host) hosts.delete(value);
    throw e;
  });
  return host.ready;
}
async function syncHost(db) {
  const list = [];
  const now = Date.now();
  if (db?.parent?.until > now && db.parent.hash === (await digest(ownToken))) {
    if (db.invite?.until > now && db.invite.tries < 5) {
      if (!db.invite.pictures) list.push([db.invitation, true]);
      else if (db.waitingKey) list.push([db.waitingKey, false]);
    }
    if (db.child?.until > now && db.linkedKey) list.push([db.linkedKey, false]);
  }
  for (const [id, h] of hosts)
    if (!list.some(([v]) => id === v)) closeHost(id, h);
  if (!list.length) {
    awake?.release().catch(() => {});
    return;
  }
  await Promise.all(list.map(([v, i]) => serve(v, i)));
}
async function local(input, remote = false) {
  try {
    return await saveState(async () => {
      let db = load();
      if (remote) {
        if (
          !ownToken ||
          db?.parent?.until <= Date.now() ||
          db?.parent?.hash !== (await digest(ownToken))
        )
          failure("auth");
        if (
          input.op === "join"
            ? input.code !== db.invitation
            : ![db.waitingKey, db.linkedKey].includes(input.token)
        )
          failure("auth");
      }
      if (input.op === "login") {
        if (remote) failure("auth");
        const salt = db?.salt || crypto.randomUUID();
        if (!db && (!input.enroll || input.token.length < 8))
          failure("invalid");
        input = { op: "login", token: await password(input.token, salt) };
        if (!db) db = { ...initial(await digest(input.token)), salt };
      }
      if (!db) failure("auth");
      if (input.op === "erase")
        input = { ...input, confirm: await password(input.confirm, db.salt) };
      const version = db.version;
      const result = await handle(db, input);
      if (input.op === "invite") db.invitation = result.code;
      if (input.op === "join" && result.token) db.waitingKey = result.token;
      if (input.op === "confirm") db.linkedKey = db.waitingKey;
      if (!db.invite || db.invite.pictures) delete db.invitation;
      if (!db.waiting) delete db.waitingKey;
      if (!db.child) delete db.linkedKey;
      if (input.op === "erase") {
        localStorage.removeItem(dbKey);
      } else if (db.version !== version)
        localStorage.setItem(dbKey, JSON.stringify(db));
      if (!remote) {
        ownToken = result.exit ? "" : result.token || input.token;
        if (result.exit) stop(input.op === "erase");
      }
      return result;
    });
  } catch (e) {
    return {
      error: ["auth", "pair", "retry", "stale", "invalid"].includes(e.message)
        ? e.message
        : "invalid",
    };
  }
}
async function channel(value) {
  if (client?.value === value && client.c.open) return client;
  if (opening) return opening;
  opening = (async () => {
    if (!peer || peer.destroyed || peer.disconnected) {
      peer?.destroy();
      peer = await connect("winglish-" + crypto.randomUUID());
    }
    const c = peer.connect(await address(value), {
      reliable: true,
      serialization: "json",
    });
    const key = await boxKey(value);
    const pending = new Map();
    c.on("data", async (payload) => {
      if (payload === "closed") {
        if (value.length > 8 && client?.c === c)
          window.dispatchEvent(new Event("winglish:ended"));
        return;
      }
      try {
        const { id, result } = await open(key, payload);
        pending.get(id)?.(result);
      } catch {}
    });
    await wait(
      new Promise((ok, fail) => {
        c.on("open", ok);
        c.on("error", () => fail(Error("offline")));
      }),
    );
    client?.c.close();
    return (client = { c, key, pending, value });
  })();
  try {
    return await opening;
  } finally {
    opening = null;
  }
}
async function request(input) {
  const value = input.op === "join" ? input.code : input.token;
  if (input.op === "join" && !/^\d{8}$/.test(value)) return { error: "pair" };
  const { c, key, pending } = await channel(value);
  const id = crypto.randomUUID();
  const payload = await seal(key, { id, input });
  try {
    return await wait(
      new Promise((ok) => {
        pending.set(id, ok);
        c.send(payload);
      }),
      9000,
    );
  } finally {
    pending.delete(id);
  }
}
export async function direct(input) {
  try {
    const db = load();
    if (input.op === "login" || db) {
      if (input.op === "join") return { error: "same" };
      const result = await local(input);
      if (!result.error && !result.exit) {
        try {
          await syncHost(load());
        } catch {
          return { ...result, reach: false };
        }
      }
      return result;
    }
    if (input.op !== "join" && !input.token) return { error: "auth" };
    const reply = await request(input);
    if (reply.exit) stop();
    return reply;
  } catch {
    return { error: "offline" };
  }
}
window.addEventListener("pagehide", () => {
  peer?.destroy();
  for (const h of hosts.values()) h.node?.destroy();
});
document.addEventListener("visibilitychange", () => {
  if (hosts.size && document.visibilityState === "visible") hold();
});
