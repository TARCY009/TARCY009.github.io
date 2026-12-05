# -*- coding: utf-8 -*-
"""日本語名の抜けを自動で補う（2026-12-02タダシさん指示「見つけたら自動で修正して自己完結」）

ゲーム内データの日本語の文字データに名前がまだ無い新しいわざ・ポケモンは、英語のIDのまま画面に出たり、
対戦データから抜け落ちたりする（2026-12-02「みずびたし」）。ポケモンGOのわざ名・ポケモン名は本編ゲームと同じ公式の名前なので、
本編の公式名をまとめた公開データベース（PokeAPI）から日本語名を取り、.github/auto_names.json に書く。
build_data.py（と、それを読む build_pvp_data.py）が手の表（JP_MOVE_FIX・GEN9_JA）より先に読み、手の表があればそちらが勝つ。
推測はしない: データベースに日本語名が無ければ補わず、「要確認」のまま残す。

    python3 name_fill.py            抜けている名前を探して補う（見つけた数を出す）
"""
import json, os, re, sys, urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, '.github', 'auto_names.json')


def load():
    try:
        return json.load(open(OUT, encoding='utf-8'))
    except Exception:
        return {'moves': {}, 'pokemon': {}}


def _get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'gonavi-data-check'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())


def _ja(names):
    d = {n['language']['name']: n['name'] for n in names}
    return d.get('ja-Hrkt') or d.get('ja')


def _ascii(s):
    return bool(re.fullmatch(r'[\x00-\x7f]+', str(s or '')))


def missing():
    """日本語名の抜け: (種類, ID) の一覧。対戦データで参照先が無いわざ・名前が英語のままのわざとポケモン"""
    P = json.load(open(os.path.join(ROOT, 'pvp_data.json'), encoding='utf-8'))
    G = json.load(open(os.path.join(ROOT, 'godata.json'), encoding='utf-8'))
    out = set()
    pm = dict(P['moves']); pm.update(P.get('plusMoves') or {})
    for v in P['pokemon'].values():
        for f in ('q', 'c', 'eq', 'ec'):
            for m in v.get(f, []):
                if m not in pm and m != 'STRUGGLE':
                    out.add(('move', m))
        if _ascii(v.get('n')):
            out.add(('pokemon', v['n']))
    for k, v in list(pm.items()) + list(G['moves'].items()):
        if _ascii(v.get('n')):
            out.add(('move', k))
    for k, v in G['pokemon'].items():
        if _ascii(v.get('n')):
            out.add(('pokemon', k))
    return sorted(out)


def slug(kind, key):
    """公開データベースのアドレスの名前。ポケモンはフォルム違い（メガ・地方のすがた・名前に空白や括弧）を引かない
    （種の名前を引くと元のポケモンの名前が返り、メガに元の名前を付けてしまうため＝推測で埋めない）。引けないときは None"""
    if kind == 'move':
        if key.endswith('_PLUS'):
            return None   # ＋わざは本編に無い。元わざの名前を付けると「＋」が消えて同じ名前になるので補わない
        return key.replace('_FAST', '').lower().replace('_', '-')
    k = key.strip().lower()
    return k if re.fullmatch(r'[a-z]+', k) else None


TYPE_JA = {'NORMAL': 'ノーマル', 'FIGHTING': 'かくとう', 'FLYING': 'ひこう', 'POISON': 'どく', 'GROUND': 'じめん',
           'ROCK': 'いわ', 'BUG': 'むし', 'GHOST': 'ゴースト', 'STEEL': 'はがね', 'FIRE': 'ほのお', 'WATER': 'みず',
           'GRASS': 'くさ', 'ELECTRIC': 'でんき', 'PSYCHIC': 'エスパー', 'ICE': 'こおり', 'DRAGON': 'ドラゴン',
           'DARK': 'あく', 'FAIRY': 'フェアリー'}


def type_split(key):
    """タイプごとに分かれる専用わざ（MULTI_ATTACK_FIRE・HIDDEN_POWER_ICE_FAST など）を (元のID, タイプ) に分ける。
    ゲーム内データはタイプの数だけ別のわざにするが、本編のデータベースには元のわざ1つしか無いので、
    元のわざの日本語名に「（タイプ）」を付ける（めざめるパワーの表示と同じ形・2026-12-05 マルチアタック）。当てはまらなければ None"""
    k = key[:-5] if key.endswith('_FAST') else key
    for t in TYPE_JA:
        if k.endswith('_' + t) and len(k) > len(t) + 1:
            return k[:-len(t) - 1], t
    return None


def _lookup(kind, key):
    try:
        d = _get(f'https://pokeapi.co/api/v2/{"move" if kind == "move" else "pokemon-species"}/{slug(kind, key)}')
        return _ja(d.get('names') or [])
    except Exception:
        return None


def main():
    have = load()
    want = missing()
    got, miss = [], []
    for kind, key in want:
        if not slug(kind, key):
            miss.append(f'{kind} {key}（フォルム違い・＋わざは補わない）'); continue
        ja = _lookup(kind, key)
        if not ja and kind == 'move' and type_split(key):
            # タイプ別のわざ: 元のわざの名前で引き直し、「（タイプ）」を付ける。IDはそのまま（_FAST を足し引きしない）
            base, t = type_split(key)
            bja = _lookup('move', base)
            if bja:
                have['moves'][key] = f'{bja}（{TYPE_JA[t]}）'
                got.append(f'{key} → {have["moves"][key]}'); continue
        if not ja:
            miss.append(f'{kind} {key}'); continue
        if kind == 'move':
            base = key.replace('_FAST', '')
            have['moves'][base] = ja
            have['moves'][base + '_FAST'] = ja
        else:
            have['pokemon'][key.upper().replace('-', '_')] = ja
            have['pokemon'][key.upper().replace('_', '').replace('-', '')] = ja
        got.append(f'{key} → {ja}')
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(have, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)
    print(f'日本語名の抜け {len(want)}件: 補った {len(got)}件・補えなかった {len(miss)}件')
    for x in got:
        print('  補った', x)
    for x in miss:
        print('  補えなかった', x)
    return got, miss


if __name__ == '__main__':
    main()
