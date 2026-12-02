# -*- coding: utf-8 -*-
"""シーズンのわざアップデートの受け皿（3か月ごとの大型調整）

新シーズンの切り替わりのたびに大型のわざ調整が来るので、公式発表の内容をこの1ファイルに
書き写しておき、提供元のデータが追いついたかどうかを突き合わせる。

    python3 season_moves.py     → いまのデータに入っているかを一覧で出す

build_pvp_data.py の最後からも呼ばれ、未反映の項目があれば changes.md に追記する
（毎朝のお知らせメールに出るので、反映された日にすぐ気づける）。

⚠ この表を見てデータを手で書き換えないこと。
  公式が数字で出すのは威力だけで、メーター（SPアタックの消費ゲージ・ノーマルアタックの
  獲得ゲージ）は「チャージされやすく／にくくなります」としか書かれない。威力だけ入れて
  ゲージを据え置くと、実在しない性能のわざになる（誤案内は取りこぼしより悪い）。
  提供元のデータが入るのを待ち、入ったらこのチェッカーで全項目の一致を確かめる。

次のシーズンでの使い方:
  1. 公式ニュースの「わざの変更」「覚えられるわざの変更」を読む
  2. SEASON / MOVE_CHANGES / NEW_LEARNS を丸ごと書き替える（前シーズンぶんは消してよい）
  3. python3 season_moves.py を流し、「旧」の値がいまのデータと全部一致することを確かめる
     （ここがずれるなら、わざIDの対応づけを間違えているか、もう反映済み）
  4. シーズン開始後にパイプラインを回し、全項目が ✅ になるのを確かめる
"""
import json
import sys

SEASON = {
    'name':  'うたた寝の途',
    'start': '2026-12-02',   # わざの変更は日本時間12/2 06:00から（GOバトルリーグのシーズン開始＝米国太平洋標準時12/1 13:00）
    # わざの変更が載っている公式ニュース。`python3 season_moves.py --article` で表との写し漏れを確かめる
    'url':   'https://pokemongo.com/ja/news/go-battle-league-daydream-destinations',
}

