"""表示更新の直前・直後に異なる対象をクリックする。候補位置の探索だけに内部座標を使う。"""
import json
from playwright.sync_api import sync_playwright
from v09_browser import server
from v091_input import OUT, SETUP as SNOW_SETUP

SETUP="""async ([hero,k,mode])=>{
  const {G,S}=G21, map=Array(11).fill('11111111111');
  G21.mission('m10',['gard','tobi'],st=>{
    const flat=S.create({id:'m10',W:11,H:11,hmap:map,tmap:Array(11).fill('ggggggggggg'),
      start:[[5,5],[4,5],[3,6]],enemies:[{k:'goblin',x:6,y:4},{k:'goblin',x:4,y:3}],
      objs:[{id:'snow',k:'snowball',x:5,y:6},{id:'box',k:'crate',x:3,y:5}]},
      {party:['riko','gard','tobi']});
    if(hero==='riko'){
      Object.assign(S.unitById(flat,'gard'),{x:9,y:9});Object.assign(S.unitById(flat,'tobi'),{x:1,y:9});
      flat.objs=[];
    }
    S.startCombat(flat,1,[]);Object.assign(st,flat);
  });
  G21.select(hero);G.camLooks=[];G.camLook=null;G.bubbles=[];G.narr=[];G.banner=null;
  G.shake=0;R21.k=k;R21.zoom=.75;G21.lookAt(5,5);G.lastInput=null;await GWRender.assets.ready();
  if(mode==='pan')G.camOff[0]+=12;
  if(mode==='zoom')R21.zoom=1.25;
  if(!window.originalRandom)window.originalRandom=Math.random;
  Math.random=mode==='shake'?()=>.65:window.originalRandom;
  if(mode==='shake')G.shake=.7;
  if(mode==='follow')G.camLook={x:5.3,y:5,z:1,t:0,life:1};
  G21.step(1,.016);
  // この表示フレームを固定。以降のクリックは実際のブラウザ入力。
  const cache={},f=R21.frame;
  for(const [key,id] of [['snow','snow'],['box','box'],['A','e1'],['B','e2']]){
    const p=key==='A'||key==='B'?G21.unitScreen(id):G21.objScreen(id);
    cache[key]=p;
  }
  for(const key of Object.keys(G.reachTint)){
    const x=key%G.st.W,y=Math.floor(key/G.st.W),p=G21.cellScreen(x,y);
    if(p.y<135 || p.y>530 || p.x<90 || p.x>1100 || G.st.objs.some(o=>o.x===x&&o.y===y))continue;
    if([...R21.unitRects,...R21.objRects].some(r=>p.x/2>=r.x-4 && p.x/2<r.x+r.w+4 &&
        p.y/2>=r.y-4 && p.y/2<r.y+r.h+4))continue;
    cache.floor=p;break;
  }
  cache.illegal={x:98,y:170};
  return cache;
}"""

