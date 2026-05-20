const { app, BrowserWindow, ipcMain, safeStorage, shell } = require("electron");
const fs = require("fs");
const path = require("path");

const AI_MODEL = "gpt-5.2";
const OPENAI_RESPONSES_URL = "https://api.openai.com/v1/responses";

function secureStorePath() {
  return path.join(app.getPath("userData"), "aurora-secure-store.json");
}

function readSecureStore() {
  try {
    return JSON.parse(fs.readFileSync(secureStorePath(), "utf8"));
  } catch {
    return {};
  }
}

function writeSecureStore(store) {
  fs.mkdirSync(path.dirname(secureStorePath()), { recursive: true });
  fs.writeFileSync(secureStorePath(), JSON.stringify(store, null, 2));
}

function getApiKey() {
  const store = readSecureStore();
  if (!store.openaiKey) return "";
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("Secure credential storage is unavailable on this device.");
  }
  return safeStorage.decryptString(Buffer.from(store.openaiKey, "base64"));
}

function setApiKey(apiKey) {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error("Secure credential storage is unavailable on this device.");
  }
  const encrypted = safeStorage.encryptString(apiKey);
  writeSecureStore({
    ...readSecureStore(),
    openaiKey: encrypted.toString("base64"),
    connectedAt: new Date().toISOString()
  });
}

function clearApiKey() {
  const store = readSecureStore();
  delete store.openaiKey;
  delete store.connectedAt;
  writeSecureStore(store);
}

function extractOutputText(data) {
  if (typeof data.output_text === "string" && data.output_text.trim()) {
    return data.output_text.trim();
  }
  const parts = [];
  for (const item of data.output || []) {
    for (const content of item.content || []) {
      if (content.type === "output_text" && content.text) {
        parts.push(content.text);
      }
    }
  }
  return parts.join("\n").trim() || "I could not read a response from the AI service.";
}

async function askOpenAI({ prompt, context }) {
  const apiKey = getApiKey();
  if (!apiKey) {
    return { ok: false, needsConnection: true, message: "Connect your OpenAI API key before using real AI responses." };
  }

  const response = await fetch(OPENAI_RESPONSES_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: AI_MODEL,
      max_output_tokens: 850,
      instructions:
        "You are Aurora, a helpful AI assistant inside a premium desktop workspace. Answer naturally and clearly. When the user asks for calculations, formulas, graph analysis, engineering, study help, or productivity work, provide useful step-by-step support.",
      input: `Workspace context: ${JSON.stringify(context || {})}\n\nUser request: ${prompt}`
    })
  });

  if (!response.ok) {
    const detail = await response.text();
    return { ok: false, message: `OpenAI request failed (${response.status}). ${detail.slice(0, 220)}` };
  }

  const data = await response.json();
  return { ok: true, message: extractOutputText(data) };
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1366,
    height: 820,
    minWidth: 1120,
    minHeight: 680,
    backgroundColor: "#fff7fb",
    title: "Aurora Calculator",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "preload.js")
    }
  });

  win.loadFile(path.join(__dirname, "src", "index.html"));
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

ipcMain.handle("ai:status", () => {
  const store = readSecureStore();
  return {
    connected: Boolean(store.openaiKey),
    connectedAt: store.connectedAt || null,
    encryptionAvailable: safeStorage.isEncryptionAvailable(),
    model: AI_MODEL
  };
});

ipcMain.handle("ai:connect", async (_event, apiKey) => {
  const key = String(apiKey || "").trim();
  if (!/^sk-[A-Za-z0-9_\-]{20,}$/.test(key)) {
    return { ok: false, message: "Enter a valid OpenAI API key that starts with sk-." };
  }
  setApiKey(key);
  return { ok: true, status: { connected: true, connectedAt: new Date().toISOString(), model: AI_MODEL } };
});

ipcMain.handle("ai:disconnect", async () => {
  clearApiKey();
  return { ok: true };
});

ipcMain.handle("ai:ask", async (_event, payload) => {
  try {
    return await askOpenAI(payload || {});
  } catch (error) {
    return { ok: false, message: error.message || "AI request failed." };
  }
});

ipcMain.handle("chatgpt:open", async () => {
  await shell.openExternal("https://chatgpt.com/");
  return { ok: true };
});
