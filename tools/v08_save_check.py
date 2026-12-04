"""v0.7.2 の通常セーブを v0.8 で開く（Edge の使い捨てプロファイル。人の保存には触れない）。

旧版の本体（--old：v0.7.2 の beyond2 フォルダー）で通常の記録を作り、その生文字列を v0.8 のページに入れて「つづきから」で開く。
  - ギルドの記録（銀貨・功績・ランク・仲間・装備・お守り・印・宝物・攻略記録）が、読みこむ前と一字も変わらない
  - 始めていた依頼（探索中・戦闘中）は、旧条件（モデル R）の盤面のまま続き、戦闘の途中で敵が増えない。手を戻せる
  - 対象外の依頼の途中も、そのまま続く（ギルドへ戻されない）
  - 次に受けた依頼から、正式なモデル（S.OFFICIAL_MODEL）の敵の数になる
使い方：python tools/v08_save_check.py --old <v0.7.2 の beyond2>
"""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
NORMAL = 'beyond2_guildward_save'
parser = argparse.ArgumentParser()
parser.add_argument('--old', type=Path, required=True, help='v0.7.2 の index.html のあるディレクトリ')
args = parser.parse_args()
NEW = (ROOT / 'index.html').as_uri() + '?test=4'
OLD = (args.old.resolve() / 'index.html').as_uri() + '?test=4'

# 旧版のページの中で、通常の進み具合を作る（評価用の保存と同じく、本体の達成・購入の処理を通す）
PROFILE = """([last, buys]) => {
  const {C, D, S} = G21, p = C.newProfile();
  for (let i = 1; i <= last; i++) {
    const id = 'm' + i, r = D.req(id);
    const party = C.pairs(p, r).find(pr => C.partyCheck(p, r, pr).ok);
    const st = S.create(D.map(r.map), C.carry(p, party, id));
    for (const o of st.objs.filter(o => o.k === 'chest')) { st.found.push(o.id); if (o.item) st.items.push(o.item); if (o.up) st.up[o.up] = true; }
    st.flags.cleared = true; C.complete(p, id, st); p.seenReq[id] = true;
  }
  for (const id of buys) { p.coins += D.SHOP.find(s => s.id === id).cost; const b = C.buy(p, id); if (!b.ok) throw Error(id + b.why); }
  p.coins = 317;
  if (p.charms.includes('c_plate')) p.equip = { gard: 'c_plate' };
  p.stamps = Object.assign({ m5a: true, m10a: true }, p.stamps);
  return p;
}"""
TOTAL = "() => { const st = G21.state(); return G21.S.liveEnemies(st).length + (st.hidden || []).length + (st.waves || []).filter(w => !w.done).reduce((n, w) => n + w.units.length, 0); }"
BUYS1 = ['bow', 'gauntlet', 'staff', 'bigbomb', 'c_plate']
BUYS2 = BUYS1 + ['fan', 'c_hawk', 'staff2', 'gauntlet2', 'setbomb', 'bow2']

