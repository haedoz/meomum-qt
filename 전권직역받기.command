#!/bin/zsh
set -eu
cd "${0:A:h}"
python3 - <<'PY'
import io,json,zipfile,urllib.request
from pathlib import Path
url='https://github.com/jdegreef/open-word-bible/releases/download/downloads/owb-ko-l-json.zip'
with urllib.request.urlopen(url,timeout=90) as response, zipfile.ZipFile(io.BytesIO(response.read())) as z:
    data=json.loads(z.read('owb-ko-l.json'))
if len(data['books'])!=66 or data['manifest']['edition']!='owb-ko-l':
    raise ValueError('한국어 직역 66권 자료를 확인하지 못했습니다.')
for book in data['books']:
    folder=Path('literal-data')/book['code']
    folder.mkdir(parents=True,exist_ok=True)
    for chapter in book['chapters']:
        verses={str(v['verse']):{'ko':{'L':v['text']}} for v in chapter['verses']}
        (folder/(str(chapter['chapter'])+'.json')).write_text(json.dumps({'v':verses},ensure_ascii=False))
print('한국어 직역 66권을 literal-data 폴더에 저장했습니다.')
PY
