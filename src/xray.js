const { app } = require('electron');
const { spawn } = require('child_process');
const net = require('net');
const fs = require('fs'), path = require('path');
const C = require('./consts');

const binPath = () => (app.isPackaged ? path.join(process.resourcesPath, 'bin', 'xray.exe') : path.join(__dirname, '..', 'bin', 'xray.exe'));

/** SOCKS5 (UDP) + HTTP на 127.0.0.1. Системный прокси Windows смотрит на HTTP-порт, само приложение — на SOCKS. */
function buildConfig(ob) {
  return {
    log: { loglevel: 'warning' },
    dns: { servers: ['1.1.1.1', '8.8.8.8'], queryStrategy: 'UseIPv4' },
    inbounds: [
      { tag: 'socks-in', listen: '127.0.0.1', port: C.SOCKS_PORT, protocol: 'socks', settings: { udp: true, auth: 'noauth' },
        sniffing: { enabled: true, destOverride: ['http', 'tls', 'quic'] } },
      { tag: 'http-in', listen: '127.0.0.1', port: C.HTTP_PORT, protocol: 'http', settings: {},
        sniffing: { enabled: true, destOverride: ['http', 'tls'] } },
    ],
    outbounds: [{ ...JSON.parse(JSON.stringify(ob)), tag: 'proxy' }, { tag: 'direct', protocol: 'freedom' }, { tag: 'block', protocol: 'blackhole' }],
    routing: { domainStrategy: 'AsIs', rules: [{ type: 'field', ip: ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '127.0.0.0/8', '169.254.0.0/16'], outboundTag: 'direct' }] },
  };
}

let proc = null, tailBuf = '';
const tail = () => tailBuf.split(/\r?\n/).filter(Boolean).slice(-6).join('\n');
const alive = () => !!proc && proc.exitCode === null && !proc.killed;

function portOpen(port, timeout = 300) {
  return new Promise((res) => {
    const s = net.connect({ host: '127.0.0.1', port, timeout });
    s.once('connect', () => { s.destroy(); res(true); });
    s.once('error', () => res(false));
    s.once('timeout', () => { s.destroy(); res(false); });
  });
}

async function start(ob) {
  await stop();
  const exe = binPath();
  if (!fs.existsSync(exe)) throw new Error('Не найден xray.exe (запусти npm run xray). Путь: ' + exe);
  if (await portOpen(C.SOCKS_PORT)) throw new Error(`Порт ${C.SOCKS_PORT} занят другой программой (возможно, ещё один VPN/прокси)`);
  const cfg = path.join(app.getPath('userData'), 'xray.json');
  fs.writeFileSync(cfg, JSON.stringify(buildConfig(ob)));
  tailBuf = '';
  proc = spawn(exe, ['run', '-c', cfg], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const add = (d) => { tailBuf = (tailBuf + d.toString()).slice(-4000); };
  proc.stdout.on('data', add); proc.stderr.on('data', add);
  const p = proc;
  p.once('exit', () => { if (proc === p) proc = null; });
  const t0 = Date.now();
  while (Date.now() - t0 < 8000) {
    if (!alive()) throw new Error('Xray не запустился:\n' + tail());
    if (await portOpen(C.SOCKS_PORT) && await portOpen(C.HTTP_PORT)) return;
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('Xray не открыл порт за 8 секунд\n' + tail());
}

function stop() {
  return new Promise((res) => {
    const p = proc; proc = null;
    if (!p || p.exitCode !== null) return res();
    const t = setTimeout(res, 2500);
    p.once('exit', () => { clearTimeout(t); res(); });
    try { p.kill(); } catch { clearTimeout(t); res(); }
  });
}
function killSync() { try { if (proc) proc.kill(); } catch { /* ignore */ } }

// ───── пинг ─────
function tcpPing(host, port, timeout = 1500) {
  return new Promise((res) => {
    const t0 = process.hrtime.bigint();
    const s = net.connect({ host, port, timeout });
    s.once('connect', () => { s.destroy(); res(Number((process.hrtime.bigint() - t0) / 1000000n)); });
    s.once('error', () => res(null));
    s.once('timeout', () => { s.destroy(); res(null); });
  });
}
/** Пинг всех серверов параллельно. UDP-серверы (Hysteria2) по TCP не пингуются -> null. */
async function pingAll(servers) {
  const out = {};
  await Promise.all(servers.map(async (s) => { out[s.id] = s.udp ? null : await tcpPing(s.host, s.port); }));
  return out;
}

/** GET через локальный SOCKS5 Xray: возвращает время до первого байта ответа (мс). */
function socksGet(port, host, p, timeout) {
  return new Promise((resolve, reject) => {
    const s = net.connect({ host: '127.0.0.1', port });
    let stage = 0, buf = Buffer.alloc(0), t0 = 0;
    const done = (err, v) => { clearTimeout(timer); s.destroy(); err ? reject(err) : resolve(v); };
    const timer = setTimeout(() => done(new Error('timeout')), timeout);
    s.once('error', done);
    s.on('connect', () => s.write(Buffer.from([5, 1, 0])));
    s.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      if (stage === 0 && buf.length >= 2) {
        if (buf[0] !== 5 || buf[1] !== 0) return done(new Error('socks auth'));
        buf = buf.slice(2); stage = 1;
        const h = Buffer.from(host);
        s.write(Buffer.concat([Buffer.from([5, 1, 0, 3, h.length]), h, Buffer.from([0, 80])]));
      }
      if (stage === 1 && buf.length >= 10) {
        if (buf[1] !== 0) return done(new Error('socks connect ' + buf[1]));
        buf = Buffer.alloc(0); stage = 2; t0 = Date.now();
        s.write(`GET ${p} HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\nUser-Agent: ${C.UA}\r\n\r\n`);
      } else if (stage === 2 && buf.length >= 12) {
        const m = /^HTTP\/1\.[01] (\d{3})/.exec(buf.toString('latin1'));
        if (!m) return done(new Error('bad reply'));
        const code = +m[1];
        return code >= 200 && code < 400 ? done(null, Date.now() - t0) : done(new Error('http ' + code));
      }
    });
  });
}
/** «VPN Latency»: несколько независимых хостов одновременно, берём первый ответивший. */
const vpnLatency = (timeout = 3000) => Promise.any(C.PING_TARGETS.map(([h, p]) => socksGet(C.SOCKS_PORT, h, p, timeout)));

module.exports = { start, stop, killSync, alive, tail, pingAll, tcpPing, vpnLatency };
