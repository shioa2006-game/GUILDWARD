"""実Canvasの会話・通知の矩形と、帰還手順の加入カードを画面寸法別に照合する。"""
import json
from playwright.sync_api import sync_playwright
from v091_input import OUT
from v09_browser import server
from v09_profile import scene

def main():
    rows=[]
    with sync_playwright() as pw, server() as url:
        browser=pw.chromium.launch(channel='msedge')
        page=browser.new_page()
        page.goto(url)
        page.evaluate("""()=>{
          const ctx=document.querySelector('#cv').getContext('2d'),fill=ctx.fillText;
          ctx.fillText=function(text,x,y,...args){
            if(window.observed && ['＋40','道がひらけた！','見つけた！'].includes(text)){
              const w=ctx.measureText(text).width,size=parseInt(ctx.font.match(/(\\d+)px/)[1]);
              observed.push({text,x:x-w/2,y:y-size,w,h:size+4});
            }
            fill.call(this,text,x,y,...args);
          };
        }""")
        for width,height in [(1366,800),(1366,768),(1920,1080),(390,844)]:
            page.set_viewport_size(dict(width=width,height=height))
            for mid,word in [('m2','＋40'),('m3','道がひらけた！'),('m9','見つけた！')]:
                scene(page,mid)
                for zoom in [1,1.25]:
                    row=page.evaluate("""([word,zoom])=>{
                      const {G,S}=G21,u=S.unitById(G.st,'riko');
                      R21.zoom=zoom;G.narr=[];G.banner=null;
                      G.bubbles=[{who:'riko',text:'会話の表示範囲を確認する',life:5,t:1}];
                      G.pops=[{x:u.x,y:u.y,z:u.z+5,text:word,col:'#ffe9a0',big:true,t:.2,life:2}];
                      G.caption2={text:'道がひらけた！',t:1};
                      window.observed=[];G21.step(1,.016);
                      return {bubble:G.bubbleRect,labels:observed};
                    }""",[word,zoom])
                    b=row['bubble']
                    assert b and len(row['labels'])>=4
                    for r in row['labels']:
                        assert (r['x']+r['w']<=b['x'] or r['x']>=b['x']+b['w'] or
                                r['y']+r['h']<=b['y'] or r['y']>=b['y']+b['h']),row
                    rows.append(dict(mid=mid,width=width,height=height,zoom=zoom,**row))
                if width==1366 and height==800:
                    page.screenshot(path=str(OUT/f'notice-{mid}.jpg'),type='jpeg',quality=62)
            for mid,who in [('m3','tobi'),('m8','nagi')]:
                page.evaluate("""mid=>{
                  G21.newProfile();G21.mission(mid);
                  const {C,G}=G21;const res=C.complete(G.prof,mid,G.st);
                  HUB21.enter(res);G21.step(1,.016);
                }""",mid)
                page.evaluate("GWRender.assets.ready()")
                for _ in range(80):
                    if page.evaluate("HUB21.debug().panel==='join'"):break
                    page.evaluate('G21.step(8,.05)')
                    page.keyboard.press('Enter')
                assert page.evaluate("HUB21.debug().panel==='join'")
                row=page.evaluate("""who=>{
                  const f=GWRender.assets.portrait(who);
                  return {top:335-f.footY*4,bottom:335+(f.h-f.footY)*4,
                    left:640-f.footX*4,right:640+(f.w-f.footX)*4};
                }""",who)
                assert row['top']>=190 and row['bottom']<=350 and row['left']>=426 and row['right']<=854,row
                rows.append(dict(who=who,width=width,height=height,**row))
                if (width,height)==(1366,800):
                    page.screenshot(path=str(OUT/f'join-{who}.jpg'),type='jpeg',quality=68)
        (OUT/'panels.json').write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':')),encoding='utf8')
        print(len(rows),'件')
        browser.close()

if __name__=='__main__':
    main()
