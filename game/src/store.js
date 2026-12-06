// What the game remembers between visits: the best score, the last sector flown and whether the
// sound is muted. A voyage in progress is never saved. Storage can be unavailable (private
// windows, some file:// pages), so every access is guarded and the game plays on without it.
const KEY = 'lantern-moth.v1';

export function loadRecord() {
  try {
    const raw = window.localStorage.getItem(KEY);
    const data = raw ? JSON.parse(raw) : {};
    return { best: Number(data.best) || 0, lastSeed: Number.isInteger(data.lastSeed) ? data.lastSeed : null, muted: !!data.muted };
  } catch {
    return { best: 0, lastSeed: null, muted: false };
  }
}

export function saveRecord(record) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ best: record.best, lastSeed: record.lastSeed, muted: record.muted }));
  } catch {
    // No storage: the record lasts for this visit only.
  }
}
