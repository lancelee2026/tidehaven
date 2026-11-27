"""Capture original artifacts into an empty baseline directory. Never write to either source."""
import gzip
import hashlib
import json
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
home, reef = (Path(p).resolve() for p in sys.argv[1:3])
base = root / 'baselines'
if (base / 'manifest.json').exists():
    sys.exit('Baseline already exists.')
def digest(path):
    return hashlib.file_digest(path.open('rb'), 'sha256').hexdigest()
def git(*args):
    return subprocess.check_output(['git', '-C', str(reef), *args], text=True).strip()
assert not git('diff', 'HEAD', '--name-only'), 'Reef has modified tracked files'
commit = git('rev-parse', 'HEAD')
home_zip = base / 'northlight-handoff.zip'
shutil.copyfile(home / 'delivery/北岬守望屋-交接.zip', home_zip)
with zipfile.ZipFile(home_zip) as z:
    for item in z.infolist():
        rel = Path(item.filename).relative_to('北岬守望屋')
        if not item.is_dir():
            assert hashlib.sha256(z.read(item)).hexdigest() == digest(home / rel), rel
reef_zip = base / 'reef-preview.zip'
shutil.copyfile(reef / 'dist/visual-lab/reef-canyon-preview.zip', reef_zip)
expected = json.loads((reef / 'dist/visual-lab/reef-canyon-preview.json').read_text())
assert digest(reef_zip) == expected['sha256']
subprocess.run(['git', '-C', str(reef), 'archive', '--format=tar.gz',
                f'--output={base / "reef-source.tar.gz"}', commit], check=True)
# All static home assets and index.html are already in the handoff. Only its split JS is extra.
(base / 'cabin.js.gz').write_bytes(gzip.compress((home / 'dist/cabin.js').read_bytes(), mtime=0))
def tree(folder):
    return {f.relative_to(folder).as_posix(): digest(f) for f in sorted(folder.rglob('*'))
            if f.is_file() and f.name != '.DS_Store'}
manifest = {'reefCommit': commit, 'files': {p.name: digest(p) for p in sorted(base.iterdir()) if p.is_file()},
            'homeWeb': tree(home/'dist'), 'reefWeb': tree(reef/'dist/visual-lab/reef-canyon-compact')}
(base/'manifest.json').write_text(json.dumps(manifest, indent=2, ensure_ascii=False)+'\n')

for archive in base.iterdir():
    if archive.suffix in {'.zip','.gz'}:
        archive.chmod(0o444)
