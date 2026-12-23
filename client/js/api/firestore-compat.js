import { api } from "./config.js";
import { login, register, me, changePassword, logout } from "./authService.js";
import * as store from "./storeService.js";

let authUser = null;
let recentPassword = null;
const authListeners = new Set();
const cache = new Map();
const listeners = new Map();

function authError(error) {
  const wrapped = new Error(error && error.message ? error.message : "Request failed");
  const message = wrapped.message.toLowerCase();
  if (message.includes("already exists")) wrapped.code = "auth/email-already-in-use";
  else if (error && (error.status === 401 || error.status === 403)) wrapped.code = "auth/invalid-credential";
  else if (error && error.code === "network") wrapped.code = "auth/network-request-failed";
  else wrapped.code = "auth/unknown";
  return wrapped;
}

function toAuthUser(user) {
  return {
    uid: String(user.userId),
    email: user.email,
    displayName: user.displayName || user.email,
    photoURL: null
  };
}

function emitAuth(user) {
  authUser = user;
  authListeners.forEach((fn) => {
    try { fn(user); } catch (e) { console.error(e); }
  });
}

export function initializeApp() { return {}; }
export function getFirestore() { return {}; }
export function initializeFirestore() { return {}; }
export function persistentLocalCache() { return {}; }
export function persistentMultipleTabManager() { return {}; }
export function getFunctions() { return {}; }

export function getAuth() {
  return { get currentUser() { return authUser; } };
}

export function onAuthStateChanged(_auth, callback) {
  authListeners.add(callback);
  (async () => {
    try {
      const user = await me();
      emitAuth(toAuthUser(user));
    } catch (e) {
      logout();
      if (authListeners.has(callback)) callback(null);
    }
  })();
  return () => authListeners.delete(callback);
}

export async function signInWithEmailAndPassword(_auth, email, password) {
  try {
    const data = await login(email, password);
    recentPassword = password;
    emitAuth(toAuthUser(data.user));
    return { user: authUser };
  } catch (e) { throw authError(e); }
}

export async function createUserWithEmailAndPassword(_auth, email, password) {
  try {
    const data = await register(email, password);
    recentPassword = password;
    emitAuth(toAuthUser(data.user));
    return { user: authUser };
  } catch (e) { throw authError(e); }
}

export async function signOut() {
  logout();
  recentPassword = null;
  emitAuth(null);
}

export async function sendPasswordResetEmail() {
  const error = new Error("ไม่มีระบบส่งอีเมลรีเซ็ตรหัส แจ้งผู้ดูแลให้ตั้งรหัสให้ · 没有邮件重置, 请联系管理员重设密码");
  error.code = "auth/operation-not-allowed";
  throw error;
}

export const EmailAuthProvider = {
  credential(email, password) { return { email, password }; }
};

export async function reauthenticateWithCredential(user, credential) {
  await login(credential.email || user.email, credential.password);
  recentPassword = credential.password;
}

export async function updatePassword(_user, nextPassword) {
  await changePassword(recentPassword, nextPassword);
  recentPassword = nextPassword;
}

export function collection(_db, name) { return { kind: "col", name }; }

export function doc(parent, a, b) {
  if (parent && parent.kind === "col") return { kind: "doc", name: parent.name, id: a == null ? null : String(a) };
  return { kind: "doc", name: a, id: b == null ? null : String(b) };
}

export function where(field, op, value) { return { type: "where", field, op, value }; }
export function orderBy(field, direction) { return { type: "order", field, direction: direction || "asc" }; }
export function limit(n) { return { type: "limit", n }; }

export function query(col, ...parts) {
  const result = { kind: "query", name: col.name, filters: [], orders: [], limitN: null };
  parts.forEach((part) => {
    if (!part) return;
    if (part.type === "where") result.filters.push(part);
    if (part.type === "order") result.orders.push(part);
    if (part.type === "limit") result.limitN = part.n;
  });
  return result;
}

export function deleteField() { return { __op: "delete" }; }
export function increment(n) { return { __op: "inc", n: Number(n) || 0 }; }
export function serverTimestamp() { return new Date().toISOString(); }

