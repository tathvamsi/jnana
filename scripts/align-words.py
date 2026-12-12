"""Finds when each word of a narration is spoken. Reads a WAV path and the narration text,
prints JSON: [{"w": word, "startMs": n, "endMs": n}, ...] for the words of the TEXT, in order.
Uses faster-whisper (the engine under WhisperX) for word timestamps, then matches what it heard
to the words that were meant to be said, so a mis-heard word still gets a time.
Usage: align-words.py <file.wav> <model> ; the text arrives on standard input."""
import difflib
import json
import re
import sys

import math

import numpy as np
import soundfile as sf
from faster_whisper import WhisperModel
from scipy.signal import resample_poly

path, model_name = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "base.en"
text = sys.stdin.read().strip()
words = text.split()
norm = lambda w: re.sub(r"[^a-z0-9']", "", w.lower())

model = WhisperModel(model_name, device="cpu", compute_type="int8")
# Decoded here, not by faster-whisper, so that no ffmpeg bindings are needed. Whisper wants 16 kHz mono.
samples, rate = sf.read(path, dtype="float32")
if samples.ndim > 1:
    samples = samples.mean(axis=1)
if rate != 16000:
    g = math.gcd(rate, 16000)
    samples = resample_poly(samples, 16000 // g, rate // g).astype(np.float32)
segments, _ = model.transcribe(samples, word_timestamps=True, language="en", beam_size=5, vad_filter=False, condition_on_previous_text=False)
heard = [(norm(w.word), w.start, w.end) for s in segments for w in s.words if norm(w.word)]

want = [norm(w) for w in words]
matcher = difflib.SequenceMatcher(a=want, b=[h[0] for h in heard], autojunk=False)
times: list = [None] * len(words)
for block in matcher.get_matching_blocks():
    for k in range(block.size):
        _, start, end = heard[block.b + k]
        times[block.a + k] = [start, end]

# Words that were not matched get a time between their matched neighbours, in proportion to their length.
n = len(words)
i = 0
duration = heard[-1][2] if heard else 0.0
while i < n:
    if times[i] is not None:
        i += 1
        continue
    j = i
    while j < n and times[j] is None:
        j += 1
    left = times[i - 1][1] if i > 0 else 0.0
    right = times[j][0] if j < n else max(duration, left)
    weights = [len(words[k]) + 1 for k in range(i, j)]
    total = sum(weights)
    at = left
    for k, wt in zip(range(i, j), weights):
        step = (right - left) * wt / total
        times[k] = [at, at + step]
        at += step
    i = j

matched = sum(1 for b in matcher.get_matching_blocks() for _ in range(b.size))
print(json.dumps({"matched": matched, "total": n, "words": [{"w": words[k], "startMs": round(times[k][0] * 1000), "endMs": round(times[k][1] * 1000)} for k in range(n)]}))
