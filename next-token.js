/* توزیع احتمال توکن بعدی — از روی توالی توکن‌ها.
   سه جزء: (۱) n-gram با مرتبه‌ی متغیر و پس‌روی Witten-Bell  (۲) آمیزه‌ی تطبیقی چند «کارشناس»  (۳) پیشنهاد واژه‌ی بعدی.
   توکن می‌تواند شناسه‌ی BPE (در llm-worker) یا واژه (در کادر پیام) باشد. بدون وابستگی؛ مرورگر، Worker و Node. */
(function (root) {
  const SEP = '\u0001';

  /* ---- ۱) n-gram: p_k(t) = (c(h,t) + T(h)·p_{k-1}(t)) / (N(h) + T(h))  ---- */
  function ngram({ order = 3 } = {}) {
    const ctx = new Map(); // کلید: k توکنِ قبل ← { n: شمار کل، next: Map(توکن ← شمار) }
    const key = (h, k) => k ? h.slice(h.length - k).join(SEP) : '';

    function add(history, token) {
      for (let k = 0; k <= Math.min(order, history.length); k++) {
        const id = key(history, k);
        let node = ctx.get(id);
        if (!node) ctx.set(id, node = { n: 0, next: new Map() });
        node.n++;
        node.next.set(token, (node.next.get(token) || 0) + 1);
      }
    }
    function observe(seq) {
      const h = [];
      for (const t of seq) { add(h, t); h.push(t); if (h.length > order) h.shift(); }
    }
    /** توزیع کامل روی واژگان عددی 0…V-1؛ جمعش ۱ است */
    function dense(history, V, out = new Float64Array(V)) {
      out.fill(1 / V);
      for (let k = 0; k <= Math.min(order, history.length); k++) {
        const node = ctx.get(key(history, k));
        if (!node) break;
        const T = node.next.size, z = 1 / (node.n + T);
        for (let i = 0; i < V; i++) out[i] *= T * z;
        for (const [t, c] of node.next) out[t] += c * z;
      }
      return out;
    }
    /** محتمل‌ترین ادامه‌ها (واژگان باز). prefix: فقط توکن‌هایی که با آن شروع می‌شوند */
    function top(history, k = 5, { prefix = '', keep } = {}) {
      const p = new Map();
      let used = -1;
      for (let o = 0; o <= Math.min(order, history.length); o++) {
        const node = ctx.get(key(history, o));
        if (!node) break;
        const T = node.next.size, z = 1 / (node.n + T);
        for (const [t, v] of p) p.set(t, v * T * z);
        for (const [t, c] of node.next) p.set(t, (p.get(t) || 0) + c * z);
        used = o;
      }
      const list = [];
      for (const [token, prob] of p) if ((!prefix || String(token).startsWith(prefix) && token !== prefix) && (!keep || keep(token))) list.push({ token, p: prob });
      list.sort((a, b) => b.p - a.p);
      return { order: used, items: list.slice(0, k) };
    }
    return { add, observe, dense, top, get size() { return ctx.size; } };
  }

  /* ---- ۲) آمیزه‌ی تطبیقی (fixed-share): هر کارشناس که توکن‌های اخیر را بهتر پیش‌بینی کرده، وزن بیشتری می‌گیرد ---- */
  function mixer(n, { eta = 1, share = .02, prior } = {}) {
    let w = prior ? prior.slice() : Array(n).fill(1 / n);
    return {
      weights: () => w.slice(),
      mix(dists, out = new Float64Array(dists[0].length)) {
        out.fill(0);
        dists.forEach((d, j) => { for (let i = 0; i < out.length; i++) out[i] += w[j] * d[i]; });
        return out;
      },
      /** probs: احتمالی که هر کارشناس به توکنِ رخ‌داده داده بود */
      update(probs) {
        const u = w.map((x, j) => x * Math.pow(Math.max(probs[j], 1e-12), eta)), z = u.reduce((a, b) => a + b, 0);
        w = u.map(x => (1 - share) * x / z + share / n);
      }
    };
  }

  function softmax(logits, temp = 1) {
    let mx = -Infinity, z = 0;
    for (let i = 0; i < logits.length; i++) if (logits[i] > mx) mx = logits[i];
    const p = new Float64Array(logits.length);
    for (let i = 0; i < p.length; i++) z += p[i] = Math.exp((logits[i] - mx) / temp);
    for (let i = 0; i < p.length; i++) p[i] /= z;
    return p;
  }
  /** آنتروپی نسبی در [0,1]: صفر یعنی مطمئن، یک یعنی کاملاً مردد */
  function uncertainty(p) {
    let h = 0;
    for (let i = 0; i < p.length; i++) if (p[i] > 0) h -= p[i] * Math.log(p[i]);
    return p.length > 1 ? h / Math.log(p.length) : 0;
  }
  const best = (p, k) => Array.from(p.keys()).sort((a, b) => p[b] - p[a]).slice(0, k).map(id => ({ token: id, p: p[id] }));

  /* ---- ۳) پیشنهاد واژه‌ی بعدی ---- */
  const words = s => String(s || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\u064B-\u065F\u0640]/g, '')
    .match(/[\u0621-\u063A\u0641-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC\u200c]+|[A-Za-z]+|[.!?؟\n]+/g)
    ?.map(w => /^[.!?؟\n]+$/.test(w) ? '.' : w) || [];

  function suggester({ order = 3 } = {}) {
    const lm = ngram({ order });
    /** weight: متن خود کاربر چند برابر متن پایه شمرده شود */
    function learn(text, weight = 1) {
      const seq = ['.', ...words(text)];
      for (let i = 0; i < weight; i++) lm.observe(seq);
    }
    function suggest(text, k = 3) {
      const typing = /[\u0621-\u06CC\u200cA-Za-z]$/.test(text);
      const seq = ['.', ...words(text)], prefix = typing ? seq.pop() : '';
      const h = seq.slice(-order), isWord = t => t !== '.';
      let r = lm.top(h, k, { prefix, keep: isWord });
      /* بافت کوتاه چیزی نداشت: کامل‌کردن از روی همه‌ی واژه‌ها */
      if (prefix && r.items.length < k) {
        const have = new Set(r.items.map(x => x.token));
        r = { order: r.order, items: [...r.items, ...lm.top([], k, { prefix, keep: t => isWord(t) && !have.has(t) }).items].slice(0, k) };
      }
      return { prefix, items: r.items.map(x => ({ word: x.token, p: x.p })) };
    }
    return { learn, suggest, get size() { return lm.size; } };
  }

  const api = { ngram, mixer, softmax, uncertainty, best, suggester, words };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NextToken = api;
})(typeof window !== 'undefined' ? window : globalThis);
