#!/usr/bin/env bash
# Installe ce qu'il faut pour le skill (une seule fois par machine/session).
set -e
pip install -q --break-system-packages piper-tts playwright numpy pillow 2>/dev/null || pip install -q piper-tts playwright numpy pillow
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
# Polices utilisées : Anton (sous-titres), Inter (interfaces)
fc-list | grep -qi anton || echo "ATTENTION : police Anton absente (sous-titres moins fidèles)"
echo "prêt"
