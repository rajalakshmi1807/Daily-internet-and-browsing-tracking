import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Link } from 'react-router-dom';
import { BookOpen, Clock, Globe, Search, Sparkles, Target, Zap } from 'lucide-react';
import { useAnalytics } from '../context/AnalyticsContext.jsx';
import { KpiCard } from '../components/KpiCard.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/StatusStates.jsx';

function formatHoursMinutes(totalMinutes) {
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hrs === 0) return `${mins}m`;
  return `${hrs}h ${mins}m`;
}

function DarkTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-zinc-700/80 bg-zinc-950/95 px-3 py-2 text-xs shadow-xl">
      {label && <p className="mb-1 font-medium text-zinc-200">{label}</p>}
      {payload.map((entry) => (
        <p key={entry.name} className="flex items-center gap-2 text-zinc-300">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: entry.color || entry.payload?.color || '#6366f1' }}
          />
          <span className="capitalize">{entry.name}:</span>
          <span className="font-semibold text-zinc-100">
            {entry.value}m
            {typeof entry.payload?.percent === 'number' ? ` (${entry.payload.percent}%)` : ''}
          </span>
        </p>
      ))}
    </div>
  );
}

export function OverviewPage() {
  const {
    overviewMetrics,
    includeDemoData,
    setIncludeDemoData,
    trackedReadsCount,
    trackedSearchesCount,
    settings,
    loading,
    error,
    syncWithBackend,
  } = useAnalytics();

  if (loading) return <LoadingState label="Loading overview analytics..." />;
  if (error) return <ErrorState message={error} onRetry={syncWithBackend} />;

  const hasData = includeDemoData || trackedReadsCount > 0 || trackedSearchesCount > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">Overview</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Screen time, reading depth, and search velocity across your activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {includeDemoData ? (
            <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
              Showing Demo + Tracked Activity
            </span>
          ) : (
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
              Showing Live Tracked Activity Only
            </span>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          title="Total Screen Time"
          value={formatHoursMinutes(overviewMetrics.totalScreenMinutes)}
          subtitle={`${overviewMetrics.todayDay} limit: ${formatHoursMinutes(overviewMetrics.todayLimitMinutes)}`}
          icon={Clock}
          accent="indigo"
        />
        <KpiCard
          title="Reading Time"
          value={formatHoursMinutes(overviewMetrics.readingMinutes)}
          subtitle={`Goal: ${formatHoursMinutes(settings.readingGoalMinutes)}`}
          icon={BookOpen}
          accent="emerald"
        />
        <KpiCard
          title="Total Searches"
          value={overviewMetrics.totalSearches}
          subtitle={`Goal: ${settings.searchGoalCount} queries`}
          icon={Search}
          accent="sky"
        />
        <KpiCard
          title="Focus Score"
          value={`${overviewMetrics.focusScore}/100`}
          subtitle="Reading vs. budget ratio"
          icon={Zap}
          accent="amber"
        />
        <KpiCard
          title="Goal Progress"
          value={`${overviewMetrics.goalProgress}%`}
          subtitle="Daily reading & search"
          icon={Target}
          accent="violet"
        />
      </div>

      {!hasData ? (
        <EmptyState
          title="No tracked activity yet"
          description="Perform searches in LocalSeek or enable Demo Data in the sidebar to explore the full analytics charts."
          action={
            <button
              type="button"
              onClick={() => setIncludeDemoData(true)}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-indigo-500"
            >
              Enable Demo Data
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Hourly Screen-Time Bar Chart */}
          <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-5 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">Hourly Screen Time</h2>
                <p className="text-xs text-zinc-400">Active minutes logged per hour today</p>
              </div>
              <span className="text-[11px] text-zinc-500">Demo baseline</span>
            </div>
            <div className="h-64 w-full">
              {overviewMetrics.hourlyScreenTime.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-zinc-500">
                  Enable Demo Data or connect the browser extension to view hourly breakdowns.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overviewMetrics.hourlyScreenTime}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                    <XAxis dataKey="hour" stroke="#71717a" fontSize={11} tickLine={false} />
                    <YAxis stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip content={<DarkTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                    <Bar dataKey="minutes" name="Active" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>

          {/* Category Breakdown Chart */}
          <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-5 lg:col-span-5">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-zinc-100">Category Breakdown</h2>
              <p className="text-xs text-zinc-400">Reading, Searching, Video, Social, Work</p>
            </div>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={overviewMetrics.categories}
                    dataKey="minutes"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {overviewMetrics.categories.map((cat) => (
                      <Cell key={cat.name} fill={cat.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<DarkTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
              {overviewMetrics.categories.map((cat) => (
                <div
                  key={cat.name}
                  className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/70 bg-zinc-950/60 px-2.5 py-1.5"
                >
                  <span className="flex items-center gap-1.5 text-zinc-300">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    {cat.name}
                  </span>
                  <span className="font-medium text-zinc-400">
                    {cat.percent}%
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Daily Screen-Time Chart */}
          <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-5 lg:col-span-12">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">Daily Screen Time (7 Days)</h2>
                <p className="text-xs text-zinc-400">Total active minutes vs. reading minutes</p>
              </div>
            </div>
            <div className="h-64 w-full">
              {overviewMetrics.dailyScreenTime.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-zinc-500">
                  Not enough multi-day tracked history yet.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={overviewMetrics.dailyScreenTime}>
                    <defs>
                      <linearGradient id="totalGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="readGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                    <XAxis dataKey="day" stroke="#71717a" fontSize={11} tickLine={false} />
                    <YAxis stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip content={<DarkTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="totalMinutes"
                      name="Total"
                      stroke="#6366f1"
                      strokeWidth={2}
                      fill="url(#totalGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="readingMinutes"
                      name="Reading"
                      stroke="#10b981"
                      strokeWidth={2}
                      fill="url(#readGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="limitMinutes"
                      name="Daily Limit"
                      stroke="#f59e0b"
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                      fill="none"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>

          {/* Per-Day Usage Time Limits */}
          <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-5 lg:col-span-12">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">
                  Per-Day Usage Time Limits
                </h2>
                <p className="text-xs text-zinc-400">
                  Daily screen-time usage compared against each day&apos;s configured limit
                </p>
              </div>
              <Link
                to="/dashboard/settings"
                className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                Edit Daily Limits →
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
              {overviewMetrics.dailyScreenTime.map((d) => {
                const pct = d.limitMinutes > 0
                  ? Math.min(100, Math.round((d.totalMinutes / d.limitMinutes) * 100))
                  : 0;
                const barColor =
                  d.status === 'over'
                    ? 'bg-rose-500'
                    : d.status === 'near'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500';
                const badgeClass =
                  d.status === 'over'
                    ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                    : d.status === 'near'
                      ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';
                const statusLabel =
                  d.status === 'over' ? 'Over Limit' : d.status === 'near' ? 'Near Limit' : 'Within';

                return (
                  <div
                    key={d.day}
                    className={`rounded-lg border p-3.5 ${
                      d.isToday
                        ? 'border-indigo-500/50 bg-indigo-500/5'
                        : 'border-zinc-800/80 bg-zinc-950/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-zinc-100">
                        {d.day} {d.isToday ? '(Today)' : ''}
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${badgeClass}`}>
                        {statusLabel}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-zinc-100">
                      {formatHoursMinutes(d.totalMinutes)}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      Limit: {formatHoursMinutes(d.limitMinutes)}
                    </p>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Top Domains */}
          <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-5 lg:col-span-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-indigo-400" />
                <h2 className="text-sm font-semibold text-zinc-100">Top Domains</h2>
              </div>
              <span className="text-xs text-zinc-500">By tracked time</span>
            </div>
            {overviewMetrics.topDomains.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">
                No domain activity recorded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {overviewMetrics.topDomains.map((dom) => {
                  const maxMins = overviewMetrics.topDomains[0]?.minutes || 1;
                  const pct = Math.round((dom.minutes / maxMins) * 100);
                  return (
                    <div key={dom.domain} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-200">{dom.domain}</span>
                        <span className="text-zinc-400">
                          {dom.minutes}m · {dom.visits} {dom.visits === 1 ? 'visit' : 'visits'}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className="h-full rounded-full bg-indigo-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Behavioral Insights */}
          <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-5 lg:col-span-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-zinc-100">Tracking Insights</h2>
              </div>
              <Link
                to="/dashboard/settings"
                className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                Import History →
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-zinc-500">Peak Activity Hour</p>
                <p className="mt-1 text-base font-semibold text-zinc-100">
                  {overviewMetrics.peakHour}
                </p>
              </div>
              <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                  Avg. Scroll Depth
                </p>
                <p className="mt-1 text-base font-semibold text-zinc-100">
                  {overviewMetrics.avgScrollCompletion}%
                </p>
              </div>
              <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3.5 sm:col-span-2">
                <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                  Daily Budget Status
                </p>
                <p className="mt-1 text-sm font-medium text-zinc-200">
                  {overviewMetrics.budgetRemainingMinutes >= 0
                    ? `${formatHoursMinutes(overviewMetrics.budgetRemainingMinutes)} remaining in your daily screen-time budget.`
                    : `Over daily budget by ${formatHoursMinutes(Math.abs(overviewMetrics.budgetRemainingMinutes))}.`}
                </p>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
