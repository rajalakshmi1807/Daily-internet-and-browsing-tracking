(() => {
  if (!window.location.protocol.startsWith('http')) return;

  const startedAt = Date.now();
  let maxScrollPercent = 0;
  let sent = false;

  function updateScrollDepth() {
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (docHeight <= 0) {
      maxScrollPercent = 100;
      return;
    }
    const pct = Math.min(100, Math.round((window.scrollY / docHeight) * 100));
    if (pct > maxScrollPercent) maxScrollPercent = pct;
  }

  function flushReadEvent() {
    if (sent) return;
    const elapsedMinutes = Math.round((Date.now() - startedAt) / 60000);
    if (elapsedMinutes < 1 && maxScrollPercent < 25) return;

    sent = true;
    chrome.runtime.sendMessage({
      type: 'NOVASEARCH_READ_EVENT',
      payload: {
        id: `tracked-read-${Date.now()}`,
        title: document.title || window.location.href,
        domain: window.location.hostname,
        url: window.location.href,
        timeSpentMinutes: Math.max(1, elapsedMinutes),
        scrollPercent: Math.max(10, maxScrollPercent),
        timestamp: new Date().toISOString(),
        source: 'tracked',
      },
    });
  }

  window.addEventListener('scroll', updateScrollDepth, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushReadEvent();
    }
  });
  window.addEventListener('beforeunload', flushReadEvent);
})();
