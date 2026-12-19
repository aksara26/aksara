// Konfigurasi AI. Disimpan di localStorage (browser) atau file config (Electron).

const KUNCI_AI = "aksara-ai-config";

export const AI_CONFIG_AWAL = Object.freeze({
  enabled: false,
  provider: "openai", // "openai" | "anthropic" | "ollama" | "custom"
  apiKey: "",
  baseUrl: "",
  model: "gpt-4o-mini",
  temperature: 0.2,
  maxTokens: 4096,
  systemPrompt: "Kamu adalah asisten coding yang membantu menulis, mereview, dan memperbaiki kode.",
  contextFiles: 3, // jumlah file konteks yang dikirim
  autoComplete: false, // auto-complete inline
});

function validasiConfig(cfg) {
  if (!cfg || typeof cfg !== "object") return false;
  const provider = cfg.provider;
  const validProviders = ["openai", "anthropic", "ollama", "custom"];
  if (provider && !validProviders.includes(provider)) return false;
  if (typeof cfg.enabled !== "boolean") return false;
  if (typeof cfg.temperature !== "number" || cfg.temperature < 0 || cfg.temperature > 2) return false;
  if (typeof cfg.maxTokens !== "number" || cfg.maxTokens < 1 || cfg.maxTokens > 128000) return false;
  if (typeof cfg.contextFiles !== "number" || cfg.contextFiles < 0 || cfg.contextFiles > 10) return false;
  return true;
}

export function bacaAiConfig() {
  try {
    const mentah = localStorage.getItem(KUNCI_AI);
    const data = mentah ? JSON.parse(mentah) : {};
    if (validasiConfig(data)) {
      return { ...AI_CONFIG_AWAL, ...data };
    }
  } catch {
    // abaikan
  }
  return { ...AI_CONFIG_AWAL };
}

export function simpanAiConfig(data) {
  const bersih = { ...AI_CONFIG_AWAL, ...data };
  if (!validasiConfig(bersih)) {
    throw new Error("Konfigurasi AI tidak valid");
  }
  try {
    localStorage.setItem(KUNCI_AI, JSON.stringify(bersih));
  } catch {
    // localStorage diblokir
  }
  return bersih;
}

export function resetAiConfig() {
  try {
    localStorage.removeItem(KUNCI_AI);
  } catch {
    // abaikan
  }
  return { ...AI_CONFIG_AWAL };
}

export function eksporAiConfigKeFile() {
  const config = bacaAiConfig();
  // Jangan ekspor apiKey untuk keamanan
  const { apiKey, ...safeConfig } = config;
  const data = JSON.stringify(safeConfig, null, 2);
  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "aksara-ai-config.json";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function imporAiConfigDariFile(file) {
  const text = await file.text();
  const data = JSON.parse(text);
  if (!validasiConfig(data)) throw new Error("Format konfigurasi AI tidak valid");
  // apiKey tidak diimpor dari file, harus diisi manual
  simpanAiConfig(data);
}