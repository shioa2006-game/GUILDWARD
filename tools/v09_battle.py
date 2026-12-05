"""本編の仮想時計で、敵10種の命中・箱等の支持面・米俵の減少を照合する。"""
import json
from playwright.sync_api import sync_playwright
from v09_browser import OUT, server
from v09_profile import scene


def main():
    with sync_playwright() as pw,server() as url:
        browser=pw.chromium.launch(channel='msedge')
        p=browser.new_page(viewport={'width':1280,'height':720})
        p.goto(url);scene(p,'m1')
        p.evaluate("G21.hold(true)")
        result=p.evaluate("""async()=>{
          const S=G21.S,G=G21.G,A=GWRender.assets,enemies=[],supports=[],sacks=[];
          function flat(objs,foes){
            const rows=Array(7).fill('1111111'),tiles=Array(7).fill('ggggggg');
            return S.create({id:'m1',W:7,H:7,hmap:rows,tmap:tiles,start:[[1,3],[1,5],[1,1]],
              objs,enemies:foes},{party:['riko','gard','sena']});
          }
          async function start(mid,setup){
            G21.mission(mid,['gard','sena'],setup);
            G.camLook=null;G.camLooks=[];G.narr=[];G.talkQ=[];G.banner=null;G.bubbles=[];
            await A.ready();G21.step(1,.016);
          }
          function drain(check){
            for(let i=0;i<4000 && G.busy;i++){G21.step(1,.024);check();}
            if(G.busy)throw Error('未完了');
          }
          for(const kind of Object.keys(S.ENEMY).filter(k=>!['turtle','boar'].includes(k))){
            await start('m1',st=>{
              const base=flat([],[{k:kind,x:4,y:3,wake:99,grp:1}]);
              S.startCombat(base,1,[]);Object.assign(st,base);st.raid=null;
            });
            const enemy=S.liveEnemies(G.st)[0],hp=st=>S.heroes(st).map(u=>u.hp);
            const before=hp(G.st);G21.endTurn();
            const predicted=hp(G.st),poses=new Set();let marker=null,release=false,handoff;
            drain(()=>{
              const body=R21.frame.sprites.find(s=>s.id===enemy.id);
              if(body){
                poses.add(body.e.motion);
                if(body.e.motion==='attack'){
                  const event=body.clip.events[0], e=body.e;
                  marker=event.name;
                  if(event.handoff_model_xyz)handoff=GWRender.modelPoint([e.x,e.y,e.z],e.heading,event.handoff_model_xyz,.85);
                }
              }
              const shot=R21.frame.projectiles.find(v=>['arrow','water'].includes(v.type));
              if(shot){
                if(!handoff || shot.from.some((n,i)=>Math.abs(n-handoff[i])>1e-6))throw Error(kind+' 飛翔開始点');
                release=true;
              }
            });
            if(!marker || (S.ENEMY[kind].ranged && !release) || !before.some((v,i)=>v>predicted[i]) || String(hp(G.vs))!==String(predicted))
              throw Error(kind+JSON.stringify({marker,poses:[...poses],before,predicted}));
            enemies.push({kind,poses:[...poses],marker,release,before,after:predicted});
          }
          for(const [kind,height] of [['crate',1],['block',1],['iceblock',1],['rubble',1],['rubble',2],['beam',1]]){
            await start('m1',st=>{const base=flat([{k:kind,id:'top',x:3,y:3,rh:height}],[]);
              if(height===2)base.objs.push({k:'crate',id:'step',x:2,y:3,z:1});
              Object.assign(st,base);
            });
            const sf=S.surface(G.st,3,3),i={k:'move',x:3,y:3};
            if(!sf.stand || !G21.act('riko',i).ok)throw Error('足場 '+kind);
            drain(()=>{});
            const s=R21.frame.sprites.find(s=>s.id==='riko');
            if(s.e.z!==sf.z || s.e.x!==3 || s.e.y!==3)throw Error('高さ '+kind);
            for(let k=0;k<8;k++){
              R21.k=k;G21.step(1,.016);const f=R21.frame;
              const xy=GWRender.project(f.camera,3,3,sf.z);
              if(!GWRender.candidates(f,xy).some(h=>h.type==='floor' && h.x===3 && h.y===3 && h.z===sf.z))
                throw Error('天板の選択 '+kind);
            }
            supports.push({kind,height:sf.z,views:8});
          }
          for(const initial of [3,2,1]){
            await start('m5',st=>{
              const thief=S.liveEnemies(st).find(e=>e.k==='raider');
              const [x,y]=st.raid.cells[0];Object.assign(thief,{x,y,z:S.surface(st,x,y).z,active:true});
              st.raid.sacks=initial;
              for(const e of S.liveEnemies(st))if(e.id!==thief.id)e.frozen=2;
            });
            const poses=new Set();
            const snapshot=()=>{const s=R21.frame.sprites.find(s=>s.e.sub==='granary');if(s)poses.add(s.e.motion);};
            snapshot();G21.endTurn();drain(snapshot);
            if(!poses.has('sacks'+(initial-1)) || G.st.raid.sacks!==initial-1)throw Error('米俵 '+initial+' '+[...poses]);
            sacks.push({initial,after:G.st.raid.sacks,poses:[...poses]});
          }
          return {enemies,supports,sacks};
        }""")
        (OUT/'battle.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
        print(result)
        browser.close()


if __name__=='__main__':
    main()
