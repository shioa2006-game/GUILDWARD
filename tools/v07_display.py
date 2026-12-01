"""実際に描画した体力・矢の予測とクリック後の状態を、m7 と m14 で比較する。"""
import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
import atexit
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--url',default=(Path(__file__).resolve().parents[1]/'index.html').as_uri())
parser.add_argument('--settled',action='store_true',help='射撃の6回だけ、自動送りの終了を待って同じ比較をする')
parser.add_argument('--serve',action='store_true',help='同一プロセスのループバックHTTPで実機確認')
parser.add_argument('--shots',type=Path,required=True)
args = parser.parse_args()
args.shots.mkdir(parents=True,exist_ok=True)
if args.serve:
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=Path(__file__).resolve().parents[2]))
    Thread(target=server.serve_forever,daemon=True).start()
    atexit.register(server.server_close)
    atexit.register(server.shutdown)
    args.url=f'http://127.0.0.1:{server.server_port}/beyond2/index.html'
with sync_playwright() as pw:
    br=pw.chromium.launch(channel='msedge')
    pg=br.new_page(viewport={'width':1280,'height':720})
    errors=[]
    pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.goto(args.url+'?eval&test=4')
    pg.wait_for_function('window.G21 && G21.buttons().length')
    def btn(key):
        b=pg.wait_for_function('k=>G21.buttons().find(b=>b.key===k&&!b.off)',arg=key).json_value()
        pg.mouse.click(b['x'],b['y']);pg.wait_for_timeout(250)
    def shot(key): pg.screenshot(path=args.shots/(key+'.png'))
    btn('eval_C');btn('eval_R7')
    shot('entrance');btn('eval_start')
    btn('h_board');btn('boardtab_2');btn('req_m11')
    shot('m11_board')
    # 通常の完成済みプロフィールを使って、吹き出しと装備名を同時に表示する。
    party=pg.evaluate("G21.buttons().filter(b=>b.label.includes('だれと行く'))")
    if party:
        btn(party[0]['key']);shot('m11_party')
    pg.evaluate("""() => {
      const ctx = document.querySelector('#cv').getContext('2d'), draw=ctx.fillText;
      window.words = new Set();
      ctx.fillText=function(t,...rest){words.add(String(t));return draw.call(this,t,...rest)};
    }""")
    for mid in ['m7','m14']:
        eid=pg.evaluate("""mid=>{
          let target;
          G21.mission(mid,['gard','tobi'],st=>{
            st.up.bow=true;
            if(mid==='m7') G21.S.startCombat(st,1,[]);
            else {
              const w=st.waves.find(w=>w.units.some(u=>['snowgob','wolf'].includes(u.k)));
              for(let i=0;i<10 && !w.done;i++) G21.S.endPlayerPhase(st);
              if(!w.done)throw Error('波が来ない');
            }
            const foe=G21.S.liveEnemies(st).find(u=>['snowgob','wolf'].includes(u.k));
            target=foe.id;
            const r=G21.S.unitById(st,'riko');
            // 平地の長弓を隔離する。敵の種類・初期体力は実際の出現データのもの。
            for(const [dx,dy] of G21.S.DIRS){
              const x=foe.x+dx,y=foe.y+dy,sf=G21.S.surface(st,x,y);
              if(sf.stand && !G21.S.unitAt(st,x,y) && Math.abs(sf.z-foe.z)<=1){
                Object.assign(r,{x,y,z:sf.z,acted:false,ko:false,mv:4});break;
              }
            }
          });
          const G=G21.G;
          G.camLook=null;G.camLooks=[];G.banner=null;G.bubbles=[];G.talkQ=[];G.narr=[];
          const e=G21.S.unitById(G.st,target);G21.select('riko');G21.lookAt(e.x,e.y);
          return target;
        }""",mid)
        pg.wait_for_timeout(1200)
        point=pg.evaluate('id=>G21.unitScreen(id)',eid)
        pg.mouse.move(point['x'],point['y'])
        pg.wait_for_timeout(450)
        def aiming():return pg.evaluate("id=>G21.G.hv?.plan?.intent?.ref?.u===id",eid)
        for _ in range(8):
            if aiming():break
            pg.keyboard.press('f');pg.wait_for_timeout(40)
        assert aiming(),(mid,pg.evaluate('G21.hover()'))
        pg.evaluate('words.clear()');pg.wait_for_timeout(180)
        drawn=pg.evaluate('[...words].filter(s=>s.includes("体力")||s.includes("傷"))')
        hp,pred=pg.evaluate('id=>[G21.S.unitById(G21.state(),id).hp,G21.G.hv.pv.dmg[id]]',eid)
        assert (hp,pred)==((4,3) if mid=='m7' else (3,3)),(mid,hp,pred)
        assert any(f'{hp}/{hp}' in line for line in drawn),drawn
        shot(mid+'_hp')
        pg.mouse.click(point['x'],point['y'])
        pg.wait_for_function('!G21.busy()');pg.wait_for_timeout(220)
        after=pg.evaluate('id=>G21.S.unitById(G21.state(),id).hp',eid)
        assert after==hp-pred,(mid,after,pg.evaluate('G21.hover()'))
        print(mid,hp,'→',after,'予測',pred,drawn)
    # 予告が重なる実地図上の配置。予告のみ固定し、実際の文字幅を測る。
    pg.evaluate("""() => {
      G21.mission('m13',['gard','sena'],st=>{
        G21.S.startCombat(st,1,[]);
        [[7,11],[8,11],[7,12]].forEach(([x,y],i)=>{
          const u=G21.S.heroes(st)[i];Object.assign(u,{x,y,z:G21.S.surface(st,x,y).z,hp:1});
        });
      });
      const G=G21.G;
      G.camLook=null;G.camLooks=[];G.bubbles=[];G.talkQ=[];G.narr=[];G.banner=null;
      G21.lookAt(7,11);
      const ctx=document.querySelector('#cv').getContext('2d'),draw=ctx.fillText;
      window.boxes={};
      ctx.fillText=function(t,x,y,...a){
        if(/^[リガセ] 倒される/.test(t)) boxes[t]=[x,y,ctx.measureText(t).width];
        return draw.call(this,t,x,y,...a);
      };
    }""")
    pg.wait_for_timeout(700)
    for count in [1,2,3]:
        pg.evaluate("""n=>{
          const st=G21.state(),enemies=G21.S.liveEnemies(st),team=G21.S.heroes(st);
          G21.G.intents=team.slice(0,n).map((h,i)=>({id:enemies[i].id,target:h.id,dmg:8,also:[]}));
          window.boxes={};
        }""",count)
        pg.wait_for_timeout(120)
        boxes=pg.evaluate('Object.values(boxes)')
        assert len(boxes)==count,(count,boxes)
        for i,(x,y,w) in enumerate(boxes):
            for x2,y2,w2 in boxes[i+1:]:
                assert abs(y-y2)>=20 or abs(x-x2)>=(w+w2)/2,boxes
        if count==3:shot('m13_threats')
        print('致死予告',count,'人',boxes)
    # 護衛の最後の二歩。行動で即時到着する探索と敵手番のあとに到着する戦闘を分ける。
    for combat in [False,True]:
        pg.evaluate("""combat=>{
          G21.mission('m12',['gard','sena'],st=>{
            if(combat)G21.S.startCombat(st,2,[]);
            else for(const e of G21.S.enemies(st)){e.ko=true;e.gone=true;}
            const [rou,kinu]=G21.S.escorts(st);rou.found=rou.safe=true;kinu.found=true;
            let placed=false;
            for(const [x,y] of st.obj.to){
              if(placed||G21.S.unitAt(st,x,y))continue;
              for(const [dx,dy] of G21.S.DIRS){
                const a=x+dx,b=y+dy,sf=G21.S.surface(st,a,b);
                if(!sf.stand || G21.S.unitAt(st,a,b) || st.obj.to.some(([i,j])=>a===i&&b===j)
                   || Math.abs(sf.z-G21.S.surface(st,x,y).z)>1)continue;
                Object.assign(kinu,{x:a,y:b,z:sf.z});placed=true;break;
              }
            }
            if(!placed)throw Error('護衛の升');
          });
          const G=G21.G;G.camLook=null;G.camLooks=[];G.bubbles=[];G.narr=[];G.banner=null;G.talkQ=[];
          G21.select('riko');const r=G21.S.unitById(G.st,'riko');G21.lookAt(r.x,r.y);
        }""",combat)
        pg.wait_for_timeout(650)
        points=pg.evaluate("""()=>{const st=G21.state(),h=G21.S.unitById(st,'riko'),pts=[];
            for(let y=h.y-3;y<=h.y+3;y++)for(let x=h.x-3;x<=h.x+3;x++){
              const p=G21.S.plan(st,h.id,{k:'move',x,y});if(!p.ok||!p.cost)continue;
              pts.push(G21.cellScreen(x,y));}return pts}""")
        found=False
        lines=[]
        for pos in points:
            if not 15<pos['x']<1250 or not 70<pos['y']<580:continue
            pg.mouse.move(pos['x'],pos['y']);pg.evaluate('words.clear()');pg.wait_for_timeout(80)
            lines=pg.evaluate('[...words].filter(t=>t.includes("荷馬車に着"))')
            if any('着く' in s for s in lines):
                assert not any('着いた' in s for s in lines),lines
                found=True;break
        assert found,(combat,lines,pg.evaluate('G21.hover()'))
        shot('m12_arrival_'+('combat' if combat else 'explore'))
        print('護衛の見こみ',combat,lines)
    # U-10。描画した矩形と選択を、静止・揺れ・自動送りそれぞれ24回照合する。
    pg.evaluate("""()=>{
      G21.mission('m10',['gard','tobi'],st=>{st.up.bow=true});
      const G=G21.G;G.camLook=null;G.camLooks=[];G.bubbles=[];G.narr=[];G.talkQ=[];G.banner=null;
      G21.select('riko');const e=G21.S.liveEnemies(G.st)[0];G21.lookAt(e.x,e.y);
    }""")
    pg.wait_for_timeout(750)
    for mode in ['静止','揺れ','送り']:
        hits=0
        for i in range(24):
            point=pg.evaluate("""([mode,i])=>{
              const G=G21.G,st=G.st,enemies=G21.S.liveEnemies(st);
              if(mode==='揺れ')G.shake=.8;
              if(mode==='送り' && i%4===0){const e=enemies[(i/4|0)%enemies.length];G.camLook={x:e.x,y:e.y,z:e.z,t:0,life:1.4};}
              const rs=G21.R.unitRects.filter(r=>enemies.some(e=>e.id===r.id));
              const r=rs.find(r=>2*r.x>25&&2*(r.x+r.w)<1245&&2*r.y>95&&2*(r.y+r.h)<560);
              return [2*(r.x+r.w)-3,2*(r.y+r.h)-3];
            }""",[mode,i])
            pg.mouse.move(*point);pg.wait_for_timeout(45)
            match=pg.evaluate("""([x,y])=>{
              const rs=G21.R.unitRects.filter(r=>2*r.x<=x&&x<2*(r.x+r.w)&&2*r.y<=y&&y<2*(r.y+r.h));
              return (rs.at(-1)?.id||null)===(G21.G.hv?.unit?.id||null);
            }""",point)
            hits+=int(match)
        print('U-10 矩形の縁',mode,hits,'/24')
    # 同じ射撃を六回。各回、カメラの送り中に指し、実際のボタン入力とHPの対応を照合する。
    mismatches=[]
    for i in range(6):
        eid=pg.evaluate("""()=>{
          let id;G21.mission('m10',['gard','tobi'],st=>{
            const e=G21.S.liveEnemies(st).find(e=>e.k==='snowgob');id=e.id;
            const r=G21.S.unitById(st,'riko');st.up.bow=true;
            for(const [dx,dy] of G21.S.DIRS){const x=e.x+dx,y=e.y+dy,s=G21.S.surface(st,x,y);
              if(s.stand&&!G21.S.unitAt(st,x,y)&&Math.abs(s.z-e.z)<=1){Object.assign(r,{x,y,z:s.z});break;}}
          });
          const G=G21.G;G.camLooks=[];G.bubbles=[];G.narr=[];G.talkQ=[];G.banner=null;
          G21.select('riko');const e=G21.S.unitById(G.st,id);G21.lookAt(e.x,e.y);return id;
        }""")
        pg.wait_for_timeout(550)
        pg.evaluate("""id=>{const e=G21.S.unitById(G21.state(),id);G21.G.camLook={x:e.x+.3,y:e.y,z:e.z,t:0,life:3};}""",eid)
        if args.settled:
            pg.wait_for_function('!G21.G.camLook')
            pg.wait_for_timeout(500)
        for rep in range(16):
            pt=pg.evaluate('id=>G21.unitScreen(id)',eid);pg.mouse.move(pt['x'],pt['y']);pg.wait_for_timeout(20)
            if pg.evaluate('id=>G21.G.hv?.plan?.ok && G21.G.hv.plan.intent.ref?.u===id',eid): break
        hp,damage=pg.evaluate('id=>[G21.S.unitById(G21.state(),id).hp,G21.G.hv?.pv?.dmg[id]]',eid)
        assert damage,(i,eid,pg.evaluate('G21.hover()'))
        pg.mouse.down();pg.mouse.up()
        pg.wait_for_timeout(250)
        after=pg.evaluate('id=>G21.S.unitById(G21.state(),id).hp',eid)
        if after!=max(0,hp-damage):
            mismatches.append((i+1,eid,pt,hp,damage,after,pg.evaluate('G21.hover()')))
    print('U-10', '送り終了後' if args.settled else '送り中', 'の射撃、予測の対象と実際のHP',6-len(mismatches),'/6 一致')
    assert not mismatches,mismatches
    assert not errors,errors
    br.close()
