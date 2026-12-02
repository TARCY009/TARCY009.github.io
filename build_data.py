#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ポケモンGO 火力チェッカー データ自動生成スクリプト
- PokeMiners Game Master(最新)から全ポケモン・技データを取得
- PokeMiners i18n から日本語名を取得
- PvPoke から実装済みシャドウ一覧を取得
- template.html に埋め込んで dps/index.html を出力（レイド火力チェッカー本体）

実行: python3 build_data.py
必要: requests (pip install requests)
"""
import json, re, math, sys, urllib.request
import gm_source   # ゲーム内データの取り寄せ先（2つの置き場の新しいほう）
import verified    # 実機で確かめた値（いちばん優先）
VERIFIED_NOTES = []
from mega_plus_info import MEGA_PLUS_INFO, plus_id
import news_auto   # 公式ニュースから読み取った実装の告知（2026-10-30タダシさん指示）

SRC = {
    'gm':   'https://raw.githubusercontent.com/PokeMiners/game_masters/master/latest/latest.json',   # ⚠ 直接使わない。gm_source.pick_url() を通す(2026-11-08)
    'ja':   'https://raw.githubusercontent.com/PokeMiners/pogo_assets/master/Texts/Latest%20APK/JSON/i18n_japanese.json',
    'pvp':  'https://raw.githubusercontent.com/pvpoke/pvpoke/master/src/data/gamemaster.json',
}

def fetch(url):
    print('DL:', url)
    with urllib.request.urlopen(url, timeout=120) as r:
        return json.load(r)

# ============================================================
# 手動補完テーブル（Game Masterに載らない特別技・新メガ等）
# 新しい合体技・限定技が実装されたらここに追記するだけでOK
# ============================================================
SUPP_EC = {  # ゲージ技の特別枠へ追加
    'NECROZMA_DUSK_MANE':      ['SUNSTEEL_STRIKE'],   # メテオドライブ
    'NECROZMA_DAWN_WINGS':     ['MOONGEIST_BEAM'],    # シャドーレイ
    'ZACIAN_CROWNED_SWORD':    ['BEHEMOTH_BLADE'],    # きょじゅうざん
    'ZAMAZENTA_CROWNED_SHIELD':['BEHEMOTH_BASH'],     # きょじゅうだん
    'KYUREM_BLACK':            ['FREEZE_SHOCK'],      # フリーズボルト
    'KYUREM_WHITE':            ['ICE_BURN'],          # コールドフレア
    # オリジンフォルム専用の特別技。通常フォルムには追加しない（GM未反映）
    'PALKIA_ORIGIN':           ['SPACIAL_REND'],      # あくうせつだん
    'DIALGA_ORIGIN':           ['ROAR_OF_TIME'],      # ときのほうこう
    # GM未反映の特別技(2026-08-13確認。メガレックウザにはリスト共有で自動反映される)
    'RAYQUAZA':                ['DRAGON_ASCENT'],     # ガリョウテンセイ(メテオライトで習得)
    'INTELEON':                ['HYDRO_CANNON'],      # ハイドロカノン(コミュニティデイ2026-07)
}
SUPP_EQ = {  # 通常技の特別枠へ追加
    'MEWTWO': ['COUNTER_FAST'],                       # カウンター(GOフェス2026)
    'OINKOLOGNE':        ['MUD_SLAP_FAST'],           # パフュートン(オス): どろかけ(GM未反映・2026-08-13確認)
    'OINKOLOGNE_FEMALE': ['MUD_SLAP_FAST'],           # パフュートン(メス): 同上
    'ZOROARK':           ['SUCKER_PUNCH_FAST'],       # ゾロアーク: ふいうち(コミュニティデイ2026-10の特別わざ・ゾロアは覚えない・ヒスイゾロアークは別キーで対象外)
}
# 2026-06シーズン「新たな歩み」の新規習得技(通常入手枠)。GM未反映のため手動補完。
# 出典: https://pokemongo.com/ja/news/go-battle-league-forever-forward
SUPP_C = {  # ゲージ技(通常枠)へ追加
    'PIDGEOT':        ['TWISTER'],          # ピジョット: たつまき
    'MANTINE':        ['TWISTER'],          # マンタイン: たつまき
    'KECLEON':        ['THUNDER_PUNCH', 'DYNAMIC_PUNCH'],  # カクレオン: かみなりパンチ・ばくれつパンチ
    'LOPUNNY':        ['THUNDER_PUNCH', 'SHADOW_BALL'],    # ミミロップ: かみなりパンチ・シャドーボール
    'MELMETAL':       ['DYNAMIC_PUNCH'],    # メルメタル: ばくれつパンチ
    'LEDIAN':         ['ACROBATICS'],       # レディアン: アクロバット
    'SEISMITOAD':     ['ICY_WIND'],         # ガマゲロゲ: こごえるかぜ
    'SLIGGOO':        ['BODY_SLAM'],        # ヌメイル: のしかかり
    'STARMIE':        ['AQUA_JET'],         # スターミー: アクアジェット
    'KABUTOPS':       ['AQUA_JET'],         # カブトプス: アクアジェット
    'SWANNA':         ['AQUA_JET'],         # スワンナ: アクアジェット
    'KINGDRA':        ['SURF'],             # キングドラ: なみのり
    'CRAMORANT':      ['SURF', 'DIVE'],     # ウッウ: なみのり・ダイビング(フォルムチェンジのきっかけになるわざ)
    'XATU':           ['SHADOW_BALL'],      # ネイティオ: シャドーボール
    'QWILFISH':       ['SHADOW_BALL'],      # ハリーセン: シャドーボール
    'SYLVEON':        ['SHADOW_BALL'],      # ニンフィア: シャドーボール
    'RHYPERIOR':      ['DRILL_RUN'],        # ドサイドン: ドリルライナー
}
SUPP_Q = {  # ノーマルアタック(通常枠)へ追加
    'SLIGGOO':        ['DRAGON_BREATH_FAST'],  # ヌメイル: りゅうのいぶき
    'AROMATISSE':     ['FAIRY_WIND_FAST'],     # フレフワン: ようせいのかぜ
    'SYLVEON':        ['FAIRY_WIND_FAST'],     # ニンフィア: ようせいのかぜ
    'CONKELDURR':     ['FORCE_PALM_FAST'],     # ローブシン: はっけい
    'ZAPDOS_GALARIAN':['LOW_KICK_FAST'],       # サンダー(ガラル): けたぐり
    'QUAQUAVAL':      ['LOW_KICK_FAST'],       # ウェーニバル: けたぐり
    'LUMINEON':       ['GUST_FAST'],           # ネオラント: かぜおこし
    'SWANNA':         ['GUST_FAST'],           # スワンナ: かぜおこし
    'GIGALITH':       ['LOCK_ON_FAST'],        # ギガイアス: ロックオン
    'LEDIAN':         ['ROLLOUT_FAST'],        # レディアン: ころがる
}
# 2026-09シーズン「黄昏の旅路」の新規習得技(通常入手枠・2026-09-09 05:00適用)。GM未反映のため手動補完。
# 出典: 公式ニュース(GOバトルリーグ: 黄昏の旅路)。対戦データ側は提供元が反映済み(season_moves.py で突き合わせ済み)
# 提供元に正式収録されたら重複して足さない(既にあれば追加しない)ので、消さずに残してよい
SUPP_C_2609 = {  # ゲージ技(通常枠)
    'VOLBEAT':        ['LUNGE'],                          # バルビート: とびかかる
    'ARBOK':          ['BRUTAL_SWING', 'WRAP'],           # アーボック: ぶんまわす・まきつく
    'AERODACTYL':     ['BRUTAL_SWING'],                   # プテラ: ぶんまわす(メガはリスト共有で自動反映)
    'MUK_ALOLA':      ['BRUTAL_SWING', 'ICE_PUNCH'],      # アローラベトベトン: ぶんまわす・れいとうパンチ
    'GRENINJA':       ['BRUTAL_SWING'],                   # ゲッコウガ: ぶんまわす
    'ARIADOS':        ['FOUL_PLAY'],                      # アリアドス: イカサマ
    'DARKRAI':        ['FOUL_PLAY'],                      # ダークライ: イカサマ
    'GRAFAIAI':       ['FOUL_PLAY'],                      # タギングル: イカサマ
    'RAICHU':         ['VOLT_TACKLE'],                    # ライチュウ: ボルテッカー
    'RAICHU_ALOLA':   ['VOLT_TACKLE'],                    # アローラライチュウ: ボルテッカー
    'GRIMMSNARL':     ['DRAINING_KISS'],                  # オーロンゲ: ドレインキッス
    'AGGRON':         ['BRICK_BREAK'],                    # ボスゴドラ: かわらわり
    'ZERAORA':        ['DYNAMIC_PUNCH'],                  # ゼラオラ: ばくれつパンチ
    'GALLADE':        ['SACRED_SWORD'],                   # エルレイド: せいなるつるぎ
    'MISMAGIUS':      ['MYSTICAL_FIRE'],                  # ムウマージ: マジカルフレイム
    'ILLUMISE':       ['SHADOW_BALL'],                    # イルミーゼ: シャドーボール
    'COFAGRIGUS':     ['ENERGY_BALL'],                    # デスカーン: エナジーボール
    'HOUNDOOM':       ['TRAILBLAZE'],                     # ヘルガー: くさわけ
    'SKARMORY':       ['DRILL_RUN'],                      # エアームド: ドリルライナー
    'BOMBIRDIER':     ['DRILL_RUN'],                      # オトシドリ: ドリルライナー
    'LUGIA':          ['EARTH_POWER'],                    # ルギア: だいちのちから
    'MILTANK':        ['HIGH_HORSEPOWER'],                # ミルタンク: １０まんばりき
    'NIDOKING':       ['AVALANCHE'],                      # ニドキング: ゆきなだれ
    'ZOROARK_HISUIAN':['SWIFT'],                          # ヒスイゾロアーク: スピードスター
    'TOXTRICITY':     ['SWIFT'],                          # ストリンダー(ハイ・ロー共通): スピードスター
    # マフィティフ・オラチフ(2026-09-08実装): ゲーム内公開データ(8/29で停止中)は「しっぺがえし」だが、
    # 実際に覚えるのは「サイコファング」(対戦データ・攻略サイト2か所で一致)。しっぺがえしは FORM_MOVE_FIX で外す
    'MABOSSTIFF':     ['PSYCHIC_FANGS'],
    'MASCHIFF':       ['PSYCHIC_FANGS'],
}
SUPP_Q_2609 = {  # ノーマルアタック(通常枠)
    'VOLBEAT':        ['INFESTATION_FAST'],   # バルビート: まとわりつく
    'ILLUMISE':       ['INFESTATION_FAST'],   # イルミーゼ: まとわりつく
    'VICTREEBEL':     ['SUCKER_PUNCH_FAST'],  # ウツボット: ふいうち
    'DARKRAI':        ['SUCKER_PUNCH_FAST'],  # ダークライ: ふいうち
    'AUDINO':         ['CHARGE_BEAM_FAST'],   # タブンネ: チャージビーム
    'CROBAT':         ['GUST_FAST'],          # クロバット: かぜおこし
    'FLAMIGO':        ['PECK_FAST'],          # カラミンゴ: つつく
    'CHANDELURE':     ['ASTONISH_FAST'],      # シャンデラ: おどろかす
    'URSALUNA':       ['SCRATCH_FAST'],       # ガチグマ: ひっかく
    'GRAFAIAI':       ['SCRATCH_FAST'],       # タギングル: ひっかく
    'DEOXYS_DEFENSE': ['LOW_KICK_FAST'],      # デオキシス(ディフェンス): けたぐり
    'KINGAMBIT':      ['LOW_KICK_FAST'],      # ドドゲザン: けたぐり
    'HOUNDOOM':       ['INCINERATE_FAST'],    # ヘルガー: やきつくす
    'SNORLAX':        ['PSYWAVE_FAST'],       # カビゴン: サイコウェーブ
}
for _t, _src in ((SUPP_C, SUPP_C_2609), (SUPP_Q, SUPP_Q_2609)):
    for _k, _ms in _src.items():
        _t.setdefault(_k, []).extend(m for m in _ms if m not in _t[_k])
# 既存のわざ定義の性能変更(シーズンのわざアップデート)。提供元が追いつくまでのつなぎ。
# `when` の値がいまの取得値と全部一致するときだけ `set` を上書きする＝提供元が新しい値に更新したら自動で効かなくなる
# (更新後の値が when と違うため)。反映されたかは season_moves.py が突き合わせる
# 特別わざの印を外す（2026-11-12タダシさん指示）: 情報元が「特別枠」に分類していても、忘れさせられない専用わざ
# （ムゲンダイナのダイマックスほう）は特別わざという感じではないので、通常枠（c）へ移して「＊」を付けない。
# 情報元の分類が変わっても害は無いので消さずに残す。対戦側は build_pvp_data.py の NOT_ELITE（小文字キー）
NOT_ELITE = {
    'ETERNATUS': ['DYNAMAX_CANNON'],
}

MOVE_FIX = {
    # サイコブースト: ジム・レイドの威力70→130・ゲージ2本→3本(-50→-33)。2026-09-09 05:00適用(公式ニュース)
    'PSYCHO_BOOST': {'when': {'power': 70.0, 'energyDelta': -50}, 'set': {'power': 130.0, 'energyDelta': -33}},
}
# Game Masterにわざ定義(moveSettings)自体が無い技の手動補完。
# データ提供元の更新が止まっている間のつなぎで、GM側に正式収録されたら自動取得値を優先(既にあれば注入しない)。
# 値は外部攻略情報の複数サイト突き合わせで確定(表示値はタイプ一致1.2倍込みのことがあるので素の値に戻すこと)
SUPP_MOVES = {
    'PLASMA_FISTS': {   # プラズマフィスト(ゼラオラ専用・GOフェス2026実装)
        'move': {'movementId': 'PLASMA_FISTS', 'pokemonType': 'POKEMON_TYPE_ELECTRIC',
                 'power': 135.0, 'durationMs': 3500, 'damageWindowStartMs': 2600, 'damageWindowEndMs': 3000, 'energyDelta': -50},  # 威力135・3.5秒・2ゲージ
        'learn': {'ZERAORA': 'cinematicMoves'},   # ゼラオラのゲージ技(通常枠)
    },
    'GLAIVE_RUSH': {    # きょけんとつげき(セグレイブ・コミュニティデイ2026-06)
        'move': {'movementId': 'GLAIVE_RUSH', 'pokemonType': 'POKEMON_TYPE_DRAGON',
                 'power': 105.0, 'durationMs': 2000, 'damageWindowStartMs': 1400, 'damageWindowEndMs': 1700, 'energyDelta': -50},  # 威力105・2.0秒・2ゲージ
        'learn': {'BAXCALIBUR': 'eliteCinematicMove'},   # 特別枠(CD限定)
    },
    'SNIPE_SHOT': {     # ねらいうち(インテレオン専用・2026-07実装)
        'move': {'movementId': 'SNIPE_SHOT', 'pokemonType': 'POKEMON_TYPE_WATER',
                 'power': 100.0, 'durationMs': 3500, 'damageWindowStartMs': 2600, 'damageWindowEndMs': 3000, 'energyDelta': -33},  # 威力100・3.5秒・3ゲージ
        'learn': {'INTELEON': 'cinematicMoves'},   # 通常枠(わざマシンで習得可)
    },
    'DIVE': {           # ダイビング(ウッウ・水フェス2026-08実装)。威力70・3.3秒・3ゲージは攻略サイト4か所一致の確定値
        'move': {'movementId': 'DIVE', 'pokemonType': 'POKEMON_TYPE_WATER',
                 'power': 70.0, 'durationMs': 3300, 'damageWindowStartMs': 2100, 'damageWindowEndMs': 2500, 'energyDelta': -33},
        # ⚠ ダメージ発生(damageWindow)だけはどこにも公開されておらず暫定値(3ゲージわざ82本の中央値=全体の65%から算出)。
        #   提供元(GM)に正式収録されたら自動でそちらが優先される(apply_gm_suppは既にあれば注入しない)
        'learn': {'CRAMORANT': 'cinematicMoves'},   # 通常枠
    },
}

# ===== メガシンカの追加SPアタック「＋わざ」(2026-08-31実装) =====
# メガLv4(スーパーマックスレベル)に到達できるメガだけが、メガシンカ中に使える3本目のSPアタック。
# 既存のSP2本とは別枠で、条件を満たせば自動で覚える(わざマシン不要)。
#   使える  : レイド(メガレイド・スーパーメガレイドを含む) / GOバトルリーグ
#   使えない: ジムに配置されたポケモンとのジムバトル → gym-attack/build_gym.py 側で除外している
# 最初の13本はタダシさんが実データと突き合わせて確定させたもの(2026-09-01)。全部1ゲージ(-100)で、
# 全体の長さ・ダメージ発生・判定終了は元わざと同じ値。
# ⚠ この「時間は元わざを引き継ぐ」規則が13本すべてで成立していたので、以後に発表される＋わざは
#   公式発表の「威力」さえ分かれば、元わざの時間を写して先行収録してよい(2026-09-04タダシさん指示)。
#   第1号: あくのはどう＋(メガヘルガー・レイド威力150) / とどめばり＋(メガスピアー・レイド威力140)。
#   出どころは公式ニュース「チームメガ」(2026-09-08 10:00〜)。提供元に正式収録されたらそちらが優先される
# ⚠ メガレベルが上がると威力が上がる(外部情報では Lv1 1.0 / Lv2 1.1 / Lv3 1.2 / Lv4 1.3)が、
#   ここの値は倍率を掛けていない素の値。倍率をツールに入れるかは未判断(タダシさん確認待ち)。
# ⚠ みらいよち＋ の判定終了(damageWindowEnd)だけは暫定値。元わざがレイドに存在しないため
#   全体の長さで代用している(この値を使うのはジム防衛のわざ選びだけで、メガは対象外)。
# 形式: 追加わざID: (覚えるメガのkey, タイプ, 威力, 全体ms, ダメージ発生ms, 判定終了ms)
MEGA_PLUS_MOVES = {
    'DYNAMIC_PUNCH_PLUS': ('MEWTWO_MEGA_X',    'FIGHTING', 130.0, 2500, 1000, 2500),  # ばくれつパンチ＋
    'FUTURE_SIGHT_PLUS':  ('MEWTWO_MEGA_Y',    'PSYCHIC',  140.0, 2500, 1200, 2500),  # みらいよち＋
    'VOLT_TACKLE_PLUS':   ('RAICHU_MEGA_X',    'ELECTRIC', 170.0, 3500, 2100, 2600),  # ボルテッカー＋
    'ZAP_CANNON_PLUS':    ('RAICHU_MEGA_Y',    'ELECTRIC', 160.0, 3500, 2800, 3300),  # でんじほう＋
    'ACID_SPRAY_PLUS':    ('VICTREEBEL_MEGA',  'POISON',   160.0, 3000, 2100, 2800),  # アシッドボム＋
    'LIQUIDATION_PLUS':   ('STARMIE_MEGA',     'WATER',    180.0, 3000, 2000, 2700),  # アクアブレイク＋
    'OUTRAGE_PLUS':       ('DRAGONITE_MEGA',   'DRAGON',   185.0, 4000, 2600, 3800),  # げきりん＋
    'DRILL_PECK_PLUS':    ('SKARMORY_MEGA',    'FLYING',   170.0, 2500, 1900, 2300),  # ドリルくちばし＋
    'SEED_BOMB_PLUS':     ('CHESNAUGHT_MEGA',  'GRASS',    150.0, 2000, 1100, 1800),  # タネばくだん＋
    'MYSTICAL_FIRE_PLUS': ('DELPHOX_MEGA',     'FIRE',     140.0, 2000, 1300, 2000),  # マジカルフレイム＋
    'SURF_PLUS':          ('GRENINJA_MEGA',    'WATER',    130.0, 1500, 1200, 1400),  # なみのり＋
    'BRICK_BREAK_PLUS':   ('FALINKS_MEGA',     'FIGHTING', 150.0, 1500,  700, 1300),  # かわらわり＋
    'PSYBEAM_PLUS':       ('MALAMAR_MEGA',     'PSYCHIC',  170.0, 3000, 1100, 2500),  # サイケこうせん＋
    # 2026-09-04追加(公式発表の威力＋元わざの時間。あくのはどう=3.0/1.4/2.3秒・とどめばり=2.0/1.6/1.8秒)
    'DARK_PULSE_PLUS':    ('HOUNDOOM_MEGA',    'DARK',     150.0, 3000, 1400, 2300),  # あくのはどう＋
    'FELL_STINGER_PLUS':  ('BEEDRILL_MEGA',    'BUG',      140.0, 2000, 1600, 1800),  # とどめばり＋
    # 2026-09-12追加(公式「ムクホークのスーパーメガレイド・デイ」9/19・レイド威力150。時間は元わざ=2.0/1.0/1.6秒・タダシさん指定と一致)
    'BRAVE_BIRD_PLUS':    ('STARAPTOR_MEGA',   'FLYING',   150.0, 2000, 1000, 1600),  # ブレイブバード＋
}
MEGA_PLUS_JA = {
    'DYNAMIC_PUNCH_PLUS':'ばくれつパンチ＋', 'FUTURE_SIGHT_PLUS':'みらいよち＋',
    'VOLT_TACKLE_PLUS':'ボルテッカー＋',     'ZAP_CANNON_PLUS':'でんじほう＋',
    'ACID_SPRAY_PLUS':'アシッドボム＋',      'LIQUIDATION_PLUS':'アクアブレイク＋',
    'OUTRAGE_PLUS':'げきりん＋',             'DRILL_PECK_PLUS':'ドリルくちばし＋',
    'SEED_BOMB_PLUS':'タネばくだん＋',       'MYSTICAL_FIRE_PLUS':'マジカルフレイム＋',
    'SURF_PLUS':'なみのり＋',                'BRICK_BREAK_PLUS':'かわらわり＋',
    'PSYBEAM_PLUS':'サイケこうせん＋',
    'DARK_PULSE_PLUS':'あくのはどう＋',      'FELL_STINGER_PLUS':'とどめばり＋',
    'BRAVE_BIRD_PLUS':'ブレイブバード＋',
}
# わざ定義は SUPP_MOVES と同じ仕組みで注入する(提供元に正式収録されたらそちらが優先される)。
# 覚えるのはメガ(元ポケモンではない)なので、learn は空にして main() の中で紐付ける
for _mid, (_mk, _ty, _p, _d, _w, _we) in MEGA_PLUS_MOVES.items():
    SUPP_MOVES[_mid] = {
        'move': {'movementId': _mid, 'pokemonType': 'POKEMON_TYPE_' + _ty, 'power': _p,
                 'durationMs': _d, 'damageWindowStartMs': _w, 'damageWindowEndMs': _we,
                 'energyDelta': -100},
        'learn': {},
    }


def apply_gm_supp(data):
    """SUPP_MOVES を Game Master のデータへ注入する(build_max.py からも使う)"""
    have = {e['data']['moveSettings'].get('movementId') for e in data
            if 'moveSettings' in e.get('data', {})}
    for e in data:
        ms = e.get('data', {}).get('moveSettings')
        if not ms: continue
        fix = MOVE_FIX.get(ms.get('movementId'))
        if fix and all(ms.get(k) == v for k, v in fix['when'].items()):
            ms.update(fix['set'])
            print('提供元が古いわざ性能を手動で上書き →', ms['movementId'], fix['set'])
    for mid, sup in SUPP_MOVES.items():
        if mid not in have:
            data.append({'templateId': f'SUPP_MOVE_{mid}', 'data': {'moveSettings': dict(sup['move'])}})
            print('GM未収録のわざを手動補完 →', mid)
        for pid, slot in sup['learn'].items():
            for e in data:
                ps = e.get('data', {}).get('pokemonSettings')
                if ps and ps.get('pokemonId') == pid and mid not in (ps.get(slot) or []):
                    ps.setdefault(slot, []).append(mid)
    return data


INFO_SUPP = set()   # 表の威力から作った＋わざ（ゲーム内公開データには無いもの）
INFO_NOTES = []     # お知らせ(changes.md)に載せる＋わざの知らせ
# 伝説のわざの「+」（メガの＋わざではない・誰も覚えない）。知らせの対象から外す
NOT_MEGA_PLUS = {'AEROBLAST_PLUS', 'AEROBLAST_PLUS_PLUS', 'SACRED_FIRE_PLUS', 'SACRED_FIRE_PLUS_PLUS'}


def add_info_plus(data):
    """mega_plus_info.py の表のうち、ゲーム内公開データに入った（確定）か、公式発表で威力が分かった＋わざを
    MEGA_PLUS_MOVES に足す（2026-10-14タダシさん指示）。名前しか分からないものは足さない（図鑑だけが名前を出す）。
    威力だけのときの時間は元わざを写す（2026-09-04の決まり）。apply_gm_supp より前に呼ぶ"""
    ms = {e['data']['moveSettings'].get('movementId'): e['data']['moveSettings']
          for e in data if 'moveSettings' in e.get('data', {})}
    for mk, (base, raid, *_rest) in MEGA_PLUS_INFO.items():
        mid = plus_id(base)
        if mid in MEGA_PLUS_MOVES: continue
        b = ms.get(base)
        if not b:
            print('警告: ＋わざの元わざが見つかりません →', mk, base); continue
        ty = b['pokemonType'].replace('POKEMON_TYPE_', '')
        got = ms.get(mid)
        src = got or (b if raid else None)
        if not src: continue
        pw = float(got.get('power', 0)) if got else float(raid)
        if got:
            INFO_NOTES.append((mid, f'{mk} の {mid}: ゲーム内公開データに入り確定値に切り替え（威力{pw:g}）'
                              + (f' ⚠ 表の発表値{raid}と違う' if raid is not None and float(raid) != pw else '')))
        MEGA_PLUS_MOVES[mid] = (mk, ty, pw, src.get('durationMs', 0),
                                src.get('damageWindowStartMs', src.get('damageWindowEndMs', 0)),
                                src.get('damageWindowEndMs', 0))
        if not got:
            INFO_SUPP.add(mid)
            SUPP_MOVES[mid] = {'move': {'movementId': mid, 'pokemonType': b['pokemonType'], 'power': pw,
                                        'durationMs': b.get('durationMs', 0),
                                        'damageWindowStartMs': MEGA_PLUS_MOVES[mid][4],
                                        'damageWindowEndMs': MEGA_PLUS_MOVES[mid][5], 'energyDelta': -100},
                               'learn': {}}
        print('表の＋わざを取り込み →', mk, mid, '確定値' if got else f'威力{pw}（時間は元わざ）')
    # ゲーム内公開データに入ったのに、どの表にも無い＋わざ（どのメガのわざか未登録）
    known = set(MEGA_PLUS_MOVES) | {plus_id(v[0]) for v in MEGA_PLUS_INFO.values()} | NOT_MEGA_PLUS
    for mid in sorted(m for m in ms if isinstance(m, str) and m.endswith('_PLUS') and m not in known):
        INFO_NOTES.append((None, f'{mid}: ゲーム内公開データに新しい＋わざ（どのメガのわざか未登録 → mega_plus_info.py に1行足す）'))
    return data

# 種族値・技構成がGame Master上で同一でも、独立エントリとして収録するフォルム
# (フォルムチェンジ専用の特別技持ち等。統合dedupの対象外にする)
FORCE_SPLIT = {'KELDEO_RESOLUTE'}
# フォルム専用の技調整: remove=そのフォルムが覚えない技を除去 / add_ec=特別枠へ追加
FORM_MOVE_FIX = {
    'KELDEO_RESOLUTE': {'add_ec': ['SECRET_SWORD']},  # かくご: せいなるつるぎに加え、しんぴのつるぎが追加される
    # ウッウ: 実装時のわざはハイドロポンプ/なみのり/そらをとぶ/ダイビングの4つ。
    # ゲーム内公開データ(更新停止中)に残っているドリルくちばしは覚えないので外す
    'CRAMORANT': {'remove': ['DRILL_PECK']},
    # マフィティフ・オラチフ(2026-09-08実装): 提供元(8/29で停止中)のしっぺがえしは実際には覚えない(サイコファングが正・SUPP_C_2609)
    'MABOSSTIFF': {'remove': ['PAYBACK']},
    'MASCHIFF':   {'remove': ['PAYBACK']},
}
# 対戦データ側がまだ「未実装(released=false)」のままだが、ゲームには実装済みのポケモン。
# ここに入れると未実装除外の対象から外れる。提供元が追いついたら消してよい
MANUAL_RELEASED = {'CRAMORANT',   # ウッウ(2026-08-18実装)
                   'SLIGGOO_HISUIAN', 'GOODRA_HISUIAN'}   # ヒスイヌメイル・ヒスイヌメルゴン(2026-11-06ワイルドエリア2026：仙台・東北で初登場・タダシさん指示)
# 情報元がシャドウ実装に追随していないぶんを手動で補う(タダシさん指示で先行反映)。
# 提供元(対戦データ)に `<key>_shadow` が入れば自動でも拾われるので、重複しても害はない(集合に足すだけ)。
# build_pvp_data.py の MANUAL_SHADOW と必ず同じ顔ぶれにする
MANUAL_SHADOW = {   # 2026-09-08 実装確定
    'ZEKROM',
    'FOMANTIS', 'LURANTIS',      # カリキリ・ラランテス
    'SANDYGAST', 'PALOSSAND',    # スナバァ・シロデスナ
    'WIMPOD', 'GOLISOPOD',       # コソクムシ・グソクムシャ
}
# Game Master未収録のメガ等を手動登録: key: (名前, 攻, 防, HP, [タイプ], 元ポケモンkey)
MANUAL_MEGA = {
    'MEWTWO_MEGA_X': ('メガミュウツーX', 399, 215, 228, ['PSYCHIC','FIGHTING'], 'MEWTWO'),
    'MEWTWO_MEGA_Y': ('メガミュウツーY', 413, 223, 228, ['PSYCHIC'],            'MEWTWO'),
    # 実装間近のカロス御三家メガ(2026-08-15・タダシさん指示で先行収録)。
    # 対戦データ側には載っているが未実装(released=false)扱いなので、下のPvPokeフォールバックが拾わない。
    # Game Masterに正式収録されたらそちらを優先する(このテーブルはキーが無いときだけ効く)
    'CHESNAUGHT_MEGA': ('メガブリガロン',  242, 282, 204, ['GRASS','FIGHTING'], 'CHESNAUGHT'),
    'DELPHOX_MEGA':    ('メガマフォクシー', 331, 235, 181, ['FIRE','PSYCHIC'],   'DELPHOX'),
    'GRENINJA_MEGA':   ('メガゲッコウガ',  299, 180, 176, ['WATER','DARK'],     'GRENINJA'),
    # 2026-09-19のスーパーメガレイド・デイで初登場(2026-09-12タダシさん指示で先行収録)
    'STARAPTOR_MEGA':  ('メガムクホーク',  278, 207, 198, ['FIGHTING','FLYING'], 'STARAPTOR'),
    # 2026-11-28のスーパーメガレイド・デイで初登場(2026-11-08タダシさん指示で先行収録)。
    # 種族値は原作(HP95/攻80/防93/特攻135/特防110/素早70)をGOの決まりで換算した値＝外部の攻略情報2つと一致
    'CLEFABLE_MEGA':   ('メガピクシー',    253, 205, 216, ['FAIRY','FLYING'],    'CLEFABLE'),
}
# 告知された新メガの自動先行収録（mega_auto.py・原作の種族値の換算値）。手の表（上の MANUAL_MEGA）が優先
try:
    import mega_auto
    MANUAL_MEGA = {**mega_auto.pve_table(), **MANUAL_MEGA}
    mega_auto.save()
except Exception as _e:
    print('警告: 新メガの自動先行収録を読めません →', _e)
# ゲーム内公開データ(提供元)にまだ載っていないポケモン(メガ以外)を、対戦データの情報元から補う(2026-11-08新設)。
# key: (対戦データのspeciesId, 名前, 最終進化か, タイプの並び)。種族値・わざは対戦データの値。タイプはゲーム内の並び（実機で確認）。
# ゲーム内公開データに正式収録されたら自動取得値を優先する(キーが既にあれば何もしない)
MANUAL_POKE = {
    'SLIGGOO_HISUIAN': ('sliggoo_hisuian', 'ヒスイヌメイル',   0, None),   # わざ・タイプの並びは verified.py（実機スクショで確認済み）
    'GOODRA_HISUIAN':  ('goodra_hisuian',  'ヒスイヌメルゴン', 1, None),
}
# i18nに未収録の技・ポケモンの日本語名
JP_MOVE_FIX = {'CHILLING_WATER':'ひやみず','SECRET_SWORD':'しんぴのつるぎ','BEAK_BLAST':'くちばしキャノン',
 'MIND_BLOWN':'ビックリヘッド','DRUM_BEATING':'ドラムアタック','PYROBALL':'かえんボール','GIGATON_HAMMER':'デカハンマー',
 'AURA_WHEEL_ELECTRIC':'オーラぐるま（でんき）','AURA_WHEEL_DARK':'オーラぐるま（あく）','DYNAMAX_CANNON':'ダイマックスほう',
 'PLASMA_FISTS':'プラズマフィスト','GLAIVE_RUSH':'きょけんとつげき','SNIPE_SHOT':'ねらいうち','DIVE':'ダイビング',
 'KOWTOW_CLEAVE':'ドゲザン',   # ドドゲザンのわざ(置き場Aの11/3版で入った・日本語名がまだ無い)
 'SOAK':'みずびたし', 'SOAK_FAST':'みずびたし'}   # ナマコブシのノーマルアタック(公式ニュース「熱帯楽園」2026-12・威力6)
JP_MOVE_FIX.update(MEGA_PLUS_JA)   # メガの追加SPアタック「＋わざ」13本
GEN9_JA = {'WALKINGWAKE':'ウネルミナモ','IRONLEAVES':'テツノイサハ','DIPPLIN':'カミッチュ','POLTCHAGEIST':'チャデス',
 'SINISTCHA':'ヤバソチャ','OKIDOGI':'イイネイヌ','MUNKIDORI':'マシマシラ','FEZANDIPITI':'キチキギス','OGERPON':'オーガポン',
 'ARCHALUDON':'ブリジュラス','HYDRAPPLE':'カミツオロチ','GOUGINGFIRE':'ウガツホムラ','RAGINGBOLT':'タケルライコ',
 'IRONBOULDER':'テツノイワオ','IRONCROWN':'テツノカシラ','TERAPAGOS':'テラパゴス','PECHARUNT':'モモワロウ'}
# 日本語名の自動補い（name_fill.py が本編の公式名から .github/auto_names.json に書く・2026-12-02）。手の表があればそちらが勝つ
try:
    import os as _os
    _AUTO_NAMES = json.load(open(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '.github', 'auto_names.json'), encoding='utf-8'))
    JP_MOVE_FIX = {**(_AUTO_NAMES.get('moves') or {}), **JP_MOVE_FIX}
    GEN9_JA = {**(_AUTO_NAMES.get('pokemon') or {}), **GEN9_JA}
except Exception:
    pass
# フォルム日本語名
TYPE_JA = {'NORMAL':'ノーマル','FIGHTING':'かくとう','FLYING':'ひこう','POISON':'どく','GROUND':'じめん','ROCK':'いわ','BUG':'むし','GHOST':'ゴースト','STEEL':'はがね','FIRE':'ほのお','WATER':'みず','GRASS':'くさ','ELECTRIC':'でんき','PSYCHIC':'エスパー','ICE':'こおり','DRAGON':'ドラゴン','DARK':'あく','FAIRY':'フェアリー'}
REGION = {'ALOLA':'アローラ','GALARIAN':'ガラル','HISUIAN':'ヒスイ','PALDEA':'パルデア'}
FORM_JA = {
 'ATTACK':'アタック','DEFENSE':'ディフェンス','SPEED':'スピード','NORMAL':'',
 'SUNNY':'たいよう','RAINY':'あまみず','SNOWY':'ゆきぐも','OVERCAST':'ネガ',
 'PLANT':'くさきのミノ','SANDY':'すなちのミノ','TRASH':'ゴミのミノ',
 'WEST_SEA':'にしのうみ','EAST_SEA':'ひがしのうみ',
 'HEAT':'ヒート','WASH':'ウォッシュ','FROST':'フロスト','FAN':'スピン','MOW':'カット',
 'ORIGIN':'オリジン','ALTERED':'アナザー','LAND':'ランド','SKY':'スカイ',
 'RED_STRIPED':'あかすじ','BLUE_STRIPED':'あおすじ','WHITE_STRIPED':'しろすじ',
 'STANDARD':'','ZEN':'ダルマ','SPRING':'はる','SUMMER':'なつ','AUTUMN':'あき','WINTER':'ふゆ',
 'INCARNATE':'けしん','THERIAN':'れいじゅう','BLACK':'ブラック','WHITE':'ホワイト',
 'METEOR':'りゅうせい','ARIA':'ボイス','PIROUETTE':'ステップ','ORDINARY':'いつも','RESOLUTE':'かくご',
 'BURN':'ブレイズ','CHILL':'フリーズ','DOUSE':'アクア','SHOCK':'イナズマ',
 'TEN_PERCENT':'10%','FIFTY_PERCENT':'50%','COMPLETE':'パーフェクト','COMPLETE_TEN_PERCENT':'10%','COMPLETE_FIFTY_PERCENT':'50%',
 'SMALL':'ちいさい','AVERAGE':'ふつう','LARGE':'おおきい','SUPER':'とくだい',
 'BAILE':'めらめら','POMPOM':'ぱちぱち','PAU':'ふらふら','SENSU':'まいまい',
 'MIDDAY':'まひる','MIDNIGHT':'まよなか','DUSK':'たそがれ','SOLO':'たんどく','SCHOOL':'むれた',
 'DISGUISED':'ばけた','BUSTED':'ばれた','AMPED':'ハイ','LOW_KEY':'ロー',
 'NOICE':'ナイス','FULL_BELLY':'まんぷく','HANGRY':'はらぺこ',
 'SINGLE_STRIKE':'いちげき','RAPID_STRIKE':'れんげき','ICE_RIDER':'はくばじょう','SHADOW_RIDER':'こくばじょう',
 'CROWNED_SWORD':'けんのおう','CROWNED_SHIELD':'たてのおう','HERO':'れきせんのゆうしゃ','ZERO':'ナイーブ','ETERNAMAX':'ムゲンダイマックス',
 'CONFINED':'いましめられし','UNBOUND':'ときはなたれし','DAWN_WINGS':'あかつきのつばさ','DUSK_MANE':'たそがれのたてがみ','ULTRA':'ウルトラ',
 'MALE':'オス','FEMALE':'メス','APEX':'','ULTIMATE':'','TWO':'ふたふし','THREE':'みつふし',
 'EXCLAMATION_POINT':'！','QUESTION_MARK':'？','NATURAL':'','BLADE':'ブレード','SHIELD':'シールド',
 'FLYING_OKINAWA':'そらとぶ・おきなわ','FLYING_01':'そらとぶ','HORIZONS':'ホライズン','JEJU':'チェジュ','KARIYUSHI':'かりゆし',
 'ROCK_STAR':'ロックスター','POP_STAR':'アイドル','DOCTOR':'ドクター','KABUKI':'カブキ','PHARAOH':'キングダム',
 'CURLY':'そった','DROOPY':'たれた','STRETCHY':'のびた','FAMILY_OF_THREE':'','FAMILY_OF_FOUR':'',
 'UNREMARKABLE':'ボンサク','MASTERPIECE':'ケッサク','PHONY':'まがいもの','ANTIQUE':'ほんもの','COUNTERFEIT':'まがいもの','ARTISAN':'たくみ',
 'ORIGINAL_COLOR':'500ねんまえ','S':'S'}
OVERRIDE = {'MEWTWO_A':'アーマードミュウツー','CHERRIM_SUNNY':'チェリム（ポジ）','CHERRIM_OVERCAST':'チェリム（ネガ）',
 'EISCUE_ICE':'コオリッポ（アイス）','EISCUE_NOICE':'コオリッポ（ナイス）',
 'PALAFIN_HERO':'イルカマン（マイティ）','PALAFIN_ZERO':'イルカマン（ナイーブ）',
 'TAUROS_PALDEA_COMBAT':'パルデアケンタロス（コンバット種）','TAUROS_PALDEA_BLAZE':'パルデアケンタロス（ブレイズ種）','TAUROS_PALDEA_AQUA':'パルデアケンタロス（アクア種）',
 'MINIOR':'メテノ（りゅうせい）','MINIOR_BLUE':'メテノ（コア）',
 'ZACIAN_HERO':'ザシアン（れきせんのゆうしゃ）','ZAMAZENTA_HERO':'ザマゼンタ（れきせんのゆうしゃ）',
 'PIKACHU_BB_2026':'ピカチュウ（コスチューム2026）','PIKACHU_COSTUME_2020':'ピカチュウ（コスチューム2020）','PIKACHU_VS_2019':'ピカチュウ（コスチューム2019）'}
DEFAULT_FORM = {'MINIOR':'メテノ（コア）',   # 置き場Aの11/3版から、すがた無しのメテノがコアの能力になった(りゅうせいは MINIOR_METEOR)
 'LANDORUS':'ランドロス（けしん）','TORNADUS':'トルネロス（けしん）','THUNDURUS':'ボルトロス（けしん）',
 'ENAMORUS':'ラブトロス（けしん）','SHAYMIN':'シェイミ（ランド）','HOOPA':'フーパ（いましめられし）','GIRATINA':'ギラティナ（アナザー）',
 'KELDEO':'ケルディオ（いつも）'}

def main():
    data = apply_gm_supp(add_info_plus(gm_source.load()))   # ゲーム内データは2つの置き場の新しいほう(gm_source.py)
    ja = fetch(SRC['ja'])['data']
    ja_map = {ja[i]: ja[i+1] for i in range(0, len(ja)-1, 2)}
    pvp = fetch(SRC['pvp'])['pokemon']
    shadow_ids = {p['speciesId'][:-7].upper().replace('_ALOLAN','_ALOLA') for p in pvp if p['speciesId'].endswith('_shadow')} | MANUAL_SHADOW \
                 | {k.upper().replace('_ALOLAN','_ALOLA') for k in news_auto.shadow_pvp()}
    print('実装済みシャドウ:', len(shadow_ids))
    # 公式ニュースで実装が告知されたものは、情報元が未実装のままでも実装済みとして扱う
    news_rel = news_auto.released_pvp()
    news_rel_pve = news_auto.released_pve()   # 対戦データに名前が無く、ゲーム内データ側の名前で照合できた告知（キーは大文字）
    released_map = {p['speciesId']: bool(p.get('released')) or p['speciesId'] in news_rel for p in pvp}

    dex, move_no, num2move = {}, {}, {}
    for e in data:
        tid = e['templateId']
        m = re.match(r'^V(\d{4})_POKEMON_', tid)
        if m and 'pokemonSettings' in e.get('data',{}):
            pid = e['data']['pokemonSettings'].get('pokemonId')
            if pid and pid not in dex: dex[pid] = m.group(1)
        m2 = re.match(r'^V(\d{4})_MOVE_([A-Z0-9_]+)$', tid)
        if m2 and 'moveSettings' in e.get('data',{}):
            raw = e['data']['moveSettings'].get('movementId','')
            mid = raw if isinstance(raw, str) else m2.group(2)  # 数値IDはテンプレート名を採用
            move_no[mid] = m2.group(1); num2move[int(m2.group(1))] = mid
    norm = lambda lst: sorted(str(num2move.get(m,m)) if not isinstance(m,str) else m for m in (lst or []))
    pname = lambda pid: ja_map.get(f'pokemon_name_{dex.get(pid,"????")}') or GEN9_JA.get(pid) or pid
    mname = lambda mid: ja_map.get(f'move_name_{move_no.get(mid,"")}')
    # 表(mega_plus_info.py)の＋わざの名前は「元わざの名前＋+」
    for _base, *_r in MEGA_PLUS_INFO.values():
        if plus_id(_base) not in JP_MOVE_FIX and (JP_MOVE_FIX.get(_base) or mname(_base)):
            JP_MOVE_FIX[plus_id(_base)] = (JP_MOVE_FIX.get(_base) or mname(_base)) + '＋'

    # ポケモンが実際に覚えるわざのID一覧(威力0のわざを収録するかの判定に使う)
    learnable = set()
    for e in data:
        ps = e.get('data',{}).get('pokemonSettings')
        if not ps: continue
        for slot in ('quickMoves','cinematicMoves','eliteQuickMove','eliteCinematicMove'):
            learnable.update(ps.get(slot) or [])

    moves = {}
    for e in data:
        ms = e.get('data',{}).get('moveSettings')
        # 威力を持たないわざ(はねる・あくび・へんしん)も、ポケモンが実際に覚えるものは収録する。
        # 火力計算では0として扱われるだけだが、わざの性能データは欠けなく持っておく。
        # 内部用の未実装データ(VN_BM_001 等)を拾わないよう、覚えるポケモンがいるものに限る
        if ms and (ms.get('power') or ms.get('movementId') in learnable):
            raw = ms['movementId']
            m3 = re.match(r'^V\d{4}_MOVE_([A-Z0-9_]+)$', e['templateId'])
            mid = raw if isinstance(raw, str) else (m3.group(1) if m3 else str(raw))
            nm = JP_MOVE_FIX.get(mid) or mname(mid)
            if nm is None:
                print('警告: 日本語名未収録の技 →', mid, '(JP_MOVE_FIXに追記してください)')
                nm = mid
            # わざ名の最後の「+」「++」は全角にそろえる（エアロブラスト＋＋など・2026-10-14タダシさん指示）
            nm = re.sub(r'\++$', lambda m: '＋' * len(m.group()), nm)
            # わざの時間は3つある。全部持っておく(ツールによって使う値が違うため):
            #   d  = 全体の長さ(秒)。撃っているあいだ動けない時間
            #   w  = ダメージが出るまでの時間(秒)。例: じしんは d=3.5 だが w=2.6 で先にダメージが出る
            #   we = ダメージ判定が終わる時間(秒)
            # ジム防衛のおすすめわざ選びは d と w の両方を使う（重いわざを見分けるため）。
            # おんがえし だけは元データに w が無いので we で代用する。
            # 当たるまでの時間がゲーム内データに無いわざ(置き場Aの11/3版のダイビング等)は、手で補った値を使う(0秒にしない)
            if 'damageWindowStartMs' not in ms and 'damageWindowEndMs' not in ms and mid in SUPP_MOVES:
                _sm = SUPP_MOVES[mid]['move']
                ms = {**ms, 'damageWindowStartMs': _sm.get('damageWindowStartMs'), 'damageWindowEndMs': _sm.get('damageWindowEndMs')}
                ms = {k: v for k, v in ms.items() if v is not None}
            _we = ms.get('damageWindowEndMs', 0) / 1000
            moves[mid] = {'n':nm,'t':ms['pokemonType'].replace('POKEMON_TYPE_',''),
                          'p':ms.get('power') or 0.0,'d':ms.get('durationMs',0)/1000,'e':ms.get('energyDelta',0),
                          'w':ms.get('damageWindowStartMs', ms.get('damageWindowEndMs', 0))/1000,
                          'we':_we}

    def display_name(pid, form):
        base = pname(pid)
        if not form or form == pid: return base, ''
        if form in OVERRIDE: return OVERRIDE[form], ''
        fpart = form[len(pid)+1:] if form.startswith(pid+'_') else form
        for en, jp in REGION.items():
            if fpart == en: return jp+base, ''
            if fpart.startswith(en+'_'):
                rest = fpart[len(en)+1:]
                suf = FORM_JA.get(rest, TYPE_JA.get(rest))
                if suf is None: return jp+base+f'（{rest}）', 'RAW'
                return jp+base+(f'（{suf}）' if suf else ''), ''
        suf = FORM_JA.get(fpart, TYPE_JA.get(fpart))
        if suf is None:
            if re.fullmatch(r'[A-Z]', fpart): return base+f'（{fpart}）', ''
            return base+f'（{fpart}）', 'RAW'
        return base+(f'（{suf}）' if suf else ''), ''

    pokes, groups, order = {}, {}, []
    for e in data:
        if not re.match(r'^V\d{4}_POKEMON_', e['templateId']): continue
        ps = e.get('data',{}).get('pokemonSettings')
        if not ps or not ps.get('stats',{}).get('baseAttack'): continue
        pid, form = ps['pokemonId'], ps.get('form') or ''
        key = form or pid
        st = ps['stats']
        q,c,eq,ec = norm(ps.get('quickMoves')), norm(ps.get('cinematicMoves')), norm(ps.get('eliteQuickMove')), norm(ps.get('eliteCinematicMove'))
        sig = (pid, st['baseAttack'], st['baseDefense'], st['baseStamina'], tuple(q), tuple(c), tuple(eq), tuple(ec), ps.get('type'), ps.get('type2'))
        if sig in groups and key not in FORCE_SPLIT: groups[sig]['dupes'].append(key); continue
        name, flag = display_name(pid, form)
        if flag=='RAW': print('警告: 未翻訳フォルム →', key, name, '(FORM_JA/OVERRIDEに追記してください)')
        # 最終進化判定: evolutionBranchに通常進化が残っていれば進化前(メガ等の一時進化は無視)
        fe = 0 if any('temporaryEvolution' not in b for b in (ps.get('evolutionBranch') or [])) else 1
        entry = {'n':name,'pid':pid,'a':st['baseAttack'],'df':st['baseDefense'],'h':st['baseStamina'],
                 'ty':[t.replace('POKEMON_TYPE_','') for t in [ps.get('type'),ps.get('type2')] if t],
                 'q':q,'c':c,'eq':eq,'ec':ec,'dupes':[key],'tev':ps.get('tempEvoOverrides') or [],'fe':fe}
        if sig not in groups: groups[sig]=entry  # FORCE_SPLIT分は統合グループを乗っ取らない
        pokes[key]=entry; order.append(key)

    # 旧フォームレステンプレートを除去（フォルム版が正）
    for k in [k for k in list(pokes) if (k+'_NORMAL' in pokes) or (k+'_HERO' in pokes)]:
        twin = k+'_NORMAL' if k+'_NORMAL' in pokes else k+'_HERO'
        pokes[twin]['dupes'] += pokes[k]['dupes']
        del pokes[k]; order.remove(k)

    from collections import Counter
    per_pid = Counter(pokes[k]['pid'] for k in pokes)
    for k in pokes:
        p = pokes[k]
        if per_pid[p['pid']] == 1 and k not in OVERRIDE:
            nm,_ = display_name(p['pid'], '')
            for en, jp in REGION.items():
                if k.endswith('_'+en) or ('_'+en+'_') in k: nm = jp+nm
            p['n'] = nm
        if k in DEFAULT_FORM and p['n'] == DEFAULT_FORM[k].split('（')[0]:
            p['n'] = DEFAULT_FORM[k]
        p['shadow'] = any(d in shadow_ids for d in p['dupes'])

    final = {}
    for k in order:
        p = pokes[k]
        final[k] = {kk:p[kk] for kk in ['n','a','df','h','ty','q','c','eq','ec','shadow','fe']}
        for ov in p['tev']:
            stt = ov.get('stats')
            if not stt: continue
            tev = ov.get('tempEvoId','')
            tag = 'ゲンシ' if tev.endswith('PRIMAL') else 'メガ'
            xy = next((c for c in 'XYZ' if tev.endswith('_' + c)), '')   # メガアブソルZ などの Z も
            mkey = k+'_'+tev.replace('TEMP_EVOLUTION_','')
            if mkey in final: continue
            final[mkey] = {'n':tag+p['n']+xy,'a':stt['baseAttack'],'df':stt['baseDefense'],'h':stt['baseStamina'],
                           'ty':[t.replace('POKEMON_TYPE_','') for t in [ov.get('typeOverride1'),ov.get('typeOverride2')] if t],
                           'q':p['q'],'c':p['c'],'eq':p['eq'],'ec':p['ec'],'shadow':False,'mega':True,'fe':1}

    # ===== ゲーム内公開データに無いポケモンを対戦データの情報元から補う(MANUAL_POKE) =====
    _pvp_by = {p['speciesId']: p for p in pvp}
    for _k, (_sid, _nm, _fe, _ty) in MANUAL_POKE.items():
        if _k in final: continue
        _sp = _pvp_by.get(_sid)
        if not _sp:
            print('警告: MANUAL_POKE の元が対戦データにありません →', _sid); continue
        _bs = _sp['baseStats']
        def _ids(lst, fast, _k=_k):
            out = []
            for m in lst or []:
                mid = m + '_FAST' if fast and not m.endswith('_FAST') else m
                if mid in moves: out.append(mid)
                else: print('警告: MANUAL_POKE のわざがありません →', _k, mid)
            return sorted(out)
        _el = _sp.get('eliteMoves') or []
        _fast = set(_sp.get('fastMoves') or [])
        final[_k] = {'n': _nm, 'a': _bs['atk'], 'df': _bs['def'], 'h': _bs['hp'],
                     'ty': _ty or [t.upper() for t in _sp['types'] if t != 'none'],
                     'q': _ids([m for m in _sp.get('fastMoves') or [] if m not in _el], True),
                     'c': _ids([m for m in _sp.get('chargedMoves') or [] if m not in _el], False),
                     'eq': _ids([m for m in _el if m in _fast], True),
                     'ec': _ids([m for m in _el if m not in _fast], False),
                     'shadow': False, 'fe': _fe}
        print('対戦データの情報元から補完 →', _nm)

    # ===== 実機で確かめた値（verified.py）を最優先で上書き =====
    _ver_same = [k for k, v in verified.VERIFIED.items() if k in final and verified.apply(final[k], v, 'pve')]
    VERIFIED_NOTES.extend(verified.report('ゲーム内データ', _ver_same))

    # ===== 未実装ポケモンの除外（PvPokeのreleasedフラグで判定） =====
    # 照合できたうえで released=False のものだけ除外。照合不能は安全側で残す。
    SPECIAL_PVP = {'MEWTWO_A':'mewtwo_armored'}
    # アンダースコア表記の違いを吸収する補助テーブル（chi_yu ⇔ CHIYU など）
    released_nound = {}
    for sid, rel in released_map.items():
        released_nound.setdefault(sid.replace('_',''), rel)
    def pvp_candidates(key):
        k = key.lower()
        c = [k, k.replace('_alola','_alolan')]
        if k.endswith('_normal'): c.append(k[:-7])
        if k.endswith('_hero'):   c.append(k[:-5])
        c.append(k+'_incarnate')
        if key in SPECIAL_PVP: c.insert(0, SPECIAL_PVP[key])
        # フォルム名を後ろから削って種の本体でも判定（例: calyrex_shadow_rider → calyrex）
        parts = k.split('_')
        while len(parts) > 1:
            parts = parts[:-1]
            c.append('_'.join(parts))
        return c
    excluded = []
    # 除外した未実装ポケモンは捨てずに控えて、図鑑専用の pokedex/unreleased.json へ書き出す
    # (2026-09-04タダシさん指示「動画で実装直前にめちゃめちゃ使う」)。火力・ジム・マックスの各ツールには入れない
    unreleased = {}
    for k in list(final):
        rel = None
        for cand in pvp_candidates(k):
            if cand in released_map:
                rel = released_map[cand]; break
        if rel is None:  # 最後の手段: アンダースコア無視で照合
            rel = released_nound.get(k.lower().replace('_',''))
        if rel is False and k not in MANUAL_RELEASED and k not in news_rel_pve:
            excluded.append(final[k]['n']); unreleased[k] = final.pop(k)
    print(f'未実装として除外: {len(excluded)}種（例: {"、".join(excluded[:6])} …）')

    for k,ms in SUPP_EC.items():
        if k in final:
            for m in ms:
                if m not in final[k]['ec'] and m not in final[k]['c']: final[k]['ec'].append(m)
    for k,ms in SUPP_EQ.items():
        if k in final:
            for m in ms:
                if m not in final[k]['eq'] and m not in final[k]['q']: final[k]['eq'].append(m)
    for k,ms in SUPP_C.items():
        if k in final:
            for m in ms:
                if m not in final[k]['c'] and m not in final[k]['ec']: final[k]['c'].append(m)
        else:
            print('警告: SUPP_C 対象が見つかりません →', k)
    for k,ms in SUPP_Q.items():
        if k in final:
            for m in ms:
                if m not in final[k]['q'] and m not in final[k]['eq']: final[k]['q'].append(m)
        else:
            print('警告: SUPP_Q 対象が見つかりません →', k)
    for k,fix in FORM_MOVE_FIX.items():
        if k in final:
            for m in fix.get('remove', []):
                for slot in ('q','c','eq','ec'):
                    if m in final[k][slot]: final[k][slot].remove(m)
            for m in fix.get('add_ec', []):
                if m not in final[k]['ec'] and m not in final[k]['c']: final[k]['ec'].append(m)
    for k,ms in NOT_ELITE.items():   # 特別枠→通常枠（印を外す）
        if k in final:
            for m in ms:
                if m in final[k]['ec']:
                    final[k]['ec'].remove(m)
                    if m not in final[k]['c']: final[k]['c'].append(m)
    for mkey,(nm,a,df,h,ty,src) in MANUAL_MEGA.items():
        if mkey in final:   # Game Masterに正式収録されたら自動取得値を優先。先行収録の値と違えばお知らせに出す（実装の前後の照らし合わせ）
            g = final[mkey]
            if (g['a'], g['df'], g['h']) != (a, df, h) or list(g['ty']) != list(ty):
                INFO_NOTES.append((None, f'{nm}: 先行収録の値（攻{a}/防{df}/HP{h}/{"/".join(ty)}）とゲーム内公開データの確定値'
                                         f'（攻{g["a"]}/防{g["df"]}/HP{g["h"]}/{"/".join(g["ty"])}）が違う → 確定値を使用。手の表の行は消してよい'))
            continue
        s = final[src]
        final[mkey] = {'n':nm,'a':a,'df':df,'h':h,'ty':ty,'q':s['q'],'c':s['c'],'eq':s['eq'],'ec':s['ec'],
                       'shadow':False,'mega':True,'fe':1}

    # ===== 新メガ・ゲンシの取りこぼし防止（PvPokeフォールバック） =====
    # Game Masterの tempEvoOverrides に未収録の新メガ（メガエアームド・メガライチュウX/Y等）が
    # PvPoke側に先に載ることがあるため、実装済み(released)のものを自動補完する。
    # GMに正式収録されたら自動取得値を優先（キーが既にあればスキップ）。
    for sp in pvp:
        sid = sp.get('speciesId','')
        mm = re.match(r'^(.*?)_(mega(?:_[xyz])?|primal)$', sid)
        if not mm or not released_map.get(sid): continue
        key = sid.upper()
        if key in final: continue
        base_key = mm.group(1).upper().replace('_ALOLAN','_ALOLA')
        src = final.get(base_key)
        if not src:
            print('警告: 新メガの元ポケモンが見つかりません →', sid); continue
        bs = sp.get('baseStats') or {}
        if not all(bs.get(x) for x in ('atk','def','hp')): continue
        kind = mm.group(2)
        xy = next((c for c in 'XYZ' if kind.endswith('_' + c.lower())), '')
        tag = 'ゲンシ' if kind == 'primal' else 'メガ'
        ty = [t.upper() for t in (sp.get('types') or []) if t and t != 'none']
        final[key] = {'n':tag+src['n']+xy,'a':bs['atk'],'df':bs['def'],'h':bs['hp'],
                      'ty':ty or src['ty'],'q':src['q'],'c':src['c'],'eq':src['eq'],'ec':src['ec'],
                      'shadow':False,'mega':True,'fe':1}
        print('PvPokeから新メガ・ゲンシを補完 →', final[key]['n'])

    # ===== メガシンカの追加SPアタック「＋わざ」を紐付け =====
    # ⚠ メガのわざリストは元ポケモンと同じリスト実体を共有している(final[mega]['c'] is final[base]['c'])。
    #   直接appendすると元ポケモンにも増えてしまうので、必ずコピーしてから足すこと。
    #   ここは新メガのフォールバックより後に置く(メガのエントリが全部そろってから紐付けるため)
    _plus_ok = 0
    for _mid, (_mk, *_rest) in MEGA_PLUS_MOVES.items():
        if _mk not in final:
            # 表(mega_plus_info.py)の未実装メガは図鑑の未実装メガのほうに付くので黙って飛ばす
            if _mk not in MEGA_PLUS_INFO: print('警告: ＋わざの対象メガが見つかりません →', _mk, _mid)
            # 実装前のメガの＋わざ(表の威力から作ったもの)はジム・レイドのデータに残さない＝図鑑が「未確定」で出す
            elif _mid in INFO_SUPP: moves.pop(_mid, None)
            continue
        if _mid not in final[_mk]['c'] and _mid not in final[_mk]['ec']:
            final[_mk]['c'] = list(final[_mk]['c']) + [_mid]
        final[_mk]['plus'] = _mid   # 追加SPアタック(3本目)の印。画面のバッジ表示と、ジム挑戦の除外に使う
        _plus_ok += 1
    print(f'メガの追加SPアタック: {_plus_ok}/{len(MEGA_PLUS_MOVES)}匹に紐付け')

    # ===== 伝説・幻の印(lg) =====
    # レイドのランク判定に使う(メガ伝説・ゲンシは★6・HP22500、ふつうのメガは★4・HP9000)。
    # メガ・ゲンシは元のポケモンの分類を引き継ぐ。該当するものだけ lg:1 を持たせる(データを太らせない)
    LG_CLASS = {'POKEMON_CLASS_LEGENDARY', 'POKEMON_CLASS_MYTHIC'}
    pclass = {}
    for e in data:
        ps = e.get('data', {}).get('pokemonSettings')
        if ps and ps.get('pokemonClass'):
            pclass.setdefault(ps['pokemonId'], ps['pokemonClass'])
    for tbl in (final, unreleased):
        for k in tbl:
            base = re.sub(r'_(MEGA(?:_[XY])?|PRIMAL)$', '', k)
            if (pclass.get(base) or pclass.get(base.split('_')[0])) in LG_CLASS:
                tbl[k]['lg'] = 1
    print(f'伝説・幻: {sum(1 for p in final.values() if p.get("lg"))}種'
          f'（うちメガ・ゲンシ {sum(1 for p in final.values() if p.get("lg") and p.get("mega"))}種）')

    # めざめるパワーはタイプ別16種(ノーマル/フェアリーは実在しない)に展開し、
    # ボスごとに最適なタイプで火力評価できるようにする
    HP16 = ['FIGHTING','FLYING','POISON','GROUND','ROCK','BUG','GHOST','STEEL',
            'FIRE','WATER','GRASS','ELECTRIC','PSYCHIC','ICE','DRAGON','DARK']
    if 'HIDDEN_POWER_FAST' in moves:
        base = moves.pop('HIDDEN_POWER_FAST')
        hp_ids = [f'HIDDEN_POWER_{t}_FAST' for t in HP16]
        for t, mid in zip(HP16, hp_ids):
            moves[mid] = {'n': f'めざめるパワー（{TYPE_JA[t]}）', 't': t, 'p': base['p'], 'd': base['d'],
                          'e': base['e'], 'w': base['w'], 'we': base['we']}
        for tbl in (final, unreleased):
            for k in tbl:
                for slot in ('q', 'eq'):
                    if 'HIDDEN_POWER_FAST' in tbl[k][slot]:
                        tbl[k][slot] = [m for m in tbl[k][slot] if m != 'HIDDEN_POWER_FAST'] + hp_ids

    cpm = {}
    for e in data:
        if e['templateId']=='PLAYER_LEVEL_SETTINGS':
            for i,v in enumerate(e['data']['playerLevel']['cpMultiplier'],1): cpm[str(i)]=v
    for l in [x/2 for x in range(3,160,2)]:
        lo,hi=int(l),int(l)+1
        if str(hi) in cpm and str(l) not in cpm:
            cpm[str(l)] = math.sqrt((cpm[str(lo)]**2+cpm[str(hi)]**2)/2)
    TYPES=['NORMAL','FIGHTING','FLYING','POISON','GROUND','ROCK','BUG','GHOST','STEEL','FIRE','WATER','GRASS','ELECTRIC','PSYCHIC','ICE','DRAGON','DARK','FAIRY']
    chart={}
    for e in data:
        d=e.get('data',{})
        if 'typeEffective' in d:
            chart[d['typeEffective']['attackType'].replace('POKEMON_TYPE_','')]=d['typeEffective']['attackScalar']

    # ＋わざの威力: ゲーム内データにイベントのボーナス（グローバルチャレンジなど）が乗っている期間は、発表の威力を 'p' に戻し、
    # いまの値を 'pe' に控える（2026-11-08タダシさん指示「確かでない倍率を勝手に使わない」・あとでイベントボーナスのボタンが使う）
    for _mk, (_b, _raid, *_r) in MEGA_PLUS_INFO.items():
        _mid = plus_id(_b)
        _src = _r[-1] if _r else ''
        if _raid and '公式' in str(_src) and _mid in moves and moves[_mid].get('p') not in (None, _raid):
            moves[_mid]['pe'] = moves[_mid]['p']; moves[_mid]['p'] = float(_raid)
            VERIFIED_NOTES.append(f"{moves[_mid]['n']}: ゲーム内データの威力{moves[_mid]['pe']:g}はイベントのボーナス込みと見て、発表の{_raid}で計算")
    god = json.dumps({'pokemon':final,'moves':moves,'cpm':cpm,'chart':chart,'types':TYPES,'typeJa':TYPE_JA},
                     ensure_ascii=False, separators=(',',':'))

    # ===== 前回データとの差分サマリー（changes.md / godata.json同士で比較） =====
    def load_old():
        try:
            return json.load(open('godata.json', encoding='utf-8'))
        except Exception:
            return None
    old = load_old()
    lines = []
    if old:
        op, np_ = old.get('pokemon',{}), final
        added   = [np_[k]['n'] for k in np_ if k not in op]
        removed = [op[k]['n'] for k in op if k not in np_]
        newshadow = [np_[k]['n'] for k in np_ if k in op and np_[k].get('shadow') and not op[k].get('shadow')]
        statchg = [f"{np_[k]['n']}（攻{op[k]['a']}→{np_[k]['a']} 防{op[k]['df']}→{np_[k]['df']} HP{op[k]['h']}→{np_[k]['h']}）"
                   for k in np_ if k in op and (np_[k]['a'],np_[k]['df'],np_[k]['h'])!=(op[k]['a'],op[k]['df'],op[k]['h'])]
        movechg = []
        for k in np_:
            if k not in op: continue
            newm = (set(np_[k]['q']+np_[k]['c']+np_[k]['eq']+np_[k]['ec'])
                    - set(op[k]['q']+op[k]['c']+op[k]['eq']+op[k]['ec']))
            if newm:
                nm = [moves[m]['n'] if m in moves else m for m in newm]
                movechg.append(f"{np_[k]['n']}：{'、'.join(sorted(nm))}")
        om, nm_ = old.get('moves',{}), moves
        newmoves = [nm_[m]['n'] for m in nm_ if m not in om]
        adjmoves = [f"{nm_[m]['n']}（威力{om[m]['p']}→{nm_[m]['p']}）" for m in nm_ if m in om and nm_[m]['p']!=om[m]['p']]
        head = []   # お知らせの件名に出す要約
        def sec(title, items, cap=30, short=None):
            if items:
                lines.append(f"### {title}（{len(items)}件）")
                lines.extend(f"- {x}" for x in items[:cap])
                if len(items)>cap: lines.append(f"- …他{len(items)-cap}件")
                lines.append("")
                if short: head.append(f"{short}{len(items)}件")
        sec("🆕 新ポケモン・新実装", added, short="新ポケモン")
        sec("🟣 新シャドウ実装", newshadow, short="新シャドウ")
        sec("📊 種族値変更", statchg, short="種族値変更")
        sec("⚔️ 覚える技の追加", movechg, short="技の追加")
        sec("✨ 新しい技", newmoves, short="新しい技")
        sec("🔧 技の威力調整", adjmoves, short="威力調整")
        sec("🗑️ 削除", removed, short="削除")
        print("HEADLINE: " + ("・".join(head) if head else "内部データの調整のみ"))
    # 確定値への切り替えは、前回のデータと値が変わった日だけ知らせる（毎日同じ知らせを出さない）
    notes = [t for mid, t in INFO_NOTES if mid is None or not old or old.get('moves', {}).get(mid) != moves.get(mid)]
    if notes:
        lines += ['### ⚡ メガの＋わざ（ジム・レイド）', ''] + [f'- {x}' for x in notes] + ['']
    if not lines:
        lines = ["データに実質的な変更はありません（CPM表・相性表など内部値のみの差分の可能性）。"]
    _gm_notes = gm_source.notes()   # 取り寄せ先の切り替え・ゲーム内データの更新・止まっている心配
    _gm_notes += VERIFIED_NOTES
    if _gm_notes:
        lines += ['', '### 📦 ゲーム内データ'] + [f'- {x}' for x in _gm_notes]
    open('changes.md','w',encoding='utf-8').write(
        "## データ更新の内容\n\n"
        "この内容はすでにサイトへ反映済みです。読み終わったらこのお知らせを閉じてください。\n"
        "（次の更新のときに自動で閉じるので、そのままでも大丈夫です）\n\n" + "\n".join(lines))

    open('godata.json','w',encoding='utf-8').write(god)
    # 図鑑専用: 未実装ポケモンのジム・レイド側の性能(種族値・タイプ・おぼえるわざ)。わざ定義は godata.json の moves を共用する
    unreleased = {k: v for k, v in unreleased.items() if k not in final}   # 先行収録で実装済みに入れたもの（MANUAL_MEGA 等）は未実装の控えから外す
    open('pokedex/unreleased.json','w',encoding='utf-8').write(
        json.dumps({'pokemon': dict(sorted(unreleased.items()))}, ensure_ascii=False, separators=(',',':')))
    print(f'図鑑専用の未実装ポケモン: {len(unreleased)}種 → pokedex/unreleased.json')
    tpl = open('template.html', encoding='utf-8').read()
    open('dps/index.html','w',encoding='utf-8').write(tpl.replace('__GODATA__', god))
    dup = [(n,ct) for n,ct in Counter(p['n'] for p in final.values()).items() if ct>1]
    if dup: print('警告: 表示名重複 →', dup)
    print(f'完了: {len(final)}種 / シャドウ実装 {sum(1 for p in final.values() if p.get("shadow"))}種 / dps/index.html 出力')

if __name__ == '__main__':
    main()
