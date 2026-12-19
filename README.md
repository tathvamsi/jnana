# CodeScrim learning website

This is the learner-facing CodeScrim application. It contains the interactive
lesson player, lesson format, example content, lesson generation tooling, and
browser/unit tests.

## Run it

Requires Node.js 22 or newer.

```bash
npm install
npm run dev      # http://localhost:3000
```

## Narration audio

Lessons play silently until they are voiced. Voicing uses
[Piper](https://github.com/OHF-Voice/piper1-gpl) (GPL-3.0), which runs on your
computer. Run these in `learning/`:

```bash
# 1. Install Piper (pick one)
uv tool install piper-tts
pipx install piper-tts

# 2. Download a voice into voices/
uvx --from piper-tts python -m piper.download_voices en_US-arctic-medium --download-dir voices

# 3. Voice a lesson
npx tsx scripts/voice-lesson.ts js-variables
```

This writes one clip per `say` step to `public/audio/<lesson id>/` and records
each clip's length in the lesson file. Run it again after editing narration; only
changed clips are made again. Rebuild the app (`npm run build`) before
`npm start`, so that new files are served.

The default voice speaks English with an Indian accent: speaker `ksp` of
`en_US-arctic-medium`. Choose another with `--speaker <name>`, or another voice
with `--voice <file.onnx>`. Names are in the `.onnx.json` file beside the voice.

Each voice has its own license. Read its model card in
[piper-voices](https://huggingface.co/rhasspy/piper-voices) before publishing
audio. The card for `arctic` says that `ksp` may be used for any purpose under
the CMU ARCTIC license, and gives no license statement for some other speakers.

To add another engine (such as a cloud service), implement `TtsEngine`
from `lib/tts/engine.ts` and add it to the list there.

## Kokoro voices (the default for natural narration)

[Kokoro](https://github.com/hexgrad/kokoro) is an open voice model (Apache-2.0)
that runs on your computer. It is much more natural than Piper's small voices:
questions rise, short sentences land, and the pace follows the punctuation.
Nothing is sent anywhere.

```bash
D=~/.local/share/codescrim-kokoro && mkdir -p $D && cd $D
uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python kokoro-onnx soundfile
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.int8.onnx
curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
# in .env:
TTS_ENGINE=kokoro
KOKORO_VOICE=af_heart     # optional: am_michael, af_bella, bf_emma, bm_george ...
KOKORO_SPEED=0.95         # optional: 1 is the voice's own pace
npx tsx scripts/voice-lesson.ts js-variables --force
```

For better quality at the cost of a bigger download, use `kokoro-v1.0.onnx` and
set `KOKORO_MODEL=kokoro-v1.0.onnx`. Writers get the best results when the
narration is written to be spoken: see `prompts/lesson-writer.md`.

## NVIDIA voices

Instead of Piper you can use NVIDIA's hosted Magpie TTS. The text of each
narration clip is sent to NVIDIA, so it needs your `NVIDIA_API_KEY`.

```bash
pip install nvidia-riva-client        # in the Python you name below
# in .env:
TTS_ENGINE=nvidia
NVIDIA_TTS_PYTHON=/path/to/python
NVIDIA_TTS_VOICE=Magpie-Multilingual.EN-US.Sofia   # optional
npx tsx scripts/voice-lesson.ts js-variables --force
```

Its English voices speak US English. There is no Indian English voice among
them, so Piper's `ksp` stays the default.

## The course plan

`content/courses/javascript.json` plans the whole JavaScript course: modules,
and for each lesson an id, title, level, language and a summary. `/course` shows
it, linking the lessons that exist. In the Studio, "Course plan" lists the same
plan and makes a lesson with one click. The writer is told what came before and
what comes next, so each wrap-up can point at the next lesson. Publish a lesson
under its plan id and it appears on `/course`.

## Check it

```bash
npm test
npm run lint
npm run build
npm run test:e2e
```

Lessons live in `content/lessons`. The Studio will eventually produce files in
that format without sharing runtime code with this app.

## License

[MIT](../LICENSE)
