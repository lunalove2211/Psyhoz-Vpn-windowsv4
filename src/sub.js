// Разбор подписки 3x-ui: vless / vmess / trojan / shadowsocks / hysteria2 (порт Subscription.kt из Android-версии)
const crypto = require('crypto');

const b64d = (s) => {
  let x = String(s).trim().replace(/-/g, '+').replace(/_/g, '/');
  x += '='.repeat((4 - (x.length % 4)) % 4);
  return Buffer.from(x, 'base64').toString('utf8');
};
const dec = (s) => { try { return decodeURIComponent(s.replace(/\+/g, '%2B')); } catch { return s; } };

function parseQuery(s) {
  const m = {};
  for (const part of s.split('&')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    let v = part.slice(i + 1);
    try { v = decodeURIComponent(v); } catch { /* как есть */ }
    m[part.slice(0, i)] = v;
  }
  return m;
}

function splitLink(link) {
  const se = link.indexOf('://');
  if (se <= 0) throw new Error('bad link');
  const scheme = link.slice(0, se).toLowerCase();
  let rest = link.slice(se + 3), frag = '', q = {};
  const h = rest.indexOf('#');
  if (h >= 0) { frag = dec(rest.slice(h + 1)); rest = rest.slice(0, h); }
  const qi = rest.indexOf('?');
  if (qi >= 0) { q = parseQuery(rest.slice(qi + 1)); rest = rest.slice(0, qi); }
  const body = rest;
  const at = rest.lastIndexOf('@');
  const auth = at >= 0 ? rest.slice(0, at) : '';
  let hp = rest.slice(at + 1);
  const sl = hp.indexOf('/');
  if (sl >= 0) hp = hp.slice(0, sl);
  let host = hp, port = 0;
  if (hp.startsWith('[')) {
    const e = hp.indexOf(']');
    host = hp.slice(1, e);
    port = parseInt(hp.slice(e + 1).replace(/^:/, ''), 10) || 0;
  } else {
    const c = hp.lastIndexOf(':');
    if (c >= 0) { host = hp.slice(0, c); port = parseInt(hp.slice(c + 1), 10) || 0; }
  }
  const ci = auth.indexOf(':');
  const user = dec(ci >= 0 ? auth.slice(0, ci) : auth);
  const pass = ci >= 0 ? dec(auth.slice(ci + 1)) : null;
  return { scheme, user, pass, host, port, q, frag, body };
}

function stream(q, host, defSec = 'none') {
  let net = q.type || 'tcp';
  net = net === 'raw' ? 'tcp' : net === 'h2' ? 'http' : net;
  const sec = q.security || defSec;
  const s = { network: net, security: sec };
  const fp = q.fp || 'chrome';
  if (sec === 'tls') {
    s.tlsSettings = { serverName: q.sni || q.host || host, fingerprint: fp, allowInsecure: q.allowInsecure === '1' || q.allowInsecure === 'true' };
    if (q.alpn) s.tlsSettings.alpn = q.alpn.split(',');
  } else if (sec === 'reality') {
    s.realitySettings = { serverName: q.sni || '', fingerprint: fp, publicKey: q.pbk || '', shortId: q.sid || '', spiderX: q.spx || '' };
  }
  const path = q.path || '/', hh = q.host || '';
  if (net === 'ws') s.wsSettings = { path, headers: hh ? { Host: hh } : {} };
  else if (net === 'grpc') s.grpcSettings = { serviceName: q.serviceName || '', multiMode: q.mode === 'multi' };
  else if (net === 'httpupgrade') s.httpupgradeSettings = { path, host: hh };
  else if (net === 'xhttp') {
    const x = { path, host: hh, mode: q.mode || 'auto' };
    if (q.extra) { try { x.extra = JSON.parse(q.extra); } catch { /* пропускаем */ } }
    s.xhttpSettings = x;
  } else if (net === 'tcp' && q.headerType === 'http') {
    s.tcpSettings = { header: { type: 'http', request: { path: [path], headers: { Host: [hh] } } } };
  }
  return s;
}

const vless = (l) => ({ name: l.frag, host: l.host, port: l.port, ob: {
  protocol: 'vless',
  settings: { vnext: [{ address: l.host, port: l.port, users: [{ id: l.user, encryption: l.q.encryption || 'none', flow: l.q.flow || '' }] }] },
  streamSettings: stream(l.q, l.host) } });

const trojan = (l) => ({ name: l.frag, host: l.host, port: l.port, ob: {
  protocol: 'trojan', settings: { servers: [{ address: l.host, port: l.port, password: l.user }] },
  streamSettings: stream(l.q, l.host, 'tls') } });

