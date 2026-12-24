const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("disk", {
  store: (...args) => {
    const r = ipcRenderer.sendSync("store", ...args);
    if (r.error) throw Error(r.error);
    return r.result;
  },
  open: () => ipcRenderer.invoke("open"),
  export: (...args) => ipcRenderer.invoke("export", ...args),
});
