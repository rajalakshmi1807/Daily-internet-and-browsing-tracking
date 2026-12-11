import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  DEMO_CATEGORIES,
  DEMO_DAILY_SCREEN_TIME,
  DEMO_HOURLY_SCREEN_TIME,
  DEMO_READS,
  DEMO_SEARCHES,
  DEMO_SEARCH_TRENDS,
} from '../data/demoData.js';
import {
  deleteRemoteAnalytics,
  fetchRemoteAnalytics,
  postTrackedRead,
  postTrackedSearch,
  putRemoteSettings,
} from '../services/analyticsApi.js';

const STORAGE_KEYS = {
  reads: 'novasearch.tracked.reads.v1',
  searches: 'novasearch.tracked.searches.v1',
  heartbeats: 'novasearch.tracked.heartbeats.v1',
  settings: 'novasearch.settings.v1',
  includeDemo: 'novasearch.includeDemo.v1',
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ORDERED_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function classifyDomain(domain = '') {
  const d = domain.toLowerCase();
  if (/youtube|youtu\.be|vimeo|twitch|netflix/.test(d)) return 'Video';
  if (/twitter|x\.com|reddit|instagram|facebook|linkedin|threads/.test(d)) return 'Social';
  if (/github|gitlab|stackoverflow|vercel|linear|figma|notion|localhost/.test(d)) return 'Work';
  return 'Reading';
}

const AnalyticsContext = createContext(null);

export function AnalyticsProvider({ children }) {
  const [trackedReads, setTrackedReads] = useState(() => readStorage(STORAGE_KEYS.reads, []));
  const [trackedSearches, setTrackedSearches] = useState(() =>
    readStorage(STORAGE_KEYS.searches, [])
  );
  const [trackedHeartbeats, setTrackedHeartbeats] = useState(() =>
    readStorage(STORAGE_KEYS.heartbeats, [])
  );
  const [settings, setSettings] = useState(() => {
    const saved = readStorage(STORAGE_KEYS.settings, {});
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      perDayLimits: {
        ...DEFAULT_SETTINGS.perDayLimits,
        ...(saved.perDayLimits || {}),
      },
    };
  });
  const [includeDemoData, setIncludeDemoData] = useState(() =>
    readStorage(STORAGE_KEYS.includeDemo, true)
  );
  const [apiConnected, setApiConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const syncWithBackend = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { connected, data } = await fetchRemoteAnalytics();
      setApiConnected(connected);
      if (connected && data) {
        if (Array.isArray(data.reads) && data.reads.length > 0) {
          setTrackedReads((prev) => {
            const seen = new Set(prev.map((r) => r.id));
            const merged = [...prev];
            for (const item of data.reads) {
              if (!seen.has(item.id)) merged.push(item);
            }
            writeStorage(STORAGE_KEYS.reads, merged);
            return merged;
          });
        }
        if (Array.isArray(data.searches) && data.searches.length > 0) {
          setTrackedSearches((prev) => {
            const seen = new Set(prev.map((s) => s.id));
            const merged = [...prev];
            for (const item of data.searches) {
              if (!seen.has(item.id)) merged.push(item);
            }
            writeStorage(STORAGE_KEYS.searches, merged);
            return merged;
          });
        }
        if (Array.isArray(data.heartbeats) && data.heartbeats.length > 0) {
          setTrackedHeartbeats((prev) => {
            const seen = new Set(prev.map((h) => h.id));
            const merged = [...prev];
            for (const item of data.heartbeats) {
              if (!seen.has(item.id)) merged.push(item);
            }
            writeStorage(STORAGE_KEYS.heartbeats, merged);
            return merged;
          });
        }
        if (data.settings) {
          setSettings((prev) => {
            const merged = {
              ...prev,
              ...data.settings,
              perDayLimits: {
                ...DEFAULT_SETTINGS.perDayLimits,
                ...(prev.perDayLimits || {}),
                ...(data.settings.perDayLimits || {}),
              },
            };
            writeStorage(STORAGE_KEYS.settings, merged);
            return merged;
          });
        }
      }
    } catch (err) {
      setError(err?.message || 'Unable to sync with analytics API.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    syncWithBackend();
  }, [syncWithBackend]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.includeDemo, includeDemoData);
  }, [includeDemoData]);

  const isDomainIgnored = useCallback(
    (domainOrUrl = '') => {
      const lower = domainOrUrl.toLowerCase();
      return settings.ignoredDomains.some((d) => lower.includes(d.toLowerCase()));
    },
    [settings.ignoredDomains]
  );

  const trackSearch = useCallback(
    ({ query, clickedUrl = '', clickedTitle = '', category = 'LocalSeek' }) => {
      const trimmed = (query || '').trim();
      if (!trimmed) return;
      if (clickedUrl && isDomainIgnored(clickedUrl)) return;

      const entry = {
        id: `tracked-search-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        query: trimmed,
        category,
        clickedUrl,
        clickedTitle,
        timestamp: new Date().toISOString(),
        source: 'tracked',
      };

      setTrackedSearches((prev) => {
        const next = [entry, ...prev];
        writeStorage(STORAGE_KEYS.searches, next);
        return next;
      });
      postTrackedSearch(entry);
    },
    [isDomainIgnored]
  );

  const trackRead = useCallback(
    ({ title, domain, url, category, timeSpentMinutes = 3, scrollPercent = 85 }) => {
      if (!url || isDomainIgnored(domain || url)) return;

      let resolvedDomain = domain;
      if (!resolvedDomain) {
        try {
          resolvedDomain = new URL(url).hostname;
        } catch {
          resolvedDomain = url;
        }
      }

      const entry = {
        id: `tracked-read-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: title || url,
        domain: resolvedDomain,
        url,
        category: category || classifyDomain(resolvedDomain),
        timeSpentMinutes: Math.max(1, Number(timeSpentMinutes) || 1),
        scrollPercent: Math.min(100, Math.max(0, Number(scrollPercent) || 0)),
        timestamp: new Date().toISOString(),
        source: 'tracked',
      };

      setTrackedReads((prev) => {
        const next = [entry, ...prev];
        writeStorage(STORAGE_KEYS.reads, next);
        return next;
      });
      postTrackedRead(entry);
    },
    [isDomainIgnored]
  );

  const importTrackingData = useCallback(
    (rawItems = []) => {
      if (!Array.isArray(rawItems) || rawItems.length === 0) return { imported: 0 };

      const newReads = [];
      const newSearches = [];

      for (const item of rawItems.slice(0, 300)) {
        const url = item.url || '';
        const title = item.title || url;
        const ts = item.timestamp || item.lastVisitTime || new Date().toISOString();
        const isoTime = typeof ts === 'number' ? new Date(ts).toISOString() : ts;

        if (!url && item.query) {
          newSearches.push({
            id: `tracked-search-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            query: String(item.query),
            category: item.category || 'Imported',
            clickedUrl: item.clickedUrl || '',
            clickedTitle: item.clickedTitle || '',
            timestamp: isoTime,
            source: 'tracked',
          });
          continue;
        }

        if (!url || isDomainIgnored(url)) continue;

        let domain = item.domain || '';
        if (!domain) {
          try {
            domain = new URL(url).hostname;
          } catch {
            domain = 'unknown';
          }
        }

        // Detect search engine URLs automatically
        try {
          const parsed = new URL(url);
          const q = parsed.searchParams.get('q') || parsed.searchParams.get('query');
          if (q && /google\.|bing\.|duckduckgo\.|localhost/.test(parsed.hostname)) {
            newSearches.push({
              id: `tracked-search-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              query: q,
              category: 'Imported',
              clickedUrl: url,
              clickedTitle: title,
              timestamp: isoTime,
              source: 'tracked',
            });
            continue;
          }
        } catch {
          // Not a valid URL with query params
        }

        newReads.push({
          id: `tracked-read-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title,
          domain,
          url,
          timeSpentMinutes: Math.max(1, Number(item.timeSpentMinutes) || 4),
          scrollPercent: Math.min(100, Math.max(10, Number(item.scrollPercent) || 75)),
          timestamp: isoTime,
          source: 'tracked',
        });
      }

      if (newReads.length > 0) {
        setTrackedReads((prev) => {
          const next = [...newReads, ...prev];
          writeStorage(STORAGE_KEYS.reads, next);
          return next;
        });
      }
      if (newSearches.length > 0) {
        setTrackedSearches((prev) => {
          const next = [...newSearches, ...prev];
          writeStorage(STORAGE_KEYS.searches, next);
          return next;
        });
      }

      return { imported: newReads.length + newSearches.length, reads: newReads.length, searches: newSearches.length };
    },
    [isDomainIgnored]
  );

  const clearSearchHistory = useCallback(() => {
    setTrackedSearches([]);
    writeStorage(STORAGE_KEYS.searches, []);
    deleteRemoteAnalytics('searches');
  }, []);

  const updateSettings = useCallback((nextSettings) => {
    setSettings((prev) => {
      const merged = { ...prev, ...nextSettings };
      writeStorage(STORAGE_KEYS.settings, merged);
      putRemoteSettings(merged);
      return merged;
    });
  }, []);

  const deleteAllLocalData = useCallback(() => {
    setTrackedReads([]);
    setTrackedSearches([]);
    setTrackedHeartbeats([]);
    setSettings(DEFAULT_SETTINGS);
    setIncludeDemoData(false);
    localStorage.removeItem(STORAGE_KEYS.reads);
    localStorage.removeItem(STORAGE_KEYS.searches);
    localStorage.removeItem(STORAGE_KEYS.heartbeats);
    localStorage.removeItem(STORAGE_KEYS.settings);
    writeStorage(STORAGE_KEYS.includeDemo, false);
    deleteRemoteAnalytics('all');
  }, []);

  const reads = useMemo(
    () => (includeDemoData ? [...trackedReads, ...DEMO_READS] : trackedReads),
    [trackedReads, includeDemoData]
  );

  const searches = useMemo(
    () => (includeDemoData ? [...trackedSearches, ...DEMO_SEARCHES] : trackedSearches),
    [trackedSearches, includeDemoData]
  );

  const overviewMetrics = useMemo(() => {
    const todayDay = WEEKDAYS[new Date().getDay()];
    const todayLimitMinutes =
      settings.perDayLimits?.[todayDay] ?? settings.dailyTotalBudgetMinutes;

    const trackedReadingMinutes = trackedReads.reduce(
      (sum, item) => sum + (Number(item.timeSpentMinutes) || 0),
      0
    );
    const trackedHeartbeatMinutes = trackedHeartbeats.reduce(
      (sum, item) => sum + (Number(item.minutes) || 0),
      0
    );
    const trackedSearchMinutes = trackedSearches.length * 2;
    const baseMinutes = includeDemoData ? 360 : 0;
    const baseReadingMinutes = includeDemoData ? 96 : 0;

    const totalScreenMinutes =
      baseMinutes + trackedReadingMinutes + trackedHeartbeatMinutes + trackedSearchMinutes;
    const readingMinutes = baseReadingMinutes + trackedReadingMinutes;
    const totalSearches = searches.length;

    const readingProgress = Math.min(
      100,
      Math.round((readingMinutes / Math.max(1, settings.readingGoalMinutes)) * 100)
    );
    const searchProgress = Math.min(
      100,
      Math.round((totalSearches / Math.max(1, settings.searchGoalCount)) * 100)
    );
    const budgetRatio =
      totalScreenMinutes === 0
        ? 100
        : Math.max(
            0,
            Math.round(
              100 -
                Math.max(0, totalScreenMinutes - todayLimitMinutes) * 0.25
            )
          );
    const focusScore =
      totalScreenMinutes === 0
        ? 0
        : Math.min(99, Math.round(readingProgress * 0.45 + budgetRatio * 0.55));

    const goalProgress = Math.round((readingProgress + searchProgress) / 2);

    // Build dynamic category breakdown from tracked reads/heartbeats/searches
    const categoryTotals = {
      Work: includeDemoData ? DEMO_CATEGORIES.find((c) => c.name === 'Work')?.minutes || 0 : 0,
      Reading: includeDemoData ? DEMO_CATEGORIES.find((c) => c.name === 'Reading')?.minutes || 0 : 0,
      Searching: includeDemoData ? DEMO_CATEGORIES.find((c) => c.name === 'Searching')?.minutes || 0 : 0,
      Video: includeDemoData ? DEMO_CATEGORIES.find((c) => c.name === 'Video')?.minutes || 0 : 18,
      Social: includeDemoData ? DEMO_CATEGORIES.find((c) => c.name === 'Social')?.minutes || 0 : 12,
    };

    for (const r of trackedReads) {
      const cat = r.category || classifyDomain(r.domain);
      categoryTotals[cat] = (categoryTotals[cat] || 0) + (Number(r.timeSpentMinutes) || 0);
    }
    for (const h of trackedHeartbeats) {
      const cat = classifyDomain(h.domain);
      categoryTotals[cat] = (categoryTotals[cat] || 0) + (Number(h.minutes) || 0);
    }
    categoryTotals.Searching += trackedSearchMinutes;

    const rawCategories = [
      { name: 'Work', minutes: categoryTotals.Work, color: '#6366f1' },
      { name: 'Reading', minutes: categoryTotals.Reading, color: '#10b981' },
      { name: 'Video', minutes: categoryTotals.Video, color: '#f59e0b' },
      { name: 'Searching', minutes: categoryTotals.Searching, color: '#38bdf8' },
      { name: 'Social', minutes: categoryTotals.Social, color: '#ec4899' },
    ];
    const totalCategoryMinutes =
      rawCategories.reduce((sum, c) => sum + c.minutes, 0) || 1;
    const categories = rawCategories.map((c) => ({
      ...c,
      percent: Math.round((c.minutes / totalCategoryMinutes) * 100),
    }));

    // Dynamic Hourly Screen Time
    const hourBuckets = new Map();
    if (includeDemoData) {
      for (const h of DEMO_HOURLY_SCREEN_TIME) {
        hourBuckets.set(h.hour, {
          hour: h.hour,
          minutes: h.minutes,
          work: h.work || 0,
          reading: h.reading || 0,
          social: h.social || 0,
        });
      }
    }
    for (const r of trackedReads) {
      const dt = new Date(r.timestamp);
      if (!Number.isNaN(dt.getTime())) {
        const label = `${String(dt.getHours()).padStart(2, '0')}:00`;
        const cur = hourBuckets.get(label) || {
          hour: label,
          minutes: 0,
          work: 0,
          reading: 0,
          social: 0,
        };
        const mins = Number(r.timeSpentMinutes) || 0;
        const cat = r.category || classifyDomain(r.domain);
        cur.minutes += mins;
        if (cat === 'Work') cur.work += mins;
        else if (cat === 'Social') cur.social += mins;
        else cur.reading += mins;
        hourBuckets.set(label, cur);
      }
    }
    for (const h of trackedHeartbeats) {
      const dt = new Date(h.timestamp);
      if (!Number.isNaN(dt.getTime())) {
        const label = `${String(dt.getHours()).padStart(2, '0')}:00`;
        const cur = hourBuckets.get(label) || {
          hour: label,
          minutes: 0,
          work: 0,
          reading: 0,
          social: 0,
        };
        const mins = Number(h.minutes) || 0;
        const cat = classifyDomain(h.domain);
        cur.minutes += mins;
        if (cat === 'Work') cur.work += mins;
        else if (cat === 'Social') cur.social += mins;
        else cur.reading += mins;
        hourBuckets.set(label, cur);
      }
    }
    const hourlyScreenTime = Array.from(hourBuckets.values()).sort((a, b) =>
      a.hour.localeCompare(b.hour)
    );

    // Dynamic Daily Screen Time & Search Trends
    const dayMap = new Map();
    for (const day of ORDERED_DAYS) {
      const demoDay = includeDemoData
        ? DEMO_DAILY_SCREEN_TIME.find((d) => d.day === day)
        : null;
      const demoSearch = includeDemoData
        ? DEMO_SEARCH_TRENDS.find((d) => d.day === day)
        : null;
      dayMap.set(day, {
        day,
        totalMinutes: demoDay ? demoDay.totalMinutes : 0,
        readingMinutes: demoDay ? demoDay.readingMinutes : 0,
        searches: demoSearch ? demoSearch.searches : 0,
      });
    }

    for (const r of trackedReads) {
      const dt = new Date(r.timestamp);
      if (!Number.isNaN(dt.getTime())) {
        const day = WEEKDAYS[dt.getDay()];
        const entry = dayMap.get(day);
        if (entry) {
          const mins = Number(r.timeSpentMinutes) || 0;
          entry.totalMinutes += mins;
          entry.readingMinutes += mins;
        }
      }
    }
    for (const h of trackedHeartbeats) {
      const dt = new Date(h.timestamp);
      if (!Number.isNaN(dt.getTime())) {
        const day = WEEKDAYS[dt.getDay()];
        const entry = dayMap.get(day);
        if (entry) entry.totalMinutes += Number(h.minutes) || 0;
      }
    }
    for (const s of trackedSearches) {
      const dt = new Date(s.timestamp);
      if (!Number.isNaN(dt.getTime())) {
        const day = WEEKDAYS[dt.getDay()];
        const entry = dayMap.get(day);
        if (entry) {
          entry.searches += 1;
          entry.totalMinutes += 2;
        }
      }
    }

    const dailyScreenTime = ORDERED_DAYS.map((d) => {
      const entry = dayMap.get(d);
      const limitMinutes = settings.perDayLimits?.[d] ?? settings.dailyTotalBudgetMinutes;
      const ratio = limitMinutes > 0 ? entry.totalMinutes / limitMinutes : 0;
      const status =
        entry.totalMinutes > limitMinutes
          ? 'over'
          : ratio >= 0.85
            ? 'near'
            : 'within';
      return {
        ...entry,
        limitMinutes,
        status,
        isToday: d === todayDay,
      };
    });
    const searchTrends = ORDERED_DAYS.map((d) => ({
      day: d,
      searches: dayMap.get(d).searches,
    }));

    // Top Domains Analysis
    const domainStats = new Map();
    for (const r of reads) {
      if (!r.domain) continue;
      const current = domainStats.get(r.domain) || { domain: r.domain, minutes: 0, visits: 0 };
      current.minutes += Number(r.timeSpentMinutes) || 0;
      current.visits += 1;
      domainStats.set(r.domain, current);
    }
    for (const h of trackedHeartbeats) {
      if (!h.domain) continue;
      const current = domainStats.get(h.domain) || { domain: h.domain, minutes: 0, visits: 0 };
      current.minutes += Number(h.minutes) || 0;
      current.visits += 1;
      domainStats.set(h.domain, current);
    }
    const topDomains = Array.from(domainStats.values())
      .sort((a, b) => b.minutes - a.minutes)
      .slice(0, 5);

    const avgScrollCompletion =
      reads.length > 0
        ? Math.round(reads.reduce((sum, r) => sum + (Number(r.scrollPercent) || 0), 0) / reads.length)
        : 0;

    const peakHourObj = hourlyScreenTime.reduce(
      (best, cur) => (cur.minutes > (best?.minutes || -1) ? cur : best),
      null
    );

    return {
      totalScreenMinutes,
      readingMinutes,
      workMinutes: categoryTotals.Work,
      socialMinutes: categoryTotals.Social,
      totalSearches,
      focusScore,
      goalProgress,
      hourlyScreenTime,
      dailyScreenTime,
      categories,
      searchTrends,
      topDomains,
      avgScrollCompletion,
      peakHour: peakHourObj ? `${peakHourObj.hour} (${peakHourObj.minutes}m)` : 'N/A',
      todayDay,
      todayLimitMinutes,
      budgetRemainingMinutes: todayLimitMinutes - totalScreenMinutes,
    };
  }, [
    includeDemoData,
    reads,
    searches.length,
    settings.dailyTotalBudgetMinutes,
    settings.perDayLimits,
    settings.readingGoalMinutes,
    settings.searchGoalCount,
    trackedHeartbeats,
    trackedReads,
    trackedSearches,
  ]);

  const exportData = useCallback(
    (format = 'json') => {
      const payload = {
        exportedAt: new Date().toISOString(),
        includeDemoData,
        settings,
        reads,
        searches,
      };

      if (format === 'json') {
        const blob = new Blob([JSON.stringify(payload, null, 2)], {
          type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `novasearch-analytics-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        return;
      }

      const csvEscape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
      const rows = [
        ['type', 'source', 'title_or_query', 'domain_or_category', 'url', 'minutes', 'scroll_percent', 'timestamp'],
        ...reads.map((r) => [
          'read',
          r.source,
          r.title,
          r.domain,
          r.url,
          r.timeSpentMinutes,
          r.scrollPercent,
          r.timestamp,
        ]),
        ...searches.map((s) => [
          'search',
          s.source,
          s.query,
          s.category,
          s.clickedUrl,
          '',
          '',
          s.timestamp,
        ]),
      ];
      const csvContent = rows.map((row) => row.map(csvEscape).join(',')).join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `novasearch-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    },
    [includeDemoData, reads, searches, settings]
  );

  const value = {
    reads,
    searches,
    trackedReadsCount: trackedReads.length,
    trackedSearchesCount: trackedSearches.length,
    settings,
    includeDemoData,
    setIncludeDemoData,
    apiConnected,
    loading,
    error,
    overviewMetrics,
    trackSearch,
    trackRead,
    importTrackingData,
    clearSearchHistory,
    updateSettings,
    deleteAllLocalData,
    exportData,
    syncWithBackend,
  };

  return <AnalyticsContext.Provider value={value}>{children}</AnalyticsContext.Provider>;
}

export function useAnalytics() {
  const ctx = useContext(AnalyticsContext);
  if (!ctx) {
    throw new Error('useAnalytics must be used inside AnalyticsProvider');
  }
  return ctx;
}
