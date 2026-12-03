#!/usr/bin/env python3
"""Voix off : synthétise chaque beat (champ "say") avec Piper et écrit la timeline.

usage: python3 tts.py story.json OUTDIR [--voice /chemin/voix.onnx] [--speed 0.9] [--fit ancienne_timeline.json]
Sortie : OUTDIR/timeline.json, OUTDIR/narration.wav, OUTDIR/beats/NNN.wav

Voix : "profil" dans story["voice"] -> "conte" (Une Seule Règle) ou "timothee" : voix humaines Supertonic 3.
Choisies le 03/12/2026 parmi les 10 voix du modèle en mesurant la ressemblance (empreinte vocale 3D-Speaker
+ TitaNet) avec les vidéos modèles de Marwane et la prononciation (transcription Whisper).
--fit : garde exactement les durées d'une timeline existante (changer la voix d'une vidéo déjà rendue sans re-rendre l'image).
"""
import argparse, json, os, subprocess, wave
import numpy as np
from piper import PiperVoice, SynthesisConfig

ST = os.path.expanduser("~/voices/sherpa-onnx-supertonic-3-tts-int8-2026-05-11/")
UPMC = os.path.expanduser("~/voices/vits-piper-fr_FR-upmc-medium/fr_FR-upmc-medium.onnx")
PROFILES = {
    # Voix humaine Supertonic 3 (modèle « flow matching », 44,1 kHz) — AUCUNE retouche de hauteur (la retouche sonnait faux).
    # sid 5 = voix masculine la plus proche de la vidéo modèle « conte » (empreinte 0.32/0.40), transcription Whisper sans faute.
    "conte":    dict(engine="supertonic", sid=5, speed=1.15, steps=12, lowpass=11000),
    # sid 9 = voix masculine la plus proche de la vidéo modèle Timothée (empreinte 0.58/0.44).
    "timothee": dict(engine="supertonic", sid=9, speed=1.25, steps=12, lowpass=11000),
    # ancienne voix Piper retouchée (rejetée par Marwane : « horrible ») — gardée seulement en secours
    "piper":    dict(engine="piper", voice=UPMC, speaker=1, length_scale=0.85, noise_scale=0.75, noise_w=0.9,
                     shift=1.0, range=1.0, ptempo=1.15, maxpause=0.14, lowpass=8000),
}

ap = argparse.ArgumentParser()
ap.add_argument("story"); ap.add_argument("out")
ap.add_argument("--voice", default=os.environ.get("STORY_VOICE"))
ap.add_argument("--speed", type=float, default=None, help="length_scale (<1 = plus rapide)")
ap.add_argument("--fit", default=None, help="timeline.json existante dont il faut garder les durées")
a = ap.parse_args()

story = json.load(open(a.story, encoding="utf-8"))
meta = dict(story.get("voice", {}))
prof = PROFILES.get(meta.get("profil", "conte"), PROFILES["conte"])
for k, v in prof.items(): meta.setdefault(k, v)
meta.pop("pitch", None); meta.pop("tempo", None)  # anciens réglages rubberband (voix tom) : abandonnés
speed = a.speed or meta.get("length_scale", 0.85)
pad = meta.get("pad", 0.12)
if meta.get("engine") == "supertonic":
    import sherpa_onnx
    tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
        supertonic=sherpa_onnx.OfflineTtsSupertonicModelConfig(
            duration_predictor=ST + "duration_predictor.int8.onnx", text_encoder=ST + "text_encoder.int8.onnx",
            vector_estimator=ST + "vector_estimator.int8.onnx", vocoder=ST + "vocoder.int8.onnx", tts_json=ST + "tts.json",
            unicode_indexer=ST + "unicode_indexer.bin", voice_style=ST + "voice.bin"),
        num_threads=os.cpu_count() or 2, provider="cpu")))
    sr = tts.sample_rate
    def synth(text, b):
        g = sherpa_onnx.GenerationConfig(); g.sid = int(b.get("sid", meta["sid"])); g.num_steps = int(meta.get("steps", 12))
        g.speed = float(b.get("speed", meta.get("speed", 1.15))); g.extra["lang"] = "fr"
        return np.array(tts.generate(text, g).samples, dtype=np.float32)
