"""Edge 本編の処理時間・状態別画像・保存移行・タッチを再測定する。"""
import io
import json
import platform
import subprocess
import tempfile
from time import perf_counter
from pathlib import Path
from zipfile import ZipFile
from PIL import Image
from playwright.sync_api import sync_playwright
from v09_browser import ROOT, OUT, capture, server

WATCH = """(()=>{
  const raf=window.requestAnimationFrame.bind(window);let prev;
  window.profileRows=[];
  window.addEventListener('load',()=>{const draw=R21.draw;R21.draw=function(...args){const t=performance.now();
    const result=draw.apply(this,args);window.boardCPU+=performance.now()-t;return result;};});
  window.requestAnimationFrame=fn=>fn.name!=='frame' ? raf(fn) : raf(ts=>{
    const t=performance.now();window.boardCPU=0;
    fn(ts);
    const rows=window.profileRows;
    if(prev && rows) rows.push([performance.now()-t,ts-prev,window.G21?.G.cur?.e?.k||'idle',
      (window.R21?.frame?.sprites||[]).map(s=>s.e.motion).filter(m=>['roll','sprint','launch'].includes(m)).join('/'),window.boardCPU]);
    prev=ts;
  });
})()"""


def scene(p,mid,setup="()=>{}"):
    p.evaluate("()=>G21.mission("+json.dumps(mid)+",['gard','tobi'],"+setup+")")
    p.wait_for_function("id=>R21.frame?.sec===id",arg=mid)
    p.evaluate("GWRender.assets.ready()")
    p.evaluate("()=>{const g=G21.G;g.camLooks=[];g.camLook=null;g.bubbles=[];g.talkQ=[];g.narr=[];g.banner=null}")
    p.wait_for_timeout(90)


def report(rows):
    def quant(i,q):
        data=sorted(r[i] for r in rows)
        return round(data[min(len(data)-1,int((len(data)-1)*q))],2)
    return dict(frames=len(rows),frame_p50=quant(0,.5),frame_p95=quant(0,.95),
                draw_p50=quant(4,.5),draw_p95=quant(4,.95),
                raf_p50=quant(1,.5),raf_p95=quant(1,.95))


