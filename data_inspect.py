# -*- coding: utf-8 -*-
"""データ更新の自動点検（2026-12-02タダシさん指示「アプデを反映したら、言われなくても自動で完璧な状態にする」）

わざアプデ・新ポケモン・手の表の書き換えなど、ツールのデータが変わったら必ずこれを流す。
毎朝の自動更新（update-data.yml）は公開の前に流し、止める項目があれば公開しない。
Claude が手で直したときは、見張り役（.claude/hooks/data_watch.py）が保存・公開・返事の終わりで流したかを確かめる。

    python3 data_inspect.py              いまの作業中のデータを、公開中の版（origin/main）とくらべて点検する
    python3 data_inspect.py --base REF   くらべる相手を指定（毎朝の自動更新は HEAD＝作り直す前の版）
    python3 data_inspect.py --ci         GitHub の実行環境用（手元にしか無い検査を外し、結果を .github/inspect_report.* に書く）

判定は3段階。**止める**（1つでもあれば終了コード1＝保存・公開しない）／**要確認**（公開はしてよいが、
タダシさんかClaudeが読むべきもの・毎朝のお知らせとチャットの始めに出る）／**確認済み**（通った項目の記録）。
点検がエラーで動かなかった項目は、通ったことにせず「止める」にする（黙って通すのがいちばん危ない）。

点検の項目（.claude/rules/data.md に決まりの説明）:
  I1 データの形      … わざ・ポケモンの名前が日本語か／参照先のわざが実在するか／数値の範囲／各ツールのデータが作り直されているか
  I2 ゲーム内データ  … 全わざの威力・ゲージ・時間を、ゲーム内データ（取り寄せ直した最新版）と1本ずつ突き合わせる
  I3 前の版との差分  … 変わったわざ・種族値・覚えるわざを全部並べ、2つの情報元（対戦側・ジムレイド側）でそろっているか
  I4 公式発表        … シーズンのわざ調整の表（season_moves.py）と公式記事の全件照合・反映状況
  I5 対戦の前後くらべ … 環境上位の総当たりで、結果が変わった対戦がすべて「変わったわざ・ポケモン」で説明できるか
  I6 本物の画面      … わざデータを使う全ページを画面なしで開き、起動エラー・NaN・undefined・空の画面が無いか
  I7 答え合わせ      … .claude/checks/run.py の答え合わせを全部
  I8 確定わざ構成    … 影響を受けた環境上位の確定構成のうち、情報元のいまの推奨と違うもの（人が決める）
"""
import datetime, hashlib, html, json, os, re, subprocess, sys, tempfile, time, urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)
STATE = os.path.join(ROOT, '.claude', 'state', 'data_inspect.json')
REPORT_JSON = os.path.join(ROOT, '.github', 'inspect_report.json')
REPORT_MD = os.path.join(ROOT, '.github', 'inspect_report.md')
JST = datetime.timezone(datetime.timedelta(hours=9))

# ===== 点検の対象のデータ（見張り役もこの一覧で「データが変わったか」を見る） =====
# 値は (ファイル, 取り出し方)。ページに埋め込まれたデータは、その部分だけを見る（見た目の手直しでは点検を求めない）
DATA_FILES = [
    ('godata.json', None), ('pvp_data.json', None), ('pvp_data.js', None),
    ('dps/index.html', 'const D = '), ('iv-checker/index.html', 'const POKE = '),
    ('gym-attack/data/gym_data.json', None), ('gym-attack/data/gym_data.js', None),
    ('gym-attack/data/gym_unreleased.json', None),
    ('gym-defense/data/defense_data.json', None), ('gym-defense/data/defense_data.js', None),
    ('gym-defense/data/defense_unreleased.json', None),
    ('max-battle/data/max_data.js', None), ('max-battle/data/max_unreleased.json', None), ('max-battle/data/boss_params.js', None),
    ('assets/meta_moves.js', None), ('assets/meta_lists.js', None),
    ('pokedex/unreleased.json', None), ('pokedex/mega_preview.json', None), ('pokedex/family.json', None),
    ('pvp-tests/answer_key.js', None), ('season_moves.py', None),
    # 自動修理が作る表（点検の結果を左右するので、変わったら点検し直す）
    ('.github/season_auto.json', None), ('.github/auto_names.json', None), ('.github/gbl_cups.json', None),
]

# わざデータを使うページ（I6）。わざ・ポケモンを入れた状態のアドレスも混ぜる
PAGES = ['/', '/dps/', '/raid/', '/type-dps/?t=rock', '/gym-attack/', '/gym-defense/', '/max-battle/',
         '/max-type/', '/max-type/tank/', '/gbl/?lg=1500&l=stunfisk_galarian&r=azumarill',
         '/gbl/?lg=1500&md=multi&l=medicham', '/gbl/?lg=2500&md=counter&r=clefable', '/gbl/?lg=10000&md=party',
         '/gbl/?lg=1500&md=mock', '/rocket/', '/rocket/type/?t=rock', '/battlelog/',
         '/breakpoint/?l=stunfisk_galarian&r=azumarill', '/iv-checker/', '/pokedex/?p=カイリュー',
         '/move-dex/?t=rock&m=pvp', '/move-dex/?t=dragon', '/bulk/', '/scp/', '/scp/hyper/']

# 手元にしか無い検査（GitHub の実行環境では流せない）
LOCAL_ONLY_CHECKS = {'gbl-engine',      # 答えの元（pvp-tests/engine-test.html）は公開しないので手元だけにある
                     'data-selftest', 'data-repair-a', 'data-repair-b'}   # 点検の点検（作り直したばかりのデータでは「壊していない状態」の前提が成り立たない）


# ---------------------------------------------------------------- 小さな道具
def _read(path):
    with open(os.path.join(ROOT, path), 'rb') as f:
        return f.read()


def _git_show(ref, path):
    r = subprocess.run(['git', 'show', f'{ref}:{path}'], cwd=ROOT, capture_output=True)
    return r.stdout if r.returncode == 0 else None


def _part(raw, marker):
    """ページに埋め込まれたデータの1行だけを取り出す（無ければ全体）"""
    if raw is None or not marker:
        return raw
    s = raw.decode('utf-8', 'replace')
    i = s.find(marker)
    if i < 0:
        return raw
    j = s.find('\n', i)
    return s[i:j if j >= 0 else len(s)].encode('utf-8')


def data_hash(ref=None):
    """データの指紋。ref を渡すとその版の指紋（見張り役が「点検した版か」を見るのに使う）"""
    h = hashlib.sha256()
    for path, marker in DATA_FILES:
        raw = _git_show(ref, path) if ref else (_read(path) if os.path.exists(os.path.join(ROOT, path)) else None)
        h.update(path.encode())
        h.update(hashlib.sha256(_part(raw, marker) or b'').digest())
    return h.hexdigest()[:16]


def _jsobj(text):
    """window.X = {...}; の形のファイルから中身を取り出す"""
    s = text.decode('utf-8') if isinstance(text, bytes) else text
    # 先頭の説明コメントに「[ノーマル, SP1, SP2]」のような括弧があるので、最初の「= {」から読む
    m = re.search(r'=\s*([{\[])', s)
    i = m.start(1) if m else min([k for k in (s.find('{'), s.find('[')) if k >= 0])
    j = max(s.rfind('}'), s.rfind(']')) + 1
    return json.loads(s[i:j])


def _ascii_only(s):
    return bool(re.fullmatch(r'[\x00-\x7f]+', str(s or '')))


def _fetch(url, timeout=90):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


