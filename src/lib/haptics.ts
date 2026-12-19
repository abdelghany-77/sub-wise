import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { useStore } from "../store/useStore";

function isEnabled(): boolean {
  try {
    return useStore.getState().settings?.haptics !== false;
  } catch {
    return true;
  }
}

export function hapticTap(): void {
  if (!isEnabled()) return;
  if (Capacitor.isNativePlatform()) {
    Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    return;
  }
  try {
    navigator.vibrate?.(10);
  } catch {}
}

export function hapticSuccess(): void {
  if (!isEnabled()) return;
  if (Capacitor.isNativePlatform()) {
    Haptics.notification({ type: NotificationType.Success }).catch(() => {});
    return;
  }
  try {
    navigator.vibrate?.([10, 40, 10]);
  } catch {}
}

export function hapticWarning(): void {
  if (!isEnabled()) return;
  if (Capacitor.isNativePlatform()) {
    Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
    return;
  }
  try {
    navigator.vibrate?.(20);
  } catch {}
}

export function hapticError(): void {
  if (!isEnabled()) return;
  if (Capacitor.isNativePlatform()) {
    Haptics.notification({ type: NotificationType.Error }).catch(() => {});
    return;
  }
  try {
    navigator.vibrate?.([25, 30, 25]);
  } catch {}
}
