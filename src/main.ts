import './style.css';
import { KansaiCrystalGame } from './engine/game';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
if (!canvas) {
  throw new Error('Missing #game-canvas element');
}

const game = new KansaiCrystalGame(canvas);
game.start();

const muteBtn = document.getElementById('btn-mute');
if (muteBtn) {
  muteBtn.addEventListener('click', () => {
    const muted = game.audio.toggleMute();
    muteBtn.textContent = muted ? '🔇 靜音' : '🔊 音效';
  });
}
