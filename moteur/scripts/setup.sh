#!/usr/bin/env bash
# Installe ce qu'il faut pour le skill (une seule fois par machine/session).
set -e
pip install -q --break-system-packages piper-tts praat-parselmouth playwright numpy pillow 2>/dev/null || pip install -q piper-tts praat-parselmouth playwright numpy pillow
# Navigateur : Chrome système s'il existe, sinon Chromium de Playwright
if ! [ -x /usr/bin/google-chrome ] && ! [ -x /usr/bin/chromium ]; then python3 -m playwright install chromium; fi
# three.js est fourni dans scripts/three.module.js : rien à installer pour la 3D
# Voix française "Tom" (Piper, ONNX) hébergée sur les releases GitHub de sherpa-onnx
V=~/voices/fr_FR-tom-medium
if [ ! -f "$V/fr_FR-tom-medium.onnx" ]; then
  mkdir -p ~/voices && cd ~/voices
  curl -sL -o tom.tar.bz2 https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-fr_FR-tom-medium.tar.bz2
  tar xjf tom.tar.bz2 && rm tom.tar.bz2 && mv vits-piper-fr_FR-tom-medium fr_FR-tom-medium
fi
# Voix humaine (profils "conte" et "timothee") : Supertonic 3 (licence modèle OpenRAIL-M), via sherpa-onnx
pip install -q --break-system-packages "sherpa-onnx>=1.12" soundfile 2>/dev/null || true
S=~/voices/sherpa-onnx-supertonic-3-tts-int8-2026-05-11
if [ ! -f "$S/vocoder.int8.onnx" ]; then
  mkdir -p ~/voices && cd ~/voices
  curl -sL https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2 | tar xj
fi
# Voix de secours (profil "piper") : UPMC
U=~/voices/vits-piper-fr_FR-upmc-medium
if [ ! -f "$U/fr_FR-upmc-medium.onnx" ]; then
  mkdir -p ~/voices && cd ~/voices
  curl -sL https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-fr_FR-upmc-medium.tar.bz2 | tar xj
fi
# Polices utilisées : Anton (sous-titres), Inter (interfaces)
fc-list | grep -qi anton || echo "ATTENTION : police Anton absente (sous-titres moins fidèles)"
echo "prêt"
