// electron/preload.ts
var import_electron = require("electron");
import_electron.contextBridge.exposeInMainWorld("electronAPI", {
  submitPR: (url) => import_electron.ipcRenderer.invoke("submit-pr", url),
  getJobs: () => import_electron.ipcRenderer.invoke("get-jobs"),
  hasToken: () => import_electron.ipcRenderer.invoke("has-token"),
  saveToken: (token) => import_electron.ipcRenderer.invoke("save-token", token),
  onJobsUpdated: (callback) => {
    import_electron.ipcRenderer.on("jobs-updated", () => callback());
  }
});