class Report:
    def __init__(self):
        self.items = []

    def add(self, code, level, msg, detail=None, fix=None):
        self.items.append({'code': code, 'level': level, 'msg': msg, 'detail': (detail or [])[:40],
                           'more': max(0, len(detail or []) - 40), 'fix': list(fix or [])})

    # fix = この問題を自動で直す方法（FIXERS の名前・上から順に試す）。無ければ自動では直せない
    def stop(self, code, msg, detail=None, fix=None): self.add(code, '止める', msg, detail, fix)
    def warn(self, code, msg, detail=None, fix=None): self.add(code, '要確認', msg, detail, fix)
    def ok(self, code, msg): self.add(code, '確認済み', msg)

    def count(self, level):
        return sum(1 for x in self.items if x['level'] == level)


def guarded(code, title):
    """点検の1項目。エラーで動かなかったら「止める」にする（通ったことにしない）"""
    def deco(fn):
        def run(rep, ctx):
            t0 = time.time()
            try:
                fn(rep, ctx)
            except Exception as e:
                rep.stop(code, f'{title}の点検がエラーで動きませんでした（{type(e).__name__}: {e}）')
            ctx.setdefault('times', {})[code] = round(time.time() - t0, 1)
        run.code, run.title = code, title
        return run
    return deco


# ---------------------------------------------------------------- データを読む
def load_ctx(base):
    ctx = {'base': base}
    ctx['pvp'] = json.loads(_read('pvp_data.json'))
    ctx['go'] = json.loads(_read('godata.json'))
    ob = _git_show(base, 'pvp_data.json') if base else None
    og = _git_show(base, 'godata.json') if base else None
    ctx['pvp_old'] = json.loads(ob) if ob else None
    ctx['go_old'] = json.loads(og) if og else None
    ctx['changed_files'] = [p for p, m in DATA_FILES
                            if base and _part(_git_show(base, p), m) !=
                            _part(_read(p) if os.path.exists(os.path.join(ROOT, p)) else None, m)]
    return ctx


# ---------------------------------------------------------------- I1 データの形
@guarded('I1', 'データの形')
def i1_shape(rep, ctx):
    P, G = ctx['pvp'], ctx['go']
    bad = []
    pm = dict(P['moves']); pm.update(P.get('plusMoves') or {})
    for k, v in pm.items():
        if not v.get('n') or _ascii_only(v.get('n')):
            bad.append(f'対戦わざ {k} の名前が日本語でない（{v.get("n")}）')
        if 'tn' in v:   # ノーマルアタック
            if not (1 <= v['tn'] <= 5) or not (0 <= v.get('p', -1) <= 40) or not (0 <= v.get('eg', 0) <= 20):
                bad.append(f'対戦ノーマル {v.get("n")}({k}) の数値が範囲外 p{v.get("p")} eg{v.get("eg")} tn{v.get("tn")}')
        elif 'e' in v:  # SPアタック
            if not (10 <= v['e'] <= 100) or not (0 <= v.get('p', -1) <= 300):
                bad.append(f'対戦SP {v.get("n")}({k}) の数値が範囲外 p{v.get("p")} e{v.get("e")}')
        elif k != 'TRANSFORM':
            bad.append(f'対戦わざ {k} にゲージの値が無い')
    types = set(P.get('typeJa') or {})
    for k, v in P['pokemon'].items():
        if not v.get('n') or _ascii_only(v.get('n')):
            bad.append(f'対戦ポケモン {k} の名前が日本語でない（{v.get("n")}）')
        if min(v.get('a', 0), v.get('df', 0), v.get('h', 0)) <= 0:
            bad.append(f'対戦ポケモン {v.get("n")} の種族値が0以下')
        if types and any(t not in types for t in v.get('ty', [])):
            bad.append(f'対戦ポケモン {v.get("n")} のタイプが不明 {v.get("ty")}')
        for f in ('q', 'c', 'eq', 'ec'):
            for m in v.get(f, []):
                if m not in pm and m != 'STRUGGLE':   # わるあがきは図鑑がページ側で補う（決まり）
                    bad.append(f'対戦ポケモン {v.get("n")} のわざ {m} がわざの表に無い')
        if v.get('cp') and v['cp'] not in pm:
            bad.append(f'対戦ポケモン {v.get("n")} の＋わざ {v["cp"]} がわざの表に無い')
    for k, v in G['moves'].items():
        if not v.get('n') or _ascii_only(v.get('n')):
            bad.append(f'ジム・レイドわざ {k} の名前が日本語でない（{v.get("n")}）')
        if v.get('p', 0) > 0 and not v.get('d'):
            bad.append(f'ジム・レイドわざ {v.get("n")}({k}) の時間が0')
    for k, v in G['pokemon'].items():
        if not v.get('n') or _ascii_only(v.get('n')):
            bad.append(f'ジム・レイドのポケモン {k} の名前が日本語でない')
        for f in ('q', 'c', 'eq', 'ec'):
            for m in v.get(f, []):
                if m not in G['moves']:
                    bad.append(f'ジム・レイドのポケモン {v.get("n")} のわざ {m} がわざの表に無い')
    # 各ツールのデータが、いまの godata / pvp_data から作り直されているか（作り直し忘れ・古いままの検出）
    D = json.loads(_part(_read('dps/index.html'), 'const D = ').decode()[len('const D = '):].rstrip().rstrip(';'))
    if D.get('pokemon') != G['pokemon'] or D.get('moves') != G['moves']:
        bad.append('レイド火力チェッカー（dps/index.html）のデータが godata.json と違う（作り直し忘れ）')
    gy = json.loads(_read('gym-attack/data/gym_data.json'))
    gmv = gy.get('moves') or {}
    for k, v in gmv.items():
        if k in G['moves'] and abs(float(v.get('power', v.get('p', 0)) or 0) - float(G['moves'][k]['p'])) > 1e-6:
            bad.append(f'ジム挑戦のわざ {k} の威力が godata と違う（作り直し忘れ）')
    gpk = gy.get('pokemon') or []
    for e in (gpk if isinstance(gpk, list) else gpk.values()):
        for m in (e.get('fast') or []) + (e.get('charged') or []):
            if m not in gmv:
                bad.append(f'ジム挑戦のポケモン {e.get("name")} のわざ {m} がわざの表に無い')
    mx = _jsobj(_read('max-battle/data/max_data.js'))
    nc = len(mx.get('cmoves') or [])
    # 同じ名前で性能の違うわざがある（カメックス専用のハイドロポンプ・ノーマルとSPの「まきつく」など）ので、
    # 名前で引いた候補のどれか1本と一致すればよい
    gname = {}
    for v in G['moves'].values():
        gname.setdefault(v['n'], []).append(v)
    for c in mx.get('cmoves') or []:
        cand = gname.get(c.get('jp'))
        if cand and not any(abs(float(c.get('p') or 0) - float(g['p'])) < 1e-6 or g.get('pe') for g in cand):
            bad.append(f'マックスバトルのわざ {c.get("jp")} の威力 {c.get("p")} が godata のどの同名わざとも違う（作り直し忘れ）')
    for key in ('roster', 'bosses'):
        for e in mx.get(key) or []:
            if any((not isinstance(i, int)) or i < 0 or i >= nc for i in (e.get('cm') or []) + (e.get('ce') or [])):
                bad.append(f'マックスバトルの {e.get("n")} のわざの番号が表の外')
    df = json.loads(_read('gym-defense/data/defense_data.json'))
    for e in df.get('entries') or []:
        for f in ('fm', 'cm', 'cm2'):
            if e.get(f) and e[f] not in gname:
                bad.append(f'ジム防衛の {e.get("n")} のわざ {e[f]} がジム・レイドのわざに無い')
    iv = json.loads(_part(_read('iv-checker/index.html'), 'const POKE = ').decode()[len('const POKE = '):].rstrip().rstrip(';'))
    ids = [p.get('i') for p in iv]
    if len(ids) != len(set(ids)):
        bad.append('個体値チェッカーのポケモンの番号が重複している')
    for p in iv:
        q = P['pokemon'].get(p.get('i'))
        if q and not p.get('x') and (q['a'], q['df'], q['h']) != (p.get('a'), p.get('f'), p.get('h')):
            bad.append(f'個体値チェッカーの {p.get("n")} の種族値が対戦データと違う（作り直し忘れ）')
    # 環境上位の確定わざ構成が、そのポケモンの覚えるわざだけでできているか
    mm = _jsobj(_read('assets/meta_moves.js'))
    for lg, rows in mm.items():
        if not isinstance(rows, dict):
            continue
        for mid, mvs in rows.items():
            k = mid[:-2] if mid.endswith('|s') else mid
            q = P['pokemon'].get(k)
            if not q:
                continue
            have = set(q.get('q', []) + q.get('c', []) + q.get('eq', []) + q.get('ec', []))
            miss = [m for m in mvs if m and m not in have]
            if miss:
                bad.append(f'環境上位 {lg} {q["n"]} の確定わざ {miss} を覚えない')
    if bad:
        names = any(('日本語でない' in b) or ('わざの表に無い' in b) for b in bad)
        rep.stop('I1', f'データの形に問題が{len(bad)}件', bad, fix=(['names'] if names else []) + ['rebuild'])
    else:
        rep.ok('I1', f'データの形: 対戦わざ{len(pm)}本・ジムレイドわざ{len(G["moves"])}本・ポケモン{len(P["pokemon"])}匹・'
                     f'各ツールのデータ（レイド火力・ジム挑戦・ジム防衛・マックスバトル・個体値チェッカー・環境上位）が最新')