function materialize(base, patch) {
  const out = Object.assign({}, base || {});
  Object.entries(patch || {}).forEach(([key, value]) => {
    if (value && value.__op === "delete") { delete out[key]; return; }
    if (value && value.__op === "inc") { out[key] = Number(out[key] || 0) + Number(value.n || 0); return; }
    if (value && typeof value === "object" && !Array.isArray(value)) out[key] = materialize(out[key], value);
    else out[key] = value;
  });
  return out;
}

function valueOf(row, field) {
  if (!row) return undefined;
  if (!field.includes(".")) return row[field];
  return field.split(".").reduce((item, key) => (item == null ? undefined : item[key]), row);
}

function match(row, filter) {
  const left = valueOf(row, filter.field);
  const right = filter.value;
  if (filter.op === "==") return left === right;
  if (filter.op === "!=") return left !== right;
  if (filter.op === ">") return left > right;
  if (filter.op === ">=") return left >= right;
  if (filter.op === "<") return left < right;
  if (filter.op === "<=") return left <= right;
  if (filter.op === "in") return Array.isArray(right) && right.includes(left);
  if (filter.op === "array-contains") return Array.isArray(left) && left.includes(right);
  return true;
}

function applyQuery(rows, target) {
  let out = rows.slice();
  (target.filters || []).forEach((filter) => { out = out.filter((row) => match(row, filter)); });
  (target.orders || []).forEach((order) => {
    out.sort((a, b) => {
      const av = valueOf(a, order.field);
      const bv = valueOf(b, order.field);
      if (av === bv) return 0;
      const result = av > bv ? 1 : -1;
      return order.direction === "desc" ? -result : result;
    });
  });
  if (target.limitN != null) out = out.slice(0, target.limitN);
  return out;
}

function querySnap(name, rows) {
  const docs = rows.map((row) => ({
    id: String(row.id),
    data: () => row,
    ref: { kind: "doc", name, id: String(row.id) }
  }));
  return {
    docs, size: docs.length, empty: docs.length === 0, metadata: { fromCache: false },
    forEach(fn) { docs.forEach(fn); }
  };
}

function docSnap(ref, row) {
  const exists = !!(row && row.id != null && row.id !== "");
  return { id: ref.id, exists: () => exists, data: () => (exists ? row : undefined), ref };
}

function permsFrom(user) {
  const pages = {};
  const caps = {};
  (user.pages || []).forEach((key) => { pages[key] = true; });
  (user.caps || []).forEach((key) => { caps[key] = true; });
  return { pages, caps };
}

function viewUser(user, profile) {
  const view = {
    id: String(user.userId),
    uid: String(user.userId),
    email: user.email,
    role: user.roleCode,
    department: user.department || "",
    displayName: user.displayName,
    name: user.displayName,
    paul: !!user.paul,
    perms: permsFrom(user)
  };
  if (profile) {
    const extra = Object.assign({}, profile);
    delete extra.id;
    Object.assign(view, extra, { id: view.id, uid: view.uid, email: user.email });
    view._profile = true;
  }
  return view;
}

async function listAccounts() {
  const items = [];
  let page = 1;
  for (;;) {
    const data = await api(`/api/v1/users?page=${page}&size=200`);
    items.push(...(data.items || []));
    if (!data.items || !data.items.length || items.length >= data.total) break;
    page += 1;
  }
  return items;
}

async function loadUsers() {
  const accounts = await listAccounts();
  let profiles = [];
  try {
    const stored = await store.list("userProfiles", 1, 5000);
    profiles = stored.items || [];
  } catch (e) { profiles = []; }
  const byId = new Map(profiles.map((row) => [String(row.id), row]));
  return accounts.map((user) => viewUser(user, byId.get(String(user.userId))));
}

async function load(name) {
  const rows = name === "users" ? await loadUsers() : ((await store.list(name, 1, 5000)).items || []).map((row) => ({ ...row, id: String(row.id) }));
  cache.set(name, rows);
  return rows;
}

function notify(name) {
  const rows = cache.get(name) || [];
  (listeners.get(name) || []).forEach((fn) => fn(rows));
}

