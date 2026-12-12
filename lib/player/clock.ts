/**
 * The playback clock. While a narration clip's audio is playing, the audio sets
 * the time. Otherwise (between clips, or when there is no audio file) a timer
 * does. It stops by itself at challenges and at the end.
 */
import type { AudioClip } from "@/lib/lesson/timeline";

/** The parts of HTMLAudioElement the clock uses. */
export interface AudioLike {
  src: string;
  currentTime: number;
  playbackRate: number;
  defaultPlaybackRate: number;
  readonly duration: number;
  readonly paused: boolean;
  readonly seeking: boolean;
  readonly readyState: number;
  readonly error: unknown;
  play(): Promise<void> | void;
  pause(): void;
}

export interface ClockState {
  timeMs: number;
  playing: boolean;
  rate: number;
}

/** HTMLMediaElement.HAVE_FUTURE_DATA */
const CAN_PLAY = 3;

export class PlaybackClock {
  private state: ClockState = { timeMs: 0, playing: false, rate: 1 };
  private listeners = new Set<() => void>();
  private audio: AudioLike | null = null;
  /** Clip the audio element is positioned for; null forces a resync. */
  private syncedClip: string | null = null;
  private source = "";
  /** Clips already downloaded, by their `src`. */
  private loaded = new Map<string, string>();
  private lastTick = 0;

  constructor(
    private durationMs: number,
    private clips: AudioClip[],
    /** Times at which playback pauses on its own. */
    private stops: number[],
  ) {}

  getSnapshot = (): ClockState => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  /** Plays this URL, such as a blob already in memory, in place of the clip's file. */
  useDownload(src: string, url: string | null) {
    if (url) this.loaded.set(src, url);
    else this.loaded.delete(src);
  }

  attachAudio(audio: AudioLike | null) {
    if (audio === this.audio) return;
    this.audio?.pause();
    this.audio = audio;
    this.source = "";
    this.syncedClip = null;
  }

  /** `now` is a monotonic time in ms, such as performance.now(). */
  play(now: number) {
    const timeMs = this.state.timeMs >= this.durationMs ? 0 : this.state.timeMs;
    this.lastTick = now;
    this.syncedClip = null;
    this.update({ timeMs, playing: true });
  }

  pause() {
    this.syncedClip = null;
    this.update({ playing: false });
  }

  seek(ms: number) {
    const timeMs = Math.min(Math.max(Math.round(ms), 0), this.durationMs);
    this.syncedClip = null;
    const stopped = this.stops.includes(timeMs) || timeMs === this.durationMs;
    this.update({ timeMs, playing: this.state.playing && !stopped });
  }

  setRate(rate: number) {
    if (this.audio) this.audio.playbackRate = this.audio.defaultPlaybackRate = rate;
    this.update({ rate });
  }

  tick(now: number) {
    const { timeMs, playing, rate } = this.state;
    if (!playing) return;
    const elapsed = Math.max(0, now - this.lastTick) * rate;
    this.lastTick = now;

    let next = timeMs + elapsed;
    const clip = this.clipAt(timeMs);
    const audio = this.audio;
    // The browser can stop the audio without telling us. Start it again.
    if (clip?.src && audio?.paused && this.syncedClip === clip.id && !audio.error) {
      const offset = (timeMs - clip.startMs) / 1000;
      if (!(offset >= audio.duration)) this.syncedClip = null;
    }
    if (clip && audio && this.syncedClip === clip.id && !audio.error && !audio.paused) {
      const buffering = audio.seeking || audio.readyState < CAN_PLAY;
      next = buffering
        ? timeMs
        : Math.min(
            Math.max(timeMs, clip.startMs + audio.currentTime * 1000),
            clip.startMs + clip.durationMs,
          );
    }

    // A late tick must not skip the start of the next recording.
    const upcoming = audio && this.clips.find((c) => c.src && c.startMs > timeMs);
    if (upcoming) next = Math.min(next, upcoming.startMs);

    const stop = this.stops.find((s) => s > timeMs && s <= next);
    const end = stop ?? this.durationMs;
    const reached = stop !== undefined || next >= this.durationMs;
    this.update({ timeMs: reached ? end : next, playing: !reached });
  }

  private clipAt(ms: number) {
    return this.clips.find((c) => ms >= c.startMs && ms < c.startMs + c.durationMs);
  }

  private update(change: Partial<ClockState>) {
    this.state = { ...this.state, ...change };
    this.syncAudio();
    this.listeners.forEach((listener) => listener());
  }

  private syncAudio() {
    const audio = this.audio;
    if (!audio) return;
    const { timeMs, playing, rate } = this.state;
    const clip = playing ? this.clipAt(timeMs) : undefined;
    if (!clip?.src) {
      this.syncedClip = null;
      audio.pause();
      return;
    }
    if (this.syncedClip === clip.id) return;

    this.syncedClip = clip.id;
    const source = this.loaded.get(clip.src) ?? `/${clip.src}`;
    if (this.source !== source) audio.src = this.source = source;
    audio.playbackRate = audio.defaultPlaybackRate = rate;
    const offset = (timeMs - clip.startMs) / 1000;
    // play() on a finished file would start it again from the beginning.
    if (offset >= audio.duration) return audio.pause();
    audio.currentTime = offset;
    // Missing file or blocked autoplay: the timer carries on. A play() that was
    // interrupted, as happens after a quick pause and play, is tried again.
    Promise.resolve(audio.play()).catch(() => {
      if (this.syncedClip === clip.id) this.syncedClip = null;
    });
  }
}
