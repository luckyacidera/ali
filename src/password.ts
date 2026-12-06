export const MASTER_PASSWORD_HELP = 'Use at least 8 characters with an uppercase letter, a lowercase letter, a number, and a special character.';

export function isValidMasterPassword(value: string): boolean {
  return value.length >= 8 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /[0-9]/.test(value) && /[^A-Za-z0-9\s]/.test(value);
}
