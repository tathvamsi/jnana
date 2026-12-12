import { describe, expect, test } from "vitest";
import { PlaybackClock, type AudioLike } from "./clock";

const clip = { id: "say-0", src: "audio/x/say-0.wav", startMs: 1000, durationMs: 2000, text: "hi" };
const make = (stops: number[] = []) => new PlaybackClock(10_000, [clip], stops);
const time = (clock: PlaybackClock) => clock.getSnapshot().timeMs;

class FakeAudio implements AudioLike {
  src = "";
  currentTime = 0;
  playbackRate = 1;
  defaultPlaybackRate = 1;
  duration = NaN;
  paused = true;
  seeking = false;
  readyState = 4;
  error: unknown = null;
  play() {
    this.paused = false;
  }
  pause() {
    this.paused = true;
  }
}

describe("silent timer", () => {
  test("advances only while playing, scaled by the rate", () => {
    const clock = make();
    clock.tick(500);
    expect(time(clock)).toBe(0);
    clock.play(1000);
    clock.tick(1100);
    clock.setRate(2);
    clock.tick(1200);
    expect(time(clock)).toBe(300);
    clock.pause();
    clock.tick(5000);
    expect(time(clock)).toBe(300);
  });

  test("stops at a challenge, then carries on past it", () => {
    const clock = make([500]);
    clock.play(0);
    clock.tick(900);
    expect(clock.getSnapshot()).toMatchObject({ timeMs: 500, playing: false });
    clock.play(1000);
    clock.tick(1100);
    expect(clock.getSnapshot()).toMatchObject({ timeMs: 600, playing: true });
  });

  test("stops at the end, and play starts over", () => {
    const clock = make();
    clock.play(0);
    clock.tick(20_000);
    expect(clock.getSnapshot()).toMatchObject({ timeMs: 10_000, playing: false });
    clock.play(0);
    expect(time(clock)).toBe(0);
  });

  test("seek clamps, and pauses when it lands on a challenge", () => {
    const clock = make([500]);
    clock.seek(-5);
    expect(time(clock)).toBe(0);
    clock.play(0);
    clock.seek(500);
    expect(clock.getSnapshot()).toMatchObject({ timeMs: 500, playing: false });
  });

  test("notifies subscribers", () => {
    const clock = make();
    let calls = 0;
    const stop = clock.subscribe(() => calls++);
    clock.seek(1);
    stop();
    clock.seek(2);
    expect(calls).toBe(1);
  });
});

describe("with audio", () => {
  function playing(audio = new FakeAudio()) {
    const clock = make();
    clock.attachAudio(audio);
    clock.seek(1500);
    clock.play(0);
    return { clock, audio };
  }

  test("loads the clip at the right offset and rate", () => {
    const { audio } = playing();
    expect(audio).toMatchObject({ src: "/audio/x/say-0.wav", currentTime: 0.5, paused: false });
  });

  test("takes its time from the audio, never going backwards", () => {
    const { clock, audio } = playing();
    audio.currentTime = 0.75;
    clock.tick(5000);
    expect(time(clock)).toBe(1750);
    audio.currentTime = 0.7;
    clock.tick(5100);
    expect(time(clock)).toBe(1750);
  });

  test("waits while the audio buffers", () => {
    const { clock, audio } = playing();
    audio.readyState = 1;
    clock.tick(5000);
    expect(time(clock)).toBe(1500);
  });

  test.each([
    ["the file is missing", { error: {} }],
    ["playback is blocked or has ended", { paused: true }],
  ])("uses the timer when %s", (_name, change) => {
    const { clock, audio } = playing();
    Object.assign(audio, change);
    clock.tick(100);
    expect(time(clock)).toBe(1600);
  });

  test("starts the audio again if the browser stopped it", () => {
    const { clock, audio } = playing();
    audio.paused = true;
    clock.tick(100);
    expect(audio.paused).toBe(false);
  });

  test("tries again when play() was interrupted", async () => {
    const audio = new FakeAudio();
    let calls = 0;
    audio.play = () => {
      calls++;
      return calls === 1 ? Promise.reject(new Error("interrupted")) : void (audio.paused = false);
    };
    const { clock } = playing(audio);
    await Promise.resolve();
    clock.tick(100);
    expect(calls).toBe(2);
  });

  test("pauses the audio with the clock and after the clip", () => {
    const { clock, audio } = playing();
    clock.pause();
    expect(audio.paused).toBe(true);
    clock.play(0);
    expect(audio.paused).toBe(false);
    clock.seek(4000);
    expect(audio.paused).toBe(true);
  });

  test("does not restart a file shorter than its clip", () => {
    const audio = new FakeAudio();
    audio.duration = 0.2;
    expect(playing(audio).audio.paused).toBe(true);
  });
});

describe("several clips", () => {
  const second = { ...clip, id: "say-2", src: "audio/x/say-2.wav", startMs: 4000 };

  test("plays them in order, each from its start", () => {
    const audio = new FakeAudio();
    const clock = new PlaybackClock(10_000, [clip, second], []);
    clock.attachAudio(audio);
    const played: string[] = [];
    clock.subscribe(() => {
      if (!audio.paused && played.at(-1) !== audio.src) played.push(audio.src);
    });
    clock.play(0);
    // A background tab ticks rarely and late.
    for (let now = 1700; now <= 20_000 && clock.getSnapshot().playing; now += 1700) {
      const wasPlaying = !audio.paused;
      if (wasPlaying) audio.currentTime += 1.7;
      clock.tick(now);
      if (!wasPlaying && !audio.paused) expect(audio.currentTime).toBe(0);
    }
    expect(played).toEqual([`/${clip.src}`, `/${second.src}`]);
  });

  test("plays a downloaded copy when there is one", () => {
    const audio = new FakeAudio();
    const clock = new PlaybackClock(10_000, [clip], []);
    clock.attachAudio(audio);
    clock.useDownload(clip.src, "blob:abc");
    clock.seek(1500);
    clock.play(0);
    expect(audio.src).toBe("blob:abc");
    clock.pause();
    clock.useDownload(clip.src, null);
    clock.play(0);
    expect(audio.src).toBe(`/${clip.src}`);
  });

  test("stays silent for a clip without a recording", () => {
    const audio = new FakeAudio();
    const clock = new PlaybackClock(10_000, [{ ...clip, src: "" }], []);
    clock.attachAudio(audio);
    clock.seek(1500);
    clock.play(0);
    clock.tick(100);
    expect([audio.src, audio.paused, clock.getSnapshot().timeMs]).toEqual(["", true, 1600]);
  });
});
