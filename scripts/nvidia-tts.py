"""Speaks the text on standard input with NVIDIA's hosted Magpie TTS, and writes a WAV
file to standard output. Run by lib/tts/nvidia.ts. Needs `pip install nvidia-riva-client`.
The key comes from the NVIDIA_API_KEY environment variable, never from arguments."""
import io
import os
import sys
import wave

import riva.client
from riva.client.proto.riva_audio_pb2 import AudioEncoding

voice, function_id = sys.argv[1], sys.argv[2]
language = sys.argv[3] if len(sys.argv) > 3 else ("-".join(voice.split(".")[1].split("-")[:2]) if "." in voice else "en-US")
language = language[:2].lower() + language[2:]
rate = 22050

auth = riva.client.Auth(
    uri="grpc.nvcf.nvidia.com:443",
    use_ssl=True,
    metadata_args=[
        ["function-id", function_id],
        ["authorization", "Bearer " + os.environ["NVIDIA_API_KEY"]],
    ],
)
text = sys.stdin.read().strip()
response = riva.client.SpeechSynthesisService(auth).synthesize(
    text, voice, language, sample_rate_hz=rate, encoding=AudioEncoding.LINEAR_PCM
)
out = io.BytesIO()
with wave.open(out, "wb") as wav:
    wav.setnchannels(1)
    wav.setsampwidth(2)
    wav.setframerate(rate)
    wav.writeframes(response.audio)
sys.stdout.buffer.write(out.getvalue())
