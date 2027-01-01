export const HASH_ALGORITHMS = [
  { id: 'SHA-256', label: 'SHA-256 (Recommended)', hexLength: 64, legacy: false },
  { id: 'SHA-1', label: 'SHA-1 (Legacy)', hexLength: 40, legacy: true },
  { id: 'MD5', label: 'MD5 (Legacy)', hexLength: 32, legacy: true },
];

export const MAX_HASH_FILE_BYTES = 50 * 1024 * 1024; // 50 MB safe browser memory cap

const encoder = new TextEncoder();

// Pure-JS RFC 1321 MD5 implementation over Uint8Array (no external dependencies)
const MD5_S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const MD5_K = Array.from({ length: 64 }, (_, i) =>
  Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0
);

export function md5Bytes(inputBytes) {
  const origLen = inputBytes.length;
  const bitLen = origLen * 8;
  const padLen = ((56 - ((origLen + 1) % 64)) + 64) % 64;
  const totalLen = origLen + 1 + padLen + 8;
  const buf = new Uint8Array(totalLen);
  buf.set(inputBytes);
  buf[origLen] = 0x80;

  const view = new DataView(buf.buffer);
  view.setUint32(totalLen - 8, bitLen >>> 0, true);
  view.setUint32(totalLen - 4, Math.floor(bitLen / 0x100000000) >>> 0, true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  for (let offset = 0; offset < totalLen; offset += 64) {
    const M = new Uint32Array(16);
    for (let j = 0; j < 16; j += 1) {
      M[j] = view.getUint32(offset + j * 4, true);
    }

    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;

    for (let i = 0; i < 64; i += 1) {
      let F;
      let g;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }

      F = (F + A + MD5_K[i] + M[g]) >>> 0;
      A = D;
      D = C;
      C = B;
      const s = MD5_S[i];
      B = (B + ((F << s) | (F >>> (32 - s)))) >>> 0;
    }

    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }

  const out = new Uint8Array(16);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, a0, true);
  outView.setUint32(4, b0, true);
  outView.setUint32(8, c0, true);
  outView.setUint32(12, d0, true);
  return Array.from(out, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function digestBytes(bytes, algorithm) {
  if (algorithm === 'MD5') {
    return md5Bytes(bytes);
  }
  if (algorithm !== 'SHA-1' && algorithm !== 'SHA-256') {
    throw new Error(`Unsupported hash algorithm '${algorithm}'.`);
  }
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API (crypto.subtle) is unavailable in this environment.');
  }
  const digest = await subtle.digest(algorithm, bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashText(text, algorithm = 'SHA-256') {
  if (typeof text !== 'string') {
    throw new Error('Text input must be a string.');
  }
  const bytes = encoder.encode(text);
  const hex = await digestBytes(bytes, algorithm);
  return {
    algorithm,
    hash: hex,
    inputType: 'text',
    sizeBytes: bytes.length,
  };
}

export async function hashFile(file, algorithm = 'SHA-256') {
  if (!file) {
    throw new Error('Please select a file to hash.');
  }
  if (file.size > MAX_HASH_FILE_BYTES) {
    throw new Error('File exceeds the 50 MB browser hashing limit.');
  }
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const hex = await digestBytes(bytes, algorithm);
  return {
    algorithm,
    hash: hex,
    inputType: 'file',
    filename: file.name,
    sizeBytes: file.size,
  };
}

export function compareHashes(hashA, hashB, algorithm = 'SHA-256') {
  const meta = HASH_ALGORITHMS.find((a) => a.id === algorithm);
  if (!meta) {
    throw new Error(`Unsupported hash algorithm '${algorithm}'.`);
  }
  const normA = (hashA || '').trim().toLowerCase();
  const normB = (hashB || '').trim().toLowerCase();
  const hexRe = new RegExp(`^[0-9a-f]{${meta.hexLength}}$`);

  if (!hexRe.test(normA)) {
    throw new Error(`Original hash must be a valid ${meta.hexLength}-character ${algorithm} hex string.`);
  }
  if (!hexRe.test(normB)) {
    throw new Error(`Comparison hash must be a valid ${meta.hexLength}-character ${algorithm} hex string.`);
  }

  const match = normA === normB;
  return {
    match,
    algorithm,
    normalizedA: normA,
    normalizedB: normB,
    note: match
      ? 'Hashes match (case-normalized). Note: matching hashes confirm identical bytes, not that an unknown file is safe.'
      : 'Hashes do not match.',
  };
}
