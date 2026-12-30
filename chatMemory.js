/* YIIA — Conversation memory: resolves follow-up questions from earlier turns (rule-based). */

import { tokenize, normalizeFa } from './textrank.js';

const ATTRIBUTES = 'جمعیت مساحت تاریخچه تاریخ کاربرد کاربردها انواع مزایا معایب قدمت ارتفاع وسعت موقعیت اهمیت ویژگی ویژگی‌ها نویسنده سازنده بنیان‌گذار پایتخت زبان آب‌وهوا هوا اقتصاد فرهنگ تعریف مثال روش مراحل هدف'.split(' ');
const PRONOUNS = new Set(['آن', 'اون', 'او', 'آنجا', 'اونجا', 'آنها', 'آن‌ها', 'اونا', 'وی', 'همان', 'همون']);
const GENERIC = new Set([...ATTRIBUTES, 'چیست', 'چیه', 'کیست', 'کجاست', 'چقدر', 'چند', 'چگونه', 'چطور', 'چرا', 'است', 'هست', 'دارد', 'کی', 'چه', 'بگو', 'توضیح', 'بده', 'درباره', 'لطفا', 'می', 'شود'].flatMap((w) => tokenize(w)));
const MORE = /^(بیشتر( بگو| توضیح بده)?|ادامه( بده)?|دیگه چی|دیگر چه)[\s!؟?.]*$/;
const RECALL = /(چی|چه)\s+(پرسیدم|گفتم|سؤالی|سوالی)|(پیام|سؤال|سوال|پرسش)[\s\u200c]*های\s+قبلی/;

const strip = (word) => word.replace(/[؟?!.،]/g, '');

/** «جمعیتش» یا «رودش» → ریشه؛ فقط اگر ریشه واژهٔ ویژگی باشد یا در پاسخ‌های قبلی آمده باشد (تا «دانش» دست نخورد). */
function attributeOf(word, known) {
  const match = /^(.+?)\u200c?(اش|ش|شان|شون)$/.exec(strip(word));
  if (!match || match[1].length < 2) return null;
  if (ATTRIBUTES.includes(match[1])) return match[1];
  const has = (w) => tokenize(w).some((t) => known.has(t));
  return has(match[1]) && !has(strip(word)) ? match[1] : null;
}

function wordsSeen(history) {
  const text = history
    .filter((m) => m.role === 'bot')
    .slice(-3)
    .map((m) => `${m.model || ''} ${(m.evidence || []).map((e) => e.sentence).join(' ')}`)
    .join(' ');
  return new Set(tokenize(text));
}

export function lastTopic(history) {
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].role === 'bot' && history[i].topic) return history[i].topic;
  }
  return '';
}

/**
 * history: پیام‌های پیش از پرسش فعلی.
 * خروجی: { question, topic, followUp, more, recall }
 */
export function resolveQuestion(text, history) {
  const q = String(text).trim();
  const plain = normalizeFa(q);
  if (RECALL.test(q) || RECALL.test(plain)) {
    return { recall: history.filter((m) => m.role === 'user').map((m) => m.text).slice(-10), question: q, topic: lastTopic(history) };
  }
  const topic = lastTopic(history);
  if (topic && MORE.test(q)) return { question: topic, topic, followUp: true, more: true };

  const words = q.split(/\s+/);
  const known = wordsSeen(history);
  let replaced = false;
  const rewritten = words.map((word, i) => {
    const attribute = attributeOf(word, known);
    if (attribute && topic) {
      replaced = true;
      return `${attribute} ${topic}`;
    }
    // «آن» فقط وقتی ضمیر است که پیش از اسم دیگری نیامده باشد یا پس از حرف اضافه/اسم باشد.
    if (topic && !replaced && PRONOUNS.has(strip(word)) && i < 3) {
      replaced = true;
      return topic;
    }
    return word;
  });
  if (replaced) return { question: rewritten.join(' '), topic, followUp: true };

  const own = tokenize(q).filter((w) => !GENERIC.has(w));
  if (topic && (!own.length || /^و\s/.test(q))) {
    const body = q.replace(/^و\s+/, '').replace(/[؟?]+$/, '');
    // «و اهواز؟» موضوع تازه است؛ پرسشِ قبلی دربارهٔ آن تکرار می‌شود.
    if (own.length) return { question: q.replace(/^و\s+/, ''), topic: own.join(' '), followUp: false };
    return { question: `${body} ${topic}؟`, topic, followUp: true };
  }
  return { question: q, topic: own.join(' ') || topic, followUp: false };
}
