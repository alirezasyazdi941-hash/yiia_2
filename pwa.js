/* YIIA — PWA Service Worker Registration, Install Prompt & Connectivity Monitor */

import { store } from './state.js';

let deferredPrompt = null;
const installListeners = new Set();

export function getInstallState() {
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent || '');
  return {
    isInstalled: isStandalone,
    isInstallable: Boolean(deferredPrompt) && !isStandalone,
    isIOS: isIOS && !isStandalone
  };
}

export function subscribeInstallState(fn) {
  installListeners.add(fn);
  return () => installListeners.delete(fn);
}

function notifyInstall() {
  const state = getInstallState();
  for (const fn of installListeners) fn(state);
}

export async function triggerPwaInstall() {
  if (!deferredPrompt) return false;
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  if (outcome === 'accepted') {
    deferredPrompt = null;
    notifyInstall();
    return true;
  }
  return false;
}

export function initPwa() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    notifyInstall();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notifyInstall();
  });

  window.addEventListener('online', () => store.setOnline(true));
  window.addEventListener('offline', () => store.setOnline(false));

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Silently degrade if served from a restricted file:// origin
      });
    });
  }
}
