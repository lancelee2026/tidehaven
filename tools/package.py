"""Package the checked-in integration, sealed baselines, playable build and real test captures."""
import json
import subprocess
import zipfile
from pathlib import Path
from build import ROOT, assemble, sha

def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, text=True).strip()
if git('status', '--porcelain', '--untracked-files=normal'):
    raise SystemExit('Commit the integration sources before preparing the handoff.')
assemble()
release = ROOT/'release'
release.mkdir(exist_ok=True)
bundle = release/'history.bundle'
subprocess.run(['git','bundle','create',str(bundle),'HEAD','--branches'],cwd=ROOT,check=True)
commit=git('rev-parse','HEAD')
version = '0.1.0'
info = {'product':'海下拾光', 'version':version, 'stage':'HS09 T00', 'commit':commit,
        'branch':git('branch','--show-current'), 'frozenManifestSHA256':sha(ROOT/'baselines/manifest.json')}
(release/'BUILD_ID.json').write_text(json.dumps(info,ensure_ascii=False,indent=2)+'\n')
tracked = [ROOT / name for name in subprocess.check_output(
    ['git','ls-files','-z'],cwd=ROOT).decode().split('\0') if name and name!='.gitignore']
files = set(tracked)
for folder in ['baselines','build','qa/evidence']:
    for path in (ROOT/folder).rglob('*'):
        if path.is_file() and not path.name.startswith('.') and '-in-progress' not in path.name and '-failure' not in path.name:
            files.add(path)
evidence = ROOT/'qa/evidence'
for mode in ['tour','cycles','bag']:
    if not json.loads((evidence/f'{mode}.json').read_text()).get('pass'):
        raise ValueError('Failed verification for '+mode)
if not (evidence/'小屋与浅礁-无剪辑.mp4').is_file():
    raise FileNotFoundError('Missing final recording')
prefix = '海下拾光-HS09-T00/'
result = release/f'海下拾光-HS09-T00-{version}.zip'
temp = result.with_suffix('.partial')
with zipfile.ZipFile(temp,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=5) as archive:
    for path in sorted(files):
        method = zipfile.ZIP_STORED if path.suffix.lower() in {'.zip','.gz','.jpg','.webp','.png','.webm','.mp4'} else zipfile.ZIP_DEFLATED
        archive.write(path, prefix+path.relative_to(ROOT).as_posix(),compress_type=method)
    for p in [bundle,release/'BUILD_ID.json']:
        archive.write(p, prefix+p.name)
with zipfile.ZipFile(temp) as archive:
    broken = archive.testzip()
    if broken: raise IOError(broken)
temp.replace(result)
print(result, result.stat().st_size, sha(result))
