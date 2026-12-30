"""Keep the previous command usable. The four illustrations share one SVG generator."""
from pathlib import Path
import subprocess
subprocess.run(["node", "tools/build-mode-scenes.mjs"], cwd=Path(__file__).resolve().parents[1], check=True)
