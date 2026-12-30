/* YIIA — Browser-Native Web & Document Reader
 * Separates original content from normalized content, detects CORS blocks and prompt injection.
 */

import { detectPromptInjection, extractDomain, fetchWithTimeout, safeId, sanitizeUrl, stripHtmlToText } from './security.js';

export function extractHtmlStructure(rawHtml) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(String(rawHtml || ''), 'text/html');
  doc.querySelectorAll('script, style, noscript, iframe, object, embed, svg').forEach((el) => el.remove());

  const title = (doc.querySelector('title')?.textContent || doc.querySelector('h1')?.textContent || '').trim();
  const headings = Array.from(doc.querySelectorAll('h1, h2, h3, h4'))
    .map((el) => el.textContent.trim())
    .filter(Boolean)
    .slice(0, 40);
  const paragraphs = Array.from(doc.querySelectorAll('p, li'))
    .map((el) => el.textContent.replace(/\s+/g, ' ').trim())
    .filter((t) => t.length > 20)
    .slice(0, 80);

  const tables = Array.from(doc.querySelectorAll('table')).slice(0, 6).map((table) => {
    return Array.from(table.querySelectorAll('tr')).slice(0, 20).map((row) => {
      return Array.from(row.querySelectorAll('th, td')).map((cell) => cell.textContent.replace(/\s+/g, ' ').trim());
    });
  });

  const author = doc.querySelector('meta[name="author"]')?.getAttribute('content') || null;
  const publishedAt =
    doc.querySelector('meta[property="article:published_time"]')?.getAttribute('content')?.slice(0, 10) ||
    doc.querySelector('meta[name="date"]')?.getAttribute('content')?.slice(0, 10) ||
    null;

  const normalizedContent = stripHtmlToText(rawHtml);

  return { title, author, publishedAt, headings, paragraphs, tables, normalizedContent };
}