# ---------------------------------------------------------------- I2 ゲーム内データ
def _changed_moves(old, new):
    if not old:
        return set()
    om, nm = dict(old['moves']), dict(new['moves'])
    om.update(old.get('plusMoves') or {}); nm.update(new.get('plusMoves') or {})
    return {k for k in set(om) | set(nm) if om.get(k) != nm.get(k)}


@guarded('I2', 'ゲーム内データとの突き合わせ')
def i2_gm(rep, ctx):
    import gm_source
    gm = gm_source.load()
    combat, setting = {}, {}
    for e in gm:
        d = e.get('data') or {}
        if 'combatMove' in d and isinstance(d['combatMove'].get('uniqueId'), str):
            combat[d['combatMove']['uniqueId']] = d['combatMove']
        if 'moveSettings' in d and isinstance(d['moveSettings'].get('movementId'), str):
            setting[d['moveSettings']['movementId']] = d['moveSettings']
    P, G = ctx['pvp'], ctx['go']
    chg_p = _changed_moves(ctx['pvp_old'], P)
    chg_g = _changed_moves(ctx['go_old'], G)
    stop, warn, n = [], [], 0
    for k, v in P['moves'].items():
        c = combat.get(k) or combat.get(k + '_FAST')
        if not c:
            continue
        n += 1
        fast = 'tn' in v
        ge = abs(int(c.get('energyDelta') or 0))
        got = (int(c.get('power') or 0), ge, (int(c.get('durationTurns') or 0) + 1) if fast else None)
        mine = (v['p'], v.get('eg' if fast else 'e', 0), v.get('tn') if fast else None)
        if got != mine:
            msg = f'対戦 {v["n"]}({k}) ツール{mine} ／ ゲーム内{got}'
            (stop if k in chg_p else warn).append(msg)
    m2 = 0
    for k, v in G['moves'].items():
        s = setting.get(k)
        if not s:
            continue
        m2 += 1
        got = (float(s.get('power') or 0), int(s.get('energyDelta') or 0), (s.get('durationMs') or 0) / 1000)
        mine = (float(v['p']), v['e'], v['d'])
        if got != mine:
            # 公式発表の威力で計算し、ゲーム内データの値は pe に控える決まり（メガの＋わざ）
            if v.get('pe') is not None and abs(float(v['pe']) - got[0]) < 1e-6 and got[1:] == mine[1:]:
                continue
            msg = f'ジム・レイド {v["n"]}({k}) ツール{mine} ／ ゲーム内{got}'
            (stop if k in chg_g else warn).append(msg)
    if stop:
        rep.stop('I2', f'今回変わったわざがゲーム内データと合わない（{len(stop)}本）', stop, fix=['rebuild'])
    if warn:
        rep.warn('I2', f'前からゲーム内データと合わないわざ（{len(warn)}本・情報元の遅れの可能性）', warn, fix=['rebuild'])
    if not stop and not warn and (n < 100 or m2 < 100):
        rep.stop('I2', f'ゲーム内データと突き合わせられたわざが少なすぎる（対戦{n}本・ジムレイド{m2}本・ゲーム内データの形が変わった可能性）')
    elif not stop and not warn:
        rep.ok('I2', f'ゲーム内データとの突き合わせ: 対戦わざ{n}本・ジムレイドわざ{m2}本がすべて一致')


# ---------------------------------------------------------------- I3 前の版との差分
def _learn(e):
    return set(e.get('q', []) + e.get('c', []) + e.get('eq', []) + e.get('ec', []))


