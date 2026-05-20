const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("aurora", {
  aiStatus: () => ipcRenderer.invoke("ai:status"),
  connectAi: (apiKey) => ipcRenderer.invoke("ai:connect", apiKey),
  disconnectAi: () => ipcRenderer.invoke("ai:disconnect"),
  askAi: (payload) => ipcRenderer.invoke("ai:ask", payload),
  openChatGpt: () => ipcRenderer.invoke("chatgpt:open")
});
