"""広間の棚1枚の復号を止め、待機、失敗、再試行、帰還報酬を実画面で確認する。"""
import json
from playwright.sync_api import sync_playwright
from v091_input import OUT
from v09_browser import server
from v09_profile import scene

def main():
    with sync_playwright() as pw, server() as url:
        browser=pw.chromium.launch(channel='msedge')
        p=browser.new_page(viewport={'width':1280,'height':720})
        p.add_init_script("""(()=>{
          const decode=Image.prototype.decode;
          Image.prototype.decode=async function(){
            if(this.src.includes('/display_shelf/empty.png') && !window.retried){
              await new Promise(resolve=>window.releaseShelf=resolve);
              throw Error('検査用の通信中断');
            }
            return decode.call(this);
          };
        })()""")
        p.goto(url)
        scene(p,'m5',"st=>{st.flags.cleared=true;st.mode='explore'}")
        p.evaluate("""()=>{G21.G.cleared=true;window.hallDraws=0;
          const draw=APP21.drawWorld;APP21.drawWorld=function(...args){
            if(G21.scene()==='guild')hallDraws++;return draw.apply(this,args);
          };}""")
        def click(key):
            p.wait_for_function("key=>G21.buttons().some(b=>b.key===key && !b.off)",arg=key)
            b=p.evaluate("key=>G21.buttons().find(b=>b.key===key)",key)
            p.mouse.click(b['x'],b['y'])
        click('goGuild')
        p.wait_for_function("typeof releaseShelf==='function' && G21.scene()==='guild'")
        p.wait_for_timeout(450)
        snapshot="""()=>({panel:HUB21.debug().panel,seq:HUB21.debug().seq,draws:hallDraws,
          coins:G21.prof().coins,done:G21.prof().done.m5,buttons:G21.buttons().map(b=>b.key),
          stored:localStorage.getItem('guildward_save'),assets:GWRender.assets.stats()})"""
        pending=p.evaluate(snapshot)
        p.mouse.click(640,540);p.keyboard.press('Enter');p.keyboard.press('b')
        assert p.evaluate(snapshot)['seq']==pending['seq'] and not pending['buttons'] and pending['draws']==0
        p.screenshot(path=str(OUT/'hall-wait.jpg'),type='jpeg',quality=65)
        p.evaluate('releaseShelf()')
        p.wait_for_function("G21.buttons().some(b=>b.key==='hallRetry')")
        failed=p.evaluate(snapshot)
        assert failed['draws']==0 and failed['assets']['errors']
        p.evaluate('window.retried=true');click('hallRetry')
        p.wait_for_function("hallDraws>0 && !HUB21.loading()")
        ready=p.evaluate(snapshot)
        assert ready['assets']['decoded']==ready['assets']['requested']<203 and not ready['assets']['errors']
        for key in ['stored','seq','coins','done','panel']:
            assert pending[key]==failed[key]==ready[key],key
        assert ready['done']
        p.screenshot(path=str(OUT/'hall-ready.jpg'),type='jpeg',quality=65)
        for r in [pending,failed,ready]:del r['stored']
        (OUT/'hall.json').write_text(json.dumps([pending,failed,ready],ensure_ascii=False,indent=1),encoding='utf8')
        print('帰還待機・再読込・保存一致',ready['assets']['requested'])
        browser.close()

if __name__=='__main__':
    main()