function vmess(link) {
  const j = JSON.parse(b64d(link.slice(8)));
  const path = j.path || '/';
  const q = { type: j.net || 'tcp', security: j.tls === 'tls' ? 'tls' : 'none', sni: j.sni || '', host: j.host || '', path,
    alpn: j.alpn || '', fp: j.fp || '', serviceName: path, headerType: j.type || '' };
  return { name: j.ps || j.add, host: j.add, port: parseInt(j.port, 10), ob: {
    protocol: 'vmess',
    settings: { vnext: [{ address: j.add, port: parseInt(j.port, 10), users: [{ id: j.id, alterId: parseInt(j.aid || '0', 10), security: j.scy || 'auto' }] }] },
    streamSettings: stream(q, j.add) } };
}

function ss(l) {
  let method, pwd, host, port;
  if (l.body.includes('@')) {
    const ui = l.body.slice(0, l.body.lastIndexOf('@'));
    const cred = ui.includes(':') ? dec(ui) : b64d(dec(ui));
    method = cred.slice(0, cred.indexOf(':')); pwd = cred.slice(cred.indexOf(':') + 1);
    host = l.host; port = l.port;
  } else {
    const raw = b64d(dec(l.body));
    const cred = raw.slice(0, raw.lastIndexOf('@')), hp = raw.slice(raw.lastIndexOf('@') + 1);
    method = cred.slice(0, cred.indexOf(':')); pwd = cred.slice(cred.indexOf(':') + 1);
    host = hp.slice(0, hp.lastIndexOf(':')); port = parseInt(hp.slice(hp.lastIndexOf(':') + 1), 10);
  }
  return { name: l.frag, host, port, ob: { protocol: 'shadowsocks', settings: { servers: [{ address: host, port, method, password: pwd }] } } };
}

function hy2(l) {
  const auth = l.user + (l.pass != null ? ':' + l.pass : '');
  const port = l.port > 0 ? l.port : 443;
  const hs = { version: 2, auth };
  const hop = l.q.mport || l.q.ports;
  if (hop) hs.udphop = { port: hop, interval: 30 };
  const st = { network: 'hysteria', security: 'tls',
    tlsSettings: { serverName: l.q.sni || l.host, alpn: ['h3'], allowInsecure: l.q.insecure === '1' || l.q.insecure === 'true' },
    hysteriaSettings: hs };
  if (l.q.obfs === 'salamander') st.finalmask = { udp: [{ type: 'salamander', settings: { password: l.q['obfs-password'] || '' } }] };
  return { name: l.frag, host: l.host, port, ob: { protocol: 'hysteria', settings: { version: 2, address: l.host, port }, streamSettings: st } };
}

function parseLink(link) {
  try {
    const scheme = link.split('://')[0].toLowerCase();
    let p;
    if (scheme === 'vless') p = vless(splitLink(link));
    else if (scheme === 'trojan') p = trojan(splitLink(link));
    else if (scheme === 'vmess') p = vmess(link);
    else if (scheme === 'ss') p = ss(splitLink(link));
    else if (scheme === 'hysteria2' || scheme === 'hy2') p = hy2(splitLink(link.replace(/^hy2:\/\//, 'hysteria2://')));
    else return null;
    const proto = p.ob.protocol === 'hysteria' ? 'hysteria2' : p.ob.protocol;
    const id = crypto.createHash('sha1').update(link).digest('hex').slice(0, 12);
    return { id, name: p.name || p.host, host: p.host, port: p.port, proto, udp: proto === 'hysteria2', link, outbound: p.ob };
  } catch { return null; }
}

function protoLabel(s) {
  const st = s.outbound.streamSettings || {};
  switch (s.proto) {
    case 'vless': return st.security === 'reality' ? 'VLESS Reality' : st.network === 'xhttp' ? 'VLESS XHTTP' : st.security === 'tls' ? 'VLESS TLS' : 'VLESS';
    case 'vmess': return 'VMess';
    case 'trojan': return 'Trojan';
    case 'shadowsocks': return 'Shadowsocks';
    case 'hysteria2': return 'Hysteria2';
    default: return s.proto;
  }
}

const headerValue = (v) => { if (!v) return ''; if (v.startsWith('base64:')) { try { return b64d(v.slice(7)); } catch { return v; } } return v; };

/** Превращает ответ сервера подписки (тело + заголовки) в список ссылок и метаданные. */
function parseSubscription(bodyText, headers) {
  let text = String(bodyText).trim();
  if (!text.includes('://')) { try { text = b64d(text); } catch { throw new Error('Непонятный формат подписки'); } }
  const links = text.split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('#'));
  if (!links.some(l => parseLink(l))) throw new Error('В подписке нет поддерживаемых серверов');
  const info = {};
  for (const part of (headers.get('subscription-userinfo') || '').replace(/ /g, '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) { const n = Number(part.slice(i + 1)); if (!Number.isNaN(n)) info[part.slice(0, i)] = Math.trunc(n); }
  }
  return { links, info, title: headerValue(headers.get('profile-title')), announce: headerValue(headers.get('announce')) };
}

module.exports = { parseLink, protoLabel, parseSubscription };
