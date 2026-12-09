import type { ButtonName } from '../types/game';

const KEY_MAP: Record<string, ButtonName> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  KeyZ: 'a',
  Enter: 'a',
  Space: 'a',
  KeyX: 'b',
  Escape: 'b',
  Backspace: 'b',
  KeyM: 'start',
  ShiftLeft: 'start',
  ShiftRight: 'start',
};

export class InputManager {
  private held = new Set<ButtonName>();
  private pressedQueue = new Set<ButtonName>();

  constructor() {
    this.bindKeyboard();
    this.bindVirtualButtons();
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      const btn = KEY_MAP[e.code];
      if (!btn) return;
      e.preventDefault();
      if (!this.held.has(btn)) {
        this.pressedQueue.add(btn);
      }
      this.held.add(btn);
    });

    window.addEventListener('keyup', (e) => {
      const btn = KEY_MAP[e.code];
      if (!btn) return;
      e.preventDefault();
      this.held.delete(btn);
    });

    window.addEventListener('blur', () => {
      this.held.clear();
      this.pressedQueue.clear();
    });
  }

  private bindVirtualButtons(): void {
    const buttons = document.querySelectorAll<HTMLElement>('[data-btn]');
    buttons.forEach((el) => {
      const btn = el.dataset.btn as ButtonName | undefined;
      if (!btn) return;

      const press = (e: Event) => {
        e.preventDefault();
        el.classList.add('active');
        if (!this.held.has(btn)) {
          this.pressedQueue.add(btn);
        }
        this.held.add(btn);
      };

      const release = (e: Event) => {
        e.preventDefault();
        el.classList.remove('active');
        this.held.delete(btn);
      };

      el.addEventListener('pointerdown', press);
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('pointerleave', release);
    });
  }

  public isHeld(btn: ButtonName): boolean {
    return this.held.has(btn);
  }

  public consumePress(btn: ButtonName): boolean {
    if (this.pressedQueue.has(btn)) {
      this.pressedQueue.delete(btn);
      return true;
    }
    return false;
  }

  public clearFrame(): void {
    this.pressedQueue.clear();
  }
}
