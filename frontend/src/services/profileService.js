import apiClient from './apiClient.js';

export function deriveProfileInitials(displayName, email) {
  const source = (displayName || email || 'Analyst').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function validateDisplayName(name) {
  const trimmed = (name || '').trim();
  if (!trimmed) {
    return { valid: false, value: '', error: 'Display name is required.' };
  }
  if (trimmed.length < 2) {
    return { valid: false, value: trimmed, error: 'Display name must be at least 2 characters.' };
  }
  if (trimmed.length > 120) {
    return { valid: false, value: trimmed, error: 'Display name must be 120 characters or fewer.' };
  }
  return { valid: true, value: trimmed, error: '' };
}

export function formatProfileTimestamp(ts) {
  if (!ts) return 'Unavailable';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return 'Unavailable';
  return d.toLocaleString();
}

export function formatJoinedDate(ts) {
  if (!ts) return 'Unavailable';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return 'Unavailable';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const PROFILE_EXTRAS_PREFIX = 'cbs_profile_extras_';

export function getProfileExtras(userId) {
  if (!userId) return {};
  try {
    const raw = window.localStorage.getItem(`${PROFILE_EXTRAS_PREFIX}${userId}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveProfileExtras(userId, extras) {
  if (!userId) return;
  try {
    window.localStorage.setItem(
      `${PROFILE_EXTRAS_PREFIX}${userId}`,
      JSON.stringify(extras || {})
    );
  } catch {
    // ignore storage errors
  }
}

export function computeProfileCompletion(fields) {
  const checks = [
    { key: 'photo', label: 'photo', done: Boolean(fields?.avatarUrl) },
    { key: 'fullName', label: 'name', done: Boolean(fields?.fullName?.trim()) },
    { key: 'username', label: 'username', done: Boolean(fields?.username?.trim()) },
    { key: 'phone', label: 'phone', done: Boolean(fields?.phone?.trim()) },
    { key: 'title', label: 'title', done: Boolean(fields?.title?.trim()) },
    { key: 'location', label: 'location', done: Boolean(fields?.location?.trim()) },
    { key: 'bio', label: 'bio', done: Boolean(fields?.bio?.trim()) },
  ];
  const completed = checks.filter((c) => c.done).length;
  const percent = Math.round((completed / checks.length) * 100);
  const missing = checks.filter((c) => !c.done).map((c) => c.label);
  return { percent, missing };
}

export async function getProfile() {
  const { data } = await apiClient.get('/api/v1/profile');
  return data?.data ?? data;
}

export async function updateProfileDisplayName(displayName) {
  const check = validateDisplayName(displayName);
  if (!check.valid) {
    throw new Error(check.error);
  }
  const { data } = await apiClient.patch('/api/v1/profile', {
    display_name: check.value,
  });
  return data?.data ?? data;
}

export async function updateProfile(payload) {
  const body = { ...payload };
  if ('display_name' in body) {
    const check = validateDisplayName(body.display_name);
    if (!check.valid) {
      throw new Error(check.error);
    }
    body.display_name = check.value;
  }
  const { data } = await apiClient.put('/api/v1/profile', body);
  return data?.data ?? data;
}

export async function deleteProfile() {
  const { data } = await apiClient.delete('/api/v1/profile');
  return data?.data ?? data;
}

export async function getAccountInfo() {
  const { data } = await apiClient.get('/api/v1/profile/account');
  return data?.data ?? data;
}

export async function getProfileActivity() {
  const { data } = await apiClient.get('/api/v1/profile/activity');
  return data?.data ?? data;
}

export const ALLOWED_AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const MAX_AVATAR_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

export function validateAvatarFile(file) {
  if (!file) {
    return { valid: false, error: 'Please select an image file.' };
  }
  if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
    return { valid: false, error: 'Only PNG, JPEG, and WebP images are allowed.' };
  }
  if (file.size > MAX_AVATAR_SIZE_BYTES) {
    return { valid: false, error: 'Avatar image must be 2 MB or smaller.' };
  }
  return { valid: true, error: '' };
}

export async function uploadAvatar(file) {
  const check = validateAvatarFile(file);
  if (!check.valid) {
    throw new Error(check.error);
  }
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await apiClient.post('/api/v1/profile/avatar', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data?.data ?? data;
}

export async function getAvatarBlobUrl() {
  try {
    const response = await apiClient.get('/api/v1/profile/avatar', {
      responseType: 'blob',
    });
    if (response?.data && response.data.size > 0) {
      return URL.createObjectURL(response.data);
    }
    return '';
  } catch {
    return '';
  }
}

export async function deleteAvatar() {
  const { data } = await apiClient.delete('/api/v1/profile/avatar');
  return data?.data ?? data;
}
