import { describe, expect, it } from 'vitest';
import { evaluatePassword, isValidEmail } from '../passwordValidation.js';

describe('Phase 5B Auth Validation Utilities', () => {
  it('validates all four password requirements accurately', () => {
    expect(evaluatePassword('weak').isValid).toBe(false);
    expect(evaluatePassword('Alllowercase1!').isValid).toBe(true);
    expect(evaluatePassword('NoNumber!').isValid).toBe(false);
    expect(evaluatePassword('NoSpecial1').isValid).toBe(false);
    expect(evaluatePassword('Short1!').isValid).toBe(false);
    expect(evaluatePassword('CyberSentinel#9').isValid).toBe(true);
  });

  it('validates email format cleanly', () => {
    expect(isValidEmail('analyst@sentinel.sec')).toBe(true);
    expect(isValidEmail('invalid-email')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });
});
