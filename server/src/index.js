import express from 'express';
import cors from 'cors';
import { SearchIndex } from './indexer.js';
import { crawlWebsite } from './crawler.js';
import { AnalyticsStore } from './analytics.js';

const PORT = process.env.PORT || 3001;
const app = express();
const searchIndex = new SearchIndex();
const analyticsStore = new AnalyticsStore();

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/stats', (_req, res) => {
  res.json(searchIndex.getStats());
});

app.get('/api/search', (req, res) => {
  const query = String(req.query.q || '').trim();
  const page = Number(req.query.page) || 1;
  const limit = Math.min(Math.max(1, Number(req.query.limit) || 10), 25);

  const data = searchIndex.search(query, { page, limit });
  res.json(data);
});

app.post('/api/crawl', async (req, res) => {
  const { url, maxPages = 10, maxDepth = 1, sameDomainOnly = true } = req.body || {};

  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'A valid URL is required.' });
  }

  try {
    const result = await crawlWebsite(url.trim(), {
      maxPages,
      maxDepth,
      sameDomainOnly,
    });

    searchIndex.addDocuments(result.docs);

    res.json({
      seedUrl: result.seedUrl,
      crawledCount: result.crawledCount,
      errorCount: result.errorCount,
      errors: result.errors,
      stats: searchIndex.getStats(),
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Crawl failed.' });
  }
});

app.delete('/api/index', (_req, res) => {
  searchIndex.clear();
  res.json({ ok: true, stats: searchIndex.getStats() });
});

app.get('/api/analytics/summary', (_req, res) => {
  res.json(analyticsStore.getSummary());
});

app.post('/api/analytics/searches', (req, res) => {
  const entry = req.body;
  if (!entry || !entry.query) {
    return res.status(400).json({ error: 'Query is required.' });
  }
  res.status(201).json(analyticsStore.addSearch(entry));
});

app.post('/api/analytics/reads', (req, res) => {
  const entry = req.body;
  if (!entry || !entry.url) {
    return res.status(400).json({ error: 'URL is required.' });
  }
  res.status(201).json(analyticsStore.addRead(entry));
});

app.post('/api/analytics/heartbeat', (req, res) => {
  const entry = req.body;
  if (!entry || !entry.domain) {
    return res.status(400).json({ error: 'Domain is required.' });
  }
  res.status(201).json(analyticsStore.addHeartbeat(entry));
});

app.put('/api/analytics/settings', (req, res) => {
  res.json(analyticsStore.updateSettings(req.body || {}));
});

app.delete('/api/analytics', (req, res) => {
  const scope = String(req.query.scope || 'all');
  res.json({ ok: true, data: analyticsStore.clear(scope) });
});

app.listen(PORT, () => {
  console.log(`Search engine backend listening on http://localhost:${PORT}`);
});
