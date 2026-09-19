#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Baut index.html aus template.html + districts.json.

Reine Python-Standardbibliothek, fuer den gepinnten Docker-build-Service:
    docker compose run --rm build

template.html ist das bearbeitbare Quell-Template (NICHT index.html editieren);
der Scraper patcht die AUTO-Marker in template.html.
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent
html = (ROOT / "template.html").read_text(encoding="utf-8")
districts = (ROOT / "districts.json").read_text(encoding="utf-8")
html = html.replace("__DISTRICTS__", districts)
(ROOT / "index.html").write_text(html, encoding="utf-8")
print("written index.html bytes:", len(html.encode("utf-8")))
