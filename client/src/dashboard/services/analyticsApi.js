const API_BASE = '/api/analytics';

async function requestJson(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      signal: controller.signal,
      ...options,
    });
    if (!res.ok) {
      throw new Error(`API error (${res.status})`);
    }
    return await res.json();
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchRemoteAnalytics() {
  try {
    const data = await requestJson('/summary');
    return { connected: true, data };
  } catch {
    return { connected: false, data: null };
  }
}

export async function postTrackedSearch(payload) {
  try {
    await requestJson('/searches', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return true;
  } catch {
    return false;
  }
}

export async function postTrackedRead(payload) {
  try {
    await requestJson('/reads', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return true;
  } catch {
    return false;
  }
}

export async function putRemoteSettings(settings) {
  try {
    await requestJson('/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
    return true;
  } catch {
    return false;
  }
}

export async function deleteRemoteAnalytics(scope = 'all') {
  try {
    await requestJson(`?scope=${encodeURIComponent(scope)}`, {
      method: 'DELETE',
    });
    return true;
  } catch {
    return false;
  }
}