with sync_playwright() as pw:
    br = pw.chromium.launch(channel='msedge')
    ctx = br.new_context(viewport={'width': 1280, 'height': 720})
    pg = ctx.new_page()
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))

    def open_page(url):
        pg.goto(url)
        pg.wait_for_function('window.G21 && G21.buttons().length')

    def idle():
        pg.wait_for_function('() => !G21.busy()')
        pg.wait_for_timeout(150)

    def click(key):
        b = pg.wait_for_function('(k) => G21.buttons().find(b => b.key === k && !b.off)', arg=key).json_value()
        pg.mouse.click(b['x'], b['y'])

    def make_old(case, last, buys, setup):
        """旧版で通常の記録を作って、その生文字列を返す"""
        open_page(OLD)
        pg.evaluate("() => localStorage.clear()")
        pg.evaluate("([last, buys]) => { G21.G.prof = (" + PROFILE + ")([last, buys]); }", [last, buys])
        if setup:
            pg.evaluate(setup)
            idle()
        else:
            pg.evaluate("() => G21.guild()")
            idle()
        pg.evaluate("() => G21.save()")
        raw = pg.evaluate("(k) => localStorage.getItem(k)", NORMAL)
        assert raw and json.loads(raw)['prof'], case
        return raw

    def open_new(raw):
        open_page(NEW)
        pg.evaluate("([k, v]) => { localStorage.clear(); localStorage.setItem(k, v); }", [NORMAL, raw])
        open_page(NEW)
        info = pg.evaluate("() => { const s = G21.loadSave(); return { play: !!s.play, migrated: !!s.migratedPlay, rev: s.revDropped || null }; }")
        click('cont')
        idle()
        return info

    def prof_same(raw, case):
        before = json.loads(raw)['prof']
        after = pg.evaluate("() => JSON.parse(JSON.stringify(G21.prof()))")
        # 遊んだ時間（time）だけは、開いているあいだに増える
        assert after.get('time', 0) >= before.get('time', 0)
        diff = sorted(k for k in set(before) | set(after) if k != 'time' and before.get(k) != after.get(k))
        assert not diff, case + '：ギルドの記録が変わった ' + json.dumps({k: [before.get(k), after.get(k)] for k in diff}, ensure_ascii=False)[:1500]

    def accept(req, party):
        pg.evaluate("([r, p]) => { G21.goGuild(); }", [req, party]) if pg.evaluate("() => G21.scene()") == 'play' else None
        idle()
        pg.evaluate("([r, p]) => G21.mission(r, p)", [req, party])
        idle()
        return pg.evaluate("() => G21.state().model"), pg.evaluate(TOTAL)

    rows = []
    # 1) ギルド（m10 は出発前）。記録は一字も変わらず、次の受注は正式なモデル
    raw = make_old('guild', 8, BUYS1, None)
    info = open_new(raw)
    assert not info['play'] and not info['migrated']
    assert pg.evaluate("() => G21.scene()") == 'guild'
    prof_same(raw, 'ギルド')
    model, total = accept('m10', ['gard', 'tobi'])
    assert model == pg.evaluate("() => G21.S.OFFICIAL_MODEL") == 'Rn' and total == 16, (model, total)
    rows.append('ギルド（m8 達成・m10 出発前）：記録一致。m10 を受けると ' + model + '・敵16体')

    # 2) 第二章クリア済み。受け直しは正式なモデル
    raw = make_old('clear', 14, BUYS2, None)
    open_new(raw)
    prof_same(raw, '第二章クリア')
    for req, party, n in [('m12', ['sena', 'tobi'], 13), ('m13', ['gard', 'sena'], 14)]:
        model, total = accept(req, party)
        assert model == 'Rn' and total == n, (req, model, total)
    rows.append('第二章クリア済み（m1〜m14 達成）：記録一致。m12 13体・m13 14体で受け直し')

    # 3) m13 探索中（旧版はモデル R の12体）。そのまま続き、受け直すと14体
    setup = """() => { G21.mission('m13', ['gard', 'sena']); }"""
    raw = make_old('m13 explore', 12, BUYS2, setup)
    info = open_new(raw)
    assert info['play'] and not info['migrated'], info
    st = pg.evaluate("() => { const s = G21.state(); const r = G21.S.unitById(s, 'riko'); return { model: s.model, mode: s.mode, x: r.x, y: r.y }; }")
    assert st['model'] == 'R' and st['mode'] == 'explore' and (st['x'], st['y']) == (9, 12), st
    assert pg.evaluate(TOTAL) == 12
    prof_same(raw, 'm13 探索中')
    # どこへ歩いても巣が起きる地図なので、一歩進めて、旧条件のまま戦いが始まり、Z で戻せることを見る
    pg.evaluate("() => G21.act('riko', {k: 'move', x: 9, y: 11})")
    idle()
    assert pg.evaluate("() => G21.state().mode === 'combat' && G21.state().model === 'R'") and pg.evaluate(TOTAL) == 12
    # 戦いが始まると Z の履歴は区切られる（v0.7.2 と同じ）。「戦いの前にもどる」の盤面も旧条件
    pg.evaluate("() => G21.save()")
    combat = pg.evaluate("(k) => { const p = JSON.parse(localStorage.getItem(k)).play; return p.combat && [p.combat.model, p.combat.mode]; }", NORMAL)
    assert combat == ['R', 'explore'], combat
    model, total = accept('m13', ['gard', 'sena'])
    assert model == 'Rn' and total == 14
    rows.append('m13 探索中（旧 R・12体）：同じ升から続き、旧条件のまま巣が起き、「戦いの前」も旧条件の盤面。ギルドへ戻って受け直すと Rn・14体')

    # 4) m12 戦闘中（見張りとの戦い・第2手番の途中）。旧条件の盤面で続き、戦いの途中で敵が増えない
    setup = """() => { G21.mission('m12', ['sena', 'tobi'], (st) => { G21.S.startCombat(st, 1, []); });
      G21.endTurn(); }"""
    raw = make_old('m12 combat', 11, BUYS2[:-1], setup)
    pg.evaluate("() => { G21.act('riko', {k: 'move', x: 10, y: 9}); G21.save(); }")
    raw = pg.evaluate("(k) => localStorage.getItem(k)", NORMAL)
    info = open_new(raw)
    assert info['play'] and not info['migrated'], info
    st = pg.evaluate("() => { const s = G21.state(); return { model: s.model, mode: s.mode, turn: s.turn, hidden: (s.hidden || []).length, waves: s.waves.map(w => w.units.length) }; }")
    assert st['model'] == 'R' and st['mode'] == 'combat' and st['hidden'] == 4 and st['waves'] == [2, 2], st
    prof_same(raw, 'm12 戦闘中')
    pg.evaluate("() => G21.undo()")
    idle()
    assert pg.evaluate("() => { const r = G21.S.unitById(G21.state(), 'riko'); return !(r.x === 10 && r.y === 9); }"), '戦闘中の手を戻せない'
    pg.evaluate("() => G21.endTurn()")
    idle()
    assert pg.evaluate("() => (G21.state().hidden || []).length") == 4
    rows.append('m12 見張りとの戦闘中（旧 R：追っ手4・波2・2）：盤面のまま続き、Z で戻せる。手番を進めても敵の数は旧条件のまま')

    # 5) m10 戦闘中（第2手番）。旧条件の波（第二波4・最後の波5）のまま
    setup = """() => { G21.mission('m10', ['gard', 'tobi']); G21.endTurn(); }"""
    raw = make_old('m10 combat', 8, BUYS1, setup)
    info = open_new(raw)
    assert info['play'] and not info['migrated']
    st = pg.evaluate("() => { const s = G21.state(); return { model: s.model, turn: s.turn, waves: s.waves.filter(w => !w.done).map(w => w.units.length) }; }")
    assert st['model'] == 'R' and st['waves'] == [4, 5], st
    for _ in range(4):
        pg.evaluate("() => G21.endTurn()")
        idle()
        if pg.evaluate("() => G21.state().mode !== 'combat' || G21.state().lost"):
            break
    spawned = pg.evaluate("() => G21.state().waves.filter(w => w.done).map(w => w.units.length)")
    assert all(n in (4, 5) for n in spawned), spawned
    rows.append('m10 戦闘中（旧 R）：波は旧条件のまま（第二波4・最後の波5）出る')

    # 6) 対象外の依頼（m7）の途中。ギルドへ戻されずに続く
    setup = """() => { G21.mission('m7', ['gard', 'sena']); G21.act('riko', {k: 'move', x: 6, y: 13}); }"""
    raw = make_old('m7 explore', 6, BUYS1, setup)
    before = pg.evaluate("() => G21.state().units.map(u => [u.id, u.x, u.y, u.hp])")
    info = open_new(raw)
    assert info['play'] and not info['migrated'] and not info['rev'], info
    after = pg.evaluate("() => G21.state().units.map(u => [u.id, u.x, u.y, u.hp])")
    assert before == after
    prof_same(raw, 'm7 探索中')
    rows.append('m7 探索中（対象外）：盤面・全員の位置と体力のまま続く')

    assert not errors, errors
    for r in rows:
        print('OK', r)
    print('page errors 0')
    br.close()
