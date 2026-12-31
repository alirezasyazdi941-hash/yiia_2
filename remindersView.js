/* YIIA — Reminders (calendar export) & Web Watcher (GitHub Actions + Web Push) */
import { escapeHtml as e } from './security.js';
import { showToast } from './toast.js';
import { buildIcs } from './ics.js';

const KEY = 'yiia-reminders-v1';
const DAY_NAMES = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];
const cls = (id, title, day, start, end) => ({ id, title, weekly: true, day, start, end, before: 15 });
const DEFAULTS = {
  until: '', vapidPublic: '', watches: [],
  items: [
    cls('c1', 'روش تحقیق', 1, '10:00', '12:00'),
    cls('c2', 'مبانی کامپیوتر و برنامه‌سازی', 0, '08:00', '11:00'),
    cls('c3', 'مبانی کامپیوتر و برنامه‌سازی', 4, '10:00', '12:00'),
    cls('c4', 'کلاس دوشنبه عصر', 1, '13:00', '16:00'),
    cls('c5', 'کلاس پنجشنبه عصر', 4, '15:00', '17:00')
  ]
};

function load() {
  try { return { ...structuredClone(DEFAULTS), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return structuredClone(DEFAULTS); }
}
function save(d) {
  try { localStorage.setItem(KEY, JSON.stringify(d)); }
  catch { showToast('ذخیره در مرورگر ناموفق بود'); }
}
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); showToast('کپی شد'); }
  catch { window.prompt('کپی کن:', text); }
}
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

// On GitHub Pages, read the feed from the raw repo: bot commits do not always rebuild Pages
function feedUrl() {
  const { hostname, pathname } = location;
  const repo = pathname.split('/')[1];
  if (hostname.endsWith('.github.io') && repo) {
    return `https://raw.githubusercontent.com/${hostname.split('.')[0]}/${repo}/main/watch-feed.json`;
  }
  return './watch-feed.json';
}

