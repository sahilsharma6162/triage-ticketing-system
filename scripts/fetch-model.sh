#!/bin/sh
set -eu
zip=distilbert-five-labels.zip
sha=e8d7e51933eacf294ffa4d160090808b42e05aca24ab4be81ded8aa7a5354982
mkdir -p models
if [ ! -e "models/$zip" ]; then
  tmp=$(mktemp models/download.XXXXXX)
  curl -fsSL --retry 3 "https://github.com/sahilsharma6162/triage-ticketing-system/releases/download/distilbert-v1/$zip" -o "$tmp"
  echo "$sha  $tmp" | shasum -a 256 -c -
  mv -n "$tmp" "models/$zip"
fi
echo "$sha  models/$zip" | shasum -a 256 -c -
unzip -nq "models/$zip" -d models
python3 - <<'PY'
from zipfile import ZipFile
from pathlib import Path
with ZipFile('models/distilbert-five-labels.zip') as z:
    for name in z.namelist():
        with z.open(name) as expected, (Path('models')/name).open('rb') as actual:
            while True:
                block=expected.read(1048576)
                if block!=actual.read(1048576):
                    raise ValueError('Local model differs from release: '+name)
                if not block:
                    break
PY
