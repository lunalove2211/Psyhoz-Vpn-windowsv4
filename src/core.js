const { app, Notification, shell, BrowserWindow } = require('electron');
const store = require('./store');
const http = require('./http');
const xray = require('./xray');
const sysproxy = require('./sysproxy');
const updater = require('./updater');
const { parseLink, parseSubscription } = require('./sub');
const { groupServers } = require('./geo');
const C = require('./consts');
const pkg = require('../package.json');

const { api, ApiError } = http;
const S = {
  vpn: { status: 'idle', stage: '', groupKey: '', title: '', proto: '', latency: -1, error: '', ip: null },
  realGeo: null, vpnGeo: null,
  pings: {}, subState: 'none', busyPlan: false,
  update: { available: false, required: false, version: '', notes: '', stage: 'idle', progress: 0, error: '' },
  pay: { id: 0, waiting: false, status: '' },
  notice: '',
};
let win = null;
const code = () => pkg.versionCode;
const remote = () => store.get('remote', {});
const servers = () => (store.get('links', []) || []).map(parseLink).filter(Boolean);

function view() {
  const sv = servers();
  const plan = store.get('plan', null);
  const r = remote();
  return { ...S, version: pkg.version, versionCode: code(), telegram: C.TELEGRAM,
    account: { loggedIn: !!store.getToken(), email: store.get('email', ''), status: store.get('status', 'ok'), banReason: store.get('banReason', ''), trialUsed: store.get('trialUsed', false) },
    plan, planActive: planActive(plan), subInfo: store.get('subInfo', {}), groups: groupServers(sv).map(g => ({ ...g, servers: g.servers.map(s => ({ id: s.id, name: s.name, proto: s.proto })) })),
    remote: r, inbox: store.get('inbox', []), settings: store.settings(), lastGroup: store.get('lastGroup', '') };
}
function emit() { if (win && !win.isDestroyed()) win.webContents.send('state', view()); }
const attach = (w) => { win = w; };
function planActive(p) {
  if (!p || p.enable === false) return false;
  return !p.expiry || p.expiry > Date.now() / 1000;
}

// ───── обновление приложения ─────
function evalUpdate() {
  const r = remote();
  const latest = Number(r.latest_version_code || 0), min = Number(r.min_version_code || 0);
  S.update.available = latest > code();
  S.update.required = min > code();
  S.update.version = r.latest_version_name || '';
  S.update.notes = r.notes || '';
}
async function startUpdate() {
  const u = S.update; if (u.stage === 'downloading') return;
  u.stage = 'downloading'; u.progress = 0; u.error = ''; emit();
  try {
    const { file } = await updater.download(remote(), (p) => { u.progress = p; emit(); });
    u.stage = 'installing'; emit();
    await disconnect(true);                       // вернуть системный прокси до установки
    await updater.install(file);
    setTimeout(() => app.exit(0), 600);
  } catch (e) { u.stage = 'idle'; u.error = e.message || String(e); emit(); }
}

