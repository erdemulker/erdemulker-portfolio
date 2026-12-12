// Everything is one JSON document in this browser's storage. Nothing is sent anywhere.

const KEY = 'lean-plan';
const APP = 'lean-plan';
const SECTIONS = ['settings', 'weighIns', 'scans', 'foods', 'exercises', 'lists'];
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

export const LIMITS = { weight: { min: 30, max: 300, start: 80 }, fat: { min: 3, max: 70, start: 20 } };
const within = (n, { min, max }) => typeof n === 'number' && n >= min && n <= max;

const empty = () => Object.fromEntries(SECTIONS.map((name) => [name, {}]));

function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return empty();
  try {
    const saved = JSON.parse(raw);
    if (!isObject(saved)) throw new Error('not a document');
    return { ...empty(), ...saved };
  } catch {
    // Keep the unreadable copy instead of writing over it.
    localStorage.setItem(`${KEY}-unreadable`, raw);
    return empty();
  }
}

let data = load();

function commit(next) {
  localStorage.setItem(KEY, JSON.stringify(next)); // throws when storage is full or blocked
  data = next;
}

export const settings = () => data.settings;
export const weighIn = (date) => data.weighIns[date];
export const weighIns = () => Object.entries(data.weighIns)
  .map(([date, entry]) => ({ date, ...entry }))
  .sort((a, b) => a.date.localeCompare(b.date));

export function saveWeighIn(date, entry) {
  commit({ ...data, weighIns: { ...data.weighIns, [date]: entry } });
}
export function deleteWeighIn(date) {
  const { [date]: _, ...rest } = data.weighIns;
  commit({ ...data, weighIns: rest });
}

// Backup
export const backupText = () => JSON.stringify({ app: APP, version: 1, savedAt: new Date().toISOString(), ...data }, null, 2);
export const lastBackup = () => localStorage.getItem(`${KEY}-backup`);
export const markBackup = (date) => localStorage.setItem(`${KEY}-backup`, date);

// Reads a backup file. Throws a message that can be shown as is.
export function readBackup(text) {
  let file;
  try { file = JSON.parse(text); } catch { throw new Error('This file can’t be read.'); }
  if (!isObject(file) || file.app !== APP) throw new Error('This isn’t a Lean plan backup.');
  if (file.version !== 1) throw new Error('This backup is from a newer version.');

  const sections = {};
  for (const name of SECTIONS) {
    if (file[name] === undefined) continue;
    if (!isObject(file[name])) throw new Error('This backup is damaged.');
    sections[name] = file[name];
  }
  for (const [date, entry] of Object.entries(sections.weighIns ?? {})) {
    const ok = /^\d{4}-\d\d-\d\d$/.test(date) && !Number.isNaN(Date.parse(date)) && isObject(entry)
      && within(entry.weight, LIMITS.weight) && (entry.fat === null || within(entry.fat, LIMITS.fat));
    if (!ok) throw new Error(`This backup has an invalid entry for ${date}.`);
  }
  const dates = Object.keys(sections.weighIns ?? {});
  const same = (a, b) => a.weight === b.weight && a.fat === b.fat;
  return {
    sections,
    added: dates.filter((d) => !data.weighIns[d]).length,
    replaced: dates.filter((d) => data.weighIns[d] && !same(data.weighIns[d], sections.weighIns[d])).length,
  };
}

// Adds the file to what's here. Days that aren't in the file are kept.
export function restore({ sections }) {
  const next = { ...data };
  for (const [name, values] of Object.entries(sections)) next[name] = { ...data[name], ...values };
  commit(next);
}
