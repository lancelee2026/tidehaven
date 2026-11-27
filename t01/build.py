"""Build the T01 region renderers from the two fixed original source archives."""
from pathlib import Path
import shutil,sys,tarfile,zipfile,subprocess,os
t=Path(__file__).resolve().parent
root=t.parent
sys.path.insert(0,str(root/'tools'))
from build import manifest,BASE
manifest()
work=root/'work/t01'
out=root/'build-t01'
home=work/'home'
reef=work/'reef'
s=reef/'apps/blue-hour/studies/reef-canyon'
home.mkdir(parents=True,exist_ok=True);reef.mkdir(parents=True,exist_ok=True)
with zipfile.ZipFile(BASE/'northlight-handoff.zip') as z:
 for f in z.namelist():
  p=Path(*Path(f).parts[1:])
  if p.parts and p.parts[0]!='delivery':
   target=home/p;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(z.read(f))
with tarfile.open(BASE/'reef-source.tar.gz') as z:z.extractall(reef,filter='data')
def run(args,where):subprocess.run(args,cwd=where,check=True)
for folder,cache in [(home,root.parent),(reef,root/'work/reproduction/reef'),(reef/'apps/blue-hour',root/'work/reproduction/reef/apps/blue-hour')]:
 if not (folder/'node_modules').exists():
  if (cache/'node_modules').is_dir():(folder/'node_modules').symlink_to(cache/'node_modules',target_is_directory=True)
  else:run(['npm','install'],folder)
for name,folder in [('home',home),('reef',reef)]:run([sys.executable,str(t/f'prepare-{name}.py'),str(folder)],t)
for name in ['geo.js','world-driver.js','coast-art.js']:shutil.copy2(t/name,s/name)
with (s/'style.css').open('a') as f:f.write((t/'coast-ui.css').read_text())
run(['node','tools/build.mjs'],home)
run(['node','build.mjs','--compact'],s)
for source,dest in [(home/'dist','home'),(reef/'dist/visual-lab/reef-canyon-compact','dive'),(t/'art','t01-art')]:shutil.copytree(source,out/dest,dirs_exist_ok=True)
for name in ['index.html','world.js','geo.js']:shutil.copy2(t/name,out/name)
print(out)
