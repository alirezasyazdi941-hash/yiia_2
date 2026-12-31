/* YIIA — iCalendar builder (Asia/Tehran, no DST). Pure functions. */
const pad = (n) => String(n).padStart(2, '0');
const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

// RFC 5545: lines are folded at 75 octets, never inside a UTF-8 character
function fold(line) {
  const enc = new TextEncoder();
  let out = '', size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > 74) { out += '\r\n '; size = 1; }
    out += ch; size += n;
  }
  return out;
}

export function firstDate(weekday, from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  d.setDate(d.getDate() + ((weekday - d.getDay() + 7) % 7));
  return d;
}
const stamp = (d, time) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${time.replace(':', '')}00`;

/* items: {id,title,weekly,day(0=Sun),date,start,end,before} */
export function buildIcs(items, until = '', now = new Date()) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Alireza Yazdi//YIIA//FA', 'CALSCALE:GREGORIAN',
    'BEGIN:VTIMEZONE', 'TZID:Asia/Tehran', 'BEGIN:STANDARD', 'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0330', 'TZOFFSETTO:+0330', 'TZNAME:+0330', 'END:STANDARD', 'END:VTIMEZONE'];
  const dtstamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  for (const it of items) {
    const date = it.weekly ? firstDate(Number(it.day), now) : new Date(`${it.date}T00:00:00`);
    lines.push('BEGIN:VEVENT', `UID:${it.id}@yiia`, `DTSTAMP:${dtstamp}`, `SUMMARY:${esc(it.title)}`,
      `DTSTART;TZID=Asia/Tehran:${stamp(date, it.start)}`,
      `DTEND;TZID=Asia/Tehran:${stamp(date, it.end || it.start)}`);
    if (it.weekly) {
      lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${DAYS[it.day]}${until ? `;UNTIL=${until.replace(/-/g, '')}T202959Z` : ''}`);
    }
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(it.title)}`,
      `TRIGGER:-PT${Math.max(0, Number(it.before) || 0)}M`, 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
