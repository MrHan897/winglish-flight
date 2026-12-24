// A phone can keep showing an old page for a long time. Ask for the published one and offer to switch.
export function newerVersion(html, current) {
  const found = Number(/ui\.js\?v=(\d+)/.exec(html)?.[1]);
  return found > current ? found : null;
}

async function check(current) {
  if (document.querySelector("#update-bar")) return;
  try {
    const response = await fetch(`index.html?check=${Date.now()}`, { cache: "no-store" });
    const latest = response.ok && newerVersion(await response.text(), current);
    if (latest) offer(latest);
  } catch {
    /* Offline: ask again the next time the app comes back. */
  }
}

function offer(latest) {
  if (document.querySelector("#update-bar")) return;
  const bar = document.createElement("div");
  bar.id = "update-bar";
  bar.className = "update-bar";
  bar.setAttribute("role", "status");
  bar.innerHTML = '<span>새 버전이 있어요</span><button type="button" class="primary">업데이트</button>';
  bar.querySelector("button").addEventListener("click", async (event) => {
    event.target.disabled = true;
    // Refresh the stored copies too, or the home-screen icon would open the old page again.
    const loaded = performance
      .getEntriesByType("resource")
      .map((entry) => entry.name)
      .filter((name) => name.startsWith(location.origin) && /\.(js|css)(\?|$)/.test(name));
    await Promise.allSettled(
      [...loaded, "./", "index.html", "phone.html"].map((url) => fetch(url, { cache: "reload" })),
    );
    location.replace(`${location.pathname}?v=${latest}`);
  });
  document.body.prepend(bar);
}

if (typeof document !== "undefined") {
  const source = document.querySelector('script[src^="ui.js"]')?.getAttribute("src") || "";
  const current = Number(/v=(\d+)/.exec(source)?.[1]);
  if (current) {
    check(current);
    document.addEventListener("visibilitychange", () => document.hidden || check(current));
    addEventListener("pageshow", (event) => event.persisted && check(current));
  }
}
