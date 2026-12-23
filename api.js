// Hongta Java API client. Same call shapes the screens used with Firestore and Firebase Auth.
const API_BASE = (typeof localStorage !== "undefined" && localStorage.getItem("hongta_api")) || "http://127.0.0.1:8088";
const POLL_MS = 10000;
const DELETE = { __del: true };

let token = "";
let user = null;
let verifiedPassword = "";
const authListeners = new Set();
const cache = new Map();
const watches = [];
let pollTimer = 0;

try { token = localStorage.getItem("hongta_token") || ""; } catch (e) {}

function authError(message, code) {
  const err = new Error(message || "Request failed");
  err.code = code || "api/error";
  return err;
}

async function request(method, path, body, auth) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth !== false && token) headers.Authorization = "Bearer " + token;
  const res = await fetch(API_BASE + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const payload = await res.json().catch(() => ({}));
  if (res.status === 401 || res.status === 403 && /password|email|Login/i.test(payload.message || "")) {
    throw authError(payload.message || "Login failed", "auth/invalid-credential");
  }
  if (!res.ok || payload.success === false) {
    const err = authError(payload.message || res.statusText);
    if (res.status === 404) err.code = "not-found";
    if (/already exists/i.test(payload.message || "")) err.code = "auth/email-already-in-use";
    throw err;
  }
  return payload.data;
}

function makeUser(uid, me) {
  return {
    uid: String(uid),
    email: me.email || "",
    displayName: me.displayName || me.email || "",
    photoURL: ""
  };
}

async function loadCollection(name, force) {
  const hit = cache.get(name);
  if (hit && !force && Date.now() - hit.at < POLL_MS) return hit.docs;
  const docs = [];
  let page = 1;
  let total = Infinity;
  while ((page - 1) * 2000 < total) {
    const data = await request("GET", `/api/v1/store/${encodeURIComponent(name)}?page=${page}&size=2000`);
    const items = (data && data.items) || [];
    total = data && data.total != null ? data.total : items.length;
    docs.push(...items);
    if (items.length < 2000) break;
    page++;
  }
  cache.set(name, { at: Date.now(), docs });
  return docs;
}

function invalidate(name) {
  cache.delete(name);
}

function valueAt(row, field) {
  return String(field || "").split(".").reduce((cur, key) => (cur == null ? undefined : cur[key]), row);
}

function matches(row, constraint) {
  const left = valueAt(row, constraint.field);
  const right = constraint.value;
  if (constraint.op === "==") return left === right;
  if (constraint.op === "!=") return left !== right;
  if (constraint.op === "in") return Array.isArray(right) && right.includes(left);
  const a = left && typeof left.toDate === "function" ? left.toDate() : left;
  const b = right && typeof right.toDate === "function" ? right.toDate() : right;
  if (constraint.op === "<") return a < b;
  if (constraint.op === "<=") return a <= b;
  if (constraint.op === ">") return a > b;
  if (constraint.op === ">=") return a >= b;
  return false;
}

function applyQuery(docs, constraints) {
  let rows = docs.slice();
  const filters = (constraints || []).filter(item => item.kind === "where");
  rows = rows.filter(row => filters.every(item => matches(row, item)));
  const order = (constraints || []).find(item => item.kind === "order");
  if (order) {
    const dir = order.dir === "desc" ? -1 : 1;
    rows.sort((a, b) => {
      const av = valueAt(a, order.field);
      const bv = valueAt(b, order.field);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      return av > bv ? dir : av < bv ? -dir : 0;
    });
  }
  const cap = (constraints || []).find(item => item.kind === "limit");
  if (cap) rows = rows.slice(0, cap.n);
  return rows;
}

function snapOf(row) {
  const data = row ? { ...row } : undefined;
  return {
    id: row && row.id,
    exists: () => !!row,
    data: () => data
  };
}

function querySnap(rows) {
  const docs = rows.map(snapOf);
  return {
    docs,
    empty: docs.length === 0,
    size: docs.length,
    forEach(fn) { docs.forEach(fn); }
  };
}

function materialize(value, current) {
  if (value && value.__del) return DELETE;
  if (value && value.__ts) return new Date().toISOString();
  if (value && typeof value.__inc === "number") return (Number(current) || 0) + value.__inc;
  if (Array.isArray(value)) return value.map(item => {
    const next = materialize(item, undefined);
    return next === DELETE ? null : next;
  });
  if (value && typeof value === "object") {
    const out = {};
    for (const [key, item] of Object.entries(value)) {
      const next = materialize(item, current && current[key]);
      if (next !== DELETE) out[key] = next;
    }
    return out;
  }
  return value;
}

