import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const INDEX_FILE = path.join(DATA_DIR, 'index.json');

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'but', 'by', 'for', 'from',
  'has', 'have', 'he', 'in', 'is', 'it', 'its', 'of', 'on', 'or', 'that',
  'the', 'to', 'was', 'were', 'will', 'with', 'this', 'they', 'you', 'your',
]);

/**
 * Tokenize text into normalized, non-stopword terms.
 */
export function tokenize(text = '') {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

function countTermFrequencies(tokens) {
  const counts = {};
  for (const token of tokens) {
    counts[token] = (counts[token] || 0) + 1;
  }
  return counts;
}

/**
 * Extract a snippet centered around the first matching query term.
 */
function buildSnippet(text, queryTerms, maxLength = 200) {
  if (!text) return '';
  const lower = text.toLowerCase();
  let bestIndex = -1;

  for (const term of queryTerms) {
    const idx = lower.indexOf(term);
    if (idx !== -1 && (bestIndex === -1 || idx < bestIndex)) {
      bestIndex = idx;
    }
  }

  if (bestIndex === -1) {
    return text.length > maxLength ? `${text.slice(0, maxLength).trim()}...` : text;
  }

  const start = Math.max(0, bestIndex - 60);
  const end = Math.min(text.length, start + maxLength);
  let snippet = text.slice(start, end).trim();

  if (start > 0) snippet = `...${snippet}`;
  if (end < text.length) snippet = `${snippet}...`;
  return snippet;
}

export class SearchIndex {
  constructor() {
    this.docs = new Map(); // url -> doc record
    this.postings = new Map(); // term -> Map<url, { titleTf, bodyTf }>
    this.avgBodyLength = 0;
    this.lastCrawledAt = null;
    this.load();
  }

  load() {
    try {
      if (!fs.existsSync(INDEX_FILE)) return;
      const raw = JSON.parse(fs.readFileSync(INDEX_FILE, 'utf8'));
      if (Array.isArray(raw.docs)) {
        for (const doc of raw.docs) {
          this.docs.set(doc.url, doc);
        }
      }
      this.lastCrawledAt = raw.lastCrawledAt || null;
      this.rebuildPostings();
    } catch (err) {
      console.error('Failed to load index from disk:', err.message);
    }
  }

  save() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const payload = {
      lastCrawledAt: this.lastCrawledAt,
      docs: Array.from(this.docs.values()),
    };
    fs.writeFileSync(INDEX_FILE, JSON.stringify(payload, null, 2), 'utf8');
  }

  rebuildPostings() {
    this.postings.clear();
    let totalBodyTokens = 0;

    for (const doc of this.docs.values()) {
      const titleTokens = tokenize(`${doc.title || ''} ${doc.h1 || ''}`);
      const bodyTokens = tokenize(`${doc.description || ''} ${doc.text || ''}`);
      doc.bodyLength = bodyTokens.length;
      totalBodyTokens += bodyTokens.length;

      const titleTf = countTermFrequencies(titleTokens);
      const bodyTf = countTermFrequencies(bodyTokens);
      const allTerms = new Set([...Object.keys(titleTf), ...Object.keys(bodyTf)]);

      for (const term of allTerms) {
        if (!this.postings.has(term)) {
          this.postings.set(term, new Map());
        }
        this.postings.get(term).set(doc.url, {
          titleTf: titleTf[term] || 0,
          bodyTf: bodyTf[term] || 0,
        });
      }
    }

    this.avgBodyLength = this.docs.size > 0 ? totalBodyTokens / this.docs.size : 0;
  }

  addDocuments(newDocs) {
    if (!newDocs.length) return;
    for (const doc of newDocs) {
      this.docs.set(doc.url, doc);
    }
    this.lastCrawledAt = new Date().toISOString();
    this.rebuildPostings();
    this.save();
  }

  clear() {
    this.docs.clear();
    this.postings.clear();
    this.avgBodyLength = 0;
    this.lastCrawledAt = null;
    if (fs.existsSync(INDEX_FILE)) {
      fs.unlinkSync(INDEX_FILE);
    }
  }

  /**
   * BM25-inspired ranking with title boost.
   */
  search(query, { page = 1, limit = 10 } = {}) {
    const startedAt = performance.now();
    const queryTerms = Array.from(new Set(tokenize(query)));
    const totalDocs = this.docs.size;

    if (!queryTerms.length || totalDocs === 0) {
      return {
        query,
        terms: queryTerms,
        results: [],
        total: 0,
        page,
        limit,
        tookMs: Math.round((performance.now() - startedAt) * 100) / 100,
      };
    }

    const k1 = 1.5;
    const b = 0.75;
    const avgLen = this.avgBodyLength || 1;
    const scores = new Map();

    for (const term of queryTerms) {
      const termPostings = this.postings.get(term);
      if (!termPostings) continue;

      const df = termPostings.size;
      const idf = Math.log(1 + (totalDocs - df + 0.5) / (df + 0.5));

      for (const [url, tf] of termPostings.entries()) {
        const doc = this.docs.get(url);
        const docLen = doc?.bodyLength || avgLen;
        const norm = 1 - b + b * (docLen / avgLen);

        const bodyScore = (tf.bodyTf * (k1 + 1)) / (tf.bodyTf + k1 * norm);
        const titleBoost = tf.titleTf > 0 ? 2.5 * Math.min(tf.titleTf, 3) : 0;
        const urlBoost = url.toLowerCase().includes(term) ? 1.2 : 0;

        const termScore = idf * (bodyScore + titleBoost + urlBoost);
        scores.set(url, (scores.get(url) || 0) + termScore);
      }
    }

    const ranked = Array.from(scores.entries())
      .sort((a, bScore) => bScore[1] - aScore[1])
      .map(([url, score]) => {
        const doc = this.docs.get(url);
        return {
          url: doc.url,
          domain: doc.domain,
          title: doc.title || doc.url,
          snippet: buildSnippet(doc.description || doc.text, queryTerms),
          score: Math.round(score * 1000) / 1000,
          crawledAt: doc.crawledAt,
        };
      });

    const total = ranked.length;
    const safePage = Math.max(1, page);
    const offset = (safePage - 1) * limit;

    return {
      query,
      terms: queryTerms,
      results: ranked.slice(offset, offset + limit),
      total,
      page: safePage,
      limit,
      tookMs: Math.round((performance.now() - startedAt) * 100) / 100,
    };
  }

  getStats() {
    const domains = new Set();
    for (const doc of this.docs.values()) {
      if (doc.domain) domains.add(doc.domain);
    }
    return {
      totalPages: this.docs.size,
      totalTerms: this.postings.size,
      totalDomains: domains.size,
      domains: Array.from(domains).slice(0, 12),
      lastCrawledAt: this.lastCrawledAt,
    };
  }
}
