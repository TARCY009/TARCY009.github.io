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


def run(wt, args, timeout=900, base='HEAD'):
    return subprocess.run([sys.executable, os.path.join(wt, 'data_inspect.py'), '--base', base] + args,
                          cwd=wt, capture_output=True, text=True, timeout=timeout)


def answer_old(wt):
    """ピクシー（スーパー）の確定わざ構成を、シーズン前（マジカルフレイムを覚える前）の形に戻す"""
    f = os.path.join(wt, 'pvp-tests/answer_key.js')
    src = open(f, encoding='utf-8').read()
    i, j = src.index('{'), src.rindex('}') + 1
    ans = json.loads(src[i:j])
    ans['1500']['clefable'] = ['FAIRY_WIND', 'METEOR_MASH', 'SWIFT']
    open(f, 'w', encoding='utf-8').write(src[:i] + json.dumps(ans, ensure_ascii=False, indent=1) + src[j:])


def keep_old(wt):
    """上の壊し方に加えて、その行をタダシさんの例外（answer_keep）にする"""
    answer_old(wt)
    f = os.path.join(wt, '.github/auto_policy.json')
    d = json.load(open(f, encoding='utf-8'))
    d['answer_keep'] = list(d.get('answer_keep') or []) + ['1500:clefable']
    json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def row_kept(wt):
    f = os.path.join(wt, 'pvp-tests/answer_key.js')
    src = open(f, encoding='utf-8').read()
    return json.loads(src[src.index('{'):src.rindex('}') + 1])['1500']['clefable'] == ['FAIRY_WIND', 'METEOR_MASH', 'SWIFT']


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
        ('確定わざ構成がシーズン前のまま → 情報元の推奨に自動で合わせて直る',
         lambda wt: [answer_old(wt)], 'I8', True, '15d39c73', '⚠️ I8'),
        ('確定わざ構成の例外の行 → 合わせずに残す（点検もエラーにならない）',
         lambda wt: [keep_old(wt)], 'I8', 'keep', '15d39c73', '例外なので合わせない'),
        ('プログラム自体が壊れた → 直せないので「止める」が残る',
         lambda wt: [open(os.path.join(wt, 'assets/pvp-engine.js'), 'a').write('\nbroken(;\n')], 'I6', False),
    ],
}


def main():
    group = (sys.argv[1:] or ['A'])[0]
    ng = 0
    for case in CASES[group]:
        name, brk, only, fixable = case[:4]
        base = case[4] if len(case) > 4 else 'HEAD'     # くらべる前の版（確定わざ構成の試しはシーズン前の版）
        mark = case[5] if len(case) > 5 else '⛔'       # 壊したときに出るはずの印（要確認で直す試しは ⚠️）
        tmp, wt = worktree()
        try:
            brk(wt)
            before = run(wt, ['--only', only], base=base)
            broke = mark in before.stdout
            r = run(wt, ['--fix', '--only', only], base=base)
            after_bad = (mark in r.stdout)
            fixed = [l.strip() for l in r.stdout.split('\n') if l.strip().startswith('✔ ') and ('直した' in l or '補った' in l or '作り直した' in l or '合わせた' in l)]
            if fixable == 'keep':   # 直してはいけない行: 知らせが出て、行がそのまま・止めるが無い
                ok = broke and row_kept(wt) and '⛔' not in r.stdout
                why = '例外の行は合わせずに残った' if ok else '例外の行の扱いがおかしい\n' + r.stdout[-900:]
            elif not broke:
                ok, why = False, '壊したのに点検が見つけなかった（壊し方か点検の誤り）\n' + before.stdout[-600:]
            elif fixable:
                ok, why = (not after_bad), ('直った: ' + ' ／ '.join(fixed[:3])) if not after_bad else '直らなかった\n' + r.stdout[-900:]
            else:
                ok, why = after_bad, ('「止める」が残った（無理に通さない）' if after_bad else '直せないはずなのに通った\n' + r.stdout[-900:])
            print(('✔ ' if ok else '✖ ') + name + ' … ' + why)
            ng += 0 if ok else 1
        finally:
            subprocess.run(['git', 'worktree', 'remove', '--force', wt], cwd=REPO, capture_output=True)
            shutil.rmtree(tmp, ignore_errors=True)
    print(f'\n自動修理の点検（{group}）: {len(CASES[group])}項目中 不合格 {ng}件')
    sys.exit(1 if ng else 0)


if __name__ == '__main__':
    main()
