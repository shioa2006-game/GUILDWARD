"""実地図の対象・発見・門・霜を検査。初期配置の設定と実マウス入力を分けて記録する。"""
import base64
import json
from playwright.sync_api import sync_playwright
from v091_input import OUT
from v09_browser import server
from v09_profile import scene

def main():
    report={}
    with sync_playwright() as pw,server() as url:
        browser=pw.chromium.launch(channel='msedge')
        p=browser.new_page(viewport={'width':1280,'height':720})
        p.goto(url);scene(p,'m2')
        def aim(which,ident):
            p.evaluate('G21.step(1,.016)')
            pt=p.evaluate("([kind,id])=>G21[kind](id)",[which,ident])
            p.mouse.move(pt['x'],pt['y']);p.evaluate('G21.step(1,.016)')
            for _ in range(10):
                if p.evaluate("id=>G21.G.hv?.target?.id===id",ident):return
                p.keyboard.press('f');p.evaluate('G21.step(1,.016)')
            raise AssertionError([which,ident,p.evaluate('G21.hover()')])
        for k in range(8):
            p.keyboard.press('e')
            for ident in ['o2','anFar']:
                p.evaluate("id=>{const o=G21.S.objById(G21.state(),id);G21.lookAt(o.x,o.y)}",ident)
                p.wait_for_timeout(35);aim('objScreen',ident)
                report.setdefault('rings',[]).append([k,ident,p.evaluate('G21.G.ovl.names')])
        scene(p,'m2',"st=>{st.up.rope2=true}")
        p.evaluate("G21.lookAt(12,4)")
        aim('objScreen','anFar')
        action=p.evaluate("G21.G.hv.plan?.ok && G21.G.hv.plan.intent")
        assert action and action.get('o')=='anFar',action
        p.mouse.down();p.mouse.up()
        report['ringClick']=p.evaluate("G21.G.lastInput?.intent")
        assert report['ringClick']==action
        scene(p,'m9',"""st=>{
          for(const e of st.units.filter(u=>u.team==='e')) e.ko=true;
          const h=G21.S.unitById(st,'riko');
          Object.assign(h,{x:2,y:3,z:G21.S.surface(st,2,3).z});
        }""")
        p.keyboard.press('e');p.evaluate('G21.lookAt(2,4)')
        p.wait_for_timeout(40);aim('unitScreen','fa')
        report['npc']=p.evaluate('G21.hover()')
        aim('objScreen','chCoin')
        preview=p.evaluate("""()=>({plan:G21.G.hv.plan.intent,events:G21.G.hv.pv.evs.map(e=>[e.k,e.id||e.o])})""")
        assert ['found','fa'] in preview['events'] and ['collect','chCoin'] in preview['events'],preview
        p.screenshot(path=str(OUT/'m9-chest.jpg'),type='jpeg',quality=65)
        p.mouse.down();p.mouse.up()
        report['chest']=p.evaluate("""()=>({commit:G21.G.lastInput?.intent,
          found:G21.S.unitById(G21.state(),'fa').found,coins:G21.state().coins})""")
        assert report['chest']['found'] and report['chest']['coins']==60 and report['chest']['commit']==preview['plan']
        report['chest']['preview']=preview
        scene(p,'m11')
        lamps=p.evaluate("""async()=>{
          const {G,S}=G21;
          G21.mission('m11',['sena','tobi'],st=>{
            st.up.hook=true;st.up.bigbomb=true;
            for(const u of st.units.filter(u=>u.team==='e'))u.ko=true;
          });
          await GWRender.assets.ready();G21.hold(true);G.camLooks=[];G.camLook=null;
          window.sampleSlate=()=>{
            const c=APP21.lx,fill=c.fillRect;let strokes=0;
            c.fillRect=function(...args){
              if(this.fillStyle==='#ffe9a4')strokes++;
              return fill.apply(this,args);
            };
            try {G21.step(1,.016);} finally {c.fillRect=fill;}
            return strokes;
          };
          const rows=[];
          for(const [hero,intent] of [['riko',{k:'move',x:7,y:9}],
            ['riko',{k:'shoot',ref:{o:'tg'}}],['riko',{k:'pull',ref:{o:'lv'}}],
            ['sena',{k:'freeze',ref:{o:'cr'}}],['tobi',{k:'blast',x:2,y:12}],
            ['tobi',{k:'blast',x:10,y:12}]]){
            const plan=G21.act(hero,intent);if(!plan.ok)throw Error(JSON.stringify([hero,intent,plan.why]));
            for(let i=0;i<1200&&G.busy;i++)G21.step(1,.05);
            rows.push({intent,open:S.objById(G.st,'gate').open,colors:{...G.vs.runeBy},n:S.runeCount(G.st),marker:sampleSlate()});
          }
          G.bubbles=[];G.narr=[];G.pops=[];G.banner=null;G.caption2=null;G.camLook=null;G.mouse=[3,3];G21.lookAt(7,2);G21.step(1,.016);
          return rows;
        }""")
        assert [r['n'] for r in lamps]==[0,1,2,3,4,5] and all(r['open'] for r in lamps[-2:]),lamps
        assert [r['marker'] for r in lamps]==[0,0,0,0,2,2],lamps
        report['lamps']=lamps
        p.screenshot(path=str(OUT/'m11-open.jpg'),type='jpeg',quality=70)
        report['sixSocketFixture']=p.evaluate("""async()=>{
          const {G,S}=G21,previous=S.clone(G.st);
          // 通常編成で揃わない3能力。5灯の盤面を残し、技術検査でトビをナギと交代する。
          G21.mission('m11',['sena','nagi'],st=>{
            const n=S.unitById(st,'nagi');
            Object.assign(st,previous);
            st.units=st.units.filter(u=>u.id!=='tobi');st.units.push(n);
            st.party=['riko','sena','nagi'];
            Object.assign(n,{x:3,y:5,z:S.surface(st,3,5).z});
          });
          await GWRender.assets.ready();
          G.camLook=null;G.camLooks=[];const q=G21.act('nagi',{k:'waft',ref:{o:'cm'}});
          if(!q.ok)throw Error(q.why);
          for(let i=0;i<1600 && G.busy;i++)G21.step(1,.05);
          G21.lookAt(7,4);
          const proto=CanvasRenderingContext2D.prototype,fill=proto.fillRect,calls=[];
          proto.fillRect=function(x,y,w,h){calls.push([x,y,w,h,this.fillStyle]);return fill.call(this,x,y,w,h);};
          try{G21.step(1,.016);}finally{proto.fillRect=fill;}
          const f=R21.frame,sprite=f.sprites.find(s=>s.id==='gate'),o=S.objById(G.vs,'gate');
          const colors=o.lamps.map((flag,i)=>{
            const owner=G.vs.runeBy[flag],color=S.HERO[owner].color.toLowerCase(),
              pos=GWRender.project(f.camera,...R21.socket(G.vs,o,'lamp6_'+(i+1))),
              size=f.camera.zoom*sprite.e.spriteScale;
            const x=Math.round(pos[0]-1.5*size),y=Math.round(pos[1]-1.5*size);
            if(!calls.some(c=>c[0]===x && c[1]===y && c[4]===color))throw Error(flag+' '+color);
            return {flag,owner,color,x,y};
          });
          return {n:S.runeCount(G.st),open:o.open,colors};
        }""")
        assert report['sixSocketFixture']['n']==6 and report['sixSocketFixture']['open']
        report['slatePickup']=p.evaluate("""()=>{
          const {G,S}=G21,ch=S.objById(G.st,'chTab'),r=S.unitById(G.st,'riko');
          // 取得可能な隣接地点から、通常の移動で実物を回収する。
          const x=ch.x,y=ch.y+1;Object.assign(r,{x,y,z:S.surface(G.st,x,y).z});
          const plan=G21.act('riko',{k:'move',x:ch.x,y:ch.y});
          if(!plan.ok)throw Error(plan.why);
          for(let i=0;i<1600 && G.busy;i++)G21.step(1,.05);
          return {open:S.objById(G.st,'chTab').open,marker:sampleSlate()};
        }""")
        assert report['slatePickup']=={'open':True,'marker':0},report['slatePickup']
        result=p.evaluate("""async()=>{
          const {G,S}=G21;
          G21.mission('m14',['gard','nagi'],st=>{
            const o=S.objById(st,'cm3'),n=S.unitById(st,'nagi');
            for(const f of ['w1','w2']){st.flags[f]=true;}
            for(const [dx,dy] of S.DIRS){const x=o.x+dx,y=o.y+dy,s=S.surface(st,x,y);
              if(s.stand&&!S.unitAt(st,x,y)&&Math.abs(s.z-o.z)<=1){Object.assign(n,{x,y,z:s.z});break;}}
          });
          await GWRender.assets.ready();G.camLooks=[];G.camLook=null;G.bubbles=[];G.narr=[];
          const boar=G.st.units.find(u=>u.k==='boar');G21.lookAt(boar.x,boar.y);
          G21.step(1,.016);
          const pose=()=>{const s=R21.frame.sprites.find(s=>s.e.k==='boar');return {
            asset:s.e.asset,pose:s.e.motion,frame:s.frame,ms:s.e.ms,anchor:s.clip.anchor,
            xyz:[s.e.x,s.e.y,s.e.z],flipped:s.e.flipped};};
          const show=()=>{const s=R21.frame.sprites.find(s=>s.e.k==='boar'), c=document.createElement('canvas');
            c.width=128;c.height=116;const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
            const [w,h]=s.clip.cell,img=GWRender.assets.image(s.e.asset,s.e.motion);
            ctx.drawImage(img,(s.clip.static?s.row:s.frame)*w,(s.clip.static?0:s.row)*h,w,h,64-s.clip.anchor[0],98-s.clip.anchor[1],w,h);
            return c.toDataURL();};
          let prior=pose(),lastImage=show();
          const plan=G21.act('nagi',{k:'waft',ref:{o:'cm3'}});if(!plan.ok)throw Error(plan.why);
          for(let i=0;i<1400&&G.busy;i++){
            G21.step(1,.016);const cur=pose();
            if(cur.asset!==prior.asset)return {prior,cur,images:[lastImage,show()],furOff:boar.furOff};
            prior=cur;lastImage=show();
          }throw Error('霜解除なし');
        }""")
        assert result['prior']['asset']=='boar' and result['cur']['asset']=='boarbare'
        for k in ['pose','xyz','anchor']:assert result['prior'][k]==result['cur'][k],result['cur']
        images=result.pop('images')
        assert images[0]!=images[1] and result['furOff']
        for tag,img in zip(['frost','bare'],images):
            (OUT/f'm14-{tag}.png').write_bytes(base64.b64decode(img.partition(',')[2]))
        report['fur']=result
        (OUT/'missions.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),encoding='utf8')
        print('m2・m9・m11・m14 合格')
        browser.close()

if __name__=='__main__':
    main()