@guarded('I3', '前の版との差分')
def i3_diff(rep, ctx):
    P, G, Po, Go = ctx['pvp'], ctx['go'], ctx['pvp_old'], ctx['go_old']
    if not Po or not Go:
        rep.stop('I3', f'くらべる前の版（{ctx["base"]}）が読めないので、差分の点検ができません（--base を確かめる）')
        return
    lines, warn, stop = [], [], []
    pm, gm = P['moves'], G['moves']
    for k in sorted(_changed_moves(Po, P)):
        a, b = (Po['moves'].get(k) or (Po.get('plusMoves') or {}).get(k)), (pm.get(k) or (P.get('plusMoves') or {}).get(k))
        if a and b:
            lines.append(f'対戦わざ {b["n"]}: ' + ' '.join(f'{x} {a.get(x)}→{b.get(x)}' for x in sorted(set(a) | set(b)) if a.get(x) != b.get(x)))
        else:
            lines.append(f'対戦わざ {(a or b)["n"]} を{"追加" if b else "削除"}')
            if not b:
                warn.append(f'対戦わざ {a["n"]}({k}) が無くなった')
    for k in sorted(_changed_moves(Go, G)):
        a, b = Go['moves'].get(k), gm.get(k)
        if a and b:
            lines.append(f'ジムレイドわざ {b["n"]}: ' + ' '.join(f'{x} {a.get(x)}→{b.get(x)}' for x in sorted(set(a) | set(b)) if a.get(x) != b.get(x)))
        else:
            lines.append(f'ジムレイドわざ {(a or b)["n"]} を{"追加" if b else "削除"}')
            if not b:
                warn.append(f'ジムレイドわざ {a["n"]}({k}) が無くなった')
    # 覚えるわざの増減を、わざの名前でそろえて2つの情報元でくらべる（どちらかだけ増えたら取り違えか遅れ）
    pn = lambda D, m: (D['moves'].get(m) or {}).get('n', m)
    gn = lambda D, m: (D['moves'].get(m) or {}).get('n', m)
    add_p, add_g = {}, {}
    pchg = set()
    for k, e in P['pokemon'].items():
        o = Po['pokemon'].get(k)
        if not o:
            lines.append(f'対戦ポケモン {e["n"]} を追加'); pchg.add(k); continue
        if (o['a'], o['df'], o['h'], o.get('ty')) != (e['a'], e['df'], e['h'], e.get('ty')):
            lines.append(f'対戦ポケモン {e["n"]} の種族値・タイプ {o["a"]}/{o["df"]}/{o["h"]}{o.get("ty")}→{e["a"]}/{e["df"]}/{e["h"]}{e.get("ty")}')
            pchg.add(k)
        add = {pn(P, m) for m in _learn(e) - _learn(o)}
        rem = {pn(Po, m) for m in _learn(o) - _learn(e)}
        if add:
            add_p[e['n']] = add
        if rem:
            warn.append(f'対戦 {e["n"]} が覚えなくなったわざ {sorted(rem)}')
        if set(o.get('eq', []) + o.get('ec', [])) != set(e.get('eq', []) + e.get('ec', [])):
            warn.append(f'対戦 {e["n"]} の特別わざの印が変わった {sorted(set(o.get("eq", []) + o.get("ec", [])) ^ set(e.get("eq", []) + e.get("ec", [])))}')
    for k in set(Po['pokemon']) - set(P['pokemon']):
        warn.append(f'対戦ポケモン {Po["pokemon"][k]["n"]} が無くなった')
    for k, e in G['pokemon'].items():
        o = Go['pokemon'].get(k)
        if not o:
            lines.append(f'ジムレイドのポケモン {e["n"]} を追加'); continue
        add = {gn(G, m) for m in _learn(e) - _learn(o)}
        rem = {gn(Go, m) for m in _learn(o) - _learn(e)}
        if add:
            add_g[e['n']] = add
        if rem:
            warn.append(f'ジムレイド {e["n"]} が覚えなくなったわざ {sorted(rem)}')
        if (o.get('a'), o.get('df'), o.get('h')) != (e.get('a'), e.get('df'), e.get('h')):
            lines.append(f'ジムレイドのポケモン {e["n"]} の種族値 {o.get("a")}/{o.get("df")}/{o.get("h")}→{e.get("a")}/{e.get("df")}/{e.get("h")}')
    for k in set(Go['pokemon']) - set(G['pokemon']):
        warn.append(f'ジムレイドのポケモン {Go["pokemon"][k]["n"]} が無くなった')
    gnames = {e['n'] for e in G['pokemon'].values()}
    pnames = {e['n'] for e in P['pokemon'].values()}
    for nm, s in sorted(add_p.items()):
        lines.append(f'{nm} が覚えた（対戦）: {"・".join(sorted(s))}')
        if nm in gnames and not s <= add_g.get(nm, set()) | {gn(G, m) for e in G['pokemon'].values() if e['n'] == nm for m in _learn(e)}:
            warn.append(f'{nm}: 対戦側だけで覚えた {sorted(s - add_g.get(nm, set()))}（ジム・レイド側に無い）')
    for nm, s in sorted(add_g.items()):
        if nm not in add_p:
            lines.append(f'{nm} が覚えた（ジム・レイド）: {"・".join(sorted(s))}')
        if nm in pnames and not s <= add_p.get(nm, set()) | {pn(P, m) for e in P['pokemon'].values() if e['n'] == nm for m in _learn(e)}:
            warn.append(f'{nm}: ジム・レイド側だけで覚えた {sorted(s - add_p.get(nm, set()))}（対戦側に無い）')
    # 種族値は2つの情報元で同じはず（今回変わったポケモンが食い違えば止める）
    gby = {e['n']: e for e in G['pokemon'].values()}
    for k in pchg:
        e = P['pokemon'][k]; g = gby.get(e['n'])
        if g and (g.get('a'), g.get('df'), g.get('h')) != (e['a'], e['df'], e['h']):
            stop.append(f'{e["n"]}: 種族値が 対戦{e["a"]}/{e["df"]}/{e["h"]} ／ ジムレイド{g.get("a")}/{g.get("df")}/{g.get("h")}')
    # 対戦の土台（CPM・タイプ相性・対戦の設定）。CPMは小数の誤差（1e-9まで）を許す（2026-12-02に1e-17だけ動いた）
    base_chg = []
    for side, A, B in (('対戦', Po, P), ('ジムレイド', Go, G)):
        ca, cb = A.get('cpm') or {}, B.get('cpm') or {}
        dif = [k for k in set(ca) | set(cb) if not (k in ca and k in cb and abs(float(ca[k]) - float(cb[k])) < 1e-9)]
        if dif:
            base_chg.append(f'{side}のCPM（レベル{",".join(sorted(dif, key=float)[:6])}…）')
        for key in ('chart', 'settings', 'types', 'typeJa'):
            if A.get(key) != B.get(key):
                base_chg.append(f'{side}の {key}')
    if base_chg:
        stop.append('対戦の土台が変わった: ' + '・'.join(base_chg) + '（全ツールの計算が動く。ゲーム側の変更か取り込みの誤りかを確かめる）')
    ctx['base_chg'] = bool(base_chg)
    ctx['pchg'] = pchg
    ctx['learn_add'] = {k for k, e in P['pokemon'].items() if Po['pokemon'].get(k) and _learn(e) - _learn(Po['pokemon'][k])}
    if stop:
        rep.stop('I3', f'2つの情報元で種族値が合わない（{len(stop)}件）', stop, fix=['rebuild'])
    if warn:
        rep.warn('I3', f'差分のうち確かめるべきもの（{len(warn)}件）', warn)
    rep.ok('I3', f'前の版（{ctx["base"]}）からの変化 {len(lines)}件' + ('' if lines else '（データに変化なし）'))
    ctx['diff_lines'] = lines


# ---------------------------------------------------------------- I4 公式発表
SEASON_DAYS = 120   # シーズンの表を見張る期間（始まりから。記事との照合・確定わざ構成の見直し）
@guarded('I4', '公式発表との照合')
def i4_official(rep, ctx):
    import importlib
    import season_moves as sm
    sm = importlib.reload(sm)   # 自動修理で表を作り直したあとの点検し直しで、古い表を使い続けないように読み直す
    today = datetime.datetime.now(JST).date()
    start = datetime.date.fromisoformat(sm.SEASON['start'])
    lines, todo, odd, skip = sm.check(ctx['pvp'], ctx['go'])
    if odd:
        rep.stop('I4', f'シーズン「{sm.SEASON["name"]}」の表とデータが食い違う（{odd}件・わざIDの対応づけか反映の誤り）',
                 [l for l in lines if l.startswith('- ⚠')], fix=['season', 'rebuild'])
    elif todo and today >= start:
        rep.warn('I4', f'シーズン「{sm.SEASON["name"]}」の未反映 {todo}件（情報元の遅れ）', [l for l in lines if l.startswith('- ⏳')],
                 fix=['rebuild'])
    else:
        rep.ok('I4', f'シーズン「{sm.SEASON["name"]}」の表 {len(sm.MOVE_CHANGES) + len(sm.NEW_LEARNS)}件が反映済み')
    if sm.UNMAPPED:
        rep.warn('I4', f'公式記事のうち、名前を当てられず表に入れられない行 {len(sm.UNMAPPED)}件（人が確かめて手の表に足す）',
                 list(sm.UNMAPPED))
    # 記事との全件照合は、シーズンの期間だけ（始まりの60日前〜120日後。シーズンは約3か月。記事が消えたあとに毎日落ちないように）
    if sm.SEASON.get('url') and -60 <= (today - start).days <= SEASON_DAYS:
        try:
            out, n1, n2 = sm.article_check(ctx['pvp'])
        except Exception as e:
            rep.warn('I4', f'公式記事が読めず、表との全件照合ができませんでした（{e}）')
        else:
            if out:
                rep.stop('I4', f'公式記事と表の食い違い（{len(out)}件・写し漏れか写しまちがい）', out, fix=['season'])
            else:
                rep.ok('I4', f'公式記事（わざの変更{n1}件・覚えるわざ{n2}件）と表が全件一致')
    # 告知台帳との突き合わせ（毎朝の reflect_check.py の結果）
    p = os.path.join(ROOT, '.github', 'reflect_report.json')
    if os.path.exists(p):
        r = json.load(open(p, encoding='utf-8'))
        leaks = r.get('problems') or []   # reflect_check.py の形: {kind, name, tool, msg, id}
        if leaks:
            rep.warn('I4', f'告知台帳のうちツールに入っていないもの（{len(leaks)}件）',
                     [f"{x.get('name')}（{x.get('tool')}）: {x.get('msg')}" if isinstance(x, dict) else str(x) for x in leaks], fix=['rebuild'])


