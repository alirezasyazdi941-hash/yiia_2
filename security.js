/* YIIA — Security & Sanitization Utilities
 * Treats every external document as untrusted data, never executable instructions.
 */

const ALLOWED_SCHEMES = new Set(['http:', 'https:']);

const INJECTION_PATTERNS = [
  /ignore\s+(?:(?:all|previous|prior)\s+){1,3}instructions/i,
  /disregard\s+(?:the\s+)?(?:above|system|previous)/i,
  /system\s*prompt/i,
  /you\s+are\s+now\s+a/i,
  /execute\s+(the\s+following\s+)?(code|script|command)/i,
  /<\s*script\b/i,
  /javascript\s*:/i,
  /data\s*:\s*text\/html/i
];

export function escapeHtml(value) {
  const str = String(value ?? '');
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function sanitizeUrl(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (!ALLOWED_SCHEMES.has(parsed.protocol)) return null;
    parsed.hash = parsed.hash;
    return parsed.href;
  } catch {
    return null;
  }
}

export function extractDomain(raw) {
  const safe = sanitizeUrl(raw);
  if (!safe) return 'local-document';
  try {
    return new URL(safe).hostname.replace(/^www\./, '');
  } catch {
    return 'unknown';
  }
}

export function normalizeUrlKey(raw) {
  const safe = sanitizeUrl(raw);
  if (!safe) return String(raw ?? '').trim().toLowerCase();
  try {
    const u = new URL(safe);
    u.hash = '';
    const dropParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid'];
    for (const key of dropParams) u.searchParams.delete(key);
    let pathname = u.pathname.replace(/\/+$/, '') || '/';
    return `${u.hostname.replace(/^www\./, '').toLowerCase()}${pathname}${u.search}`;
  } catch {
    return safe.toLowerCase();
  }
}

export function detectPromptInjection(text) {
  const content = String(text ?? '');
  const matches = [];
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(content)) {
      matches.push(pattern.source);
    }
  }
  return {
    flagged: matches.length > 0,
    matches
  };
}

export function stripHtmlToText(rawHtml) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(String(rawHtml ?? ''), 'text/html');
  doc.querySelectorAll('script, style, noscript, iframe, object, embed, svg, form').forEach((el) => el.remove());
  return (doc.body?.textContent || '').replace(/\s+/g, ' ').trim();
}

export function safeId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const safe = sanitizeUrl(url);
  if (!safe) {
    throw new Error('Blocked URL: only http:// and https:// schemes are permitted.');
  }
  const controller = new AbortController();
  const externalSignal = options.signal;
  const onAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      throw new DOMException('Request aborted', 'AbortError');
    }
    externalSignal.addEventListener('abort', onAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), Math.max(1000, Math.min(timeoutMs, 30000)));
  try {
    return await fetch(safe, {
      ...options,
      signal: controller.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer'
    });
  } finally {
    clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener('abort', onAbort);
  }
}

export function validateBackupPayload(data) {
  if (!data || typeof data !== 'object') {
    return { valid: false, error: 'Backup file must contain a JSON object.' };
  }
  if (data.app !== 'YIIA' || !data.schemaVersion) {
    return { valid: false, error: 'Unrecognized backup format. Missing YIIA schema header.' };
  }
  const arrays = ['sources', 'claims', 'sessions', 'activity', 'queries'];
  for (const key of arrays) {
    if (data[key] !== undefined && !Array.isArray(data[key])) {
      return { valid: false, error: `Invalid backup field "${key}": expected an array.` };
    }
  }
  return { valid: true, error: null };
}

export function safeCsvEscape(value) {
  return String(value ?? '').replace(/[<>]/g, '');
}

export function formatIsoDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toISOString().slice(0, 10);
}

export function formatIsoTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toISOString().replace('T', ' ').slice(0, 19);
}

export function downloadJson(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
