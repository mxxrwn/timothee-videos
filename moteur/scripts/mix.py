#!/usr/bin/env python3
"""Bande son SANS MUSIQUE (contenu halal) : voix off + ambiances naturelles par lieu + bruitages non musicaux.

usage: python3 mix.py story.json OUTDIR   (OUTDIR contient timeline.json, narration.wav, video_muette.mp4)

Ambiances : AUCUNE par défaut (voix seule). "amb": "auto" (sur l'histoire ou un beat) = selon la scène, ou un nom :
  vent (nuit, vent doux + tic-tac d'horloge), couloir (brouhaha d'élèves), classe (brouhaha calme),
  gymnase (grande salle, brouhaha + écho), wc (ventilation + gouttes), piece (silence de pièce), aucun.
Bruitages "sfx" (tous non musicaux) : pop, whoosh, ding (= tap de notification), boing (= choc de ballon),
  thud, rip, heart, type — chaîne ou [nom, décalage_s]. Les étiquettes (tags) déclenchent un "pop".
Aucun instrument, aucune mélodie : uniquement du bruit filtré et des chocs courts.
"""
import json, os, subprocess, sys, wave
import numpy as np

SR = 44100
story = json.load(open(sys.argv[1], encoding="utf-8")); out = sys.argv[2]
tl = json.load(open(os.path.join(out, "timeline.json")))
total = tl[-1]["start"] + tl[-1]["dur"]
N = int(total * SR) + SR
rng = np.random.default_rng(3)

def env(n, a=0.005, d=0.3):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / d)

def lowpass(x, k):  # moyenne glissante = passe-bas simple
    return np.convolve(x, np.ones(k) / k, "same")

def slow_lfo(n, rate, seed):
    r = np.random.default_rng(seed); pts = r.random(int(n / SR * rate) + 3)
    return np.interp(np.arange(n), np.linspace(0, n, len(pts)), pts)

def babble(n, seed, level):
    # brouhaha : bruit filtré dans la bande de la voix, modulé comme des conversations lointaines
    r = np.random.default_rng(seed); x = r.standard_normal(n)
    band = lowpass(x, 6) - lowpass(x, 60)
    mod = sum(np.clip(slow_lfo(n, 4 + k, seed + k) * 1.6 - 0.5, 0, 1) for k in range(5)) / 5
    return band * (0.4 + mod) * level

def ambience(kind, dur, seed):
    n = int(dur * SR); t = np.arange(n) / SR; r = np.random.default_rng(seed)
    if kind == "aucun": return np.zeros(n)
    room = lowpass(r.standard_normal(n), 120) * 0.25  # souffle de pièce
    if kind == "vent":
        wind = lowpass(r.standard_normal(n), 300) * (0.5 + slow_lfo(n, 0.3, seed)) * 1.6
        tick = np.zeros(n); c = (r.standard_normal(220) * np.exp(-np.arange(220) / 25))
        for s in np.arange(0.5, dur, 1.0): i = int(s * SR); tick[i:i + 220] += c[: max(0, n - i)] * 0.18
        return room + wind + tick
    if kind == "couloir": return room + babble(n, seed, 0.55)
    if kind == "classe": return room + babble(n, seed, 0.22)
    if kind == "gymnase":
        b = babble(n, seed, 0.6); echo = np.zeros(n); d = int(0.12 * SR); echo[d:] = b[:-d] * 0.5
        return room + b + echo
    if kind == "wc":
        hum = lowpass(r.standard_normal(n), 40) * 0.6
        drip = np.zeros(n)
        for s in np.arange(0.7, dur, 2.3):
            i = int(s * SR); m = int(0.05 * SR); tt = np.arange(m) / SR
            d = np.sin(2 * np.pi * np.cumsum(900 - 6000 * tt) / SR) * np.exp(-tt * 70) * 0.25; drip[i:i + m] += d[: max(0, n - i)]
        return room + hum + drip
    return room  # piece

AUTO = {"toilet": "wc", "hallway": "couloir", "trash": "couloir", "gym": "gymnase", "classroom": "classe",
        "notebook": "classe", "bedroom": "vent", "bar": "vent", "chat": "piece", "stat": "piece", "choice": "piece", "end": "piece"}

# segments d'ambiance continus (on enchaîne avec fondu de 0,3 s)
amb = np.zeros(N, np.float32); runs = []
for b, x in zip(story["beats"], tl):
    # par défaut AUCUN fond sonore (voix seule, sans souffle) ; "amb": "auto" ou un nom pour en remettre
    k = b.get("amb", story.get("amb", "aucun"))
    if k == "auto": k = AUTO.get(b.get("scene") or (b.get("ui") or {}).get("type"), "piece")
    if runs and runs[-1][0] == k: runs[-1][2] = x["start"] + x["dur"]
    else: runs.append([k, x["start"], x["start"] + x["dur"]])
