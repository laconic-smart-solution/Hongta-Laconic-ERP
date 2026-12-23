import { api } from "./config.js";

function path(collection, id) {
  const base = "/api/v1/store/" + encodeURIComponent(collection);
  return id == null ? base : base + "/" + encodeURIComponent(id);
}

export async function list(collection, page = 1, size = 5000) {
  return api(`${path(collection)}?page=${page}&size=${size}`);
}

export async function get(collection, id) {
  return api(path(collection, id));
}

export async function create(collection, data) {
  return api(path(collection), { method: "POST", body: JSON.stringify(data || {}) });
}

export async function save(collection, id, data) {
  return api(path(collection, id), { method: "PUT", body: JSON.stringify(data || {}) });
}

export async function remove(collection, id) {
  await api(path(collection, id), { method: "DELETE" });
}

export async function batch(collection, items) {
  return api(path(collection) + "/batch", { method: "POST", body: JSON.stringify({ items }) });
}
