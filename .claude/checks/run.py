#!/usr/bin/env python3
"""答え合わせ（見張り役4人目）。使い方: python3 .claude/checks/run.py gbl-engine [...]
すべて合格なら終了コード0。1つでも不合格・実行できなければ1。

gbl-engine:  pvp-tests/engine-test.html（GBLエンジンの実測突き合わせ・7ケース×3項目＝21項目）
iv-calc:     .claude/checks/iv-check.html（個体値チェッカーのCP・順位・逆引き・進化後CP・メガの両立とオールインワン＝18項目）
raid-engine: .claude/checks/raid-check.html（スクショ5例のボスの攻撃時刻＋回帰5通り。基準は raid-baseline.json）
max-attacker:.claude/checks/max-check.html（マックスバトルのアタッカーが「ダメージ最大のマックスわざ」を選ぶか・画面のノーマルアタック／SPの決まり＝10項目）
gym-attack:  .claude/checks/gym-check.html（ジム挑戦の手計算の例・画面の上位30件を別の計算と比べる・確認済みの耐え数＝15項目）
dex-stats:   .claude/checks/dex-check.html（ステータス図鑑の最大CP・メガLv4・最大SCP・タイプ相性・わざ表の数値＝17項目）
exit-rank:   .claude/checks/exit-check.html?only=rank（1ポケモン1ページ用の出口＝画面の数字か。タイプ別火力・耐久指数・ジム防衛・マックスバトル タイプ別＝20項目）
scp-rank:    .claude/checks/scp-check.html（SCPランキングの全件＝GBLシミュレーターの理想個体・図鑑の最大SCP・確認済みの値＝19項目）
box-calc:    .claude/checks/box-check.html（ボックス割引率チェッカーの最安値の表・基準の箱のお得度100%・ゲームの割引率との一致・箱の絵＝12項目）
exit-gbl:    .claude/checks/exit-check.html?only=gbl（同・GBLの環境一覧とロケット団のランキング＝16項目）
rocket-rank: .claude/checks/rocket-check.html（R団戦タイプ別火力の一覧＝別の計算／グラフと1対1ランキングの画像の見出し・重なり・画面との一致＝7項目）
rules-scn:   .claude/checks/rules/scncheck.py（GBLのバトルルールのシナリオ6本＝expected/*.json と突き合わせ）
rules-random:.claude/checks/rules/randcheck.py（同・種1で600戦をランダムに回し、バトルルール違反0か）
mock-sp:     .claude/checks/mock-sp.py --quick（模擬戦を画面ごと回し、SPボタン・メーター・同時発動の順番が崩れないか。広く見るときは --seed N で16戦）
mega-plus-data: .claude/checks/mega-plus-data.py（メガの＋わざ・未実装メガのデータ点検）
mock-skip:   .claude/checks/mock-skip.py --quick（模擬戦を⏸→⏩決断まで／演出中に⏩ で決着まで進め、決着パネル・決着の演出・威力調整・演出の列の空回りが崩れないか。全部見るときは引数なしで4本×3戦）
data-repair-a/b: .claude/checks/data-repair-selftest.py A／B（自動修理が、わざと壊したデータを直せるか・直せない壊し方では止めたままにするか）
data-selftest: .claude/checks/data-inspect-selftest.py（データ更新の自動点検 data_inspect.py が、わざと壊したデータを見逃さないか・壊していないデータで止めないか）
browser-launch: ブラウザを起動する検査が GitHub の実行環境（Linux）でも動く書き方か（--no-sandbox・~/.cache の置き場所）
mega-cap:    .claude/checks/megacap-check.html（メガ・ゲンシのCP自動調整＝PLの下がり方・4ツールのそろい・マスターのPL51まで・ロケット団は不変・枠の表示の27項目）
いずれも画面なしのブラウザで開き、すべて ✅ かを確かめる。
答え（期待値・基準ファイル）を変えるときは、必ずタダシさんに確認してから。
"""
import sys, os, re, socket, subprocess, tempfile, threading, pathlib, functools, http.server, shutil, html

