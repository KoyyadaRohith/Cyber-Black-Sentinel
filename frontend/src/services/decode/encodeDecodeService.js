const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

export const ENCODE_FORMATS = [
  { id: 'base64', label: 'Base64', sampleEncoded: 'eyJ1c2VyIjoiYW5hbHlzdCIsInJvbGUiOiJTT0NfQW5hbHlzdCJ9', samplePlain: '{"user":"analyst","role":"SOC_Analyst"}' },
  { id: 'url', label: 'URL Encoding', sampleEncoded: 'https%3A%2F%2Fexample.com%2Flogin%3Fnext%3D%2Fadmin%26id%3D42', samplePlain: 'https://example.com/login?next=/admin&id=42' },
  { id: 'hex', label: 'Hexadecimal', sampleEncoded: '437962657220426c61636b2053656e74696e656c', samplePlain: 'Cyber Black Sentinel' },
  { id: 'html', label: 'HTML Entities', sampleEncoded: '&lt;script&gt;alert(&quot;XSS&quot;)&lt;/script&gt;', samplePlain: '<script>alert("XSS")</script>' },
  { id: 'unicode', label: 'Unicode', sampleEncoded: '\\u0053\\u004f\\u0043\\u0020\\u{1f6e1}', samplePlain: 'SOC \u{1f6e1}' },
];

function bytesToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const cleaned = b64.replace(/\s+/g, '');
  if (!cleaned) {
    throw new Error('Base64 input is empty.');
  }
  if (cleaned.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(cleaned)) {
    throw new Error('Invalid Base64 format or padding.');
  }
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

const NAMED_ENCODE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const NAMED_DECODE_MAP = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
};

function encodeHtmlEntities(str) {
  return Array.from(str)
    .map((ch) => {
      if (NAMED_ENCODE_MAP[ch]) return NAMED_ENCODE_MAP[ch];
      const cp = ch.codePointAt(0);
      if (cp > 127) return `&#${cp};`;
      return ch;
    })
    .join('');
}

function decodeHtmlEntities(str) {
  return str.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (full, body) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      const cp = parseInt(body.slice(2), 16);
      if (!Number.isNaN(cp) && cp >= 0 && cp <= 0x10ffff) {
        return String.fromCodePoint(cp);
      }
      return full;
    }
    if (body.startsWith('#')) {
      const cp = parseInt(body.slice(1), 10);
      if (!Number.isNaN(cp) && cp >= 0 && cp <= 0x10ffff) {
        return String.fromCodePoint(cp);
      }
      return full;
    }
    const lower = body.toLowerCase();
    return lower in NAMED_DECODE_MAP ? NAMED_DECODE_MAP[lower] : full;
  });
}

function encodeUnicodeEscapes(str) {
  return Array.from(str)
    .map((ch) => {
      const cp = ch.codePointAt(0);
      if (cp <= 0xffff) {
        return `\\u${cp.toString(16).padStart(4, '0')}`;
      }
      return `\\u{${cp.toString(16)}}`;
    })
    .join('');
}

function decodeUnicodeEscapes(str) {
  return str.replace(/\\u\{([0-9a-fA-F]+)\}|\\u([0-9a-fA-F]{4})/g, (full, braced, four) => {
    const hex = braced || four;
    const cp = parseInt(hex, 16);
    if (Number.isNaN(cp) || cp < 0 || cp > 0x10ffff) {
      throw new Error(`Invalid Unicode code point: ${full}`);
    }
    return String.fromCodePoint(cp);
  });
}

export function transformData({ format, mode, input }) {
  if (typeof input !== 'string' || input.length === 0) {
    throw new Error('Input text is required.');
  }

  let output = '';
  let detail = '';

  if (format === 'base64') {
    if (mode === 'encode') {
      output = bytesToBase64(encoder.encode(input));
      detail = 'Encoded UTF-8 text to Base64.';
    } else {
      const bytes = base64ToBytes(input);
      try {
        output = decoder.decode(bytes);
      } catch {
        throw new Error('Decoded Base64 bytes do not form valid UTF-8 text.');
      }
      detail = 'Decoded Base64 to UTF-8 text.';
    }
  } else if (format === 'url') {
    if (mode === 'encode') {
      output = encodeURIComponent(input);
      detail = 'Encoded URL component.';
    } else {
      try {
        output = decodeURIComponent(input);
      } catch {
        throw new Error('Malformed percent-encoded URL sequence.');
      }
      detail = 'Decoded URL component.';
    }
  } else if (format === 'hex') {
    if (mode === 'encode') {
      const bytes = encoder.encode(input);
      output = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      detail = `Encoded ${bytes.length} UTF-8 bytes to hexadecimal.`;
    } else {
      const cleaned = input.replace(/[\s:]+/g, '');
      if (!cleaned || cleaned.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(cleaned)) {
        throw new Error('Invalid hexadecimal input: must contain even-length hex byte pairs (0-9, a-f).');
      }
      const bytes = new Uint8Array(cleaned.length / 2);
      for (let i = 0; i < cleaned.length; i += 2) {
        bytes[i / 2] = parseInt(cleaned.slice(i, i + 2), 16);
      }
      try {
        output = decoder.decode(bytes);
      } catch {
        throw new Error('Decoded hexadecimal bytes do not form valid UTF-8 text.');
      }
      detail = `Decoded ${bytes.length} bytes from hexadecimal.`;
    }
  } else if (format === 'html') {
    if (mode === 'encode') {
      output = encodeHtmlEntities(input);
      detail = 'Encoded HTML entities as plain text.';
    } else {
      output = decodeHtmlEntities(input);
      detail = 'Decoded HTML entities to plain text (not rendered as live HTML).';
    }
  } else if (format === 'unicode') {
    if (mode === 'encode') {
      output = encodeUnicodeEscapes(input);
      const codePoints = Array.from(input)
        .map((c) => `U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`)
        .join(' ');
      detail = `Code points: ${codePoints}`;
    } else {
      output = decodeUnicodeEscapes(input);
      const codePoints = Array.from(output)
        .map((c) => `U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`)
        .join(' ');
      detail = `Decoded Unicode escapes. Code points: ${codePoints}`;
    }
  } else {
    throw new Error(`Unsupported format '${format}'.`);
  }

  return {
    output,
    format,
    mode,
    outputBytes: encoder.encode(output).length,
    detail,
  };
}
