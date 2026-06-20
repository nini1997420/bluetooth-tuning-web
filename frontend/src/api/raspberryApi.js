export function normalizeBaseUrl(value) {
  const raw = String(value || '').trim().replace(/\/+$/, '');
  if (!raw) throw new Error('请填写 Raspberry Pi 后端地址');
  const url = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `http://${raw}`);
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('后端地址必须使用 http:// 或 https://');
  }
  return url.toString().replace(/\/+$/, '');
}

export function websocketUrl(baseUrl) {
  const url = new URL(normalizeBaseUrl(baseUrl));
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = `${url.pathname.replace(/\/+$/, '')}/ws/serial`;
  url.search = '';
  url.hash = '';
  return url.toString();
}

export function cameraStreamUrl(baseUrl, mock = false, cacheKey = Date.now()) {
  return `${normalizeBaseUrl(baseUrl)}/camera/stream?mock=${mock ? 'true' : 'false'}&t=${cacheKey}`;
}

async function request(baseUrl, path, options = {}) {
  const response = await fetch(`${normalizeBaseUrl(baseUrl)}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  let payload = {};
  try {
    payload = await response.json();
  } catch {
    // HTTP status below still provides a useful fallback error.
  }
  if (!response.ok) {
    throw new Error(payload.detail || payload.message || `请求失败（HTTP ${response.status}）`);
  }
  return payload;
}

export const raspberryApi = {
  health: (baseUrl) => request(baseUrl, '/api/health'),
  serialPorts: (baseUrl) => request(baseUrl, '/api/serial/ports'),
  serialOpen: (baseUrl, port, baudrate) => request(baseUrl, '/api/serial/open', {
    method: 'POST',
    body: JSON.stringify({ port, baudrate: Number(baudrate) }),
  }),
  serialClose: (baseUrl) => request(baseUrl, '/api/serial/close', { method: 'POST' }),
  serialStatus: (baseUrl) => request(baseUrl, '/api/serial/status'),
  cameraStatus: (baseUrl, mock = false) => request(baseUrl, `/api/camera/status?mock=${mock ? 'true' : 'false'}`),
  processStart: (baseUrl) => request(baseUrl, '/api/process/start', { method: 'POST' }),
  processStop: (baseUrl) => request(baseUrl, '/api/process/stop', { method: 'POST' }),
  processRestart: (baseUrl) => request(baseUrl, '/api/process/restart', { method: 'POST' }),
  processStatus: (baseUrl) => request(baseUrl, '/api/process/status'),
  processLogs: (baseUrl, lines = 100) => request(baseUrl, `/api/process/logs?lines=${lines}`),
};
