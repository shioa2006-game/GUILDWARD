"""独立版の公開・ローカル起動、保存領域、評価用の出発を一時ブラウザで確認する。"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright

from board_nav import click_canvas, reveal_req

ROOT = Path(__file__).resolve().parents[1]


def verify(browser, url):
    context = browser.new_context(viewport={'width': 1280, 'height': 720})
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('requestfailed', lambda r: errors.append(r.url))
    page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
    # 旧ゲーム・他作品の同一オリジンにある記録を模す。ゲームが触れた場合は読み取りも検出する。
    page.add_init_script("""(() => {
      const keys = ['beyond2_guildward_save','beyond2_guildward_eval','beyond2_guildward_opt',
                    'beyond2_guildward_eval_opt','other_game_fixture'];
      for (const key of keys) if (localStorage.getItem(key) === null) localStorage.setItem(key,'fixture');
      window.fixtureIntact = () => !window.fixtureAccessed && keys.every(key => original.call(localStorage,key) === 'fixture');
      const original = Storage.prototype.getItem;
      for (const method of ['getItem','setItem','removeItem']) {
        const previous = Storage.prototype[method];
        Storage.prototype[method] = function(key,...args) {
          if (keys.includes(key)) { window.fixtureAccessed = true; throw Error('旧保存先へのアクセス ' + method + ' ' + key); }
          return previous.call(this,key,...args);
        };
      }
      const draw = CanvasRenderingContext2D.prototype.fillText;
      window.versionDrawn = false;
      CanvasRenderingContext2D.prototype.fillText = function(text,...args) {
        if (String(text).includes('v0.9')) window.versionDrawn = true;
        return draw.call(this,text,...args);
      };
    })()""")
    def open_game(query=''):
        page.goto(urljoin(url, 'index.html' + query) if query else url)
        page.wait_for_function('window.G21 && G21.buttons().length && versionDrawn')
        assert page.title() == 'GUILDWARD' and page.evaluate('fixtureIntact()')
    def click(key):
        button = page.wait_for_function('k=>G21.buttons().find(b=>b.key===k&&!b.off)',arg=key).json_value()
        page.mouse.click(button['x'], button['y'])
        page.wait_for_timeout(120)
    def storage(key):
        return page.evaluate('k=>localStorage.getItem(k)',key)
    open_game()
    assert not page.evaluate('G21.loadSave()')
    assert storage('guildward_save') is None
    click('sound')
    click('sound')
    click('new')
    page.wait_for_function("A21.ctx?.state==='running' && A21.master && G21.prof()")
    page.evaluate('G21.save()')
    normal = storage('guildward_save')
    opts = storage('guildward_opt')
    assert normal and opts and page.evaluate('fixtureIntact()')
    for slot, model, gear, mission in [('A','R','standard','m9'),('B','Rn','standard','m12'),('C','R7','first','m13')]:
        open_game('?eval')
        keys = page.evaluate('G21.buttons().map(b=>b.key)')
        assert all('eval_'+x in keys for x in ('A','B','C','R','Rn','R7','standard','first'))
        existed = storage('guildward_eval') is not None
        for key in (slot, model, gear, 'start'): click('eval_'+key)
        if existed: click('eval_start')
        page.wait_for_function("G21.scene()==='guild'")
        ev=page.evaluate('G21.prof().evaluation')
        assert [ev['slot'],ev['model'],ev['gear']]==[slot,model,gear],ev
        click('h_sound')
        click('h_board')
        page.wait_for_function('G21.buttons().some(b=>b.key==="closeboard")')
        reveal_req(page, 'req_'+mission, click_canvas(page))
        click('req_'+mission)
        click('take')
        click('depart')
        page.wait_for_function('id=>G21.scene()==="play" && G21.state().sec===id',arg=mission)
        assert page.evaluate('G21.state().model')==model
        page.evaluate('G21.save()')
        assert storage('guildward_eval_opt') and storage('guildward_eval')
        assert storage('guildward_save')==normal and storage('guildward_opt')==opts
        assert page.evaluate('fixtureIntact()')
        print(url, slot, model, gear, mission, 'OK')
    open_game()
    assert page.evaluate('G21.buttons().some(b=>b.key==="cont")')
    assert not errors, errors
    context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', help='公開ゲームの通常入口。省略時はfileとローカルHTTPを確認')
    args=parser.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='msedge')
        if args.url:
            verify(browser,args.url)
        else:
            verify(browser,(ROOT/'index.html').as_uri())
            with ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT))) as server:
                Thread(target=server.serve_forever,daemon=True).start()
                try:
                    verify(browser,f'http://127.0.0.1:{server.server_port}/')
                finally:
                    server.shutdown()
        browser.close()


if __name__ == '__main__':
    main()
