"""Speaks the text on standard input with Kokoro (open source, Apache-2.0, runs on this
computer) and writes a WAV file to standard output. Run by lib/tts/kokoro.ts.
Needs `pip install kokoro-onnx soundfile` and the two model files, see the README.
Usage: kokoro-tts.py <model.onnx> <voices.bin> <voice> <speed> [language]"""
import io
import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

model, voices, voice, speed = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4])
language = sys.argv[5] if len(sys.argv) > 5 else "en-us"

text = sys.stdin.read().strip()
kokoro = Kokoro(model, voices)
samples, rate = kokoro.create(text, voice=voice, speed=speed, lang=language)
# A short breath of silence at the end, so that clips do not run into each other.
samples = np.concatenate([samples, np.zeros(int(rate * 0.12), dtype=samples.dtype)])
out = io.BytesIO()
sf.write(out, samples, rate, format="WAV", subtype="PCM_16")
sys.stdout.buffer.write(out.getvalue())
