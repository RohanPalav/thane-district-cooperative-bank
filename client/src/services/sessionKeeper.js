import { api } from "./apiClient";

// Keeps a signed-in administrator signed in while a tab is open, and tells the server when one closes.
// It lives outside React so it keeps working if the same tab moves on to the public pages.
const CHECK_EVERY = 45_000;
let timer = null;
let channel = null;

const checkIn = () => api("/auth/me", { background: true }).catch(() => {});

function closing() {
  // keepalive lets the request finish after the page has gone.
  api("/auth/tab-closing", { method: "POST", keepalive: true }).catch(() => {});
  channel?.postMessage("closing");
}
const shown = () => document.visibilityState === "visible" && checkIn();
const restored = (e) => e.persisted && checkIn();

export function stopSessionKeeper() {
  clearInterval(timer);
  timer = null;
  channel?.close();
  channel = null;
  window.removeEventListener("pagehide", closing);
  window.removeEventListener("pageshow", restored);
  document.removeEventListener("visibilitychange", shown);
  window.removeEventListener("tdcc-session-ended", stopSessionKeeper);
}

export function startSessionKeeper() {
  if (timer) return;
  timer = setInterval(checkIn, CHECK_EVERY);
  if ("BroadcastChannel" in window) {
    channel = new BroadcastChannel("tdcc-admin-session");
    // Another tab closed: check in shortly so this one keeps the session.
    channel.onmessage = () => setTimeout(checkIn, 1500);
  }
  window.addEventListener("pagehide", closing);
  window.addEventListener("pageshow", restored);
  document.addEventListener("visibilitychange", shown);
  window.addEventListener("tdcc-session-ended", stopSessionKeeper);
}