else:
    voice = PiperVoice.load(a.voice or meta["voice"])
    sr = voice.config.sample_rate
    def synth(text, b):
        cfg = SynthesisConfig(length_scale=b.get("length_scale", speed), noise_scale=meta.get("noise_scale", 0.6),
                              noise_w_scale=meta.get("noise_w", 0.7), speaker_id=meta.get("speaker"))
        parts = [np.frombuffer(c.audio_int16_bytes, dtype=np.int16).astype(np.float32) / 32768 for c in voice.synthesize(text, syn_config=cfg)]
        return np.concatenate(parts) if parts else np.zeros(0, np.float32)
fit = json.load(open(a.fit)) if a.fit else None
os.makedirs(os.path.join(a.out, "beats"), exist_ok=True)

def psola(x, shift, rng, tempo):
    """Hauteur (shift), amplitude de l'intonation autour de la médiane (rng) et débit (tempo),
    par PSOLA de Praat : formants conservés, pas d'effet « chipmunk »."""
    import parselmouth
    from parselmouth.praat import call
    if shift == 1 and rng == 1 and tempo == 1: return x
    snd = parselmouth.Sound(x.astype(np.float64), sampling_frequency=sr)
    man = call(snd, "To Manipulation", 0.01, 75, 450)
    pt = call(man, "Extract pitch tier")
    n = call(pt, "Get number of points")
    pts = [(call(pt, "Get time from index", i + 1), call(pt, "Get value at index", i + 1)) for i in range(n)]
    if pts:
        med = float(np.median([f for _, f in pts]))
        call(pt, "Remove points between", 0, snd.duration)
        for t, f in pts:
            call(pt, "Add point", t, med * shift * (f / med) ** rng)
        call([pt, man], "Replace pitch tier")
    if tempo != 1:
        dt = call(man, "Extract duration tier"); call(dt, "Add point", 0, 1 / tempo); call([dt, man], "Replace duration tier")
    return call(man, "Get resynthesis (overlap-add)").values[0].astype(np.float32)

def ff(x, f):
    r = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "-", "-af", ",".join(f),
                        "-f", "f32le", "-"], input=x.astype(np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32)

def voice_fx(x):
    """Raccourcit les pauses internes, PSOLA (hauteur/intonation/débit), passe-bas et de-esser
    pour enlever le grésillement aigu des voix de synthèse."""
    if meta.get("maxpause"):
        x = ff(x, [f"silenceremove=stop_periods=-1:stop_duration={meta['maxpause']}:stop_threshold=-40dB"])
    if meta.get("engine") != "supertonic":
        x = psola(x, meta.get("shift", 1.0), meta.get("range", 1.0), meta.get("ptempo", 1.0))
    f = []
    if meta.get("lowpass"): f.append(f"lowpass=f={meta['lowpass']}:poles=2")
    f.append("deesser=i=0.6:m=0.5:f=0.5")
    return ff(x, f)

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
        raw = synth(say, b)
        audio = trim(voice_fx(raw)) if len(raw) else audio
    dur = max(b.get("min", meta.get("min", 0.85)), len(audio) / sr + pad) + b.get("hold", 0.0)
    if fit:
        # même durée de beat, et voix calée sur la durée d'origine pour que les sous-titres mot à mot restent synchro
        dur = fit[i]["dur"]; target = min(fit[i]["voice"], dur - 0.06)
        if len(audio) and target > 0.2:
            audio = ff(audio, [f"atempo={min(2.0, max(0.8, len(audio) / sr / target)):.4f}"])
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
