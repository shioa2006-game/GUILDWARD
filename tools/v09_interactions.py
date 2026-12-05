"""実地図上の置き発破の設置・踏破・消滅を、予告と実クリックで確かめる。"""
import io
import json
from PIL import Image
from playwright.sync_api import sync_playwright
from v09_browser import OUT, capture, server
from v09_profile import scene


def main():
    with sync_playwright() as pw,server() as url:
        browser=pw.chromium.launch(channel='msedge')
        p=browser.new_page(viewport={'width':1280,'height':720})
        p.goto(url)
        # 大猪の進行方向に置き発破を置ける位置を、実地図のsimで探す。
        setup="""st=>{
          const S=G21.S,b=st.units.find(u=>u.k==='boar'),hero=S.unitById(st,'tobi');
          st.up.setbomb=true;
          if(st.mode!=='combat')S.startCombat(st,1,[]);
          for(let d=0;d<4;d++){
            const [dx,dy]=S.DIRS[d],x=b.x+dx,y=b.y+dy;
            if(!S.inside(st,x,y))continue;
            for(const [ax,ay] of S.DIRS){
              const tx=x+ax,ty=y+ay,sf=S.surface(st,tx,ty);
              if(!sf.stand || S.unitAt(st,tx,ty))continue;
              Object.assign(hero,{x:tx,y:ty,z:sf.z});b.aim=d;
              const intent={k:'blast',x,y,set:true},copy=S.clone(st),plan=S.plan(copy,'tobi',intent);
              if(!plan.ok)continue;
              S.apply(copy,plan);
              const pred=S.intents(copy).find(q=>q.id===b.id);
              if(pred?.charge?.kind!=='bomb')continue;
              S.endPlayerPhase(copy);
              window.trap={intent,id:b.id,before:b.hp,after:S.unitById(copy,b.id).hp};
              return;
            }
          }
          throw Error('設置条件を作れない');
        }"""
        scene(p,'m14',setup)
        p.evaluate("""()=>{G21.select('tobi');G21.lookAt(trap.intent.x,trap.intent.y);
          window.drawnBomb=0;
          const draw=R21.proceduralObject;
          R21.proceduralObject=function(c,s,e,...args){if(e.k==='setbomb')drawnBomb++;return draw.call(this,c,s,e,...args);};
        }""")
        def btn(key):
            b=p.wait_for_function('k=>G21.buttons().find(b=>b.key===k && !b.off)',arg=key).json_value()
            p.mouse.click(b['x'],b['y'])
        btn('bombMode')
        p.wait_for_timeout(140)
        pt=p.evaluate('G21.cellScreen(trap.intent.x,trap.intent.y)')
        p.mouse.move(pt['x'],pt['y'])
        for _ in range(20):
            p.wait_for_timeout(40)
            if p.evaluate("G21.hover()?.plan?.intent?.set && G21.hover().plan.intent.x===trap.intent.x && G21.hover().plan.intent.y===trap.intent.y"):break
            p.keyboard.press('f')
        assert p.evaluate("!!G21.hover()?.plan?.intent?.set")
        capture(p,'blast-preview')
        p.mouse.down();p.mouse.up()
        p.wait_for_function('drawnBomb>0 && !G21.busy()')
        assert p.evaluate('G21.G.lastInput.intent.set && G21.state().setBomb.x===trap.intent.x')
        capture(p,'placed-bomb')
        p.keyboard.press('Enter')
        p.wait_for_function('!G21.state().setBomb && !G21.G.vs.setBomb && !G21.busy()',timeout=65000)
        result=p.evaluate("""()=>({...trap,actual:G21.S.unitById(G21.state(),trap.id).hp,
          flipped:G21.S.unitById(G21.state(),trap.id).flipped,bombDraws:drawnBomb})""")
        assert result['actual']==result['after']<result['before'] and result['flipped']
        scene(p,'m1')
        zooms=[]
        assert p.evaluate('R21.zoom')==1
        for keys in (['-']*2,['0'],['=']*4):
            for key in keys:p.keyboard.press(key)
            p.wait_for_timeout(150)
            im=Image.open(io.BytesIO(p.locator('#cv').screenshot())).convert('RGB').resize((512,288))
            zooms.append((p.evaluate('R21.zoom'),im))
        assert [v for v,_ in zooms]==[.5,1,2]
        strip=Image.new('RGB',(1536,288))
        for n,(_,im) in enumerate(zooms):strip.paste(im,(512*n,0))
        strip.save(OUT/'zoom.jpg',quality=84)
        result['zooms']=[v for v,_ in zooms]
        mobile=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
        mobile.goto(url);scene(mobile,'m1')
        # 実表示上で遮蔽のない隣接升を選び、CSS座標に直してタップする。
        target=mobile.evaluate("""()=>{
          const st=G21.state(),S=G21.S,r=S.unitById(st,'riko'),f=R21.frame,rect=cv.getBoundingClientRect();
          for(const [dx,dy] of S.DIRS){
            const x=r.x+dx,y=r.y+dy,i={k:'move',x,y},plan=S.plan(st,'riko',i);
            if(!plan.ok || S.unitAt(st,x,y))continue;
            const pt=G21.cellScreen(x,y),hits=GWRender.candidates(f,[pt.x/2,pt.y/2]);
            if(hits[0]?.id!=='@'+x+','+y)continue;
            return {x,y,css:[rect.left+pt.x*rect.width/1280,rect.top+pt.y*rect.height/720]};
          }
        }""")
        assert target,target
        mobile.touchscreen.tap(*target['css'])
        mobile.wait_for_function("i=>G21.G.lastInput?.intent.k==='move' && !G21.busy() && G21.S.unitById(G21.state(),'riko').x===i.x && G21.S.unitById(G21.state(),'riko').y===i.y",arg=target)
        result['touchMove']={'tile':[target['x'],target['y']],'css':target['css']}
        capture(mobile,'touch-move');mobile.close()
        (OUT/'placed-bomb.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
        print(result)
        browser.close()


if __name__=='__main__':
    main()
