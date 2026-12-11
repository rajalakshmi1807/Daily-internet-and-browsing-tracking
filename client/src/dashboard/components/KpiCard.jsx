export function KpiCard({ title, value, subtitle, icon: Icon, trend, accent = 'indigo' }) {
  const accentMap = {
    indigo: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
    emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    sky: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
    amber: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    violet: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
  };

  return (
    <div className="group rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-5 transition-all duration-200 hover:border-zinc-700 hover:bg-zinc-900">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">{title}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50">{value}</p>
        </div>
        {Icon && (
          <div className={`rounded-lg border p-2.5 ${accentMap[accent] || accentMap.indigo}`}>
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
      {(subtitle || trend) && (
        <div className="mt-3 flex items-center justify-between text-xs text-zinc-400">
          <span>{subtitle}</span>
          {trend && <span className="font-medium text-emerald-400">{trend}</span>}
        </div>
      )}
    </div>
  );
}
