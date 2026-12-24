const {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  session,
} = require("electron");
const path = require("node:path"),
  fs = require("node:fs/promises");
const Library = require("./storage.cjs");
let win, lib;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    if (win) {
      win.restore();
      win.focus();
    }
  });
  app.whenReady().then(() => {
    lib = new Library(path.join(app.getPath("userData"), "versum.sqlite"));
    session.defaultSession.setPermissionRequestHandler((_, __, cb) =>
      cb(false),
    );
    session.defaultSession.webRequest.onBeforeRequest(
      { urls: ["http://*/*", "https://*/*"] },
      (_, cb) => cb({ cancel: true }),
    );
    ipcMain.on("store", (event, op, ...args) => {
      try {
        if (!["list", "get", "save", "history", "version"].includes(op))
          throw Error();
        event.returnValue = { result: lib[op](...args) };
      } catch (e) {
        event.returnValue = { error: String(e) };
      }
    });
    ipcMain.handle("open", async () => {
      const result = await dialog.showOpenDialog(win, {
        properties: ["openFile"],
        filters: [{ name: "Книги", extensions: ["versum", "json", "txt"] }],
      });
      if (result.canceled) return;
      const file = result.filePaths[0];
      return {
        plain: /\.txt$/i.test(file),
        title: path.parse(file).name,
        data: await fs.readFile(file, "utf8"),
      };
    });
    ipcMain.handle("export", async (_, name, ext, data) => {
      if (!["versum", "json", "txt", "pdf"].includes(ext)) throw Error();
      const r = await dialog.showSaveDialog(win, {
        defaultPath:
          name.replace(/[^\p{L}\p{N} _-]/gu, "_").slice(0, 100) + "." + ext,
        filters: [{ name: ext.toUpperCase(), extensions: [ext] }],
      });
      if (r.canceled) return false;
      const dest = r.filePath;
      if (!dest.toLowerCase().endsWith("." + ext))
        throw Error("Неверное расширение");
      const tmp = dest + "." + require("node:crypto").randomUUID() + ".tmp";
      await fs.writeFile(
        tmp,
        ext === "pdf"
          ? await win.webContents.printToPDF({
              pageSize: "A4",
              preferCSSPageSize: true,
            })
          : data,
        { flag: "wx" },
      );
      await fs.rename(tmp, dest);
      return true;
    });
    win = new BrowserWindow({
      width: 1340,
      height: 850,
      minWidth: 880,
      minHeight: 600,
      backgroundColor: "#fcfbf7",
      webPreferences: {
        preload: path.join(__dirname, "preload.cjs"),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    Menu.setApplicationMenu(
      process.platform === "darwin"
        ? Menu.buildFromTemplate([
            { role: "appMenu" },
            { role: "editMenu" },
            { role: "windowMenu" },
          ])
        : null,
    );
    win.loadFile(path.join(__dirname, "dist/index.html"));
  });
  app.on("window-all-closed", () => app.quit());
}
