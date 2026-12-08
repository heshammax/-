export type SfxKey =
  | 'question'
  | 'jump'
  | 'star'
  | 'catMeow'
  | 'ball'
  | 'bell'
  | 'select'
  | 'bush'
  | 'triadSuccess'
  | 'parachuteOpen';

const MUSIC_ASSET_URL = '/assets/aistudio/children_soundtrack_4_5b1cfc29.mp3';
const WIND_GUST_URL = '/assets/aistudio/dragon-studio-wind-gust-386158_b1fcb2bc.mp3';
const CAR_DRIVE_URL =
  '/assets/aistudio/freesound_community-car-start-and-driving-away-2-31339_bdebe46d.mp3';
const APPLAUSE_ASSET_URL =
  '/assets/aistudio/freesound_community-crowd-cheer-ii-6263_bb25a0de.mp3';

const VOICEOVER_URLS: Record<string, string> = {
  intro: '/assets/aistudio/intro_32f190e0.m4a',
  ending: '/assets/aistudio/ending_1bc74af8.m4a',
  char1_hidden: '/assets/aistudio/char1_hidden_cf35a920.m4a',
  char2_hidden: '/assets/aistudio/char2_hidden_736bb975.m4a',
  char3_hidden: '/assets/aistudio/char3_hidden_35ace598.m4a',
};

const SFX_URLS: Record<SfxKey, string> = {
  question: '/assets/aistudio/question_004_585ecb58.ogg',
  jump: '/assets/aistudio/drop_002_4ac4d1ce.ogg',
  star: '/assets/aistudio/glass_004_2379b58f.ogg',
  catMeow: '/assets/aistudio/yoursperfectguy-funny-cat-meow-sound-effect-1-333768_7072114e.mp3',
  ball: '/assets/aistudio/bong_001_d21d0f0b.ogg',
  bell: '/assets/aistudio/confirmation_002_33b17a9a.ogg',
  select: '/assets/aistudio/select_001_aec0c31e.ogg',
  bush: '/assets/aistudio/dragon-studio-bush-rustling-467467_2406c2b7.mp3',
  triadSuccess: '/assets/aistudio/chisper-success-vibraphone-triad-638320_7c83ea58.mp3',
  parachuteOpen: '/assets/aistudio/freesound_community-open-bag-96178_361fdedb.mp3',
};

const DUCK_RAMP_SECONDS = 0.5;
const DUCK_TARGET_MUSIC_GAIN = 0.035;

export class AudioManager {
  private ctx: AudioContext | null = null;
  private musicGainNode: GainNode | null = null;
  private sfxGainNode: GainNode | null = null;
  private windGainNode: GainNode | null = null;
  private carGainNode: GainNode | null = null;
  private applauseGainNode: GainNode | null = null;

  private musicBuffer: AudioBuffer | null = null;
  private musicSource: AudioBufferSourceNode | null = null;
  private musicLoading: Promise<void> | null = null;

  private windBuffer: AudioBuffer | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private windWanted = false;

  private carBuffer: AudioBuffer | null = null;
  private carSource: AudioBufferSourceNode | null = null;
  private carWanted = false;

  private applauseBuffer: AudioBuffer | null = null;
  private applauseSource: AudioBufferSourceNode | null = null;
  private applausePlayGen = 0;
  private applauseStopTimer: number | null = null;

  private isGamePaused = false;
  private resumeWindOnUnpause = false;
  private resumeCarOnUnpause = false;
  private resumeVoOnUnpause = false;

  private sfxBuffers = new Map<SfxKey, AudioBuffer>();
  private sfxLoading: Promise<void> | null = null;

  private currentVoAudio: HTMLAudioElement | null = null;
  private currentVoKey: string | null = null;
  private resolvedVoUrlCache = new Map<string, string | null>();

  private musicEnabled = true;
  private musicVolume = 0.1;
  private narratorEnabled = true;
  private narratorVolume = 0.8;
  private isDialoguePlaying = false;

  private onDialogueStateChange?: (playing: boolean, hasFile: boolean) => void;