# ===== わざの性能変更 =====
# id     : 対戦データ（pvp_data）のわざID
# pve    : ジム・レイド側（godata）のわざID。ノーマルアタックは末尾が _FAST で別IDになる
# kind   : 'fast'（ノーマルアタック） / 'charged'（SPアタック）
# pvp    : トレーナーバトルの (旧威力, 新威力)。変更が無ければ None
# pvp_e  : トレーナーバトルのゲージ (旧, 新)。SPは消費量・ノーマルは1発でたまる量（どちらも正の数）
#          ⚠ 公式は「チャージされやすく／にくく」としか書かないので、シーズン開始後にゲーム内データへ
#            入った値を書き写す（2026-12-02: ゲーム内データ12/2 06:01の版と対戦データの情報元が全件一致）
# raid   : ジム・レイドの (旧威力, 新威力)。変更が無ければ None
# raid_e : ジム・レイドのゲージ (旧, 新)。2本=-50・3本=-33 のように離散なので公式の「本数」から確定できる
# meter  : 'easy'（チャージされやすくなる）/ 'hard'（されにくくなる）/ None（公式の向き。pvp_e と食い違えば ⚠）
# buff   : 能力変化の新しい値 (段階[攻,防], 対象, 発動確率)。数値が公式に書かれているものだけ
# note   : 補足
MOVE_CHANGES = [
    {'ja': 'いわおとし', 'id': 'ROCK_THROW', 'pve': 'ROCK_THROW_FAST', 'kind': 'fast',
     'pvp_e': (5, 4), 'meter': 'hard'},
    {'ja': 'サイコブレイク', 'id': 'PSYSTRIKE', 'pve': 'PSYSTRIKE', 'kind': 'charged',
     'pvp_e': (45, 50), 'meter': 'hard'},
    {'ja': 'いわなだれ', 'id': 'ROCK_SLIDE', 'pve': 'ROCK_SLIDE', 'kind': 'charged',
     'pvp': (75, 70), 'pvp_e': (45, 40), 'meter': 'easy'},
    {'ja': 'どろばくだん', 'id': 'MUD_BOMB', 'pve': 'MUD_BOMB', 'kind': 'charged',
     'pvp': (65, 75), 'pvp_e': (45, 50), 'meter': 'hard'},
    {'ja': 'ねっさのあらし', 'id': 'SANDSEAR_STORM', 'pve': 'SANDSEAR_STORM', 'kind': 'charged',
     'pvp': (60, 70)},
    {'ja': 'かみなりあらし', 'id': 'WILDBOLT_STORM', 'pve': 'WILDBOLT_STORM', 'kind': 'charged',
     'pvp': (60, 70)},
    {'ja': 'こがらしあらし', 'id': 'BLEAKWIND_STORM', 'pve': 'BLEAKWIND_STORM', 'kind': 'charged',
     'pvp': (60, 70)},
    {'ja': 'ねっぷう', 'id': 'HEAT_WAVE', 'pve': 'HEAT_WAVE', 'kind': 'charged',
     'pvp': (75, 85)},
    {'ja': 'ぶんまわす', 'id': 'BRUTAL_SWING', 'pve': 'BRUTAL_SWING', 'kind': 'charged',
     'pvp': (55, 60)},
    {'ja': 'あなをほる', 'id': 'DIG', 'pve': 'DIG', 'kind': 'charged',
     'pvp_e': (50, 45), 'meter': 'easy'},
    {'ja': 'トリプルアクセル', 'id': 'TRIPLE_AXEL', 'pve': 'TRIPLE_AXEL', 'kind': 'charged',
     'pvp_e': (45, 40), 'meter': 'easy'},
    {'ja': 'クロスチョップ', 'id': 'CROSS_CHOP', 'pve': 'CROSS_CHOP', 'kind': 'charged',
     'pvp': (55, 60)},
    {'ja': 'シンクロノイズ', 'id': 'SYNCHRONOISE', 'pve': 'SYNCHRONOISE', 'kind': 'charged',
     'pvp': (80, 65), 'pvp_e': (50, 35), 'meter': 'easy'},
]

