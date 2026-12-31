/* YIIA — Hash Router */

export const ROUTES = [
  'intelligence',
  'chat',
  'search',
  'agent',
  'explorer',
  'evidence',
  'library',
  'activity',
  'settings',
  'reminders'
];

export function readRouteFromHash() {
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0].trim().toLowerCase();
  return ROUTES.includes(hash) ? hash : 'intelligence';
}

export function navigateTo(route) {
  const target = ROUTES.includes(route) ? route : 'intelligence';
  if (window.location.hash !== `#/${target}`) {
    window.location.hash = `#/${target}`;
  } else {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }
}

export function bindRouter(onRouteChange) {
  const handler = () => onRouteChange(readRouteFromHash());
  window.addEventListener('hashchange', handler);
  handler();
  return () => window.removeEventListener('hashchange', handler);
}
