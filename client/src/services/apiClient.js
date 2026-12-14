// The single place the application talks to the backend. Session cookies are HttpOnly,
// so no token is ever held in JavaScript storage; only the CSRF value is kept in memory.
const BASE = "/api/v1";
let csrfToken = "";

export const setCsrfToken = (token) => {
  csrfToken = token || "";
};

export class ApiError extends Error {
  constructor(status, error = {}) {
    super(error.message || "The server could not be reached. Please try again.");
    this.status = status;
    this.code = error.code;
    this.fields = error.fields || {};
  }
}

export async function api(path, { method = "GET", body, form, background, signal, keepalive } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") headers["X-CSRF-Token"] = csrfToken;
  if (background) headers["X-Background"] = "1";

  let response;
  try {
    response = await fetch(BASE + path, {
      method,
      headers,
      signal,
      keepalive,
      credentials: "same-origin",
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError(0);
  }

  if (response.status === 204) return null;
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && payload.error?.code === "UNAUTHENTICATED") {
      window.dispatchEvent(new Event("tdcc-session-ended"));
    }
    throw new ApiError(response.status, payload.error);
  }
  return payload;
}

export const query = (params) => {
  const search = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== "" && v !== undefined && v !== null),
  ).toString();
  return search ? `?${search}` : "";
};
