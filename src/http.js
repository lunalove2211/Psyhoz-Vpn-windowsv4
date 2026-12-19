// HTTP-клиент приложения. Пока VPN подключён, ВСЕ запросы самого приложения (сайт, API, подписка, обновление)
// идут через локальный SOCKS Xray — приложение «тоннелирует само себя», как и остальной трафик.
const { net, session } = require('electron');
const C = require('./consts');
const store = require('./store');
const pkg = require('../package.json');

let tunnel = false;
// SOCKS5 (имя хоста уходит на сервер, DNS не утекает); если локальный Xray не отвечает — запасной прямой путь
const RULES = `socks5://127.0.0.1:${C.SOCKS_PORT},direct://`;

async function setTunnel(on) {
  tunnel = on;
  await session.defaultSession.setProxy(on ? { mode: 'fixed_servers', proxyRules: RULES, proxyBypassRules: '<local>' } : { mode: 'system' });
  await session.defaultSession.closeAllConnections();
}
const viaTunnel = () => tunnel;

class ApiError extends Error {
  constructor(code, message, kind, reason) { super(message); this.code = code; this.kind = kind; this.reason = reason; }
}

// Заголовки запроса должны быть ASCII (имя ПК может быть на кириллице)
const ascii = (v, fb = '') => { const x = String(v ?? '').replace(/[^\x20-\x7E]/g, ''); return x.trim() || fb; };
const safeModel = () => ascii(require('os').hostname(), 'Windows-PC').slice(0, 40);

/**
 * GET через net.request. net.fetch НЕ годится для подписки: если сервер отдаёт заголовок с кириллицей
 * (например profile-title), net.fetch падает необработанным исключением в главном процессе.
 */
function requestText(url, headers = {}, timeout = 15000) {
  return new Promise((resolve, reject) => {
    let done = false;
    const fin = (fn, v) => { if (!done) { done = true; clearTimeout(t); fn(v); } };
    const req = net.request({ url, method: 'GET', redirect: 'follow', session: session.defaultSession });
    for (const [k, v] of Object.entries(headers)) req.setHeader(k, ascii(v, '-'));
    const t = setTimeout(() => { try { req.abort(); } catch { /* ignore */ } fin(reject, new Error('Таймаут ответа сервера')); }, timeout);
    req.on('response', (res) => {
      const chunks = [];
      res.on('data', (d) => chunks.push(d));
      res.on('error', (e) => fin(reject, e));
      res.on('end', () => {
        const h = {};
        for (const [k, v] of Object.entries(res.headers || {})) h[k.toLowerCase()] = Array.isArray(v) ? v[0] : v;
        fin(resolve, { status: res.statusCode, text: Buffer.concat(chunks).toString('utf8'), headers: { get: (n) => (h[n.toLowerCase()] ?? null) } });
      });
    });
    req.on('error', (e) => fin(reject, e));
    req.end();
  });
}

async function fetchT(url, opts = {}, timeout = 15000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeout);
  try { return await net.fetch(url, { ...opts, signal: ac.signal }); }
  finally { clearTimeout(t); }
}

function device() {
  return { id: store.get('hwid'), model: (require('os').hostname() || 'PC').slice(0, 40), os: require('os').release(), app_version: pkg.version, platform: 'pc' };
}

async function call(method, path, { body, auth = true, accept401 = false, timeout = 20000 } = {}) {
  const headers = { 'User-Agent': `${C.API_UA}/${pkg.version} (Windows ${require('os').release()}; PC)`, Accept: 'application/json' };
  if (auth) { const t = store.getToken(); if (t) headers.Authorization = 'Bearer ' + t; }
  if (body) headers['Content-Type'] = 'application/json';
  let r;
  try { r = await fetchT(C.API_BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined }, timeout); }
  catch { throw new ApiError(0, 'Нет соединения с сервером'); }
  let j = {}; try { j = await r.json(); } catch { /* не json */ }
  if (r.ok) return j;
  if (r.status === 401 && accept401) return j;
  let msg = 'Ошибка ' + r.status, kind = r.status === 401 ? 'unauthorized' : null, reason = null;
  const d = j.detail;
  if (typeof d === 'string') msg = d;
  else if (d && typeof d === 'object') { kind = d.error || kind; reason = d.reason || null; msg = reason || msg; }
  throw new ApiError(r.status, msg, kind, reason);
}

const api = {
  login: (email, password) => call('POST', '/api/app/login', { body: { email, password, device: device() }, auth: false }),
  register: (email, password) => call('POST', '/api/app/register', { body: { email, password, device: device() }, auth: false }),
  logout: () => call('POST', '/api/app/logout', { body: {} }).catch(() => {}),
  sync: (afterId) => call('GET', `/api/app/sync?after_id=${Math.max(afterId, 0)}&notif=1&ver=${pkg.version}&platform=pc`, { accept401: true }),
  wait: (afterId, rev, st) => call('GET', `/api/app/wait?after_id=${Math.max(afterId, 0)}&rev=${encodeURIComponent(rev)}&st=${st}&timeout=25&platform=pc`, { accept401: true, timeout: 35000 }),
  configs: () => call('GET', '/api/configs'),
  plans: () => call('GET', '/api/app/plans', { auth: false }),
  trial: () => call('POST', '/api/trial/create', { body: {} }),
  payCreate: (kind, devices, months, configName) => call('POST', '/api/payment/create', { body: { kind, devices, months, config_name: configName } }),
  payStatus: (id) => call('GET', `/api/app/payment/${id}`),
  changePassword: (oldp, newp) => call('POST', '/api/app/password/change', { body: { old_password: oldp, new_password: newp } }),
};

/** Загрузка подписки (X-HWID и т.п. — как у Android-приложения). */
async function fetchSubscription(url) {
  const u = new URL(url);
  if (!['https:', 'http:'].includes(u.protocol) || !C.SUB_HOSTS.includes(u.hostname.toLowerCase())) throw new Error('Принимаются только подписки нашего домена');
  let r;
  try {
    r = await requestText(url, { 'User-Agent': C.UA, 'X-HWID': store.get('hwid'), 'X-Device-OS': 'Windows',
      'X-Device-Model': safeModel(), 'X-Ver-OS': require('os').release() }, 15000);
  } catch (e) { throw new Error('Не удалось получить подписку: ' + (e.message || e)); }
  if (r.status < 200 || r.status > 299) throw new Error('Сервер подписки ответил: ' + r.status);
  return { text: r.text, headers: r.headers };
}

/** Свой/«реальный» IP и геолокация (для глобуса). */
async function geoip() {
  const tries = [
    async () => { const j = JSON.parse((await requestText('https://ipwho.is/', { 'User-Agent': C.UA }, 6000)).text); if (!j.success) throw 0; return { ip: j.ip, lat: j.latitude, lon: j.longitude, city: j.city, country: j.country }; },
    async () => { const j = JSON.parse((await requestText('https://ipapi.co/json/', { 'User-Agent': C.UA }, 6000)).text); if (!j.ip) throw 0; return { ip: j.ip, lat: j.latitude, lon: j.longitude, city: j.city, country: j.country_name }; },
  ];
  try { return await Promise.any(tries.map(f => f())); } catch { return null; }
}

module.exports = { api, ApiError, setTunnel, viaTunnel, fetchSubscription, geoip, fetchT, requestText };
