# -*- coding: utf-8 -*-
"""データ点検の見張り役（2026-12-02タダシさん指示「アプデのたびに言われなくても自動で完璧な状態に」）

ツールのデータ（data_inspect.py の DATA_FILES）が変わったら、自動点検（python3 data_inspect.py）を通さないと
先へ進めないようにする。点検した版は指紋（data_hash）で覚えるので、点検のあとに1文字でもデータが変われば
もう一度点検が要る。

    post     … データを作り直すコマンド・データの表の書き換えのあとに「点検を流す」と思い出させる
    pre      … 保存（git commit）と公開（git push）の前に、そのデータが点検に通っているかを確かめ、通っていなければ止める
    stop     … 返事を終える前の最終チェック。公開前のデータが変わっているのに点検していなければ、返事を終えさせない
    session  … チャットの始めに、毎朝の自動点検（.github/inspect_report.json）で止まった・要確認の項目を知らせる
    --ack    … 知らせを伝え終えた印を付ける
"""
import json, os, re, subprocess, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, ROOT)
STATE = os.path.join(ROOT, '.claude', 'state', 'data_inspect.json')
ACK = os.path.join(ROOT, '.claude', 'state', 'inspect_ack.json')
REPORT = os.path.join(ROOT, '.github', 'inspect_report.json')
LOG = os.path.join(ROOT, '.claude', 'state', 'data_watch.log')

# データを作り直す・データの元の表を持つファイル（書き換えたら点検が要る）
BUILDERS = ['build_data.py', 'build_pvp_data.py', 'gym-attack/build_gym.py', 'gym-defense/build_defense.py',
            'max-battle/build_max.py', 'iv-checker/build_iv.py', 'pvp-tests/build_meta_moves.py', 'build_mega_preview.py',
            'build_meta.py']
TABLES = BUILDERS + ['season_moves.py', 'verified.py', 'mega_plus_info.py', 'gm_source.py', 'news_auto.py', 'mega_auto.py',
                     'ledger.py', 'pvp-tests/answer_key.js']
CMD = 'cd /Users/t.t/Desktop/TARCY009.github.io && python3 data_inspect.py --fix'


def log(msg):
    try:
        os.makedirs(os.path.dirname(LOG), exist_ok=True)
        with open(LOG, 'a', encoding='utf-8') as f:
            import datetime
            f.write(f'{datetime.datetime.now():%m-%d %H:%M:%S} {msg}\n')
    except Exception:
        pass


def out(obj):
    print(json.dumps(obj, ensure_ascii=False))
    sys.exit(0)


def state():
    try:
        return json.load(open(STATE, encoding='utf-8'))
    except Exception:
        return {}