def main():
    rows=[]
    with sync_playwright() as pw, server() as url:
        browser=pw.chromium.launch(channel='msedge')
        p=browser.new_page(viewport={'width':1280,'height':720})
        p.add_init_script("""{const raf=requestAnimationFrame.bind(window);
          window.requestAnimationFrame=fn=>fn.name!=='frame'?raf(fn):raf(function advance(t){
            if(window.lockPaint)raf(advance);else fn(t);
          });}""")
        p.goto(url)
        p.evaluate("""()=>{
          window.lockPaint=true;
          cv.addEventListener('mousemove',e=>window.moved=e.timeStamp,true);
          cv.addEventListener('mousedown',e=>window.pressed={time:e.timeStamp,delta:e.timeStamp-moved,
            point:[e.clientX,e.clientY],frame:R21.frame.frameId,revision:R21.frame.stateRevision,
            camera:R21.frame.camera,candidates:G21.G.ovl?.names,index:G21.G.ovl?.idx,
            preview:G21.G.hv?.plan?.intent,damage:G21.G.hv?.pv?.dmg},true);
        }""")
        cases=[('gard','snow','floor'),('riko','A','B'),('riko','A','floor'),
               ('gard','box','snow'),('gard','snow','direction'),('gard','snow','illegal')]
        for k in range(8):
            for n,(hero,source,destination) in enumerate(cases):
                mode=['static','pan','zoom','shake','follow','rotate'][(k+n)%6]
                pts=p.evaluate(SETUP,[hero,k,mode])
                def move(pt):p.mouse.move(pt['x'],pt['y'])
                def paint():
                    p.evaluate('G21.step(1,.000001)')
                    return p.evaluate("G21.G.hv?.plan?.ok ? G21.G.hv.plan.intent : null")
                # 揺れは同じ振幅の標本で位置を決める。連続的な揺れは別のU-10試験で扱う。
                def locate(key):
                    point=pts[key]
                    if key not in ('snow','box','A','B'):
                        move(point);return point,paint()
                    ref={'A':{'u':'e1'},'B':{'u':'e2'},'box':{'o':'box'},'snow':{'o':'snow'}}[key]
                    for dy in [0,-3,-6,3,6,-9,9]:
                        for dx in [0,4,-4,8,-8]:
                            trial=dict(x=point['x']+dx,y=point['y']+dy)
                            move(trial);action=paint()
                            if action and action.get('ref')==ref:return trial,action
                    raise AssertionError([key,k,mode,point,p.evaluate('G21.hover()')])
                origin,old=locate(source)
                assert old and old['k'] in ('shoot','push'),[k,source,old]
                if destination=='direction':
                    # 同じ物の反対側で、別方向の合法な押し方が実際に表示される点を選ぶ。
                    center=p.evaluate("G21.entCenter({o:'snow'})")
                    dest=None
                    for dx,dy in [(dx,dy) for dy in [0,3,-3,6,-6,9] for dx in [6,-6,3,-3,9,-9,0]]:
                        center=p.evaluate("G21.entCenter({o:'snow'})")
                        probe=dict(x=center['x']+dx,y=center['y']+dy)
                        move(probe);pr=paint()
                        if pr and pr['k']=='push' and pr['ref']==old['ref'] and pr['dir']!=old['dir']:
                            dest=probe;break
                    assert dest,[k,old,p.evaluate('G21.hover()')]
                else:dest,_=locate(destination)
                move(dest);expected=paint()
                if destination!='illegal':assert expected and expected!=old,[k,destination,expected,old]
                else:assert expected is None
                move(origin);old=paint();move(dest)
                delay=[0,8,16,33,100][(k+n)%5]
                if delay:p.wait_for_timeout(delay)
                # rAFが来ていない場合と来た場合を、同じ画面位置で明示的に分ける。
                painted=(k+n)%2==1
                if painted:expected=paint()
                p.mouse.down();p.mouse.up()
                actual=p.evaluate("G21.G.lastInput")
                assert not actual or actual['intent']==expected,[k,source,destination,old,expected,actual]
                if painted and expected:assert actual
                rows.append(dict(k=k,mode=mode,source=source,destination=destination,delay=delay,
                                 painted=painted,old=old,expected=expected,pressed=p.evaluate('pressed'),actual=actual))
        cycles=[]
        for key in ['f','Shift+f']:
            origin=p.evaluate(SNOW_SETUP)
            p.mouse.move(origin['x'],origin['y'])
            p.evaluate('G21.step(1,.016)')
            p.keyboard.press(key);p.evaluate('G21.step(1,.016)')
            selected=p.evaluate("({names:G21.G.ovl.names,index:G21.G.ovl.idx,cycled:G21.G.ovl.cycled})")
            assert len(selected['names'])>1 and selected['cycled'],selected
            p.mouse.move(98,170);p.mouse.down();p.mouse.up()
            actual=p.evaluate('G21.G.lastInput')
            assert actual is None,[key,selected,actual]
            cycles.append(dict(key=key,selected=selected,pressed=p.evaluate('pressed'),actual=actual))
        (OUT/'cycle-switches.json').write_text(json.dumps(cycles,ensure_ascii=False,indent=1),encoding='utf8')
        (OUT/'switches.json').write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':')),encoding='utf8')
        print(len(rows),'件')
        browser.close()

if __name__=='__main__':
    main()
