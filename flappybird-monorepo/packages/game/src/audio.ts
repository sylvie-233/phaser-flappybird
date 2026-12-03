export type SoundName = 'flap' | 'score' | 'hit' | 'die' | 'swoosh';

const MASTER_VOLUME = 0.5;

/**
 * 程序化合成音效：不需要任何音频素材文件。
 * 首次播放时才创建 AudioContext（用户手势内创建，满足浏览器自动播放策略）。
 */
export class SoundManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) {
      this.master.gain.value = muted ? 0 : MASTER_VOLUME;
    }
  }

  /**
   * 释放音频资源（场景销毁 / 热更新时调用）。
   * AudioContext 属于浏览器级资源，不主动 close 会在反复挂载时累积。
   */
  dispose(): void {
    const ctx = this.ctx;
    this.ctx = null;
    this.master = null;
    if (ctx && ctx.state !== 'closed') {
      void ctx.close().catch(() => undefined);
    }
  }

  play(name: SoundName): void {
    if (this.muted) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.master) {
      return;
    }
    switch (name) {
      case 'flap':
        this.playFlap(ctx);
        break;
      case 'score':
        this.playScore(ctx);
        break;
      case 'hit':
        this.playHit(ctx);
        break;
      case 'die':
        this.playDie(ctx);
        break;
      case 'swoosh':
        this.playSwoosh(ctx);
        break;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => undefined);
      }
      return this.ctx;
    }
    try {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : MASTER_VOLUME;
      this.master.connect(this.ctx.destination);
      return this.ctx;
    } catch {
      // 环境中不支持 WebAudio 时静默降级
      return null;
    }
  }

  private get output(): AudioNode | null {
    return this.master;
  }

  /** 拍翅：短促的上滑方波 */
  private playFlap(ctx: AudioContext): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.08);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.output!);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /** 得分：两连升调铃声 */
  private playScore(ctx: AudioContext): void {
    const now = ctx.currentTime;
    this.note(ctx, 988, now, 0.09, 0.1);
    this.note(ctx, 1319, now + 0.09, 0.13, 0.1);
  }

  /** 撞击：低频闷响 + 噪声爆裂 */
  private playHit(ctx: AudioContext): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.18);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.output!);
    osc.start(now);
    osc.stop(now + 0.22);

    this.noiseBurst(ctx, now, 0.09, 900, 0.3, 'lowpass');
  }

  /** 死亡：下滑锯齿音 */
  private playDie(ctx: AudioContext): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.45);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    osc.connect(gain);
    gain.connect(this.output!);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  /** 开局：高频嗖声 */
  private playSwoosh(ctx: AudioContext): void {
    this.noiseBurst(ctx, ctx.currentTime, 0.22, 1600, 0.22, 'highpass');
  }

  private note(
    ctx: AudioContext,
    frequency: number,
    at: number,
    duration: number,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, at);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(gain);
    gain.connect(this.output!);
    osc.start(at);
    osc.stop(at + duration + 0.02);
  }

  private noiseBurst(
    ctx: AudioContext,
    at: number,
    duration: number,
    cutoff: number,
    volume: number,
    type: BiquadFilterType,
  ): void {
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      const decay = 1 - i / length;
      data[i] = (Math.random() * 2 - 1) * decay * decay;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.output!);
    source.start(at);
  }
}
