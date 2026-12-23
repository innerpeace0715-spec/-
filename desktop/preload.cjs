const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('haruDesktop', {
  call: async (name, ...args) => { const r = await ipcRenderer.invoke('call', name, args); if (r.error !== undefined) throw new Error(r.error); return r.value; },
  on: cb => { ipcRenderer.on('ev', (_, t, d) => cb(t, d)); },
});
