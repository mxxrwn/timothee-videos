#!/usr/bin/env python3
"""Rendu image par image du moteur SVG (engine.html) avec Chrome headless -> MP4.

usage:
  python3 render.py story.json timeline.json OUTDIR                # vidéo complète (sans son)
  python3 render.py story.json timeline.json OUTDIR --stills 1.2,8  # images de contrôle (PNG)
  python3 render.py story.json timeline.json OUTDIR --beats 10-14   # ne re-rend que ces beats
Le son se pose ensuite avec mix.py.
"""
import argparse, functools, http.server, json, os, shutil, socketserver, subprocess, sys, threading
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
FPS = 30

ap = argparse.ArgumentParser()
ap.add_argument("story"); ap.add_argument("timeline"); ap.add_argument("out")
ap.add_argument("--stills", default=None)
ap.add_argument("--beats", default=None, help="ex: 3-7 : re-rend seulement les segments de ces beats")
ap.add_argument("--page", default="engine.html", help="engine.html (personnages, décors SVG) ou monde.html (monde 3D en blocs)")
a = ap.parse_args()
a.out = os.path.abspath(a.out)

story = json.load(open(a.story, encoding="utf-8"))
tl = json.load(open(a.timeline))
os.makedirs(a.out, exist_ok=True)
web = os.path.join(a.out, "_web"); os.makedirs(web, exist_ok=True)
for f in ("engine.html", "engine.js", "engine3d.js", "monde.html", "monde.js"):
    shutil.copy(os.path.join(HERE, f), web)
# three.js (module ES) fourni à côté des scripts
for cand in (os.path.join(HERE, "three.module.js"),):
    if os.path.exists(cand): shutil.copy(cand, os.path.join(web, "three.module.js")); break
else: print("three.js absent : personnages en 2D (lancer setup.sh)")
if not os.path.exists(os.path.join(web, "grain.png")):
    rng = np.random.default_rng(7)
    g = (rng.random((1060, 640)) * 255).astype(np.uint8)
    Image.fromarray(g, "L").resize((1280, 2120), Image.NEAREST).save(os.path.join(web, "grain.png"))

total = tl[-1]["start"] + tl[-1]["dur"]

# petit serveur local : les modules ES (three.js) ne se chargent pas en file://
Handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=web)
Handler.log_message = lambda *a, **k: None
srv = socketserver.TCPServer(("127.0.0.1", 0), Handler); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()

def chrome_path():
    for p in ("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"):
        if os.path.exists(p): return p
    return None

with sync_playwright() as pw:
    exe = chrome_path()
    ARGS = ["--force-color-profile=srgb", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
    br = pw.chromium.launch(executable_path=exe, args=ARGS) if exe else pw.chromium.launch(args=ARGS)
    VW, VH = (720, 1280) if a.page == "monde.html" else (1080, 1920)
    pg = br.new_page(viewport={"width": VW, "height": VH}, device_scale_factor=1)
    pg.on("console", lambda m: m.type in ("error", "warning") and print("console:", m.text[:300]))
    pg.on("pageerror", lambda e: print("pageerror:", str(e)[:300]))
    pg.goto(f"http://127.0.0.1:{PORT}/{a.page}"); pg.wait_for_function("window.engineReady === true", timeout=60000)
    pg.evaluate("([s,t]) => setData(s,t)", [story, tl])
    pg.evaluate("document.fonts.ready")
    pg.evaluate("render(0.5)"); pg.wait_for_timeout(400)  # charge polices + grain

    if a.stills:
        for ts in a.stills.split(","):
            t = float(ts); pg.evaluate(f"render({t})")
            p = os.path.join(a.out, f"still_{t:07.2f}.png"); pg.screenshot(path=p)
            print(p)
        br.close(); sys.exit(0)

    # segments = suites de beats de la même scène (max ~12 s) -> un fichier par segment
    segs, cur = [], [0]
    for i in range(1, len(tl)):
        b, pb = story["beats"][i], story["beats"][i - 1]
        same = b.get("scene") == pb.get("scene") and not b.get("cut")
        if same and tl[i]["start"] - tl[cur[0]]["start"] < 12: cur.append(i)
        else: segs.append(cur); cur = [i]
    segs.append(cur)
    only = None
    if a.beats:
        lo, hi = (int(x) for x in a.beats.split("-")); only = set(range(lo, hi + 1))

    files = []
    for k, seg in enumerate(segs):
        f0 = round(tl[seg[0]]["start"] * FPS)
        last = seg[-1]
        f1 = round((tl[last]["start"] + tl[last]["dur"]) * FPS) if last < len(tl) - 1 else round(total * FPS)
        name = os.path.join(a.out, f"seg_{k:03d}.mp4"); files.append(name)
        if only is not None and not (set(seg) & only) and os.path.exists(name): continue
        tmp = os.path.join(a.out, f"seg_{k:03d}.tmp.mp4")
        ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "-",
                               "-vf", "scale=1080:1920:flags=lanczos", "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", str(FPS), tmp],
                              stdin=subprocess.PIPE)
        for f in range(f0, f1):
            pg.evaluate(f"render({f / FPS})")
            ff.stdin.write(pg.screenshot(type="jpeg", quality=92))
        ff.stdin.close()
        if ff.wait() == 0: os.replace(tmp, name)
        else: sys.exit(f"ffmpeg a échoué sur le segment {k}")
        print(f"segment {k + 1}/{len(segs)} ({(f1 - f0) / FPS:.1f} s)", flush=True)
    br.close()

with open(os.path.join(a.out, "concat.txt"), "w") as f:
    for n in files: f.write(f"file '{os.path.abspath(n)}'\n")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", os.path.join(a.out, "concat.txt"), "-c", "copy",
                os.path.join(a.out, "video_muette.mp4")], check=True)
print("ok", os.path.join(a.out, "video_muette.mp4"))
