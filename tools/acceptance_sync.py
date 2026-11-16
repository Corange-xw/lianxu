"""Run current-source tests and retain exact hashes; does not use user profiles."""
from pathlib import Path
from datetime import datetime,timezone
import hashlib,json,re,subprocess
ROOT=Path(__file__).resolve().parent.parent
VERSION=json.loads((ROOT/'package.json').read_text(encoding='utf-8'))['version']
OUT=ROOT/'verification'/('acceptance-'+VERSION.replace('.',''))
OUT.mkdir(parents=True,exist_ok=True)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
sources=sorted((ROOT/'src').rglob('*.js'))
native=sorted((ROOT/'native').rglob('*.java'))+sorted((ROOT/'native/windows').glob('*.cs'))+list((ROOT/'native/android').glob('AndroidManifest.xml'))
tests=sorted((ROOT/'tests').glob('*.test.cjs'))
for p in sources:subprocess.run(['node','--check',str(p)],check=True,capture_output=True)
result=subprocess.run(['node','--test','--test-reporter=tap',*[str(p) for p in tests]],capture_output=True,encoding='utf-8')
(OUT/'core-tests.tap').write_text(result.stdout+result.stderr,encoding='utf-8')
counts={key:int(re.search(r'^# '+key+r' (\d+)',result.stdout,re.M)[1]) for key in ['tests','pass','fail','cancelled','skipped','todo']}
report={'version':VERSION,'at':datetime.now(timezone.utc).isoformat(),'exitCode':result.returncode,'counts':counts,'syntaxChecked':[p.relative_to(ROOT).as_posix() for p in sources],'sourceSha256':{p.relative_to(ROOT).as_posix():sha(p) for p in sources+native},'testSha256':{p.relative_to(ROOT).as_posix():sha(p) for p in tests}}
(OUT/'core-tests.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'exitCode':result.returncode,'counts':counts}))
assert result.returncode==0 and counts['fail']==0 and counts['pass']>=128
