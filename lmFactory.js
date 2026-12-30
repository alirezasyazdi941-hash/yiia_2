import { HttpYazdiLMAdapter } from './yazdiLmAdapter.js';
import { LocalYazdiLM } from './yazdiLocal.js';

export function createActiveLmAdapter(prefs) {
  if (prefs.yazdiLmEndpoint && prefs.yazdiLmEndpoint.trim()) {
    return new HttpYazdiLMAdapter(prefs.yazdiLmEndpoint.trim(), prefs.requestTimeoutMs || 10000);
  }
  return new LocalYazdiLM();
}
