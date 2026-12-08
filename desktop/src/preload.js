const { contextBridge, ipcRenderer } = require('electron');
const call = async (op, a, b, c) => { const r = await ipcRenderer.invoke('fs', op, a, b, c); if (r.err) throw new Error(r.err); return r.ok; };
let menuCbs = {}, openCb = null, queued = [], closeCb = null, errCb = null;
ipcRenderer.on('confirm-close', async () => { ipcRenderer.invoke('close-ack'); let ok = true; try { if (closeCb) ok = !!(await closeCb()); } catch (x) { ok = true; } ipcRenderer.invoke('close-answer', ok); });
ipcRenderer.on('app-error', (e, m) => { if (errCb) errCb(m); });
ipcRenderer.on('menu-click', (e, id) => { const f = menuCbs[id]; if (f) f(); });
ipcRenderer.on('open-path', (e, p) => { if (openCb) openCb(p); else queued.push(p); });
contextBridge.exposeInMainWorld('tdNative', {
  fs: { readFile: (p, enc) => call('readFile', p, enc || 'utf8'), writeFile: (p, d, enc) => call('writeFile', p, d, enc), readdir: p => call('readdir', p), exists: p => call('exists', p), mkdir: (p, o) => call('mkdir', p, o), realpath: p => call('realpath', p), stat: p => call('stat', p) },
  dialog: (mode, suggest, current) => ipcRenderer.invoke('file-dialog', mode, suggest, current),
  setDirty: d => ipcRenderer.invoke('set-dirty', d),
  onOpenPath: cb => { openCb = cb; queued.splice(0).forEach(p => cb(p)); },
  setMenu: tpl => { menuCbs = {}; let n = 0; const strip = items => (items || []).map(i => { const o = Object.assign({}, i); delete o.click; if (typeof i.click === 'function') { o.cbid = n; menuCbs[n++] = i.click; } if (i.submenu) o.submenu = strip(i.submenu); return o; }); return ipcRenderer.invoke('set-menu', strip(tpl)); },
  saveExport: (name, bytes) => ipcRenderer.invoke('save-export', name, bytes),
  onCloseRequest: cb => { closeCb = cb; },
  onAppError: cb => { errCb = cb; },
  platform: () => ipcRenderer.invoke('platform')
});