# ---------------------------------------------------------------- I5 対戦の前後くらべ
@guarded('I5', '対戦の前後くらべ')
def i5_ab(rep, ctx):
    if not ctx['pvp_old']:
        rep.warn('I5', '前の版が無いので対戦の前後くらべを飛ばしました'); return
    chg = _changed_moves(ctx['pvp_old'], ctx['pvp'])
    pchg = ctx.get('pchg', set())
    meta_changed = 'assets/meta_lists.js' in ctx['changed_files']
    if not chg and not pchg and not ctx.get('base_chg') and 'pvp_data.json' not in ctx['changed_files']:
        rep.ok('I5', '対戦データに変化が無いので、前後くらべは不要'); return
    node = _node()
    if not node:
        rep.stop('I5', 'node が無く、対戦の前後くらべを流せません'); return
    with tempfile.NamedTemporaryFile('wb', suffix='.json', delete=False) as f:
        f.write(_git_show(ctx['base'], 'pvp_data.json')); old = f.name
    try:
        r = subprocess.run([node, os.path.join(ROOT, '.claude/checks/data-ab.js'), old, os.path.join(ROOT, 'pvp_data.json'),
                            ','.join(sorted(chg)), ','.join(sorted(pchg))], capture_output=True, text=True, timeout=900, cwd=ROOT)
    finally:
        os.unlink(old)
    if r.returncode != 0:
        rep.stop('I5', '対戦の前後くらべがエラー', [r.stderr[-800:]]); return
    res = json.loads(r.stdout.strip().split('\n')[-1])
    if not res.get('total'):
        rep.stop('I5', '対戦の前後くらべが1戦も回らなかった（環境リストかデータの読み方の誤り）'); return
    if res['unexplained']:
        rep.stop('I5', f'変わったわざ・ポケモンと関係ないのに結果が変わった対戦 {len(res["unexplained"])}件（{res["total"]}戦中）',
                 res['unexplained'], fix=['rebuild'])
    else:
        rep.ok('I5', f'環境上位の総当たり{res["total"]}戦: 結果が変わった{res["changed"]}戦はすべて変わったわざ・ポケモンの対戦'
                     + ('（環境リストも入れ替わっているので、いまのリストで比較）' if meta_changed else ''))


def _node():
    for c in ('node', os.path.expanduser('~/.local/node/bin/node'), '/usr/local/bin/node', '/opt/homebrew/bin/node'):
        try:
            if subprocess.run([c, '-v'], capture_output=True, timeout=20).returncode == 0:
                return c
        except Exception:
            pass
    return None


# ---------------------------------------------------------------- I6 本物の画面
@guarded('I6', '本物の画面')
def i6_pages(rep, ctx):
    sys.path.insert(0, os.path.join(ROOT, '.claude', 'checks'))
    import run as checks_run
    if not os.path.exists(checks_run.CHROME):
        rep.stop('I6', '画面なしのブラウザが無く、ページを開けません（npx playwright install --only-shell chromium）'); return
    httpd, port = checks_run.serve()
    # ブラウザが読み込みを打ち切ったときの「Broken pipe」の記録は結果に関係ないので出さない
    httpd.handle_error = lambda *a: None
    bad, okn = [], 0
    try:
        for u in PAGES:
            dom, errs = _dump_with_errors(checks_run.CHROME, f'http://127.0.0.1:{port}{u}', 20000)
            body = re.sub(r'<script.*?</script>|<style.*?</style>|<noscript.*?</noscript>', '', dom, flags=re.S)
            t = html.unescape(re.sub(r'<[^>]+>', ' ', body))
            be = re.search(r'id="booterr"[^>]*>(.*?)</', dom, re.S)
            probs = [f'エラー: {e}' for e in errs]
            if be and be.group(1).strip():
                probs.append('起動エラー: ' + re.sub(r'\s+', ' ', be.group(1))[:120])
            for m in re.finditer(r'.{0,24}\b(NaN|undefined)\b.{0,24}', t):
                probs.append('表示に ' + m.group(1) + ': ' + re.sub(r'\s+', ' ', m.group(0)))
            if len(t.strip()) < 1200:
                probs.append(f'画面の文字がほとんど無い（{len(t.strip())}字）')
            if probs:
                bad.append(f'{u}: ' + ' ／ '.join(probs[:3]))
            else:
                okn += 1
    finally:
        httpd.shutdown()
    if bad:
        rep.stop('I6', f'ページの表示に問題（{len(bad)}ページ）', bad, fix=['rebuild'])
    else:
        rep.ok('I6', f'わざデータを使う{okn}ページを開き、プログラムのエラー・起動エラー・NaN・undefined・空の画面が0件')


def _dump_with_errors(chrome, url, budget_ms):
    """ページを画面なしで開き、表示された中身と「プログラムが止まったエラー」を返す。
    表示の文字だけでは、データのファイルが壊れて計算が動かない場面を見逃す（2026-12-02に点検の点検で発覚）ので、
    ブラウザのエラーの出口（コンソール）も読む"""
    import shutil
    prof = tempfile.mkdtemp(prefix='gonavi-insp-')
    try:
        head = [] if 'headless-shell' in chrome or 'headless_shell' in chrome else ['--headless=new']
        r = subprocess.run([chrome] + head + ['--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
                            f'--user-data-dir={prof}', '--enable-logging=stderr', '--v=0',
                            f'--virtual-time-budget={budget_ms}', '--dump-dom', url],
                           capture_output=True, text=True, timeout=120)
    finally:
        shutil.rmtree(prof, ignore_errors=True)
    errs = []
    for l in r.stderr.split('\n'):
        m = re.search(r'CONSOLE[^\]]*\]\s*"(Uncaught[^"]*|.*?Error[^"]*)",\s*source:\s*(\S+)\s*\((\d+)\)', l)
        if m and 'Service Worker' not in m.group(1) and 'serviceWorker' not in m.group(1):
            src = re.sub(r'^https?://[^/]+', '', m.group(2))
            errs.append(f'{m.group(1)[:140]}（{src} {m.group(3)}行目）')
    return r.stdout, errs[:5]


