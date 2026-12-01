"""v0.6 と v0.7 で同じ位置を指し、描画された文字・札への移動・クリックを比較する。"""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--game', type=Path, default=Path(__file__).resolve().parents[1])
parser.add_argument('--shots', required=True, type=Path)
args = parser.parse_args()
args.shots.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge')
    page = browser.new_page(viewport={'width': 1280, 'height': 720})
    page.goto((args.game.resolve() / 'index.html').as_uri())
    page.evaluate("""() => {
      const ctx = document.querySelector('canvas').getContext('2d'), draw = ctx.fillText;
      window.words = [];
      ctx.fillText = function(s,...rest) { words.push(String(s)); return draw.call(this,s,...rest); };
    }""")
    current = page.evaluate('!!G21.S.MODELS')
    for mid, kind in [('m1', 'chip'), ('m2', 'chip'), ('m8', 'chime'), ('m13', 'icegolem'), ('m14', 'icepillar'), ('m14', 'chime')]:
        point = page.evaluate("""([id,k]) => {
          G21.newProfile(); G21.mission(id, ['gard','nagi'], st => {
            st.up.hook=true; if(id==='m13') G21.S.startCombat(st,1,[]);
            const o=st.objs.find(o=>o.k===k);
            if(k==='chime' && o){const n=G21.S.unitById(st,'nagi'); for(const [dx,dy] of G21.S.DIRS){
              const x=o.x+dx,y=o.y+dy, sf=G21.S.surface(st,x,y); if(sf.stand && !G21.S.unitAt(st,x,y)){Object.assign(n,{x,y,z:sf.z});break;}
            }}
          });
          G21.select('nagi'); const G=G21.G; G.camLook=null; G.bubbles=[];G.narr=[];G.talkQ=[];G.banner=null;
          const st=G.st, e=k==='icegolem'?st.units.find(u=>u.k===k):st.objs.find(o=>o.k===k);
          if(e) G21.lookAt(e.x,e.y);
          return e?e.id:null;
        }""", [mid, kind])
        page.wait_for_timeout(1100)
        if kind == 'chip':
            found = False
            pts = page.evaluate("""() => G21.R.unitRects.concat(G21.R.objRects || []).flatMap(r=>
              [0.25,0.5,0.8].map(f=>[Math.round(2*r.x+r.w),Math.round(2*(r.y+r.h*f))]))""")
            for x, y in pts:
                if not (15 < x < 1250 and 70 < y < 600):
                    continue
                page.mouse.move(x,y)
                page.wait_for_timeout(45)
                if page.evaluate('!!(G21.G.ovl && G21.G.ovl.n>1)'):
                    found = True
                    break
            if not found:
                assert not current, (mid,'かさなりを作れない')
                print(mid, '札の候補なし')
                continue
            page.wait_for_timeout(550)
            rect = page.evaluate('G21.G.ovl.rect')
            if not rect:
                print(mid, '札なし')
                continue
            start = page.evaluate('JSON.stringify(G21.state())')
            target = [rect['x']+rect['w']/2, rect['y']+rect['h']/2]
            route=[]
            for i in range(1,11):
                page.mouse.move(x+(target[0]-x)*i/10,y+(target[1]-y)*i/10)
                page.wait_for_timeout(20)
                route.append(page.evaluate('G21.G.ovl?.rect || null'))
            page.screenshot(path=args.shots / (mid+'-chip.png'))
            page.mouse.click(*target)
            if current:
                assert all(r==rect for r in route) and page.evaluate('G21.G.ovl?.idx')==1, mid
                assert start==page.evaluate('JSON.stringify(G21.state())'),mid
            print(mid, '札', rect, '固定', all(r==rect for r in route), '押した候補',page.evaluate('G21.G.ovl?.idx'), '盤面同一',start==page.evaluate('JSON.stringify(G21.state())'))
            if current and mid=='m2':
                # 札の元になった当たり枠だけを次のmousemoveの間に外す。盤面の駒・視点は動かさない。
                # 待機アニメで絵の縁がずれても、表示中の札で選んでいる相手を保つ。
                page.evaluate("""() => {
                  const cv=document.querySelector('canvas'), R=G21.R;
                  cv.addEventListener('mousemove', () => {
                    const unit=R.unitRects, obj=R.objRects;
                    R.unitRects=[]; R.objRects=[];
                    setTimeout(() => {R.unitRects=unit; R.objRects=obj;},0);
                  }, {capture:true, once:true});
                }""")
                chosen=page.evaluate('[G21.G.ovl.sig,G21.G.ovl.idx]')
                page.mouse.move(target[0]+1,target[1])
                assert page.evaluate('[G21.G.ovl?.sig,G21.G.ovl?.idx]')==chosen, '表示済みの札の候補が絵の枠で変わった'
                print('札を指す間に描画枠だけを変えても、候補・選択番号は同一')
            if current and mid=='m1':
                # 描画するカメラを固定し、同じ実地図の重なりを四隅付近へ移す。
                page.evaluate('G21.hold(true)')
                old_x,old_y=x,y
                for edge_x,edge_y in [(55,105),(1210,105),(55,548),(1210,548)]:
                    page.mouse.move(650,40);page.wait_for_timeout(360)
                    page.evaluate("""([dx,dy])=>{
                      G21.G.ovl=null;G21.R.cam.x+=dx/2;G21.R.cam.y+=dy/2;
                    }""",[old_x-edge_x,old_y-edge_y])
                    page.wait_for_timeout(50)
                    page.mouse.move(edge_x,edge_y)
                    page.wait_for_timeout(65)
                    # 物理的な待ち時間と独立した、札の初回表示タイマーだけを進める。
                    page.evaluate("if(G21.G.ovl) G21.G.ovl.still=G21.G.t-1")
                    page.wait_for_timeout(70)
                    r=page.evaluate('G21.G.ovl?.rect')
                    assert r,(edge_x,edge_y,page.evaluate('G21.hover()'))
                    assert not (r['x']<=edge_x<=r['x']+r['w'] and r['y']<=edge_y<=r['y']+r['h']), (edge_x,edge_y,r)
                    dest=[r['x']+r['w']/2,r['y']+r['h']/2]
                    sig=page.evaluate('G21.G.ovl.sig')
                    page.mouse.move(*dest,steps=10);page.mouse.click(*dest)
                    assert page.evaluate('G21.G.ovl?.idx')==1 and start==page.evaluate('JSON.stringify(G21.state())')
                    page.mouse.move(645,350);page.wait_for_timeout(100)
                    assert page.evaluate('G21.G.ovl?.sig')==sig
                    page.mouse.move(*dest);page.wait_for_timeout(50)
                    assert page.evaluate('G21.G.ovl?.idx')==1
                    page.mouse.move(645,350);page.wait_for_timeout(400)
                    assert page.evaluate('G21.G.ovl?.sig')!=sig
                    print('端の札',edge_x,edge_y,r,'クリック・猶予内の復帰・猶予後の解除')
                    old_x,old_y=edge_x,edge_y
                page.evaluate('G21.hold(false)')
        else:
            pt = page.evaluate("""([k,id])=> k==='icegolem'?G21.unitScreen(id):G21.objScreen(id)""", [kind,point])
            if not pt:
                print(mid, kind, '対象の矩形なし')
                continue
            page.mouse.move(pt['x'],pt['y']-5)
            page.wait_for_timeout(130)
            for _ in range(6):
                if page.evaluate("G21.hover()?.target") == kind:
                    break
                page.keyboard.press('f')
                page.wait_for_timeout(55)
            page.evaluate('words=[]')
            page.wait_for_timeout(150)
            info=page.evaluate("""() => ({hv:G21.hover(),cell:G21.G.hv?.cell,
               foot:G21.G.hv?.foot,lines:[...new Set(words)].filter(w=>/高さ|凍ら|門の灯|風鳴り石|毛皮|重すぎ/.test(w))})""")
            print(mid,kind,info)
            if current:
                assert info['hv']['target']==kind and info['foot'], (mid,info)
                assert not any('高さ' in line for line in info['lines']), info
                if kind=='icegolem':
                    assert '凍らない敵' in info['hv']['why'] and '凍らせれば' not in info['hv']['why']
                if kind=='chime':
                    assert any('風鳴り石が鳴る（1 / 3）' in line for line in info['lines']),info
            page.screenshot(path=args.shots / (mid+'-'+kind+'.png'))
    browser.close()
