import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  Key,
  Lock,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  PBKDF2_ITERATIONS,
  decryptAesGcm,
  encryptAesGcm,
  generateRandomKeyBase64,
} from '../../services/decode/aesGcmService.js';
import AddToWatchlistModal from './AddToWatchlistModal.jsx';

export default function EncryptionWorkspace({ onRecordOperation, onAddToWatchlist, onOutputChange }) {
  const [mode, setMode] = useState('encrypt'); // encrypt | decrypt
  const [keyMode, setKeyMode] = useState('passphrase'); // passphrase | raw
  const [passphrase, setPassphrase] = useState('');
  const [rawKey, setRawKey] = useState('');
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [keyCopied, setKeyCopied] = useState(false);
  const [wlModalOpen, setWlModalOpen] = useState(false);

  // Sync right-side Output Results panel (Watchlist allowed ONLY for encrypted payloads)
  useEffect(() => {
    if (outputText) {
      onOutputChange?.({
        tool: 'Encryption & Decryption',
        operation: `${mode === 'encrypt' ? 'Encrypt' : 'Decrypt'} (${keyMode})`,
        label: mode === 'encrypt' ? 'Encrypted Versioned Payload' : 'Decrypted Plaintext',
        value: outputText,
        allowWatchlist: mode === 'encrypt',
        downloadName: mode === 'encrypt' ? 'cbs-encrypted-payload.json' : null,
      });
    } else {
      onOutputChange?.(null);
    }
  }, [outputText, mode, keyMode, onOutputChange]);

  // Clear sensitive keys & plaintext when leaving utility
  useEffect(() => {
    return () => {
      setPassphrase('');
      setRawKey('');
      setInputText('');
      setOutputText('');
    };
  }, []);

  const handleEncrypt = async () => {
    setError('');
    setOutputText('');
    setProcessing(true);
    try {
      const res = await encryptAesGcm({
        plaintext: inputText,
        passphrase: keyMode === 'passphrase' ? passphrase : '',
        rawKeyBase64: keyMode === 'raw' ? rawKey : '',
      });
      setOutputText(res.serialized);
      onRecordOperation?.({ utility: 'AES-256-GCM', operation: `Encrypt (${keyMode})` });
    } catch (err) {
      setError(err.message || 'Encryption failed.');
    } finally {
      setProcessing(false);
    }
  };

  const handleDecrypt = async () => {
    setError('');
    setOutputText('');
    setProcessing(true);
    try {
      const plain = await decryptAesGcm({
        payloadText: inputText,
        passphrase: keyMode === 'passphrase' ? passphrase : '',
        rawKeyBase64: keyMode === 'raw' ? rawKey : '',
      });
      setOutputText(plain);
      onRecordOperation?.({ utility: 'AES-256-GCM', operation: `Decrypt (${keyMode})` });
    } catch (err) {
      setError(err.message || 'Decryption failed.');
    } finally {
      setProcessing(false);
    }
  };

  const handleClear = () => {
    setPassphrase('');
    setRawKey('');
    setInputText('');
    setOutputText('');
    setError('');
    setCopied(false);
    setKeyCopied(false);
  };

  const handleCopyKey = async () => {
    if (!rawKey) return;
    try {
      await navigator.clipboard.writeText(rawKey);
      setKeyCopied(true);
      setTimeout(() => setKeyCopied(false), 1600);
    } catch {
      setError('Unable to copy key to clipboard.');
    }
  };

  const handleDownloadKey = () => {
    if (!rawKey) return;
    const blob = new Blob([rawKey], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cbs-aes256-key.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadEncrypted = () => {
    if (!outputText) return;
    const blob = new Blob([outputText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cbs-encrypted-payload.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full flex-col gap-3">
      <section className="cbs-dash-panel flex h-full min-h-0 flex-col rounded-2xl border border-blue-200/80 bg-white/95 p-4 shadow-xs dark:border-[#087BFF]/25 dark:bg-[#071329]/95">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#0b1736] dark:text-white">
              <Lock className="h-4 w-4 shrink-0 text-[#0866E9] dark:text-[#43D9F5]" />
              <span>AES-256-GCM Encryption &amp; Decryption</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Web Crypto API AES-256-GCM with fresh 96-bit IV, 128-bit salt, and PBKDF2-SHA256 ({PBKDF2_ITERATIONS.toLocaleString()} iterations).
            </p>
          </div>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-red-300 hover:text-red-600 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-slate-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        </div>

        {/* Mode & Key Mode */}
        <div className="mt-3.5 flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl border border-blue-200/80 bg-[#F5F8FF] p-0.5 dark:border-[#087BFF]/30 dark:bg-[#0B1932]">
            {[
              { id: 'encrypt', label: 'Encrypt', icon: Lock },
              { id: 'decrypt', label: 'Decrypt', icon: Unlock },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id);
                  setOutputText('');
                  setError('');
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  mode === m.id
                    ? 'bg-[#0866E9] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#0866E9] dark:text-slate-300'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-xl border border-blue-200/80 bg-[#F5F8FF] p-0.5 dark:border-[#087BFF]/30 dark:bg-[#0B1932]">
            {[
              { id: 'passphrase', label: 'Passphrase (PBKDF2)' },
              { id: 'raw', label: '256-bit Raw Key' },
            ].map((km) => (
              <button
                key={km.id}
                type="button"
                onClick={() => setKeyMode(km.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  keyMode === km.id
                    ? 'bg-[#0866E9] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#0866E9] dark:text-slate-300'
                }`}
              >
                {km.label}
              </button>
            ))}
          </div>
        </div>

        {/* Key / Passphrase Input */}
        <div className="mt-3.5">
          {keyMode === 'passphrase' ? (
            <div>
              <label htmlFor="aes-passphrase" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Passphrase
              </label>
              <input
                id="aes-passphrase"
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Enter strong passphrase..."
                className="w-full rounded-xl border border-blue-200/90 bg-[#F5F8FF] px-3 py-2 text-xs text-[#0b1736] outline-none focus:border-[#087BFF] focus:bg-white dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white dark:focus:bg-[#0D2142]"
              />
            </div>
          ) : (
            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="aes-raw-key" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  256-bit Key (Base64)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {mode === 'encrypt' && (
                    <button
                      type="button"
                      onClick={() => {
                        setRawKey(generateRandomKeyBase64());
                        setKeyCopied(false);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-medium text-[#0866E9] transition hover:border-[#087BFF] dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-[#43D9F5]"
                    >
                      <Key className="h-3.5 w-3.5" />
                      <span>Generate 256-bit Key</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!rawKey}
                    onClick={handleCopyKey}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-medium text-[#0866E9] transition hover:border-[#087BFF] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-[#43D9F5]"
                  >
                    {keyCopied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{keyCopied ? 'Key Copied' : 'Copy Key'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={!rawKey}
                    onClick={handleDownloadKey}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-[#087BFF] hover:text-[#0866E9] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-slate-300"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Key</span>
                  </button>
                </div>
              </div>
              <input
                id="aes-raw-key"
                type="text"
                value={rawKey}
                onChange={(e) => setRawKey(e.target.value)}
                placeholder="Base64-encoded 32-byte AES-256 key..."
                className="w-full rounded-xl border border-blue-200/90 bg-[#F5F8FF] px-3 py-2 font-mono text-xs text-[#0b1736] outline-none focus:border-[#087BFF] focus:bg-white dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white dark:focus:bg-[#0D2142]"
              />
            </div>
          )}
        </div>

        {/* Input */}
        <div className="mt-3.5 flex min-h-0 flex-1 flex-col">
          <label htmlFor="aes-input" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            {mode === 'encrypt' ? 'Plaintext Input' : 'Encrypted Payload (Versioned JSON)'}
          </label>
          <textarea
            id="aes-input"
            rows={4}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              mode === 'encrypt'
                ? 'Enter sensitive text to encrypt locally...'
                : 'Paste versioned cbs-aes-gcm-v1 JSON payload...'
            }
            className="min-h-[96px] w-full flex-1 resize-none rounded-xl border border-blue-200/90 bg-[#F5F8FF] p-3 font-mono text-xs text-[#0b1736] outline-none focus:border-[#087BFF] focus:bg-white dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-white dark:focus:bg-[#0D2142]"
          />
        </div>

        {error && (
          <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </p>
        )}

        <div className="mt-auto flex justify-end pt-3">
          <button
            type="button"
            disabled={processing}
            onClick={mode === 'encrypt' ? handleEncrypt : handleDecrypt}
            className="cbs-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            {mode === 'encrypt' ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
            <span>{processing ? 'Processing...' : mode === 'encrypt' ? 'Encrypt Locally' : 'Decrypt Locally'}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
