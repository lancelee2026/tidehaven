"""Assemble the isolated static web build without installing JS dependencies."""
import gzip
import hashlib
import json
import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'baselines'
def sha(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()
def manifest():
    m = json.loads((BASE / 'manifest.json').read_text())
    for file, expected in m['files'].items():
        if sha(BASE / file) != expected:
            raise ValueError(f'Baseline mismatch: {file}')
    return m
def check_tree(folder, expected):
    actual = {p.relative_to(folder).as_posix(): sha(p) for p in folder.rglob('*') if p.is_file() and p.name != '.DS_Store'}
    errors = sorted(k for k in actual.keys() | expected.keys() if actual.get(k) != expected.get(k))
    if errors:
        raise ValueError(f'{folder}: different files {errors}')
def assemble():
    data = manifest()
    build = ROOT/'build'
    build.mkdir(exist_ok=True)
    for folder in ['home', 'dive']:
        if (build/folder).exists():
            shutil.rmtree(build/folder)
        (build/folder).mkdir()
    with zipfile.ZipFile(BASE/'northlight-handoff.zip') as archive:
        for rel in data['homeWeb']:
            out = build/'home'/rel
            out.parent.mkdir(parents=True, exist_ok=True)
            if rel == 'cabin.js':
                out.write_bytes(gzip.decompress((BASE/'cabin.js.gz').read_bytes()))
            else:
                member = '北岬守望屋/' + (rel if rel == 'index.html' else 'public/'+rel)
                out.write_bytes(archive.read(member))
    with zipfile.ZipFile(BASE/'reef-preview.zip') as archive:
        archive.extractall(build/'dive')
    check_tree(build/'home', data['homeWeb'])
    check_tree(build/'dive', data['reefWeb'])
    js = build/'dive/reef.js'
    source = js.read_bytes()
    old, new = b'blue-hour.snorkel.v1', b'tidehaven.t00.snorkel.v1'
    if source.count(old) != 1:
        raise ValueError('Re-audit storage adapter after a reef update')
    js.write_bytes(source.replace(old, new))
    for name in ['home','dive']:
        page = build/name/'index.html'
        page.write_text(page.read_text().replace('<head>', '<head><script src="../bridge.js"></script>', 1))
    shutil.copytree(ROOT/'web', build, dirs_exist_ok=True)
    print('Built', build)
if __name__ == '__main__':
    assemble()
