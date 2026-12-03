#!/usr/bin/env python3
"""Voix off : synthétise chaque beat (champ "say") avec Piper et écrit la timeline.

usage: python3 tts.py story.json OUTDIR [--voice /chemin/voix.onnx] [--speed 0.9]
Sortie : OUTDIR/timeline.json, OUTDIR/narration.wav, OUTDIR/beats/NNN.wav
"""
import argparse, json, os, subprocess, wave
import numpy as np
from piper import PiperVoice, SynthesisConfig

DEFAULT_VOICE = os.path.expanduser("~/voices/fr_FR-tom-medium/fr_FR-tom-medium.onnx")

ap = argparse.ArgumentParser()
ap.add_argument("story"); ap.add_argument("out")
ap.add_argument("--voice", default=os.environ.get("STORY_VOICE", DEFAULT_VOICE))
ap.add_argument("--speed", type=float, default=None, help="length_scale (<1 = plus rapide)")
a = ap.parse_args()

story = json.load(open(a.story, encoding="utf-8"))
meta = story.get("voice", {})
speed = a.speed or meta.get("length_scale", 0.9)
pad = meta.get("pad", 0.12)
voice = PiperVoice.load(a.voice)
sr = voice.config.sample_rate
os.makedirs(os.path.join(a.out, "beats"), exist_ok=True)

def voice_fx(x):
    """Couleur de voix : hauteur (rubberband, formants conservés), passe-bas et de-esser
    pour enlever le grésillement aigu des voix de synthèse."""
    f = []
    if meta.get("pitch", 1.0) != 1.0 or meta.get("tempo", 1.0) != 1.0:
        f.append(f"rubberband=pitch={meta.get('pitch', 1.0)}:tempo={meta.get('tempo', 1.0)}:formant=preserved")
    if meta.get("lowpass"): f.append(f"lowpass=f={meta['lowpass']}:poles=2")
    f.append("deesser=i=0.6:m=0.5:f=0.5")
    r = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "-", "-af", ",".join(f),
                        "-f", "f32le", "-"], input=x.astype(np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32)

def trim(x, thr=0.012):
    idx = np.where(np.abs(x) > thr)[0]
    if len(idx) == 0: return x
    s = max(0, idx[0] - int(0.02 * sr)); e = min(len(x), idx[-1] + int(0.05 * sr))
    return x[s:e]

tl, chunks, t = [], [], 0.0
for i, b in enumerate(story["beats"]):
    say = (b.get("say") or "").replace("*", "").strip()
    audio = np.zeros(0, dtype=np.float32)
    if say:
        cfg = SynthesisConfig(length_scale=b.get("length_scale", speed), noise_scale=0.6, noise_w_scale=0.7,
                              speaker_id=meta.get("speaker"))
        parts = [np.frombuffer(c.audio_int16_bytes, dtype=np.int16).astype(np.float32) / 32768 for c in voice.synthesize(say, syn_config=cfg)]
        audio = trim(voice_fx(np.concatenate(parts))) if parts else audio
    dur = max(b.get("min", meta.get("min", 0.85)), len(audio) / sr + pad) + b.get("hold", 0.0)
    p = os.path.join(a.out, "beats", f"{i:03d}.wav")
    with wave.open(p, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(audio, -1, 1) * 32767).astype(np.int16).tobytes())
    tl.append({"i": i, "start": round(t, 4), "dur": round(dur, 4), "voice": round(len(audio) / sr, 4)})
    chunks.append((t, audio)); t += dur

total = t
mix = np.zeros(int(total * sr) + sr, dtype=np.float32)
for st, au in chunks:
    s = int((st + 0.04) * sr); mix[s:s + len(au)] += au[: max(0, len(mix) - s)]
peak = np.max(np.abs(mix)) or 1
mix = mix / peak * 0.89
with wave.open(os.path.join(a.out, "narration.wav"), "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())
json.dump(tl, open(os.path.join(a.out, "timeline.json"), "w"), indent=1)
print(f"{len(tl)} beats, durée {total:.1f} s")