export function extractMarkdownStructure(rawMd) {
  const lines = String(rawMd || '').split(/\r?\n/);
  const headings = [];
  const paragraphs = [];
  const tables = [];
  let currentTable = [];
  let paraBuf = [];

  const flushPara = () => {
    const text = paraBuf.join(' ').trim();
    if (text) paragraphs.push(text);
    paraBuf = [];
  };
  const flushTable = () => {
    if (currentTable.length > 0) {
      tables.push(currentTable);
      currentTable = [];
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushPara();
      flushTable();
      continue;
    }
    const hMatch = trimmed.match(/^#{1,4}\s+(.+)/);
    if (hMatch) {
      flushPara();
      flushTable();
      headings.push(hMatch[1].trim());
      continue;
    }
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      flushPara();
      if (/^\|[\s:-]+\|/.test(trimmed)) continue;
      const cells = trimmed.slice(1, -1).split('|').map((c) => c.trim());
      currentTable.push(cells);
      continue;
    }
    flushTable();
    paraBuf.push(trimmed);
  }
  flushPara();
  flushTable();

  const normalizedContent = lines
    .map((l) => l.replace(/^#{1,6}\s+/, '').replace(/[*_`~]/g, '').trim())
    .filter(Boolean)
    .join(' ');

  return {
    title: headings[0] || '',
    author: null,
    publishedAt: null,
    headings,
    paragraphs,
    tables,
    normalizedContent
  };
}

export function extractPlainTextStructure(rawText) {
  const blocks = String(rawText || '')
    .split(/\n{2,}/)
    .map((b) => b.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  return {
    title: blocks[0]?.slice(0, 96) || '',
    author: null,
    publishedAt: null,
    headings: blocks.length ? [blocks[0].slice(0, 96)] : [],
    paragraphs: blocks,
    tables: [],
    normalizedContent: blocks.join(' ')
  };
}

/* Lightweight client-side PDF literal-text extractor (zero external CDN required)
 * Reports cleanly if a PDF is compressed/scanned and suggests PDF.js integration.
 */
export async function extractPdfBestEffort(file) {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder('latin1');
  const raw = decoder.decode(bytes);
  const matches = [];
  const regex = /\(([^()\\]{4,240})\)\s*Tj/g;
  let match;
  while ((match = regex.exec(raw)) !== null && matches.length < 400) {
    const cleaned = match[1].replace(/[^\x20-\x7E\u0600-\u06FF]/g, ' ').trim();
    if (cleaned.length > 3) matches.push(cleaned);
  }
  const text = matches.join(' ');
  const isReadable = text.length > 25;
  const fallbackNote = isReadable
    ? text
    : `PDF imported (${Math.round(bytes.length / 1024)} KB). Binary text streams appear compressed or image-scanned; attach PDF.js worker for full OCR/stream decoding.`;

  return {
    originalContent: fallbackNote,
    structure: extractPlainTextStructure(fallbackNote),
    pdfStreamExtracted: isReadable
  };
}

export async function parseLocalFile(file) {
  const name = file.name || 'document.txt';
  const ext = name.split('.').pop().toLowerCase();
  let originalContent = '';
  let structure;
  let documentType = 'text';

  if (ext === 'pdf') {
    documentType = 'pdf';
    const pdf = await extractPdfBestEffort(file);
    originalContent = pdf.originalContent;
    structure = pdf.structure;
  } else {
    originalContent = await file.text();
    if (ext === 'html' || ext === 'htm') {
      documentType = 'html';
      structure = extractHtmlStructure(originalContent);
    } else if (ext === 'md' || ext === 'markdown') {
      documentType = 'markdown';
      structure = extractMarkdownStructure(originalContent);
    } else {
      documentType = 'text';
      structure = extractPlainTextStructure(originalContent);
    }
  }

  const injection = detectPromptInjection(originalContent);
  return {
    id: safeId('src'),
    title: structure.title || name,
    url: '',
    domain: 'local-import',
    author: structure.author,
    publisher: 'Local Import',
    documentType,
    collection: 'imports',
    language: /[\u0600-\u06FF]/.test(structure.normalizedContent) ? 'fa' : 'en',
    tags: [documentType, 'local'],
    publishedAt: structure.publishedAt,
    retrievedAt: new Date().toISOString(),
    syndicationGroup: null,
    isSyndicated: false,
    sampleData: false,
    retrievalStatus: 'imported_local',
    securityFlags: injection.flagged ? ['prompt_injection_pattern'] : [],
    originalContent,
    normalizedContent: structure.normalizedContent,
    structure: {
      headings: structure.headings,
      paragraphs: structure.paragraphs,
      tables: structure.tables
    }
  };
}

export function buildManualSource({ title, url = '', content, collection = 'manual', tags = '' }) {
  const safeUrl = sanitizeUrl(url) || '';
  const looksHtml = /<\/?[a-z][\s\S]*>/i.test(content);
  const looksMd = /^#{1,4}\s+/m.test(content);
  const structure = looksHtml
    ? extractHtmlStructure(content)
    : looksMd
      ? extractMarkdownStructure(content)
      : extractPlainTextStructure(content);
  const injection = detectPromptInjection(content);

  return {
    id: safeId('src'),
    title: (title || structure.title || safeUrl || 'Untitled document').trim(),
    url: safeUrl,
    domain: safeUrl ? extractDomain(safeUrl) : 'manual-entry',
    author: structure.author,
    publisher: safeUrl ? extractDomain(safeUrl) : 'Manual Entry',
    documentType: looksHtml ? 'html' : looksMd ? 'markdown' : 'text',
    collection,
    language: /[\u0600-\u06FF]/.test(structure.normalizedContent) ? 'fa' : 'en',
    tags: String(tags || '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean),
    publishedAt: structure.publishedAt,
    retrievedAt: new Date().toISOString(),
    syndicationGroup: null,
    isSyndicated: false,
    sampleData: false,
    retrievalStatus: 'manual_entry',
    securityFlags: injection.flagged ? ['prompt_injection_pattern'] : [],
    originalContent: String(content || ''),
    normalizedContent: structure.normalizedContent,
    structure: {
      headings: structure.headings,
      paragraphs: structure.paragraphs,
      tables: structure.tables
    }
  };
}

export async function fetchRemoteDocument(rawUrl, timeoutMs = 8000) {
  const safeUrl = sanitizeUrl(rawUrl);
  if (!safeUrl) {
    throw new Error('Blocked URL scheme. Only http:// and https:// URLs are permitted.');
  }

  let response;
  try {
    response = await fetchWithTimeout(safeUrl, { method: 'GET' }, timeoutMs);
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(`Request timed out after ${timeoutMs} ms.`);
    }
    throw new Error(
      `CORS or network restriction blocked direct browser fetch for ${extractDomain(safeUrl)}. ` +
      'Import the document locally or route fetches through your own server proxy.'
    );
  }

  if (!response.ok) {
    throw new Error(`Target host returned HTTP ${response.status} (${response.statusText || 'Error'}).`);
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('text/') && !contentType.includes('html') && !contentType.includes('json') && !contentType.includes('markdown')) {
    throw new Error(`Unsupported remote content-type "${contentType || 'unknown'}". Download and import locally.`);
  }

  const rawText = await response.text();
  const structure = contentType.includes('html')
    ? extractHtmlStructure(rawText)
    : contentType.includes('markdown')
      ? extractMarkdownStructure(rawText)
      : extractPlainTextStructure(rawText);
  const injection = detectPromptInjection(rawText);

  return {
    id: safeId('src'),
    title: structure.title || extractDomain(safeUrl),
    url: safeUrl,
    domain: extractDomain(safeUrl),
    author: structure.author,
    publisher: extractDomain(safeUrl),
    documentType: contentType.includes('html') ? 'html' : 'text',
    collection: 'web-fetch',
    language: /[\u0600-\u06FF]/.test(structure.normalizedContent) ? 'fa' : 'en',
    tags: ['web-fetch'],
    publishedAt: structure.publishedAt,
    retrievedAt: new Date().toISOString(),
    syndicationGroup: null,
    isSyndicated: false,
    sampleData: false,
    retrievalStatus: 'fetched_live',
    securityFlags: injection.flagged ? ['prompt_injection_pattern'] : [],
    originalContent: rawText.slice(0, 120000),
    normalizedContent: structure.normalizedContent.slice(0, 100000),
    structure: {
      headings: structure.headings,
      paragraphs: structure.paragraphs,
      tables: structure.tables
    }
  };
}
