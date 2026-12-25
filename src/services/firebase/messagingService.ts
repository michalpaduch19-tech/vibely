import { getMessaging, getToken, isSupported, MessagePayload, onMessage } from 'firebase/messaging';
import { app, isFirebaseConfigured } from './client';

const fcmVapidKey = (import.meta.env.VITE_FIREBASE_FCM_VAPID_KEY as string | undefined)?.trim() || '';

export const isWebPushConfigured = Boolean(isFirebaseConfigured && fcmVapidKey);

export async function isWebPushSupported(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return false;
  }
  try {
    return await isSupported();
  } catch {
    return false;
  }
}

export async function registerWebPushToken(): Promise<string | null> {
  if (!isWebPushConfigured || !app) {
    return null;
  }
  const supported = await isWebPushSupported();
  if (!supported) {
    return null;
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return null;
  }

  const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
    scope: '/firebase-cloud-messaging-push-scope',
  });
  const messaging = getMessaging(app);
  const token = await getToken(messaging, {
    vapidKey: fcmVapidKey,
    serviceWorkerRegistration: registration,
  });
  return token || null;
}

export async function subscribeForegroundPushMessages(
  onPayload: (payload: MessagePayload) => void
): Promise<() => void> {
  if (!isWebPushConfigured || !app) {
    return () => {};
  }
  const supported = await isWebPushSupported();
  if (!supported) {
    return () => {};
  }
  try {
    const messaging = getMessaging(app);
    return onMessage(messaging, onPayload);
  } catch {
    return () => {};
  }
}