# ---------------------------------------------------------------- I7 答え合わせ
@guarded('I7', '答え合わせ')
def i7_checks(rep, ctx):
    sys.path.insert(0, os.path.join(ROOT, '.claude', 'checks'))
    import run as checks_run
    names = [n for n in checks_run.CHECKS if not (ctx['ci'] and n in LOCAL_ONLY_CHECKS) and n not in ('data-repair-a', 'data-repair-b')]
    r = subprocess.run([sys.executable, os.path.join(ROOT, '.claude/checks/run.py')] + names,
                       capture_output=True, text=True, timeout=1500, cwd=ROOT)
    lines = [l for l in r.stdout.split('\n') if l.startswith(('✔', '✖'))]
    # 不合格は、その下に続く理由の行（最大8行）も添える（GitHub 上だけで落ちたとき、記録から原因を追えるように・2026-12-08）
    ng, cur = [], None
    for l in r.stdout.split('\n'):
        if l.startswith('✖'):
            cur = [l]; ng.append(cur)
        elif l.startswith('✔'):
            cur = None
        elif cur is not None and l.strip() and len(cur) < 9:
            cur.append('    ' + l.strip()[:200])
    ng = ['\n'.join(x) for x in ng]
    if ng or r.returncode != 0:
        rep.stop('I7', f'答え合わせの不合格 {len(ng)}件（{len(lines)}件中）', ng or [r.stdout[-800:]], fix=['rebuild'])
    else:
        rep.ok('I7', f'答え合わせ{len(lines)}種類がすべて合格')


# ---------------------------------------------------------------- I8 確定わざ構成
@guarded('I8', '確定わざ構成の見直し')
def i8_answer(rep, ctx):
    chg = _changed_moves(ctx['pvp_old'], ctx['pvp']) if ctx['pvp_old'] else set()
    learn_add = ctx.get('learn_add')
    if learn_add is None:   # I8 だけで流したとき（--only I8）も、新しく覚えたわざを見落とさない
        Po = ctx['pvp_old'] or {'pokemon': {}}
        learn_add = {k for k, e in ctx['pvp']['pokemon'].items() if Po['pokemon'].get(k) and _learn(e) - _learn(Po['pokemon'][k])}
    # シーズンの期間中は、その日の差分に無くても、シーズンの表のわざ・ポケモンに当たる行を毎回見直す
    # （わざが変わった当日に情報元の推奨が追いついていなくても、翌日以降に拾うため）
    try:
        import importlib
        import season_moves as sm
        sm = importlib.reload(sm)
        days = (datetime.datetime.now(JST).date() - datetime.date.fromisoformat(sm.SEASON['start'])).days
        if 0 <= days <= SEASON_DAYS:
            chg = set(chg) | {c['id'] for c in sm.MOVE_CHANGES}
            learn_add = set(learn_add) | {x[1] for x in sm.NEW_LEARNS}
    except Exception:
        pass
    if not chg and not learn_add:
        rep.ok('I8', '性能の変わったわざ・新しく覚えたわざが無いので、確定わざ構成の見直しは不要'); return
    src = open(os.path.join(ROOT, 'pvp-tests/answer_key.js'), encoding='utf-8').read()
    ans = json.loads(src[src.index('{'):src.rindex('}') + 1])
    P = ctx['pvp']; nm = lambda i: (P['moves'].get(i) or {}).get('n', i)
    lgja = {'500': 'リトル', '1500': 'スーパー', '2500': 'ハイパー', '0': 'マスター'}
    cpf = {'500': 500, '1500': 1500, '2500': 2500, '0': 10000}
    diff, same, nor = [], 0, 0
    diff_rows = []   # (リーグ, 行のキー, 情報元の推奨) … 自動で合わせるときに使う
    keep, kept = set(_policy().get('answer_keep') or []), []
    for lg, rows in ans.items():
        try:
            rk = {r['speciesId']: r for r in json.loads(_fetch(
                f'https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/rankings/all/overall/rankings-{cpf[lg]}.json'))}
        except Exception as e:
            rep.warn('I8', f'{lgja.get(lg, lg)}の情報元の推奨が読めませんでした（{e}）'); continue
        for mid, mvs in rows.items():
            sh = mid.endswith('|s'); k = mid[:-2] if sh else mid
            if k not in P['pokemon']:
                continue
            if not (k in learn_add or any(m in chg for m in mvs)):
                continue
            r = rk.get(k + ('_shadow' if sh else ''))
            if not r:
                nor += 1; continue
            rec = r['moveset']
            if rec[0] == mvs[0] and set(rec[1:]) == set(mvs[1:]):
                same += 1; continue
            if f'{lg}:{mid}' in keep:   # タダシさんが決めた例外（auto_policy.json の answer_keep）は合わせない
                kept.append(f'{lgja.get(lg, lg)} {"シャドウ" if sh else ""}{P["pokemon"][k]["n"]}'); continue
            diff_rows.append((lg, mid, list(rec)))
            diff.append(f'{lgja.get(lg, lg)} {"シャドウ" if sh else ""}{P["pokemon"][k]["n"]}: いま {" / ".join(nm(m) for m in mvs)}'
                        f' → 情報元 {" / ".join(nm(m) for m in rec)}')
    if kept:
        rep.add('I8', '確認済み', f'情報元の推奨と違うが、タダシさんの決めた例外なので合わせない {len(kept)}件', kept)
    if diff:
        ctx['answer_diff'] = diff_rows
        rep.warn('I8', f'確定わざ構成で、情報元のいまの推奨と違うもの {len(diff)}件（pvp-tests/answer_key.js）', diff, fix=['answer'])
    else:
        rep.ok('I8', f'影響を受けた確定わざ構成{same + nor}件は、情報元の推奨と同じか推奨が無い')



# ---------------------------------------------------------------- I9 GBLのカップ
TYPE_JA_EN = {'ノーマル': 'NORMAL', 'ほのお': 'FIRE', 'みず': 'WATER', 'でんき': 'ELECTRIC', 'くさ': 'GRASS', 'こおり': 'ICE',
              'かくとう': 'FIGHTING', 'どく': 'POISON', 'じめん': 'GROUND', 'ひこう': 'FLYING', 'エスパー': 'PSYCHIC', 'むし': 'BUG',
              'いわ': 'ROCK', 'ゴースト': 'GHOST', 'ドラゴン': 'DRAGON', 'あく': 'DARK', 'はがね': 'STEEL', 'フェアリー': 'FAIRY'}


