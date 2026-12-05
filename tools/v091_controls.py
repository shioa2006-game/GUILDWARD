"""ショップ切替と連打、タッチの候補選択とUndoを通常入力で確認する。"""
import json
from playwright.sync_api import sync_playwright
from v091_input import OUT, SETUP
from v09_browser import server

def main():
    result={}
    with sync_playwright() as pw,server() as url:
        browser=pw.chromium.launch(channel='msedge')
        p=browser.new_page(viewport={'width':1280,'height':720})
        p.add_init_script("""{const raf=requestAnimationFrame.bind(window);
          window.requestAnimationFrame=fn=>fn.name!=='frame'?raf(fn):raf(function tick(t){
            if(window.pauseDraw)raf(tick);else fn(t);
          });}""")
        p.goto(url)
        p.evaluate("""()=>{const prof=G21.newProfile();prof.coins=600;
          prof.done.m1=true;prof.done.m8=true;prof.roster.push('nagi');G21.guild();}""")
        p.wait_for_function("!HUB21.loading()");p.evaluate("HUB21.open('shop')")
        def button(key):
            p.wait_for_function("key=>G21.buttons().some(b=>b.key===key && !b.off)",arg=key)
            b=p.evaluate("key=>G21.buttons().find(b=>b.key===key)",key)
            p.mouse.click(b['x'],b['y'])
        button('shopitem_fan')
        p.wait_for_function("G21.buttons().some(b=>b.key==='buy_fan')")
        p.evaluate('window.pauseDraw=true')
        button('shopitem_bow');button('buy_fan')
        assert p.evaluate("G21.prof().coins===600 && !G21.prof().up.fan")
        p.evaluate('window.pauseDraw=false');button('buy_bow')
        assert p.evaluate("G21.prof().coins===480 && G21.prof().up.bow && !G21.prof().up.fan")
        result['shop']={'before':600,'staleClick':600,'afterBow':480,'fanBought':False}
        mobile=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
        mobile.goto(url);pt=mobile.evaluate(SETUP)
        # 技術入口で配置を差し替えた後に、通常の手番開始と同じUndoの基準を置く。
        mobile.evaluate('G21.G.phaseStart=G21.S.clone(G21.state())')
        mob=mobile.locator('#cv').bounding_box()
        def tap(pt):
            mobile.touchscreen.tap(mob['x']+pt['x']*mob['width']/1280,mob['y']+pt['y']*mob['height']/720)
        tap(pt)
        mobile.wait_for_function("G21.buttons().some(b=>b.key==='ovl')")
        assert mobile.evaluate('!G21.G.lastInput')
        source=mobile.evaluate("G21.G.ovl.names")
        chip=mobile.evaluate("G21.buttons().find(b=>b.key==='ovl')")
        tap(chip);mobile.wait_for_timeout(40)
        alternate=mobile.evaluate("G21.G.hv?.intent || G21.G.hv?.plan?.intent")
        assert alternate and alternate.get('k')=='select',[source,alternate]
        rev=mobile.evaluate('R21.revision')
        tap(pt)
        assert mobile.evaluate("([rev,id])=>!G21.G.lastInput && G21.G.sel===id && R21.revision>rev",[rev,alternate['id']])
        mobile.evaluate("G21.lookAt(G21.state().objs.find(o=>o.k==='snowball').x,G21.state().objs.find(o=>o.k==='snowball').y)")
        mobile.wait_for_timeout(100)
        pt=mobile.evaluate("G21.objScreen(G21.state().objs.find(o=>o.k==='snowball').id)")
        tap(pt);mobile.wait_for_timeout(80)
        chosen=mobile.evaluate("G21.G.hv?.plan?.intent")
        assert chosen and chosen['k']=='push',[source,chosen]
        before=mobile.evaluate("JSON.stringify(G21.state())")
        tap(pt)
        mobile.wait_for_function("!!G21.G.lastInput && !G21.busy()")
        assert mobile.evaluate('G21.G.lastInput.intent')==chosen
        mobile.keyboard.press('z')
        # tutorial の既読印は盤面と独立。ユニット、物体、HP、手番を照合する。
        restored=json.loads(mobile.evaluate("JSON.stringify(G21.state())"))
        for key in ['units','objs','turn','mode','flags']:
            assert json.loads(before)[key]==restored[key],key
        result['touch']={'candidates':source,'alternate':alternate,'confirmed':chosen,'undo':True}
        result['browser']=browser.version
        (OUT/'controls.json').write_text(json.dumps(result,ensure_ascii=False,indent=1),encoding='utf8')
        print(result)
        browser.close()

if __name__=='__main__':
    main()