def main():
    with sync_playwright() as pw, server() as url:
        br=pw.chromium.launch(channel='msedge')
        p=br.new_page(viewport={'width':1920,'height':1080})
        p.add_init_script(WATCH)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        p.goto(url)
        p.wait_for_function('R21.frame?.sprites?.length')
        p.evaluate('GWRender.assets.ready()')
        info={'browser':br.version,'os':platform.platform(),'cpu':platform.processor(),
              'viewport':[1920,1080],'title_ms':round(p.evaluate('performance.now()')),
              'dpr':p.evaluate('devicePixelRatio'),'measurements':{},'cache':{}}
        def cache(key):
            info['cache'][key]=p.evaluate("({...GWRender.assets.stats(),floorTextures:R21.frame.textureCount})")
        def sample(key,ms=1100):
            p.evaluate('window.profileRows=[]');p.wait_for_timeout(ms)
            info['measurements'][key]=report(p.evaluate('profileRows'))
        scene(p,'m1');sample('explore');cache('m1')
        angles=[]
        for _ in range(8):
            p.keyboard.press('e');p.wait_for_function('R21.frame.camera.k===R21.k')
            angles.append(Image.open(io.BytesIO(p.locator('#cv').screenshot())).convert('RGB').resize((384,216)))
        sheet=Image.new('RGB',(4*384,2*216))
        for i,im in enumerate(angles): sheet.paste(im,((i%4)*384,(i//4)*216))
        sheet.save(OUT/'camera-eight.jpg',quality=83)
        for key,keys in [('rotation',['e']*8),('zoom',['-']*3+['=']*6+['0'])]:
            p.evaluate('window.profileRows=[]')
            for keypress in keys:
                p.keyboard.press(keypress);p.wait_for_timeout(45)
            info['measurements'][key]=report(p.evaluate('profileRows'))
        scene(p,'m10',"""st=>{
          const S=G21.S;
          for(let i=0;i<8 && st.waves.some(w=>!w.done);i++) S.endPlayerPhase(st);
          for(const e of S.enemies(st)){e.gone=false;e.ko=false;e.hp=e.mhp;e.active=true;}
        }""")
        info['density']=p.evaluate('G21.S.liveEnemies(G21.state()).length')
        capture(p,'m10-density');sample('m10');cache('m10')
        scene(p,'m5')
        legal=p.evaluate("""()=>{
          const st=G21.state(),S=G21.S;
          for(let y=0;y<st.H;y++)for(let x=0;x<st.W;x++){
            const i={k:'blast',x,y},p=S.plan(st,'tobi',i);
            if(p.ok && S.preview(st,p).evs.some(e=>e.k==='slide' && e.roll))return i;
          }
        }""")
        if legal:
            p.evaluate("window.profileRows=[]")
            p.evaluate("i=>G21.act('tobi',i)",legal)
            p.wait_for_function('!G21.G.busy',timeout=30000)
            rows=p.evaluate('profileRows')
            for name,filt in [('blast',lambda r:r[2] in ('boom','blast','bomb','explode')),('boulder',lambda r:'roll' in r[3])]:
                subset=[r for r in rows if filt(r)]
                if subset: info['measurements'][name]=report(subset)
            info['m5_events']=sorted(set(r[2] for r in rows))
        for mid,kind in [('m6','turtle'),('m14','boar')]:
            for variant in [False,True]:
                scene(p,mid,"st=>{const e=st.units.find(u=>u.k==='"+kind+"');"+("e.flipped=" if kind=='turtle' else "e.furOff=")+str(int(variant))+";}")
                p.evaluate("k=>{const u=G21.state().units.find(e=>e.k===k);G21.lookAt(u.x,u.y)}",kind)
                p.wait_for_timeout(90);capture(p,kind+str(int(variant)))
        scene(p,'m14',"st=>{const b=st.units.find(u=>u.k==='boar');b.aim=1;}")
        cache('m14');p.evaluate('window.profileRows=[];G21.endTurn()')
        p.wait_for_function('!G21.G.busy',timeout=45000)
        rows=p.evaluate('profileRows')
        subset=[r for r in rows if 'sprint' in r[3] or r[2] in ('charge','chargeStart')]
        if subset: info['measurements']['charge']=report(subset)
        switch_start=perf_counter()
        p.evaluate("""()=>{
          const g=G21.G;g.prof=G21.C.evaluationProfile('C','Rn','standard');
          g.prof.done.m13={};g.prof.done.m14={};g.prof.chapter2Done=true;
          g.prof.trophies=Object.keys(D21.TROPHY);g.prof.merit=9999;G21.guild();
        }""")
        p.evaluate('GWRender.assets.ready()');info['to_guild_ms']=round((perf_counter()-switch_start)*1000);p.wait_for_timeout(180)
        capture(p,'guild-end');cache('guild-end');sample('guild')
        assert p.evaluate('R21.trophies.length===17 && R21.rankStar===7')
        switch_start=perf_counter();scene(p,'m1');cache('return-m1');info['return_m1_ms_including_90ms_settle']=round((perf_counter()-switch_start)*1000)
        # カメラ移行を4方向すべてで2回読む。盤面JSONも比較する。
        saves=[]
        p.evaluate("G21.save()")
        raw=p.evaluate("localStorage.getItem('guildward_save')")
        for rot in range(4):
            sv=json.loads(raw);sv['prof'].pop('evaluation',None);sv['play'].pop('camera',None);sv['play']['rot']=rot
            p.evaluate("s=>localStorage.setItem('guildward_save',s)",json.dumps(sv))
            for _ in range(2):
                p.reload();p.wait_for_function("G21.buttons().some(b=>b.key==='cont')");p.keyboard.press('Enter')
                p.wait_for_function("G21.scene()==='play'")
                assert p.evaluate("R21.k")==2*rot
                assert p.evaluate('G21.state()')==sv['play']['st']
                p.evaluate("G21.save()")
            saves.append(rot)
        info['legacy_camera_twice']=saves
        mobile=br.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
        mobile.goto(url);mobile.evaluate("G21.guild()")
        mobile.wait_for_function("G21.buttons().some(b=>b.key==='camE')")
        def tap(key):
            xy=mobile.evaluate("""key=>{const b=G21.buttons().find(b=>b.key===key),r=cv.getBoundingClientRect();
              return [r.left+b.x*r.width/1280,r.top+b.y*r.height/720]}""",key)
            mobile.touchscreen.tap(*xy);mobile.wait_for_timeout(150)
        tap('camE');tap('cam+');tap('h_board')
        info['touch']=mobile.evaluate("({view:R21.k,zoom:R21.zoom,panel:HUB21.debug().panel})")
        assert info['touch']['view']==1 and info['touch']['panel']
        capture(mobile,'touch-board');mobile.close()
        assert not errors,errors[:3]
        (OUT/'performance.json').write_text(json.dumps(info,ensure_ascii=False,indent=2),encoding='utf8')
        # 同じ m1 を独立版v0.8の実行ファイルから描く。
        with tempfile.TemporaryDirectory() as tmp:
            data=subprocess.check_output(['git','archive','--format=zip','f98a63d','index.html','js'],cwd=ROOT)
            with ZipFile(io.BytesIO(data)) as z: z.extractall(tmp)
            p.goto((Path(tmp)/'index.html').as_uri());p.evaluate("G21.mission('m1')")
            p.wait_for_timeout(350);capture(p,'m1-v08')
        br.close()
        print(json.dumps(info,ensure_ascii=False))


if __name__=='__main__':
    main()
