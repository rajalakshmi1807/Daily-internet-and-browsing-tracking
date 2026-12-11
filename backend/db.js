const path = require('path');
const Database = require('better-sqlite3');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new Database(dbPath);

// Enable WAL mode for better concurrent read/write performance
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'read',
    url TEXT DEFAULT '',
    domain TEXT DEFAULT '',
    category TEXT DEFAULT 'Reading',
    duration_minutes INTEGER DEFAULT 0,
    scroll_percent INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS reads (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    domain TEXT DEFAULT '',
    url TEXT DEFAULT '',
    category TEXT DEFAULT 'Reading',
    timeSpentMinutes INTEGER DEFAULT 1,
    scrollPercent INTEGER DEFAULT 0,
    timestamp TEXT NOT NULL,
    source TEXT DEFAULT 'tracked'
  );

  CREATE TABLE IF NOT EXISTS searches (
    id TEXT PRIMARY KEY,
    query TEXT NOT NULL,
    category TEXT DEFAULT 'LocalSeek',
    clickedUrl TEXT DEFAULT '',
    clickedTitle TEXT DEFAULT '',
    timestamp TEXT NOT NULL,
    source TEXT DEFAULT 'tracked'
  );

  CREATE TABLE IF NOT EXISTS heartbeats (
    id TEXT PRIMARY KEY,
    url TEXT DEFAULT '',
    domain TEXT DEFAULT '',
    title TEXT DEFAULT '',
    category TEXT DEFAULT 'Reading',
    seconds INTEGER DEFAULT 30,
    timestamp TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    data TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS pages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    url TEXT UNIQUE NOT NULL,
    domain TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    crawled_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Seed 2 sample rows in items if empty
const itemCount = db.prepare('SELECT COUNT(*) AS count FROM items').get().count;
if (itemCount === 0) {
  const insert = db.prepare(`
    INSERT INTO items (title, type, url, domain, category, duration_minutes, scroll_percent)
    VALUES (@title, @type, @url, @domain, @category, @duration_minutes, @scroll_percent)
  `);

  const seedItems = [
    {
      title: 'Building Fast Search Indexes with BM25',
      type: 'read',
      url: 'https://developer.mozilla.org/en-US/docs/Web',
      domain: 'developer.mozilla.org',
      category: 'Reading',
      duration_minutes: 18,
      scroll_percent: 92,
    },
    {
      title: 'react router v7 dashboard layout patterns',
      type: 'search',
      url: 'https://reactrouter.com/home',
      domain: 'reactrouter.com',
      category: 'Searching',
      duration_minutes: 6,
      scroll_percent: 100,
    },
  ];

  const insertMany = db.transaction((rows) => {
    for (const row of rows) {
      insert.run(row);
    }
  });

  insertMany(seedItems);
}

// Seed default settings if empty
const settingsCount = db.prepare('SELECT COUNT(*) AS count FROM settings').get().count;
if (settingsCount === 0) {
  const defaultSettings = {
    dailyScreenLimitMinutes: 360,
    socialBudgetMinutes: 45,
    readingGoalMinutes: 90,
    searchGoalCount: 25,
    perDayLimits: {
      Mon: 360,
      Tue: 360,
      Wed: 360,
      Thu: 360,
      Fri: 360,
      Sat: 240,
      Sun: 240,
    },
    ignoredDomains: ['localhost', '127.0.0.1'],
  };
  db.prepare('INSERT INTO settings (id, data) VALUES (1, ?)').run(JSON.stringify(defaultSettings));
}

// Seed initial searchable pages for LocalSeek if empty
const pageCount = db.prepare('SELECT COUNT(*) AS count FROM pages').get().count;
if (pageCount === 0) {
  const insertPage = db.prepare(`
    INSERT INTO pages (url, domain, title, content)
    VALUES (@url, @domain, @title, @content)
  `);
  const seedPages = [
    {
      url: 'https://react.dev/learn',
      domain: 'react.dev',
      title: 'Quick Start – React Documentation',
      content: 'React lets you build user interfaces out of individual pieces called components. Create your own React components like Thumbnail, LikeButton, and Video. Then combine them into entire screens, pages, and apps.',
    },
    {
      url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript',
      domain: 'developer.mozilla.org',
      title: 'JavaScript | MDN Web Docs',
      content: 'JavaScript (JS) is a lightweight interpreted programming language with first-class functions. It is most well-known as the scripting language for Web pages, Node.js, and modern web applications.',
    },
    {
      url: 'https://nodejs.org/en/learn/getting-started/introduction-to-nodejs',
      domain: 'nodejs.org',
      title: 'Introduction to Node.js',
      content: 'Node.js is an open-source and cross-platform JavaScript runtime environment. It runs the V8 JavaScript engine outside of the browser, making it fast for backend APIs and Express servers.',
    },
  ];
  const insertManyPages = db.transaction((rows) => {
    for (const p of rows) insertPage.run(p);
  });
  insertManyPages(seedPages);
}

module.exports = db;
