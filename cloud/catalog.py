from pathlib import Path
import sys,json
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from planner import topics,core,ga,states,START,BASE
Path('dist').mkdir(exist_ok=True)
assert len(topics)==152 and len({t['resource'] for t in topics.values()})==75
Path('dist/catalog.json').write_text(json.dumps(dict(topics=topics,core=core,ga=ga,states=states,start=str(START),papers=[BASE+s for s in Path('sources/papers').read_text().splitlines()],baseline=json.loads(Path('sources/notices.json').read_text()))))
if __name__=='__main__' and '--release' in sys.argv:
    from package import package
    package('dist/source.zip')