function mergeDocs(current, patch) {
  const out = { ...(current || {}) };
  for (const [key, value] of Object.entries(patch || {})) {
    if (value && value.__del) { delete out[key]; continue; }
    if (value && (value.__ts || typeof value.__inc === "number")) {
      out[key] = materialize(value, current && current[key]);
      continue;
    }
    if (value && typeof value === "object" && !Array.isArray(value)
        && current && current[key] && typeof current[key] === "object" && !Array.isArray(current[key])) {
      out[key] = mergeDocs(current[key], value);
    } else {
      const next = materialize(value, current && current[key]);
      if (next === DELETE) delete out[key];
      else out[key] = next;
    }
  }
  return out;
}

async function readOne(name, id) {
  try {
    return await request("GET", `/api/v1/store/${encodeURIComponent(name)}/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e.code === "not-found") return null;
    throw e;
  }
}

function notify(name) {
  for (const watch of watches) {
    if (watch.name !== name) continue;
    const job = watch.doc
      ? readOne(name, watch.id).then(row => watch.cb(snapOf(row)))
      : loadCollection(name, true).then(docs => watch.cb(querySnap(applyQuery(docs, watch.constraints))));
    job.catch(err => console.warn("refresh", name, err));
  }
}

function refreshWatches() {
  cache.clear();
  const names = [...new Set(watches.map(watch => watch.name))];
  names.forEach(name => notify(name));
}

function ensurePoll() {
  if (pollTimer || !watches.length) return;
  pollTimer = setInterval(() => {
    const names = [...new Set(watches.map(watch => watch.name))];
    names.forEach(name => notify(name));
  }, POLL_MS);
}

export function initializeApp() { return {}; }
export function persistentLocalCache() { return {}; }
export function persistentMultipleTabManager() { return {}; }
export const db = {};
export function initializeFirestore() { return db; }
export function getFirestore() { return db; }
export function getFunctions() { return {}; }

function autoId() {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  let id = "";
  for (const byte of bytes) id += alphabet[byte % alphabet.length];
  return id;
}

export function collection(_db, name) { return { kind: "collection", name }; }
export function doc(first, second, third) {
  if (first && first.kind === "collection") {
    return { kind: "doc", name: first.name, id: second == null ? autoId() : String(second) };
  }
  return { kind: "doc", name: second, id: third == null ? undefined : String(third) };
}
export function query(ref, ...constraints) { return { kind: "query", name: ref.name, constraints }; }
export function where(field, op, value) { return { kind: "where", field, op, value }; }
export function orderBy(field, direction) { return { kind: "order", field, dir: direction || "asc" }; }
export function limit(n) { return { kind: "limit", n }; }
export function serverTimestamp() { return { __ts: true }; }
export function increment(n) { return { __inc: Number(n) || 0 }; }
export function deleteField() { return { __del: true }; }

export async function getDoc(ref) {
  const row = await readOne(ref.name, ref.id);
  return snapOf(row);
}

export async function getDocs(ref) {
  const docs = await loadCollection(ref.name, false);
  return querySnap(applyQuery(docs, ref.constraints || []));
}

export async function setDoc(ref, data, options) {
  if (!ref.id) ref.id = autoId();
  const current = options && options.merge ? await readOne(ref.name, ref.id) : null;
  let body = options && options.merge ? mergeDocs(current || {}, data) : materialize(data, current || {});
  if (!body || typeof body !== "object" || Array.isArray(body)) body = {};
  body.id = ref.id;
  await request("PUT", `/api/v1/store/${encodeURIComponent(ref.name)}/${encodeURIComponent(ref.id)}`, body);
  invalidate(ref.name);
  notify(ref.name);
}

export async function addDoc(ref, data) {
  const body = materialize(data, {});
  const saved = await request("POST", `/api/v1/store/${encodeURIComponent(ref.name)}`, body);
  invalidate(ref.name);
  notify(ref.name);
  return { id: saved && saved.id };
}

export async function deleteDoc(ref) {
  await request("DELETE", `/api/v1/store/${encodeURIComponent(ref.name)}/${encodeURIComponent(ref.id)}`);
  invalidate(ref.name);
  notify(ref.name);
}

export function writeBatch() {
  const ops = [];
  return {
    set(ref, data, options) { ops.push({ ref, data, options }); },
    delete(ref) { ops.push({ ref, del: true }); },
    async commit() {
      for (const op of ops) {
        if (op.del) await deleteDoc(op.ref);
        else await setDoc(op.ref, op.data, op.options);
      }
    }
  };
}

export async function runTransaction(_db, fn) {
  const writes = [];
  const tx = {
    get: (ref) => getDoc(ref),
    set(ref, data, options) { writes.push({ ref, data, options }); },
    update(ref, data) { writes.push({ ref, data, options: { merge: true } }); },
    delete(ref) { writes.push({ ref, del: true }); }
  };
  const result = await fn(tx);
  for (const write of writes) {
    if (write.del) await deleteDoc(write.ref);
    else await setDoc(write.ref, write.data, write.options);
  }
  return result;
}

export function onSnapshot(ref, cb) {
  const watch = ref.kind === "doc"
    ? { name: ref.name, id: ref.id, cb, doc: true }
    : { name: ref.name, constraints: ref.constraints || [], cb, doc: false };
  watches.push(watch);
  ensurePoll();
  const job = watch.doc
    ? readOne(ref.name, ref.id).then(row => cb(snapOf(row)))
    : loadCollection(ref.name, false).then(docs => cb(querySnap(applyQuery(docs, watch.constraints))));
  job.catch(err => console.warn("listen", ref.name, err));
  return () => {
    const index = watches.indexOf(watch);
    if (index >= 0) watches.splice(index, 1);
  };
}

async function profileUid(email, userId) {
  try {
    const docs = await loadCollection("users", true);
    const hit = docs.find(row => String(row.email || "").toLowerCase() === String(email || "").toLowerCase());
    if (hit) return String(hit.id);
  } catch (e) {}
  return String(userId);
}

function emitAuth() {
  for (const cb of authListeners) Promise.resolve().then(() => cb(user)).catch(err => console.warn(err));
}

export function getAuth() {
  return {
    get currentUser() { return user; }
  };
}

export function onAuthStateChanged(_auth, cb) {
  authListeners.add(cb);
  if (!token) cb(null);
  else {
    request("GET", "/api/v1/auth/me").then(async me => {
      const uid = await profileUid(me.email, me.userId);
      user = makeUser(uid, me);
      refreshWatches();
      cb(user);
    }).catch(() => {
      token = "";
      user = null;
      try { localStorage.removeItem("hongta_token"); } catch (e) {}
      cb(null);
    });
  }
  return () => authListeners.delete(cb);
}

export async function signInWithEmailAndPassword(_auth, email, password) {
  const data = await request("POST", "/api/v1/auth/login", { email, password }, false);
  token = data.token;
  verifiedPassword = password;
  try { localStorage.setItem("hongta_token", token); } catch (e) {}
  const uid = await profileUid(data.user.email, data.user.userId);
  user = makeUser(uid, data.user);
  emitAuth();
  refreshWatches();
  return { user };
}

export async function createUserWithEmailAndPassword(_auth, email, password) {
  const data = await request("POST", "/api/v1/auth/register", { email, password }, false);
  token = data.token;
  verifiedPassword = password;
  try { localStorage.setItem("hongta_token", token); } catch (e) {}
  user = makeUser(data.user.userId, data.user);
  emitAuth();
  refreshWatches();
  return { user };
}

export async function sendPasswordResetEmail() {
  const err = authError("Password reset is done by a permanent admin", "auth/reset-by-admin");
  throw err;
}

export async function reauthenticateWithCredential(_user, credential) {
  const data = await request("POST", "/api/v1/auth/login", {
    email: credential.email,
    password: credential.password
  }, false);
  token = data.token;
  verifiedPassword = credential.password;
  try { localStorage.setItem("hongta_token", token); } catch (e) {}
  return { user };
}

export async function updatePassword(_user, newPassword) {
  await request("POST", "/api/v1/auth/password", {
    currentPassword: verifiedPassword,
    newPassword
  });
  verifiedPassword = newPassword;
}

export function signOut() {
  token = "";
  user = null;
  verifiedPassword = "";
  cache.clear();
  try { localStorage.removeItem("hongta_token"); } catch (e) {}
  emitAuth();
  return Promise.resolve();
}

export const EmailAuthProvider = {
  credential(email, password) { return { email, password }; }
};

export function httpsCallable(_fns, name) {
  if (name === "authAdmin") {
    return async (payload) => {
      const data = await request("POST", "/api/v1/users/password-admin", payload || {});
      return { data };
    };
  }
  if (name === "pettyLink") {
    return async (payload) => {
      const data = await request("POST", "/api/v1/petty-link", payload || {}, false);
      return { data };
    };
  }
  return async () => { throw authError("Unknown function " + name); };
}
