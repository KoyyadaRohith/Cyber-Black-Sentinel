const WATCHLIST_KEY = 'cbs_decode_watchlist_v1';
const HISTORY_KEY = 'cbs_decode_history_v1';
const MAX_HISTORY_ITEMS = 100;

function readList(key) {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeList(key, items) {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, JSON.stringify(items));
    }
  } catch {
    // ignore storage quota errors
  }
}

// ── Watchlist (user-approved non-sensitive outputs only) ──────────────────

export function getDecodeWatchlist() {
  return readList(WATCHLIST_KEY);
}

export function addDecodeWatchlistItem({ name, tool, operation, value }) {
  const items = readList(WATCHLIST_KEY);
  const created = {
    id: `dwl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: String(name || `${tool} Result`).trim(),
    tool: String(tool || 'Decode'),
    operation: String(operation || 'Operation'),
    value: String(value || ''),
    createdAt: new Date().toISOString(),
  };
  const next = [created, ...items];
  writeList(WATCHLIST_KEY, next);
  return next;
}

export function removeDecodeWatchlistItem(id) {
  const next = readList(WATCHLIST_KEY).filter((it) => it.id !== id);
  writeList(WATCHLIST_KEY, next);
  return next;
}

// ── Investigation History (metadata ONLY — never stores inputs/keys/plaintext)

export function getDecodeHistory() {
  return readList(HISTORY_KEY);
}

export function addDecodeHistoryItem({ utility, operation }) {
  const items = readList(HISTORY_KEY);
  const created = {
    id: `dh-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    tool: String(utility || 'Decode'),
    operation: String(operation || 'Operation'),
    createdAt: new Date().toISOString(),
  };
  const next = [created, ...items].slice(0, MAX_HISTORY_ITEMS);
  writeList(HISTORY_KEY, next);
  return next;
}

export function removeDecodeHistoryItem(id) {
  const next = readList(HISTORY_KEY).filter((it) => it.id !== id);
  writeList(HISTORY_KEY, next);
  return next;
}

export function clearDecodeHistory() {
  writeList(HISTORY_KEY, []);
  return [];
}
