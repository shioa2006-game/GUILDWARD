"""m10 の実際の表示フレームと実マウス入力、予測ダメージと全敵HPの照合。"""
import json
from playwright.sync_api import sync_playwright
from v09_browser import ROOT, OUT

SETUP = """overlap=>{
  let target;
  G21.mission('m10',['gard','tobi'],st=>{
    const S=G21.S,e=S.liveEnemies(st).find(u=>u.k==='snowgob');target=e.id;
    const hero=S.unitById(st,'riko');st.up.bow=true;
    for(const [dx,dy] of S.DIRS){
      const x=e.x+dx,y=e.y+dy,s=S.surface(st,x,y);
      if(s.stand && !S.unitAt(st,x,y) && Math.abs(s.z-e.z)<=1){Object.assign(hero,{x,y,z:s.z});break;}
    }
    if(overlap){
      const other=S.liveEnemies(st).find(u=>u.id!==e.id);
      Object.assign(other,{x:e.x,y:e.y,z:e.z});
    }
  });
  const G=G21.G;G.camLooks=[];G.bubbles=[];G.narr=[];G.talkQ=[];G.banner=null;
  G21.select('riko');const e=G21.S.unitById(G.st,target);G21.lookAt(e.x,e.y);
  G.lastInput=null;window.atClick=null;return target;
}"""
CAPTURE = """()=>{
  const before=()=>{
    const G=G21.G,f=R21.frame;
    return {frameId:f.frameId,stateRevision:f.stateRevision,camera:f.camera,point:G.mouse.slice(),
      preview:G.hv?.plan?.intent?.ref?.u,damage:G.hv?.pv?.dmg,
      hp:Object.fromEntries(G21.S.liveEnemies(G.st).map(u=>[u.id,u.hp]))};
  };
  window.readAim=before;
  document.querySelector('#cv').addEventListener('mousedown',()=>window.atClick=before(),true);
}"""


def main():
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="msedge")
        page=browser.new_page(viewport={"width":1280,"height":720})
        page.goto((ROOT/"index.html").as_uri())
        page.evaluate(CAPTURE)
        records=[]
        for mode in ("静止","送り","揺れ","回転","ズーム","パン","F","Shift+F"):
            for rep in range(6):
                eid=page.evaluate(SETUP,mode in ("F","Shift+F"))
                page.evaluate("GWRender.assets.ready()")
                if mode=="回転": page.keyboard.press("e")
                if mode=="ズーム": page.keyboard.press("=")
                if mode=="パン": page.keyboard.press("ArrowLeft")
                if mode=="送り": page.evaluate("id=>{const e=G21.S.unitById(G21.state(),id);G21.G.camLook={x:e.x+.3,y:e.y,z:e.z,t:0,life:4}}",eid)
                if mode=="揺れ": page.evaluate("G21.G.shake=1")
                page.wait_for_timeout(55)
                def point():
                    pt=page.evaluate("id=>G21.unitScreen(id)",eid)
                    return pt["x"],pt["y"]
                page.mouse.move(*point())
                page.wait_for_timeout(38)
                if mode in ("F","Shift+F"):
                    for _ in range(12):
                        page.keyboard.press(mode if mode=="Shift+F" else "f")
                        page.wait_for_timeout(22)
                        if page.evaluate("G21.G.ovl?.cycled && !!readAim().preview"): break
                    assert page.evaluate("G21.G.ovl?.cycled"),mode
                else:
                    for _ in range(8):
                        if page.evaluate("id=>readAim().preview===id",eid): break
                        page.mouse.move(*point());page.wait_for_timeout(25)
                page.mouse.down();page.mouse.up()
                row=page.evaluate("""()=>{
                  const p=atClick,c=G21.G.lastInput,st=G21.state();
                  return {shown:p,commit:c,after:Object.fromEntries(Object.keys(p.hp).map(id=>[id,G21.S.unitById(st,id).hp]))};
                }""")
                row.update(mode=mode,trial=rep+1)
                p=row['shown']; c=row['commit']; who=p.get('preview')
                row['ok']=bool(who and c and c['frameId']==p['frameId'] and c['stateRevision']==p['stateRevision']
                     and c['intent'].get('ref',{}).get('u')==who and all(row['after'][uid]==max(0,hp-p['damage'].get(uid,0)) for uid,hp in p['hp'].items()))
                records.append(row)
            print(mode,sum(r['ok'] for r in records[-6:]),'/6',flush=True)
        (OUT/'input.json').write_text(json.dumps(records,ensure_ascii=False,separators=(',',':')),encoding='utf8')
        assert all(r['ok'] for r in records)
        browser.close()


if __name__=='__main__':
    main()
