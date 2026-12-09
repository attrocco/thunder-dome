/* Thunder Dome desktop: expose the native host API (files, menus, downloads) to the studio page */
(function () {
  var N = window.tdNative; if (!N) return;
  var root = document.documentElement; root.classList.add('td-native');
  N.platform().then(function (p) { root.classList.add(p === 'darwin' ? 'td-mac' : 'td-win'); });
  var desk = {
    install: { state: function () { return Promise.resolve('unavailable'); } },
    permissions: { state: function () { return Promise.resolve('granted'); }, request: function () { return Promise.resolve({ 'full-access': 'granted' }); } },
    fs: N.fs,
    os: { platform: N.platform },
    Menu: { setApplicationMenu: function (t) { return N.setMenu(t || []); } },
    app: { dock: { setIcon: function () { return Promise.resolve({ written: false }); } } }
  };
  var downloads = { save: async function (o) { var d = o.data, bytes;
    if (typeof d === 'string') bytes = new TextEncoder().encode(d); else if (d instanceof Blob) bytes = new Uint8Array(await d.arrayBuffer()); else bytes = new Uint8Array(d);
    var r = await N.saveExport(o.filename, bytes); if (r && r.declined) { var e = new Error('declined'); e.code = 'declined'; throw e; } return r; } };
  window.tdHost = { use: function (n) { return Promise.resolve(n === 'desktop' ? desk : n === 'downloads' ? downloads : null); } };
})();
