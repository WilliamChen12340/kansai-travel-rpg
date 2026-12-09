import './style.css';
import { KansaiTravelGame } from './engine/game';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
if (!canvas) {
  throw new Error('Missing #game-canvas element');
}

const modal = document.getElementById('itinerary-modal');
const outputEl = document.getElementById('itinerary-output') as HTMLTextAreaElement | null;
const closeBtn = document.getElementById('btn-close-modal');
const copyBtn = document.getElementById('btn-copy-itinerary');
const downloadBtn = document.getElementById('btn-download-itinerary');

function openItineraryModal(markdown: string): void {
  if (!modal || !outputEl) return;
  outputEl.value = markdown;
  modal.classList.remove('hidden');
}

const game = new KansaiTravelGame(canvas, openItineraryModal);
game.start();

const advisorBtn = document.getElementById('btn-advisor');
if (advisorBtn) {
  advisorBtn.addEventListener('click', () => {
    game.openAdvisor();
  });
}

const exportBtn = document.getElementById('btn-export');
if (exportBtn) {
  exportBtn.addEventListener('click', () => {
    game.triggerExportItinerary();
  });
}

const muteBtn = document.getElementById('btn-mute');
if (muteBtn) {
  muteBtn.addEventListener('click', () => {
    const muted = game.audio.toggleMute();
    muteBtn.textContent = muted ? '🔇 靜音' : '🔊 音效';
  });
}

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
