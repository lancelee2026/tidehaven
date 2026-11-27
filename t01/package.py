"""Package the branch source, immutable baselines, playable build and evidence."""
import hashlib
import json
from pathlib import Path
import subprocess
import zipfile

root = Path(__file__).resolve().parent.parent
release = root/'release'
release.mkdir(exist_ok=True)
destination = release/'海下拾光-T01-北岬海岸交接.zip'
name = '海下拾光-T01/'
def git(*args):
    return subprocess.check_output(['git', *args],cwd=root)
files = {root/p for p in git('ls-files','-z').decode().split('\0') if p}
for folder in ['baselines','build-t01']:
    files.update(p for p in (root/folder).rglob('*') if p.is_file() and p.name!='.DS_Store')
movie = root/'qa/t01/北岬-往返实机.mp4'
files.add(movie)
bundle = release/'T01-history.bundle'
subprocess.run(['git','bundle','create',str(bundle),'t01/coastal-world','t00/dual-scene'],cwd=root,check=True)
commit = git('rev-parse','HEAD').decode().strip()
with zipfile.ZipFile(destination,'w',zipfile.ZIP_DEFLATED,compresslevel=2) as out:
    for f in sorted(files):
        out.write(f, name+f.relative_to(root).as_posix())
    out.write(bundle,name+'history.bundle')
    out.writestr(name+'BUILD_ID.json',json.dumps({'branch':'t01/coastal-world','commit':commit},indent=2))
with zipfile.ZipFile(destination) as archive:
    assert archive.testzip() is None
    for required in ['build-t01/index.html','qa/t01/北岬-往返实机.mp4','docs/T01-交接.md','baselines/northlight-handoff.zip','baselines/reef-source.tar.gz','启动试玩.command']:
        assert name+required in archive.namelist()
with destination.open('rb') as stream:
    print(destination,destination.stat().st_size,hashlib.file_digest(stream,'sha256').hexdigest())
