/** Length of a PCM WAV file in milliseconds, read from its headers. */
export function wavDurationMs(wav: Buffer): number {
  if (wav.toString("ascii", 0, 4) !== "RIFF" || wav.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("Not a WAV file.");
  }
  let bytesPerSecond = 0;
  // Chunks: a 4-letter name, a size, then that many bytes, padded to even.
  for (let at = 12; at + 8 <= wav.length; ) {
    const name = wav.toString("ascii", at, at + 4);
    const size = wav.readUInt32LE(at + 4);
    if (name === "fmt ") bytesPerSecond = wav.readUInt32LE(at + 16);
    if (name === "data") {
      // Streaming writers may leave the size too large.
      const length = Math.min(size, wav.length - at - 8);
      const ms = Math.round((length / bytesPerSecond) * 1000);
      if (!Number.isFinite(ms) || ms <= 0) break;
      return ms;
    }
    at += 8 + size + (size % 2);
  }
  throw new Error("The WAV file has no audio.");
}
