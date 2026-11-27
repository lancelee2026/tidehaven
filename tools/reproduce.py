"""Rebuild both sealed source snapshots, compare every runtime file and the portable home HTML."""
import argparse
import json
import shutil
import subprocess
import tarfile
import zipfile
from build import ROOT, BASE, check_tree, manifest, sha

from pathlib import Path
parser = argparse.ArgumentParser()
parser.add_argument('--installed-home', type=Path, help='Home project containing installed node_modules')
parser.add_argument('--installed-reef', type=Path, help='Reef repo containing both installed dependency trees')
args = parser.parse_args()
data = manifest()
work = ROOT/'work/reproduction'
home, reef = work/'北岬守望屋', work/'reef'
reef.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(BASE/'northlight-handoff.zip') as archive:
    archive.extractall(work)
with tarfile.open(BASE/'reef-source.tar.gz') as archive:
    archive.extractall(reef, filter='data')
def run(*args, cwd):
    subprocess.run(args, cwd=cwd, check=True)
for folder, installed in [(home, args.installed_home), (reef, args.installed_reef),
        (reef/'apps/blue-hour', args.installed_reef/'apps/blue-hour' if args.installed_reef else None)]:
    if installed:
        target = folder/'node_modules'
        source = (installed/'node_modules').resolve(strict=True)
        if target.resolve() == source:
            continue
        if target.exists():
            shutil.rmtree(target)
        shutil.copytree(source, target, symlinks=True,
                        ignore=shutil.ignore_patterns('.cache','.DS_Store'))
    else:
        run('npm', 'ci' if (folder/'package-lock.json').exists() else 'install', cwd=folder)
original = sha(home/'delivery/北岬守望屋.html')
run('node','tools/build.mjs',cwd=home)
run('node','tools/standalone.mjs',cwd=home)
check_tree(home/'dist', data['homeWeb'])
assert sha(home/'delivery/北岬守望屋.html') == original, 'Standalone home differs'
run('node','apps/blue-hour/studies/reef-canyon/build.mjs','--compact',cwd=reef)
check_tree(reef/'dist/visual-lab/reef-canyon-compact', data['reefWeb'])
print(json.dumps({'homeFiles':len(data['homeWeb']), 'homeStandaloneSHA256':original,
                  'reefFiles':len(data['reefWeb']), 'reefCommit':data['reefCommit']}, indent=2))
