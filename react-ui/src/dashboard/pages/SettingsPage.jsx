import { useEffect, useState } from 'react';
import { Check, Download, Plus, ShieldOff, Trash2, Upload, X } from 'lucide-react';
import { useAnalytics } from '../context/AnalyticsContext.jsx';
import { ConfirmDialog } from '../components/ConfirmDialog.jsx';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function formatMinutes(mins) {
  const m = Math.max(0, Number(mins) || 0);
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h > 0 ? `${h}h ${r}m` : `${r}m`;
}

export function SettingsPage() {
  const { settings, updateSettings, exportData, importTrackingData, deleteAllLocalData } =
    useAnalytics();

  const [form, setForm] = useState(settings);
  const [newDomain, setNewDomain] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [importNotice, setImportNotice] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  function handleSave(e) {
    e.preventDefault();
    const normalizedPerDay = {};
    for (const day of DAYS) {
      normalizedPerDay[day] = Math.max(
        15,
        Number(form.perDayLimits?.[day] ?? form.dailyTotalBudgetMinutes) || 360
      );
    }
    updateSettings({
      dailyTotalBudgetMinutes: Number(form.dailyTotalBudgetMinutes) || 360,
      perDayLimits: normalizedPerDay,
      socialMediaBudgetMinutes: Number(form.socialMediaBudgetMinutes) || 45,
      readingGoalMinutes: Number(form.readingGoalMinutes) || 90,
      searchGoalCount: Number(form.searchGoalCount) || 25,
      ignoredDomains: form.ignoredDomains,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  }

  function handleApplyDefaultToAll() {
    const val = Math.max(15, Number(form.dailyTotalBudgetMinutes) || 360);
    const nextLimits = {};
    for (const day of DAYS) {
      nextLimits[day] = val;
    }
    setForm((prev) => ({ ...prev, perDayLimits: nextLimits }));
  }

  function handleAddDomain() {
    const cleaned = newDomain.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    if (!cleaned || form.ignoredDomains.includes(cleaned)) return;
    const nextDomains = [...form.ignoredDomains, cleaned];
    setForm((prev) => ({ ...prev, ignoredDomains: nextDomains }));
    updateSettings({ ignoredDomains: nextDomains });
    setNewDomain('');
  }

  function handleRemoveDomain(domain) {
    const nextDomains = form.ignoredDomains.filter((d) => d !== domain);
    setForm((prev) => ({ ...prev, ignoredDomains: nextDomains }));
    updateSettings({ ignoredDomains: nextDomains });
  }

  async function handleImportFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const items = Array.isArray(parsed)
        ? parsed
        : [...(parsed.reads || []), ...(parsed.searches || []), ...(parsed.history || [])];
      const result = importTrackingData(items);
      setImportNotice(
        `Imported ${result.imported} item(s) (${result.reads || 0} reads, ${result.searches || 0} searches).`
      );
    } catch {
      setImportNotice('Invalid JSON file. Expected an array of history items or a NovaSearch export.');
    } finally {
      e.target.value = '';
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
          Limits &amp; Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Configure daily screen-time budgets, focus goals, privacy exclusions, and data exports.
        </p>
      </div>

      {/* Budgets & Goals */}
      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-6"
      >
        <h2 className="text-sm font-semibold text-zinc-100">Daily Budgets &amp; Goals</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-xs">
            <span className="font-medium text-zinc-300">Daily Total Screen-Time Budget (mins)</span>
            <input
              type="number"
              min="15"
              max="1440"
              value={form.dailyTotalBudgetMinutes}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, dailyTotalBudgetMinutes: e.target.value }))
              }
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="font-medium text-zinc-300">Social Media Budget (mins)</span>
            <input
              type="number"
              min="0"
              max="720"
              value={form.socialMediaBudgetMinutes}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, socialMediaBudgetMinutes: e.target.value }))
              }
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="font-medium text-zinc-300">Daily Reading Goal (mins)</span>
            <input
              type="number"
              min="5"
              max="720"
              value={form.readingGoalMinutes}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, readingGoalMinutes: e.target.value }))
              }
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500"
            />
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="font-medium text-zinc-300">Daily Search Goal (queries)</span>
            <input
              type="number"
              min="1"
              max="500"
              value={form.searchGoalCount}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, searchGoalCount: e.target.value }))
              }
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500"
            />
          </label>
        </div>

        <div className="border-t border-zinc-800/80 pt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                Per-Day Usage Time Limits (Mon–Sun)
              </h3>
              <p className="text-[11px] text-zinc-500">
                Customize screen-time limits in minutes for each day of the week.
              </p>
            </div>
            <button
              type="button"
              onClick={handleApplyDefaultToAll}
              className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:bg-zinc-700"
            >
              Apply {formatMinutes(form.dailyTotalBudgetMinutes)} to All Days
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {DAYS.map((day) => {
              const val = form.perDayLimits?.[day] ?? form.dailyTotalBudgetMinutes;
              return (
                <label
                  key={day}
                  className="space-y-1 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-200">{day}</span>
                    <span className="text-[10px] text-zinc-500">{formatMinutes(val)}</span>
                  </div>
                  <input
                    type="number"
                    min="15"
                    max="1440"
                    value={val}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        perDayLimits: {
                          ...(prev.perDayLimits || {}),
                          [day]: e.target.value,
                        },
                      }))
                    }
                    className="w-full rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-100 outline-none focus:border-indigo-500"
                  />
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-indigo-500"
          >
            Save Preferences
          </button>
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
              <Check className="h-3.5 w-3.5" />
              Settings saved
            </span>
          )}
        </div>
      </form>

      {/* Ignored Domains Manager */}
      <section className="space-y-4 rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-6">
        <div className="flex items-center gap-2">
          <ShieldOff className="h-4 w-4 text-zinc-400" />
          <h2 className="text-sm font-semibold text-zinc-100">Ignored Domains</h2>
        </div>
        <p className="text-xs text-zinc-400">
          Domains listed here are excluded from reading and search tracking.
        </p>

        <div className="flex gap-2">
          <input
            type="text"
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddDomain();
              }
            }}
            placeholder="e.g. bank.example.com"
            className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-indigo-500"
          />
          <button
            type="button"
            onClick={handleAddDomain}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-100 transition hover:bg-zinc-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {form.ignoredDomains.map((domain) => (
            <span
              key={domain}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-950 px-3 py-1 text-xs text-zinc-300"
            >
              {domain}
              <button
                type="button"
                onClick={() => handleRemoveDomain(domain)}
                className="text-zinc-500 transition hover:text-rose-400"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      </section>

      {/* Data Export & Deletion */}
      <section className="space-y-4 rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-6">
        <h2 className="text-sm font-semibold text-zinc-100">Data Management</h2>
        <p className="text-xs text-zinc-400">
          Export your analytics archive or permanently wipe all locally stored data.
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => exportData('json')}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-medium text-zinc-100 transition hover:bg-zinc-700"
          >
            <Download className="h-3.5 w-3.5" />
            Export as JSON
          </button>

          <button
            type="button"
            onClick={() => exportData('csv')}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-medium text-zinc-100 transition hover:bg-zinc-700"
          >
            <Download className="h-3.5 w-3.5" />
            Export as CSV
          </button>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-4 py-2 text-xs font-medium text-indigo-300 transition hover:bg-indigo-500/20">
            <Upload className="h-3.5 w-3.5" />
            Import History JSON
            <input type="file" accept=".json,application/json" onChange={handleImportFile} className="hidden" />
          </label>

          <button
            type="button"
            onClick={() => setDeleteDialogOpen(true)}
            className="ml-auto inline-flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Local Data
          </button>
        </div>
        {importNotice && <p className="text-xs text-emerald-400">{importNotice}</p>}
      </section>

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Delete all local analytics data?"
        description="This will erase all tracked reads, search history, and custom settings from localStorage and the local Express store. This action cannot be undone."
        confirmLabel="Delete Everything"
        onCancel={() => setDeleteDialogOpen(false)}
        onConfirm={() => {
          deleteAllLocalData();
          setDeleteDialogOpen(false);
        }}
      />
    </div>
  );
}