ROOT = pathlib.Path(__file__).resolve().parents[2]
# 画面なし専用のブラウザを優先（通常の Chrome は画面なしモードで終了しないことがある・2026-09-17に確認）
def find_browser():
    import glob
    c = sorted(glob.glob(os.path.expanduser('~/Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell')))
    # GitHub の実行環境（Linux）では毎朝の自動更新が入れる画面なし専用ブラウザ（1ポケモン1ページの前の答え合わせ用）
    c = c or sorted(glob.glob(os.path.expanduser('~/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell'))
                    + glob.glob(os.path.expanduser('~/.cache/ms-playwright/chromium_headless_shell-*/*/headless_shell')))
    return c[-1] if c else '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'


CHROME = find_browser()


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


def serve():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close()
    httpd = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, port


def dump_dom(url, budget_ms=30000):
    prof = tempfile.mkdtemp(prefix='gonavi-check-')
    try:
        head = [] if 'headless-shell' in CHROME else ['--headless=new']
        r = subprocess.run([CHROME] + head + ['--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
                            f'--user-data-dir={prof}', f'--virtual-time-budget={budget_ms}', '--dump-dom', url],
                           capture_output=True, text=True, timeout=120)
        return r.stdout
    finally:
        shutil.rmtree(prof, ignore_errors=True)


def check_gbl_engine(port):
    page = ROOT / 'pvp-tests/engine-test.html'
    if not page.is_file():
        return False, 'pvp-tests/engine-test.html がありません（答え合わせができないため不合格扱い）'
    dom = dump_dom(f'http://127.0.0.1:{port}/pvp-tests/engine-test.html')
    m = re.search(r'<div id="out">(.*?)<script', dom, re.S)
    body = m.group(1) if m else ''
    ok_n, ng_n = body.count('✅'), body.count('❌')
    if 'エラー:' in body or '実行中' in body or not body:
        return False, f'engine-test が最後まで動きませんでした: {html.unescape(re.sub("<[^>]+>", " ", body))[:300]}'
    detail = html.unescape(re.sub(r'<[^>]+>', ' ', body))
    detail = re.sub(r'[ \t]+', ' ', detail)
    if ng_n or ok_n != 21:
        return False, f'engine-test: ✅{ok_n} ❌{ng_n}（21項目すべて✅が合格）\n{detail[:1500]}'
    return True, f'engine-test: 21項目すべて✅'


def page_check(path, min_ok, budget_ms=30000):
    """.claude/checks/ の答え合わせページ（結果を #sum の data-ok／data-ng に書く形）を読む。"""
    def fn(port):
        dom = dump_dom(f'http://127.0.0.1:{port}/{path}', budget_ms)
        m = re.search(r'id="sum" data-ok="(\d+)" data-ng="(\d+)"', dom)
        body = re.search(r'<div id="out">(.*?)<iframe', dom, re.S)
        detail = html.unescape(re.sub(r'<[^>]+>', '\n', body.group(1) if body else dom[:500]))
        detail = '\n'.join(l for l in detail.split('\n') if l.strip())
        if not m:
            return False, f'{path} が最後まで動きませんでした\n{detail[:800]}'
        okn, ngn = int(m.group(1)), int(m.group(2))
        if ngn or okn < min_ok:
            return False, f'{path}: ✅{okn} ❌{ngn}（{min_ok}項目以上すべて✅が合格）\n' + '\n'.join(l for l in detail.split('\n') if '❌' in l or '実行エラー' in l)[:1500]
        return True, f'{path}: {okn}項目すべて✅'
    return fn


def check_mock_fx(port):
    """模擬戦の通しテスト（.claude/checks/mock-fx.py）。自前でサーバーを立てるので port は使わない。
    ①スタート→すぐ⇄交代 で「交代のあとにVSがまた流れない」
    ②✕終了→もう一度スタート で「押していない交代が再現されない」
    この2つは何度も再発した症状なので、保存のたびに機械で確かめる（2026-09-20タダシさん指示）"""
    f = ROOT / '.claude/checks/mock-fx.py'
    if not f.is_file():
        return False, '.claude/checks/mock-fx.py がありません（答え合わせができないため不合格扱い）'
    try:
        r = subprocess.run(['python3', str(f)], capture_output=True, text=True, timeout=300)
    except subprocess.TimeoutExpired:
        return False, '模擬戦の通しテストが時間内に終わりませんでした'
    tail = '\n'.join(l for l in r.stdout.strip().split('\n') if l.strip())[-700:]
    if r.returncode == 0:
        return True, '模擬戦の通し（交代のあとのVS・終了後の手の残り）2項目とも✅'
    return False, '模擬戦の通しテストが不合格\n' + tail


