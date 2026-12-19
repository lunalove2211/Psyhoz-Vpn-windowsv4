const { app, BrowserWindow, ipcMain, shell, session } = require('electron');
const path = require('path');

if (!app.requestSingleInstanceLock()) { app.quit(); }
let win = null, core = null;
process.on('uncaughtException', (e) => { console.error('uncaughtException:', e); });
process.on('unhandledRejection', (e) => { console.error('unhandledRejection:', e); });

function createWindow() {
  win = new BrowserWindow({
    width: 1240, height: 780, minWidth: 1020, minHeight: 660, frame: false, backgroundColor: '#07060f', show: false,
    title: 'PSYHOZ VPN', icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  // внешние ссылки — только в браузере, свои страницы не навигируются
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  core.attach(win);
  win.on('maximize', () => win.webContents.send('maximized', true));
  win.on('unmaximize', () => win.webContents.send('maximized', false));
}

const wrap = (fn) => async (_e, ...a) => {
  try { return { ok: true, data: await fn(...a) }; }
  catch (e) { return { ok: false, error: { message: e.message || String(e), kind: e.kind || null, reason: e.reason || null, code: e.code || 0 } }; }
};

app.whenReady().then(async () => {
  core = require('./src/core');
  session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false));
  const H = {
    state: () => core.view(),
    login: (e, p) => core.login(e, p), register: (e, p) => core.register(e, p), logout: () => core.logout(),
    connect: (key) => core.connect(key), disconnect: () => core.disconnect(false),
    refresh: async () => { await core.sync(); await core.refreshSubscription(true); return core.view(); },
    ping: () => core.pingServers(), trial: () => core.startTrial(),
    plans: () => core.api.plans(), payCancel: () => core.payCancel(), pay: (d, m) => core.payCreate(d, m), payCheck: () => core.payCheck(),
    changePassword: (o, n) => core.api.changePassword(o, n),
    setSetting: (k, v) => core.setSetting(k, v), markRead: () => core.markRead(),
    update: () => core.startUpdate(),
    open: (url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); },
  };
  for (const [k, f] of Object.entries(H)) ipcMain.handle('app:' + k, wrap(f));
  ipcMain.on('win:min', () => win && win.minimize());
  ipcMain.on('win:max', () => win && (win.isMaximized() ? win.unmaximize() : win.maximize()));
  ipcMain.on('win:close', () => win && win.close());
  await core.boot();
  createWindow();
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => { if (core) core.shutdown(); });
process.on('exit', () => { if (core) core.shutdown(); });
