"""本編の描画器に全納品クリップを通し、実盤面で距離駆動の歩行と転動を測る。"""
import io
import json
from PIL import Image
from playwright.sync_api import sync_playwright
from v09_browser import ROOT, OUT, server
from v09_profile import scene

def main():
    with sync_playwright() as pw,server() as url:
        b=pw.chromium.launch(channel='msedge')
        p=b.new_page(viewport={'width':1280,'height':720})
        p.add_init_script("""(()=>{const raf=requestAnimationFrame.bind(window);
          window.requestAnimationFrame=fn=>raf(function tick(t){
            if(window.pauseGame && fn.name==='frame')raf(tick);else fn(t);
          });})()""")
        p.goto(url);scene(p,'m1');p.evaluate('window.pauseGame=true')
        # 本体描画器と同じ画像取得・入力形状。ここだけは全姿勢を指定する技術用の小地図。
        report=p.evaluate("""async()=>{
          const R=GWRender,W=R21,A=R.assets,base=G21.state(),ctx=document.createElement('canvas').getContext('2d');
          ctx.canvas.width=640;ctx.canvas.height=360;
          const st={...base,W:3,H:3,sec:'poses',h:Array(9).fill(0),t:Array(9).fill('g'),hidden:[],waves:[],objs:[],units:[]};
          const out={},rest={};let sampled=0;
          for(const [asset,def] of Object.entries(GWAssets.assets)){
            const first=Object.values(def.clips)[0],actor=/^(01|02|04|05)/.test(first.png);
            const [kind,sub]=def.ids[0].split('.');
            const e={id:'probe',k:actor?asset:kind,sub,x:1,y:1,z:0,heading:0,hp:10,mhp:10};
            if(actor)e.team='e';
            if(kind==='bridge'){e.cells=[[1,1]];e.hinge=[1,1];}
            st.units=actor?[e]:[];st.objs=actor?[]:[e];A.prepare(st,true);await A.ready();
            out[asset]=[];
            for(const [name,c] of Object.entries(def.clips)){
              if(asset==='stone_pillar')e.k=name==='beam'?'beam':'pillar';
              if(asset==='ice_pillar')e.k=name==='broken'?'iceblock':'icepillar';
              if(asset==='snowball'){e.snow=name==='mound';e.k=e.snow?'rubble':'snowball';}
              const fullSize=actor ? !first.png.startsWith('02-enemies/') :
                ['wooden_crate','stone_block','rock_rubble','stone_pillar','drawbridge'].includes(asset) ||
                (asset==='ice_pillar' && name==='broken') || (asset==='snowball' && name==='mound');
              const expectedScale=fullSize?1:.85;
              e.motion=name;const img=A.image(asset,name);if(!img)throw Error(asset+'/'+name);
              for(let k=0;k<8;k++){
                W.k=k;W.zoom=1;W.cam={x:0,y:0};
                e.ms=c.total-c.durations.at(-1)/2;
                W.draw(ctx,{st,sec:{bg:{}},disp:{},odisp:{},tint:{}},0);
                const s=W.frame.sprites.find(q=>q.id==='probe');
                const originZ=asset==='hanging_icicle' && name!=='falling' ? (1-expectedScale)*24/8 : 0;
                if(!s || s.clip!==c || s.row!==(1+k)%8 || s.frame!==c.durations.length-1 ||
                 s.pos.some((v,i)=>Math.abs(v-R.project(W.frame.camera,1,1,originZ)[i])>0.00001))throw Error(JSON.stringify({asset,name,k,frame:s?.frame,row:s?.row,pos:s?.pos,expected:c.durations.length-1}));
                const expectedBox=[];
                for(let axis=0;axis<2;axis++){
                  const edge=Math.round(s.pos[axis]-c.anchor[axis]*expectedScale);
                  expectedBox[axis]=edge;
                  expectedBox[axis+2]=Math.round(s.pos[axis]+(c.cell[axis]-c.anchor[axis])*expectedScale)-edge;
                }
                if(String(s.box)!==String(expectedBox))throw Error('画像の表示倍率 '+asset+'/'+name);
                let preview;
                const capture={save(){},restore(){},drawImage(...args){preview=args.slice(-4);}};
                if(actor)W.drawUnit(capture,st,e,e,0);
                else W.drawObj(capture,st,e,0,e);
                if(String(preview)!==String(expectedBox))throw Error('予告の表示倍率 '+asset+'/'+name);
                sampled++;
              }
              out[asset].push(name);
            }
          }
          return {clips:out,sampled,errors:A.stats().errors};
        }""")
        # 上記は別のCanvasを作っても実描画器が持つ表示面は本体。通常起動から戻して実イベントを再生。
        p.reload();scene(p,'m1')
        p.evaluate("G21.hold(true)")
        walk=p.evaluate("""()=>{
          const st=G21.state(),S=G21.S,r=S.unitById(st,'riko');let best=null;
          for(let y=0;y<st.H;y++)for(let x=0;x<st.W;x++){
            const plan=S.plan(st,'riko',{k:'move',x,y});if(!plan.ok)continue;
            const ev=S.preview(st,plan).evs.find(e=>e.k==='walk');
            if(!ev)continue;
            const turns=ev.path.filter((p,i,a)=>i>1 && (p[0]-a[i-1][0]!==a[i-1][0]-a[i-2][0] || p[1]-a[i-1][1]!==a[i-1][1]-a[i-2][1])).length;
            const grade=ev.path.length+3*turns+10*(ev.path.some(q=>q[2]!==r.z));
            if(!best || grade>best.grade)best={x,y,path:ev.path,grade};
          }
          G21.act('riko',{k:'move',x:best.x,y:best.y});const stride=GWRender.assets.clip('rico','walk').suggested_forward_per_frame_model_units;
          let frames=0,errors=0;
          for(let n=0;n<800 && G21.G.busy;n++){
            G21.step(1,.016);const cur=G21.G.cur,s=R21.frame.sprites.find(q=>q.id==='riko');
            const ev=cur?.e.k==='group'?cur.e.evs.find(e=>e.k==='walk' && e.id==='riko'):cur?.e;
            if(ev?.k!=='walk' || s?.e.motion!=='walk')continue;
            const t=cur.t-(ev._delay||0),segs=ev._s.list,seg=segs.find(s=>t<s.t0+s.d)||segs.at(-1);
            if(seg.link)continue;
            const d=s.e,dist=seg.distance+Math.hypot(d.x-seg.a[0],d.y-seg.a[1]);
            if(s.frame!==Math.floor(dist*14/stride)%s.clip.durations.length)errors++;
            frames++;
          }
          const u=S.unitById(G21.state(),'riko'),s=R21.frame.sprites.find(q=>q.id==='riko');
          return {...best,stride,frames,errors,end:[u.x,u.y,u.z],drawn:[s.e.x,s.e.y,s.e.z]};
        }""")
        assert walk['frames'] and not walk['errors'] and walk['end']==walk['drawn']==walk['path'][-1],walk
        report['walk']=walk
        p.evaluate("G21.hold(false)");scene(p,'m5');p.evaluate("G21.hold(true)")
        p.evaluate("""()=>{
          const S=G21.S,st=G21.state();
          for(let y=0;y<st.H;y++)for(let x=0;x<st.W;x++){
            const i={k:'blast',x,y},q=S.plan(st,'tobi',i);
            if(q.ok && S.preview(st,q).evs.some(e=>e.k==='slide' && e.roll)){
              G21.lookAt(x,y);G21.act('tobi',i);return;
            }
          }
          throw Error('転動経路がない');
        }""")
        frames=[];motions=set()
        for _ in range(100):
            p.evaluate("G21.step(1,.08)")
            poses=p.evaluate("R21.frame.sprites.filter(s=>['tobi','boulder'].includes(s.e.asset)).map(s=>s.e.asset+'/'+s.e.motion)")
            motions.update(poses)
            if len(frames)<45 and (not frames or 'tobi/attack' in poses or 'boulder/roll' in poses or p.evaluate("['boom','bomb'].includes(G21.G.cur?.e?.k)")):
                data=p.locator('#cv').screenshot(type='jpeg',quality=72)
                frames.append(Image.open(io.BytesIO(data)).convert('RGB').resize((384,216)).quantize(colors=96))
            if not p.evaluate("G21.G.busy"): break
        frames[0].save(OUT/'boulder.gif',save_all=True,append_images=frames[1:],duration=80,loop=0,optimize=True)
        report['roll']=sorted(motions)
        assert 'boulder/roll' in motions and 'tobi/attack' in motions
        assert report['sampled']==203*8 and not report['errors']
        (OUT/'motions.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
        print(report['sampled'],walk,motions)
        b.close()

if __name__=='__main__':main()