# ===== 新しく覚えるようになるわざ =====
# (ポケモンの表示名, 対戦データのキー, ジム・レイド側のキー, わざID, ジム・レイド側のわざID)
# ジム・レイド側にそのフォルムが無いときは None
NEW_LEARNS = [
    # --- ノーマルアタック ---
    ('モココ',                'flaaffy',            'FLAAFFY',          'THUNDER_SHOCK',  'THUNDER_SHOCK_FAST'),
    ('シビビール',            'eelektrik',          'EELEKTRIK',        'VOLT_SWITCH',    'VOLT_SWITCH_FAST'),
    ('パルスワン',            'boltund',            'BOLTUND',          'VOLT_SWITCH',    'VOLT_SWITCH_FAST'),
    ('エレブー',              'electabuzz',         'ELECTABUZZ',       'KARATE_CHOP',    'KARATE_CHOP_FAST'),
    ('ウソッキー',            'sudowoodo',          'SUDOWOODO',        'LOW_KICK',       'LOW_KICK_FAST'),
    ('アバゴーラ',            'carracosta',         'CARRACOSTA',       'LOW_KICK',       'LOW_KICK_FAST'),
    ('カメール',              'wartortle',          'WARTORTLE',        'WATERFALL',      'WATERFALL_FAST'),
    # --- SPアタック ---
    ('シビビール',            'eelektrik',          'EELEKTRIK',        'LUNGE',          'LUNGE'),
    ('シビルドン',            'eelektross',         'EELEKTROSS',       'LUNGE',          'LUNGE'),
    ('エレブー',              'electabuzz',         'ELECTABUZZ',       'WILD_CHARGE',    'WILD_CHARGE'),
    ('アローラゴローニャ',    'golem_alolan',       'GOLEM_ALOLA',      'BRICK_BREAK',    'BRICK_BREAK'),
    ('ツンベアー',            'beartic',            'BEARTIC',          'BRICK_BREAK',    'BRICK_BREAK'),
    ('エレブー',              'electabuzz',         'ELECTABUZZ',       'CROSS_CHOP',     'CROSS_CHOP'),
    ('キョジオーン',          'garganacl',          'GARGANACL',        'DYNAMIC_PUNCH',  'DYNAMIC_PUNCH'),
    ('ムクホーク',            'staraptor',          'STARAPTOR',        'BLAZE_KICK',     'BLAZE_KICK'),
    ('ジジーロン',            'drampa',             'DRAMPA',           'HEAT_WAVE',      'HEAT_WAVE'),
    ('ピクシー',              'clefable',           'CLEFABLE',         'MYSTICAL_FIRE',  'MYSTICAL_FIRE'),
    ('パルスワン',            'boltund',            'BOLTUND',          'DIG',            'DIG'),
    ('アローラゴローン',      'graveler_alolan',    'GRAVELER_ALOLA',   'EARTH_POWER',    'EARTH_POWER'),
    ('レジアイス',            'regice',             'REGICE',           'ICE_BEAM',       'ICE_BEAM'),
    ('スターミー',            'starmie',            'STARMIE',          'TRIPLE_AXEL',    'TRIPLE_AXEL'),
    ('カラミンゴ',            'flamigo',            'FLAMIGO',          'TRIPLE_AXEL',    'TRIPLE_AXEL'),
    ('シシコ',                'litleo',             'LITLEO',           'SWIFT',          'SWIFT'),
    ('カエンジシ',            'pyroar',             'PYROAR',           'SWIFT',          'SWIFT'),
    ('シビルドン',            'eelektross',         'EELEKTROSS',       'PSYCHIC_FANGS',  'PSYCHIC_FANGS'),
    ('チゴラス',              'tyrunt',             'TYRUNT',           'PSYCHIC_FANGS',  'PSYCHIC_FANGS'),
    ('パルスワン',            'boltund',            'BOLTUND',          'PSYCHIC_FANGS',  'PSYCHIC_FANGS'),
    ('レジロック',            'regirock',           'REGIROCK',         'METEOR_BEAM',    'METEOR_BEAM'),
    ('アローラゴローン',      'graveler_alolan',    'GRAVELER_ALOLA',   'ROCK_SLIDE',     'ROCK_SLIDE'),
    ('アローラゴローニャ',    'golem_alolan',       'GOLEM_ALOLA',      'ROCK_SLIDE',     'ROCK_SLIDE'),
    ('アーマルド',            'armaldo',            'ARMALDO',          'ROCK_SLIDE',     'ROCK_SLIDE'),
    ('アバゴーラ',            'carracosta',         'CARRACOSTA',       'ROCK_SLIDE',     'ROCK_SLIDE'),
    ('シビビール',            'eelektrik',          'EELEKTRIK',        'AQUA_TAIL',      'AQUA_TAIL'),
    ('ハリテヤマ',            'hariyama',           'HARIYAMA',         'CHILLING_WATER', 'CHILLING_WATER'),
    ('ユキノオー',            'abomasnow',          'ABOMASNOW',        'CHILLING_WATER', 'CHILLING_WATER'),
    ('クレベース',            'avalugg',            'AVALUGG',          'CHILLING_WATER', 'CHILLING_WATER'),
    ('シロデスナ',            'palossand',          'PALOSSAND',        'CHILLING_WATER', 'CHILLING_WATER'),
    ('オムスター',            'omastar',            'OMASTAR',          'SCALD',          'SCALD'),
]

