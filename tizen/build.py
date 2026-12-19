#!/usr/bin/env python3
"""Packs tizen/app into SAKURA.wgt (unsigned: Apps2Samsung signs it for the TV it installs on).

Usage: tizen/build.py [output file]
"""
import sys
import zipfile
from pathlib import Path

app = Path(__file__).parent / "app"
out = Path(sys.argv[1] if len(sys.argv) > 1 else "SAKURA.wgt")
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(app.iterdir()):
        z.write(f, f.name)
print(out.resolve())
