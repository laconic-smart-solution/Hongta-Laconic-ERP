import { api, setToken } from "./config.js";

export async function login(email, password) {
  const data = await api("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
  setToken(data.token);
  return data;
}

export async function register(email, password) {
  const data = await api("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
  setToken(data.token);
  return data;
}

export async function me() {
  return api("/api/v1/auth/me");
}

export async function changePassword(currentPassword, newPassword) {
  await api("/api/v1/auth/password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword })
  });
}

export function logout() {
  setToken("");
}