def sub_check(rel, args, label, timeout=600):
    """自前でブラウザを立てる検査(.claude/checks/rules/*.py)を子プロセスで流す。終了コード0が合格。"""
    def fn(port):
        f = ROOT / rel
        if not f.is_file():
            return False, f'{rel} がありません（答え合わせができないため不合格扱い）'
        try:
            r = subprocess.run(['python3', str(f)] + args, capture_output=True, text=True, timeout=timeout)
        except subprocess.TimeoutExpired:
            return False, f'{label}が時間内に終わりませんでした'
        out = '\n'.join(l for l in (r.stdout + r.stderr).strip().split('\n') if l.strip())
        if r.returncode == 0:
            return True, label + ': ' + out[-300:].replace('\n', ' ／ ')
        return False, label + 'が不合格\n' + out[-1200:]
    return fn


LAUNCH_FILES = ['.claude/checks/*.py', '.claude/checks/rules/*.py', 'data_inspect.py', 'pokepage/collect/*.py',
                '*.py', 'iv-checker/*.py', 'gym-attack/*.py', 'gym-defense/*.py', 'max-battle/*.py', '.github/*.py']   # GitHub で動くスクリプト


def launch_problems(name, text):
    """画面なしブラウザの起動の抜け（2026-12-05: GitHub の実行環境＝Linux で、模擬戦・バトルルールの検査が12/3から毎回
    「結果を取り出せませんでした」で落ち、毎朝の公開を止めていた）。Linux では --no-sandbox が無いとブラウザが起動せず、
    Mac の置き場所（~/Library/Caches）しか探さないとブラウザが見つからない。手元（Mac）ではどちらも起きないので見落とす"""
    out = []
    n_dump = text.count("'--dump-dom'")
    if n_dump and text.count("'--no-sandbox'") < n_dump:
        out.append(f'{name}: 起動の指定に --no-sandbox が無い呼び出しがある（--dump-dom {n_dump}か所・--no-sandbox {text.count(chr(39) + "--no-sandbox" + chr(39))}か所）')
    if '~/Library/Caches/ms-playwright' in text and '~/.cache/ms-playwright' not in text:
        out.append(f'{name}: ブラウザを Mac の置き場所でしか探していない（Linux の ~/.cache/ms-playwright も探す）')
    # このMacのフォルダの決め打ち（2026-12-08: mock-fx が ROOT を /Users/… に決め打ちしていて、GitHub 上だけページが開けず毎朝の公開を止めていた）
    if re.search(r"['\"]/Users/", text) or re.search(r"ROOT\s*=\s*(pathlib\.)?Path\(\s*['\"]/", text):
        out.append(f'{name}: フォルダの場所を文字で決め打ちしている（GitHub の実行環境には無い場所。__file__ から求める）')
    return out


def check_browser_launch(port):
    """ブラウザを起動する検査が GitHub の実行環境（Linux）でも動く書き方か。わざと壊した文で検査自体も確かめる"""
    bad = launch_problems('（自己点検）', "subprocess.run([c, '--disable-gpu', '--dump" + "-dom', u]) '~/Library/Caches/ms-play" + "wright' ROOT = '/Us" + "ers/x'")
    if len(bad) != 3:
        return False, '検査そのものが壊れた書き方を見つけられない（自己点検が不合格）'
    probs, n = [], 0
    for pat in LAUNCH_FILES:
        for f in sorted(ROOT.glob(pat)):
            n += 1
            probs += launch_problems(str(f.relative_to(ROOT)), f.read_text(encoding='utf-8', errors='ignore'))
    if probs:
        return False, '\n'.join(probs)
    return True, f'ブラウザを起動する{n}ファイルが Linux でも動く書き方'


