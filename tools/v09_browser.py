"""Edgeで本編を計測。盤面は技術入口、回転・倍率は実入力。"""
import argparse
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "verification/v09"


@contextmanager
def server():
    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass
    class LocalServer(ThreadingHTTPServer):
        request_queue_size = 128
    http = LocalServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT.parent)))
    thread = Thread(target=http.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{http.server_port}/{ROOT.name}/index.html"
    finally:
        http.shutdown()
        http.server_close()


def capture(pg, name):
    pg.locator("canvas#cv").screenshot(path=str(OUT / (name + ".jpg")), type="jpeg", quality=76)


def check_decode_failure(browser, url):
    # 一時ページの通信だけを止め、配布PNGには触れない。
    p=browser.new_page()
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.route('**/rico/breathe.png',lambda route:route.abort())
    p.goto(url)
    p.evaluate("G21.mission('m1')")
    p.evaluate("GWRender.assets.ready()")
    p.wait_for_function("GWRender.assets.error()?.includes('rico/breathe')")
    p.keyboard.press('e')
    p.wait_for_function("R21.frame.camera.k===1")
    p.evaluate("G21.save()")
    assert p.evaluate("JSON.parse(localStorage.getItem('guildward_save')).play.st.sec==='m1'")
    message=p.evaluate("GWRender.assets.error()")
    p.unroute('**/rico/breathe.png')
    p.reload()
    p.wait_for_function("G21.buttons().some(b=>b.key==='cont')")
    p.keyboard.press('Enter')
    p.wait_for_function("G21.scene()==='play'")
    p.evaluate("GWRender.assets.ready()")
    assert p.evaluate("!GWRender.assets.error() && !!GWRender.assets.image('rico','breathe')")
    assert not errors,errors
    (OUT/'decode-error.json').write_text(json.dumps({'injected':message,'rotate':True,
        'save':True,'reloadDecoded':True,'pageErrors':errors},ensure_ascii=False,indent=2),encoding='utf8')
    p.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--smoke", action="store_true")
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw, server() as url:
        br = pw.chromium.launch(channel="msedge")
        pg = br.new_page(viewport={"width":1366, "height":768})
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda m: errors.append(m.text) if m.type=="error" else None)
        pg.goto((ROOT / "index.html").as_uri())
        pg.wait_for_function("window.R21?.frame")
        pg.evaluate("G21.guild()")
        pg.wait_for_function("G21.R.frame.sec===G21.state().sec")
        pg.evaluate("GWRender.assets.ready()")
        pg.wait_for_timeout(100)
        capture(pg,"guild-start")
        print("file",br.version,pg.evaluate("GWRender.assets.stats()"))
        if not args.smoke:
            pg.goto(url+"?test=8")
            metrics = []
            for n in range(1,15):
                mid = f"m{n}"
                pg.evaluate("id=>G21.mission(id)",mid)
                pg.wait_for_function("R21.frame?.sec===G21.state().sec")
                pg.evaluate("GWRender.assets.ready()")
                pg.wait_for_timeout(280)
                pg.keyboard.press("Space")
                pg.keyboard.up("Space")
                pg.wait_for_timeout(250)
                capture(pg,mid)
                roster=pg.evaluate("""()=>{
                  const st=G21.state(),f=R21.frame, A=GWRender.assets;
                  return {rings:f.sprites.filter(s=>s.e.k==='anchor').map(s=>[s.id,s.e.motion,s.e.heading,s.e.x,s.e.y]),
                    characters:st.units.map(u=>[u.id,u.k,A.resolve(u)]),
                    omitted:[...st.objs,...st.units].filter(e=>!e.hidden && !e.gone && !(e.ko && e.team==='e')
                      && A.resolve(e) && !f.sprites.some(s=>s.id===e.id)).map(e=>e.id),
                    procedural:[...new Set(st.objs.filter(o=>!A.resolve(o)).map(o=>o.sub||o.k))]};
                }""")
                assert all(row[2] for row in roster['characters']) and not roster['omitted'],(mid,roster)
                if mid=='m3':
                    miners={uid:asset for uid,kind,asset in roster['characters'] if kind=='miner'}
                    assert miners=={'m1':'miner','m2':'dan'},miners
                if mid=='m11':
                    assert roster['rings']==[['an','idle',0,13,4.5]],roster['rings']
                else:
                    assert all(r[1]=='freestanding' for r in roster['rings']),roster['rings']
                views=[]
                for k in range(8):
                    pg.keyboard.press("e")
                    pg.wait_for_function("R21.frame.camera.k===R21.k")
                    views.append(pg.evaluate("R21.frame.camera.k"))
                assert len(set(views))==8, mid
                metrics.append(dict(id=mid,views=views,assets=pg.evaluate("GWRender.assets.stats()"),**roster))
            (OUT/"scenes.json").write_text(json.dumps(metrics,ensure_ascii=False,indent=2),encoding="utf8")
        check_decode_failure(br,url)
        br.close()
        assert not errors,errors[:10]


if __name__=="__main__":
    main()
