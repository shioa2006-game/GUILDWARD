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
    http = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT.parent)))
    thread = Thread(target=http.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{http.server_port}/{ROOT.name}/index.html"
    finally:
        http.shutdown()
        http.server_close()


def capture(pg, name):
    pg.locator("canvas#cv").screenshot(path=str(OUT / (name + ".jpg")), type="jpeg", quality=76)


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
                pg.wait_for_function("R21.frame.sec===G21.state().sec")
                pg.evaluate("GWRender.assets.ready()")
                pg.wait_for_timeout(280)
                pg.keyboard.press("Space")
                pg.keyboard.up("Space")
                pg.wait_for_timeout(250)
                capture(pg,mid)
                views=[]
                for k in range(8):
                    pg.keyboard.press("e")
                    pg.wait_for_function("R21.frame.camera.k===R21.k")
                    views.append(pg.evaluate("R21.frame.camera.k"))
                assert len(set(views))==8, mid
                metrics.append(dict(id=mid,views=views,assets=pg.evaluate("GWRender.assets.stats()")))
            (OUT/"scenes.json").write_text(json.dumps(metrics,ensure_ascii=False,indent=2),encoding="utf8")
        br.close()
        assert not errors,errors[:10]


if __name__=="__main__":
    main()
