import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  History,
  LayoutDashboard,
  Menu,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useAnalytics } from '../context/AnalyticsContext.jsx';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/reading', label: 'Reading Log', icon: BookOpen },
  { to: '/dashboard/searches', label: 'Search History', icon: History },
  { to: '/dashboard/settings', label: 'Limits & Settings', icon: SlidersHorizontal },
];

export function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const {
    includeDemoData,
    setIncludeDemoData,
    apiConnected,
    trackedReadsCount,
    trackedSearchesCount,
  } = useAnalytics();

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center justify-between px-3 py-4">
          <Link to="/dashboard" className="flex items-center gap-2.5 text-zinc-50">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 shadow-sm shadow-indigo-500/20">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <div>
              <span className="block text-sm font-semibold tracking-tight">NovaSearch</span>
              <span className="block text-[11px] text-zinc-400">Analytics</span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="mt-4 space-y-1 px-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-zinc-800/90 text-zinc-50 shadow-sm ring-1 ring-zinc-700/70'
                      : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-zinc-800/80 p-3">
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-300">Demo Data</span>
            <button
              type="button"
              role="switch"
              aria-checked={includeDemoData}
              onClick={() => setIncludeDemoData((prev) => !prev)}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                includeDemoData ? 'bg-indigo-600' : 'bg-zinc-700'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  includeDemoData ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
            Tracked: <span className="text-emerald-400">{trackedReadsCount} reads</span> ·{' '}
            <span className="text-sky-400">{trackedSearchesCount} searches</span>
          </p>
        </div>

        <div className="flex items-center justify-between px-1 text-[11px] text-zinc-500">
          <span className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                apiConnected ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            {apiConnected ? 'Express API Connected' : 'LocalStorage Mode'}
          </span>
        </div>

        <Link
          to="/"
          className="flex items-center justify-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Search Engine
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 antialiased">
      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-zinc-800/80 bg-zinc-950/90 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-300 hover:bg-zinc-800"
          >
            <Menu className="h-4 w-4" />
          </button>
          <span className="text-sm font-semibold tracking-tight">NovaSearch Analytics</span>
        </div>
        <Link
          to="/"
          className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300"
        >
          Search
        </Link>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-64 border-r border-zinc-800 bg-zinc-950">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="mx-auto flex max-w-[1440px]">
        {/* Desktop Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-zinc-800/80 bg-zinc-950 lg:block">
          {sidebarContent}
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