  public setDialogueListener(cb: (playing: boolean, hasFile: boolean) => void): void {
    this.onDialogueStateChange = cb;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.musicGainNode = this.ctx.createGain();
      this.sfxGainNode = this.ctx.createGain();
      this.windGainNode = this.ctx.createGain();
      this.carGainNode = this.ctx.createGain();
      this.applauseGainNode = this.ctx.createGain();

      this.musicGainNode.gain.setValueAtTime(
        this.musicEnabled ? this.getEffectiveMusicTarget() : 0,
        this.ctx.currentTime
      );
      this.sfxGainNode.gain.setValueAtTime(0.68, this.ctx.currentTime);
      this.windGainNode.gain.setValueAtTime(0.45, this.ctx.currentTime);
      this.carGainNode.gain.setValueAtTime(0.55, this.ctx.currentTime);
      this.applauseGainNode.gain.setValueAtTime(0.6, this.ctx.currentTime);

      this.musicGainNode.connect(this.ctx.destination);
      this.sfxGainNode.connect(this.ctx.destination);
      this.windGainNode.connect(this.ctx.destination);
      this.carGainNode.connect(this.ctx.destination);
      this.applauseGainNode.connect(this.ctx.destination);

      void this.preloadAllUploadedAudio();
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private decodeAudioSafe(ctx: AudioContext, buf: ArrayBuffer): Promise<AudioBuffer | null> {
    return new Promise((resolve) => {
      try {
        const res = ctx.decodeAudioData(
          buf,
          (decoded) => resolve(decoded),
          () => resolve(null)
        );
        if (res && typeof (res as Promise<AudioBuffer>).then === 'function') {
          (res as Promise<AudioBuffer>).then(resolve).catch(() => resolve(null));
        }
      } catch {
        resolve(null);
      }
    });
  }

  private async fetchAndDecode(url: string): Promise<AudioBuffer | null> {
    if (!this.ctx) return null;
    try {
      const res = await fetch(url);
      if (!res.ok || !this.ctx) return null;
      const buf = await res.arrayBuffer();
      if (!this.ctx) return null;
      return await this.decodeAudioSafe(this.ctx, buf);
    } catch {
      return null;
    }
  }

  private async preloadAllUploadedAudio(): Promise<void> {
    if (!this.ctx) return;

    if (!this.musicLoading) {
      this.musicLoading = (async () => {
        const decoded = await this.fetchAndDecode(MUSIC_ASSET_URL);
        if (decoded && this.ctx) {
          this.musicBuffer = decoded;
          this.startMusicLoopIfReady();
        }
      })();
    }

    if (!this.sfxLoading) {
      this.sfxLoading = (async () => {
        // Stagger small batches so budget mobile CPUs don't freeze decoding simultaneously
        const priorityKeys: SfxKey[] = ['select', 'question', 'jump', 'star'];
        for (const key of priorityKeys) {
          if (this.sfxBuffers.has(key)) continue;
          const decoded = await this.fetchAndDecode(SFX_URLS[key]);
          if (decoded) this.sfxBuffers.set(key, decoded);
        }

        const remainingEntries = (Object.entries(SFX_URLS) as [SfxKey, string][]).filter(
          ([key]) => !priorityKeys.includes(key)
        );
        for (const [key, url] of remainingEntries) {
          if (this.sfxBuffers.has(key)) continue;
          const decoded = await this.fetchAndDecode(url);
          if (decoded) this.sfxBuffers.set(key, decoded);
        }

        const windDecoded = await this.fetchAndDecode(WIND_GUST_URL);
        if (windDecoded) {
          this.windBuffer = windDecoded;
          if (this.windWanted && !this.isGamePaused) this.startWindLoop();
        }

        const carDecoded = await this.fetchAndDecode(CAR_DRIVE_URL);
        if (carDecoded) {
          this.carBuffer = carDecoded;
          if (this.carWanted && !this.isGamePaused) this.startCarLoop();
        }

        const applauseDecoded = await this.fetchAndDecode(APPLAUSE_ASSET_URL);
        if (applauseDecoded) {
          this.applauseBuffer = applauseDecoded;
        }
      })();
    }
  }

  private startMusicLoopIfReady(): void {
    if (!this.ctx || !this.musicGainNode || !this.musicBuffer || this.musicSource) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.musicBuffer;
    src.loop = true;
    src.connect(this.musicGainNode);
    src.start(0);
    this.musicSource = src;

    this.rampMusicGain(0.08);
  }

  public startWindLoop(): void {
    this.windWanted = true;
    if (this.isGamePaused) {
      this.resumeWindOnUnpause = true;
      return;
    }
    this.unlock();
    if (!this.ctx || !this.windGainNode || !this.windBuffer || this.windSource) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.windBuffer;
    src.loop = true;
    src.connect(this.windGainNode);
    src.start(0);
    this.windSource = src;
  }

  public stopWindLoop(): void {
    this.windWanted = false;
    this.resumeWindOnUnpause = false;
    if (this.windSource) {
      try {
        this.windSource.stop();
        this.windSource.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.windSource = null;
    }
  }

  public startCarLoop(): void {
    this.carWanted = true;
    if (this.isGamePaused) {
      this.resumeCarOnUnpause = true;
      return;
    }
    this.unlock();
    if (!this.ctx || !this.carGainNode || !this.carBuffer || this.carSource) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.carBuffer;
    src.loop = true;
    if (this.carBuffer.duration > 9) {
      src.loopStart = 4.8;
      src.loopEnd = Math.max(8, this.carBuffer.duration - 0.8);
    }
    src.connect(this.carGainNode);
    src.start(0);
    this.carSource = src;
  }

  public stopCarLoop(): void {
    this.carWanted = false;
    this.resumeCarOnUnpause = false;
    if (this.carSource) {
      try {
        this.carSource.stop();
        this.carSource.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.carSource = null;
    }
  }

  public setGamePaused(paused: boolean): void {
    if (this.isGamePaused === paused) return;
    this.isGamePaused = paused;

    if (paused) {
      this.resumeWindOnUnpause = this.windWanted;
      this.resumeCarOnUnpause = this.carWanted;
      if (this.windSource) {
        try {
          this.windSource.stop();
          this.windSource.disconnect();
        } catch {
          // Ignore
        }
        this.windSource = null;
      }
      if (this.carSource) {
        try {
          this.carSource.stop();
          this.carSource.disconnect();
        } catch {
          // Ignore
        }
        this.carSource = null;
      }
      if (this.currentVoAudio && !this.currentVoAudio.paused) {
        this.resumeVoOnUnpause = true;
        this.currentVoAudio.pause();
      } else {
        this.resumeVoOnUnpause = false;
      }
    } else {
      if (this.resumeWindOnUnpause) {
        this.resumeWindOnUnpause = false;
        this.startWindLoop();
      }
      if (this.resumeCarOnUnpause) {
        this.resumeCarOnUnpause = false;
        this.startCarLoop();
      }
      if (this.resumeVoOnUnpause && this.currentVoAudio) {
        this.resumeVoOnUnpause = false;
        void this.currentVoAudio.play().catch(() => {
          // Ignore play block
        });
      }
    }
  }

  public async playApplauseClip(
    durationSeconds = 6,
    onEnded?: () => void
  ): Promise<void> {
    this.stopApplauseClip();
    const myGen = ++this.applausePlayGen;
    this.unlock();
    if (!this.ctx || !this.applauseGainNode) {
      if (myGen === this.applausePlayGen) onEnded?.();
      return;
    }

    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // Ignore resume failure
      }
    }

    if (!this.applauseBuffer) {
      const decoded = await this.fetchAndDecode(APPLAUSE_ASSET_URL);
      if (myGen !== this.applausePlayGen) {
        return;
      }
      if (!decoded || !this.ctx || !this.applauseGainNode) {
        onEnded?.();
        return;
      }
      this.applauseBuffer = decoded;
    }

    if (myGen !== this.applausePlayGen) return;

    const playDur = Math.max(0.5, Math.min(durationSeconds, this.applauseBuffer.duration));
    const now = this.ctx.currentTime;
    const gainParam = this.applauseGainNode.gain;
    gainParam.cancelScheduledValues(now);
    gainParam.setValueAtTime(0.01, now);
    gainParam.linearRampToValueAtTime(0.62, now + 0.22);
    gainParam.setValueAtTime(0.62, now + Math.max(0.3, playDur - 0.55));
    gainParam.linearRampToValueAtTime(0.0001, now + playDur);

    let finished = false;
    const finishOnce = () => {
      if (finished || myGen !== this.applausePlayGen) return;
      finished = true;
      this.stopApplauseClip();
      onEnded?.();
    };

    const src = this.ctx.createBufferSource();
    src.buffer = this.applauseBuffer;
    src.connect(this.applauseGainNode);
    src.onended = () => {
      if (this.applauseSource === src) {
        this.applauseSource = null;
      }
      finishOnce();
    };
    src.start(now, 0, playDur);
    this.applauseSource = src;

    this.applauseStopTimer = window.setTimeout(finishOnce, playDur * 1000 + 80);
  }

  public async playEndingSequence(
    endingAudioKey: string,
    applauseSeconds = 3
  ): Promise<void> {
    this.unlock();
    this.stopDialogue();
    this.setActiveDialogueKey(endingAudioKey);

    await this.playApplauseClip(applauseSeconds, () => {
      if (!this.isGamePaused && this.currentVoKey === endingAudioKey) {
        void this.playDialogue(endingAudioKey);
      }
    });
  }

  public stopApplauseClip(): void {
    this.applausePlayGen++;
    if (this.applauseStopTimer !== null) {
      window.clearTimeout(this.applauseStopTimer);
      this.applauseStopTimer = null;
    }
    if (this.applauseSource) {
      try {
        this.applauseSource.onended = null;
        this.applauseSource.stop();
        this.applauseSource.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.applauseSource = null;
    }
  }

  private getEffectiveMusicTarget(): number {
    if (!this.musicEnabled) return 0;
    if (this.isDialoguePlaying) {
      const ducked = Math.min(this.musicVolume, DUCK_TARGET_MUSIC_GAIN);
      if (this.narratorEnabled) {
        return Math.min(ducked, Math.max(0.015, this.narratorVolume * 0.25));
      }
      return ducked;
    }
    return this.musicVolume;
  }

  private rampMusicGain(rampSeconds: number): void {
    if (!this.ctx || !this.musicGainNode) return;
    const now = this.ctx.currentTime;
    const gainParam = this.musicGainNode.gain;
    const target = this.getEffectiveMusicTarget();

    gainParam.cancelScheduledValues(now);
    gainParam.setValueAtTime(gainParam.value, now);
    gainParam.linearRampToValueAtTime(target, now + Math.max(0.02, rampSeconds));
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    this.unlock();
    this.rampMusicGain(0.15);
  }

  public getMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    this.unlock();
    this.rampMusicGain(0.08);
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public setNarratorEnabled(enabled: boolean): void {
    this.narratorEnabled = enabled;
    if (this.currentVoAudio) {
      this.currentVoAudio.muted = !enabled;
      if (!enabled) {
        this.isDialoguePlaying = false;
        this.rampMusicGain(DUCK_RAMP_SECONDS);
      } else if (!this.currentVoAudio.paused) {
        this.isDialoguePlaying = true;
        this.rampMusicGain(DUCK_RAMP_SECONDS);
      }
    }
  }

  public getNarratorEnabled(): boolean {
    return this.narratorEnabled;
  }

  public setNarratorVolume(vol: number): void {
    this.narratorVolume = Math.max(0, Math.min(1, vol));
    if (this.currentVoAudio) {
      this.currentVoAudio.volume = this.narratorVolume;
    }
    if (this.isDialoguePlaying) {
      this.rampMusicGain(0.12);
    }
  }

  public getNarratorVolume(): number {
    return this.narratorVolume;
  }

  public playSfx(key: SfxKey): void {
    this.unlock();
    if (!this.ctx || !this.sfxGainNode) return;

    const buffer = this.sfxBuffers.get(key);
    if (!buffer) {
      void this.preloadAllUploadedAudio().then(() => {
        const delayed = this.sfxBuffers.get(key);
        if (delayed && this.ctx && this.sfxGainNode && this.ctx.state === 'running') {
          const s = this.ctx.createBufferSource();
          s.buffer = delayed;
          s.connect(this.sfxGainNode);
          s.start(0);
        }
      });
      return;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.sfxGainNode);
    src.start(0);
  }

  private async resolveUploadedVoiceFile(baseKey: string): Promise<string | null> {
    if (this.resolvedVoUrlCache.has(baseKey)) {
      return this.resolvedVoUrlCache.get(baseKey) ?? null;
    }

    const mappedUrl = VOICEOVER_URLS[baseKey] ?? null;
    this.resolvedVoUrlCache.set(baseKey, mappedUrl);
    return mappedUrl;
  }

  public setActiveDialogueKey(baseKey: string): void {
    this.currentVoKey = baseKey;
    this.onDialogueStateChange?.(false, Boolean(VOICEOVER_URLS[baseKey]));
  }

  public stopDialogue(): void {
    if (this.currentVoAudio) {
      this.currentVoAudio.pause();
      this.currentVoAudio.currentTime = 0;
      this.currentVoAudio.onended = null;
      this.currentVoAudio.onerror = null;
      this.currentVoAudio = null;
    }
    if (this.isDialoguePlaying) {
      this.isDialoguePlaying = false;
      this.rampMusicGain(DUCK_RAMP_SECONDS);
    }
    this.onDialogueStateChange?.(
      false,
      Boolean(this.currentVoKey && VOICEOVER_URLS[this.currentVoKey])
    );
  }

  public async playDialogue(baseKey: string): Promise<void> {
    this.unlock();
    this.stopDialogue();
    this.currentVoKey = baseKey;

    if (!this.narratorEnabled) {
      this.onDialogueStateChange?.(false, false);
      return;
    }

    const resolvedUrl = await this.resolveUploadedVoiceFile(baseKey);
    if (!resolvedUrl || this.currentVoKey !== baseKey) {
      this.isDialoguePlaying = false;
      this.rampMusicGain(DUCK_RAMP_SECONDS);
      this.onDialogueStateChange?.(false, false);
      return;
    }

    const audio = new Audio(resolvedUrl);
    audio.muted = !this.narratorEnabled;
    audio.volume = this.narratorVolume;

    audio.onended = () => {
      if (this.currentVoAudio === audio) {
        this.isDialoguePlaying = false;
        this.rampMusicGain(DUCK_RAMP_SECONDS);
        this.onDialogueStateChange?.(false, true);
      }
    };

    audio.onerror = () => {
      if (this.currentVoAudio === audio) {
        this.isDialoguePlaying = false;
        this.rampMusicGain(DUCK_RAMP_SECONDS);
        this.onDialogueStateChange?.(false, false);
      }
    };

    this.currentVoAudio = audio;
    try {
      await audio.play();
      this.isDialoguePlaying = true;
      this.rampMusicGain(DUCK_RAMP_SECONDS);
      this.onDialogueStateChange?.(true, true);
    } catch {
      this.isDialoguePlaying = false;
      this.rampMusicGain(DUCK_RAMP_SECONDS);
      this.onDialogueStateChange?.(false, true);
    }
  }

  public async replayDialogue(): Promise<void> {
    if (this.currentVoKey) {
      this.stopApplauseClip();
      await this.playDialogue(this.currentVoKey);
    }
  }

  public destroy(): void {
    this.stopDialogue();
    this.stopWindLoop();
    this.stopCarLoop();
    this.stopApplauseClip();
    if (this.musicSource) {
      try {
        this.musicSource.stop();
      } catch {
        // Ignore already stopped
      }
      this.musicSource = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const audioManager = new AudioManager();