async function fetchOne(name, id) {
  if (name === "users") {
    const rows = cache.get(name) || await loadUsers();
    return rows.find((row) => row.uid === String(id)) || null;
  }
  try { return await store.get(name, id); }
  catch (e) { if (e.status === 404) return null; throw e; }
}

async function syncAccount(id, doc) {
  const current = await api("/api/v1/users/" + encodeURIComponent(id));
  const pages = [];
  const caps = [];
  Object.entries((doc.perms && doc.perms.pages) || {}).forEach(([key, on]) => { if (on) pages.push(key); });
  Object.entries((doc.perms && doc.perms.caps) || {}).forEach(([key, on]) => { if (on) caps.push(key); });
  if (doc.role || doc.department || doc.nickname || doc.firstName || doc.resigned != null) {
    await api("/api/v1/users/" + encodeURIComponent(id), {
      method: "PUT",
      body: JSON.stringify({
        email: current.email,
        displayName: doc.nickname || doc.firstName || current.displayName,
        department: doc.department || current.department || "",
        extraDepts: Array.isArray(doc.extraDepts) ? doc.extraDepts.join(",") : (current.extraDepts || ""),
        roleCode: doc.role || current.roleCode || "member",
        positionKey: current.positionKey || "",
        activeFlag: doc.resigned ? "N" : "Y",
        paulFlag: current.paul ? "Y" : "N"
      })
    });
  }
  if (doc.role === "admin" || pages.length || caps.length) {
    try {
      await api("/api/v1/users/" + encodeURIComponent(id) + "/access", {
        method: "PUT",
        body: JSON.stringify({ pages, caps })
      });
    } catch (e) { /* screen permissions stay on the profile document */ }
  }
}

async function saveUser(id, data, merge) {
  let current = {};
  try { current = await store.get("userProfiles", id); } catch (e) { current = {}; }
  const next = materialize(merge ? current : {}, data);
  await store.save("userProfiles", id, next);
  try { await syncAccount(id, next); }
  catch (e) { if (data && (data.perms || data.role)) throw e; }
  await load("users");
  notify("users");
  return { id: String(id) };
}

async function writeDoc(name, id, data, merge) {
  if (name === "users") return saveUser(id, data, merge);
  const base = merge ? (await fetchOne(name, id)) || {} : {};
  const next = materialize(base, data);
  await store.save(name, id, next);
  await load(name);
  notify(name);
  return { id: String(id) };
}

export async function addDoc(col, data) {
  if (col.name === "users") {
    const created = await api("/api/v1/users", {
      method: "POST",
      body: JSON.stringify({
        email: data.email,
        displayName: data.displayName || data.nickname || data.email,
        department: data.department || "",
        roleCode: data.role || "member",
        password: data.password || "123456789",
        activeFlag: "Y",
        paulFlag: "N"
      })
    });
    await saveUser(String(created.userId), data, true);
    return { id: String(created.userId) };
  }
  const created = await store.create(col.name, materialize({}, data));
  await load(col.name);
  notify(col.name);
  return { id: String(created.id) };
}

export function setDoc(ref, data, options) {
  return writeDoc(ref.name, ref.id, data, !!(options && options.merge));
}

export function updateDoc(ref, data) {
  return writeDoc(ref.name, ref.id, data, true);
}

export async function deleteDoc(ref) {
  if (ref.name === "users") {
    await store.remove("userProfiles", ref.id);
    await load("users");
    notify("users");
    return;
  }
  await store.remove(ref.name, ref.id);
  await load(ref.name);
  notify(ref.name);
}

export async function getDoc(ref) {
  if (ref.name === "users") {
    const row = await fetchOne("users", ref.id);
    const exists = !!(row && row._profile);
    return { id: ref.id, exists: () => exists, data: () => (exists ? row : undefined), ref };
  }
  return docSnap(ref, await fetchOne(ref.name, ref.id));
}

export async function getDocs(target) {
  const rows = applyQuery(await load(target.name), target.kind === "col" ? { filters: [], orders: [] } : target);
  return querySnap(target.name, rows);
}

