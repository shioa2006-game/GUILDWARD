"""本編の行動キューで梁の実本数、支持面、近接射撃、棚の取付点を追跡する。"""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright
from v09_browser import ROOT, OUT, server
from v09_profile import scene

def main():
    with sync_playwright() as pw,server() as url:
        br=pw.chromium.launch(channel='msedge')
        p=br.new_page(viewport={'width':1280,'height':720})
        p.goto(url);scene(p,'m6');p.add_script_tag(path=str(ROOT/'tools/rendering-lab/scenes.js'))
        p.evaluate("G21.hold(true)")
        # 旧Labの再現地形だけ借り、本編のsim・演出・シートを使用する。
        cases=p.evaluate("""async()=>{
          const {G,S}=G21,rows=[];
          function start(key,v){
            const {st,hero}=GWScenes.create(key,v);
            G21.mission('m6',['gard','tobi'],target=>Object.assign(target,st));
            G.camLook=null;G.camLooks=[];G.narr=[];G.bubbles=[];G.banner=null;
            G21.select(hero);return hero;
          }
          for(let n=0;n<=3;n++){
            start('bridge',3-n);await GWRender.assets.ready();
            const i={k:'push',ref:{o:'p'},dir:0},plan=S.plan(G.st,'gard',i);
            const beams=S.preview(G.st,plan).evs.find(e=>e.k==='topple').beams;
            if(beams.length!==n || !G21.act('gard',i).ok)throw Error('sim: '+n);
            let checked=0;
            for(let t=0;t<500 && G.busy;t++){
              G21.step(1,.016);
              for(const s of R21.frame.sprites){
                if(s.e.k==='beam' && !beams.some(b=>b.id===s.id && b.x===s.e.x && b.y===s.e.y))throw Error('余分な梁');
                if(s.e.motion==='topple'){
                  checked++;
                  if(s.clip.bounds_xyz_by_frame[s.frame][1][1]>7+14*n+.01)throw Error('張り出し '+n);
                }
              }
            }
            const surfaces=beams.map(b=>S.surface(G.st,b.x,b.y).z);
            if(!surfaces.every(z=>z===1))throw Error('支持面');
            if(n){
              if(!G21.act('gard',{k:'move',x:4+n,y:5}).ok)throw Error('梁へ移動');
              for(let t=0;t<500 && G.busy;t++)G21.step(1,.05);
              if(G.busy)throw Error('梁の手番終了');
              const body=R21.frame.sprites.find(s=>s.id==='gard');
              if(body.e.x!==4+n || body.e.y!==5 || body.e.z!==1)throw Error('梁上の終端');
            }
            rows.push({beams:n,visibleToppleFrames:checked,surfaces});
          }
          for(const v of [0,1,4,7]){
            start('shoot',v);await GWRender.assets.ready();
            const p=G21.act('riko',{k:'shoot',ref:{u:'e1'}});
            if(!p.ok)throw Error(p.why);
            let bullet=false,attack=false,previous=Infinity;
            for(let t=0;t<1000 && G.busy;t++){
              G21.step(1,.008);
              const s=R21.frame.sprites.find(s=>s.id==='riko');
              if(s?.e.motion==='attack')attack=true;
              for(const l of R21.frame.projectiles.filter(l=>l.type==='arrow')){
                bullet=true;
                const length=Math.hypot(l.to[0]-l.pos[0],l.to[1]-l.pos[1]);
                if(length>previous+.00001)throw Error('飛翔');previous=length;
              }
            }
            const expected=S.unitById(G.st,'e1'),shown=S.unitById(G.vs,'e1');
            if(G.busy || !attack || expected.hp!==shown.hp)throw Error('射撃');
            rows.push({shotVariant:v,gameProjectile:bullet,afterHP:shown.hp});
          }
          return rows;
        }""")
        # 実地図で最後の風鳴り石を作動させ、結果確定から表示上の切替まで追う。
        last_runes=p.evaluate("""async()=>{
          const result=[],S=G21.S,G=G21.G;
          for(const mid of ['m11','m14']){
            const target=mid==='m11'?'cm':'cm3';
            G21.mission(mid,['gard','nagi'],st=>{
              const o=S.objById(st,target),n=S.unitById(st,'nagi');st.runeBy={};
              for(const flag of mid==='m11'?['r1','r2','r3','r4','r6']:['w1','w2']){
                st.flags[flag]=true;st.runeBy[flag]='riko';
              }
              for(const [dx,dy] of S.DIRS){
                const x=o.x+dx,y=o.y+dy,sf=S.surface(st,x,y);
                if(sf.stand && !S.unitAt(st,x,y) && Math.abs(sf.z-o.z)<=1){Object.assign(n,{x,y,z:sf.z});break;}
              }
            });
            G.camLook=null;G.camLooks=[];G.banner=null;G.bubbles=[];G.narr=[];
            await GWRender.assets.ready();
            G21.step(1,.016);
            const q=G21.act('nagi',{k:'waft',ref:{o:target}});
            if(!q.ok)throw Error(mid+q.why);
            const poses=new Set(),events=new Set();let prior,switched=false;
            for(let i=0;i<1700 && G.busy;i++){
              G21.step(1,.012);
              const f=R21.frame;
              if(G.cur)events.add(G.cur.e.k);
              for(const s of f.sprites){
                if(['gate','cm','cm3','nagi'].includes(s.id))poses.add(s.e.asset+'/'+s.e.motion);
                if(s.e.k==='boar'){
                  if(prior?.e.asset==='boar' && s.e.asset==='boarbare'){
                    if(prior.pos.some((v,i)=>Math.abs(v-s.pos[i])>20) || s.e.ms<prior.e.ms ||
                      GWRender.frameAt(prior.clip,s.e.ms)!==s.frame)throw Error('霜解除で位相が戻った');
                    switched=true;
                  }
                  prior=s;
                }
              }
            }
            if(G.busy || mid==='m11' && (!S.objById(G.st,'gate').open || !poses.has('ruin_gate/lifting') ||
                 G.st.runeBy.r5!=='nagi') || mid==='m14' && !switched)throw Error(mid+' '+JSON.stringify([...poses]));
            result.push({mid,poses:[...poses],events:[...events],furSwitch:switched});
          }
          return result;
        }""")
        # 実ミッションの配置にテスト用の敵／術者を置き、足場へ変わるイベントを再生する。
        platforms=p.evaluate("""async()=>{
          const {G,S}=G21, results=[];
          for(const mid of ['m10','m14']){
            let hero,intent,id;
            G21.mission(mid,['gard','tobi'],st=>{
              if(mid==='m10'){
                const def={...D21.map(mid),waves:[],enemies:[{k:'icegolem',x:7,y:11,wake:99}]};
                const fresh=S.create(def,{party:['riko','gard','tobi']});
                S.startCombat(fresh,1,[]);
                Object.assign(st,fresh);Object.assign(S.unitById(st,'riko'),{x:6,y:4});
                hero='gard';id='sbC';intent={k:'push',ref:{o:id},dir:1};
              }else{
                const o=st.objs.find(o=>o.k==='icepillar');
                hero='tobi';id=o.id;intent={k:'blast',x:o.x,y:o.y};
                for(const [dx,dy] of S.DIRS){
                  const x=o.x+dx,y=o.y+dy,s=S.surface(st,x,y);
                  if(s.stand && !S.unitAt(st,x,y)){Object.assign(S.unitById(st,hero),{x,y,z:s.z});break;}
                }
              }
            });
            G21.hold(true);await GWRender.assets.ready();G21.step(1,.016);
            const before=R21.frame.sprites.find(s=>s.id===id);
            const plan=S.plan(G.st,hero,intent);
            if(!plan.ok || before.e.spriteScale!==.85)throw Error(mid+' 開始配置 '+plan.why);
            const change=S.preview(G.st,plan).evs.find(e=>mid==='m10'?e.k==='mound':e.k==='iceblock');
            if(!change || !G21.act(hero,intent).ok)throw Error(mid+' 足場生成');
            for(let i=0;G.busy && i<1800;i++)G21.step(1,.025);
            const after=R21.frame.sprites.find(s=>s.id===change.o.id),o=change.o;
            if(G.busy || !after || after.e.spriteScale!==1 || !after.hits.some(h=>h.type==='floor' && h.z===o.z+1) ||
               S.surface(G.st,o.x,o.y).top?.id!==o.id)throw Error(mid+' 変化後の足場');
            results.push([before.e.k,after.e.motion,after.e.spriteScale]);
          }
          return results;
        }""")
        # 同じ空棚の取付点へ、実際の収集品描画が取得順に呼ばれることを確認。
        p.evaluate("G21.hold(false);G21.guild()");p.evaluate('GWRender.assets.ready()')
        slots=p.evaluate("""()=>{
          const W=R21,ids=Object.keys(D21.TROPHY),draw=W.drawTrophy,rows=[];
          const visible=[],positions=[];
          W.drawTrophy=function(c,id,...args){
            visible.push(id);const m=c.getTransform();positions.push([m.e,m.f]);
            if(Math.abs(m.a-W.zoom*.85*.58)>1e-6)throw Error('収集品の倍率');
            return draw.call(this,c,id,...args);
          };
          try{
            for(let n=0;n<=17;n++){
              W.trophies=ids.slice(0,n);visible.length=0;positions.length=0;G21.step(1,.016);
              if(JSON.stringify(W.trophies)!==JSON.stringify(visible) || new Set(positions.map(String)).size!==n)throw Error('棚 '+n);
              rows.push(visible.length);
            }
          }finally{W.drawTrophy=draw;}
          return rows;
        }""")
        # idleに焼き込まれている札は3枚。実際の描画器が2～6枚を区別する。
        notes=p.evaluate("""()=>{
          const W=R21,previous=W.boardNotes,rows=[];
          try{
            for(let n=2;n<=6;n++){
              W.boardNotes=n;G21.step(1,.016);
              const pose=W.frame.sprites.find(s=>s.id==='board').e.motion;
              if(pose!==(n===3?'idle':'notes'+n))throw Error('依頼札 '+n);
              rows.push([n,pose]);
            }
          }finally{W.boardNotes=previous;}
          return rows;
        }""")
        # 棚だけを拡大する。人物による自然な遮蔽は別途 guild-end.jpg に残す。
        p.evaluate("""()=>{G21.G.vs.units=G21.G.vs.units.filter(u=>u.id==='riko');G21.lookAt(6,1);}""")
        p.keyboard.press('=');p.keyboard.press('=');p.keyboard.press('=');p.wait_for_timeout(200)
        box=p.evaluate("""()=>{const s=R21.frame.sprites.find(s=>s.id==='shelf');return s.box.map(v=>2*v)}""")
        x,y,w,h=box
        p.screenshot(path=str(OUT/'shelf-17.png'),clip={'x':max(0,x-5),'y':max(0,y-5),'width':w+10,'height':h+10})
        (OUT/'stages.json').write_text(json.dumps({'actions':cases,'lastRunes':last_runes,'platforms':platforms,'shelfCounts':slots,'boardNotes':notes},ensure_ascii=False,indent=2),encoding='utf8')
        print(cases,platforms,slots)
        br.close()

if __name__=='__main__':main()
