const WATCHLIST_KEY = 'cbs_ti_watchlist_v1';

function readStorage() {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(WATCHLIST_KEY) : null;
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStorage(items) {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(WATCHLIST_KEY, JSON.stringify(items));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function getWatchlist() {
  return readStorage();
}

export function addToWatchlist(entry) {
  const items = readStorage();
  const indicator = String(entry.indicator || '').trim();
  const type = String(entry.type || 'ip').toLowerCase();
  if (!indicator) return items;

  const existingIdx = items.findIndex(
    (it) => it.indicator.toLowerCase() === indicator.toLowerCase() && it.type === type
  );
  const now = new Date().toISOString();

  if (existingIdx >= 0) {
    const updated = {
      ...items[existingIdx],
      title: entry.title || items[existingIdx].title,
      source: entry.source || items[existingIdx].source,
      investigationId: entry.investigationId || items[existingIdx].investigationId,
      snapshot: entry.snapshot ?? items[existingIdx].snapshot,
      updatedAt: now,
    };
    const next = [...items];
    next[existingIdx] = updated;
    writeStorage(next);
    return next;
  }

  const created = {
    id: `wl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    indicator,
    type,
    title: entry.title || `${type.toUpperCase()}: ${indicator}`,
    source: entry.source || 'Threat Intelligence',
    priority: entry.priority || 'Medium',
    status: entry.status || 'Monitoring',
    notes: entry.notes || '',
    investigationId: entry.investigationId || null,
    snapshot: entry.snapshot || null,
    createdAt: now,
    updatedAt: now,
  };
  const next = [created, ...items];
  writeStorage(next);
  return next;
}

export function updateWatchlistItem(id, patch) {
  const items = readStorage();
  const next = items.map((it) =>
    it.id === id
      ? {
          ...it,
          ...patch,
          updatedAt: new Date().toISOString(),
        }
      : it
  );
  writeStorage(next);
  return next;
}

export function removeFromWatchlist(id) {
  const next = readStorage().filter((it) => it.id !== id);
  writeStorage(next);
  return next;
}