export function onSnapshot(target, next, error) {
  const name = target.name;
  const deliver = (rows) => {
    try {
      if (target.kind === "doc") next(docSnap(target, rows.find((row) => String(row.id) === String(target.id))));
      else next(querySnap(name, applyQuery(rows, target.kind === "col" ? { filters: [], orders: [] } : target)));
    } catch (e) { if (error) error(e); }
  };
  if (!listeners.has(name)) listeners.set(name, new Set());
  listeners.get(name).add(deliver);
  load(name).then(deliver).catch((e) => { if (error) error(e); });
  return () => listeners.get(name).delete(deliver);
}

export function writeBatch() {
  const ops = [];
  return {
    set(ref, data, options) { ops.push({ ref, data, merge: !!(options && options.merge) }); },
    update(ref, data) { ops.push({ ref, data, merge: true }); },
    delete(ref) { ops.push({ ref, delete: true }); },
    async commit() {
      const groups = new Map();
      ops.forEach((op) => {
        if (!groups.has(op.ref.name)) groups.set(op.ref.name, []);
        groups.get(op.ref.name).push(op);
      });
      for (const [name, list] of groups) {
        if (name === "users") {
          for (const op of list) {
            if (op.delete) await deleteDoc(op.ref);
            else await writeDoc(name, op.ref.id, op.data, op.merge);
          }
          continue;
        }
        const items = [];
        for (const op of list) {
          if (op.delete) items.push({ id: op.ref.id, delete: true, data: null });
          else items.push({ id: op.ref.id, delete: false, data: materialize(op.merge ? ((await fetchOne(name, op.ref.id)) || {}) : {}, op.data) });
        }
        await store.batch(name, items);
        await load(name);
        notify(name);
      }
    }
  };
}

export async function runTransaction(_db, fn) {
  const ops = [];
  const tx = {
    async get(ref) { return docSnap(ref, await fetchOne(ref.name, ref.id)); },
    set(ref, data, options) { ops.push({ ref, data, merge: !!(options && options.merge) }); },
    update(ref, data) { ops.push({ ref, data, merge: true }); },
    delete(ref) { ops.push({ ref, delete: true }); }
  };
  const result = await fn(tx);
  const batch = writeBatch();
  ops.forEach((op) => { if (op.delete) batch.delete(op.ref); else batch.set(op.ref, op.data, { merge: op.merge }); });
  await batch.commit();
  return result;
}

async function authAdmin(data) {
  const action = data && data.action;
  if (action === "resetOne") {
    const user = await api("/api/v1/users/" + encodeURIComponent(data.uid));
    await api("/api/v1/users/" + encodeURIComponent(data.uid), {
      method: "PUT",
      body: JSON.stringify({
        email: user.email, displayName: user.displayName, department: user.department || "",
        extraDepts: user.extraDepts || "", roleCode: user.roleCode || "member", positionKey: user.positionKey || "",
        activeFlag: "Y", paulFlag: user.paul ? "Y" : "N", password: "123456789"
      })
    });
    await saveUser(String(data.uid), { mustChangePassword: true, passwordChangedAt: null }, true);
    return { ok: true, email: user.email, uid: String(data.uid) };
  }
  if (action === "seedAll") {
    const accounts = await listAccounts();
    const result = { total: accounts.length, seeded: 0, skipped: 0, failed: 0, skippedEmails: [], failedEmails: [] };
    for (const user of accounts) {
      try {
        const profile = await fetchOne("users", user.userId);
        if (profile && profile.passwordChangedAt) {
          result.skipped += 1;
          result.skippedEmails.push(user.email);
          continue;
        }
        await authAdmin({ action: "resetOne", uid: user.userId });
        result.seeded += 1;
      } catch (e) {
        result.failed += 1;
        result.failedEmails.push(user.email + ": " + (e.message || e));
      }
    }
    return result;
  }
  throw new Error("คำสั่งไม่ถูกต้อง · 无效指令: " + action);
}

export function httpsCallable(_fns, name) {
  return async (data) => {
    if (name === "authAdmin") return { data: await authAdmin(data || {}) };
    throw new Error("Cloud function is not available: " + name);
  };
}
