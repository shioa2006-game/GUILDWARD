"""旧版の実データを使い捨てのブラウザへ渡す、保存形式の回帰検証専用処理。"""
LEGACY = 'beyond2_guildward_save'
CURRENT = 'guildward_save'


def open_with_archived_save(page, target):
    payload = page.evaluate('key => localStorage.getItem(key)', LEGACY)
    assert payload, '旧版で保存を作成してから現行版を開いてください'
    page.goto(target)
    page.evaluate('([key, value]) => localStorage.setItem(key, value)', [CURRENT, payload])
    page.reload()
