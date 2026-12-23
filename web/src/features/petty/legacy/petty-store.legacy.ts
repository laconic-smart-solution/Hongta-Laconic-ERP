// @ts-nocheck
// Port of the store half of the old client's js/api/firestore-compat.js: the document API the petty
// cash code was written against, backed by /api/v1/store.
import { storeCreate, storeGet, storeList, storeRemove, storeSave, storeBatch } from "@/shared/services/store.service";

const cache = new Map();
const listeners = new Map();

export const db = {};

export function collection(_db, name) { return { kind: "col", name }; }

export function doc(parent, a, b) {
  if (parent && parent.kind === "col") return { kind: "doc", name: parent.name, id: a == null ? null : String(a) };
  return { kind: "doc", name: a, id: b == null ? null : String(b) };
}

export function where(field, op, value) { return { type: "where", field, op, value }; }

export function query(col, ...parts) {
  return { kind: "query", name: col.name, filters: parts.filter((part) => part?.type === "where") };
}

export function serverTimestamp() { return new Date().toISOString(); }

function materialize(base, patch) {
  const out = { ...(base || {}) };
  Object.entries(patch || {}).forEach(([key, value]) => {
    if (value && typeof value === "object" && !Array.isArray(value)) out[key] = materialize(out[key], value);
    else out[key] = value;
  });
  return out;
}

const matches = (row, filters = []) => filters.every((f) => f.op !== "==" || row[f.field] === f.value);

function querySnap(name, rows) {
  const docs = rows.map((row) => ({ id: String(row.id), data: () => row, ref: { kind: "doc", name, id: String(row.id) } }));
  return { docs, size: docs.length, empty: docs.length === 0, forEach(fn) { docs.forEach(fn); } };
}

function docSnap(ref, row) {
  const exists = !!(row && row.id != null && row.id !== "");
  return { id: ref.id, exists: () => exists, data: () => (exists ? row : undefined), ref };
}

async function load(name) {
  const rows = (await storeList(name)).map((row) => ({ ...row, id: String(row.id) }));
  cache.set(name, rows);
  return rows;
}

function notify(name) {
  const rows = cache.get(name) || [];
  (listeners.get(name) || []).forEach((fn) => fn(rows));
}

// Only a missing document reads as empty; any other failure must stop the write that depends on it.
async function fetchOne(name, id) {
  try { return await storeGet(name, id); }
  catch (error) {
    if (/not found|404/i.test(String(error?.message))) return null;
    throw error;
  }
}

async function writeDoc(name, id, data, merge) {
  const base = merge ? (await fetchOne(name, id)) || {} : {};
  await storeSave(name, id, materialize(base, data));
  await load(name);
  notify(name);
  return { id: String(id) };
}

export async function getDoc(ref) { return docSnap(ref, await fetchOne(ref.name, ref.id)); }

export async function addDoc(col, data) {
  const created = await storeCreate(col.name, materialize({}, data));
  await load(col.name);
  notify(col.name);
  return { id: String(created.id) };
}

export function setDoc(ref, data, options) {
  return writeDoc(ref.name, ref.id, data, !!options?.merge);
}

export async function deleteDoc(ref) {
  await storeRemove(ref.name, ref.id);
  await load(ref.name);
  notify(ref.name);
}

export function onSnapshot(target, next, error) {
  const name = target.name;
  const deliver = (rows) => {
    try {
      if (target.kind === "doc") next(docSnap(target, rows.find((row) => String(row.id) === String(target.id))));
      else next(querySnap(name, rows.filter((row) => matches(row, target.filters))));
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
    set(ref, data, options) { ops.push({ ref, data, merge: !!options?.merge }); },
    update(ref, data) { ops.push({ ref, data, merge: true }); },
    delete(ref) { ops.push({ ref, delete: true }); },
    async commit() {
      const groups = new Map();
      ops.forEach((op) => {
        if (!groups.has(op.ref.name)) groups.set(op.ref.name, []);
        groups.get(op.ref.name).push(op);
      });
      for (const [name, list] of groups) {
        const items = [];
        for (const op of list) {
          if (op.delete) items.push({ id: op.ref.id, delete: true });
          else items.push({ id: op.ref.id, data: materialize(op.merge ? (await fetchOne(name, op.ref.id)) || {} : {}, op.data) });
        }
        await storeBatch(name, items);
        await load(name);
        notify(name);
      }
    },
  };
}

export async function runTransaction(_db, fn) {
  const batch = writeBatch();
  return Promise.resolve(
    fn({
      async get(ref) { return docSnap(ref, await fetchOne(ref.name, ref.id)); },
      set(ref, data, options) { batch.set(ref, data, options); },
      update(ref, data) { batch.update(ref, data); },
      delete(ref) { batch.delete(ref); },
    }),
  ).then(async (result) => {
    await batch.commit();
    return result;
  });
}
