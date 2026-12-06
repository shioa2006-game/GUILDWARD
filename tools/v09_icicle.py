"""峠の茶屋の氷棚。リコを射程内に配置し、公開用画面で予告線を測って実クリックする。"""
from playwright.sync_api import sync_playwright
from v09_browser import OUT, server
from v09_profile import scene


def main():
    with server() as url, sync_playwright() as pw, pw.chromium.launch(channel='msedge') as browser:
        page = browser.new_page(viewport={'width': 1280, 'height': 720})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(url)
        page.evaluate("""()=>{
          const ctx=APP21.lx, line=ctx.lineTo;
          ctx.lineTo=function(x,y){
            const dash=this.getLineDash();
            if(dash[0]===3 && dash[1]===2) window.shotPreview=[x,y];
            return line.call(this,x,y);
          };
        }""")
        for zoom in (.5, 1, 2):
            for k in range(8):
                scene(page, 'm7', """st=>{
                  const u=G21.S.unitById(st,'riko');
                  Object.assign(u,{x:8,y:7,z:G21.S.surface(st,8,7).z});
                  st.up.bow=true;
                }""")
                pos = page.evaluate("""([k,zoom])=>{
                  const {G,S}=G21;
                  G21.hold(true); R21.zoom=zoom; G21.rotate(k-R21.k); G21.lookAt(11,7);
                  G21.step(20,.016);
                  const f=R21.frame, o=S.objById(G.st,'icC'), archer=S.unitAt(G.st,o.x,o.y);
                  const ice=f.sprites.find(s=>s.id===o.id), anchor=R21.socket(G.st,o,'mount');
                  const aim=GWRender.project(f.camera,...anchor), height=ice.clip.placement.points_xyz.mount[2]/8;
                  if(Math.abs(anchor[2]-o.z-height-3)>1e-6) throw Error('吊り高さ');
                  if(Math.abs(ice.e.z+.85*height-anchor[2])>1e-6) throw Error('取付点');
                  function picks(pt){return GWRender.candidates(f,pt).some(hit=>hit.id===o.id)}
                  if(!picks(aim) || picks(GWRender.project(f.camera,anchor[0],anchor[1],o.z+height))) throw Error('新旧の選択領域');
                  if(f.hits.some(h=>h.id==='icC-shelf')) throw Error('棚に選択判定');
                  for(const id of ['icA','icB']){
                    const other=S.objById(G.st,id);
                    if(Math.abs(R21.socket(G.st,other,'mount')[2]-other.z-height)>1e-6)throw Error(id);
                  }
                  window.shotPreview=null;
                  return {aim, archer:archer.id, hp:archer.hp};
                }""", [k, zoom])
                x, y = [2*v for v in pos['aim']]
                if zoom == 1 and k == 0:
                    page.mouse.move(10, 10)
                    page.evaluate('G21.step(1,.016)')
                    page.screenshot(path=str(OUT/'m7-icicle-shelf.png'),
                                    clip={'x':x-137,'y':y-61,'width':300,'height':245})
                page.mouse.move(x, y)
                page.evaluate('G21.step(1,.016)')
                assert page.evaluate("G21.hover()?.plan?.intent?.ref?.o") == 'icC', (k,zoom)
                assert page.evaluate('window.shotPreview') == pos['aim'], (k,zoom)
                page.mouse.click(x, y)
                result=page.evaluate("""()=>{
                  const {G,S}=G21, o=S.objById(G.vs,'icC'), R=R21;
                  const start=R.socket(G.vs,o,'origin'), tip=R.socket(G.vs,o,'tip'), aim=R.socket(G.vs,o,'mount');
                  let flight=false, falling=false;
                  if(G.lastInput.intent.ref.o!==o.id)throw Error('確定対象');
                  for(let i=0;G.busy && i<900;i++){
                    G21.step(1,.025);
                    const line=G.lines.find(l=>l.formal && l.k==='arrow');
                    if(line){flight=true;if(line.to.some((v,j)=>v!==aim[j])) throw Error('矢の命中点');}
                    const ice=R.frame.sprites.find(s=>s.id===o.id && s.e.motion==='falling');
                    if(ice){
                      const {t,dur,e}=G.cur;
                      const expected=start[2]+(e.z1-tip[2])*(t/dur)**2;
                      if(Math.abs(ice.e.z-expected)>1e-6 || (!falling && start[2]-ice.e.z>.1))throw Error('落下の連続性');
                      falling=true;
                    }
                  }
                  if(G.busy || !flight || !falling || !S.objById(G.vs,o.id).gone || G.st.stats.icicles!==1)throw Error('落下後');
                  const archer=G.vs.units.find(u=>u.k==='archer' && u.x===o.x && u.y===o.y);
                  return {hp:archer.hp, expectedDamage:G.lastInput.damage[archer.id]};
                }""")
                assert result['hp']==max(0,pos['hp']-result['expectedDamage'])<pos['hp'], (k,zoom,result)
            print('8方向で照準・クリック・飛翔・落下・命中を確認', zoom, flush=True)
        assert not errors, errors


if __name__ == '__main__':
    main()
