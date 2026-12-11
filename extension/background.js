const API_BASE = 'http://localhost:3001/api/analytics';
const HEARTBEAT_ALARM = 'novasearch-heartbeat';

async function postEvent(endpoint, payload) {
  try {
    await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    // Backend may be offline; ignore silently
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(HEARTBEAT_ALARM, { periodInMinutes: 1 });
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== HEARTBEAT_ALARM) return;

  const idleState = await chrome.idle.queryState(60);
  if (idleState !== 'active') return;

  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab?.url || !tab.url.startsWith('http')) return;

  try {
    const domain = new URL(tab.url).hostname;
    await postEvent('/heartbeat', {
      id: `hb-${Date.now()}`,
      domain,
      url: tab.url,
      minutes: 1,
      timestamp: new Date().toISOString(),
    });
  } catch {
    // Ignore invalid URLs
  }
});

chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete' || !tab.url || !tab.url.startsWith('http')) return;

  try {
    const parsed = new URL(tab.url);
    const query = parsed.searchParams.get('q') || parsed.searchParams.get('query');
    if (query && /google\.|bing\.|duckduckgo\.|localhost/.test(parsed.hostname)) {
      postEvent('/searches', {
        id: `tracked-search-${Date.now()}`,
        query: query.trim(),
        category: parsed.hostname.replace(/^www\./, ''),
        clickedUrl: tab.url,
        clickedTitle: tab.title || tab.url,
        timestamp: new Date().toISOString(),
        source: 'tracked',
      });
    }
  } catch {
    // Ignore invalid URLs
  }
});

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === 'NOVASEARCH_READ_EVENT' && message.payload) {
    postEvent('/reads', message.payload);
  }
});
