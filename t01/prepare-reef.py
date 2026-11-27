"""Apply the T01 integration to an extracted copy of the pinned reef source."""
from pathlib import Path
import os
import shutil
import subprocess
import sys

here = Path(__file__).resolve().parent
scene = Path(sys.argv[1]).resolve() / "apps/blue-hour/studies/reef-canyon"
if not (scene / "catch-log.ts").is_file():
    raise SystemExit("Expected an extracted reef source tree")
patch = ["git", "apply", "--directory=.", "--unsafe-paths", "-p1", str(here/"reef-world.patch")]
# Run git outside a repository: an enclosing workspace might otherwise cause git
# to interpret paths from its root instead of the actual scene source directory.
def apply(*args):
    env = os.environ.copy()
    env['GIT_CEILING_DIRECTORIES'] = str(scene.parent)
    return subprocess.run([*patch[:2], *args, *patch[2:]], cwd=scene, env=env, capture_output=True, text=True)
if apply("--check").returncode == 0:
    result = apply()
    if result.returncode:
        raise SystemExit(result.stderr)
elif apply("--reverse","--check").returncode != 0:
    raise SystemExit("Reef source differs from the verified T01 patch: "+apply("--check").stderr)
shutil.copyfile(here/"reef-weather.ts",scene/"reef-weather.ts")
print("Prepared T01 Reef Canyon at",scene)
