#!/usr/bin/env bash
# One command before every push: builds the site, runs all tests and rebuilds docs/ (the live copy) with the German voice.
# The first run in a fresh clone installs what is missing (about 100 MB, kept in .venv/ and .piper/, both git-ignored).
#   site/pruefen.sh            everything
#   site/pruefen.sh schnell    build and tests only, docs/ stays as it is
set -euo pipefail
cd "$(dirname "$0")/.."
command -v pandoc >/dev/null && command -v ffmpeg >/dev/null || {
  apt-get update -q >/dev/null 2>&1 || true   # other package sources may be unreachable
  apt-get install -y -q --no-install-recommends pandoc ffmpeg python3-venv >/dev/null; }
[ -x .venv/bin/piper ] || { python3 -m venv .venv && .venv/bin/pip install -q piper-tts==1.8.0 pyyaml==6.0.3; }
.venv/bin/python -c "import segno" 2>/dev/null || .venv/bin/pip install -q segno==1.6.6   # QR codes of the worksheets
# the same voice as in .github/workflows/deploy.yml, pinned to a commit and checked by hash
stimme=de_DE-thorsten-medium.onnx
mkdir -p .piper
for f in $stimme $stimme.json; do
  [ -s ".piper/$f" ] || curl -fsSL --retry 3 -o ".piper/$f" \
    "https://huggingface.co/rhasspy/piper-voices/resolve/b4e358ffcb232591bf73a540e70f7de528e4174a/de/de_DE/thorsten/medium/$f"
done
(cd .piper && sha256sum -c --quiet <<'SUMS'
7e64762d8e5118bb578f2eea6207e1a35a8e0c30595010b666f983fc87bb7819  de_DE-thorsten-medium.onnx
974adee790533adb273a1ac88f49027d2a1b8f0f2cf4905954a4791e79264e85  de_DE-thorsten-medium.onnx.json
SUMS
)
[ -f materials/bewerbungshelfer/Bewerbungen_erstellen.exe ] || materials/bewerbungshelfer/build_exe.sh

.venv/bin/python site/build.py
# three independent test runs side by side; each one must succeed
.venv/bin/python -m unittest discover -s site/tests -p 'test_*.py' 2>&1 | tail -25 & regeln=$!
node --test site/assets/*.test.js | grep -E '^(# (pass|fail)|not ok)' & js=$!
node site/tests/browser.cjs & browser=$!
# wait for all three before stopping: a test left behind would go on reading site/dist while the next build replaces it
gut=true; for lauf in $regeln $js $browser; do wait "$lauf" || gut=false; done
$gut || { echo "CHECKS FAILED"; exit 1; }
if [ "${1:-}" != "schnell" ]; then
  PIPER_MODEL=.piper/$stimme .venv/bin/python site/pages.py
fi
echo "all checks passed"
