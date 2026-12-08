"""Prepare a release from the repository root. No dependencies."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("version", type=int)
version = parser.parse_args().version
if version < 1:
    parser.error("version must be positive")
for filename in ["index.html", "app.js", "offline.js", "sw.js"]:
    path = root / filename
    source = re.sub(r"\?v=\d+", f"?v={version}", path.read_text())
    source = re.sub(r"(const (?:VERSION|version)=')\d+(')", rf"\g<1>{version}\2", source)
    path.write_text(source)
worker = root / "sw.js"
source = worker.read_text()
paths = re.findall(r"'([^']+)'", re.search(r"const paths=\[(.*?)\];", source)[1])
hashes = {}
for url in paths:
    digest = hashlib.sha256((root / url.split("?")[0]).read_bytes()).digest()
    hashes[url] = "sha256-" + base64.b64encode(digest).decode()
source = re.sub(r"const integrity=.*?; // release hashes",
                "const integrity=" + json.dumps(hashes) + "; // release hashes", source)
worker.write_text(source)