export function renderRemindersView(box) {
  const d = load();
  const redraw = () => { save(d); renderRemindersView(box); };
  const del = (kind, i) => `<button type="button" class="btn btn-sm btn-danger" data-del="${kind}" data-i="${i}">حذف</button>`;
  const row = 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0;';

  box.innerHTML = `
  <div dir="rtl" style="text-align:right;line-height:1.8;">
    <div class="panel" style="margin-bottom:16px;">
      <h2 class="section-heading">یادآور کلاس و کار</h2>
      <p class="section-subtitle">فایل تقویم را بساز و در آیفون «Add All» بزن. اعلان را خود تقویم می‌دهد، حتی وقتی YIIA بسته است.</p>
      ${d.items.map((it, i) => `<div style="${row}">
        <input class="input" style="flex:1;min-width:180px;" data-title="${i}" value="${e(it.title)}">
        <span>${e(it.weekly ? `هر ${DAY_NAMES[it.day]}` : it.date)} ${e(it.start)}${it.end ? `–${e(it.end)}` : ''}</span>
        <label>دقیقه قبل <input class="input" type="number" min="0" style="width:70px;" data-before="${i}" value="${Number(it.before) || 0}"></label>
        ${del('items', i)}</div>`).join('')}
      <div style="${row}">
        <input class="input" id="r-title" placeholder="عنوان">
        <select class="select" id="r-day"><option value="">یک‌بار (تاریخ را بده)</option>${DAY_NAMES.map((n, i) => `<option value="${i}">هر ${n}</option>`).join('')}</select>
        <label style="display:flex;flex-direction:column;width:100%;">تاریخ (فقط برای یک‌بار) <input class="input" type="date" id="r-date" style="display:block;width:100%;min-width:0;min-height:44px;"></label>
        <label style="display:flex;flex-direction:column;width:100%;">ساعت شروع <input class="input" type="time" id="r-start" style="display:block;width:100%;min-width:0;min-height:44px;"></label>
        <button type="button" class="btn btn-sm" id="r-add">افزودن</button>
      </div>
      <div style="${row}">
        <label style="display:flex;flex-direction:column;width:100%;">پایان ترم (اختیاری) <input class="input" type="date" style="display:block;width:100%;min-width:0;min-height:44px;" id="r-until" value="${e(d.until)}"></label>
        <button type="button" class="btn btn-accent-outline" id="r-ics">ساخت فایل تقویم</button>
      </div>
    </div>

    <div class="panel" style="margin-bottom:16px;">
      <h2 class="section-heading">دیده‌بان سایت‌ها</h2>
      <p class="section-subtitle">آدرس خبرخوان (RSS) یا صفحه‌ی عمومی و کلمه‌های موضوع. صفحه‌های پشت ورود پشتیبانی نمی‌شوند.</p>
      ${d.watches.map((w, i) => `<div style="${row}"><span dir="ltr">${e(w.url)}</span><span>${e(w.keywords.join('، ') || 'همه‌ی موضوع‌ها')}</span>${del('watches', i)}</div>`).join('')}
      <div style="${row}">
        <input class="input" dir="ltr" id="w-url" placeholder="https://example.com/feed" style="flex:1;min-width:200px;">
        <input class="input" id="w-keys" placeholder="کلمه‌ها با ویرگول">
        <button type="button" class="btn btn-sm" id="w-add">افزودن</button>
      </div>
      <button type="button" class="btn btn-accent-outline" id="w-export">دانلود watch.json</button>
    </div>

    <div class="panel" style="margin-bottom:16px;">
      <h2 class="section-heading">فعال‌سازی اعلان (یک‌بار)</h2>
      <p class="section-subtitle">در آیفون اول YIIA را به Home Screen اضافه کن و از همان آیکون بازش کن.</p>
      <div style="${row}">
        <button type="button" class="btn btn-sm" id="p-keys">۱. ساخت کلید</button>
        <button type="button" class="btn btn-sm" id="p-sub">۲. اجازه‌ی اعلان و کپی اشتراک</button>
      </div>
      <div id="p-out"></div>
    </div>

    <div class="panel">
      <h2 class="section-heading">تازه‌ها</h2>
      <div id="w-feed">در حال خواندن…</div>
    </div>
  </div>`;

  const $ = (s) => box.querySelector(s);
  box.querySelectorAll('[data-title]').forEach((x) => x.addEventListener('change', () => { d.items[x.dataset.title].title = x.value; save(d); }));
  box.querySelectorAll('[data-before]').forEach((x) => x.addEventListener('change', () => { d.items[x.dataset.before].before = Number(x.value); save(d); }));
  box.querySelectorAll('[data-del]').forEach((x) => x.addEventListener('click', () => { d[x.dataset.del].splice(Number(x.dataset.i), 1); redraw(); }));
  $('#r-until').addEventListener('change', (ev) => { d.until = ev.target.value; save(d); });
  $('#r-add').addEventListener('click', () => {
    const title = $('#r-title').value.trim(), day = $('#r-day').value, date = $('#r-date').value, start = $('#r-start').value;
    if (!title || !start || (day === '' && !date)) return showToast('عنوان، ساعت و روز یا تاریخ لازم است');
    d.items.push({ id: `u${Date.now()}`, title, weekly: day !== '', day: Number(day), date, start, end: '', before: 15 });
    redraw();
  });
  $('#r-ics').addEventListener('click', () => download('yiia-reminders.ics', buildIcs(d.items, d.until), 'text/calendar'));
  $('#w-add').addEventListener('click', () => {
    let url;
    try { url = new URL($('#w-url').value.trim()); } catch { return showToast('آدرس معتبر نیست'); }
    if (!/^https?:$/.test(url.protocol)) return showToast('فقط http و https');
    d.watches.push({ url: url.href, keywords: $('#w-keys').value.split(/[,،]/).map((s) => s.trim()).filter(Boolean) });
    redraw();
  });
  $('#w-export').addEventListener('click', () => download('watch.json', JSON.stringify({ watches: d.watches }, null, 2), 'application/json'));

  const out = $('#p-out');
  const secretBox = (label, value) => {
    const wrap = document.createElement('div');
    wrap.style.cssText = row;
    wrap.innerHTML = `<b dir="ltr">${e(label)}</b><button type="button" class="btn btn-sm">کپی مقدار</button>`;
    wrap.querySelector('button').addEventListener('click', () => copy(value));
    out.appendChild(wrap);
  };
  $('#p-keys').addEventListener('click', async () => {
    if (d.vapidPublic && !window.confirm('کلید قبلاً ساخته شده. کلید تازه، Secretهای قبلی را باطل می‌کند. ادامه؟')) return;
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    d.vapidPublic = b64u(await crypto.subtle.exportKey('raw', pair.publicKey));
    save(d);
    out.textContent = 'همین حالا این را در GitHub ذخیره کن؛ دوباره نمایش داده نمی‌شود.';
    secretBox('VAPID_PRIVATE_KEY', (await crypto.subtle.exportKey('jwk', pair.privateKey)).d);
  });
  $('#p-sub').addEventListener('click', async () => {
    if (!d.vapidPublic) return showToast('اول کلید بساز');
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return showToast('اعلان اینجا در دسترس نیست؛ از آیکون Home Screen باز کن');
    try {
      if (await Notification.requestPermission() !== 'granted') return showToast('اجازه‌ی اعلان داده نشد');
      const reg = await navigator.serviceWorker.ready;
      await (await reg.pushManager.getSubscription())?.unsubscribe();
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(d.vapidPublic) });
      secretBox('PUSH_SUBSCRIPTION', JSON.stringify(sub));
    } catch (err) { showToast(`خطا: ${err.message}`); }
  });

  fetch(feedUrl(), { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : []))
    .then((list) => {
      $('#w-feed').innerHTML = list.length
        ? list.map((x) => (/^https?:\/\//.test(x.url) ? `<div style="margin:6px 0;"><a href="${e(x.url)}" target="_blank" rel="noopener noreferrer">${e(x.title)}</a></div>` : '')).join('')
        : 'هنوز چیزی پیدا نشده.';
    })
    .catch(() => { $('#w-feed').textContent = 'خواندن تازه‌ها ممکن نشد.'; });
}
