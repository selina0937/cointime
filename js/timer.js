/**
 * 專注鑄幣倒數計時器（以系統時間戳計算，手機鎖屏或切頁後依然精準）
 * 並內建柔和 Web Audio 鈴聲提醒（無需外部音檔）
 */

export class FocusTimer {
  constructor({ onTick, onFinish }) {
    this.onTick = onTick;
    this.onFinish = onFinish;
    this.endTimestamp = 0;
    this.remainingSeconds = 0;
    this.totalSeconds = 0;
    this.running = false;
    this.intervalId = null;
  }

  start(durationSeconds) {
    this.totalSeconds = durationSeconds;
    this.remainingSeconds = durationSeconds;
    this.endTimestamp = Date.now() + durationSeconds * 1000;
    this.running = true;
    this._startLoop();
  }

  extend(extraSeconds) {
    this.totalSeconds += extraSeconds;
    this.remainingSeconds = extraSeconds;
    this.endTimestamp = Date.now() + extraSeconds * 1000;
    this.running = true;
    this._startLoop();
  }

  pause() {
    if (!this.running) return;
    this._syncRemaining();
    this.running = false;
    clearInterval(this.intervalId);
    this.intervalId = null;
  }

  resume() {
    if (this.running || this.remainingSeconds <= 0) return;
    this.endTimestamp = Date.now() + this.remainingSeconds * 1000;
    this.running = true;
    this._startLoop();
  }

  stop() {
    this.running = false;
    clearInterval(this.intervalId);
    this.intervalId = null;
  }

  _syncRemaining() {
    const diff = Math.ceil((this.endTimestamp - Date.now()) / 1000);
    this.remainingSeconds = Math.max(0, diff);
  }

  _startLoop() {
    clearInterval(this.intervalId);
    if (this.onTick) this.onTick(this.remainingSeconds, this.totalSeconds);
    this.intervalId = setInterval(() => {
      if (!this.running) return;
      this._syncRemaining();
      if (this.onTick) this.onTick(this.remainingSeconds, this.totalSeconds);
      if (this.remainingSeconds <= 0) {
        this.stop();
        playGentleChime();
        if (this.onFinish) this.onFinish();
      }
    }, 300);
  }
}

export function formatClock(totalSeconds) {
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const s = String(totalSeconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 柔和和弦
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.85);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.9);
    });
  } catch {
    // 靜音環境忽略錯誤
  }
}
