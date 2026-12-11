const express = require('express');
const cors = require('cors');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

function extractDomain(rawUrl = '') {
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return '';
  }
}

function getStats() {
  const rows = db.prepare('SELECT domain, content FROM pages').all();
  const domains = new Set();
  const terms = new Set();

  for (const row of rows) {
    if (row.domain) domains.add(row.domain);
    const words = (row.content || '').toLowerCase().match(/[a-z0-9]{2,}/g) || [];
    for (const w of words) terms.add(w);
  }

  return {
    totalPages: rows.length,
    totalTerms: terms.size,
    totalDomains: domains.size,
  };
}

function stripHtml(html = '') {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';

  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const links = [];
  const hrefRegex = /href=["']([^"'#]+)["']/gi;
  let m;
  while ((m = hrefRegex.exec(html)) !== null) {
    links.push(m[1]);
  }

  return { title, text, links };
}

function buildSnippet(content = '', terms = []) {
  if (!content) return '';
  const lower = content.toLowerCase();
  let bestIdx = 0;

  for (const t of terms) {
    const idx = lower.indexOf(t);
    if (idx !== -1) {
      bestIdx = Math.max(0, idx - 60);
      break;
    }
  }

  const slice = content.slice(bestIdx, bestIdx + 200).trim();
  return (bestIdx > 0 ? '...' : '') + slice + (bestIdx + 200 < content.length ? '...' : '');
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// ==================== ITEMS CRUD API ====================

app.get('/api/items', (req, res) => {
  try {
    const items = db
      .prepare('SELECT * FROM items ORDER BY created_at DESC, id DESC')
      .all();
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch items', details: err.message });
  }
});

app.post('/api/items', (req, res) => {
  const {
    title,
    type = 'read',
    url = '',
    domain = '',
    category = 'Reading',
    duration_minutes = 0,
    scroll_percent = 0,
  } = req.body || {};

  if (typeof title !== 'string' || title.trim().length === 0) {
    return res.status(400).json({ error: 'title is required and must be a non-empty string' });
  }

  const parsedDuration = Number(duration_minutes);
  const parsedScroll = Number(scroll_percent);

  if (Number.isNaN(parsedDuration) || parsedDuration < 0) {
    return res.status(400).json({ error: 'duration_minutes must be a non-negative number' });
  }
  if (Number.isNaN(parsedScroll) || parsedScroll < 0 || parsedScroll > 100) {
    return res.status(400).json({ error: 'scroll_percent must be between 0 and 100' });
  }

  const cleanUrl = typeof url === 'string' ? url.trim() : '';
  const resolvedDomain =
    (typeof domain === 'string' ? domain.trim() : '') || extractDomain(cleanUrl);

  try {
    const info = db
      .prepare(`
        INSERT INTO items (title, type, url, domain, category, duration_minutes, scroll_percent)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        title.trim(),
        typeof type === 'string' && type.trim() ? type.trim() : 'read',
        cleanUrl,
        resolvedDomain,
        typeof category === 'string' && category.trim() ? category.trim() : 'Reading',
        Math.round(parsedDuration),
        Math.round(parsedScroll)
      );

    const created = db.prepare('SELECT * FROM items WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create item', details: err.message });
  }
});

app.delete('/api/items/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid item id' });
  }

  try {
    const result = db.prepare('DELETE FROM items WHERE id = ?').run(id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Item not found' });
    }
    res.json({ deleted: true, id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete item', details: err.message });
  }
});

// ==================== ANALYTICS DASHBOARD API ====================

app.get('/api/analytics/summary', (req, res) => {
  try {
    const reads = db.prepare('SELECT * FROM reads ORDER BY timestamp DESC').all();
    const searches = db.prepare('SELECT * FROM searches ORDER BY timestamp DESC').all();
    const heartbeats = db.prepare('SELECT * FROM heartbeats ORDER BY timestamp DESC').all();
    const settingsRow = db.prepare('SELECT data FROM settings WHERE id = 1').get();
    const settings = settingsRow ? JSON.parse(settingsRow.data) : null;

    res.json({ reads, searches, heartbeats, settings });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load analytics summary', details: err.message });
  }
});

app.post('/api/analytics/reads', (req, res) => {
  const {
    id,
    title,
    domain = '',
    url = '',
    category = 'Reading',
    timeSpentMinutes = 1,
    scrollPercent = 0,
    timestamp,
    source = 'tracked',
  } = req.body || {};

  if (!title && !url) {
    return res.status(400).json({ error: 'title or url is required' });
  }

  const entryId = id || `tracked-read-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const resolvedDomain = domain || extractDomain(url);
  const ts = timestamp || new Date().toISOString();

  try {
    db.prepare(`
      INSERT OR REPLACE INTO reads (id, title, domain, url, category, timeSpentMinutes, scrollPercent, timestamp, source)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      entryId,
      String(title || url).trim(),
      resolvedDomain,
      String(url).trim(),
      String(category || 'Reading'),
      Math.max(1, Math.round(Number(timeSpentMinutes) || 1)),
      Math.min(100, Math.max(0, Math.round(Number(scrollPercent) || 0))),
      ts,
      source
    );

    const created = db.prepare('SELECT * FROM reads WHERE id = ?').get(entryId);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: 'Failed to save read entry', details: err.message });
  }
});

app.post('/api/analytics/searches', (req, res) => {
  const {
    id,
    query,
    category = 'LocalSeek',
    clickedUrl = '',
    clickedTitle = '',
    timestamp,
    source = 'tracked',
  } = req.body || {};

  if (typeof query !== 'string' || query.trim().length === 0) {
    return res.status(400).json({ error: 'query is required' });
  }

  const entryId = id || `tracked-search-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const ts = timestamp || new Date().toISOString();

  try {
    db.prepare(`
      INSERT OR REPLACE INTO searches (id, query, category, clickedUrl, clickedTitle, timestamp, source)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      entryId,
      query.trim(),
      String(category || 'LocalSeek'),
      String(clickedUrl || '').trim(),
      String(clickedTitle || '').trim(),
      ts,
      source
    );

    const created = db.prepare('SELECT * FROM searches WHERE id = ?').get(entryId);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: 'Failed to save search entry', details: err.message });
  }
});

app.post('/api/analytics/heartbeat', (req, res) => {
  const {
    id,
    url = '',
    domain = '',
    title = '',
    category = 'Reading',
    seconds = 30,
    timestamp,
  } = req.body || {};

  const entryId = id || `hb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const resolvedDomain = domain || extractDomain(url);
  const ts = timestamp || new Date().toISOString();

  try {
    db.prepare(`
      INSERT OR REPLACE INTO heartbeats (id, url, domain, title, category, seconds, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      entryId,
      String(url).trim(),
      resolvedDomain,
      String(title).trim(),
      String(category || 'Reading'),
      Math.max(1, Math.round(Number(seconds) || 30)),
      ts
    );

    const created = db.prepare('SELECT * FROM heartbeats WHERE id = ?').get(entryId);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: 'Failed to save heartbeat', details: err.message });
  }
});

app.put('/api/analytics/settings', (req, res) => {
  const payload = req.body;
  if (!payload || typeof payload !== 'object') {
    return res.status(400).json({ error: 'Settings object is required' });
  }

  try {
    db.prepare('INSERT OR REPLACE INTO settings (id, data) VALUES (1, ?)').run(
      JSON.stringify(payload)
    );
    res.json({ ok: true, settings: payload });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save settings', details: err.message });
  }
});

app.delete('/api/analytics', (req, res) => {
  const scope = req.query.scope || 'all';
  try {
    if (scope === 'searches') {
      db.prepare('DELETE FROM searches').run();
    } else {
      db.prepare('DELETE FROM reads').run();
      db.prepare('DELETE FROM searches').run();
      db.prepare('DELETE FROM heartbeats').run();
    }
    res.json({ deleted: true, scope });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete analytics data', details: err.message });
  }
});

// ==================== LOCALSEEK SEARCH & CRAWLER API ====================

app.get('/api/stats', (req, res) => {
  try {
    res.json(getStats());
  } catch (err) {
    res.status(500).json({ error: 'Failed to load stats', details: err.message });
  }
});

app.get('/api/search', (req, res) => {
  const started = Date.now();
  const q = String(req.query.q || '').trim();
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));

  if (!q) {
    return res.json({ results: [], total: 0, page, limit, tookMs: 0, terms: [] });
  }

  const terms = q
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z0-9]/g, ''))
    .filter(Boolean);

  try {
    const allPages = db.prepare('SELECT url, domain, title, content FROM pages').all();
    const scored = [];

    for (const row of allPages) {
      const titleLower = (row.title || '').toLowerCase();
      const contentLower = (row.content || '').toLowerCase();
      let score = 0;

      for (const term of terms) {
        if (titleLower.includes(term)) score += 3;
        if (contentLower.includes(term)) score += 1;
      }

      if (score > 0) {
        scored.push({
          url: row.url,
          domain: row.domain,
          title: row.title,
          snippet: buildSnippet(row.content, terms),
          score,
        });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    const total = scored.length;
    const offset = (page - 1) * limit;
    const results = scored.slice(offset, offset + limit);

    res.json({
      results,
      total,
      page,
      limit,
      tookMs: Date.now() - started,
      terms,
    });
  } catch (err) {
    res.status(500).json({ error: 'Search failed', details: err.message });
  }
});

app.post('/api/crawl', async (req, res) => {
  const { url, maxPages = 10, maxDepth = 1, sameDomainOnly = true } = req.body || {};
  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'A valid URL is required' });
  }

  let seed;
  try {
    seed = new URL(url.trim());
  } catch {
    return res.status(400).json({ error: 'Invalid URL format' });
  }

  const limitPages = Math.min(25, Math.max(1, Number(maxPages) || 10));
  const limitDepth = Math.min(3, Math.max(0, Number(maxDepth) || 1));
  const visited = new Set();
  const queue = [{ target: seed.href, depth: 0 }];
  let crawledCount = 0;

  const upsertPage = db.prepare(`
    INSERT INTO pages (url, domain, title, content)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(url) DO UPDATE SET
      domain = excluded.domain,
      title = excluded.title,
      content = excluded.content,
      crawled_at = CURRENT_TIMESTAMP
  `);

  while (queue.length > 0 && crawledCount < limitPages) {
    const { target, depth } = queue.shift();
    if (visited.has(target)) continue;
    visited.add(target);

    try {
      const response = await fetch(target, {
        headers: { 'User-Agent': 'LocalSeekBot/1.0' },
        signal: AbortSignal.timeout(6000),
      });
      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || !contentType.includes('text/html')) continue;

      const html = await response.text();
      const { title, text, links } = stripHtml(html);
      const parsed = new URL(target);

      upsertPage.run(target, parsed.hostname, title || target, text.slice(0, 20000));
      crawledCount += 1;

      if (depth < limitDepth) {
        for (const href of links) {
          try {
            const nextUrl = new URL(href, target);
            if (!['http:', 'https:'].includes(nextUrl.protocol)) continue;
            if (sameDomainOnly && nextUrl.hostname !== seed.hostname) continue;
            nextUrl.hash = '';
            if (!visited.has(nextUrl.href)) {
              queue.push({ target: nextUrl.href, depth: depth + 1 });
            }
          } catch {
            // Skip malformed links
          }
        }
      }
    } catch {
      // Skip unreachable pages
    }
  }

  res.json({
    crawledCount,
    seedUrl: seed.href,
    stats: getStats(),
  });
});

app.listen(PORT, () => {
  console.log(`Backend server listening on http://localhost:${PORT}`);
});
