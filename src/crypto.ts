import { migrateVault, type VaultData } from './types';

// Encryption happens BEFORE data reaches the on-disk Tauri store.
// The master password and derived CryptoKey are never written to disk.
export interface VaultEnvelope {
  version: 1;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  recovery?: { iv: string; wrappedKey: string };
}

const ITERATIONS = 600_000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function encode64(bytes: Uint8Array): string {
  let raw = '';
  for (const byte of bytes) raw += String.fromCharCode(byte);
  return btoa(raw);
}
function decode64(str: string): Uint8Array {
  return Uint8Array.from(atob(str), c => c.charCodeAt(0));
}

export async function deriveKey(password: string, salt: Uint8Array, iterations = ITERATIONS): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt'],
  );
}

export function randomSalt(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(16));
}

export async function sealVault(data: VaultData, key: CryptoKey, salt: Uint8Array, iterations = ITERATIONS): Promise<VaultEnvelope> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = encoder.encode(JSON.stringify(data));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return {
    version: 1,
    kdf: 'PBKDF2-SHA256',
    iterations,
    salt: encode64(salt),
    iv: encode64(iv),
    ciphertext: encode64(new Uint8Array(ciphertext)),
  };
}

export async function openVault(envelope: VaultEnvelope, password: string): Promise<{ key: CryptoKey; data: VaultData; salt: Uint8Array }> {
  if (envelope.version !== 1 || envelope.kdf !== 'PBKDF2-SHA256' || envelope.iterations < 100_000 || envelope.iterations > 2_000_000) {
    throw new Error('Unsupported or invalid vault format.');
  }
  const salt = decode64(envelope.salt);
  if (salt.length !== 16 || decode64(envelope.iv).length !== 12) throw new Error('Invalid vault format.');
  const key = await deriveKey(password, salt, envelope.iterations);
  return decryptVault(envelope,key,salt);
}

async function decryptVault(envelope: VaultEnvelope,key:CryptoKey,salt:Uint8Array) {
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: decode64(envelope.iv) as BufferSource },
    key,
    decode64(envelope.ciphertext) as BufferSource,
  );
  const parsed: unknown = JSON.parse(decoder.decode(plain));
  if (!parsed || typeof parsed !== 'object' || !('tasks' in parsed) || !('secrets' in parsed) || !('expenses' in parsed)) {
    throw new Error('Invalid vault content.');
  }
  const obj = parsed as VaultData;
  if (!Array.isArray(obj.tasks) || !Array.isArray(obj.secrets) || !Array.isArray(obj.expenses)) throw new Error('Invalid vault content.');
  return { key, salt, data: migrateVault(obj) };
}

// Cryptographically uniform integer via rejection sampling (avoids modulo bias).
function secureInt(maxExclusive: number): number {
  if (!Number.isSafeInteger(maxExclusive) || maxExclusive < 1 || maxExclusive > 0x100000000) throw new Error('Invalid range');
  const max = 0x100000000;
  const limit = Math.floor(max / maxExclusive) * maxExclusive;
  const bytes = new Uint32Array(1);
  let n: number;
  do {
    crypto.getRandomValues(bytes);
    n = bytes[0];
  } while (n >= limit);
  return n % maxExclusive;
}

export function makePassword(length: number, opts: { lower: boolean; upper: boolean; numbers: boolean; symbols: boolean }): string {
  const sets = [
    opts.lower ? 'abcdefghjkmnpqrstuvwxyz' : '',
    opts.upper ? 'ABCDEFGHJKMNPQRSTUVWXYZ' : '',
    opts.numbers ? '23456789' : '',
    opts.symbols ? '!@#$%^&*()-_=+?' : '',
  ].filter(Boolean);
  if (!sets.length) throw new Error('Choose at least one character type.');
  if (length < sets.length || length > 128) throw new Error('Invalid password length.');
  const all = sets.join('');
  const arr = sets.map(s => s[secureInt(s.length)]);
  while (arr.length < length) arr.push(all[secureInt(all.length)]);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = secureInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.join('');
}

export const envelopeSalt = (envelope: VaultEnvelope): Uint8Array => decode64(envelope.salt);

export async function addRecovery(envelope:VaultEnvelope,key:CryptoKey) {
  const bytes=crypto.getRandomValues(new Uint8Array(32));
  const recoveryKey=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('').match(/.{1,8}/g)!.join('-');
  const wrappingKey=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const raw=await crypto.subtle.exportKey('raw',key);
  const wrapped=await crypto.subtle.encrypt({name:'AES-GCM',iv},wrappingKey,raw);
  return {envelope:{...envelope,recovery:{iv:encode64(iv),wrappedKey:encode64(new Uint8Array(wrapped))}},recoveryKey};
}
export async function recoverVault(envelope:VaultEnvelope,recoveryKey:string) {
  const normalized=recoveryKey.replace(/[\s-]/g,'');
  if(!envelope.recovery||!/^[a-fA-F0-9]{64}$/.test(normalized)) throw new Error('Invalid recovery key.');
  const bytes=Uint8Array.from(normalized.match(/../g)!,value=>parseInt(value,16));
  const wrappingKey=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode64(envelope.recovery.iv)},wrappingKey,decode64(envelope.recovery.wrappedKey) as BufferSource);
  const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',true,['encrypt','decrypt']);
  return decryptVault(envelope,key,decode64(envelope.salt));
}
