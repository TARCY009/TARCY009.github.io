#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GOバトルリーグ対面シミュレート用 データ生成スクリプト
- PvPoke gamemaster から対戦用の技データ(威力/ゲージ/ターン数/能力変化)と技構成を取得
- PokeMiners Game Master + i18n から日本語名・CPM(レベル補正)・タイプ相性を取得
- 日本語名の変換表は build_data.py のものをそのまま再利用(重複管理しない)

実行: python3 build_pvp_data.py
出力: pvp_data.json / pvp_data.js (window.PVP_DATA)
"""
import json, re, math
import gm_source
import verified    # 実機で確かめた値（いちばん優先）
import source_check   # 取り寄せ先どうしの食い違い
from build_data import (SRC, fetch, TYPE_JA, REGION, FORM_JA, OVERRIDE,
                        DEFAULT_FORM, GEN9_JA, JP_MOVE_FIX, MEGA_PLUS_MOVES, MEGA_PLUS_JA)
from mega_plus_info import MEGA_PLUS_INFO, MEGA_PLUS_PVP_BUFF, plus_id, info_ids
import news_auto   # 公式ニュースから読み取った実装の告知（2026-10-30タダシさん指示）

# PvPoke速度に含まれるが対戦ツールでは扱わない特殊ID
SKIP_SPECIES_SUFFIX = ('_shadow',)          # シャドウは基本形にフラグで持つ
SKIP_MOVES = {'STRUGGLE', 'HIDDEN_POWER_NORMAL'}   # わるあがき(自動発動) / タイプ不定めざパ(実在しない)
# ===== メガシンカの追加SPアタック「＋わざ」(2026-08-31実装) =====
# メガシンカ中だけ使える3本目のSPアタック。GBLでも使える。
# ⚠ 通常の moves には入れない(別枠 plusMoves として出す)。/gbl/ のわざ欄は D.moves を全部なめて
#   「その他のわざ（本来おぼえない）」を作るので、moves に入れると13本がそこに並んでしまう。
#   GBLシミュレーターの3本目対応は未着手なので、その時が来るまで混ぜない。
#   ポケモン側は cp フィールド(1本)に持つ。既存の c / ec は一切触らない
SKIP_MOVES |= set(MEGA_PLUS_MOVES) | info_ids()   # 表(mega_plus_info.py)の＋わざも別枠
# 情報元の数値が変わっていないかの見張り(タダシさんが実データと突き合わせて確定させた値・2026-09-01)
MEGA_PLUS_PVP_CHECK = {
    'DYNAMIC_PUNCH_PLUS': (130, -80), 'FUTURE_SIGHT_PLUS':  (130, -80),
    'VOLT_TACKLE_PLUS':   (65,  -35), 'ZAP_CANNON_PLUS':    (70,  -45),
    'ACID_SPRAY_PLUS':    (20,  -40), 'LIQUIDATION_PLUS':   (55,  -40),
    'OUTRAGE_PLUS':       (80,  -50), 'DRILL_PECK_PLUS':    (60,  -35),
    'SEED_BOMB_PLUS':     (60,  -40), 'MYSTICAL_FIRE_PLUS': (50,  -40),
    'SURF_PLUS':          (55,  -35), 'BRICK_BREAK_PLUS':   (40,  -35),
    'PSYBEAM_PLUS':       (60,  -45),
    # 2026-09-04追加分(公式発表は威力だけ・消費ゲージは未発表)。ゲージ None＝威力だけ突き合わせる。
    # ⚠ 対戦データはゲージが分からないうちは手で入れない(威力だけ入れると実在しない性能になる)。
    #   情報元に入った時点で自動収録され、威力が公式と違えば警告が出る
    'DARK_PULSE_PLUS':    (60,  None),   # あくのはどう＋(メガヘルガー)
    'FELL_STINGER_PLUS':  (40,  None),   # とどめばり＋(メガスピアー・こうげき+1)
    'BRAVE_BIRD_PLUS':    (70,  -40),    # ブレイブバード＋(メガムクホーク・自分のぼうぎょ-3確定・消費40＝2026-09-16タダシさん確定)
}
# 提供元にまだ無い＋わざの手動定義(2026-09-16タダシさん指示)。**提供元に入ったらそちらを優先**し、上の見張りで数値を突き合わせる。
# 消費ゲージ(e)は正の数で持つ(通常のわざと同じ形)。ゲージが未確定のわざはここに入れない(実在しない性能になる)
MEGA_PLUS_PVP_MANUAL = {
    'BRAVE_BIRD_PLUS': {'t': 'FLYING', 'p': 70, 'e': 40, 'bf': [0, -3], 'bt': 'self', 'bc': 1.0},   # ブレイブバード＋(メガムクホーク)
}

# PvPoke固有ID・i18n未収録の技の日本語名(GM側と表記が違うものはID照合で解決するのでここは最小限)
JP_MOVE_FIX_PVP = {
    'DIVE': 'ダイビング', 'GLAIVE_RUSH': 'きょけんとつげき', 'PLASMA_FISTS': 'プラズマフィスト',
    'SNIPE_SHOT': 'ねらいうち', 'SPRINGTIDE_STORM': 'はるのあらし',
    'TECHNO_BLAST_DOUSE': 'テクノバスター（アクア）',
    # ギルガルド(シールドフォルム)専用のチャージ仕様技
    'AEGISLASH_CHARGE_AIR_SLASH': 'エアスラッシュ（独自性能）',
    'AEGISLASH_CHARGE_PSYCHO_CUT': 'サイコカッター（独自性能）',
}
# PvPoke固有IDでGMフォルムキーに機械照合できないポケモンの日本語名
# 提供元がまだ「未実装(released=false)」扱いのままだが、ゲームには実装済みのポケモン。
# rが0だと各ツールの候補から外れる(KEYSのフィルタ)ので、実装済みとして出す。
# 提供元が追いついたら消してよい
# 交換できる幻。これ以外の幻は交換不可=最低個体値10(2026-08-23タダシさん確認: デオキシス・ダークライ・ゲノセクトも交換不可)
TRADEABLE_MYTH = {'meltan', 'melmetal'}
# 幻ではないが交換できないポケモン
UNTRADEABLE_EXTRA = {'zygarde', 'mewtwo_armored'}   # アーマードミュウツーは交換できない(2026-10-03タダシさん指摘)
# PLの下限(その未満の個体がゲーム内に存在しない)。2026-08-23タダシさん確認:
#   スペシャルリサーチ産=PL15 / レイド産のみ=PL20 / ジガルデ(セル)=PL20。
#   交換不可のポケモン(幻+ジガルデ)は既定でPL15。レイドでしか配られていないものだけ20
LEVEL_FLOOR_DEFAULT = 15          # 交換不可ポケモンの既定(スペシャルリサーチ産)
LEVEL_FLOOR = {'zygarde': 20, 'deoxys': 20, 'darkrai': 20, 'mewtwo_armored': 20}   # レイドでしか手に入らない(ゲノセクトはタスク産があるので15)
# シャドウのときだけ別の下限を持つもの(ivfs)。シャドウダークライはワイルドエリアのシャドウレイド産で最低個体値6
# (2026-09-15テスター#22・タダシさん指示)。通常のダークライは従来どおり10
SHADOW_IV_FLOOR = {'darkrai': 6}
MANUAL_RELEASED = {'cramorant',        # ウッウ(2026-08-18実装)
                   'staraptor_mega',   # メガムクホーク(2026-09-19スーパーメガレイド・デイ・タダシさん指示で先行)
                   'sliggoo_hisuian', 'goodra_hisuian'}   # ヒスイヌメイル・ヒスイヌメルゴン(2026-11-06ワイルドエリア2026：仙台・東北で初登場)
# 情報元にまだ載っていないメガを手で足す: speciesId: (名前, 攻, 防, HP, [タイプ], 元のspeciesId)。わざは元のポケモンを引き継ぐ。
# 情報元に入ったらそちらを優先する(キーが既にあれば何もしない)。build_data.py の MANUAL_MEGA と同じ数値にする
MANUAL_MEGA_PVP = {
    'clefable_mega': ('メガピクシー', 253, 205, 216, ['FAIRY', 'FLYING'], 'clefable'),   # 2026-11-28初登場(タダシさん指示で先行)
}
# 告知された新メガの自動先行収録（mega_auto.py・原作の種族値の換算値）。手の表（上の MANUAL_MEGA_PVP）が優先
try:
    import mega_auto
    MANUAL_MEGA_PVP = {**mega_auto.pvp_table(), **MANUAL_MEGA_PVP}
except Exception as _e:
    print('警告: 新メガの自動先行収録を読めません →', _e)
MANUAL_RELEASED = set(MANUAL_RELEASED) | set(MANUAL_MEGA_PVP)   # 先行収録のメガは実装済み扱い（情報元に未実装として入っても印を落とさない）
# 情報元がシャドウ実装に追随していないぶんを手動で補う(タダシさん指示で先行反映)。
# 提供元に `<key>_shadow` が入れば自動でも拾われるので、重複しても害はない(集合に足すだけ)
MANUAL_SHADOW = {   # 2026-09-08 実装確定
    'zekrom',
    'fomantis', 'lurantis',      # カリキリ・ラランテス
    'sandygast', 'palossand',    # スナバァ・シロデスナ
    'wimpod', 'golisopod',       # コソクムシ・グソクムシャ
}
# 未実装(r=0)のポケモンも2026-09-04から検索で選べる(タダシさん指示)。ただし次は「ポケモン」ではないので隠す(h=1)
# 情報元が本体キー(toxtricity)にしか新わざを足さなかったフォルム違いへ、通常枠のわざを手で補う。
# 2026-09シーズン: ストリンダー(ハイ/ロー)のスピードスター(公式は両フォルムとも習得)。情報元が足したら重複しない
# 特別わざの印を外す（2026-11-12タダシさん指示・build_data.py の NOT_ELITE と同じ顔ぶれ・キーは小文字）:
# 忘れさせられない専用わざ（ムゲンダイナのダイマックスほう）は特別枠(ec)から通常枠(c)へ移し「＊」を付けない
NOT_ELITE = {
    'eternatus': ['DYNAMAX_CANNON'],
}

MANUAL_LEARN = {
    'toxtricity_amped':   {'c': ['SWIFT']},
    'toxtricity_low_key': {'c': ['SWIFT']},
    # ゾロアーク: ふいうち(コミュニティデイ2026-10の特別わざ・特別枠 eq)。ゾロアは覚えない。ヒスイゾロアーク(zoroark_hisuian)は対象外
    'zoroark':            {'eq': ['SUCKER_PUNCH']},
}
HIDDEN_FORMS = {'aegislash_blade', 'mimikyu_busted', 'cramorant_gulping', 'cramorant_gorging', 'morpeko_hangry'}

# タイプの並びが情報元とゲーム内公開データで逆になっているものを、ゲーム内の並びにそろえる。
# 並びは表示だけの話だが、ツールごとに違うと気になる人がいるので合わせる（2026-09-20タダシさん指示）。
# 値はゲーム内公開データ(GAME_MASTER)の type / type2 の順。情報元が直したら消してよい
TYPE_ORDER_FIX = {
    'voltorb_hisuian': ['ELECTRIC', 'GRASS'],   # ゲーム内: でんき・くさ（情報元は くさ・でんき）
    'groudon_primal':  ['GROUND', 'FIRE'],      # ゲンシグラードン。ゲーム内: じめん・ほのお（情報元は ほのお・じめん）
}

SPECIES_JA_FIX = {
    'pikachu_5th_anniversary': 'ピカチュウ（5しゅうねん）',
    'pikachu_flying': 'ピカチュウ（そらとぶ）',       # すがたは括弧に書く（2026-09-20タダシさん指示・レイド側の表記と同じ）
    'pikachu_libre': 'ピカチュウ（マスクド）',
    'pikachu_shaymin': 'ピカチュウ（シェイミスカーフ）',
    'tauros_aqua': 'パルデアケンタロス（アクア種）',
    'tauros_blaze': 'パルデアケンタロス（ブレイズ種）',
    'tauros_combat': 'パルデアケンタロス（コンバット種）',
    'mewtwo_armored': 'アーマードミュウツー',
    'zygarde_10': 'ジガルデ（10%）',
    'minior_core': 'メテノ（コア）', 'minior_meteor': 'メテノ（りゅうせい）',
    'basculegion_female': 'イダイトウ（メス）', 'basculegion_male': 'イダイトウ（オス）',
    'wo_chien': 'チオンジェン', 'chien_pao': 'パオジアン',
    'ting_lu': 'ディンルー', 'chi_yu': 'イーユイ',
}

def main():
    gm = gm_source.load()   # build_data.py と同じ置き場(gm_source.py)
    ja = fetch(SRC['ja'])['data']
    ja_map = {ja[i]: ja[i+1] for i in range(0, len(ja)-1, 2)}
    pvp = fetch(SRC['pvp'])

    # ---- Game Master: 図鑑番号・技番号(日本語名の索引)・CPM ----
    dex, move_no = {}, {}
    gm_keys = {}   # GMのフォルムキー → (pokemonId, form)
    for e in gm:
        tid = e['templateId']
        m = re.match(r'^V(\d{4})_POKEMON_', tid)
        if m and 'pokemonSettings' in e.get('data', {}):
            ps = e['data']['pokemonSettings']
            pid = ps.get('pokemonId')
            if pid and pid not in dex: dex[pid] = m.group(1)
            if pid: gm_keys[ps.get('form') or pid] = (pid, ps.get('form') or '')
        m2 = re.match(r'^V(\d{4})_MOVE_([A-Z0-9_]+)$', tid)
        if m2 and 'moveSettings' in e.get('data', {}):
            raw = e['data']['moveSettings'].get('movementId', '')
            mid = raw if isinstance(raw, str) else m2.group(2)
            move_no[mid] = m2.group(1)
    cpm = {}
    for e in gm:
        if e['templateId'] == 'PLAYER_LEVEL_SETTINGS':
            for i, v in enumerate(e['data']['playerLevel']['cpMultiplier'], 1):
                cpm[str(i)] = v
    for l in [x/2 for x in range(3, 160, 2)]:
        lo, hi = int(l), int(l)+1
        if str(hi) in cpm and str(l) not in cpm:
            cpm[str(l)] = math.sqrt((cpm[str(lo)]**2 + cpm[str(hi)]**2) / 2)
    chart = {}
    for e in gm:
        d = e.get('data', {})
        if 'typeEffective' in d:
            chart[d['typeEffective']['attackType'].replace('POKEMON_TYPE_', '')] = d['typeEffective']['attackScalar']

    gm_keys_nound = {k.replace('_', ''): k for k in gm_keys}
    pname = lambda pid: ja_map.get(f'pokemon_name_{dex.get(pid, "????")}') or GEN9_JA.get(pid) or pid

    # build_data.py の display_name と同じ規則(main内関数のため再掲)
    def display_name(pid, form):
        base = pname(pid)
        if not form or form == pid: return base
        if form in OVERRIDE: return OVERRIDE[form]
        fpart = form[len(pid)+1:] if form.startswith(pid+'_') else form
        for en, jp in REGION.items():
            if fpart == en: return jp+base
            if fpart.startswith(en+'_'):
                rest = fpart[len(en)+1:]
                suf = FORM_JA.get(rest, TYPE_JA.get(rest))
                if suf is None: return jp+base+f'（{rest}）'
                return jp+base+(f'（{suf}）' if suf else '')
        suf = FORM_JA.get(fpart, TYPE_JA.get(fpart))
        if suf is None: return base+f'（{fpart}）'
        return base+(f'（{suf}）' if suf else '')

    # ---- 技: PvPoke(対戦用数値) + 日本語名 ----
    move_no_nound = {k.replace('_', ''): v for k, v in move_no.items()}   # FUTURE_SIGHT⇔FUTURESIGHT等の表記ゆれ吸収
    moves, warn_mv = {}, []
    for mv in pvp['moves']:
        mid = mv['moveId']
        if mid in SKIP_MOVES: continue
        no = move_no.get(mid) or move_no.get(mid + '_FAST') or move_no_nound.get(mid.replace('_', ''))  # 通常技はGM側が_FAST付き
        nm = JP_MOVE_FIX_PVP.get(mid) or JP_MOVE_FIX.get(mid) or JP_MOVE_FIX.get(mid.replace('_', '')) \
             or ja_map.get(f'move_name_{no}')
        if nm is None and mid.startswith('HIDDEN_POWER_'):
            nm = 'めざめるパワー（' + TYPE_JA.get(mid.replace('HIDDEN_POWER_', ''), '?') + '）'
        if nm is None:
            # 日本語名が無い技はゲーム未実装の作業用データ(「◯◯+」等)なので収録しない
            # (収録すると /gbl/ の「その他のわざ」欄に英語名のまま並んでしまう)
            warn_mv.append(mid); continue
        nm = re.sub(r'\++$', lambda m: '＋' * len(m.group()), nm)   # 最後の「+」は全角に(2026-10-14タダシさん指示)
        entry = {'n': nm, 't': mv['type'].upper(), 'p': mv['power']}
        if mv.get('energyGain'):                 # 通常技: ゲージ増加とターン数
            entry['eg'] = mv['energyGain']
            entry['tn'] = mv.get('turns', 1)
        if mv.get('energy'):                     # ゲージ技: 消費エネルギー
            entry['e'] = mv['energy']
        for k_src, k_dst in (('buffs','bf'), ('buffTarget','bt'), ('buffApplyChance','bc'),
                             ('buffsSelf','bs'), ('buffsOpponent','bo')):
            if k_src in mv:
                v = mv[k_src]
                entry[k_dst] = float(v) if k_src == 'buffApplyChance' else v
        moves[mid] = entry

    # ---- メガの追加SPアタック「＋わざ」(別枠) ----
    # 数値は情報元(対戦データ)にそのまま入っているので、こちらで手打ちせずそのまま採る。
    # 確定値と食い違ったら警告を出す(情報元が調整されたら気づけるように)
    plus_moves = {}
    src_mv = {m['moveId']: m for m in pvp['moves']}
    # 情報元(対戦データ)にまだ無い＋わざは、ゲーム内データの本物の値で補う(2026-11-08・gm_source.normalize が名前を「元わざ_PLUS」にそろえてある)
    for e in gm:
        cm = (e.get('data') or {}).get('combatMove')
        if not cm or not cm.get('_megaPlus') or cm['uniqueId'] in src_mv: continue
        b = cm.get('buffs') or {}
        mv = {'moveId': cm['uniqueId'], 'type': cm['type'].replace('POKEMON_TYPE_', '').lower(),
              'power': int(cm.get('power') or 0), 'energy': abs(int(cm.get('energyDelta') or 0))}
        if any(k.startswith('attacker') for k in b):
            mv['buffs'] = [b.get('attackerAttackStatStageChange', 0), b.get('attackerDefenseStatStageChange', 0)]; mv['buffTarget'] = 'self'
        elif any(k.startswith('target') for k in b):
            mv['buffs'] = [b.get('targetAttackStatStageChange', 0), b.get('targetDefenseStatStageChange', 0)]; mv['buffTarget'] = 'opponent'
        if 'buffs' in mv: mv['buffApplyChance'] = str(b.get('buffActivationChance', 1))
        src_mv[cm['uniqueId']] = mv
        print('＋わざの対戦の値をゲーム内データから補う →', cm['uniqueId'], mv['power'], mv['energy'])
    for mid in MEGA_PLUS_MOVES:
        mv = src_mv.get(mid)
        if not mv:
            man = MEGA_PLUS_PVP_MANUAL.get(mid)
            if man:
                plus_moves[mid] = {'n': MEGA_PLUS_JA[mid], **man}
                print('手動定義の＋わざを収録(提供元に入るまで) →', mid); continue
            print('警告: 対戦データに＋わざがありません →', mid); continue
        e = {'n': MEGA_PLUS_JA[mid], 't': mv['type'].upper(), 'p': mv['power'], 'e': mv['energy']}
        for k_src, k_dst in (('buffs','bf'), ('buffTarget','bt'), ('buffApplyChance','bc')):
            if k_src in mv:
                e[k_dst] = float(mv[k_src]) if k_src == 'buffApplyChance' else mv[k_src]
        want = MEGA_PLUS_PVP_CHECK.get(mid)
        if want and (mv['power'] != want[0] or (want[1] is not None and -abs(mv['energy']) != want[1])):
            print(f'警告: ＋わざの対戦数値が確定値と違います → {mid} '
                  f'情報元{mv["power"]}/{mv["energy"]} 確定値{want[0]}/{want[1]}')
        plus_moves[mid] = e

    # 表(mega_plus_info.py)の＋わざ: 情報元に入っていればその値(確定)、無ければ表の威力と消費が両方そろったときだけ。
    # 威力だけのときは入れない(消費が分からないと実在しない性能になる)。図鑑は build_mega_preview.py が名前・威力だけでも出す
    info_link, info_notes = {}, []
    try: _old_plus = json.load(open('pvp_data.json', encoding='utf-8')).get('plusMoves', {})
    except Exception: _old_plus = None
    for mk, (base, _raid, pp, pe, _src) in MEGA_PLUS_INFO.items():
        mid = plus_id(base)
        if mid in plus_moves or mid in MEGA_PLUS_MOVES or base not in moves: continue
        mv = src_mv.get(mid)
        if mv:
            e = {'n': moves[base]['n'] + '＋', 't': mv['type'].upper(), 'p': mv['power'], 'e': mv['energy']}
            for k_src, k_dst in (('buffs','bf'), ('buffTarget','bt'), ('buffApplyChance','bc')):
                if k_src in mv:
                    e[k_dst] = float(mv[k_src]) if k_src == 'buffApplyChance' else mv[k_src]
            note = f'{mk} の {mid}: 対戦データの情報元に入り確定値に切り替え（威力{mv["power"]}・消費{mv["energy"]}）'
            if (pp is not None and mv['power'] != pp) or (pe is not None and abs(mv['energy']) != pe):
                note += f' ⚠ 表の発表値（威力{pp}・消費{pe}）と違う'
            bfx = MEGA_PLUS_PVP_BUFF.get(mid)
            if bfx and (list(mv.get('buffs') or []) != bfx['bf'] or (mv.get('buffTarget') or 'self') != bfx['bt']
                        or (bfx['bc'] is not None and float(mv.get('buffApplyChance', 1)) != bfx['bc'])):
                note += f' ⚠ 能力変化が発表と違う（情報元 {mv.get("buffs")}・{mv.get("buffTarget")}・{mv.get("buffApplyChance")}）'
            if _old_plus is None or {k: v for k, v in _old_plus.get(mid, {}).items() if k != 'n'} != {k: v for k, v in e.items() if k != 'n'}:
                info_notes.append(note)   # 前回と値が変わった日だけ知らせる
            print('表の＋わざを情報元の確定値で収録 →', mid)
        elif pp is not None and pe is not None:
            e = {'n': moves[base]['n'] + '＋', 't': moves[base]['t'], 'p': pp, 'e': pe}
            bfx = MEGA_PLUS_PVP_BUFF.get(mid)   # 発表の能力変化（確率が分かっているときだけ・計算に確率が要るため）
            if bfx and bfx['bc'] is not None: e.update({'bf': bfx['bf'], 'bt': bfx['bt'], 'bc': float(bfx['bc'])})
            print('表の＋わざを表の数値で収録(情報元に入るまで) →', mid)
        else:
            continue
        plus_moves[mid] = e
        info_link[mk.lower()] = mid
    if info_notes:
        msg = ['', '### ⚡ メガの＋わざ（トレーナーバトル）', '', *[f'- {x}' for x in info_notes], '']
        print('\n'.join(msg))
        try: open('changes.md', 'a', encoding='utf-8').write('\n'.join(msg))
        except Exception: pass
    # 情報元に入ったのに表にも MEGA_PLUS_MOVES にも無い＋わざ(メガ専用わざの印つき)は、どのメガのわざか分からないので知らせる
    known = set(MEGA_PLUS_MOVES) | info_ids()
    new_plus = sorted(m['moveId'] for m in pvp['moves'] if m.get('isMegaMove') and m['moveId'] not in known)
    if new_plus:
        msg = ['', '## 情報元に新しい＋わざ（どのメガのわざか未登録）', '',
               *[f'- {m}（mega_plus_info.py の表に、覚えるメガと一緒に1行足すと全ツールに入ります）' for m in new_plus], '']
        print('\n'.join(msg))
        try: open('changes.md', 'a', encoding='utf-8').write('\n'.join(msg))
        except Exception: pass

    # ---- ポケモン: PvPoke(技構成・種族値) + 日本語名 ----
    def jp_name(sid):
        """PvPokeのspeciesIdをGMのフォルムキーに照合して日本語名を得る"""
        up = sid.upper()
        mega = ''
        m = re.match(r'^(.+?)_MEGA(_[XYZ])?$', up)   # メガアブソルZ などの Z も
        if m and up not in gm_keys:
            up = m.group(1); mega = 'メガ', (m.group(2) or '').strip('_')
        if up.endswith('_PRIMAL'):
            up = up[:-7]; mega = 'ゲンシ', ''
        cands = [up, up.replace('_ALOLAN', '_ALOLA'), up.replace('_PALDEAN', '_PALDEA'),
                 up + '_NORMAL', up + '_HERO']
        for c in cands:
            if c in gm_keys:
                nm = display_name(*gm_keys[c])
                if c in DEFAULT_FORM: nm = DEFAULT_FORM[c]
                if mega: nm = mega[0] + nm + mega[1]
                return nm
        c = gm_keys_nound.get(up.replace('_', ''))   # ORICORIO_POM_POM⇔ORICORIO_POMPOM等
        if c:
            nm = display_name(*gm_keys[c])
            if mega: nm = mega[0] + nm + mega[1]
            return nm
        # GM未収録の地方のすがた(ヒスイヌメルゴン等・2026-11-08): 元の種の名前に地方名を付ける
        mr = re.match(r'^(.+)_(HISUIAN|GALARIAN|ALOLAN|PALDEAN)$', up)
        if mr:
            base = jp_name(mr.group(1).lower())
            reg = {'HISUIAN': 'HISUIAN', 'GALARIAN': 'GALARIAN', 'ALOLAN': 'ALOLA', 'PALDEAN': 'PALDEA'}[mr.group(2)]
            if base: return REGION[reg] + base
        nm = GEN9_JA.get(up.replace('_', ''))        # GM未収録の第9世代(WALKING_WAKE等)
        if nm:
            return mega[0] + nm + mega[1] if mega else nm
        return None

    pokes, shadow_ok, warn_pk = {}, set(MANUAL_SHADOW) | news_auto.shadow_pvp(), []
    for p in pvp['pokemon']:
        sid = p['speciesId']
        if sid.endswith(SKIP_SPECIES_SUFFIX):
            shadow_ok.add(sid[:-7]); continue
        if 'duplicate' in (p.get('tags') or []): continue   # ランキング用の複製エントリ
        nm = SPECIES_JA_FIX.get(sid) or jp_name(sid)
        if nm is None:
            warn_pk.append(sid); nm = p['speciesName']
        st = p['baseStats']
        pokes[sid] = {'n': nm, 'dex': p.get('dex', 0),
                      'a': st['atk'], 'df': st['def'], 'h': st['hp'],
                      'ty': TYPE_ORDER_FIX.get(sid) or [t.upper() for t in p['types'] if t != 'none'],
                      'q': p.get('fastMoves', []), 'c': p.get('chargedMoves', []),
                      'eq': [m for m in p.get('eliteMoves', []) if m.endswith('_FAST') or (m in moves and 'eg' in moves[m])],
                      'ec': [m for m in p.get('eliteMoves', []) if m in moves and 'e' in moves[m]],
                      'r': 1 if (p.get('released') or sid in MANUAL_RELEASED or sid in news_auto.released_pvp()) else 0}
        # hid=検索候補に出さない(hはHP種族値なので別名): バトル中だけの内部フォルム(エンジンが自動で切り替える)と、情報元の重複エントリ。
        # データ自体は残す(pvp-engine.js が aegislash_blade を参照するため)
        if sid in HIDDEN_FORMS or 'duplicate' in (p.get('tags') or []): pokes[sid]['hid'] = 1
        for slot, ms in (MANUAL_LEARN.get(sid) or {}).items():
            pokes[sid][slot] = list(pokes[sid][slot]) + [m for m in ms if m in moves and m not in pokes[sid][slot]]
        for m in NOT_ELITE.get(sid) or []:   # 特別枠→通常枠（印を外す）
            if m in pokes[sid]['ec']:
                pokes[sid]['ec'] = [x for x in pokes[sid]['ec'] if x != m]
                if m not in pokes[sid]['c']: pokes[sid]['c'] = list(pokes[sid]['c']) + [m]
        if p.get('tags'):
            if 'mega' in p['tags']: pokes[sid]['mega'] = 1
            if 'mythical' in p['tags']: pokes[sid]['myth'] = 1
    for sid, (nm, a, df, h, ty, src) in MANUAL_MEGA_PVP.items():
        if sid in pokes:   # 情報元に入っている。確定（released）ならそちらを優先、未実装の見込み値なら先行収録の値を使う。違えばお知らせに出す（実装の前後の照らし合わせ）
            g = pokes[sid]
            official = any(p.get('speciesId') == sid and p.get('released') for p in pvp['pokemon'])
            differ = (g['a'], g['df'], g['h']) != (a, df, h) or list(g['ty']) != list(ty)
            if differ:
                try: open('changes.md', 'a', encoding='utf-8').write(
                    f'\n### ⚠ 新メガの照らし合わせ（対戦データ）\n- {nm}: 先行収録の値（攻{a}/防{df}/HP{h}/{"/".join(ty)}）と情報元の'
                    + ('確定値' if official else '未実装の見込み値') + f'（攻{g["a"]}/防{g["df"]}/HP{g["h"]}/{"/".join(g["ty"])}）が違う → '
                    + ('確定値を使用。手の表の行は消してよい' if official else '先行収録の値を使用（実装後に確定値へ切り替わる）') + '\n')
                except Exception: pass
            if not official:
                g.update({'a': a, 'df': df, 'h': h, 'ty': list(ty), 'r': 1, 'mega': 1})
            continue
        b = pokes.get(src)
        if not b:
            print('警告: MANUAL_MEGA_PVP の元がありません →', src); continue
        pokes[sid] = {'n': nm, 'dex': b['dex'], 'a': a, 'df': df, 'h': h, 'ty': ty,
                      'q': list(b['q']), 'c': list(b['c']), 'eq': list(b['eq']), 'ec': list(b['ec']), 'r': 1, 'mega': 1}
    # ゲーム内データを正として、情報元の遅れ・誤りを自動で直す（gm_priority.py・2026-12-02タダシさん指示）。
    # 実機で確かめた値（verified.py）はこのあとで上書きするので最優先のまま
    try:
        import gm_priority
        _fx = gm_priority.fix_moves(moves, gm) + gm_priority.fix_pokemon(pokes, gm, moves)
        print(f'ゲーム内データに合わせて直した: {len(_fx)}件')
        for _x in _fx[:20]: print('  ', _x)
        _msg = gm_priority.report(_fx)
        if _msg: open('changes.md', 'a', encoding='utf-8').write(_msg)
    except Exception as _e:
        print('ゲーム内データに合わせる段で失敗（情報元のまま続ける）→', _e)
    # 取り寄せ先どうしの食い違い（source_check.py）: 新しく見つかったものだけお知らせに出す
    try:
        _found, _new = source_check.check(gm, pvp['pokemon'], {k: v['n'] for k, v in pokes.items()},
                                          {k for k, v in pokes.items() if v.get('r')},
                                          {k: v['n'] for k, v in moves.items()})
        print(f'取り寄せ先どうしの食い違い: {len(_found)}件（新しく見つかった {len(_new)}件）')
        if _new:
            open('changes.md', 'a', encoding='utf-8').write(
                '\n### 🔍 取り寄せ先どうしの食い違い（新しく見つかったもの）\n' + ''.join(f'- {x}\n' for x in _new))
    except Exception as _e:
        print('食い違いの点検に失敗（更新は続ける）→', _e)
    # 実機で確かめた値（verified.py）を最優先で上書き
    _ver_same = []
    for k, v in verified.VERIFIED.items():
        sid = verified.pvp_key(k)
        if sid in pokes and verified.apply(pokes[sid], v, 'pvp'): _ver_same.append(k)
    for x in verified.report('対戦データの情報元', _ver_same):
        print(x)
        try: open('changes.md', 'a', encoding='utf-8').write('\n### 📦 実機確認の表\n- ' + x + '\n')
        except Exception: pass
    # 追加SPアタック(3本目)を持つメガに印を付ける。既存の c / ec には足さないので
    # /gbl/・/rocket/・ブレイクポイント・対戦記録の結果は一切変わらない。
    # 対戦データ側にまだわざ定義が無いもの(plus_moves に入っていない)には印を付けない
    # (図鑑がトレーナーバトルの表で存在しないわざを引いてしまうため)
    plus_ok = 0
    for mid, (mkey, *_rest) in MEGA_PLUS_MOVES.items():
        sid = mkey.lower()
        if sid not in pokes:
            print('警告: ＋わざの対象メガが対戦データにありません →', sid, mid); continue
        if mid not in plus_moves:
            print('対戦側は未収録のため印を付けない →', sid, mid); continue
        pokes[sid]['cp'] = mid
        plus_ok += 1
    for sid, mid in info_link.items():
        if sid in pokes: pokes[sid]['cp'] = mid; plus_ok += 1
    print(f'メガの追加SPアタック: {plus_ok}/{len(MEGA_PLUS_MOVES) + len(info_link)}匹（対戦用は plusMoves に別枠で収録）')
    for sid in shadow_ok:
        if sid in pokes: pokes[sid]['shadow'] = 1
    # ---- 交換できないポケモンは最低個体値10(個体値10未満の個体はゲーム内に存在しない) ----
    # 幻(mythical)は原則交換不可。ただしレイド産で交換できるもの(TRADEABLE_MYTH)は除く。
    # 幻でなくても交換できないもの(UNTRADEABLE_EXTRA)は足す。ゲーム内の変更はタダシさんから指示が出る。
    # メガ・フォルム違いは元の扱いを引き継ぐ(キーの先頭一致)
    def untradeable(sid):
        base = sid
        for x in TRADEABLE_MYTH:
            if sid == x or sid.startswith(x + '_'): return False
        for x in UNTRADEABLE_EXTRA:
            if sid == x or sid.startswith(x + '_'): return True
        return bool(pokes[sid].get('myth'))
    for sid in pokes:
        if untradeable(sid):
            pokes[sid]['ivf'] = 10
            pokes[sid]['lvf'] = LEVEL_FLOOR_DEFAULT
        for x, lv in LEVEL_FLOOR.items():
            if sid == x or sid.startswith(x + '_'): pokes[sid]['lvf'] = lv
        for x, iv in SHADOW_IV_FLOOR.items():
            if (sid == x or sid.startswith(x + '_')) and pokes[sid].get('shadow'): pokes[sid]['ivfs'] = iv
    # 前回との差分を報告に足す(新しい幻が情報元に入ったときに気づけるように)
    try:
        prev = json.load(open('pvp_data.json', encoding='utf-8'))['pokemon']
        prev_u = {k for k, v in prev.items() if v.get('ivf')}
        prev_l = {k: v.get('lvf') for k, v in prev.items() if v.get('lvf')}
    except Exception:
        prev_u = None
    now_u = {k for k, v in pokes.items() if v.get('ivf')}
    now_l = {k: v.get('lvf') for k, v in pokes.items() if v.get('lvf')}
    if prev_u is not None and (now_u != prev_u or now_l != prev_l):
        lines = ['', '## 交換できないポケモン（最低個体値10）・PL下限の変更', '']
        for k in sorted(now_u - prev_u): lines.append(f'- 追加: {pokes[k]["n"]} ({k}) → 全ツールで最低個体値10として扱います')
        for k in sorted(prev_u - now_u): lines.append(f'- 解除: {prev[k]["n"]} ({k})')
        for k in sorted(k for k in now_l if now_l[k] != prev_l.get(k)): lines.append(f'- PL下限: {pokes[k]["n"]} ({k}) → PL{pokes[k]["lvf"]}未満は存在しない扱い')
        for k in sorted(set(prev_l) - set(now_l)): lines.append(f'- PL下限の解除: {prev[k]["n"]} ({k})')
        lines.append('')
        print('\n'.join(lines))
        try: open('changes.md', 'a', encoding='utf-8').write('\n'.join(lines))
        except Exception: pass

    # ---- 対戦の基本定数(PvPoke settings + 公知の仕様値) ----
    s = pvp.get('settings', {})
    settings = {
        'shadowAtkMult': s.get('shadowAtkMult', 1.2),
        'shadowDefMult': s.get('shadowDefMult', 0.8333333),
        'chargeMult': 1.0,          # ミニゲームExcellent時の倍率(段階はエンジン側で)
        'buffDivisor': s.get('buffDivisor', 4),   # 能力変化: (4±段階)/4
        'maxBuffStages': 4,
        'leagues': {'super': 1500, 'hyper': 2500, 'master': 0},
    }

    out = {'pokemon': pokes, 'moves': moves, 'plusMoves': plus_moves, 'cpm': cpm, 'chart': chart,
           'types': list(TYPE_JA.keys()), 'typeJa': TYPE_JA, 'settings': settings}
    js = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
    open('pvp_data.json', 'w', encoding='utf-8').write(js)
    open('pvp_data.js', 'w', encoding='utf-8').write('window.PVP_DATA=' + js + ';')

    # ---- 検証サマリー ----
    print(f'ポケモン: {len(pokes)}種(シャドウ可 {sum(1 for p in pokes.values() if p.get("shadow"))}種 / 実装済 {sum(1 for p in pokes.values() if p["r"])}種)')
    print(f'技: {len(moves)}件(通常技 {sum(1 for m in moves.values() if "eg" in m)} / ゲージ技 {sum(1 for m in moves.values() if "e" in m)})')
    if warn_mv: print(f'警告: 日本語名未収録の技({len(warn_mv)}件) →', warn_mv)
    if warn_pk: print(f'警告: 日本語名未解決のポケモン({len(warn_pk)}件) →', warn_pk)

    # CP計算の答え合わせ: マリルリ 0/15/15 PL45.5 は CP1499 のはず(みんポケ実測)
    az = pokes.get('azumarill')
    if az:
        a, d, h = az['a']+0, az['df']+15, az['h']+15
        c = cpm[str(45.5)]
        cp = math.floor(a * math.sqrt(d) * math.sqrt(h) * c * c / 10)
        print(f'検証: マリルリ0/15/15 PL45.5 → CP{cp}', '✅' if cp == 1499 else '❌(1499のはず)')

    # ---- タイプの並びがレイド側(godata)と食い違っていないか見張る ----
    # 上の TYPE_ORDER_FIX で直しているぶん以外に新しい食い違いが出たら知らせる（提供元の値が変わることがある）
    try:
        gop = json.load(open('godata.json', encoding='utf-8'))['pokemon']
        gkey = {k.lower().replace('_alola', '_alolan').replace('_paldea', '_paldean'): v for k, v in gop.items()}
        bad = []
        for sid, v in pokes.items():
            g = gkey.get(sid)
            if g and g.get('ty') and v.get('ty') and g['ty'] != v['ty']:
                bad.append(f'- タイプの並びがレイド側と違う: {v["n"]} ({sid}) レイド {g["ty"]} / 対戦 {v["ty"]}')
        if bad:
            print('警告: タイプの並びの食い違い', len(bad), '件')
            print('\n'.join(bad))
            try: open('changes.md', 'a', encoding='utf-8').write('\n### タイプの並びの食い違い\n' + '\n'.join(bad) + '\n')
            except Exception: pass
        else:
            print('検証: タイプの並びはレイド側と一致 ✅')
    except Exception as e:
        print('警告: タイプの並びの突き合わせに失敗 →', e)

    # ---- シーズンのわざアップデートの反映状況(3か月ごとの大型調整・season_moves.py) ----
    # 提供元のデータが追いついたかを毎回突き合わせ、未反映があれば changes.md に出す
    try:
        import season_moves
        season_moves.report(out, json.load(open('godata.json', encoding='utf-8')))
    except Exception as e:
        print('警告: シーズンのわざアップデートの突き合わせに失敗 →', e)

if __name__ == '__main__':
    main()
