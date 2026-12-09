import './style.css';
import { KansaiTravelGame } from './engine/game';
import {
  DEFAULT_GEMINI_MODEL,
  isGeminiConfigured,
  loadGeminiConfig,
  saveGeminiConfig,
} from './engine/geminiAdvisor';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
if (!canvas) {
  throw new Error('Missing #game-canvas element');
}

const modal = document.getElementById('itinerary-modal');
const outputEl = document.getElementById('itinerary-output') as HTMLTextAreaElement | null;
const closeBtn = document.getElementById('btn-close-modal');
const copyBtn = document.getElementById('btn-copy-itinerary');
const downloadBtn = document.getElementById('btn-download-itinerary');

const geminiModal = document.getElementById('gemini-modal');
const geminiSettingsBtn = document.getElementById('btn-gemini-settings');
const closeGeminiBtn = document.getElementById('btn-close-gemini');
const saveGeminiBtn = document.getElementById('btn-save-gemini');
const clearGeminiBtn = document.getElementById('btn-clear-gemini');
const apiKeyInput = document.getElementById('gemini-api-key') as HTMLInputElement | null;
const modelSelect = document.getElementById('gemini-model') as HTMLSelectElement | null;
const proxyUrlInput = document.getElementById('gemini-proxy-url') as HTMLInputElement | null;

function refreshGeminiBadge(): void {
  if (!geminiSettingsBtn) return;
  const active = isGeminiConfigured(loadGeminiConfig());
  geminiSettingsBtn.textContent = active ? '✦ Gemini 已啟用' : '⚙️ Gemini';
  geminiSettingsBtn.classList.toggle('pill-accent', active);
}

function openItineraryModal(markdown: string): void {
  if (!modal || !outputEl) return;
  outputEl.value = markdown;
  modal.classList.remove('hidden');
}

const game = new KansaiTravelGame(canvas, openItineraryModal);
game.start();
refreshGeminiBadge();

const advisorBtn = document.getElementById('btn-advisor');
if (advisorBtn) {
  advisorBtn.addEventListener('click', () => {
    advisorBtn.blur();
    game.openAdvisor();
  });
}

const exportBtn = document.getElementById('btn-export');
if (exportBtn) {
  exportBtn.addEventListener('click', () => {
    exportBtn.blur();
    game.triggerExportItinerary();
  });
}

const muteBtn = document.getElementById('btn-mute');
if (muteBtn) {
  muteBtn.addEventListener('click', () => {
    muteBtn.blur();
    const muted = game.audio.toggleMute();
    muteBtn.textContent = muted ? '🔇 靜音' : '🔊 音效';
  });
}

geminiSettingsBtn?.addEventListener('click', () => {
  const cfg = loadGeminiConfig();
  if (apiKeyInput) apiKeyInput.value = cfg.apiKey;
  if (modelSelect) modelSelect.value = cfg.model || DEFAULT_GEMINI_MODEL;
  if (proxyUrlInput) proxyUrlInput.value = cfg.proxyUrl;
  geminiModal?.classList.remove('hidden');
});

closeGeminiBtn?.addEventListener('click', () => {
  geminiModal?.classList.add('hidden');
});

geminiModal?.addEventListener('click', (e) => {
  if (e.target === geminiModal) {
    geminiModal.classList.add('hidden');
  }
});

saveGeminiBtn?.addEventListener('click', () => {
  saveGeminiConfig({
    apiKey: apiKeyInput?.value ?? '',
    model: modelSelect?.value ?? DEFAULT_GEMINI_MODEL,
    proxyUrl: proxyUrlInput?.value ?? '',
  });
  refreshGeminiBadge();
  geminiModal?.classList.add('hidden');
});

clearGeminiBtn?.addEventListener('click', () => {
  saveGeminiConfig({ apiKey: '', model: DEFAULT_GEMINI_MODEL, proxyUrl: '' });
  if (apiKeyInput) apiKeyInput.value = '';
  if (proxyUrlInput) proxyUrlInput.value = '';
  refreshGeminiBadge();
  geminiModal?.classList.add('hidden');
});

closeBtn?.addEventListener('click', () => {
  modal?.classList.add('hidden');
});

modal?.addEventListener('click', (e) => {
  if (e.target === modal) {
    modal.classList.add('hidden');
  }
});

copyBtn?.addEventListener('click', async () => {
  if (!outputEl) return;
  try {
    await navigator.clipboard.writeText(outputEl.value);
    copyBtn.textContent = '✅ 已複製！';
    setTimeout(() => {
      copyBtn.textContent = '📄 一鍵複製';
    }, 1500);
  } catch {
    outputEl.select();
    document.execCommand('copy');
  }
});

downloadBtn?.addEventListener('click', () => {
  if (!outputEl) return;
  const blob = new Blob([outputEl.value], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'kansai-3d2n-itinerary.md';
  a.click();
  URL.revokeObjectURL(url);
});