# ===== 公式記事から自動で作った表（season_auto.py・2026-12-02） =====
# 手の表と同じか新しいシーズンなら、自動の表を使う（手の写し漏れ・写しまちがいを起こさないため）。
# 同じ記事なら、手の表にしか無い補足（note・buff）を引き継ぐ。名前を当てられない行（unmapped）がある間は手の表のまま
UNMAPPED = []          # 公式記事のうち名前を当てられなかった行（人が確かめる）
UNMAPPED_KEYS = {'changes': set(), 'learns': set()}


def _use_auto():
    global SEASON, MOVE_CHANGES, NEW_LEARNS
    import os as _os
    p = _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '.github', 'season_auto.json')
    try:
        a = json.load(open(p, encoding='utf-8'))
    except Exception:
        return False
    if not a.get('start') or a['start'] < SEASON['start'] or not (a.get('move_changes') or a.get('new_learns')):
        return False
    # 名前を当てられない行（unmapped）があっても、当てられた行で新しいシーズンの表を使う
    # （前のシーズンの表で照合して黙って通るのを防ぐ）。当てられない行は I4 が「要確認」で知らせ、記事との照合からは外す
    UNMAPPED[:] = a.get('unmapped') or []
    UNMAPPED_KEYS.update({'changes': set(a.get('unmapped_changes') or []),
                          'learns': {tuple(x) for x in (a.get('unmapped_learns') or [])}})
    extra = {c['id']: {k: c[k] for k in ('note', 'buff', 'meter_raid', 'raid_e') if k in c} for c in MOVE_CHANGES} \
        if a.get('url') == SEASON.get('url') else {}
    SEASON = {'name': a['season'], 'start': a['start'], 'url': a['url']}
    MOVE_CHANGES = [{**{k: (tuple(v) if isinstance(v, list) else v) for k, v in c.items()}, **extra.get(c['id'], {})}
                    for c in a['move_changes']]
    NEW_LEARNS = [tuple(x) for x in a['new_learns']]
    return True


AUTO = _use_auto()

METER_JA = {'easy': 'メーター易化', 'hard': 'メーター難化'}


def _power_state(cur, old, new):
    """いまの威力が 新／旧／どちらでもない のどれかを返す"""
    if cur is None:
        return 'missing'
    if cur == new:
        return 'done'
    if cur == old:
        return 'todo'
    return 'odd'


