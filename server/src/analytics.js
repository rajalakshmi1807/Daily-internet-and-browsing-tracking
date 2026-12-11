import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const ANALYTICS_FILE = path.join(DATA_DIR, 'analytics.json');

const DEFAULT_ANALYTICS = {
  reads: [],
  searches: [],
  heartbeats: [],
  settings: {
    dailyTotalBudgetMinutes: 360,
    perDayLimits: {
      Mon: 360,
      Tue: 360,
      Wed: 360,
      Thu: 360,
      Fri: 360,
      Sat: 240,
      Sun: 240,
    },
    socialMediaBudgetMinutes: 45,
    readingGoalMinutes: 90,
    searchGoalCount: 25,
    ignoredDomains: ['localhost', '127.0.0.1', 'accounts.google.com'],
  },
};

export class AnalyticsStore {
  constructor() {
    this.data = structuredClone(DEFAULT_ANALYTICS);
    this.load();
  }

  load() {
    try {
      if (!fs.existsSync(ANALYTICS_FILE)) return;
      const parsed = JSON.parse(fs.readFileSync(ANALYTICS_FILE, 'utf8'));
      this.data = {
        reads: Array.isArray(parsed.reads) ? parsed.reads : [],
        searches: Array.isArray(parsed.searches) ? parsed.searches : [],
        heartbeats: Array.isArray(parsed.heartbeats) ? parsed.heartbeats : [],
        settings: { ...DEFAULT_ANALYTICS.settings, ...(parsed.settings || {}) },
      };
    } catch (err) {
      console.error('Failed to load analytics store:', err.message);
    }
  }

  save() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(ANALYTICS_FILE, JSON.stringify(this.data, null, 2), 'utf8');
  }

  getSummary() {
    return this.data;
  }

  addSearch(entry) {
    this.data.searches.unshift(entry);
    this.data.searches = this.data.searches.slice(0, 500);
    this.save();
    return entry;
  }

  addRead(entry) {
    this.data.reads.unshift(entry);
    this.data.reads = this.data.reads.slice(0, 500);
    this.save();
    return entry;
  }

  addHeartbeat(entry) {
    this.data.heartbeats.unshift(entry);
    this.data.heartbeats = this.data.heartbeats.slice(0, 2000);
    this.save();
    return entry;
  }

  updateSettings(nextSettings) {
    this.data.settings = { ...this.data.settings, ...nextSettings };
    this.save();
    return this.data.settings;
  }

  clear(scope = 'all') {
    if (scope === 'searches') {
      this.data.searches = [];
    } else if (scope === 'reads') {
      this.data.reads = [];
    } else {
      this.data = structuredClone(DEFAULT_ANALYTICS);
    }
    this.save();
    return this.data;
  }
}
