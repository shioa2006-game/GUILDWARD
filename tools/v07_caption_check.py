"""m9の飛び石、m12の近道で、押す前の表示と確定後の字幕を旧版と比較する。"""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--shots',type=Path,required=True)
parser.add_argument('--v06',type=Path)
args=parser.parse_args()
args.shots.mkdir(parents=True,exist_ok=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='msedge')
    for version,folder in [('v07',ROOT),('v06',args.v06)]:
        if not folder:continue
        page=browser.new_page(viewport={'width':1280,'height':720})
        page.goto((folder.resolve()/'index.html').as_uri()+'?test=4')
        page.wait_for_function('window.G21 && G21.buttons().length')
        page.evaluate("""()=>{
          const ctx=document.querySelector('#cv').getContext('2d'), draw=ctx.fillText;
          window.drawn=new Set();
          ctx.fillText=function(t,...a){drawn.add(t);return draw.call(this,t,...a);};
        }""")
        for mid in ['m9','m12']:
            page.evaluate("""mid=>{
              const S=G21.S;
              G21.newProfile();G21.mission(mid,mid==='m9'?['gard','nagi']:['gard','sena'],st=>{
                if(mid==='m9'){
                  // 開始時からc1を沈め、c2を岸まで動かした実手順の配置。
                  Object.assign(S.objById(st,'c1'),{gone:true,x:3,y:8,z:1});
                  Object.assign(S.objById(st,'c2'),{x:3,y:10,z:2});
                  st.t[S.idx(st,3,8)]='c';
                  for(const [i,xy] of [[5,12],[3,12],[4,12]].entries()){
                    const u=S.heroes(st)[i];Object.assign(u,{x:xy[0],y:xy[1],z:2});
                  }
                }else{
                  for(const e of S.enemies(st)){e.ko=true;e.gone=true;}
                  const [rou,kinu]=S.escorts(st);rou.found=rou.safe=true;kinu.found=true;
                }
              });
              const G=G21.G;G.narr=[];G.bubbles=[];G.talkQ=[];G.camLooks=[];G.camLook=null;G.banner=null;
              G21.select(mid==='m9'?'gard':'sena');
              const o=S.objById(G.st,mid==='m9'?'c2':'fA');G21.lookAt(o.x,o.y);
            }""",mid)
            page.wait_for_timeout(1050)
            oid='c2' if mid=='m9' else 'fA'
            points=page.evaluate("""id=>{
              const p=G21.objScreen(id),c=G21.entCenter({o:id}),d=G21.dirOffset(3),out=[p];
              for(const s of [.5,.7,1,1.25])out.push({x:c.x+s*d[0],y:c.y+s*d[1]});
              for(const dx of [-12,-6,0,6,12])for(const dy of [-14,-7,0,7,14])out.push({x:p.x+dx,y:p.y+dy});
              return out;
            }""",oid)
            found=False
            for point in points:
                page.mouse.move(point['x'],point['y']);page.wait_for_timeout(45)
                for j in range(5):
                    found=page.evaluate("""mid=>{
                      const h=G21.G.hv,p=h?.plan,i=p?.intent;
                      return !!(p?.ok && (mid==='m9'? i.k==='push'&&i.ref.o==='c2'&&i.dir===3 :
                        i.k==='freeze'&&i.ref?.o==='fA'));
                    }""",mid)
                    if found:break
                    if not page.evaluate('G21.G.ovl?.n>1'):break
                    page.keyboard.press('f');page.wait_for_timeout(30)
                if found:break
            assert found,(mid,version,page.evaluate('G21.hover()'))
            page.evaluate('drawn.clear()');page.wait_for_timeout(110)
            words=page.evaluate('[...drawn].filter(t=>/▶|荷馬車に着|帰れるよう|飛び石の上/.test(t))')
            print(version,mid,'押す前',words)
            if version=='v07':
                term='飛び石の上にのる' if mid=='m9' else '荷馬車に着く'
                assert any(term in t for t in words),(mid,words)
            page.screenshot(path=args.shots/(mid+'_'+version+'_before_click.png'))
            page.mouse.down();page.mouse.up();page.wait_for_timeout(100)
            page.wait_for_function('!G21.busy()')
            cap=page.evaluate('G21.caption()');print(version,mid,'確定後',cap)
            if mid=='m9':
                assert page.evaluate("G21.S.objById(G21.state(),'c2').y") == 8
                if version=='v07':assert '飛び石の上にのった' in cap,cap
            else:
                assert page.evaluate("G21.S.shortcutOpen(G21.state(),G21.state().shortcuts[0])")
                assert page.evaluate("G21.S.escorts(G21.state()).every(n=>n.safe)")
        page.close()
    browser.close()
