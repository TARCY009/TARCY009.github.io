# -*- coding: utf-8 -*-
"""自動修理（data_inspect.py --fix）が本当に直せるかの点検（2026-12-02）

いまの作業中の状態を一時的な写し（git worktree）に再現し、そこでわざとデータを壊してから `data_inspect.py --fix` を流す。
  直せるはずの壊し方 → 最後に「止める」0件に戻ること
  直せない壊し方（プログラム自体を壊す）→ 無理に通さず「止める」が残ること
手元のファイルは一切触らない。作り直し（全ツール）を何度も流すので数分かかる。2つに分けて流す:

    python3 .claude/checks/data-repair-selftest.py A     数値の書き換え・作り直し忘れ・シーズンの表
    python3 .claude/checks/data-repair-selftest.py B     日本語名の抜け・直せない壊し方
"""
import json, os, re, shutil, subprocess, sys, tempfile

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))


def worktree():
    tmp = tempfile.mkdtemp(prefix='gonavi-repair-')
    wt = os.path.join(tmp, 'wt')
    subprocess.run(['git', 'worktree', 'add', '--detach', '-q', wt, 'HEAD'], cwd=REPO, check=True, capture_output=True)
    # いまの作業中の状態（変えたファイル・新しいファイル）を写しに重ねる
    st = subprocess.run(['git', 'status', '--porcelain', '--untracked-files=all'], cwd=REPO, capture_output=True, text=True).stdout
    for line in st.splitlines():
        p = line[3:].strip().strip('"')
        if p.startswith(('scratchpad/', '.claude/drafts/', 'guide/')) or line.startswith(' D'):
            continue
        src = os.path.join(REPO, p)
        if os.path.isfile(src):
            os.makedirs(os.path.dirname(os.path.join(wt, p)), exist_ok=True)
            shutil.copyfile(src, os.path.join(wt, p))
    return tmp, wt


def jedit(wt, p, fn):
    f = os.path.join(wt, p)
    d = json.load(open(f, encoding='utf-8')); fn(d)
    json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


def sub(wt, p, old, new):
    f = os.path.join(wt, p)
    s = open(f, encoding='utf-8').read()
    assert old in s, (p, old[:60])
    open(f, 'w', encoding='utf-8').write(s.replace(old, new, 1))


def run(wt, args, timeout=900):
    return subprocess.run([sys.executable, os.path.join(wt, 'data_inspect.py'), '--base', 'HEAD'] + args,
                          cwd=wt, capture_output=True, text=True, timeout=timeout)


def build(wt, *scripts):
    for s in scripts:
        subprocess.run([sys.executable, os.path.join(wt, s)], cwd=wt, capture_output=True, text=True, timeout=900)


CASES = {
    'A': [
        ('対戦わざの数値を手で書き換えた → 作り直しで直る',
         lambda wt: [jedit(wt, 'pvp_data.json', lambda d: d['moves']['ROCK_SLIDE'].update(p=71))], 'I1,I2,I3', True),
        ('作り直し忘れ（ジム・レイド側だけ変わった） → 作り直しで直る',
         lambda wt: [jedit(wt, 'godata.json', lambda d: d['moves']['ROCK_SLIDE'].update(p=99.0))], 'I1,I2', True),
        ('シーズンの表から1件消えた → 公式記事から作り直して直る',
         lambda wt: [jedit(wt, '.github/season_auto.json', lambda d: d['new_learns'].pop())], 'I4', True),
    ],
    'B': [
        ('日本語名の手の表に無い新しいわざ → 本編の公式名で補って直る',
         lambda wt: [sub(wt, 'build_data.py', " 'SOAK':'みずびたし', 'SOAK_FAST':'みずびたし'}", '}'),
                     jedit(wt, '.github/auto_names.json', lambda d: d.update(moves={}, pokemon={})),
                     build(wt, 'build_data.py', 'build_pvp_data.py')], 'I1,I2,I3', True),
        ('プログラム自体が壊れた → 直せないので「止める」が残る',
         lambda wt: [open(os.path.join(wt, 'assets/pvp-engine.js'), 'a').write('\nbroken(;\n')], 'I6', False),
    ],
}


def main():
    group = (sys.argv[1:] or ['A'])[0]
    ng = 0
    for name, brk, only, fixable in CASES[group]:
        tmp, wt = worktree()
        try:
            brk(wt)
            before = run(wt, ['--only', only])
            broke = '⛔' in before.stdout
            r = run(wt, ['--fix', '--only', only])
            after_stop = '⛔' in r.stdout
            fixed = [l.strip() for l in r.stdout.split('\n') if l.strip().startswith('✔ ') and ('直した' in l or '補った' in l or '作り直した' in l)]
            if not broke:
                ok, why = False, '壊したのに点検が止めなかった（壊し方か点検の誤り）'
            elif fixable:
                ok, why = (not after_stop), ('直った: ' + ' ／ '.join(fixed[:3])) if not after_stop else '直らなかった\n' + r.stdout[-900:]
            else:
                ok, why = after_stop, ('「止める」が残った（無理に通さない）' if after_stop else '直せないはずなのに通った\n' + r.stdout[-900:])
            print(('✔ ' if ok else '✖ ') + name + ' … ' + why)
            ng += 0 if ok else 1
        finally:
            subprocess.run(['git', 'worktree', 'remove', '--force', wt], cwd=REPO, capture_output=True)
            shutil.rmtree(tmp, ignore_errors=True)
    print(f'\n自動修理の点検（{group}）: {len(CASES[group])}項目中 不合格 {ng}件')
    sys.exit(1 if ng else 0)


if __name__ == '__main__':
    main()
