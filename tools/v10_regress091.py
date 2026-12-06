"""v0.9.1 の画面の確認（tools/v091_*.py）を、v0.10 の本体でもう一度走らせる。

v0.9.1 の道具は、記録を verification/v091/ に書く。そのまま走らせると当時の記録を上書きするので、
書き出し先だけを verification/v10/regress091/ に差しかえて、道具そのものは書きかえずに呼ぶ。

    python tools/v10_regress091.py            … 七つとも
    python tools/v10_regress091.py boss hall  … 名前で選ぶ
"""
import importlib
import sys
import traceback

import v09_browser
import v091_input

NAMES = ['input', 'switches', 'controls', 'missions', 'panels', 'hall', 'boss']
OUT = v09_browser.ROOT / 'verification/v10/regress091'


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    v09_browser.OUT = OUT
    v091_input.OUT = OUT
    failed = []
    for name in [a for a in sys.argv[1:] if a in NAMES] or NAMES:
        try:
            if name == 'input':
                v091_input.run('after')
            else:
                importlib.import_module('v091_' + name).main()
            print('PASS v091_' + name, flush=True)
        except Exception:
            failed.append(name)
            print('FAIL v091_' + name, flush=True)
            traceback.print_exc()
    print('v0.9.1 の画面の確認：' + ('すべて通った' if not failed else '通らなかった ' + ', '.join(failed)) + '（記録は verification/v10/regress091/）')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