@guarded('I9', 'GBLのカップ')
def i9_cups(rep, ctx):
    """公式記事の日程（.github/gbl_cups.json・gbl_cups.py）で開催中のカップが、GBLツールの特殊カップの一覧
    （assets/meta_lists.js の CUP_LISTS）に入っているか。2026-12-08、今シーズンのカップが一覧に出ていなかったため。
    推測では埋めない: 名前を当てられないカップ・情報元のランキングがまだ無いカップは要確認で知らせる"""
    import gbl_cups
    path = os.path.join(ROOT, '.github', 'gbl_cups.json')
    if not os.path.exists(path):
        rep.warn('I9', 'GBLのカップの日程（.github/gbl_cups.json）がまだ無い（公式記事を読めていない）', fix=['cups']); return
    d = json.load(open(path, encoding='utf-8'))
    now = datetime.datetime.now(JST)
    today = (now - datetime.timedelta(hours=6)).strftime('%Y-%m-%d')
    m = re.search(r'^window\.CUP_LISTS = (.*);$', _read('assets/meta_lists.js').decode('utf-8'), re.M)
    cups = json.loads(m.group(1)) if m else []
    have = {c['slug']: c for c in cups}
    ends = [b for c in d.get('cups', {}).values() for a, b in c.get('periods', [])]
    if ends and max(ends) <= today:
        rep.warn('I9', f'シーズン「{d.get("season")}」の日程が終わっている（{max(ends)}）のに、次のシーズンの記事を読めていない',
                 [d.get('url', '')], fix=['cups']); return
    live, unknown = gbl_cups.active(d, now)
    problems = []
    for slug, (nm, a, b) in live.items():
        c = have.get(slug)
        if not c:
            problems.append(f'開催中（{a}〜{b}）の「{nm}」（{slug}）が特殊カップの一覧に無い（情報元のランキングがまだ無いか、呼び名が違う）')
            continue
        if not c.get('list'):
            problems.append(f'開催中の「{nm}」（{slug}）の環境上位が0匹')
            continue
        r = d['cups'].get(nm) or {}
        ok_t = {TYPE_JA_EN.get(t) for t in r.get('types', [])} - {None}
        ng_t = {TYPE_JA_EN.get(t) for t in r.get('ban_types', [])} - {None}
        if ok_t or ng_t:   # 参加条件のタイプに合わないポケモンが多い＝カップの当てまちがいの可能性
            bad = []
            for e in c['list']:
                ty = set((ctx['pvp']['pokemon'].get(e['k']) or {}).get('ty') or [])
                if (ok_t and not ty & ok_t) or (ng_t and ty & ng_t):
                    bad.append(e['n'])
            if len(bad) > len(c['list']) * 0.1:
                problems.append(f'「{nm}」（{slug}）の環境上位{len(c["list"])}匹のうち{len(bad)}匹が参加条件のタイプに合わない'
                                f'（当てまちがいの可能性）: ' + '、'.join(bad[:8]))
    for nm in unknown:
        problems.append(f'開催中の「{nm}」を環境リストのカップに当てられない（gbl_cups.py の CUP_SLUG_MANUAL に人が足す）')
    soon = (now + datetime.timedelta(days=14)).strftime('%Y-%m-%d')
    later = []
    for nm in d.get('unmapped', []):
        per = (d['cups'].get(nm) or {}).get('periods', [])
        if any(today < a <= soon for a, b in per):
            problems.append(f'2週間以内に始まる「{nm}」（{per[0][0]}〜）を環境リストのカップに当てられない（CUP_SLUG_MANUAL に人が足す）')
        elif any(b > today for a, b in per) or not per:
            later.append(nm)
    if problems:
        rep.warn('I9', f'GBLのカップで確かめるべきもの（{len(problems)}件）', problems, fix=['cups'])
    else:
        names = '、'.join(f'{v[0]}' for v in live.values()) or 'なし'
        rep.ok('I9', f'GBLのカップ: シーズン「{d.get("season")}」の開催中のカップ（{names}）は特殊カップの一覧に入っている')
    if later:
        rep.add('I9', '確認済み', f'まだ先のカップで、環境リストのカップに当てられない名前 {len(later)}件（始まる2週間前から要確認で知らせる）', later)


ALL = [i1_shape, i2_gm, i3_diff, i4_official, i5_ab, i6_pages, i7_checks, i8_answer, i9_cups]

POLICY = os.path.join(ROOT, '.github', 'auto_policy.json')
PIPELINE = [['build_data.py'], ['gym-attack/build_gym.py'], ['gym-defense/build_defense.py'], ['max-battle/build_max.py'],
            ['build_pvp_data.py'], ['build_mega_preview.py'], ['iv-checker/build_iv.py'], ['pvp-tests/build_meta_moves.py', '--no-report']]


def _policy():
    try:
        return json.load(open(POLICY, encoding='utf-8'))
    except Exception:
        return {}


def fix_rebuild(ctx):
    """全ツールのデータを、毎朝の自動更新と同じ順で作り直す（作り直し忘れ・情報元の遅れはゲーム内データ優先の段で直る）"""
    keep = open(os.path.join(ROOT, 'changes.md'), encoding='utf-8').read() if os.path.exists(os.path.join(ROOT, 'changes.md')) else None
    done = []
    try:
        for cmd in PIPELINE:
            r = subprocess.run([sys.executable] + [os.path.join(ROOT, cmd[0])] + cmd[1:], cwd=ROOT,
                               capture_output=True, text=True, timeout=900)
            if r.returncode != 0:
                return False, f'作り直しが {cmd[0]} で失敗: ' + (r.stderr or r.stdout)[-300:]
            done.append(cmd[0])
    finally:
        # 作り直しは changes.md を書き直すので、もとのお知らせ（公式ニュース・告知台帳の節など）を残し、
        # 作り直しで新しく出た行だけを後ろに足す（同じ行を二重にしない・新しく見つかったことは捨てない）
        cpath = os.path.join(ROOT, 'changes.md')
        if keep is not None:
            now = open(cpath, encoding='utf-8').read() if os.path.exists(cpath) else ''
            old = set(keep.splitlines())
            add = [l for l in now.splitlines() if l.strip() and l not in old]
            open(cpath, 'w', encoding='utf-8').write(keep + (('\n' + '\n'.join(add) + '\n') if add else ''))
    return True, '全ツールのデータを作り直した（' + '→'.join(os.path.basename(x) for x in done) + '）'


def fix_names(ctx):
    """日本語名の抜けを、本編の公式名から補う（name_fill.py）"""
    import name_fill
    got, miss = name_fill.main()
    if not got:
        return False, '日本語名の抜けを補えなかった' + (f'（{"、".join(miss[:5])}）' if miss else '')
    return True, '日本語名を補った: ' + '、'.join(got[:8])


def fix_season(ctx):
    """シーズンの表を公式記事から作り直す（season_auto.py）"""
    r = subprocess.run([sys.executable, os.path.join(ROOT, 'season_auto.py')], cwd=ROOT, capture_output=True, text=True, timeout=300)
    m = re.search(r'名前が当てられない(\d+)件', r.stdout)   # 「当てられない0件」の文字に反応しないよう件数で見る
    ok = r.returncode == 0 and bool(m) and m.group(1) == '0'
    return ok, ('シーズンの表を公式記事から作り直した: ' if ok else 'シーズンの表を作り直せなかった: ') + r.stdout.strip()[-300:]


def fix_answer(ctx):
    """確定わざ構成を情報元のいまの推奨に合わせる（.github/auto_policy.json の answer_key_align が true のときだけ）"""
    if not _policy().get('answer_key_align'):
        return False, None   # 決まりで自動では変えない（タダシさんが決める）
    rows = ctx.get('answer_diff') or []
    if not rows:
        return False, None
    path = os.path.join(ROOT, 'pvp-tests/answer_key.js')
    src = open(path, encoding='utf-8').read()
    i, j = src.index('{'), src.rindex('}') + 1
    ans = json.loads(src[i:j])
    for lg, mid, rec in rows:
        ans[lg][mid] = rec
    open(path, 'w', encoding='utf-8').write(src[:i] + json.dumps(ans, ensure_ascii=False, indent=1) + src[j:])
    r = subprocess.run([sys.executable, os.path.join(ROOT, 'pvp-tests/build_meta_moves.py'), '--no-report'], cwd=ROOT,
                       capture_output=True, text=True, timeout=300)
    if r.returncode != 0:
        return False, '確定わざ構成を書き替えたが、環境上位のわざ構成を作り直せなかった'
    return True, f'確定わざ構成{len(rows)}件を情報元のいまの推奨に合わせた'


