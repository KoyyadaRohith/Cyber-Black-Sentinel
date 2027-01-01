import { describe, expect, it } from 'vitest';
import { transformData } from '../decode/encodeDecodeService.js';
import {
  MAX_HASH_FILE_BYTES,
  compareHashes,
  hashFile,
  hashText,
} from '../decode/hashAnalyzerService.js';
import {
  AES_GCM_FORMAT_VERSION,
  decryptAesGcm,
  encryptAesGcm,
  generateRandomKeyBase64,
} from '../decode/aesGcmService.js';

describe('Decode Utilities', () => {
  it('handles Base64, URL, Hex, HTML Entities, and Unicode encode/decode with validation', () => {
    const b64 = transformData({ format: 'base64', mode: 'encode', input: 'Cyber Sentinel 🛡️' });
    expect(transformData({ format: 'base64', mode: 'decode', input: b64.output }).output).toBe(
      'Cyber Sentinel 🛡️'
    );
    expect(() => transformData({ format: 'base64', mode: 'decode', input: 'not!valid' })).toThrow();

    const urlEnc = transformData({ format: 'url', mode: 'encode', input: 'a=1&b=hello world' });
    expect(urlEnc.output).toBe('a%3D1%26b%3Dhello%20world');
    expect(transformData({ format: 'url', mode: 'decode', input: urlEnc.output }).output).toBe(
      'a=1&b=hello world'
    );
    expect(() => transformData({ format: 'url', mode: 'decode', input: '%E0%A4%A' })).toThrow();

    const hexEnc = transformData({ format: 'hex', mode: 'encode', input: 'SOC' });
    expect(hexEnc.output).toBe('534f43');
    expect(transformData({ format: 'hex', mode: 'decode', input: '53 4f 43' }).output).toBe('SOC');
    expect(() => transformData({ format: 'hex', mode: 'decode', input: 'abc' })).toThrow();

    const htmlEnc = transformData({
      format: 'html',
      mode: 'encode',
      input: '<script>"XSS"</script>',
    });
    expect(htmlEnc.output).toBe('&lt;script&gt;&quot;XSS&quot;&lt;/script&gt;');
    expect(transformData({ format: 'html', mode: 'decode', input: htmlEnc.output }).output).toBe(
      '<script>"XSS"</script>'
    );

    const uniEnc = transformData({ format: 'unicode', mode: 'encode', input: 'A🛡️' });
    expect(uniEnc.output).toBe('\\u0041\\u{1f6e1}\\ufe0f');
    expect(transformData({ format: 'unicode', mode: 'decode', input: uniEnc.output }).output).toBe(
      'A🛡️'
    );
  });

  it('computes RFC/NIST test vectors for MD5, SHA-1, SHA-256 and compares hashes', async () => {
    expect((await hashText('', 'MD5')).hash).toBe('d41d8cd98f00b204e9800998ecf8427e');
    expect((await hashText('abc', 'MD5')).hash).toBe('900150983cd24fb0d6963f7d28e17f72');
    expect((await hashText('abc', 'SHA-1')).hash).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect((await hashText('abc', 'SHA-256')).hash).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );

    const mockFile = {
      name: 'sample.txt',
      size: 3,
      arrayBuffer: async () => new TextEncoder().encode('abc').buffer,
    };
    const fileRes = await hashFile(mockFile, 'SHA-256');
    expect(fileRes.hash).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');

    await expect(
      hashFile({ name: 'big.bin', size: MAX_HASH_FILE_BYTES + 1, arrayBuffer: async () => new ArrayBuffer(0) }, 'SHA-256')
    ).rejects.toThrow();

    const cmp = compareHashes(
      'BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD',
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      'SHA-256'
    );
    expect(cmp.match).toBe(true);
    expect(() => compareHashes('short', 'short', 'SHA-256')).toThrow();
  });

  it('encrypts and decrypts with AES-256-GCM using unique IV/salt and rejects tampering', async () => {
    const rawKey = generateRandomKeyBase64();
    const enc1 = await encryptAesGcm({ plaintext: 'Top Secret IOC', rawKeyBase64: rawKey });
    const enc2 = await encryptAesGcm({ plaintext: 'Top Secret IOC', rawKeyBase64: rawKey });
    expect(enc1.envelope.version).toBe(AES_GCM_FORMAT_VERSION);
    expect(enc1.envelope.iv).not.toBe(enc2.envelope.iv);

    const dec = await decryptAesGcm({ payloadText: enc1.serialized, rawKeyBase64: rawKey });
    expect(dec).toBe('Top Secret IOC');

    // Wrong key & tampered ciphertext must fail authentication
    const wrongKey = generateRandomKeyBase64();
    await expect(
      decryptAesGcm({ payloadText: enc1.serialized, rawKeyBase64: wrongKey })
    ).rejects.toThrow(/authentication failed/i);

    const tampered = {
      ...enc1.envelope,
      ciphertext: 'AAAA' + enc1.envelope.ciphertext.slice(4),
    };
    await expect(
      decryptAesGcm({ payloadText: JSON.stringify(tampered), rawKeyBase64: rawKey })
    ).rejects.toThrow(/authentication failed/i);
  });
});
