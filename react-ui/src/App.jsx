import { useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { useAnalytics } from './dashboard/context/AnalyticsContext.jsx';
import { DashboardLayout } from './dashboard/components/DashboardLayout.jsx';
import { OverviewPage } from './dashboard/pages/OverviewPage.jsx';
import { ReadingLogPage } from './dashboard/pages/ReadingLogPage.jsx';
import { SearchHistoryPage } from './dashboard/pages/SearchHistoryPage.jsx';
import { SettingsPage } from './dashboard/pages/SettingsPage.jsx';

function highlightSnippet(snippet, terms) {
  if (!snippet || !terms?.length) return snippet;
  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = snippet.split(regex);

  return parts.map((part, idx) =>
    regex.test(part) ? <mark key={idx}>{part}</mark> : <span key={idx}>{part}</span>
  );
}

function SearchExperience() {
  const { trackSearch, trackRead } = useAnalytics();
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [searchState, setSearchState] = useState(null);
  const [searching, setSearching] = useState(false);

  const [stats, setStats] = useState({ totalPages: 0, totalTerms: 0, totalDomains: 0 });
  const [showCrawler, setShowCrawler] = useState(false);

  const [crawlUrl, setCrawlUrl] = useState('');
  const [maxPages, setMaxPages] = useState(10);
  const [maxDepth, setMaxDepth] = useState(1);
  const [sameDomainOnly, setSameDomainOnly] = useState(true);
  const [crawling, setCrawling] = useState(false);
  const [crawlMessage, setCrawlMessage] = useState(null);

  async function fetchStats() {
    try {
      const res = await fetch('/api/stats');
      if (res.ok) {
        setStats(await res.json());
      }
    } catch {
      // Backend might still be starting up
    }
  }

  useEffect(() => {
    fetchStats();
  }, []);

  async function runSearch(searchQuery, page = 1) {
    const trimmed = searchQuery.trim();
    if (!trimmed) return;

    setSearching(true);
    setSubmittedQuery(trimmed);

    if (page === 1) {
      trackSearch({ query: trimmed, category: 'LocalSeek' });
    }

    try {
      const params = new URLSearchParams({
        q: trimmed,
        page: String(page),
        limit: '10',
      });
      const res = await fetch(`/api/search?${params.toString()}`);
      const data = await res.json();
      setSearchState(data);
    } catch {
      setSearchState({ results: [], total: 0, page: 1, limit: 10, tookMs: 0, terms: [] });
    } finally {
      setSearching(false);
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    runSearch(query, 1);
  }

  function resetHome() {
    setSearchState(null);
    setSubmittedQuery('');
    setQuery('');
  }

  async function handleCrawlSubmit(e) {
    e.preventDefault();
    if (!crawlUrl.trim()) return;

    setCrawling(true);
    setCrawlMessage(null);

    try {
      const res = await fetch('/api/crawl', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: crawlUrl.trim(),
          maxPages,
          maxDepth,
          sameDomainOnly,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setCrawlMessage({ type: 'error', text: data.error || 'Crawl failed.' });
      } else {
        setStats(data.stats);
        setCrawlMessage({
          type: 'success',
          text: `Indexed ${data.crawledCount} page(s) from ${data.seedUrl}.`,
        });
        if (submittedQuery) {
          runSearch(submittedQuery, 1);
        }
      }
    } catch {
      setCrawlMessage({ type: 'error', text: 'Could not reach search backend.' });
    } finally {
      setCrawling(false);
    }
  }

  async function handleClearIndex() {
    try {
      const res = await fetch('/api/index', { method: 'DELETE' });
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
        setSearchState(null);
        setCrawlMessage({ type: 'success', text: 'Local search index cleared.' });
      }
    } catch {
      setCrawlMessage({ type: 'error', text: 'Failed to clear index.' });
    }
  }

  const crawlerPanel = showCrawler && (
    <form className="crawl-panel" onSubmit={handleCrawlSubmit}>
      <h2>Crawl &amp; Index a Website</h2>
      <div className="crawl-row">
        <input
          type="url"
          className="crawl-input"
          placeholder="https://example.com"
          value={crawlUrl}
          onChange={(e) => setCrawlUrl(e.target.value)}
          required
        />
        <button type="submit" className="search-btn" disabled={crawling}>
          {crawling ? 'Crawling...' : 'Crawl'}
        </button>
      </div>
      <div className="crawl-options">
        <label>
          Max pages
          <input
            type="number"
            min="1"
            max="50"
            value={maxPages}
            onChange={(e) => setMaxPages(Number(e.target.value))}
          />
        </label>
        <label>
          Max depth
          <input
            type="number"
            min="0"
            max="3"
            value={maxDepth}
            onChange={(e) => setMaxDepth(Number(e.target.value))}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={sameDomainOnly}
            onChange={(e) => setSameDomainOnly(e.target.checked)}
          />{' '}
          Same domain only
        </label>
        {stats.totalPages > 0 && (
          <button type="button" className="text-btn danger" onClick={handleClearIndex}>
            Clear Index
          </button>
        )}
      </div>
      {crawlMessage && (
        <div className={`crawl-status ${crawlMessage.type === 'error' ? 'error' : ''}`}>
          {crawlMessage.text}
        </div>
      )}
    </form>
  );

  if (!searchState) {
    return (
      <main className="app-home">
        <div className="fixed right-5 top-5">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3.5 py-1.5 text-xs font-medium text-zinc-700 shadow-xs transition hover:border-zinc-300 hover:bg-zinc-100"
          >
            Analytics Dashboard →
          </Link>
        </div>

        <h1 className="wordmark" onClick={resetHome}>
          Local<span className="wordmark-accent">Seek</span>
        </h1>

        <form className="search-form" onSubmit={handleSearchSubmit}>
          <input
            type="text"
            className="search-input"
            placeholder="Search your indexed web..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <button type="submit" className="search-btn" disabled={searching}>
            {searching ? 'Searching...' : 'Search'}
          </button>
        </form>

        <div className="home-meta">
          <span>
            {stats.totalPages} {stats.totalPages === 1 ? 'page' : 'pages'} indexed ·{' '}
            {stats.totalTerms} terms
          </span>
          <button
            type="button"
            className="text-btn"
            onClick={() => setShowCrawler((prev) => !prev)}
          >
            {showCrawler ? 'Hide Crawler' : '+ Index a Website'}
          </button>
        </div>

        {crawlerPanel}
      </main>
    );
  }

  const totalPagesCount = Math.ceil((searchState.total || 0) / (searchState.limit || 10));

  return (
    <div>
      <header className="results-header">
        <h1 className="wordmark" onClick={resetHome}>
          Local<span className="wordmark-accent">Seek</span>
        </h1>

        <form className="search-form" onSubmit={handleSearchSubmit}>
          <input
            type="text"
            className="search-input"
            placeholder="Search your indexed web..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" className="search-btn" disabled={searching}>
            {searching ? '...' : 'Search'}
          </button>
        </form>

        <div className="header-actions">
          <button
            type="button"
            className="text-btn"
            onClick={() => setShowCrawler((prev) => !prev)}
          >
            {showCrawler ? 'Hide Crawler' : '+ Index a Website'}
          </button>
          <Link to="/dashboard" className="text-btn">
            Analytics Dashboard
          </Link>
        </div>
      </header>

      <main className="results-main">
        {crawlerPanel}

        <div className="results-meta" style={{ marginTop: showCrawler ? '20px' : 0 }}>
          About {searchState.total} {searchState.total === 1 ? 'result' : 'results'} (
          {searchState.tookMs} ms)
        </div>

        {searchState.results.length === 0 ? (
          <div className="empty-state">
            <p>
              No indexed pages matched <strong>{submittedQuery}</strong>.
            </p>
            {stats.totalPages === 0 ? (
              <p>
                Your local index is currently empty. Click <strong>+ Index a Website</strong> above
                to crawl a URL first.
              </p>
            ) : (
              <p>Try different keywords or crawl more websites into your index.</p>
            )}
          </div>
        ) : (
          searchState.results.map((item) => (
            <article key={item.url} className="result-item">
              <div className="result-url">
                <span className="result-domain">{item.domain}</span> · {item.url}
              </div>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="result-title"
                onClick={() => {
                  trackSearch({
                    query: submittedQuery,
                    clickedUrl: item.url,
                    clickedTitle: item.title,
                    category: 'LocalSeek',
                  });
                  trackRead({
                    title: item.title,
                    domain: item.domain,
                    url: item.url,
                    timeSpentMinutes: 4,
                    scrollPercent: 80,
                  });
                }}
              >
                {item.title}
              </a>
              <p className="result-snippet">
                {highlightSnippet(item.snippet, searchState.terms)}
              </p>
            </article>
          ))
        )}

        {totalPagesCount > 1 && (
          <div className="pagination">
            <button
              type="button"
              className="text-btn"
              disabled={searchState.page <= 1}
              onClick={() => runSearch(submittedQuery, searchState.page - 1)}
            >
              Previous
            </button>
            <span className="results-meta" style={{ margin: 0 }}>
              Page {searchState.page} of {totalPagesCount}
            </span>
            <button
              type="button"
              className="text-btn"
              disabled={searchState.page >= totalPagesCount}
              onClick={() => runSearch(submittedQuery, searchState.page + 1)}
            >
              Next
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<SearchExperience />} />
      <Route path="/dashboard" element={<DashboardLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path="reading" element={<ReadingLogPage />} />
        <Route path="searches" element={<SearchHistoryPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
    </Routes>
  );
}
