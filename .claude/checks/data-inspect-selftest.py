# -*- coding: utf-8 -*-
"""データの自動点検（data_inspect.py）そのものの点検（2026-12-02）
わざとデータを壊して、点検が止めるか・要確認にするかを確かめる（点検が空回りしていないか）。
作業中のデータに左右されないよう、保存済みの版（HEAD）を一時的な写し（git worktree）に取り出し、
そこへいまの点検のプログラムを重ねて試す（手元のファイルは一切触らない）。点検を直したら必ず流す:

    python3 .claude/checks/data-inspect-selftest.py
"""
import json, os, re, subprocess, sys

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ROOT = REPO   # 試す場所（main() で一時的な写しに切り替える）
# 写しに重ねる「いまの点検のプログラム」（データではない）
CODE = ['data_inspect.py', 'gm_source.py', 'season_moves.py', 'season_auto.py', 'name_fill.py', 'gm_priority.py', 'source_check.py',
        'build_data.py', 'build_pvp_data.py', '.github/season_auto.json', '.github/auto_names.json', '.github/auto_policy.json',
        '.claude/checks/data-ab.js', '.claude/checks/run.py']


def rd(p):
    return open(os.path.join(ROOT, p), 'rb').read()


def wr(p, b):
    open(os.path.join(ROOT, p), 'wb').write(b)


def jedit(p, fn):
    d = json.loads(rd(p)); fn(d); wr(p, json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode())


def jsedit(p, fn):
    s = rd(p).decode()
    m = re.search(r'=\s*([{\[])', s); i = m.start(1); j = max(s.rfind('}'), s.rfind(']')) + 1
    d = json.loads(s[i:j]); fn(d)
    wr(p, (s[:i] + json.dumps(d, ensure_ascii=False) + s[j:]).encode())


def pvp_both(fn):
    """pvp_data.json と pvp_data.js をそろえて壊す（ページは .js を読む）"""
    jedit('pvp_data.json', fn)
    jsedit('pvp_data.js', fn)


# (名前, 壊し方, 流す項目, 期待する結果: (項目, '止める'|'要確認'))
CASES = [
    ('わざの名前が英語のまま', lambda: pvp_both(lambda d: d['moves']['SOAK'].update(n='SOAK')), 'I1', ('I1', '止める')),
    ('覚えるわざが表に無い', lambda: pvp_both(lambda d: d['pokemon']['azumarill']['q'].append('NO_SUCH_FAST')), 'I1', ('I1', '止める')),
    ('レイド火力の作り直し忘れ', lambda: jedit('godata.json', lambda d: d['moves']['ROCK_SLIDE'].update(p=99.0)), 'I1,I2', ('I1', '止める')),
    ('ジムレイドのわざがゲーム内データと違う', lambda: jedit('godata.json', lambda d: d['moves']['ROCK_SLIDE'].update(p=99.0)), 'I1,I2', ('I2', '止める')),
    ('対戦わざがゲーム内データと違う', lambda: pvp_both(lambda d: d['moves']['ROCK_SLIDE'].update(p=71)), 'I2', ('I2', '止める')),
    ('片方の情報元だけ覚えるわざが増えた', lambda: pvp_both(lambda d: d['pokemon']['azumarill']['c'].append('SOLAR_BEAM')), 'I3', ('I3', '要確認')),
    ('片方の情報元だけ種族値が変わった', lambda: pvp_both(lambda d: d['pokemon']['azumarill'].update(a=d['pokemon']['azumarill']['a'] + 5)), 'I3', ('I3', '止める')),
    ('覚えるわざが消えた', lambda: pvp_both(lambda d: d['pokemon']['azumarill']['c'].remove('ICE_BEAM')), 'I3', ('I3', '要確認')),
    ('個体値チェッカーの作り直し忘れ', lambda: pvp_both(lambda d: d['pokemon']['azumarill'].update(h=d['pokemon']['azumarill']['h'] + 3)), 'I1', ('I1', '止める')),
    ('環境上位の確定わざを覚えない', lambda: jsedit('assets/meta_moves.js', lambda d: d['1500'].__setitem__('azumarill', ['BUBBLE', 'SOLAR_BEAM', 'ICE_BEAM'])), 'I1', ('I1', '止める')),
    ('マックスバトルの作り直し忘れ', lambda: jsedit('max-battle/data/max_data.js', lambda d: d['cmoves'][0].update(p=999.0)), 'I1', ('I1', '止める')),
    ('説明のつかない対戦結果の変化', lambda: pvp_both(lambda d: d['cpm'].update({'40': d['cpm']['40'] * 1.01})), 'I1,I3,I5', ('I5', '止める')),
    ('公式記事の覚えるわざが表から漏れた', lambda: jedit('.github/season_auto.json', lambda d: d['new_learns'].pop()), 'I4', ('I4', '止める')),
    ('公式記事の威力を写しまちがえた', lambda: jedit('.github/season_auto.json',
        lambda d: [c.update(pvp=[75, 80]) for c in d['move_changes'] if c['id'] == 'HEAT_WAVE']), 'I4', ('I4', '止める')),
    ('告知台帳の反映漏れがある', lambda: jedit('.github/reflect_report.json',
        lambda d: d.__setitem__('problems', [{'kind': 'poke', 'name': 'テスト', 'tool': 'GBL', 'msg': '入っていない', 'id': 'x'}])), 'I4', ('I4', '要確認')),
    ('公式記事に名前を当てられない行がある', lambda: jedit('.github/season_auto.json',
        lambda d: d.update(unmapped=['わざの変更「テストわざ」（わざが見つからない）'], unmapped_changes=['テストわざ'])), 'I4', ('I4', '要確認')),
    ('ページが起動しない', lambda: wr('pvp_data.js', rd('pvp_data.js') + b'\nthis is broken(;'), 'I6', ('I6', '止める')),
]


