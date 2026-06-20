export function normalizeBackendUrl(value) {
  const raw = String(value || '').trim().replace(/\/+$/, '');
  if (!raw) throw new Error('请填写 Raspberry Pi 后端地址');
  const withProtocol = /^[a-z]+:\/\//i.test(raw) ? raw : `http://${raw}`;
  const url = new URL(withProtocol);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('后端地址必须使用 http:// 或 https://');
  return url.toString().replace(/\/+$/, '');
}

export function backendWebSocketUrl(baseUrl) {
  const url = new URL(normalizeBackendUrl(baseUrl));
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = `${url.pathname.replace(/\/+$/, '')}/ws/serial`;
  url.search = '';
  url.hash = '';
  return url.toString();
}

export async function backendRequest(baseUrl, path, options = {}) {
  const response = await fetch(`${normalizeBackendUrl(baseUrl)}${path}`, {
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
    // Keep an empty payload so HTTP failures still produce a useful message.
  }
  if (!response.ok) {
    throw new Error(payload.detail || payload.message || `后端请求失败（HTTP ${response.status}）`);
  }
  return payload;
}
