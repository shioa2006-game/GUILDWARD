"""m10の初期配置から実マウスを送り、雪玉から別の床への入力を表示時刻と照合する。"""
import argparse
import json
from playwright.sync_api import sync_playwright
from v09_browser import ROOT, server

OUT = ROOT / "verification/v091"
SETUP = """async () => {
  const {G,S}=G21;
  G21.mission('m10',['gard','tobi'],st=>{
    const snow=st.objs.find(o=>o.k==='snowball'),h=S.unitById(st,'gard');
    for(const [dx,dy] of S.DIRS){
      const x=snow.x+dx,y=snow.y+dy,s=S.surface(st,x,y);
      if(s.stand && !S.unitAt(st,x,y)){Object.assign(h,{x,y,z:s.z});break;}
    }
  });
  G21.select('gard'); G21.rotate(1); R21.zoom=.75;
  G.camLooks=[]; G.bubbles=[]; G.talkQ=[]; G.narr=[]; G.banner=null;
  const o=G.st.objs.find(o=>o.k==='snowball');G21.lookAt(o.x,o.y);
  G.camLook=null;G.lastInput=null;await GWRender.assets.ready();G21.step(1,.016);
  return G21.objScreen(o.id);
}"""
READ = """() => {
  const g=G21.G,h=g.hv,o=g.ovl,f=R21.frame;
  return {frame:f.frameId,revision:f.stateRevision,camera:f.camera,point:g.mouse,
    target:h?.target?.id,preview:h?.plan?.ok?h.plan.intent:null,candidates:o?.names,
    index:o?.idx,damage:h?.pv?.dmg,commit:g.lastInput,
    gard:G21.S.unitById(g.st,'gard'),snow:g.st.objs.find(o=>o.k==='snowball')};
}"""

def run(label):
    OUT.mkdir(parents=True,exist_ok=True)
    rows=[]
    with sync_playwright() as pw, server() as url:
        browser=pw.chromium.launch(channel='msedge')
        page=browser.new_page(viewport={'width':1366,'height':800})
        page.goto(url)
        page.evaluate("""read=>{
          const snap=eval(read),cv=document.querySelector('#cv');
          cv.addEventListener('mousemove',e=>window.lastMove=e.timeStamp,true);
          cv.addEventListener('mousedown',e=>window.down={delta:e.timeStamp-lastMove,
            time:e.timeStamp,css:[e.clientX,e.clientY],shown:snap()},true);
        }""",READ)
        box=page.locator('#cv').bounding_box()
        def move(pt):
            page.mouse.move(box['x']+pt['x']*box['width']/1280,box['y']+pt['y']*box['height']/720)
        for delay in [0,8,16,33,100,'painted']:
            origin=page.evaluate(SETUP)
            # 同じ雪玉でも、床候補と重なる縁を探す。選択の確定はマウスイベントのみ。
            for dx,dy in [(0,0),(-4,2),(4,4),(-6,6),(0,8),(6,0),(0,-4)]:
                move(dict(x=origin['x']+dx,y=origin['y']+dy))
                page.wait_for_timeout(40)
                if page.evaluate("G21.G.hv?.plan?.ok && G21.G.hv.plan.intent.k==='push' && G21.G.ovl.n>1"):break
            page.wait_for_timeout(510)
            old=page.evaluate(READ)
            assert old['preview'] and old['preview']['k']=='push' and len(old['candidates'])>1,old
            if delay==0:page.screenshot(path=str(OUT/f'candidates-{label}.jpg'),type='jpeg',quality=68)
            dest=page.evaluate("""()=>{
              const {G,S}=G21,h=S.unitById(G.st,'gard'),o=G.st.objs.find(o=>o.k==='snowball');
              for(const i of Object.keys(G.reachTint)){
                const x=i%G.st.W,y=Math.floor(i/G.st.W),p=G21.cellScreen(x,y);
                if(Math.hypot(x-o.x,y-o.y)<2 || G.st.objs.some(q=>!q.gone&&q.x===x&&q.y===y))continue;
                if([...R21.unitRects,...R21.objRects].some(r=>p.x/2>=r.x&&p.x/2<r.x+r.w&&p.y/2>=r.y&&p.y/2<r.y+r.h))continue;
                if(p.y>130&&p.y<550&&p.x>80&&p.x<1200)return {...p,cell:[x,y]};
              }throw Error('移動先の床');
            }""")
            move(dest)
            if delay=='painted':
                page.wait_for_function("G21.G.hv?.plan?.intent?.k==='move'",timeout=2000)
            elif delay:page.wait_for_timeout(delay)
            page.mouse.down();page.mouse.up()
            clicked=page.evaluate("window.down")
            after=page.evaluate(READ)
            intent=(after['commit'] or {}).get('intent')
            row=dict(delay=delay,old=old,click=clicked,after=after,cell=dest['cell'],stale=intent==old['preview'])
            assert not intent or row['stale'] or (intent['k']=='move' and [intent['x'],intent['y']]==dest['cell']),row
            rows.append(row)
        browser.close()
    (OUT/f'input-{label}.json').write_text(json.dumps(rows,ensure_ascii=False,indent=1),encoding='utf-8')
    print([(r['delay'],round(r['click']['delta'],1),r['stale']) for r in rows])
    if label=='after':assert not any(r['stale'] for r in rows) and rows[-1]['after']['commit']

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('label',choices=['before','after'])
    run(parser.parse_args().label)
