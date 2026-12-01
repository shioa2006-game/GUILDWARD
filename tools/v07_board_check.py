"""評価Cで全依頼板の実描画幅を計測する。--v06 で同じ持ち物の旧画面も撮る。"""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from board_nav import click_canvas, reveal_req

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--shots', type=Path, required=True)
parser.add_argument('--v06', type=Path)
args = parser.parse_args()
args.shots.mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge')
    page = browser.new_page(viewport={'width': 1280, 'height': 720})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto((ROOT / 'index.html').as_uri() + '?eval')
    page.wait_for_function('window.G21 && G21.buttons().length')
    profile = page.evaluate("G21.C.evaluationProfile('C','R','standard')")
    def button(key):
        xy = page.wait_for_function('k=>G21.buttons().find(b=>b.key===k && !b.off)',arg=key).json_value()
        click_canvas(page)(xy['x'],xy['y'])
        page.wait_for_timeout(100)
    def open_board(p):
        page.evaluate('p=>{G21.G.prof=p;G21.guild();}',p)
        page.wait_for_timeout(220)
        button('h_board')
        page.evaluate("""()=>{
          const ctx=document.querySelector('#cv').getContext('2d'), draw=ctx.fillText;
          window.drawn=new Map();
          ctx.fillText=function(t,x,y,...a){
            if(x>=539 && x<1200 && y>=135 && y<=600 && this.textAlign==='left'
               && this.fillStyle!=='rgba(0, 0, 0, 0.75)'){
              drawn.set(t,{text:t,x,y,end:x+this.measureText(t).width});
            }
            return draw.call(this,t,x,y,...a);
          };
        }""")
    def select(mid):
        page.wait_for_timeout(230)
        key='req_'+mid
        reveal_req(page,key,click_canvas(page))
        if not page.evaluate("k=>G21.buttons().some(b=>b.key===k)",key):
            raise AssertionError((key,page.evaluate("G21.buttons().map(b=>b.key)"),errors))
        button(key)
        page.evaluate('drawn.clear()')
        page.wait_for_timeout(130)
        return page.evaluate('[...drawn.values()]')
    open_board(profile)
    for i in range(1,15):
        mid='m'+str(i)
        rows=select(mid)
        assert rows and any(r['text']=='見どころ' for r in rows),(mid,rows)
        over=[r for r in rows if r['end']>1202]
        assert not over,(mid,over)
        page.screenshot(path=args.shots/(mid+'_board.png'))
        print(mid,'表示文字列',len(rows),'右端',round(max(r['end'] for r in rows)))
    if args.v06:
        page.goto((args.v06.resolve()/'index.html').as_uri())
        page.wait_for_function('window.G21 && G21.buttons().length')
        profile.pop('evaluation')
        open_board(profile)
        rows=select('m11')
        print('v0.6 m11 はみ出した行',[r for r in rows if r['end']>1202])
        page.screenshot(path=args.shots/'m11_board_before.png')
        party=page.evaluate("G21.buttons().find(b=>b.label.includes('だれと行く'))")
        button(party['key'])
        page.screenshot(path=args.shots/'m11_party_before.png')
    assert not errors,errors
    browser.close()
