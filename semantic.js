/* YIIA — Optional neural semantic ranking (multilingual-e5-small, runs in the browser).
 * The library and model are downloaded only after the user enables this feature. */

const LIB_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.2.0';
const MODEL = 'Xenova/multilingual-e5-small';

let loading = null;
const cache = new Map();

export function loadSemanticModel(onProgress) {
  if (!loading) {
    loading = import(LIB_URL)
      .then(({ pipeline }) =>
        pipeline('feature-extraction', MODEL, {
          dtype: 'q8',
          progress_callback: (p) => {
            if (onProgress && p.status === 'progress') onProgress(Math.round(p.progress), p.file);
          }
        })
      )
      .catch((err) => {
        loading = null;
        throw err;
      });
  }
  return loading;
}

export async function semanticScores(query, docs) {
  const extract = await loadSemanticModel();
  const embed = async (text) => {
    if (!cache.has(text)) {
      const out = await extract(text, { pooling: 'mean', normalize: true });
      if (cache.size > 600) cache.clear();
      cache.set(text, Array.from(out.data));
    }
    return cache.get(text);
  };
  // E5 requires these prefixes.
  const q = await embed(`query: ${query}`);
  const scores = [];
  for (const doc of docs) {
    const v = await embed(`passage: ${doc.slice(0, 1200)}`);
    scores.push(v.reduce((s, x, i) => s + x * q[i], 0));
  }
  return scores;
}