// ───── синхронизация ─────
let syncLock = Promise.resolve();
const sync = () => (syncLock = syncLock.then(doSync, doSync));
async function doSync() {
  if (!store.getToken()) return 'unauthorized';
  let j;
  try { j = await api.sync(store.get('lastMsg', -1)); }
  catch (e) { return e.code === 401 ? 'unauthorized' : 'offline'; }
  if (j.config) {
    store.set('remote', j.config); evalUpdate();
    if (j.config.maintenance && S.vpn.status === 'connected') disconnect(false, j.config.maintenance_text || 'Технические работы, попробуйте позже');
  }
  let res;
  switch (j.status) {
    case 'ok': store.set('email', j.email || store.get('email', '')); store.set('trialUsed', !!j.trial_used); store.set('status', 'ok'); handleMessages(j); res = 'ok'; break;
    case 'banned': store.set('status', 'banned'); store.set('banReason', j.reason || 'Без указания причины'); handleMessages(j); res = 'banned'; break;
    case 'deleted': store.set('status', 'deleted'); res = 'deleted'; break;
    default: res = 'unauthorized';
  }
  if (res === 'banned' || res === 'deleted') await disconnect(false);
  if (res === 'deleted' || res === 'unauthorized') { store.clearAccount(); store.set('status', res === 'deleted' ? 'deleted' : 'ok'); }
  if (res === 'unauthorized' || res === 'deleted') await disconnect(false);
  emit();
  return res;
}
function handleMessages(j) {
  const arr = j.messages; if (!Array.isArray(arr)) return;
  const last = store.get('lastMsg', -1), silent = last < 0;
  const inbox = store.get('inbox', []);
  let maxId = Math.max(last, Number(j.last_id || 0));
  for (const o of arr) {
    if (inbox.some(m => m.id === o.id)) continue;
    const m = { id: o.id, kind: o.kind || 'info', title: o.title || '', body: o.body || '', url: o.url || '', created_at: o.created_at || '', read: silent };
    inbox.unshift(m);
    if (!silent && o.id > last) notify(m);
    if (o.id > maxId) maxId = o.id;
  }
  store.set('inbox', inbox.slice(0, 100)); store.set('lastMsg', maxId);
}
function notify(m) {
  if (!store.settings().notifications || !Notification.isSupported()) return;
  const n = new Notification({ title: m.title, body: m.body, silent: false });
  n.on('click', () => { if (win) { win.show(); win.focus(); win.webContents.send('goto', 'account'); } if (m.url.startsWith('https://')) shell.openExternal(m.url); });
  n.show();
}

// ───── мгновенные обновления (long-poll) ─────
let rtGen = 0;
function realtimeStart() {
  const my = ++rtGen;
  (async () => {
    let fails = 0;
    while (my === rtGen && store.getToken()) {
      try {
        const rev = remote().rev || '';
        if (store.get('lastMsg', -1) < 0 || !rev) { await sync(); await sleep(rev ? 500 : 30000); continue; }
        const r = await api.wait(store.get('lastMsg', -1), rev, store.get('status', 'ok'));
        fails = 0;
        if (r.changed && my === rtGen) { const res = await sync(); if (res === 'ok') refreshSubscription(false); await sleep(1000); }
      } catch { fails++; await sleep(Math.min(30000, 2000 * fails)); }
    }
  })();
}
const realtimeStop = () => { rtGen++; };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ───── подписка / серверы ─────
async function refreshSubscription(force) {
  let resp;
  try { resp = await api.configs(); } catch { S.subState = 'offline'; emit(); return 'offline'; }
  let best = null; const exp = (o) => (o.expiry_time || 0) || Number.MAX_SAFE_INTEGER;
  for (const o of resp.configs || []) if (o.found && (!best || exp(o) > exp(best))) best = o;
  if (!best || !best.sub_url) { store.set('plan', null); store.set('links', []); store.set('subUrl', ''); S.subState = 'none'; emit(); return 'none'; }
  store.set('plan', { name: best.config_name, expiry: best.expiry_time || 0, is_trial: !!best.is_trial, unlimited: best.unlimited ?? !best.expiry_time, enable: best.enable !== false, device_limit: best.device_limit || 0,
    used_label: best.used_label || '', limit_label: best.total_gb_label || '', used_pct: best.traffic_used_pct || 0, sub_url: best.sub_url });
  const stale = Date.now() / 1000 - store.get('updatedAt', 0) > C.UPDATE_EVERY_SEC;
  if (force || best.sub_url !== store.get('subUrl') || stale || !(store.get('links', []).length)) {
    try {
      const { text, headers } = await http.fetchSubscription(best.sub_url);
      const d = parseSubscription(text, headers);
      store.set('links', d.links); store.set('subInfo', d.info); store.set('subUrl', best.sub_url); store.set('updatedAt', Math.floor(Date.now() / 1000));
    } catch (e) { if (!(store.get('links', []).length)) { S.subState = 'offline'; emit(); return 'offline'; } }
  }
  S.subState = 'ok'; emit(); return 'ok';
}

