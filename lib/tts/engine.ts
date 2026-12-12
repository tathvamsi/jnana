/** A text-to-speech engine. Add one by implementing this and listing it below. */
import { kokoroEngine } from "./kokoro";
import { nvidiaEngine } from "./nvidia";
import { piperEngine } from "./piper";

export interface TtsEngine {
  /** Names the engine and voice. A change here re-voices every clip. */
  id: string;
  /** The speech as a PCM WAV file, so that its length can be measured. */
  synthesize(text: string): Promise<Buffer>;
}

export interface TtsOptions {
  /** What this means depends on the engine. For Piper, a .onnx model file. */
  voice?: string;
  /** For voices with several speakers: a name or a number. */
  speaker?: string;
  env: Record<string, string | undefined>;
  /** The project folder. */
  root: string;
}

const engines: Record<string, (options: TtsOptions) => TtsEngine> = {
  kokoro: kokoroEngine,
  piper: piperEngine,
  nvidia: nvidiaEngine,
};

export function createEngine(name: string, options: TtsOptions): TtsEngine {
  if (!Object.hasOwn(engines, name)) {
    throw new Error(`Unknown TTS engine "${name}". Available: ${Object.keys(engines).join(", ")}.`);
  }
  return engines[name](options);
}
