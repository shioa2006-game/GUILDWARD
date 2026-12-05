"""正式ソケットの座標と、本編のキューが描く作用点を8方向で比較する。"""
import json
from playwright.sync_api import sync_playwright
from v09_browser import OUT, server
from v09_profile import scene


def main():
    with sync_playwright() as pw, server() as url:
        browser=pw.chromium.launch(channel='msedge')
        p=browser.new_page(viewport={'width':1280,'height':720})
        p.goto(url)
        scene(p,'m1')
        p.evaluate('G21.hold(true)')
        result=p.evaluate("""async()=>{
          const S=G21.S,G=G21.G,R=GWRender,results=[];
          const cases=[
            ['m1','anchor','hook','riko','rope'],['m11','anchor','hook','riko','rope'],
            ['m2','target','center','riko','shoot'],['m7','lever','handle','riko','pull'],
            ['m11','crystal','focus','sena','freeze'],['m8','chime','ring_fx','nagi','waft']
          ];
          for(const [mid,kind,socket,hero,verb] of cases){
            let intent,id;
            G21.mission(mid,['sena','nagi'],st=>{
              st.up.hook=true;st.up.rope2=true;
              const o=st.objs.find(o=>o.k===kind);
              id=o.id;intent=verb==='rope'?{k:verb,o:id}:{k:verb,ref:{o:id}};
              const u=S.unitById(st,hero);
              let best=-1,cell;
              for(let y=0;y<st.H;y++)for(let x=0;x<st.W;x++){
                const sf=S.surface(st,x,y), dist=Math.hypot(x-o.x,y-o.y);
                if(!sf.stand || S.unitAt(st,x,y) || !dist || dist>5)continue;
                Object.assign(u,{x,y,z:sf.z});
                const plan=S.plan(st,hero,intent);
                if(plan.ok && !plan.path?.length && dist>best){cell=[x,y,sf.z];best=dist;}
                else if(plan.ok && best<0){cell=[x,y,sf.z];best=0;}
              }
              if(!cell)throw Error(mid+' '+kind+' 合法な一手');
              [u.x,u.y,u.z]=cell;
            });
            G.camLook=null;G.camLooks=[];G.banner=null;G.bubbles=[];G.narr=[];
            await R.assets.ready();G21.step(1,.016);
            const placement=R21.frame.sprites.find(s=>s.id===id),o=S.objById(G.vs,id);
            const point=R.modelPoint([placement.e.x,placement.e.y,placement.e.z],placement.e.heading,
              placement.clip.placement.points_xyz[socket],placement.e.spriteScale,R.assets.data(placement.e.asset).gain);
            if(!G21.act(hero,intent).ok)throw Error(verb);
            let found=false,maxError=0;
            for(let i=0;G.busy && i<1800;i++){
              G21.step(1,.012);
              let at;
              if(verb==='waft') {
                const fx=G.cur?.e.k==='chime' && G.fx.find(f=>f.k==='ring');
                if(fx)at=[fx.x,fx.y,fx.z];
              }else if(verb==='freeze')at=G.fx.find(f=>f.k==='frost')?.to;
              else at=G.lines.find(l=>l.k===({pull:'hook',shoot:'arrow',rope:'ropeThrow'})[verb])?.to;
              if(!at)continue;
              found=true;
              for(let k=0;k<8;k++){
                const cam=R.camera(G.st,k,320,180,2),a=R.project(cam,...at),b=R.project(cam,...point);
                maxError=Math.max(maxError,Math.hypot(a[0]-b[0],a[1]-b[1]));
              }
            }
            if(G.busy || !found || maxError>1)throw Error([mid,kind,found,maxError].join(' '));
            results.push({mid,id,kind,verb,socket,clip:placement.e.motion,point,maxPixelErrorAt200:maxError});
          }
          return results;
        }""")
        (OUT/'sockets.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
        print(result)
        browser.close()


if __name__=='__main__':
    main()
