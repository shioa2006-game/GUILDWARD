# GUILDWARD — 確かめの道具で使う、依頼板の札の出し方（v0.4.1）
# 依頼板は章ごとのタブに分かれ、章の中で札が多ければ送る。押したい札（req_<id>）が見えていなければ、
# その依頼の章のタブを本物のクリックで押し、まだ見えなければ ▼ で送る。click_xy(x, y) は、1280×720 の画面の座標でクリックする関数
REQ_CH_JS = "(id) => { const r = G21.D.req(id); return r ? (r.chapter || 1) : 2; }"


def reveal_req(pg, key, click_xy):
    if not key.startswith('req_'):
        return
    bs = pg.evaluate('G21.buttons()')
    if any(b['key'] == key for b in bs):
        return
    ch = pg.evaluate(REQ_CH_JS, key[4:])
    tab = [b for b in bs if b['key'] == 'boardtab_%d' % ch]
    if tab:
        click_xy(tab[-1]['x'], tab[-1]['y'])
        pg.wait_for_timeout(300)
    for _ in range(12):
        bs = pg.evaluate('G21.buttons()')
        if any(b['key'] == key for b in bs):
            return
        dn = [b for b in bs if b['key'] == 'boardlist_down' and not b['off']]
        if not dn:
            return
        click_xy(dn[-1]['x'], dn[-1]['y'])
        pg.wait_for_timeout(200)


def click_canvas(pg):
    # 画面の座標（1280×720）で押す関数をつくる
    def f(x, y):
        r = pg.evaluate("(() => { const r = document.getElementById('cv').getBoundingClientRect(); return [r.left, r.top, r.width / 1280]; })()")
        pg.mouse.click(r[0] + x * r[2], r[1] + y * r[2])
    return f
