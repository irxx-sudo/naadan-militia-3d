"""Package the existing build and verify the archive without changing source assets."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import hashlib,json
root=Path(__file__).resolve().parent.parent
prefix='Naadan-Militia-3D-V'+json.loads((root/'package.json').read_text())['version'].removesuffix('.0')
out=root.parent/(prefix+'.zip')
def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
files=[]
for part in root.iterdir():
    if part.name in ['node_modules','.git','verification','secrets','.DS_Store','.env','.env.local']: continue
    for p in part.rglob('*') if part.is_dir() else [part]:
        if p.is_file() and p.name not in ['.DS_Store'] and not p.name.endswith(('.log','.pyc','.zip','.pem','.key','.p12','.pfx')) and not (p.name.startswith('.env') and p.name!='.env.example'):
            files.append(p)
for path in (root/'public').rglob('*'):
    if path.name=='_headers':
        assert 'Content-Security-Policy:' in (root/'dist/_headers').read_text()
        continue
    if path.name in {'village.png','controls.png','combat.png','naadan-controls-atlas.png'}:
        assert (root/'dist/art'/path.with_suffix('.webp').name).exists()
        continue
    if path.is_file() and path.name!='.DS_Store':
        assert digest(path)==digest(root/'dist'/path.relative_to(root/'public')),path
for ext,n in [('models/*.glb',18),('audio/**/*.mp3',23),('sfx/*.mp3',21)]:
    assert len(list((root/'dist').glob(ext)))==n
assert digest(root/'server-dist/map_colliders.glb')==digest(root/'dist/models/map_colliders.glb')
for f in ['index.html','dist/index.html','dist/sw.js','server-dist/index.mjs','README.md','package-lock.json','DEPLOYMENT.md','client/main.ts','server/index.ts']:
    assert (root/f) in files
with ZipFile(out,'w',ZIP_DEFLATED,compresslevel=6) as z:
    for f in sorted(files):z.write(f,prefix+'/'+f.relative_to(root).as_posix())
    # A standalone archive has package.json at its root, unlike the parent repository.
    blueprint=root.parent/'render.yaml'
    if blueprint.exists() and not (root/'render.yaml').exists():
        z.writestr(prefix+'/render.yaml',blueprint.read_text().replace('    rootDir: game\n',''))
with ZipFile(out) as z:
    assert z.testzip() is None
    for f in files:
        assert z.read(prefix+'/'+f.relative_to(root).as_posix())==f.read_bytes()
out.with_suffix('.zip.sha256').write_text(digest(out)+'  '+out.name+'\n')
print('Archive verified',out.name,len(files),'files,',out.stat().st_size,'bytes')
