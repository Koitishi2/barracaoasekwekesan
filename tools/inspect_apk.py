"""Inspect Android APK weight and optionally verify the offline-model variant."""
import argparse
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

parser = argparse.ArgumentParser()
parser.add_argument("apk", type=Path)
parser.add_argument("--variant", choices=("full", "lite"))
args = parser.parse_args()
with ZipFile(args.apk) as apk:
    entries = apk.infolist()
    groups = defaultdict(int)
    for item in entries:
        if item.filename.endswith("/"):
            continue
        key = ("native/" + item.filename.split("/")[1]) if item.filename.startswith("lib/") else item.filename
        groups[key] += item.compress_size
    model = any(x.filename.endswith("vosk-pt.zip") for x in entries)
    native = any(x.filename.endswith(".so") for x in entries)
    print(f"APK: {args.apk.stat().st_size / 1048576:.2f} MiB")
    print(f"Modelo offline: {model}; bibliotecas nativas: {native}")
    for key, size in sorted(groups.items(), key=lambda x: -x[1])[:12]:
        print(f"{size / 1048576:6.2f} MiB  {key}")
    if args.variant == "full" and not (model and native):
        raise SystemExit("Variante completa sem modelo ou bibliotecas.")
    if args.variant == "lite" and (model or native):
        raise SystemExit("Variante leve contém modelo ou bibliotecas nativas.")