// ───── аккаунт ─────
async function afterAuth(j) {
  store.setToken(j.token); store.set('email', j.email); store.set('trialUsed', !!j.trial_used); store.set('status', 'ok');
  store.set('lastMsg', -1); store.set('inbox', []);
  await sync(); await refreshSubscription(true); realtimeStart(); emit();
}
async function login(email, password) { await afterAuth(await api.login(email, password)); return view(); }
async function register(email, password) { await afterAuth(await api.register(email, password)); return view(); }
async function logout() {
  await disconnect(false); realtimeStop(); await api.logout(); store.clearAccount(); S.subState = 'none'; emit(); return view();
}
async function startTrial() { await api.trial(); await refreshSubscription(true); await sync(); return view(); }

// ───── подключение ─────
function groupByKey(key) { return groupServers(servers()).find(g => g.key === key); }

async function candidates(group) {
  const pool = group.servers;
  const fresh = Date.now() - (S.pingsAt || 0) < 5 * 60_000 && pool.some(s => S.pings[s.id] != null);
  const p = fresh ? S.pings : { ...S.pings, ...(await xray.pingAll(pool)) };
  S.pings = p; S.pingsAt = Date.now();
  const ok = pool.filter(s => p[s.id] != null).sort((a, b) => p[a.id] - p[b.id]);
  const udp = pool.filter(s => s.udp);                      // UDP (Hysteria2) по TCP не пингуется — пробуем после TCP
  const list = [...ok, ...udp].slice(0, 2);
  if (!list.length) throw new Error('Ни один сервер не отвечает. Проверь интернет.');
  return list;
}

let connecting = null;
async function connect(groupKey) {
  if (S.vpn.status === 'connecting' || S.vpn.status === 'connected') return;
  const r = remote();
  const stage = (t) => { S.vpn.stage = t; emit(); };
  if (store.get('status') === 'banned') return;
  if (Number(r.min_version_code || 0) > code()) { S.vpn.error = 'Нужно обновить приложение'; emit(); return; }
  if (r.maintenance) { S.vpn.error = r.maintenance_text || 'Технические работы, попробуйте позже'; emit(); return; }
  if (!planActive(store.get('plan'))) { S.vpn.error = 'Нет активной подписки'; emit(); return; }
  const all = groupServers(servers());
  const group = all.find(g => g.key === groupKey) || (groupKey === 'auto' ? { key: 'auto', title: 'Авто', flag: '⚡', servers: all.flatMap(g => g.servers) } : all[0]);
  if (!group || !group.servers.length) { S.vpn.error = 'Список серверов пуст — нажми «Обновить список» на вкладке «Серверы»'; emit(); return; }
  S.vpn = { status: 'connecting', stage: 'Ищу лучший сервер…', groupKey: group.key, title: group.title, proto: '', latency: -1, error: '', ip: null };
  store.set('lastGroup', group.key); emit();
  const my = connecting = {};
  try {
    S.realGeo = S.realGeo || await http.geoip();
    emit();
    const list = await candidates(group);
    let lastErr = null;
    for (const srv of list) {
      if (connecting !== my) return;
      stage('Запускаю защищённый канал…');
      try {
        await xray.start(srv.outbound);
        stage('Проверяю, что трафик идёт…');
        const ms = await xray.vpnLatency(3000).catch(() => { throw new Error('Сервер не пропускает трафик\n' + (xray.tail().split('\n').pop() || '')); });
        if (connecting !== my) { await xray.stop(); return; }
        stage('Включаю защиту системы…');
        await sysproxy.enable();
        await http.setTunnel(true);                  // с этого момента запросы самого приложения идут через VPN
        S.vpn = { status: 'connected', stage: '', groupKey: group.key, title: group.title, proto: require('./sub').protoLabel(srv), latency: ms, error: '', ip: null };
        emit();
        monitorStart();
        http.geoip().then(g => { S.vpnGeo = g; if (g) S.vpn.ip = g.ip; emit(); });
        sync(); refreshSubscription(false);
        return;
      } catch (e) { lastErr = e; await xray.stop(); }
    }
    throw lastErr || new Error('Не удалось подключиться');
  } catch (e) {
    await xray.stop(); await sysproxy.restore().catch(() => {}); await http.setTunnel(false);
    S.vpn = { status: 'idle', stage: '', groupKey: group.key, title: '', proto: '', latency: -1, error: e.message || String(e), ip: null }; S.vpnGeo = null; emit();
  } finally { if (connecting === my) connecting = null; }
}

