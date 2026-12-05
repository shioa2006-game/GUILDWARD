"""独立版v0.8自身が書いたセーブを現行版で開き、盤面・財産・視点を照合する。"""
import io
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

from v09_browser import ROOT, OUT, server

BASE = '9aa28bfbe85e1eb8c3e3181b9178b8e95f4576c2'


def resume(page, url, scene):
    page.goto(url)
    page.wait_for_function("G21.buttons().some(b=>b.key==='cont')")
    page.keyboard.press('Enter')
    page.wait_for_function('s=>G21.scene()===s', arg=scene)
    page.wait_for_function('R21.frame?.sec===G21.state().sec')
    page.evaluate('GWRender.assets.ready()')


def main():
    results = []
    with TemporaryDirectory() as tmp, sync_playwright() as pw, server() as url:
        archive = subprocess.check_output(['git','archive','--format=zip',BASE,'index.html','js'],cwd=ROOT)
        with ZipFile(io.BytesIO(archive)) as source:
            source.extractall(tmp)
        browser = pw.chromium.launch(channel='msedge')
        p = browser.new_page()
        for mid in ['guild', 'm1', 'm10']:
            p.goto((Path(tmp)/'index.html').as_uri())
            p.evaluate("""id=>{
              G21.G.prof=G21.C.evaluationProfile('A','Rn','standard');
              delete G21.G.prof.evaluation;
              if(id==='guild') G21.guild();
              else G21.mission(id,['gard','sena']);
            }""",mid)
            if mid!='guild':
                p.evaluate("G21.rotate(1)")
            p.evaluate("G21.save()")
            raw = p.evaluate("localStorage.getItem('guildward_save')")
            old = json.loads(raw)
            scene = 'guild' if mid=='guild' else 'play'
            p.goto(url)
            p.evaluate("s=>localStorage.setItem('guildward_save',s)",raw)
            resume(p,url,scene)
            for step in range(2):
                prof = p.evaluate('G21.prof()')
                assert {k:v for k,v in prof.items() if k!='time'}=={k:v for k,v in old['prof'].items() if k!='time'},mid
                if old['play']:
                    assert p.evaluate('G21.state()')==old['play']['st'],mid
                    assert p.evaluate('R21.k')==2*old['play']['rot']
                elif step:
                    assert p.evaluate('[R21.k,R21.zoom]')==[1,1.5]
                else:
                    p.keyboard.press('e')
                    p.keyboard.press('=')
                p.evaluate('G21.save()')
                resume(p,url,scene)
            results.append(dict(case=mid, mode=p.evaluate('G21.state()?.mode'), camera=p.evaluate('[R21.k,R21.zoom]')))
        browser.close()
    (OUT/'save.json').write_text(json.dumps(dict(source=BASE,cases=results),ensure_ascii=False,indent=2),encoding='utf8')
    print(results)


if __name__=='__main__':
    main()
