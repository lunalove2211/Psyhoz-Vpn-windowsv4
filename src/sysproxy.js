// Системный прокси Windows (HKCU) + восстановление прежних настроек при отключении / падении.
const { execFile, execFileSync } = require('child_process');
const C = require('./consts');
const store = require('./store');

const REG = "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings";
const NOTIFY = `
Add-Type -Namespace W -Name N -MemberDefinition '[DllImport("wininet.dll")] public static extern bool InternetSetOption(IntPtr h, int o, IntPtr b, int l);'
[W.N]::InternetSetOption([IntPtr]::Zero, 39, [IntPtr]::Zero, 0) | Out-Null
[W.N]::InternetSetOption([IntPtr]::Zero, 37, [IntPtr]::Zero, 0) | Out-Null`;
const enc = (s) => Buffer.from(s, 'utf16le').toString('base64');
const args = (s) => ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', enc(s)];
const isWin = process.platform === 'win32';

function run(script) {
  return new Promise((res, rej) => execFile('powershell.exe', args(script), { windowsHide: true, timeout: 15000 }, (e, out) => (e ? rej(e) : res(out))));
}
const q = (v) => "'" + String(v ?? '').replace(/'/g, "''") + "'";

async function readCurrent() {
  const out = await run(`$p=Get-ItemProperty '${REG}'; @{e=[int]$p.ProxyEnable; s=[string]$p.ProxyServer; o=[string]$p.ProxyOverride; a=[string]$p.AutoConfigURL} | ConvertTo-Json -Compress`);
  return JSON.parse(out.trim());
}

async function enable() {
  if (!isWin) return;
  const cur = await readCurrent();
  const ours = cur.s === `127.0.0.1:${C.HTTP_PORT}`;
  // если прошлый запуск упал и прокси остался нашим — «прежними» считаем выключенный прокси
  if (!store.get('proxyDirty')) store.set('prevProxy', ours ? { e: 0, s: '', o: '', a: '' } : cur);
  store.set('proxyDirty', true);
  await run(`
Set-ItemProperty '${REG}' ProxyEnable 1
Set-ItemProperty '${REG}' ProxyServer ${q('127.0.0.1:' + C.HTTP_PORT)}
Set-ItemProperty '${REG}' ProxyOverride ${q('<local>;localhost;127.*;10.*;172.16.*;172.17.*;172.18.*;172.19.*;172.2*;172.30.*;172.31.*;192.168.*')}
Remove-ItemProperty '${REG}' AutoConfigURL -ErrorAction SilentlyContinue
${NOTIFY}`);
}

function restoreScript() {
  const p = store.get('prevProxy') || { e: 0, s: '', o: '', a: '' };
  return `
Set-ItemProperty '${REG}' ProxyEnable ${p.e ? 1 : 0}
${p.s ? `Set-ItemProperty '${REG}' ProxyServer ${q(p.s)}` : `Remove-ItemProperty '${REG}' ProxyServer -ErrorAction SilentlyContinue`}
${p.o ? `Set-ItemProperty '${REG}' ProxyOverride ${q(p.o)}` : `Remove-ItemProperty '${REG}' ProxyOverride -ErrorAction SilentlyContinue`}
${p.a ? `Set-ItemProperty '${REG}' AutoConfigURL ${q(p.a)}` : `Remove-ItemProperty '${REG}' AutoConfigURL -ErrorAction SilentlyContinue`}
${NOTIFY}`;
}
async function restore() {
  if (!isWin || !store.get('proxyDirty')) return;
  await run(restoreScript());
  store.set('proxyDirty', false);
}
/** Синхронный вариант — для выхода из приложения. */
function restoreSync() {
  if (!isWin || !store.get('proxyDirty')) return;
  try { execFileSync('powershell.exe', args(restoreScript()), { windowsHide: true, timeout: 10000 }); store.set('proxyDirty', false); } catch { /* пробуем при следующем запуске */ }
}
module.exports = { enable, restore, restoreSync };