let mon = 0;
function monitorStart() {
  const my = ++mon;
  (async () => {
    let tick = 0;
    while (my === mon && S.vpn.status === 'connected') {
      await sleep(1000); tick++;
      if (!xray.alive()) { disconnect(false, 'Соединение прервано: ядро Xray остановилось\n' + xray.tail()); return; }
      if (tick % 15 === 0) { const ms = await xray.vpnLatency(4000).catch(() => -1); if (my === mon && S.vpn.status === 'connected') { S.vpn.latency = ms; emit(); } }
    }
  })();
}

async function disconnect(silent, error = '') {
  connecting = null; mon++;
  if (S.vpn.status === 'idle' && !error) return;
  if (!silent) { S.vpn.status = 'disconnecting'; S.vpn.stage = 'Отключаю…'; emit(); }
  await http.setTunnel(false);
  await sysproxy.restore().catch(() => {});
  await xray.stop();
  S.vpn = { status: 'idle', stage: '', groupKey: S.vpn.groupKey, title: '', proto: '', latency: -1, error, ip: null }; S.vpnGeo = null;
  if (!silent) emit();
}

// ───── оплата ─────
async function payCreate(devices, months) {
  const cur = store.get('plan'); const kind = cur ? 'renew' : 'new_client';
  const r = await api.payCreate(kind, devices, months, cur ? cur.name : '');
  S.pay = { id: r.payment_id, waiting: true, status: 'pending' }; emit();
  shell.openExternal(r.payment_url);
  payPoll(r.payment_id);
  return view();
}
async function payPoll(id) {
  const t0 = Date.now();
  while (S.pay.id === id && S.pay.waiting && Date.now() - t0 < 15 * 60_000) {
    await sleep(3000);
    if (await payCheck(id)) return;
  }
}
async function payCheck(id) {
  id = id || S.pay.id; if (!id) return false;
  let s; try { s = (await api.payStatus(id)).status; } catch { return false; }
  if (s !== 'paid') return false;
  S.pay = { id, waiting: false, status: 'paid' }; emit();
  await refreshSubscription(true); await sync(); emit();
  return true;
}

// ───── запуск / выход ─────
async function boot() {
  store.load();
  await sysproxy.restore().catch(() => {});          // если прошлый запуск упал — вернуть прокси пользователя
  evalUpdate();
  if (store.getToken()) {
    realtimeStart();
    sync().then((res) => { if (res === 'ok') refreshSubscription(false).then(() => { if (store.settings().autoconnect) connect(store.get('lastGroup') || 'auto'); }); });
  }
  http.geoip().then(g => { if (!S.realGeo && S.vpn.status === 'idle') { S.realGeo = g; emit(); } });
}
async function shutdown() { realtimeStop(); mon++; xray.killSync(); sysproxy.restoreSync(); }

module.exports = { S, attach, boot, shutdown, view, emit, sync, login, register, logout, startTrial, refreshSubscription, connect, disconnect,
  payCreate, payCheck, startUpdate, payCancel: () => { S.pay = { id: 0, waiting: false, status: '' }; emit(); }, api, planActive, pingServers: async () => { S.pings = { ...S.pings, ...(await xray.pingAll(servers())) }; S.pingsAt = Date.now(); emit(); },
  markRead: () => { const i = (store.get('inbox', [])).map(m => ({ ...m, read: true })); store.set('inbox', i); emit(); },
  setSetting: (k, v) => { store.setSetting(k, v); if (k === 'autostart') app.setLoginItemSettings({ openAtLogin: !!v }); emit(); } };
