export const AES_GCM_FORMAT_VERSION = 'cbs-aes-gcm-v1';
export const PBKDF2_ITERATIONS = 600000; // OWASP 2023+ PBKDF2-HMAC-SHA256 recommendation
const SALT_BYTES = 16; // 128-bit
const IV_BYTES = 12; // 96-bit recommended for AES-GCM

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

function getSubtle() {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API (crypto.subtle) is unavailable in this environment.');
  }
  return subtle;
}

function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64, label) {
  try {
    const binary = atob((b64 || '').trim());
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    throw new Error(`Invalid Base64 encoding for ${label}.`);
  }
}

export function generateRandomKeyBase64() {
  const keyBytes = new Uint8Array(32); // 256-bit
  globalThis.crypto.getRandomValues(keyBytes);
  return bytesToBase64(keyBytes);
}

async function importRawAesKey(rawKeyBase64, usages) {
  const keyBytes = base64ToBytes(rawKeyBase64, '256-bit key');
  if (keyBytes.length !== 32) {
    throw new Error('Raw AES-256 key must decode to exactly 32 bytes (256 bits).');
  }
  return getSubtle().importKey('raw', keyBytes, { name: 'AES-GCM', length: 256 }, false, usages);
}

async function derivePassphraseKey(passphrase, salt, iterations, usages) {
  const subtle = getSubtle();
  const baseKey = await subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    usages
  );
}

export async function encryptAesGcm({ plaintext, passphrase = '', rawKeyBase64 = '' }) {
  if (typeof plaintext !== 'string' || !plaintext.length) {
    throw new Error('Plaintext input is required for encryption.');
  }

  const useRawKey = Boolean(rawKeyBase64.trim());
  if (!useRawKey && !passphrase) {
    throw new Error('Provide a passphrase or a 256-bit key.');
  }

  const iv = new Uint8Array(IV_BYTES);
  globalThis.crypto.getRandomValues(iv);

  let salt = null;
  let key;
  if (useRawKey) {
    key = await importRawAesKey(rawKeyBase64, ['encrypt']);
  } else {
    salt = new Uint8Array(SALT_BYTES);
    globalThis.crypto.getRandomValues(salt);
    key = await derivePassphraseKey(passphrase, salt, PBKDF2_ITERATIONS, ['encrypt']);
  }

  const cipherBuffer = await getSubtle().encrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    key,
    encoder.encode(plaintext)
  );

  const envelope = {
    version: AES_GCM_FORMAT_VERSION,
    algorithm: 'AES-256-GCM',
    kdf: useRawKey ? 'RAW-256' : 'PBKDF2-SHA256',
    iterations: useRawKey ? null : PBKDF2_ITERATIONS,
    salt: salt ? bytesToBase64(salt) : null,
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
  };

  return {
    envelope,
    serialized: JSON.stringify(envelope, null, 2),
  };
}

export async function decryptAesGcm({ payloadText, passphrase = '', rawKeyBase64 = '' }) {
  let envelope;
  try {
    envelope = JSON.parse((payloadText || '').trim());
  } catch {
    throw new Error('Encrypted payload must be valid JSON.');
  }

  if (!envelope || envelope.version !== AES_GCM_FORMAT_VERSION || envelope.algorithm !== 'AES-256-GCM') {
    throw new Error(`Unsupported or missing encrypted payload format (expected ${AES_GCM_FORMAT_VERSION}).`);
  }
  if (!envelope.iv || !envelope.ciphertext) {
    throw new Error('Encrypted payload is missing required IV or ciphertext.');
  }

  const iv = base64ToBytes(envelope.iv, 'IV');
  if (iv.length !== IV_BYTES) {
    throw new Error('Invalid AES-GCM IV length (expected 12 bytes / 96 bits).');
  }
  const ciphertextBytes = base64ToBytes(envelope.ciphertext, 'ciphertext');

  let key;
  if (envelope.kdf === 'RAW-256') {
    if (!rawKeyBase64.trim()) {
      throw new Error('This payload was encrypted with a raw 256-bit key; please provide that key.');
    }
    key = await importRawAesKey(rawKeyBase64, ['decrypt']);
  } else if (envelope.kdf === 'PBKDF2-SHA256') {
    if (!passphrase) {
      throw new Error('Passphrase is required to decrypt this payload.');
    }
    if (!envelope.salt || !envelope.iterations) {
      throw new Error('Encrypted payload is missing PBKDF2 salt or iteration count.');
    }
    const salt = base64ToBytes(envelope.salt, 'salt');
    key = await derivePassphraseKey(passphrase, salt, Number(envelope.iterations), ['decrypt']);
  } else {
    throw new Error(`Unsupported key derivation mode '${envelope.kdf}'.`);
  }

  let plainBuffer;
  try {
    plainBuffer = await getSubtle().decrypt(
      { name: 'AES-GCM', iv, tagLength: 128 },
      key,
      ciphertextBytes
    );
  } catch {
    throw new Error('AES-GCM authentication failed: incorrect key/passphrase or modified ciphertext.');
  }

  return decoder.decode(new Uint8Array(plainBuffer));
}
