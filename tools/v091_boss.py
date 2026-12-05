"""実際のm14の予測とCanvasに描いた2行を、向き・倍率・ボス状態別に照合する。"""
import json
from playwright.sync_api import sync_playwright
from v09_browser import server
from v091_input import OUT

def main():
    with sync_playwright() as pw, server() as url:
        browser=pw.chromium.launch(channel='msedge')
        page=browser.new_page(viewport={'width':1366,'height':800})
        page.goto(url)
        result=page.evaluate("""async()=>{
          const {G,S}=G21, rows=[];
          G21.hold(true);
          const ctx=document.querySelector('#cv').getContext('2d'),fill=ctx.fillText;
          let labels;
          ctx.fillText=function(text,x,y,...rest){
            if(x===24 && (y===86 || y===108))labels.push([text,y]);
            fill.call(this,text,x,y,...rest);
          };
          try {
            for(const [name,props,expected] of [
              ['aim',{},'狙いを定める'],['charge',{aim:1},'突進'],
              ['rest',{flipped:2},'休む'],['recover',{flipped:1},'目を覚まして'],
              ['frozen',{frozen:1,aim:1},'凍結で休む']]){
              labels=[];
              G21.mission('m14',['tobi','sena'],st=>{
                const e=st.units.find(u=>u.k==='boar');Object.assign(e,props);
              });
              await GWRender.assets.ready();
              G.camLooks=[];G.camLook=null;G.narr=[];G.banner=null;G.bubbles=[];
              for(const zoom of [.75,1,1.25,2]){
                R21.zoom=zoom;
                for(let k=0;k<8;k++){
                  G21.rotate(1);labels=[];G21.step(1,.016);
                  if(labels.length!==2 || !labels[1][0].includes(expected) ||
                      labels[0][0].includes('すき')!==!!props.flipped)throw Error(JSON.stringify([name,labels,G.intents]));
                  rows.push({name,k:R21.k,zoom,labels});
                }
              }
            }
          } finally {ctx.fillText=fill;}
          return rows;
        }""")
        page.evaluate("""async()=>{
          const {G}=G21;
          G21.mission('m14',['tobi','sena'],st=>{st.units.find(e=>e.k==='boar').flipped=1;});
          await GWRender.assets.ready();
          G.camLooks=[];G.camLook=null;G.narr=[];G.bubbles=[];G.banner=null;G.mouse=[2,2];
          const b=G.st.units.find(e=>e.k==='boar');
          R21.zoom=1;G21.lookAt(b.x,b.y);G21.step(1,.016);
        }""")
        page.screenshot(path=str(OUT/'boar-hud.jpg'),type='jpeg',quality=70)
        # 大型画像の奥の候補に、実キーで往復する。
        bounds=page.locator('#cv').bounding_box()
        overlaps=[]
        for k in range(8):
            points=page.evaluate("""k=>{
              const b=G21.G.st.units.find(e=>e.k==='boar');R21.k=k;
              G21.lookAt(b.x,b.y);G21.step(1,.016);
              const r=R21.unitRects.find(q=>q.id===b.id);
              return [.5,.2,.8].flatMap(x=>[.25,.5,.1,.75,.9].map(y=>[
                2*(r.x+r.w*x),2*(r.y+r.h*y)]));
            }""",k)
            for x,y in points:
                page.mouse.move(bounds['x']+x*bounds['width']/1280,bounds['y']+y*bounds['height']/720)
                page.evaluate('G21.step(1,.016)')
                names=page.evaluate('G21.G.ovl?.names || []')
                if '雪喰い大猪' in names and len(names)>1:break
            assert '雪喰い大猪' in names and len(names)>1,[k,names]
            def chosen():return page.evaluate('G21.G.ovl.names[G21.G.ovl.idx]')
            before=chosen();page.keyboard.press('f');page.evaluate('G21.step(1,.016)');after=chosen()
            page.keyboard.press('Shift+f');page.evaluate('G21.step(1,.016)')
            assert after!=before and before==chosen(),[k,names,before,after]
            overlaps.append(dict(k=k,point=[x,y],candidates=names,first=before,next=after))
        (OUT/'boar-selection.json').write_text(json.dumps(overlaps,ensure_ascii=False,indent=1),encoding='utf8')
        (OUT/'boar-hud.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf8')
        print(len(result),'件')
        browser.close()

if __name__=='__main__':
    main()
