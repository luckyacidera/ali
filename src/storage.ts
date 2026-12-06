import { isTauri } from '@tauri-apps/api/core';
import { load, type Store } from '@tauri-apps/plugin-store';
import type { VaultEnvelope } from './crypto';

// Web preview is temporary and intentionally does not persist secret data.
const inMemory = new Map<string, VaultEnvelope>();
let storePromise: Promise<Store> | null = null;
const STORE_FILENAME = 'ali-vault.json';
const STORE_KEY = 'encryptedVault';

async function getStore(): Promise<Store> {
  storePromise ??= load(STORE_FILENAME, { autoSave: false });
  return storePromise;
}

export const isDesktop = (): boolean => isTauri();

export async function readEnvelope(): Promise<VaultEnvelope | null> {
  if (!isDesktop()) return inMemory.get(STORE_KEY) ?? null;
  const store = await getStore();
  return (await store.get<VaultEnvelope>(STORE_KEY)) ?? null;
}

export async function writeEnvelope(envelope: VaultEnvelope): Promise<void> {
  if (!isDesktop()) {
    inMemory.set(STORE_KEY, envelope);
    return;
  }
  const store = await getStore();
  await store.set(STORE_KEY, envelope);
  await store.save();
}

export async function autostartIsEnabled(): Promise<boolean> {
  if (!isDesktop()) return false;
  const { isEnabled } = await import('@tauri-apps/plugin-autostart');
  return isEnabled();
}

export async function setAutostart(enabled: boolean): Promise<void> {
  if (!isDesktop()) return;
  const { enable, disable } = await import('@tauri-apps/plugin-autostart');
  if (enabled) await enable(); else await disable();
}

export async function copyText(value: string): Promise<void> {
  if (isDesktop()) {
    const { writeText, readText } = await import('@tauri-apps/plugin-clipboard-manager');
    await writeText(value);
    // Clear only if the user hasn't copied something else in the meantime.
    window.setTimeout(async () => {
      try {
        if (await readText() === value) await writeText('');
      } catch { /* Don't override a clipboard we cannot inspect. */ }
    }, 30_000);
  } else {
    await navigator.clipboard.writeText(value);
  }
}