def check(pvp_data, go_data):
    """(行の一覧, 未反映の数, 想定外の数, 確認できない数) を返す"""
    pm = dict(pvp_data.get('moves') or {})
    pm.update(pvp_data.get('plusMoves') or {})
    gm = go_data.get('moves') or {}
    pk = pvp_data.get('pokemon') or {}
    gk = go_data.get('pokemon') or {}
    lines, todo, odd, skip = [], 0, 0, 0

    lines.append(f'## わざの性能変更（{len(MOVE_CHANGES)}件）')
    for c in MOVE_CHANGES:
        marks, detail = [], []
        m = pm.get(c['id'])
        if c.get('pvp'):
            o, n = c['pvp']
            st = _power_state(None if m is None else m.get('p'), o, n)
            marks.append(st)
            detail.append(f'対戦の威力 {o}→{n}' + ('' if st == 'done' else f'（いま{m and m.get("p")}）'))
        if c.get('pvp_e'):
            o, n = c['pvp_e']
            key = 'eg' if c['kind'] == 'fast' else 'e'
            st = _power_state(None if m is None else m.get(key), o, n)
            marks.append(st)
            detail.append(f'対戦のゲージ {o}→{n}' + ('' if st == 'done' else f'（いま{m and m.get(key)}）'))
            if c.get('meter') and (n < o) != ((c['meter'] == 'easy') == (c['kind'] == 'charged')):
                marks.append('odd')   # 公式の向き（されやすく／にくく）と数値が逆
                detail.append('⚠ 公式の向きと数値が逆')
        if c.get('raid'):
            o, n = c['raid']
            g = gm.get(c['pve'])
            st = _power_state(None if g is None else g.get('p'), float(o), float(n))
            marks.append(st)
            detail.append(f'ジム・レイドの威力 {o}→{n}' + ('' if st == 'done' else f'（いま{g and g.get("p")}）'))
        if c.get('raid_e'):
            o, n = c['raid_e']
            g = gm.get(c['pve'])
            st = _power_state(None if g is None else g.get('e'), o, n)
            marks.append(st)
            detail.append(f'ジム・レイドのゲージ {o}→{n}' + ('' if st == 'done' else f'（いま{g and g.get("e")}）'))
        if c.get('buff'):
            bf, bt, bc = c['buff']
            now = (m.get('bf'), m.get('bt'), m.get('bc')) if m else None
            st = 'done' if now == (bf, bt, bc) else 'todo'
            marks.append(st)
            detail.append('能力変化' + ('' if st == 'done' else f'（いま{now}）'))
        if c.get('meter_pending') is not None and not c.get('pvp_e'):
            marks.append('todo')   # 始まったのに対戦のゲージがまだ旧値のまま（season_auto.py が控えと比べた）
            detail.append(f'対戦の{METER_JA[c["meter"]]}が未反映（ゲージ {c["meter_pending"]} のまま）')
        for key in ('meter', 'meter_raid'):
            if c.get(key) and not (key == 'meter' and (c.get('pvp_e') or c.get('meter_pending') is not None)):
                where = '対戦' if key == 'meter' else 'ジム・レイド'
                detail.append(f'{where}の{METER_JA[c[key]]}（公式が数値を出さないので確認できません）')
        if not marks:
            mark, note = '—', 'メーターだけの変更'
            skip += 1
        elif 'odd' in marks or 'missing' in marks:
            mark, note = '⚠', '想定外（わざIDの対応づけを確認してください）'
            odd += 1
        elif all(x == 'done' for x in marks):
            mark, note = '✅', '反映済み'
        else:
            mark, note = '⏳', '未反映'
            todo += 1
        lines.append(f'- {mark} {c["ja"]}: ' + ' / '.join(detail) + (f' … {note}' if mark in '⚠⏳' else ''))
        if c.get('note'):
            lines.append(f'    ※ {c["note"]}')

    lines.append('')
    lines.append(f'## 新しく覚えるわざ（{len(NEW_LEARNS)}件）')
    for ja, pkey, gkey, mid, gmid in NEW_LEARNS:
        got = []
        for key, src, move in ((pkey, pk, mid), (gkey, gk, gmid)):
            if key is None:
                got.append(None)
                continue
            e = src.get(key)
            if e is None:
                got.append('missing')
            else:
                have = set(e.get('q') or []) | set(e.get('c') or []) | set(e.get('eq') or []) | set(e.get('ec') or [])
                got.append('done' if move in have else 'todo')
        mname = (pm.get(mid) or {}).get('n', mid)
        if 'missing' in got:
            mark = '⚠'
            odd += 1
        elif all(x in (None, 'done') for x in got):
            mark = '✅'
        else:
            mark = '⏳'
            todo += 1
        where = []
        if got[0] and got[0] != 'done':
            where.append('対戦')
        if got[1] and got[1] != 'done':
            where.append('ジム・レイド')
        lines.append(f'- {mark} {ja}: {mname}' + (f'（{"・".join(where)}が未反映）' if where else ''))
    return lines, todo, odd, skip


