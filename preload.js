const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('psy', {
  invoke: (name, ...args) => ipcRenderer.invoke('app:' + name, ...args),
  onState: (cb) => ipcRenderer.on('state', (_e, s) => cb(s)),
  onGoto: (cb) => ipcRenderer.on('goto', (_e, p) => cb(p)),
  onMaximized: (cb) => ipcRenderer.on('maximized', (_e, v) => cb(v)),
  win: { min: () => ipcRenderer.send('win:min'), max: () => ipcRenderer.send('win:max'), close: () => ipcRenderer.send('win:close') },
});
