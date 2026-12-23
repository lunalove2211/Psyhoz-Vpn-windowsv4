(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const call = async (n, ...a) => { const r = await psy.invoke(n, ...a); if (!r.ok) throw r.error; return r.data; };

  const I = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/></svg>',
    srv: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/><path d="M4 11.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>',
    pay: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/></svg>',
    cog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg>',
    power: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3v9"/><path d="M6.3 6.8a8 8 0 1011.4 0"/></svg>',
    spin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 3a9 9 0 019 9"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5L16 9.5"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a7 7 0 00-7 7c0 5.3 7 13 7 13s7-7.7 7-13a7 7 0 00-7-7zm0 9.5A2.5 2.5 0 1112 6.5a2.5 2.5 0 010 5z"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  };
  const CENTROIDS = { DE: [51, 10], NL: [52.2, 5.3], FI: [61.9, 25.7], ES: [40.4, -3.7], PL: [52, 19], IL: [31.5, 34.8], CH: [46.8, 8.2], GB: [54, -2], FR: [46.6, 2.4], SE: [62, 15], NO: [61, 8.5],
    AT: [47.5, 14.5], CZ: [49.8, 15.5], RU: [56, 38], TR: [39, 35], US: [38, -97], CA: [56, -106], JP: [36, 138], SG: [1.35, 103.8], KZ: [48, 67], UA: [49, 32], LV: [57, 25], LT: [55.3, 23.9],
    EE: [58.6, 25], IT: [42.8, 12.5], PT: [39.5, -8], RO: [45.9, 25], BG: [42.7, 25.5], AE: [24, 54], KR: [36.5, 127.8], HK: [22.3, 114.2], IN: [21, 78], BR: [-14, -51], DK: [56, 10], IE: [53, -8], BE: [50.6, 4.6], GE: [42.3, 43.4], AM: [40, 45] };

  let S = null, page = 'home', sel = 'auto', region = 'Все', q = '';
  let plans = null, payMonths = 1, payDevices = 1, devTouched = false, authTab = 'login', authErr = '', busy = false, dismissed = '';
  let mountKey = '', prevStatus = 'idle', sigs = {};

  const toastEl = $('#toast'); let tt = 0;
  const toast = (m) => { toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('on'), 3200); };
  const fmtDate = (ts) => new Date(ts * 1000).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const plural = (n, a, b, c) => { const m = n % 100, d = n % 10; return m > 10 && m < 20 ? c : d === 1 ? a : d > 1 && d < 5 ? b : c; };
  const flagHtml = (iso, big) => iso ? `<img class="flag" src="flags/${iso.toLowerCase()}.svg" alt="${iso}" data-flag="${iso}">` : '<span class="flag-ph">🌐</span>';
  document.addEventListener('error', (e) => { const t = e.target; if (t.dataset && t.dataset.flag) { const s = document.createElement('span'); s.className = 'flag-ph'; s.textContent = t.dataset.flag; t.replaceWith(s); } }, true);
  const setHtml = (id, key, html) => { const el = $(id); if (!el) return; if (sigs[id] === key) return; sigs[id] = key; el.innerHTML = html; };

  // ───────── монтирование ─────────
  function mount() {
    const a = S.account;
    const key = !a.loggedIn ? 'auth' : a.status === 'banned' ? 'banned' : 'shell';
    if (key === mountKey) return false;
    mountKey = key; sigs = {};
    const app = $('#app');
    if (key === 'auth') { app.innerHTML = authHtml(); }
    else if (key === 'banned') app.innerHTML = bannedHtml();
    else { app.innerHTML = shellHtml(); go(page === 'auth' ? 'home' : page, true); }
    return true;
  }
  const logo = () => '<div class="logo"><img src="logo.png" alt=""><b>PSYHOZ <span>VPN</span></b></div>';
  function authHtml() {
    const reg = authTab === 'register';
    return `<div class="auth card">${logo()}
      <div class="tabs"><button data-tab="login" class="${reg ? '' : 'on'}">Вход</button><button data-tab="register" class="${reg ? 'on' : ''}">Регистрация</button></div>
      <div class="field"><label>Email</label><input id="aEmail" type="email" autocomplete="username" placeholder="you@example.com"></div>
      <div class="field"><label>Пароль</label><input id="aPass" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" placeholder="••••••••"></div>
      ${reg ? '<div class="field"><label>Повторите пароль</label><input id="aPass2" type="password" autocomplete="new-password" placeholder="••••••••"></div>' : ''}
      <div id="aErr">${authErr ? `<div class="msg err">${esc(authErr)}</div>` : ''}</div>
      <button class="btn" id="aGo">${reg ? 'Создать аккаунт' : 'Войти'}</button>
      <div style="color:var(--dim2);font-size:12.5px;margin-top:14px;line-height:1.5">${reg ? 'После регистрации можно взять 7 дней бесплатно.' : 'Тот же аккаунт, что на сайте и в приложении для Android.'}</div></div>`;
  }
  function bannedHtml() {
    return `<div class="auth card">${logo()}<h2>Аккаунт заблокирован</h2><div class="msg err" style="text-align:left">${esc(S.account.banReason || 'Без указания причины')}</div>
      <button class="btn" data-open="${esc(S.remote.support_url || 'https://psyhozvpn.24-7.ro/lk/')}">Написать в поддержку</button>
      <button class="btn ghost" data-act="logout" style="margin-top:10px">Выйти</button></div>`;
  }
  function shellHtml() {
    const nav = [['home', 'Главная', I.home], ['servers', 'Серверы', I.srv], ['account', 'Аккаунт', I.user], ['pay', 'Оплата', I.pay], ['settings', 'Настройки', I.cog], ['about', 'О программе', I.info]];
    return `<aside class="side">${logo()}<nav class="nav">${nav.map(([k, t, ic]) => `<button data-go="${k}" id="nav-${k}">${ic}<span>${t}</span></button>`).join('')}</nav>
      <div class="grow"></div><div class="ver">Версия ${esc(S.version)}</div></aside>
      <section class="main"><div id="banners"></div><div id="pageBox" style="display:flex;flex:1;min-height:0"></div></section><div id="modal"></div>`;
  }

  // ───────── страницы ─────────
  function go(p, force) {
    if (p === page && !force && $('#pageBox') && $('#pageBox').dataset.p === p) return;
    page = p; sigs = {};
    const box = $('#pageBox'); if (!box) return;
    box.dataset.p = p;
    document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('on', b.dataset.go === p));
    box.innerHTML = ({ home: homeHtml, servers: serversHtml, account: accountHtml, pay: payHtml, settings: settingsHtml, about: aboutHtml }[p] || homeHtml)();
    if (p === 'home') initHome();
    if (p === 'pay') loadPlans();
    if (p === 'account') call('markRead').catch(() => {});
    patch();
  }
  function homeHtml() {
    return `<div class="page" style="width:100%">
      <div class="col home-l"><div class="stage">
        <div class="globe-wrap"><canvas id="globe"></canvas><div class="tag" id="tagMe"></div><div class="tag" id="tagSrv"></div></div>
        <div class="card ipbar" id="ipbar"></div>
        <div class="cwrap" id="cwrap"></div><div class="cstat" id="cstat"></div>
        <div class="card acc-card" id="accCard" data-go="account"></div></div></div>
      <div class="col home-r"><div class="card srv"><h2>Серверы</h2>
        <div class="search">${I.search}<input id="q" placeholder="Поиск сервера..." value="${esc(q)}"></div>
        <div class="chips" id="chips"></div><div class="list" id="list"></div></div></div></div>`;
  }
  function serversHtml() {
    return `<div class="page col" style="width:100%"><h1>Серверы</h1><div class="sub">Выбери страну — приложение само подберёт самый быстрый сервер внутри неё.</div>
      <div class="card srv" style="flex:1"><div class="search">${I.search}<input id="q" placeholder="Поиск сервера..." value="${esc(q)}"></div>
      <div style="display:flex;gap:10px;margin-bottom:12px;flex-wrap:wrap;align-items:center"><div class="chips" id="chips" style="margin:0;flex:1"></div>
      <button class="btn ghost" data-act="ping">Обновить пинг</button><button class="btn ghost" data-act="refresh">Обновить список</button></div>
      <div class="list" id="list"></div></div></div>`;
  }
  function accountHtml() {
    return `<div class="page col" style="width:100%"><h1>Аккаунт</h1><div class="sub" id="accSub"></div><div class="scroll">
      <div class="grid2"><div class="card pad" id="accInfo"></div>
      <div class="card pad"><h3>Смена пароля</h3>
        <div class="field"><label>Текущий пароль</label><input id="pOld" type="password" autocomplete="current-password"></div>
        <div class="field"><label>Новый пароль</label><input id="pNew" type="password" autocomplete="new-password"></div>
        <div id="pMsg"></div><button class="btn ghost" data-act="chpass">Сменить пароль</button></div></div>
      <div class="card pad inbox" style="margin-top:18px"><h3>Сообщения</h3><div id="inbox"></div></div></div></div>`;
  }
  function payHtml() {
    return `<div class="page col" style="width:100%"><h1>Тарифы и оплата</h1><div class="sub">Оплата откроется в браузере. После оплаты подписка активируется сама — возвращайся в приложение.</div>
      <div class="scroll"><div style="max-width:720px" id="payBox"><div class="empty">Загружаю цены…</div></div></div></div>`;
  }
  function settingsHtml() {
    return `<div class="page col" style="width:100%"><h1>Настройки</h1><div class="sub">Параметры приложения</div><div class="scroll"><div class="card pad" style="max-width:760px" id="setBox"></div>
      <div class="card pad" style="max-width:760px;margin-top:18px"><h3>Как работает защита</h3><div style="color:var(--dim);font-size:14px;line-height:1.6">
      При подключении приложение включает системный прокси Windows и направляет трафик браузеров и приложений через выбранный сервер. При отключении или закрытии приложения прежние настройки прокси возвращаются.
      Запросы самого приложения (сайт, оплата, обновления, уведомления) при включённом VPN тоже идут через защищённый канал — поэтому всё работает, даже если сайт недоступен из вашей сети.</div></div></div></div>`;
  }
  function aboutHtml() {
    return `<div class="page" style="width:100%"><div class="about card">${logo()}<div style="color:var(--dim)">Версия ${esc(S.version)}</div>
      <div class="kvs"><div class="kv"><span>Создатель</span><b>PSYHOZ TECHNOLOGIES</b></div>
      <div class="kv"><span>Помощь в создании</span><b>by Vlad_Samura1</b></div>
      <div class="kv"><span>Канал в Telegram</span><button class="btn" data-open="${esc(S.telegram)}">Открыть</button></div></div>
      <div id="aboutUpd"></div></div></div>`;
  }

  // ───────── главная ─────────
  function initHome() {
    Globe.init($('#globe'), (m, s) => {
      const place = (el, p) => { if (!el) return; if (p && p.z > 0.12) { el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; el.classList.add('on'); } else el.classList.remove('on'); };
      place($('#tagMe'), S && S.realGeo ? m : null); place($('#tagSrv'), srvPoint() ? s : null);
    });
    const qi = $('#q'); if (qi) qi.addEventListener('input', () => { q = qi.value; renderList(); });
  }
  const selGroup = () => (S.groups || []).find(g => g.key === sel);
  function srvPoint() {
    if (S.vpnGeo && S.vpnGeo.lat != null) return S.vpnGeo;
    const g = S.vpn.status !== 'idle' ? (S.groups.find(x => x.key === S.vpn.groupKey) || selGroup()) : null;
    const c = g && CENTROIDS[g.iso]; return c ? { lat: c[0], lon: c[1], city: g.city, country: g.title } : null;
  }
  const bestMs = (g) => { let b = null; for (const s of g.servers) { const v = S.pings[s.id]; if (v != null && (b == null || v < b)) b = v; } return b; };
  const msCls = (v) => (v == null ? 'n' : v < 80 ? 'g' : v < 150 ? 'y' : 'o');
  const barsN = (v) => (v == null ? 0 : v < 80 ? 4 : v < 150 ? 3 : 2);
  function rowHtml(key, flag, name, extra, ms, on) {
    const c = msCls(ms), n = barsN(ms);
    return `<div class="row ${on ? 'on' : ''}" data-key="${esc(key)}">${flag}<div class="nm">${name}${extra ? `<small>${extra}</small>` : ''}</div>
      <span class="ms ${c}">${ms == null ? '—' : ms + ' ms'}</span><div class="bars ${c}">${[1, 2, 3, 4].map(i => `<i class="${i <= n ? 'f' : ''}"></i>`).join('')}</div><span class="radio"></span></div>`;
  }
  function renderChips() {
    const regs = ['Все', ...['Европа', 'Азия', 'Америка', 'Другие'].filter(r => (S.groups || []).some(g => g.region === r))];
    setHtml('#chips', regs.join() + region, regs.map(r => `<button class="chip ${r === region ? 'on' : ''}" data-chip="${r}">${r}</button>`).join(''));
  }
  function renderList() {
    const list = $('#list'); if (!list) return;
    const full = page === 'servers', ql = q.trim().toLowerCase();
    let gs = (S.groups || []).filter(g => (region === 'Все' || g.region === region) && (!ql || (g.title + ' ' + g.city).toLowerCase().includes(ql)));
    const best = (S.groups || []).length ? `${rowHtml('auto', '<span class="auto-ic">⚡</span>', 'Авто', 'самый быстрый', null, sel === 'auto').replace(/<span class="ms n">—<\/span>/, '<span class="ms n">авто</span>')}` : '';
    gs = gs.slice().sort((a, b) => { const x = bestMs(a), y = bestMs(b); return x == null && y == null ? a.title.localeCompare(b.title, 'ru') : x == null ? 1 : y == null ? -1 : x - y; });
    const rows = gs.map(g => rowHtml(g.key, flagHtml(g.iso), esc(g.title) + (g.city ? ' – ' + esc(g.city) : ''), full ? esc(g.protocols.join(' · ')) : '', bestMs(g), sel === g.key)).join('');
    const sig = JSON.stringify([sel, region, ql, S.pings, (S.groups || []).map(g => g.key)]);
    if (sigs['#list'] === sig) return; sigs['#list'] = sig;
    const top = list.scrollTop;
    list.innerHTML = (!(S.groups || []).length ? `<div class="empty">Список серверов пуст.<br>${S.planActive ? 'Нажми «Обновить список».' : 'Нужна активная подписка — возьми 7 дней бесплатно или оплати тариф.'}</div>` : (!ql && region === 'Все' ? best : '') + (rows || '<div class="empty">Ничего не найдено</div>'));
    list.scrollTop = top;
  }
  function patchHome() {
    const v = S.vpn, st = v.status;
    Globe.set({ mode: st === 'connected' ? 'connected' : st === 'idle' ? 'idle' : 'connecting', me: S.realGeo, srv: srvPoint() });
    // теги
    const g = (S.groups || []).find(x => x.key === v.groupKey);
    const me = S.realGeo, sp = srvPoint();
    const tag = (el, flag, a, b) => { if (!el) return; const k = flag + a + b; if (el.dataset.k !== k) { el.dataset.k = k; el.innerHTML = `${flag}<div><b>${esc(a)}</b><small>${esc(b)}</small></div>`; } };
    tag($('#tagMe'), '<span class="flag-ph">📍</span>', me ? (me.city || 'Вы') : '', me ? (me.country || '') : '');
    tag($('#tagSrv'), g ? flagHtml(g.iso) : '<span class="flag-ph">🔒</span>', sp ? (sp.city || (g && g.city) || v.title) : '', sp ? (sp.country || '') : '');
    // IP
    const vip = v.ip || (S.vpnGeo && S.vpnGeo.ip);
    setHtml('#ipbar', [me && me.ip, vip, st].join('|'), `<div class="off">${I.pin}<span><small>Ваш IP (реальный)</small><b>${esc(me ? me.ip : '—')}</b></span></div><span class="sep"></span>
      <div class="${st === 'connected' ? 'vpnip' : 'off'}">${I.shield}<span><small>IP через VPN</small><b>${st === 'connected' ? esc(vip || 'определяю…') : '—'}</b></span></div>`);
    // кнопка
    const cw = $('#cwrap');
    const stage = v.stage || (st === 'connecting' ? 'Подключаюсь' : 'Отключаю');
    const key = st + (st === 'connecting' || st === 'disconnecting' ? stage : '');
    if (sigs['#cwrap'] !== key) {
      sigs['#cwrap'] = key;
      if (st === 'idle') cw.innerHTML = `<button class="cbtn" data-act="toggle">${I.power}<span>Подключиться</span></button>`;
      else if (st === 'connected') cw.innerHTML = `<div class="ripple"></div><div class="ripple r2"></div><button class="cbtn connected" data-act="toggle">${I.shield}<span>Отключить</span></button>`;
      else cw.innerHTML = `<button class="cbtn connecting">${I.spin}<span>${esc(stage.replace(/…$/, ''))}<span class="dots"></span></span></button>`;
      if (prevStatus === 'connecting' && st === 'connected') { cw.classList.add('burst'); setTimeout(() => cw.classList.remove('burst'), 1000); }
    }
    prevStatus = st;
    // статус
    const cs = $('#cstat'); let cls = '', txt = '';
    if (st === 'connected') { cls = 'ok'; txt = `Защищено · ${v.title}${v.proto ? ' · ' + v.proto : ''}${v.latency >= 0 ? ' · ' + v.latency + ' мс' : ''}`; }
    else if (v.error) { cls = 'err'; txt = v.error; }
    else if (st === 'idle') { const sg = sel === 'auto' ? 'Авто — самый быстрый' : (selGroup() ? selGroup().title : ''); txt = (S.remote.holiday_text || '') || (sg ? 'Выбрано: ' + sg : ''); }
    cs.className = 'cstat ' + cls; if (cs.textContent !== txt) cs.textContent = txt;
    // аккаунт
    const p = S.plan, a = S.account;
    let right;
    if (p && S.planActive) right = `<div class="sub-st">${I.cal}<span><small>Подписка активна</small><b>${p.expiry ? 'до ' + fmtDate(p.expiry) : 'без срока'}</b></span></div>${p.is_trial && !p.unlimited ? '<div class="cta"><button class="btn" data-go="pay">Продлить</button></div>' : ''}`;
    else if (p) right = `<div class="sub-st">${I.cal}<span><small>Подписка закончилась</small><b>${fmtDate(p.expiry)}</b></span></div><div class="cta"><button class="btn" data-go="pay">Продлить</button></div>`;
    else right = `<div class="cta">${a.trialUsed ? '' : '<button class="btn" data-act="trial">7 дней бесплатно</button>'}<button class="btn ${a.trialUsed ? '' : 'ghost'}" data-go="pay">Оплатить</button></div>`;
    setHtml('#accCard', [a.email, p && p.expiry, p && p.is_trial, p && p.unlimited, S.planActive, a.trialUsed].join('|'), `<div class="avatar">${I.user}</div><div class="info"><small>Аккаунт</small><b>${esc(a.email)}</b>${p && p.is_trial ? '<span class="pill">Пробный период</span>' : ''}</div>${right}`);
    renderChips(); renderList();
  }

  // ───────── остальные страницы ─────────
  function patchAccount() {
    const a = S.account, p = S.plan;
    $('#accSub').textContent = a.email;
    const rows = p ? `<div class="kv"><span>Тариф</span><span>${esc(p.name || '—')}${p.is_trial ? ' (пробный)' : ''}</span></div>
      <div class="kv"><span>Статус</span><span style="color:${S.planActive ? 'var(--green)' : 'var(--red)'}">${S.planActive ? 'Активна' : 'Закончилась'}</span></div>
      <div class="kv"><span>Действует до</span><span>${p.expiry ? fmtDate(p.expiry) : 'без срока'}</span></div>
      <div class="kv"><span>Устройств</span><span>${p.device_limit || '—'}</span></div>
      <div class="kv"><span>Трафик</span><span>${esc(p.used_label || '—')}${p.limit_label ? ' / ' + esc(p.limit_label) : ''}</span></div>
      ${p.limit_label ? `<div class="bar"><i style="width:${Math.min(100, Math.round(p.used_pct))}%"></i></div>` : ''}` : '<div class="empty" style="padding:10px 0">Подписки пока нет</div>';
    setHtml('#accInfo', JSON.stringify([a, p, S.planActive]), `<h3>Подписка</h3>${rows}<div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">
      <button class="btn" data-go="pay">${p ? 'Продлить' : 'Оплатить'}</button>${!p && !a.trialUsed ? '<button class="btn ghost" data-act="trial">7 дней бесплатно</button>' : ''}
      <button class="btn ghost" data-act="refresh">Обновить</button><button class="btn danger" data-act="logout">Выйти</button></div>`);
    const ib = S.inbox || [];
    setHtml('#inbox', JSON.stringify(ib), ib.length ? ib.map(m => `<div class="m ${m.read ? '' : 'unread'}"><b>${esc(m.title)}</b><p>${esc(m.body)}</p>
      <small>${esc((m.created_at || '').replace('T', ' ').slice(0, 16))}</small>${m.url && m.url.startsWith('https://') ? ` <button class="btn ghost" style="padding:4px 12px;margin-left:8px" data-open="${esc(m.url)}">Открыть</button>` : ''}</div>`).join('') : '<div class="empty">Сообщений пока нет</div>');
  }
  async function loadPlans() {
    if (!plans) { try { plans = await call('plans'); } catch (e) { $('#payBox').innerHTML = `<div class="msg err">Не удалось загрузить цены: ${esc(e.message)}</div><button class="btn ghost" data-act="retryPlans">Повторить</button>`; return; } }
    patch();
  }
  function patchPay() {
    const box = $('#payBox'); if (!box || !plans) return;
    const price = (plans.prices[String(payDevices)] || {})[String(payMonths)];
    const cur = !!S.plan, pay = S.pay;
    // по умолчанию предлагаем столько устройств, сколько уже в подписке
    if (!devTouched) payDevices = Math.max(1, Math.min(plans.max_devices, (S.plan && S.plan.device_limit) || 1));
    let html;
    if (S.plan && S.plan.unlimited && !pay.waiting) html = `<div class="card wait"><div style="font-size:48px">♾️</div><h3>Подписка бесконечная</h3><p style="color:var(--dim);margin:8px 0 18px;line-height:1.5">Продлевать ничего не нужно — она не закончится. Просто пользуйтесь!</p><button class="btn" data-go="home">На главную</button></div>`;
    else if (pay.waiting) html = `<div class="card wait"><div class="ring"></div><h3>Ждём оплату…</h3><p style="color:var(--dim);margin:8px 0 18px;line-height:1.5">Завершите платёж в браузере. Подписка активируется автоматически.</p>
      <button class="btn" data-act="payCheck">Я оплатил — проверить</button><button class="btn ghost" data-act="payCancel" style="margin-left:10px">Отмена</button></div>`;
    else if (pay.status === 'paid') html = `<div class="card wait"><div style="font-size:48px">✅</div><h3>Оплата прошла</h3><p style="color:var(--dim);margin:8px 0 18px">Подписка активирована, серверы обновлены.</p><button class="btn" data-go="home">На главную</button></div>`;
    else html = `<div style="font-size:12.5px;color:var(--dim);font-weight:700;letter-spacing:.6px;margin-bottom:10px">СРОК</div>
      <div class="terms">${plans.terms.map(t => `<div class="term ${t.months === payMonths ? 'on' : ''}" data-term="${t.months}"><b>${t.months}</b><span>${plural(t.months, 'месяц', 'месяца', 'месяцев')}</span><em>${t.discount_pct ? '−' + t.discount_pct + '%' : ''}</em></div>`).join('')}</div>
      <div style="font-size:12.5px;color:var(--dim);font-weight:700;letter-spacing:.6px;margin-bottom:10px">УСТРОЙСТВА</div>
      <div class="card" style="display:flex;align-items:center;justify-content:space-between;padding:14px 20px"><span style="font-size:16px">Количество устройств</span>
        <div class="stepper"><button data-dev="-1">−</button><b>${payDevices}</b><button data-dev="1">+</button></div></div>
      <div class="price"><b>${price ?? '—'} ₽</b><small>${payMonths} ${plural(payMonths, 'месяц', 'месяца', 'месяцев')} · ${payDevices} ${plural(payDevices, 'устройство', 'устройства', 'устройств')}</small></div>
      <button class="btn ${busy ? 'spin' : ''}" data-act="pay" style="width:100%;height:54px;font-size:16px;border-radius:16px;margin-top:6px">${cur ? 'Продлить' : 'Оплатить'} · ЮMoney</button>
      <div style="text-align:center;color:var(--dim2);font-size:13px;margin-top:12px">Оплата откроется в браузере. После оплаты подписка активируется сама.</div>`;
    setHtml('#payBox', JSON.stringify([payMonths, payDevices, pay, cur, busy, !!plans, !!(S.plan && S.plan.unlimited)]), html);
  }
  function patchSettings() {
    const s = S.settings;
    const row = (k, t, d) => `<div class="set"><div><b style="font-weight:600">${t}</b><small>${d}</small></div><div class="tg ${s[k] ? 'on' : ''}" data-set="${k}"></div></div>`;
    setHtml('#setBox', JSON.stringify(s), `<h3>Общие</h3>
      ${row('autoconnect', 'Автоподключение при запуске', 'Приложение само подключится к последнему выбранному серверу.')}
      ${row('autostart', 'Запускать вместе с Windows', 'Приложение стартует при входе в систему.')}
      ${row('notifications', 'Уведомления Windows', 'Показывать сообщения от PSYHOZ VPN (новости, продление, техработы).')}`);
  }
  function patchAbout() {
    const u = S.update; let h;
    if (u.available) h = `<div class="msg ok" style="text-align:left">Доступна версия ${esc(u.version)}</div><button class="btn" data-act="update" style="width:100%">Обновить</button>`;
    else h = `<div style="color:var(--dim);font-size:13.5px;margin-bottom:12px">У вас последняя версия</div><button class="btn ghost" data-act="refresh">Проверить обновления</button>`;
    setHtml('#aboutUpd', JSON.stringify([u.available, u.version]), h);
  }

  // ───────── общие элементы ─────────
  function patchChrome() {
    const r = S.remote || {}, b = [];
    if (r.maintenance) b.push(`<div class="banner warn">🛠 ${esc(r.maintenance_text || 'Технические работы. Подключение временно недоступно.')}</div>`);
    if (r.announcement) b.push(`<div class="banner info">📢 ${esc(r.announcement)}</div>`);
    setHtml('#banners', b.join(''), b.join(''));
    const unread = (S.inbox || []).some(m => !m.read), nav = $('#nav-account');
    if (nav) { const has = !!nav.querySelector('.dot'); if (unread && !has) nav.insertAdjacentHTML('beforeend', '<i class="dot"></i>'); if (!unread && has) nav.querySelector('.dot').remove(); }
    Holiday.set(r.holiday);
    // окно обновления
    const u = S.update; let m = '';
    if (u.stage === 'downloading' || u.stage === 'installing')
      m = `<div class="modal-bg"><div class="modal card"><h2>${u.stage === 'installing' ? 'Устанавливаю…' : 'Скачиваю обновление'}</h2><p>${u.stage === 'installing' ? 'Приложение перезапустится само.' : 'Версия ' + esc(u.version)}</p><div class="prog"><i style="width:${Math.round(u.progress * 100)}%"></i></div></div></div>`;
    else if (u.available && (u.required || dismissed !== u.version))
      m = `<div class="modal-bg"><div class="modal card"><div style="font-size:42px;margin-bottom:6px">🚀</div><h2>Доступно обновление ${esc(u.version)}</h2>
        <p>${esc(u.notes || (u.required ? 'Эта версия больше не поддерживается. Обновитесь, чтобы продолжить.' : 'Новая версия с улучшениями и исправлениями.'))}</p>
        ${u.error ? `<div class="msg err" style="text-align:left">${esc(u.error)}</div>` : ''}
        <div class="btns"><button class="btn" data-act="update">Обновить</button>${u.required ? '' : '<button class="btn ghost" data-act="later">Позже</button>'}</div></div></div>`;
    setHtml('#modal', JSON.stringify([u.stage, Math.round(u.progress * 20), u.available, u.required, u.error, dismissed]), m);
  }
  function patch() {
    if (!S || mountKey !== 'shell') return;
    patchChrome();
    if (page === 'home') patchHome();
    else if (page === 'servers') { renderChips(); renderList(); const qi = $('#q'); if (qi && !qi.dataset.b) { qi.dataset.b = 1; qi.addEventListener('input', () => { q = qi.value; renderList(); }); } }
    else if (page === 'account') patchAccount();
    else if (page === 'pay') patchPay();
    else if (page === 'settings') patchSettings();
    else if (page === 'about') patchAbout();
  }

  // ───────── действия ─────────
  async function act(a, el) {
    try {
      if (a === 'toggle') {
        if (S.vpn.status === 'connected') await call('disconnect'); else await call('connect', sel);
      } else if (a === 'logout') { page = 'home'; await call('logout'); }
      else if (a === 'refresh') { toast('Обновляю…'); await call('refresh'); toast('Готово'); }
      else if (a === 'ping') { toast('Измеряю пинг…'); await call('ping'); }
      else if (a === 'trial') { await call('trial'); toast('Пробный период активирован'); }
      else if (a === 'pay') { if (busy) return; busy = true; patch(); await call('pay', payDevices, payMonths); }
      else if (a === 'payCheck') { const d = await call('payCheck'); if (!d && !(S.pay.status === 'paid')) toast('Оплата пока не поступила'); }
      else if (a === 'payCancel') await call('payCancel');
      else if (a === 'update') await call('update');
      else if (a === 'later') { dismissed = S.update.version; patch(); }
      else if (a === 'retryPlans') { plans = null; loadPlans(); }
      else if (a === 'chpass') {
        const o = $('#pOld').value, n = $('#pNew').value;
        if (!o || !n) { $('#pMsg').innerHTML = '<div class="msg err">Введите оба пароля</div>'; return; }
        try { await call('changePassword', o, n); $('#pMsg').innerHTML = '<div class="msg ok">Пароль изменён</div>'; $('#pOld').value = $('#pNew').value = ''; }
        catch (e) { $('#pMsg').innerHTML = `<div class="msg err">${esc(e.message)}</div>`; }
      }
    } catch (e) { toast(e.message || 'Ошибка'); }
    finally { if (a === 'pay') { busy = false; patch(); } }
  }
  async function submitAuth() {
    if (busy) return;
    const email = $('#aEmail').value.trim(), pass = $('#aPass').value, reg = authTab === 'register';
    const err = (m) => { authErr = m; $('#aErr').innerHTML = `<div class="msg err">${esc(m)}</div>`; };
    if (!email || !pass) return err('Введите email и пароль');
    if (reg && pass !== $('#aPass2').value) return err('Пароли не совпадают');
    busy = true; const b = $('#aGo'); b.classList.add('spin'); authErr = '';
    try { await call(reg ? 'register' : 'login', email, pass); }
    catch (e) { err(e.message || 'Ошибка'); }
    finally { busy = false; b && b.classList.remove('spin'); }
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act],[data-go],[data-key],[data-chip],[data-term],[data-dev],[data-set],[data-tab],[data-open],#aGo');
    if (!t) return;
    if (t.id === 'aGo') return submitAuth();
    if (t.dataset.tab) { authTab = t.dataset.tab; authErr = ''; mountKey = ''; mount(); return; }
    if (t.dataset.open) return call('open', t.dataset.open);
    if (t.dataset.act) { e.stopPropagation(); return act(t.dataset.act, t); }
    if (t.dataset.go) return go(t.dataset.go);
    if (t.dataset.chip) { region = t.dataset.chip; sigs['#chips'] = ''; renderChips(); renderList(); return; }
    if (t.dataset.term) { payMonths = +t.dataset.term; return patchPay(); }
    if (t.dataset.dev) { devTouched = true; const m = plans ? plans.max_devices : 10; payDevices = Math.max(1, Math.min(m, payDevices + +t.dataset.dev)); return patchPay(); }
    if (t.dataset.set) return call('setSetting', t.dataset.set, !S.settings[t.dataset.set]);
    if (t.dataset.key) {
      const k = t.dataset.key; if (k === sel && S.vpn.status !== 'idle') return;
      const was = S.vpn.status === 'connected'; sel = k; sigs['#list'] = ''; renderList();
      if (was) call('disconnect').then(() => call('connect', k)).catch(() => {});
    }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && mountKey === 'auth') submitAuth(); });
  $('#tbMin').onclick = () => psy.win.min(); $('#tbMax').onclick = () => psy.win.max(); $('#tbClose').onclick = () => psy.win.close();

  function onState(s) {
    const first = !S; S = s;
    if (first && S.lastGroup) sel = S.lastGroup;
    if (!S.groups.some(g => g.key === sel) && sel !== 'auto') sel = 'auto';
    mount(); patch();
  }
  psy.onState(onState);
  psy.onGoto((p) => { if (mountKey === 'shell') go(p); });
  psy.invoke('state').then(r => { if (r.ok) onState(r.data); });
})();
