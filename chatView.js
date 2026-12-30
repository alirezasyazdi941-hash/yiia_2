/* YIIA — Chat view */

import { chatReply } from './chatEngine.js';
import { escapeHtml, sanitizeUrl } from './security.js';

const KEY = 'yiia_chat_v1';

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

const messages = load();
let busy = false;
let status = '';
let target = null;
// پرسشی که از دکمهٔ شناور آمده (?ask=) فقط در کادر گذاشته می‌شود؛ ارسال با خودِ کاربر است.
let draft = (new URLSearchParams(location.search).get('ask') || '').slice(0, 300);

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(messages.slice(-60)));
  } catch {
    // history is optional
  }
}

function bubble(m) {
  if (m.role === 'user') return `<div class="chat-msg chat-user" dir="auto">${escapeHtml(m.text)}</div>`;
  const evidence = (m.evidence || [])
    .map((e, i) => {
      const href = sanitizeUrl(e.url);
      const title = escapeHtml(e.title);
      return `<p dir="auto">«${escapeHtml(e.sentence)}» <span class="chat-label">[${i + 1}] ${href ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${title}</a>` : title}</span></p>`;
    })
    .join('');
  return `<div class="chat-msg chat-bot">
    ${m.understood ? `<div class="chat-label" dir="auto">منظورت را این‌طور فهمیدم: ${escapeHtml(m.understood)}</div>` : ''}
    ${m.recall ? `<div class="chat-label">پرسش‌های قبلی شما</div><p dir="auto" style="white-space:pre-wrap">${escapeHtml(m.recall)}</p>` : ''}
    ${evidence ? `<div class="chat-label">از منابع (نقل مستقیم)</div>${evidence}` : ''}
    ${m.model ? `<div class="chat-label">Yazdi LM از حافظهٔ خودش (بدون استناد؛ بررسی کنید)</div><p dir="auto">${escapeHtml(m.model)}</p>` : ''}
    ${m.note ? `<p class="tone-partial">${escapeHtml(m.note)}</p>` : ''}
  </div>`;
}

function draw(store) {
  const box = target;
  if (!box?.isConnected || store.activeRoute !== 'chat') return;
  box.innerHTML = `
    <div class="chat-log" aria-live="polite">
      ${messages.length ? messages.map(bubble).join('') : '<p class="section-subtitle">پرسشت را بنویس. منابع وب را می‌گردم و مدل Yazdi LM هم جواب می‌دهد. موضوع گفت‌وگو را به خاطر می‌سپارم؛ مثلاً بعد از «دزفول کجاست؟» بپرس «جمعیتش چقدر است؟».</p>'}
      ${busy ? `<div class="chat-msg chat-bot chat-label">${escapeHtml(status)}</div>` : ''}
    </div>
    <form class="chat-form">
      <input class="input chat-input" dir="auto" autocomplete="off" placeholder="پیام…" aria-label="پیام" value="${escapeHtml(draft)}" />
      <button type="submit" class="btn btn-primary" ${busy ? 'disabled' : ''}>ارسال</button>
    </form>
    ${messages.length && !busy ? '<button type="button" class="btn btn-sm btn-ghost chat-clear">پاک کردن گفت‌وگو</button>' : ''}
  `;
  box.querySelector('.chat-input').addEventListener('input', (e) => { draft = e.target.value; });
  box.querySelector('.chat-clear')?.addEventListener('click', () => {
    messages.length = 0;
    persist();
    draw(store);
  });
  box.querySelector('.chat-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    draft = '';
    busy = true;
    status = 'در حال فکر کردن…';
    const history = messages.slice();
    messages.push({ role: 'user', text });
    draw(store);
    scrollDown();
    try {
      const reply = await chatReply(text, {
        prefs: store.prefs,
        sources: store.sources,
        history,
        onStatus: (s) => { status = s; draw(store); }
      });
      messages.push({ role: 'bot', ...reply });
    } catch (err) {
      messages.push({ role: 'bot', note: `خطا: ${err.message}` });
    }
    busy = false;
    persist();
    draw(store);
    scrollDown();
  });
}

function scrollDown() {
  target?.querySelector('.chat-form')?.scrollIntoView({ block: 'end' });
}

export function renderChatView(container, store) {
  target = container;
  draw(store);
}
