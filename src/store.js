const { app, safeStorage } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
let file, data = {};
function load() {
  file = path.join(app.getPath('userData'), 'state.json');
  try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { data = {}; }
  if (!data.hwid) { data.hwid = crypto.randomUUID(); save(); }
  data.settings = Object.assign({ autoconnect: false, autostart: false, autoupdate: true, notifications: true }, data.settings || {});
}
function save() { try { fs.writeFileSync(file + '.tmp', JSON.stringify(data)); fs.renameSync(file + '.tmp', file); } catch (e) { console.error('store', e); } }
const get = (k, d) => (data[k] === undefined ? d : data[k]);
const set = (k, v) => { data[k] = v; save(); };
function setToken(t) {
  if (!t) { delete data.token; return save(); }
  data.token = safeStorage.isEncryptionAvailable() ? 'enc:' + safeStorage.encryptString(t).toString('base64') : 'raw:' + t;
  save();
}
function getToken() {
  const t = data.token || '';
  try { if (t.startsWith('enc:')) return safeStorage.decryptString(Buffer.from(t.slice(4), 'base64')); } catch { return ''; }
  return t.startsWith('raw:') ? t.slice(4) : '';
}
function clearAccount() {
  for (const k of ['token', 'email', 'plan', 'subUrl', 'links', 'subInfo', 'lastMsg', 'inbox', 'status', 'banReason', 'updatedAt', 'lastGroup']) delete data[k];
  save();
}
const settings = () => data.settings;
const setSetting = (k, v) => { data.settings[k] = v; save(); };
module.exports = { load, get, set, setToken, getToken, clearAccount, settings, setSetting };
