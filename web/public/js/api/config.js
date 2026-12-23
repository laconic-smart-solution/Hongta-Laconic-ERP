const API_BASE = "";
const TOKEN_KEY = "hongta_token";

export function token() {
  return sessionStorage.getItem(TOKEN_KEY) || "";
}

export function setToken(value) {
  if (value) sessionStorage.setItem(TOKEN_KEY, value);
  else sessionStorage.removeItem(TOKEN_KEY);
}

export async function api(path, options) {
  const opts = options || {};
  const headers = Object.assign({ Accept: "application/json" }, opts.headers || {});
  const bearer = token();
  if (bearer) headers.Authorization = "Bearer " + bearer;
  if (opts.body && !(opts.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  let res;
  try {
    res = await fetch(API_BASE + path, Object.assign({}, opts, { headers }));
  } catch (err) {
    const error = new Error("Cannot reach the Hongta API. Is the server running on port 8088?");
    error.code = "network";
    error.cause = err;
    throw error;
  }
  if (res.status === 204) return null;
  const text = await res.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch (e) { data = { message: text }; }
  }
  if (!res.ok || (data && data.success === false)) {
    const detail = data && (data.message || data.detail);
    const error = new Error(typeof detail === "string" ? detail : `Request failed (${res.status})`);
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return data && Object.prototype.hasOwnProperty.call(data, "data") ? data.data : data;
}
