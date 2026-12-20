// Автообновление: скачиваем установщик по ссылке из админки, проверяем SHA-256, тихо ставим и перезапускаем.
const { app } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');
const C = require('./consts');
const http = require('./http');

function checkUrl(u) {
  let x; try { x = new URL(u); } catch { throw new Error('Некорректная ссылка на обновление'); }
  const h = x.hostname.toLowerCase();
  if (x.protocol !== 'https:') throw new Error('Обновление принимается только по https');
  if (h !== C.UPDATE_HOST_SUFFIX && !h.endsWith('.' + C.UPDATE_HOST_SUFFIX)) throw new Error('Ссылка на обновление ведёт не на наш домен');
  if (!/\.exe$/i.test(x.pathname)) throw new Error('Ссылка на обновление должна вести на .exe');
  return x.toString();
}

/** onProgress(0..1). Возвращает путь к скачанному и проверенному установщику. */
async function download(cfg, onProgress) {
  const url = checkUrl(cfg.download_url || cfg.apk_url);
  const want = (cfg.download_sha256 || '').toLowerCase();
  const dir = path.join(app.getPath('temp'), 'psyhoz-update');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `PsyhozVPN-Setup-${cfg.latest_version_name || 'new'}.exe`);
  const r = await http.fetchT(url, { headers: { 'User-Agent': C.UA } }, 60000);
  if (!r.ok || !r.body) throw new Error('Сервер обновления ответил: ' + r.status);
  const total = Number(r.headers.get('content-length')) || 0;
  let got = 0;
  const hash = crypto.createHash('sha256');
  const src = Readable.fromWeb(r.body);
  src.on('data', (d) => { got += d.length; hash.update(d); if (total) onProgress(Math.min(1, got / total)); });
  await pipeline(src, fs.createWriteStream(file));
  const have = hash.digest('hex');
  if (want && have !== want) { try { fs.unlinkSync(file); } catch { /* ignore */ } throw new Error('Контрольная сумма не совпала — файл повреждён или подменён. Обновление отменено.'); }
  if (got < 1_000_000) { try { fs.unlinkSync(file); } catch { /* ignore */ } throw new Error('Скачанный файл слишком мал для установщика'); }
  onProgress(1);
  return { file, verified: !!want };
}

/** Запускает установщик (тихо, per-user, с автозапуском после установки) и закрывает приложение. */
function install(file) {
  // через cmd /c start — Windows сам покажет окно UAC (установщик теперь per-machine)
  spawn('cmd.exe', ['/c', 'start', '""', `"${file}"`, '/S', '--force-run'], { detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true }).unref();
}
module.exports = { download, install, checkUrl };
