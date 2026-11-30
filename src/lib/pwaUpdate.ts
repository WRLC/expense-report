export type ApplyAppUpdate = (reloadPage?: boolean) => Promise<void>;

let applyAppUpdate: ApplyAppUpdate | null = null;
let appUpdateAvailable = false;

export function setApplyAppUpdate(update: ApplyAppUpdate): void {
  applyAppUpdate = update;
}

export function getApplyAppUpdate(): ApplyAppUpdate | null {
  return applyAppUpdate;
}

export function notifyAppUpdateAvailable(): void {
  appUpdateAvailable = true;
  window.dispatchEvent(new Event('wrlc-app-update-available'));
}

export function hasAppUpdateAvailable(): boolean {
  return appUpdateAvailable;
}
