#!/usr/bin/env python3
"""Sets the password of the teacher view: python3 site/passwort.py (asks for it twice), then build and push.

Only a salt and a slow hash (PBKDF2) are written to site/lehrkraft.yaml, never the password itself. This repository is
public, so take a password that nobody can guess and that you use nowhere else."""
import base64
import getpass
import hashlib
import os
import sys
from pathlib import Path

DATEI = Path(__file__).resolve().parent / "lehrkraft.yaml"
RUNDEN = 600_000


def eintrag(passwort, salz=None, runden=RUNDEN):
    salz = salz or os.urandom(16)
    b64 = lambda b: base64.b64encode(b).decode()
    return {"salz": b64(salz), "runden": runden, "pruef": b64(hashlib.pbkdf2_hmac("sha256", passwort.strip().encode(), salz, runden))}


def main():
    if sys.stdin.isatty():
        p = getpass.getpass("New password: ")
        if p != getpass.getpass("Once more: "):
            sys.exit("The two passwords are different. Nothing was changed.")
    else:
        p = sys.stdin.readline()
    if len(p.strip()) < 10:
        sys.exit("Please take at least 10 characters. Nothing was changed.")
    e = eintrag(p)
    DATEI.write_text("# Password of the teacher view, only as a salted hash. Change it with: python3 site/passwort.py\n"
                     f'salz: "{e["salz"]}"\nrunden: {e["runden"]}\npruef: "{e["pruef"]}"\n', encoding="utf-8")
    print(f"written: {DATEI}")


if __name__ == "__main__":
    main()
