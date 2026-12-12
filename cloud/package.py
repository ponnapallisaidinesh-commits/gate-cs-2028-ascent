"""Build a clean source snapshot. Never glob or package credentials, Git or study data."""
import re,zipfile,hashlib
REVIEWED_IMAGES={'screenshots/dashboard.png': 'f54c694e2da785e12a7c89af58e7a8a003f96e733e8c3d6bb27d1c2122c96cae', 'screenshots/mobile.png': '707a4949b66232f04b041dc4c170f61ce3e275372fe83c328f3c85034678279b'}
from pathlib import Path
def package(dest):
    files=Path('.release-files').read_text().splitlines()
    if len(set(files))!=len(files):raise ValueError('Duplicate paths')
    with zipfile.ZipFile(dest,'w',zipfile.ZIP_DEFLATED) as z:
        for name in files:
            p=Path(name)
            if p.is_absolute() or '..' in p.parts or not p.is_file() or p.resolve()!=Path.cwd()/p:
                raise ValueError('Unsafe or missing path: '+name)
            if p.parts[0] in ('data','.git','dist','node_modules') or p.suffix in ('.db','.zip','.pem','.key') or ('.env' in name and name!='.env.example'):
                raise ValueError('Excluded path: '+name)
            if name in REVIEWED_IMAGES:
                if hashlib.sha256(p.read_bytes()).hexdigest()!=REVIEWED_IMAGES[name]:
                    raise ValueError('Review changed screenshot before release')
                z.write(p)
                continue
            text=p.read_text()
            if re.search(r'sb_(?:secret|publishable)_[A-Za-z0-9_-]{24,}|-----BEGIN [A-Z ]*PRIVATE KEY|eyJhbGciOi[A-Za-z0-9_-]+\.|ghp_[a-zA-Z0-9]{36}',text):
                raise ValueError('Review possible credential: '+name)
            z.write(p)
    with zipfile.ZipFile(dest) as z:
        if z.testzip():raise ValueError('Bad archive')
    print(len(files),'source files verified')
if __name__=='__main__':
    Path('release').mkdir(exist_ok=True)
    package('release/ascent-source.zip')