for j, (k, st, en) in enumerate(runs):
    seg = ambience(k, en - st + 0.3, 11 + j).astype(np.float32)
    f = int(0.3 * SR); fade = np.ones(len(seg), np.float32); fade[:f] = np.linspace(0, 1, f); fade[-f:] = np.linspace(1, 0, f)
    s = int(st * SR); amb[s:s + len(seg)] += (seg * fade)[: N - s]
amb = amb / max(1e-6, np.percentile(np.abs(amb), 99.5)) if np.any(amb) else amb

# bruitages non musicaux
def sfx(name):
    if name == "pop":  # petit clic sec
        n = int(0.06 * SR); x = lowpass(rng.standard_normal(n), 10)  # « tok » doux, sans aigus
        return x * env(n, 0.001, 0.012) * 1.2
    if name == "whoosh":
        n = int(0.38 * SR); x = lowpass(rng.standard_normal(n), 18)
        return x * np.sin(np.pi * np.arange(n) / n) ** 2 * 0.7
    if name == "ding":  # tap de notification (double clic feutré)
        n = int(0.2 * SR); out = np.zeros(n); c = lowpass(rng.standard_normal(600), 3) * np.exp(-np.arange(600) / 60)
        c = lowpass(c, 12); out[:600] += c * 0.9; out[int(0.09 * SR):int(0.09 * SR) + 600] += c * 0.6; return out
    if name in ("boing", "thud"):  # choc sourd (ballon, chute)
        n = int(0.35 * SR); t = np.arange(n) / SR
        body = lowpass(rng.standard_normal(n), 40) * np.exp(-t * 18) * 3
        return (body + rng.standard_normal(n) * env(n, 0.0005, 0.01) * 0.4) * (0.9 if name == "thud" else 0.7)
    if name == "rip":
        n = int(0.45 * SR); x = rng.standard_normal(n); x = x - lowpass(x, 6)
        g = lowpass((rng.random(n) > 0.6).astype(float), 120)
        return x * g * np.sin(np.pi * np.arange(n) / n) * 0.6
    if name == "heart":  # battements de cœur (son naturel)
        n = int(0.9 * SR); out = np.zeros(n); m = int(0.18 * SR)
        th = lowpass(rng.standard_normal(m), 60) * np.exp(-np.arange(m) / SR * 25) * 4
        for s in (0, int(0.25 * SR)): out[s:s + m] += th
        return out * 0.9
    if name == "type":
        n = int(0.6 * SR); out = np.zeros(n)
        for k in range(7):
            s = int(k * 0.08 * SR); c = rng.standard_normal(300) * np.exp(-np.arange(300) / 40) * 0.25; out[s:s + 300] += c
        return out
    return np.zeros(1)

fx = np.zeros(N, np.float32)
def put(name, t):
    x = sfx(name).astype(np.float32); s = int(t * SR); fx[s:s + len(x)] += x[: max(0, N - s)]
for b, x in zip(story["beats"], tl):
    for e in b.get("sfx", []):
        name, off = (e, 0.0) if isinstance(e, str) else (e[0], e[1])
        put(name, x["start"] + off)
    for tg in b.get("tags", []):
        put("pop", x["start"] + tg.get("delay", 0.12))

# voix
with wave.open(os.path.join(out, "narration.wav")) as w:
    vsr = w.getframerate(); v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
v = np.interp(np.arange(int(len(v) * SR / vsr)) / SR, np.arange(len(v)) / vsr, v).astype(np.float32)
voice = np.zeros(N, np.float32); voice[: min(N, len(v))] = v[:N]
envv = lowpass(np.abs(voice), int(0.15 * SR))
duck = 1 - 0.5 * np.clip(envv / 0.05, 0, 1)      # l'ambiance baisse quand la voix parle
mix = voice * 1.0 + amb * 0.07 * duck + fx * 0.6
fo = int(1.0 * SR); mix[int(total * SR) - fo:int(total * SR)] *= np.linspace(1, 0, fo); mix[int(total * SR):] = 0
mix = mix / max(1e-6, np.max(np.abs(mix))) * 0.95
st = np.stack([mix, mix], 1)
with wave.open(os.path.join(out, "mix.wav"), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st * 32767).astype(np.int16).tobytes())
vid = os.path.join(out, "video_muette.mp4")
if os.path.exists(vid):
    final = os.path.join(out, "video_finale.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", vid, "-i", os.path.join(out, "mix.wav"), "-map", "0:v", "-map", "1:a",
                    "-c:v", "libx264", "-crf", "20", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k",
                    "-af", "lowpass=f=9000,loudnorm=I=-14:TP=-1.5:LRA=11", "-shortest", "-movflags", "+faststart", final], check=True)
    print("ok", final)
else:
    print("mix.wav prêt (pas encore de vidéo)")
