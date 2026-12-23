// Скачивает xray.exe (Windows x64) из официального релиза XTLS/Xray-core в ./bin
// Версию можно зафиксировать: XRAY_VERSION=v25.12.8 npm run xray
const https = require('https'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const AdmZip = require('adm-zip');
const ver = process.env.XRAY_VERSION || 'v26.12.22';
const url = ver === 'latest'
  ? 'https://github.com/XTLS/Xray-core/releases/latest/download/Xray-windows-64.zip'
  : `https://github.com/XTLS/Xray-core/releases/download/${ver}/Xray-windows-64.zip`;
const out = path.join(__dirname, '..', 'bin');
fs.mkdirSync(out, { recursive: true });
if (fs.existsSync(path.join(out, 'xray.exe')) && !process.env.FORCE) { console.log('xray.exe уже есть'); process.exit(0); }

function get(u, n = 0) {
  return new Promise((res, rej) => {
    if (n > 6) return rej(new Error('слишком много редиректов'));
    https.get(u, { headers: { 'User-Agent': 'psyhoz-build' } }, r => {
      if ([301, 302, 303, 307, 308].includes(r.statusCode)) return res(get(new URL(r.headers.location, u).toString(), n + 1));
      if (r.statusCode !== 200) return rej(new Error('HTTP ' + r.statusCode + ' ' + u));
      const bufs = []; r.on('data', d => bufs.push(d)); r.on('end', () => res(Buffer.concat(bufs)));
    }).on('error', rej);
  });
}
(async () => {
  console.log('Скачиваю', url);
  const zip = await get(url);
  console.log('SHA-256 архива:', crypto.createHash('sha256').update(zip).digest('hex'));
  const z = new AdmZip(zip);
  const e = z.getEntry('xray.exe');
  if (!e) throw new Error('в архиве нет xray.exe');
  fs.writeFileSync(path.join(out, 'xray.exe'), e.getData());
  console.log('Готово: bin/xray.exe');
})().catch(e => { console.error(e); process.exit(1); });
