export type ApplyAppUpdate = (reloadPage?: boolean) => Promise<void>;

let applyAppUpdate: ApplyAppUpdate | null = null;
let appUpdateAvailable = false;
const updateAvailableEvent = 'wrlc-app-update-available';

export function setApplyAppUpdate(update: ApplyAppUpdate): void {
  applyAppUpdate = update;
}

export function getApplyAppUpdate(): ApplyAppUpdate | null {
  return applyAppUpdate;
}

export function notifyAppUpdateAvailable(): void {
  appUpdateAvailable = true;
  window.dispatchEvent(new Event(updateAvailableEvent));
}

export function hasAppUpdateAvailable(): boolean {
  return appUpdateAvailable;
}

export function subscribeToAppUpdate(listener: () => void): () => void {
  window.addEventListener(updateAvailableEvent, listener);
  return () => window.removeEventListener(updateAvailableEvent, listener);
}
