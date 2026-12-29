import { Injectable, effect, inject, signal } from '@angular/core';
import { SettingsService } from './settings.service';

/**
 * All audio is synthesised with Web Audio — no sound files.
 *  - sweep ping: soft sonar "ping" each time the radar beam passes north
 *  - blips: one tick per aircraft as the beam crosses it, panned left/right by bearing,
 *           pitched by altitude (low = deeper), quieter when far away
 *  - ambience: very low filtered "scope room" hum
 *  - chimes: alert sounds for notifications
 * Browsers only allow audio after a user gesture, so the context is created on the first click.
 */
@Injectable({ providedIn: 'root' })
export class SoundService {
  private cfg = inject(SettingsService);
  private ctx?: AudioContext;
  private master?: GainNode;
  private space?: GainNode;
  private ambience?: { src: AudioBufferSourceNode; gain: GainNode; lfo: OscillatorNode };
  readonly ready = signal(false);

  constructor() {
    // apply volume / ambience changes live
    effect(() => {
      const s = this.cfg.settings();
      if (!this.ready()) return;
      this.master!.gain.setTargetAtTime(s.volume, this.ctx!.currentTime, 0.05);
      if (s.ambience && s.radarSound) this.startAmbience();
      else this.stopAmbience();
    });
    // first interaction anywhere unlocks audio if the user had sound switched on last time
    const unlock = () => {
      const s = this.cfg.settings();
      if (s.radarSound || s.notifySound) this.unlock();
    };
    document.addEventListener('pointerdown', unlock, { once: true, capture: true });
    document.addEventListener('keydown', unlock, { once: true, capture: true });
  }

  /** Must be called from a user gesture. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as any).webkitAudioContext;
      if (!AC) return;
      const ctx: AudioContext = new AC();
      const master = ctx.createGain();
      master.gain.value = this.cfg.settings().volume;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 4;
      master.connect(comp).connect(ctx.destination);

      // "space": a short filtered echo that gives blips a sonar tail
      const space = ctx.createGain();
      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0.19;
      const fb = ctx.createGain();
      fb.gain.value = 0.32;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2200;
      space.connect(delay).connect(lp).connect(fb).connect(delay);
      lp.connect(master);
      space.connect(master);

      this.ctx = ctx;
      this.master = master;
      this.space = space;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.ready.set(true);
  }

  private get live() {
    return !!this.ctx && this.ctx.state === 'running' && this.cfg.settings().volume > 0;
  }

  sweepPing() {
    if (!this.live || !this.cfg.settings().radarSound) return;
    const ctx = this.ctx!, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(1480, t);
    o.frequency.exponentialRampToValueAtTime(1380, t + 0.9);
    env(g, t, 0.006, 0.05, 1.1);
    o.connect(g).connect(this.space!);
    o.start(t);
    o.stop(t + 1.2);
  }

  /**
   * @param bearing degrees, used for stereo placement
   * @param altFt   altitude → pitch
   * @param near    0 (edge of range) .. 1 (overhead) → loudness
   */
  blip(bearing: number, altFt: number | null, near: number, hot: boolean) {
    if (!this.live || !this.cfg.settings().radarSound) return;
    const ctx = this.ctx!, t = ctx.currentTime;
    const f = 420 + Math.min(1, Math.max(0, (altFt ?? 0) / 40000)) * 620;
    const level = 0.03 + 0.09 * Math.max(0, Math.min(1, near));
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.sin((bearing * Math.PI) / 180) * 0.85;
    pan.connect(this.space!);
    const tones = hot ? [0, 0.11] : [0];
    for (const dt of tones) {
      const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o2.type = 'triangle';
      o.frequency.value = f * (dt ? 1.5 : 1);
      o2.frequency.value = f * 2.01 * (dt ? 1.5 : 1);
      const g2 = ctx.createGain();
      g2.gain.value = 0.18;
      env(g, t + dt, 0.004, level, 0.22);
      o.connect(g);
      o2.connect(g2).connect(g);
      g.connect(pan);
      o.start(t + dt);
      o2.start(t + dt);
      o.stop(t + dt + 0.3);
      o2.stop(t + dt + 0.3);
    }
  }

  chime(kind: 'info' | 'rare' | 'alert') {
    if (!this.live) return;
    const ctx = this.ctx!, t = ctx.currentTime;
    const seq =
      kind === 'alert' ? [988, 784, 988, 784] : kind === 'rare' ? [659, 880, 1319] : [880, 1319];
    const step = kind === 'alert' ? 0.16 : 0.11;
    seq.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), h = ctx.createOscillator(), hg = ctx.createGain();
      o.type = kind === 'alert' ? 'square' : 'sine';
      o.frequency.value = f;
      h.type = 'sine';
      h.frequency.value = f * 3;
      hg.gain.value = 0.25;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = kind === 'alert' ? 1800 : 6000;
      env(g, t + i * step, 0.005, kind === 'alert' ? 0.06 : 0.11, kind === 'alert' ? 0.14 : 0.6);
      o.connect(lp).connect(g);
      h.connect(hg).connect(g);
      g.connect(this.space!);
      o.start(t + i * step);
      h.start(t + i * step);
      o.stop(t + i * step + 0.8);
      h.stop(t + i * step + 0.8);
    });
  }

  /** tiny UI tick for selections */
  tick() {
    if (!this.live || !this.cfg.settings().radarSound) return;
    const ctx = this.ctx!, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 2400;
    env(g, t, 0.002, 0.025, 0.05);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + 0.08);
  }

  private startAmbience() {
    if (this.ambience || !this.ctx) return;
    const ctx = this.ctx;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      // brown noise
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(0.16, ctx.currentTime, 1.2);
    // slow "breathing"
    const lfo = ctx.createOscillator(), lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 0.05;
    lfo.connect(lfoGain).connect(gain.gain);
    src.connect(lp).connect(gain).connect(this.master!);
    src.start();
    lfo.start();
    this.ambience = { src, gain, lfo };
  }

  private stopAmbience() {
    if (!this.ambience || !this.ctx) return;
    const { src, gain, lfo } = this.ambience;
    gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
    src.stop(this.ctx.currentTime + 1.5);
    lfo.stop(this.ctx.currentTime + 1.5);
    this.ambience = undefined;
  }
}

function env(g: GainNode, t: number, attack: number, peak: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}
