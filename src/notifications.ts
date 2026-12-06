import { isDesktop } from './storage';

/** Requests permission only after the user explicitly enables reminders. */
export async function enableTaskNotifications(): Promise<boolean> {
  if (!isDesktop()) return false;
  const { isPermissionGranted, requestPermission } = await import('@tauri-apps/plugin-notification');
  return (await isPermissionGranted()) || (await requestPermission()) === 'granted';
}

export async function showTaskNotification(title: string, body: string): Promise<boolean> {
  if (!isDesktop()) return false;
  const { isPermissionGranted, sendNotification } = await import('@tauri-apps/plugin-notification');
  if (!await isPermissionGranted()) return false;
  sendNotification({ title, body });
  return true;
}