def review_confirmed(pvp_data):
    """人が確定したわざ構成(pvp-tests/answer_key.js)のうち、今シーズンの影響を受ける行を返す。
    ①そのポケモンが今シーズン新しくわざを覚えた ②確定構成が性能の変わったわざを使っている。
    データを直しても**確定構成は自動では変わらない**ので、毎シーズン必ずこの一覧を人に見せる
    (2026-09-10タダシさん指示「新シーズンのわざアプデの反映漏れは絶対にないように」)"""
    import re
    try:
        src = open('pvp-tests/answer_key.js', encoding='utf-8').read()
        ans = json.loads(src[src.index('{'):src.rindex('}') + 1])
    except Exception:
        return []
    mv = pvp_data.get('moves') or {}
    pk = pvp_data.get('pokemon') or {}
    name = lambda i: (mv.get(i) or {}).get('n', i)
    chg = {c['id'] for c in MOVE_CHANGES if c.get('id')}
    learn = {}
    for t in NEW_LEARNS:
        learn.setdefault(t[1], []).append(t[3])
    lg_ja = {'1500': 'スーパー', '2500': 'ハイパー', '0': 'マスター'}
    out = []
    for lg, rows in ans.items():
        for mid, mvs in rows.items():
            k = mid[:-2] if mid.endswith('|s') else mid
            if k not in pk:
                continue
            news = [m for m in learn.get(k, []) if m not in mvs]
            used = [m for m in mvs if m in chg]
            if not news and not used:
                continue
            nm = ('シャドウ' if mid.endswith('|s') else '') + pk[k]['n']
            line = f'- {lg_ja.get(lg, lg)} {nm}: いま {" / ".join(name(m) for m in mvs)}'
            if news:
                line += f'｜新しく覚えた {"・".join(name(m) for m in news)}'
            if used:
                line += f'｜性能が変わった {"・".join(name(m) for m in used)}'
            out.append(line)
    return out


def report(pvp_data, go_data, write_changes=True):
    """突き合わせの結果を表示し、未反映があれば changes.md にも追記する"""
    lines, todo, odd, skip = check(pvp_data, go_data)
    total = len(MOVE_CHANGES) + len(NEW_LEARNS)
    head = (f'シーズン「{SEASON["name"]}」（{SEASON["start"]}開始）のわざアップデート: '
            f'{total - todo - odd - skip}/{total - skip}件が反映済み')
    if todo:
        head += f' / 未反映 {todo}件'
    if odd:
        head += f' / 想定外 {odd}件'
    if skip:
        head += f' / メーターだけの変更で確認できないもの {skip}件'
    print('\n' + head)
    print('\n'.join(lines))
    if write_changes and (todo or odd):
        try:
            with open('changes.md', 'a', encoding='utf-8') as f:
                f.write('\n\n### 🗓️ ' + head + '\n\n'
                        'シーズン開始前は未反映で正しい状態です。開始後も未反映が残る場合は、\n'
                        '提供元のデータがまだ追いついていません（`python3 season_moves.py` で内訳を見られます）。\n')
        except Exception:
            pass
    # 人が確定したわざ構成の見直し候補(データを直しても確定構成は変わらないので、毎シーズン必ず見せる)
    rv = review_confirmed(pvp_data)
    if rv:
        print(f'\n確定わざ構成の見直し候補（{len(rv)}件）')
        print('\n'.join(rv))
        if write_changes:
            try:
                with open('changes.md', 'a', encoding='utf-8') as f:
                    f.write(f'\n\n### 🔁 確定わざ構成の見直し候補（シーズン「{SEASON["name"]}」・{len(rv)}件）\n\n'
                            '人が確定した環境上位のわざ構成は、わざのデータが変わっても自動では変わりません。\n'
                            '新しく覚えたわざ・性能が変わったわざがある行を見直してください（answer_key.js）。\n\n'
                            + '\n'.join(rv) + '\n')
            except Exception:
                pass
    return todo, odd