def fix_cups(ctx):
    """GBLのカップの日程を公式記事から読み直し（gbl_cups.py）、特殊カップの一覧だけ作り直す（build_meta.py --cups-only）"""
    out = []
    for cmd in (['gbl_cups.py'], ['build_meta.py', '--cups-only']):
        r = subprocess.run([sys.executable, os.path.join(ROOT, cmd[0])] + cmd[1:], cwd=ROOT, capture_output=True, text=True, timeout=600)
        if r.returncode != 0:
            return False, f'{cmd[0]} が失敗: ' + (r.stdout + r.stderr).strip()[-300:]
        out.append(r.stdout.strip().split('\n')[0])
    return True, 'GBLのカップの日程を読み直し、特殊カップの一覧を作り直した（' + out[0] + '）'


# 直す順（名前・シーズンの表を先に直してから作り直す）
FIXERS = [('names', fix_names), ('season', fix_season), ('cups', fix_cups), ('answer', fix_answer), ('rebuild', fix_rebuild)]


def inspect(base, ci, only=None, quiet=False):
    h = data_hash()
    ctx = load_ctx(base); ctx['ci'] = ci
    rep = Report()
    if not quiet:
        print(f'データの自動点検: いまのデータ（指紋 {h}）を {base} とくらべます')
        if ctx['changed_files']:
            print('  変わったデータ: ' + '、'.join(ctx['changed_files']))
    for fn in ALL:
        if only and fn.code not in only:
            continue
        print(f'  {fn.code} {fn.title} …', end='', flush=True)
        fn(rep, ctx)
        mine = [x for x in rep.items if x['code'] == fn.code]
        lv = '止める' if any(x['level'] == '止める' for x in mine) else ('要確認' if any(x['level'] == '要確認' for x in mine) else '確認済み')
        print(f' {lv}（{ctx.get("times", {}).get(fn.code, 0)}秒）')
    return h, ctx, rep


def auto_fix(base, ci, only=None, rounds=3):
    """点検 → 直せるものを直す → 点検し直す を、直らなくなるまで（最大 rounds 回）繰り返す。
    同じ直し方は2回までしか試さない（効かない直しを繰り返さない）。直したことは全部記録に残す"""
    fixed, tried = [], {}
    for n in range(1, rounds + 1):
        print(f'\n── {n}回目の点検 ──')
        h, ctx, rep = inspect(base, ci, only)
        want, warn_only = [], set()
        for it in rep.items:
            if it['level'] == '確認済み':
                continue
            for f in it.get('fix') or []:
                if f not in want:
                    want.append(f)
                if it['level'] == '要確認':
                    warn_only.add(f)
        for it in rep.items:   # 止める項目の直し方は2回まで・要確認だけの直し方は1回まで（情報元の遅れは作り直しても直らないことがある）
            if it['level'] == '止める':
                warn_only -= set(it.get('fix') or [])
        todo = [(k, fn) for k, fn in FIXERS if k in want and tried.get(k, 0) < (1 if k in warn_only else 2)]
        if not todo or n == rounds:
            return h, ctx, rep, fixed
        print('  自動で直す: ' + '・'.join(k for k, _ in todo))
        for k, fn in todo:
            tried[k] = tried.get(k, 0) + 1
            try:
                ok, msg = fn(ctx)
            except Exception as e:
                ok, msg = False, f'{k} の直しがエラー（{type(e).__name__}: {e}）'
            if msg:
                print(('    ✔ ' if ok else '    ✖ ') + msg)
                fixed.append({'fix': k, 'ok': ok, 'msg': msg, 'round': n})
        if data_hash() == h:   # 直しを試してもデータが1文字も変わらない＝点検し直しても結果は同じなので打ち切る
            print('  直しを試したがデータは変わらなかったので、点検し直さずに終える')
            return h, ctx, rep, fixed
    return h, ctx, rep, fixed


# ---------------------------------------------------------------- 実行と記録
def write_reports(rep, ctx, h, fixed=()):
    now = datetime.datetime.now(JST).strftime('%Y-%m-%d %H:%M')
    status = 'stop' if rep.count('止める') else ('warn' if rep.count('要確認') else 'ok')
    j = {'time': now, 'base': ctx['base'], 'hash': h, 'status': status,
         'stop': rep.count('止める'), 'warn': rep.count('要確認'), 'items': rep.items,
         'diff': (ctx.get('diff_lines') or [])[:200], 'times': ctx.get('times', {}), 'fixed': list(fixed)}
    md = [f'### 🔍 データの自動点検（{now}）: ' + {'ok': '問題0件', 'warn': f'要確認 {j["warn"]}件',
                                                   'stop': f'止める {j["stop"]}件（公開していません）'}[status], '']
    if fixed:
        md += [f'- 🛠 自動で直した: {f["msg"]}' for f in fixed if f['ok']]
        md += [f'- ✖ 自動で直せなかった: {f["msg"]}' for f in fixed if not f['ok']]
    for it in rep.items:
        if it['level'] == '確認済み':
            continue
        md.append(f'- {"⛔" if it["level"] == "止める" else "⚠️"} {it["msg"]}')
        md += [f'  - {d}' for d in it['detail'][:8]]
        if len(it['detail']) > 8 or it['more']:
            md.append(f'  - …ほか{len(it["detail"]) - 8 + it["more"]}件')
    return j, '\n'.join(md) + '\n'


def main():
    args = sys.argv[1:]
    ci = '--ci' in args
    base = args[args.index('--base') + 1] if '--base' in args else None
    only = args[args.index('--only') + 1].split(',') if '--only' in args else None
    if not base:
        subprocess.run(['git', 'fetch', '-q', 'origin'], cwd=ROOT, capture_output=True, timeout=120)
        base = 'origin/main'
    if '--fix' in args:
        h, ctx, rep, fixed = auto_fix(base, ci, only)
    else:
        h, ctx, rep = inspect(base, ci, only)
        fixed = []
    j, md = write_reports(rep, ctx, h, fixed)
    print()
    if fixed:
        print('🛠 自動で直したこと')
        for f in fixed:
            print(('   ✔ ' if f['ok'] else '   ✖ ') + f['msg'])
        print()
    for it in rep.items:
        mark = {'止める': '⛔', '要確認': '⚠️', '確認済み': '✅'}[it['level']]
        print(f'{mark} {it["code"]} {it["msg"]}')
        for d in it['detail'][:12]:
            print(f'     - {d}')
        rest = len(it['detail']) - 12 + it['more']
        if rest > 0:
            print(f'     - …ほか{rest}件')
    if ci:
        json.dump(j, open(REPORT_JSON, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        open(REPORT_MD, 'w', encoding='utf-8').write(md)
    # 手元: 点検した指紋と結果を控える（見張り役が保存・公開・返事の終わりで見る）。
    # 一部だけ流した（--only）ときは控えない＝全部通さないと「点検済み」にならない
    if not only:
        os.makedirs(os.path.dirname(STATE), exist_ok=True)
        json.dump({'hash': h, 'status': j['status'], 'stop': j['stop'], 'warn': j['warn'], 'time': j['time'], 'base': base,
                   'warns': [it['msg'] for it in rep.items if it['level'] == '要確認'],
                   'fixed': [f['msg'] for f in fixed if f['ok']]},
                  open(STATE, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'\n結果: ' + {'ok': '問題0件', 'warn': f'要確認 {j["warn"]}件（止める項目は0件）', 'stop': f'止める {j["stop"]}件'}[j['status']]
          + (f'（自動で直した {sum(1 for f in fixed if f["ok"])}件）' if fixed else ''))
    sys.exit(1 if j['status'] == 'stop' else 0)


if __name__ == '__main__':
    main()
