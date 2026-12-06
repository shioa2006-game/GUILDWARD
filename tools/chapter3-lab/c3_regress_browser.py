"""第三章 Mechanics Lab の拡張点を入れた本体（js/sim.js・js/main.js）で、既存の画面の確認をもう一度走らせる。

    python tools/chapter3-lab/c3_regress_browser.py            … v0.10 の確認と、v0.9.1 の七つ
    python tools/chapter3-lab/c3_regress_browser.py v10 boss   … 名前で選ぶ（v10／input／switches／controls／missions／panels／hall／boss）

もとの道具（tools/v10_check.py・tools/v091_*.py）は書きかえずに呼ぶ。そのまま走らせると verification/v10/・verification/v091/ の
当時の記録を上書きするので、書き出し先だけを verification/chapter3-lab/regress/ に差しかえる。
"""
import importlib
import sys
import traceback
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import v09_browser  # noqa: E402
import v091_input  # noqa: E402
import v10_check  # noqa: E402

NAMES = ['v10', 'input', 'switches', 'controls', 'missions', 'panels', 'hall', 'boss']
OUT = v09_browser.ROOT / 'verification' / 'chapter3-lab' / 'regress'


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    v09_browser.OUT = OUT
    v091_input.OUT = OUT
    v10_check.OUT = OUT
    failed = []
    for name in [a for a in sys.argv[1:] if a in NAMES] or NAMES:
        try:
            if name == 'v10':
                try:
                    v10_check.main()
                except SystemExit as e:
                    if e.code not in (0, None):
                        raise RuntimeError('v10_check が失敗を返した（' + str(e.code) + '）')
            elif name == 'input':
                v091_input.run('after')
            else:
                importlib.import_module('v091_' + name).main()
            print('PASS ' + name, flush=True)
        except Exception:
            failed.append(name)
            print('FAIL ' + name, flush=True)
            traceback.print_exc()
    print('既存の画面の確認：' + ('すべて通った' if not failed else '通らなかった ' + ', '.join(failed)) + '（記録は verification/chapter3-lab/regress/）')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