def article_check(pvp_data):
    """公式ニュースの本文と表（MOVE_CHANGES・NEW_LEARNS）を全件突き合わせ、写し漏れ・写しまちがいを返す。
    2026-12-02、記事の最後の6件（ひやみず4匹・ねっとう・たきのぼり）を表に写し漏らしたため作った。
    表を書き替えたら必ず流す（記事は行ごとに「「わざ名」」→説明、「「ポケモン」が、◯◯「わざ」を覚えられる」の形）"""
    import html as _h
    import re
    import urllib.request
    req = urllib.request.Request(SEASON['url'], headers={'User-Agent': 'Mozilla/5.0'})
    s = urllib.request.urlopen(req, timeout=60).read().decode('utf-8')
    s = re.sub(r'<script.*?</script>|<style.*?</style>', '', s, flags=re.S)
    lines = [l.strip() for l in _h.unescape(re.sub(r'<[^>]+>', '\n', s)).split('\n') if l.strip()]
    i0, i1 = lines.index('わざの変更'), lines.index('覚えられるわざの変更')
    mv = pvp_data.get('moves') or {}
    name = lambda i: (mv.get(i) or {}).get('n', i)
    # わざの変更: 記事のわざ名と威力（旧→新）
    # 「トレーナーバトル：」「威力75」「→ 威力70」は別々の行に分かれて届くので、わざごとの段落をつないでから読む。
    # 「トレーナーバトル：」の後ろ（「レイドバトル：」の手前まで）の威力だけを読む。見出しが無い記事は全体から読む
    blk, cur = {}, None
    for l in lines[i0 + 1:i1]:
        m = re.fullmatch(r'「(.+?)」', l)
        if m:
            cur = m.group(1)
            blk[cur] = ''
        elif cur:
            blk[cur] += l
    art = {}
    for k, t in blk.items():
        if 'トレーナーバトル' in t:
            t = t.split('トレーナーバトル', 1)[1].split('レイドバトル', 1)[0]
        elif 'レイドバトル' in t:
            t = ''   # レイドの威力しか書いていない＝トレーナーバトルの威力は変わらない
        p = re.search(r'威力(\d+)\s*→\s*威力(\d+)', t)
        art[k] = (int(p.group(1)), int(p.group(2))) if p else None
    tab = {c['ja']: c.get('pvp') for c in MOVE_CHANGES}
    out = []
    for k, v in art.items():
        if k in UNMAPPED_KEYS['changes']:
            continue   # 名前を当てられない行は I4 が別に知らせる
        if k not in tab:
            out.append(f'わざの変更「{k}」が表に無い')
        elif v != tab[k]:
            out.append(f'わざの変更「{k}」の威力: 記事 {v} ／ 表 {tab[k]}')
    out += [f'表のわざ「{k}」が記事に無い' for k in tab if k not in art]
    # 覚えられるわざ: (ポケモン名, わざ名)。地方のすがたは「アローラ」を名前から外してくらべる
    norm = lambda n: re.sub(r'（.*?のすがた）|アローラ|ガラル|ヒスイ|パルデア', '', n).strip()
    al = set()
    for l in lines[i1 + 1:]:
        m = re.search(r'「(.+?)」\s*が、(?:ノーマルアタック|スペシャルアタック)「(.+?)」を覚えられる', l)
        if m:
            al.add((norm(m.group(1)), m.group(2)))
    tl = {(norm(ja), name(mid)) for ja, _, _, mid, _ in NEW_LEARNS}
    al -= {(norm(p), w) for p, w in UNMAPPED_KEYS['learns']}   # 名前を当てられない行は I4 が別に知らせる
    out += [f'覚えるわざ「{p}：{w}」が表に無い' for p, w in sorted(al - tl)]
    out += [f'表の「{p}：{w}」が記事に無い' for p, w in sorted(tl - al)]
    return out, len(art), len(al)


def main():
    pvp = json.load(open('pvp_data.json', encoding='utf-8'))
    go = json.load(open('godata.json', encoding='utf-8'))
    if '--article' in sys.argv:
        out, n1, n2 = article_check(pvp)
        print(f'公式記事 わざの変更{n1}件・覚えるわざ{n2}件 と表の突き合わせ: ' + ('食い違い0件' if not out else f'食い違い{len(out)}件'))
        print('\n'.join('- ' + x for x in out))
        sys.exit(1 if out else 0)
    todo, odd = report(pvp, go, write_changes=False)
    sys.exit(1 if odd else 0)


if __name__ == '__main__':
    main()