def hashes():
    import data_inspect as di
    now = di.data_hash()
    try:
        # 手元が公開版より遅れている（毎朝の自動更新のぶん）だけのときに止めないよう、共通の祖先とくらべる
        mb = subprocess.run(['git', 'merge-base', 'HEAD', 'origin/main'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
        pub = di.data_hash(mb or 'origin/main')
    except Exception:
        pub = None
    return di, now, pub


def need_text(why):
    return (f'【見張り役・データ点検】{why}\n'
            f'ツールのデータが、自動点検（data_inspect.py）を通していない状態です。次を手前で流してください（数分・10分以内）:\n'
            f'    {CMD}\n'
            f'見つけた問題は自動で直して点検し直す（作り直し・日本語名の補い・シーズンの表の作り直し）。'
            f'それでも残った「止める」は原因を調べて直し、流し直す。「要確認」と「自動で直したこと」はタダシさんに伝える。決まりは .claude/rules/data.md')


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ''
    if mode == '--ack':
        try:
            r = json.load(open(REPORT, encoding='utf-8'))
            os.makedirs(os.path.dirname(ACK), exist_ok=True)
            json.dump({'time': r.get('time'), 'hash': r.get('hash')}, open(ACK, 'w', encoding='utf-8'))
            print('知らせを伝えた印を付けました')
        except Exception as e:
            print(f'印を付けられませんでした: {e}')
        return
    raw = sys.stdin.read()
    inp = json.loads(raw or '{}')
    tool = inp.get('tool_name', '')
    ti = inp.get('tool_input') or {}

    if mode == 'session':
        try:
            r = json.load(open(REPORT, encoding='utf-8'))
        except Exception:
            sys.exit(0)
        try:
            a = json.load(open(ACK, encoding='utf-8'))
        except Exception:
            a = {}
        if r.get('status') in ('stop', 'warn') and a.get('time') != r.get('time'):
            items = [f'- {"⛔ 止める" if it["level"] == "止める" else "⚠️ 要確認"}: {it["msg"]}'
                     + ''.join(f'\n    - {d}' for d in it.get('detail', [])[:5])
                     for it in r.get('items', []) if it['level'] != '確認済み']
            head = ('毎朝の自動更新の点検で「止める」項目があり、データを公開していません。' if r['status'] == 'stop'
                    else '毎朝の自動更新の点検で「要確認」の項目がありました（公開はしてあります）。')
            out({'hookSpecificOutput': {'hookEventName': 'SessionStart', 'additionalContext':
                f'【データ点検の知らせ・{r.get("time")}】{head}\n' + '\n'.join(items) +
                '\n\nClaude はこの回の最初の返事で、ほかの作業より先にタダシさんへ短く伝えること。'
                '「止める」は原因を調べて直し（手元でデータを作り直して python3 data_inspect.py）、直せなければタダシさんに聞く。'
                f'伝え終えたら `python3 .claude/hooks/data_watch.py --ack` を流す。'}})
        sys.exit(0)

    if mode == 'post':
        touched = False
        if tool == 'Bash':
            cmd = ti.get('command', '')
            # python で作り直しを流したときだけ（grep・sed でファイル名を書いただけでは反応しない）
            touched = any(re.search(r'python3?\s+(\S*/)?' + re.escape(b) + r'\b', cmd) for b in BUILDERS) and 'data_inspect' not in cmd
        elif tool in ('Edit', 'Write', 'MultiEdit'):
            fp = os.path.relpath(os.path.abspath(ti.get('file_path', '')), ROOT)
            import data_inspect as di
            touched = fp in TABLES or fp in [p for p, _ in di.DATA_FILES]
        if not touched:
            sys.exit(0)
        di, now, pub = hashes()
        st = state()
        if now == pub or st.get('hash') == now:
            sys.exit(0)
        log(f'post remind {now}')
        out({'hookSpecificOutput': {'hookEventName': 'PostToolUse', 'additionalContext':
            '【見張り役・データ点検】ツールのデータ（またはその元の表）が変わりました。データがそろったら、'
            f'保存・公開・返事の終わりの前に必ず自動点検を手前で流してください:\n    {CMD}'}})

    if mode == 'pre':
        if tool != 'Bash':
            sys.exit(0)
        cmd = ti.get('command', '')
        is_commit = re.search(r'\bgit\s+(-C\s+\S+\s+)?commit\b', cmd)
        is_push = re.search(r'\bgit\s+(-C\s+\S+\s+)?push\b', cmd)
        if not (is_commit or is_push):
            sys.exit(0)
        import data_inspect as di
        st = state()
        if is_commit:
            files = subprocess.run(['git', 'diff', '--cached', '--name-only'], cwd=ROOT, capture_output=True, text=True).stdout.split()
            if re.search(r'\bgit\s+add\b', cmd) or re.search(r'commit[^|;&]*\s(-[A-Za-z]*a|--all)\b', cmd):
                files += subprocess.run(['git', 'diff', '--name-only'], cwd=ROOT, capture_output=True, text=True).stdout.split()
            data = [p for p, _ in di.DATA_FILES]
            hit = [f for f in files if f in data]
            if not hit:
                sys.exit(0)
            now = di.data_hash()
            if di.data_hash('HEAD') == now:
                sys.exit(0)   # 見た目だけの書き換え（埋め込みデータは同じ）
            if st.get('hash') != now:
                log(f'deny commit {now} state={st.get("hash")}')
                out({'hookSpecificOutput': {'hookEventName': 'PreToolUse', 'permissionDecision': 'deny',
                     'permissionDecisionReason': need_text(f'保存しようとしているデータ（{"、".join(hit[:5])}）が点検されていません。')}})
            if st.get('status') == 'stop':
                out({'hookSpecificOutput': {'hookEventName': 'PreToolUse', 'permissionDecision': 'deny',
                     'permissionDecisionReason': f'【見張り役・データ点検】このデータは点検で「止める」が{st.get("stop")}件出ています。直して流し直すまで保存できません。\n    {CMD}'}})
            sys.exit(0)
        if is_push:
            subprocess.run(['git', 'fetch', '-q', 'origin'], cwd=ROOT, capture_output=True, timeout=60)
            head, pub = di.data_hash('HEAD'), di.data_hash('origin/main')
            if head == pub:
                sys.exit(0)
            if st.get('hash') != head or st.get('status') == 'stop':
                log(f'deny push head={head} state={st.get("hash")}/{st.get("status")}')
                out({'hookSpecificOutput': {'hookEventName': 'PreToolUse', 'permissionDecision': 'deny',
                     'permissionDecisionReason': need_text('公開しようとしている版のデータが、点検に通った版と違います（点検していない・点検のあとに変わった・止める項目がある）。')}})
            sys.exit(0)

    if mode == 'stop':
        if inp.get('stop_hook_active'):
            sys.exit(0)   # 1回止めても直らないときは、同じ理由で何度も止めない（返事の書き直しが続くのを防ぐ）
        di, now, pub = hashes()
        if now == pub:
            sys.exit(0)
        st = state()
        if st.get('hash') == now:
            sys.exit(0)   # 点検済み（止める項目があっても、それをタダシさんに伝える返事は終えてよい）
        log(f'block stop {now} state={st.get("hash")}')
        out({'decision': 'block', 'reason': need_text('公開前のデータが変わっていますが、この版はまだ点検していません（最終チェック）。')})

    sys.exit(0)


if __name__ == '__main__':
    try:
        main()
    except SystemExit:
        raise
    except Exception as e:
        log(f'CRASH {type(e).__name__}: {e}')
        # 見張り役が壊れても作業は止めないが、壊れていることは必ず伝える
        print(json.dumps({'systemMessage': f'データ点検の見張り役（data_watch.py）でエラー: {e}'}, ensure_ascii=False))
        sys.exit(0)
