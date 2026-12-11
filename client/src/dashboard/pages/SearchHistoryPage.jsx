import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ExternalLink, Plus, Search, Trash2, X } from 'lucide-react';
import { useAnalytics } from '../context/AnalyticsContext.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';
import { EmptyState, ErrorState, LoadingState, SourceBadge } from '../components/StatusStates.jsx';

export function SearchHistoryPage() {
  const {
    searches,
    overviewMetrics,
    trackedSearchesCount,
    trackSearch,
    clearSearchHistory,
    loading,
    error,
    syncWithBackend,
  } = useAnalytics();

  const [queryFilter, setQueryFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newQuery, setNewQuery] = useState('');
  const [newCategory, setNewCategory] = useState('Engineering');
  const [newClickedTitle, setNewClickedTitle] = useState('');
  const [newClickedUrl, setNewClickedUrl] = useState('');

  function handleAddSearch(e) {
    e.preventDefault();
    const trimmed = newQuery.trim();
    if (!trimmed) return;
    const rawUrl = newClickedUrl.trim();
    const normalizedUrl = rawUrl
      ? /^https?:\/\//i.test(rawUrl)
        ? rawUrl
        : `https://${rawUrl}`
      : '';
    trackSearch({
      query: trimmed,
      category: newCategory,
      clickedTitle: newClickedTitle.trim(),
      clickedUrl: normalizedUrl,
    });
    setNewQuery('');
    setNewCategory('Engineering');
    setNewClickedTitle('');
    setNewClickedUrl('');
    setShowAddForm(false);
  }

  const categories = useMemo(() => {
    const unique = new Set(searches.map((s) => s.category).filter(Boolean));
    return ['All', ...Array.from(unique)];
  }, [searches]);

  const filtered = useMemo(() => {
    const q = queryFilter.trim().toLowerCase();
    return searches.filter((item) => {
      const matchesCat = categoryFilter === 'All' || item.category === categoryFilter;
      const matchesQuery =
        !q ||
        item.query.toLowerCase().includes(q) ||
        (item.clickedTitle || '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [searches, queryFilter, categoryFilter]);

  if (loading) return <LoadingState label="Loading search history..." />;
  if (error) return <ErrorState message={error} onRetry={syncWithBackend} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">Search History</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Query trends, categories, and clicked results from your search sessions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-indigo-500"
          >
            {showAddForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showAddForm ? 'Close' : 'Add Search'}
          </button>

          <button
            type="button"
            disabled={trackedSearchesCount === 0}
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Tracked History ({trackedSearchesCount})
          </button>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddSearch}
          className="space-y-4 rounded-xl border border-indigo-500/30 bg-zinc-900/70 p-5"
        >
          <h2 className="text-sm font-semibold text-zinc-100">Log Search Query</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="text-zinc-300">Search Query</span>
              <input
                type="text"
                value={newQuery}
                onChange={(e) => setNewQuery(e.target.value)}
                placeholder="e.g. react router nested layouts"
                required
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-indigo-500"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-zinc-300">Category</span>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500"
              >
                <option value="Engineering">Engineering</option>
                <option value="Design">Design</option>
                <option value="Productivity">Productivity</option>
                <option value="Research">Research</option>
                <option value="LocalSeek">LocalSeek</option>
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-zinc-300">Clicked Page Title (optional)</span>
              <input
                type="text"
                value={newClickedTitle}
                onChange={(e) => setNewClickedTitle(e.target.value)}
                placeholder="e.g. React Router Docs"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-indigo-500"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-zinc-300">Clicked URL (optional)</span>
              <input
                type="text"
                value={newClickedUrl}
                onChange={(e) => setNewClickedUrl(e.target.value)}
                placeholder="https://reactrouter.com"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-indigo-500"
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
              Save Search
            </button>
          </div>
        </form>
      )}

      {/* Search Frequency Trends */}
      <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">Search Frequency Trends</h2>
            <p className="text-xs text-zinc-400">Daily query volume over the last 7 days</p>
          </div>
        </div>
        <div className="h-52 w-full">
          {overviewMetrics.searchTrends.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-zinc-500">
              Enable Demo Data in the sidebar to preview 7-day trend baselines.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overviewMetrics.searchTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                <XAxis dataKey="day" stroke="#71717a" fontSize={11} tickLine={false} />
                <YAxis stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                  contentStyle={{
                    backgroundColor: '#09090b',
                    borderColor: '#3f3f46',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="searches" name="Searches" fill="#38bdf8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={queryFilter}
            onChange={(e) => setQueryFilter(e.target.value)}
            placeholder="Filter queries or clicked pages..."
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-2 pl-9 pr-3 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                categoryFilter === cat
                  ? 'bg-indigo-600 text-white'
                  : 'border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Query List */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No search queries found"
          description="Run a search in LocalSeek or adjust your category filter to see queries here."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 transition hover:border-zinc-700 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-zinc-100">{item.query}</span>
                  <span className="rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[11px] text-zinc-400">
                    {item.category || 'General'}
                  </span>
                  <SourceBadge source={item.source} />
                </div>

                {item.clickedUrl ? (
                  <a
                    href={item.clickedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-sky-400 hover:underline"
                  >
                    <span>{item.clickedTitle || item.clickedUrl}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <p className="text-xs text-zinc-500">No result clicked yet</p>
                )}
              </div>

              <span className="shrink-0 text-xs text-zinc-500">
                {new Date(item.timestamp).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Clear tracked search history?"
        description="This permanently removes your locally tracked search queries. Demo data (if enabled) will remain unaffected."
        confirmLabel="Clear History"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          clearSearchHistory();
          setConfirmOpen(false);
        }}
      />
    </div>
  );
}
