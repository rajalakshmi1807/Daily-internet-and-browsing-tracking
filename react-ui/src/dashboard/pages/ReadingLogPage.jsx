import { useMemo, useState } from 'react';
import { ArrowUpDown, ExternalLink, Plus, Search, X } from 'lucide-react';
import { useAnalytics } from '../context/AnalyticsContext.jsx';
import { EmptyState, ErrorState, LoadingState, SourceBadge } from '../components/StatusStates.jsx';

const PAGE_SIZE = 5;

function CompletionBadge({ percent }) {
  if (percent >= 85) {
    return (
      <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
        Completed
      </span>
    );
  }
  if (percent >= 50) {
    return (
      <span className="inline-flex items-center rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-xs font-medium text-sky-300">
        In Progress
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300">
      Skimmed
    </span>
  );
}

export function ReadingLogPage() {
  const { reads, trackRead, loading, error, syncWithBackend } = useAnalytics();
  const [searchTerm, setSearchTerm] = useState('');
  const [domainFilter, setDomainFilter] = useState('all');
  const [sortBy, setSortBy] = useState('date-desc');
  const [page, setPage] = useState(1);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newMinutes, setNewMinutes] = useState(10);
  const [newScroll, setNewScroll] = useState(100);

  function handleAddRead(e) {
    e.preventDefault();
    const rawUrl = newUrl.trim();
    if (!rawUrl) return;
    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    trackRead({
      title: newTitle.trim() || normalizedUrl,
      url: normalizedUrl,
      timeSpentMinutes: Number(newMinutes) || 1,
      scrollPercent: Number(newScroll) || 0,
    });
    setNewTitle('');
    setNewUrl('');
    setNewMinutes(10);
    setNewScroll(100);
    setShowAddForm(false);
    setPage(1);
  }

  const domains = useMemo(() => {
    const unique = new Set(reads.map((r) => r.domain).filter(Boolean));
    return ['all', ...Array.from(unique).sort()];
  }, [reads]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = reads.filter((item) => {
      const matchesDomain = domainFilter === 'all' || item.domain === domainFilter;
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.domain.toLowerCase().includes(q);
      return matchesDomain && matchesQuery;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'date-desc') return new Date(b.timestamp) - new Date(a.timestamp);
      if (sortBy === 'date-asc') return new Date(a.timestamp) - new Date(b.timestamp);
      if (sortBy === 'time-desc') return b.timeSpentMinutes - a.timeSpentMinutes;
      if (sortBy === 'time-asc') return a.timeSpentMinutes - b.timeSpentMinutes;
      return 0;
    });
  }, [reads, searchTerm, domainFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (loading) return <LoadingState label="Loading reading log..." />;
  if (error) return <ErrorState message={error} onRetry={syncWithBackend} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">Reading Log</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Articles and documentation pages tracked with dwell time and scroll depth.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-500"
        >
          {showAddForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {showAddForm ? 'Close' : 'Add Reading'}
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddRead}
          className="space-y-4 rounded-xl border border-indigo-500/30 bg-zinc-900/70 p-5"
        >
          <h2 className="text-sm font-semibold text-zinc-100">Log Reading Session</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="text-zinc-300">Article Title</span>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. React Server Components Guide"
                required
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-indigo-500"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-zinc-300">Article URL</span>
              <input
                type="text"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://react.dev/learn"
                required
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-indigo-500"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-zinc-300">Time Spent (minutes)</span>
              <input
                type="number"
                min="1"
                max="600"
                value={newMinutes}
                onChange={(e) => setNewMinutes(e.target.value)}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-zinc-300">Scroll Completion (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                value={newScroll}
                onChange={(e) => setNewScroll(e.target.value)}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
            >
              Save Reading
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            placeholder="Search articles by title or domain..."
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-2 pl-9 pr-3 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-indigo-500"
          />
        </div>

        <select
          value={domainFilter}
          onChange={(e) => {
            setDomainFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-200 outline-none focus:border-indigo-500"
        >
          {domains.map((dom) => (
            <option key={dom} value={dom}>
              {dom === 'all' ? 'All Domains' : dom}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <ArrowUpDown className="h-4 w-4 text-zinc-500" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-200 outline-none focus:border-indigo-500"
          >
            <option value="date-desc">Newest First</option>
            <option value="date-asc">Oldest First</option>
            <option value="time-desc">Most Time Spent</option>
            <option value="time-asc">Least Time Spent</option>
          </select>
        </div>
      </div>

      {pageItems.length === 0 ? (
        <EmptyState
          title="No matching articles"
          description="Try clearing your search filter or opening search results in LocalSeek to log new reading sessions."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-zinc-800/80 bg-zinc-900/40">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-800/80 bg-zinc-900/80 text-xs uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Article</th>
                  <th className="px-4 py-3.5 font-medium">Domain</th>
                  <th className="px-4 py-3.5 font-medium">Time</th>
                  <th className="px-4 py-3.5 font-medium">Scroll</th>
                  <th className="px-4 py-3.5 font-medium">Date &amp; Time</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {pageItems.map((item) => (
                  <tr key={item.id} className="transition hover:bg-zinc-900/70">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-medium text-zinc-100 hover:text-indigo-400"
                        >
                          <span className="line-clamp-1">{item.title}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                        </a>
                        <SourceBadge source={item.source} />
                      </div>
                    </td>
                    <td className="px-4 py-4 text-xs text-zinc-400">{item.domain}</td>
                    <td className="px-4 py-4 text-xs font-medium text-zinc-200">
                      {item.timeSpentMinutes} min
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-indigo-500"
                            style={{ width: `${item.scrollPercent}%` }}
                          />
                        </div>
                        <span className="text-xs text-zinc-400">{item.scrollPercent}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-xs text-zinc-400">
                      {new Date(item.timestamp).toLocaleString()}
                    </td>
                    <td className="px-5 py-4">
                      <CompletionBadge percent={item.scrollPercent} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-zinc-800/80 px-5 py-3 text-xs text-zinc-400">
            <span>
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} articles
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="px-2 text-zinc-300">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