def main():
    global ROOT
    import shutil, tempfile
    tmp = tempfile.mkdtemp(prefix='gonavi-selftest-')
    wt = os.path.join(tmp, 'wt')
    r = subprocess.run(['git', 'worktree', 'add', '--detach', '-q', wt, 'HEAD'], cwd=REPO, capture_output=True, text=True)
    if r.returncode != 0:
        print('✖ 保存済みの版の写しを作れませんでした: ' + r.stderr[-300:]); sys.exit(1)
    try:
        for c in CODE:
            shutil.copyfile(os.path.join(REPO, c), os.path.join(wt, c))
        ROOT = wt
        ng = run_cases()
    finally:
        ROOT = REPO
        subprocess.run(['git', 'worktree', 'remove', '--force', wt], cwd=REPO, capture_output=True)
        shutil.rmtree(tmp, ignore_errors=True)
    print(f'\n点検の点検: {len(CASES) + 3}項目中 不合格 {ng}件')
    sys.exit(1 if ng else 0)


def run_cases():
    files = ['pvp_data.json', 'pvp_data.js', 'godata.json', 'assets/meta_moves.js', 'max-battle/data/max_data.js', 'season_moves.py',
             '.github/season_auto.json']
    keep = {p: rd(p) for p in files}
    ng = 0
    try:
        import datetime
        try:
            st = json.loads(rd('.github/season_auto.json')).get('start')
            days = (datetime.date.today() - datetime.date.fromisoformat(st)).days
        except Exception:
            days = 0
        for name, brk, only, (code, level) in CASES:
            if name.startswith('公式記事の') and not (-60 <= days <= 120):
                print(f'－ {name} … シーズンの期間外（始まりから{days}日）なので飛ばす')
                continue
            try:
                brk()
                r = subprocess.run([sys.executable, os.path.join(ROOT, 'data_inspect.py'), '--base', 'HEAD', '--only', only],
                                   capture_output=True, text=True, timeout=900, cwd=ROOT)
                mark = {'止める': '⛔', '要確認': '⚠️'}[level]
                hit = any(l.startswith(f'{mark} {code}') for l in r.stdout.split('\n'))
                print(('✔ ' if hit else '✖ ') + f'{name} → {code} {level}' + ('' if hit else '（見逃した）\n' + r.stdout[-600:]))
                ng += 0 if hit else 1
            finally:
                for p, b in keep.items():
                    wr(p, b)
    finally:
        for p, b in keep.items():
            wr(p, b)
    ng += season_auto_cases()
    # 壊していない状態では止めないこと（誤検出しない）
    r = subprocess.run([sys.executable, os.path.join(ROOT, 'data_inspect.py'), '--base', 'HEAD', '--only', 'I1,I2,I3,I4,I5,I6'],
                       capture_output=True, text=True, timeout=900, cwd=ROOT)
    clean = '⛔' not in r.stdout
    print(('✔ ' if clean else '✖ ') + '壊していない状態では止めない' + ('' if clean else '\n' + r.stdout[-800:]))
    return ng + (0 if clean else 1)


SA_TEST = r"""
import sys, os, types, json
wt = sys.argv[1]; sys.path.insert(0, wt); os.chdir(wt)
lines = ['「GOバトルリーグ：テスト」', '日本時間 2099年3月2日 6:00 に始まります', 'わざの変更', sys.argv[2],
         'トレーナーバトル：威力55 → 威力60', '覚えられるわざの変更', '「ピカチュウ」が、ノーマルアタック「めざめるパワー」を覚えられる']
na = types.ModuleType('news_auto'); na.fetch = lambda u: 'x'; na.to_lines = lambda pg: lines
sys.modules['news_auto'] = na
import season_auto
sys.argv = ['season_auto.py', 'https://example/test']
season_auto.main()
d = json.load(open('.github/season_auto.json', encoding='utf-8'))
print('UNMAPPED', json.dumps(d.get('unmapped'), ensure_ascii=False))
"""


def season_auto_cases():
    """公式記事に同じ名前でタイプの違うわざ（ウェザーボール）・知らないわざが出ても、season_auto.py が落ちずに当てられない行へ入れるか"""
    import tempfile
    keep = rd('.github/season_auto.json')
    f = tempfile.NamedTemporaryFile('w', suffix='.py', delete=False, encoding='utf-8')
    f.write(SA_TEST); f.close()
    ng = 0
    try:
        for mv, want in (('「ウェザーボール」', 'タイプの違うわざ'), ('「そんなわざはない」', '見つからない')):
            r = subprocess.run([sys.executable, f.name, ROOT, mv], capture_output=True, text=True, timeout=300, cwd=ROOT)
            ok = r.returncode == 0 and 'UNMAPPED' in r.stdout and want in r.stdout and 'めざめるパワー' in r.stdout
            print(('✔ ' if ok else '✖ ') + f'公式記事に{mv}（{want}）→ 落ちずに当てられない行へ'
                  + ('' if ok else '\n' + (r.stdout + r.stderr)[-600:]))
            ng += 0 if ok else 1
    finally:
        os.unlink(f.name)
        wr('.github/season_auto.json', keep)
    return ng


if __name__ == '__main__':
    main()