CHECKS = {
    'gbl-engine': check_gbl_engine,
    'browser-launch': check_browser_launch,
    # バトルルールの検査(2026-09-22): シナリオ6本＝期待値との突き合わせ／ランダム＝種固定で600戦回して違反0
    'rules-scn': sub_check('.claude/checks/rules/scncheck.py', [], 'バトルルールのシナリオ検査'),
    'rules-random': sub_check('.claude/checks/rules/randcheck.py', ['--n', '600', '--seed', '1', '--ms', '60000'], 'バトルルールのランダム検査'),
    'iv-calc': page_check('.claude/checks/iv-check.html', 29),
    'mega-cap': page_check('.claude/checks/megacap-check.html', 31, 60000),
    'raid-engine': page_check('.claude/checks/raid-check.html', 10),
    'max-attacker': page_check('.claude/checks/max-check.html', 10),
    'gym-attack': page_check('.claude/checks/gym-check.html', 15, 60000),
    'dex-stats': page_check('.claude/checks/dex-check.html', 17, 60000),
    'mock-fx': check_mock_fx,
    # 模擬戦のSPアタックの通し検査(2026-09-24): 押した瞬間の演出・メーターの順番・同時発動・止まらない など。保存前は短い版(2戦)
    'mock-sp': sub_check('.claude/checks/mock-sp.py', ['--quick'], '模擬戦のSPアタックの通し検査'),
    # ⏩決断まで・⏸の通し検査(2026-09-25の点検で見つけた3件の再発防止): 決着パネルが出る・威力調整を通る・演出の列が空回りしない
    'mock-skip': sub_check('.claude/checks/mock-skip.py', ['--quick'], '模擬戦の⏩決断まで・⏸の通し検査'),
    # 模擬戦をランダムな操作で通す(2026-12-11の点検で「巻き戻しで最初まで戻すとVSの演出が遅れる」を見つけた種7)。演出の取りこぼし・止まる・エラーを見る
    'mock-random': sub_check('.claude/checks/mock-random.py', ['--seed', '7'], '模擬戦のランダム操作の通し検査', 300),
    # メガの＋わざ・未実装メガのデータ点検(2026-10-14): 半角＋・表の＋わざ・発表値・実装前メガの漏れ・名前の重複
    'mega-plus-data': sub_check('.claude/checks/mega-plus-data.py', [], 'メガの＋わざのデータ点検', 120),
    'exit-rank': page_check('.claude/checks/exit-check.html?only=rank', 20, 120000),
    # SCPランキング(2026-11-11): 全件を GBLシミュレーターの rank1(PL51)・ステータス図鑑の maxScp(PL50)と突き合わせる
    'scp-rank': page_check('.claude/checks/scp-check.html', 19, 120000),
    # ボックス割引率チェッカー(2026-11-12): 主要6つだけで数える・最安値の表・基準の箱は100%
    'box-calc': page_check('.claude/checks/box-check.html', 12, 60000),
    'exit-gbl': page_check('.claude/checks/exit-check.html?only=gbl', 16, 300000),
    # R団戦タイプ別火力・ロケット団 1対1ランキングの画像(2026-10-23の点検): 一覧＝別の計算・グラフの見出しの重なり・画像＝画面・見出しの人と何匹目
    # データ更新の自動点検そのものの点検（わざとデータを壊して見逃さないか・2026-12-02）
    'data-selftest': sub_check('.claude/checks/data-inspect-selftest.py', [], 'データ点検の点検', 900),
    # 自動修理（data_inspect.py --fix）が、わざと壊したデータを本当に直せるか・直せないものは止めたままにするか（2026-12-02）
    'data-repair-a': sub_check('.claude/checks/data-repair-selftest.py', ['A'], '自動修理の点検A', 900),
    'data-repair-b': sub_check('.claude/checks/data-repair-selftest.py', ['B'], '自動修理の点検B', 900),
    'rocket-rank': page_check('.claude/checks/rocket-check.html', 7, 300000),
}


def main(names):
    if not os.path.exists(CHROME):
        print('Chrome が見つからないため答え合わせができません（不合格扱い）'); return 1
    httpd, port = serve()
    bad = 0
    try:
        for n in names:
            fn = CHECKS.get(n)
            if not fn:
                print(f'✖ {n}: 答え合わせの名前が見つかりません'); bad += 1; continue
            try:
                ok, msg = fn(port)
            except Exception as e:
                ok, msg = False, f'実行エラー {type(e).__name__}: {e}'
            print(('✔ ' if ok else '✖ ') + n + ': ' + msg)
            bad += 0 if ok else 1
    finally:
        httpd.shutdown()
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:] or list(CHECKS)))
