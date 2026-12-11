// GBLシミュレーター(/gbl/)とロケット団対策(/rocket/)の共通アプリ本体。
// 2ページは見た目・入口が別のツールだが、計算と画面の中身はこの1ファイルを共有する。
// ページの違いは PAGE_ROCKET / PAGE_BLOG で分岐する(各ページの index.html が読み込み前にフラグを立てる)
const PAGE_ROCKET = !!window.PAGE_ROCKET;
const PAGE_BLOG = !!window.PAGE_BLOG;   // 対戦記録ページ(/battlelog/)。モードは 'blog' に固定

// ---- 画面の骨組み(両ページ共通。ここで注入して二重管理を防ぐ) ----
document.getElementById('app').innerHTML = `
<div class="wrap">
<header>
  <nav class="sitenav" aria-label="サイト内メニュー" data-snap-skip><a href="/">ツール一覧</a><a href="/guide/">読み物</a><a href="/about/">運営者情報</a></nav>
  <div class="eyebrow eb-gbl">Pok&eacute;mon GO Battle League</div>
  <h1><span class="wmksuf">GBL</span> <b class="wmk" data-tool="gbl">シミュレーター</b></h1>
  <p class="intro1" id="intro1">GOバトルリーグの対戦を、１ターンずつ再現します。</p>
  <p class="intro" id="intro">GOバトルリーグの対面を１ターンずつ再現するシミュレーターです。1対1の勝ち負けとタイムラインのほか、環境上位との一覧、苦手な相手の対策さがし、パーティの穴チェック、3対3の模擬戦まで１つの画面で使えます。リーグを選んでポケモンを入れると定番のわざ構成が自動で入り、すぐに結果が出ます。</p>
  <div id="themesw"></div>
</header>

<div class="adslot" data-ad="top" data-snap-skip></div>

<div class="easyrow"><button class="easybtn" id="easybtn" title="はじめての方向けの案内。質問に答えると、目的に合った画面へ設定済みの状態で移動します"><span class="lf">🔰</span>かんたん案内</button></div>

<div class="leagues" id="leagues">
  <button class="lgbtn" data-cap="1500" aria-pressed="true" title="CP1500以下で戦うリーグ">スーパー</button>
  <button class="lgbtn" data-cap="2500" aria-pressed="false" title="CP2500以下で戦うリーグ">ハイパー</button>
  <button class="lgbtn" data-cap="0" aria-pressed="false" title="CP制限なしのリーグ">マスター</button>
  <button class="lgbtn" id="cupTab" aria-pressed="false" title="特殊レギュレーションの一覧を開く">特殊カップ</button>
</div>
<div class="popwin cupwin" id="cupwin" style="display:none">
  <div class="popttl">特殊カップを選ぶ</div>
  <div class="slots cupslots" id="cupslots"></div>
  <button class="pasttab" id="pasttab" aria-expanded="false" title="過去に開催された特殊カップの環境。そのカップが最後に開催されたときの上位100匹を残してあります">🕘 過去のカップ</button>
  <div class="slots cupslots pastslots" id="pastslots" style="display:none"></div>
</div>

<!-- 2026-09-11タダシさん選択(D案): 1行目=分析4つ／2行目=模擬戦(横長)＋対戦記録・ロケット団戦(小さな四角いリンク)。
     「じっくり分析する」「実戦を戦う」の見出しは廃止 -->
<div class="modes" id="modes">
  <button data-m="duel" aria-pressed="true" title="1匹どうしの対面を、わざ・個体値・シールドまで指定して詳しくシミュレートする">1対1シミュ</button>
  <button data-m="multi" aria-pressed="false" title="じぶんのポケモンを環境上位50匹と一括対戦">環境一覧</button>
  <button data-m="counter" aria-pressed="false" title="あいてに勝てるポケモン（対策）を環境上位から総当たりで探す">対策さがし</button>
  <button data-m="party" aria-pressed="false" title="パーティ3匹で環境上位に何匹勝てるかを調べ、穴(3匹とも負ける相手)を洗い出す">パーティ診断</button>
  <div class="mrow2">
    <button class="mockhero" data-m="mock" aria-pressed="false" title="じぶん3匹×あいて3匹の対人戦を通しでシミュレート。SPアタック・シールド・交代を、決断の場面ごとに自分で選べます。大会・チャレンジと同じ「6匹を見せ合って3匹を選出する」形式でも戦えます"><span class="pl">▶</span><span class="tx"><b class="t1">模擬戦</b><span class="t2">3対3／6匹→3匹</span></span></button>
    <button data-m="blog" aria-pressed="false" title="GBLで戦った相手のパーティを記録して、自分のレート帯の環境(採用率)と刺さるポケモンを分析する">対戦記録</button>
    <button data-m="rocket" aria-pressed="false" title="GOロケット団(したっぱ/リーダー/サカキ)との戦いを再現する。相手はSPアタックのあと動けなくなる(硬直)">ロケット団戦</button>
  </div>
</div>

<div class="rocket" id="rocket" style="display:none">
  <div class="rkrow rkmoderow">
    <div class="opts rkmode" id="rkmode">
      <button data-v="0" aria-pressed="true" title="1匹どうしの対面だけを計算します">1対1モード</button><button class="mockhero" data-v="1" aria-pressed="false" title="じぶんの3匹とあいての手持ちを、倒れたら次…と通しで戦います。SPアタックを撃つ・温存する・シールドを使う・交代するを、決断の場面ごとに自分で選べます"><span class="pl">▶</span><span class="tx"><b class="t1">模擬戦モード</b><span class="t2">実戦形式で3匹の通しをためす</span></span></button>
    </div>
  </div>
  <div class="rkrow">
    <span class="lbl">あいて</span>
    <div class="opts rkkind" id="rkkind">
      <button data-v="grunt" aria-pressed="true" title="したっぱ・ムサシ・コジロウ。シールドを使いません">したっぱ</button><button data-v="leader" aria-pressed="false" title="シエラ・クリフ・アルロ。こちらの最初の2発のSPアタックを必ずシールドで防ぎます">リーダー</button><button data-v="boss" aria-pressed="false" title="サカキ。こちらの最初の2発のSPアタックを必ずシールドで防ぎます">サカキ</button>
    </div>
  </div>
  <div class="rkroster" id="rkroster" style="display:none">
    <div class="rkrow">
      <span class="lbl">だれと</span>
      <div class="opts rkwho" id="rkwho"></div>
    </div>
    <div class="rklineup" id="rklineup"></div>
  </div>
  <div class="rkrow rksep" id="rkenterrow">
    <span class="lbl" title="この対面が始まった時点で、あいてが動けない状態かどうか">敵硬直</span>
    <div class="opts rkenter" id="rkenter">
      <button data-v="first" aria-pressed="true" title="開幕から出ている1匹目。硬直なしで動き出します">開幕</button><button data-v="ko" aria-pressed="false" title="ポケモンが倒れて（自分or敵）次が出てきた直後。あいては4秒(8ターン)動けません">撃破後</button><button data-v="swap" aria-pressed="false" title="自分から交代した直後。あいては4.5秒(9ターン)動けませんが、自分も0.5秒(1ターン)動けません">交代後</button>
    </div>
  </div>
  <!-- 1対1のときだけ: 対策(おすすめランキング / シミュレート)と絞り込み -->
  <div class="rkrow rkviewrow rksep" id="rkviewrow" style="display:none">
    <span class="lbl">対策</span>
    <div class="opts" id="rkviewbtns">
      <button data-v="power" aria-pressed="true" title="ノーマルアタックだけで攻撃したとき、火力が高い順に並べます">火力</button><button data-v="safe" aria-pressed="false" title="あいてのノーマルアタックで先に倒されない中から、火力が高い順に並べます">高火力＋安定</button><button data-v="sim" aria-pressed="false" title="1匹どうしの対面を1ターンずつ詳しく計算します">シミュレート</button>
    </div>
    <button class="mdettab" id="rksimdet" aria-expanded="false" style="display:none" title="こまかい設定（敵硬直・能力変化わざ）を開きます"><i class="gear">⚙</i> 詳細</button>
  </div>
  <!-- シミュレート表示の「⚙ 詳細」の中身(敵硬直の行と能力変化わざをここへ移す) -->
  <div class="rkentbox" id="rksimbox" style="display:none"></div>
</div>


<div class="duel">
  <div class="side mine" id="sideL">
    <h2>じぶん<button class="shadowtab" aria-pressed="false" aria-label="シャドウ" title="シャドウ（攻撃1.2倍・防御5/6）としてシミュレートする"><i class="shadowmark"></i></button></h2>
    <div class="sugg"><input type="text" placeholder="ポケモン名" autocomplete="off"><div class="sugg-list"></div></div>
    <div class="opts mypkbar"><button class="mypktab" aria-pressed="false" title="★登録したポケモンの一覧を開く">★登録リスト</button></div>
    <div class="popwin mypklist" style="display:none"></div>
    <div class="pkview" style="display:none">
      <div class="pkhead"><span class="nm"></span><span class="ticons"></span><span class="scp" title="SCP＝攻撃・防御・HPを総合した対戦(PvP)向けの評価値です。この値が最大になる個体が理想個体です"></span><button class="savepk" title="このポケモン(個体値・わざ込み)を登録し、「★登録リスト」タブから1タップで呼び出せます">★登録</button></div>
      <div class="ivline"></div>
      <div class="smaxwrap" style="display:none">
        <div class="opts smax">
          <button data-lv="52" title="メガLv4(スーパーマックスレベル)でPL上限+2(52まで)">メガ<wbr>Lv4</button><button data-lv="53" title="メガLv4+最高の相棒でPL上限53まで">メガLv4<wbr>＋相棒</button><button data-lv="55" title="イベントのメガシンカCPブースト中はPL上限+5(55まで。最高の相棒でも55が上限)">CP<wbr>ブースト<small>イベント<wbr>ボーナス</small></button>
        </div>
      </div>
      <div class="mlvwrap" style="display:none"><div class="megalv"><span class="mlvl" title="メガシンカの追加SPアタック（わざ名の最後が「＋」）は、メガレベルが上がるほど威力が上がります。Lv1=1.0倍 ／ Lv2(高レベル)=1.1倍 ／ Lv3(マックス)=1.2倍 ／ Lv4(スーパーマックス)=1.3倍。既定はLv4です。ほかのわざには効きません">メガLv</span><span class="mlvseg"><button type="button" data-lv="1">1</button><button type="button" data-lv="2">2</button><button type="button" data-lv="3">3</button><button type="button" data-lv="4" aria-pressed="true">4</button></span><span class="mlvnote">＋わざの威力だけ変わります</span></div></div>
      <div class="spqwrap"><div class="megalv spq"><span class="mlvl" title="SPアタックのミニゲーム(アイコンをタップする画面)の出来。EXCELLENT=100%／GREAT=75%／NICE=50%／何も取れない=25%の威力になります(ゲーム内公開データ)。この側のSPアタック全部に効きます。既定は100%">SPの出来</span><span class="mlvseg"><button type="button" data-pw="1" aria-pressed="true">100</button><button type="button" data-pw="0.75">75</button><button type="button" data-pw="0.5">50</button><button type="button" data-pw="0.25">25</button></span><span class="mlvnote">％ ＝ EXCELLENT／GREAT／NICE／最低</span></div></div>
      <select class="selFast" title="ノーマルアタック"></select>
      <select class="selC1" title="SPアタック"></select>
      <div class="c2row"><select class="selC2" title="SPアタック2（わざ開放で覚えさせた2本目。選ぶと対面ごとに2本を使い分けます）"></select><button class="c2clear" style="display:none" title="SPアタック2を外す（1本に戻す）">×</button></div>
      <div class="plusbox"></div>
      <div class="bluffwrap" style="display:none">
        <label class="f" title="消費ゲージの少ないSPアタックを撃って、相手にシールドを使わせる駆け引き">ブラフ</label>
        <div class="opts bluff">
          <button data-v="0" aria-pressed="true" title="ブラフはせず、常にダメージ効率が高いSPを撃つ">しない</button><button data-v="1" aria-pressed="false" title="相手にシールドが残っている間は、消費の軽いSPを撃ってシールドを使わせにいく">する</button>
        </div>
      </div>
      <label class="f">個体値・PL</label>
      <div class="opts ivmode">
        <button data-v="auto" aria-pressed="true" title="リーグ上限内でSCPが最大になる理想個体値を自動計算">理想(自動)</button><button data-v="manual" aria-pressed="false" title="手持ちポケモンの個体値とPLを入力">ﾏﾆｭｱﾙ</button>
      </div>
      <div class="popwin custIv" style="display:none">
        <div class="popttl ivpresetttl">入手別の1位個体（タップで反映）</div>
        <div class="slots ivpresets">
          <button data-f="5" title="交換入手(個体値の下限5)の中での1位個体">大親友交換</button><button data-f="6" title="シャドウレイド産(下限6)の中での1位個体">シャドウレイド</button><button data-f="10" title="レイド・ふか・リワード産(下限10)の中での1位個体">レイド/ふか/リワード</button>
        </div>
        <div class="popttl" style="margin-top:10px">手動入力（PLは自動調整）</div>
        <div class="ivgrid">
          <label>攻撃<input type="number" class="ivA" min="0" max="15" inputmode="numeric"></label>
          <label>防御<input type="number" class="ivD" min="0" max="15" inputmode="numeric"></label>
          <label>HP<input type="number" class="ivH" min="0" max="15" inputmode="numeric"></label>
          <label>PL<input type="number" class="ivL" min="1" max="51" step="0.5" inputmode="decimal"></label>
        </div>
        <div class="ivnote"></div>
      </div>
      <label class="f">シールド</label>
      <div class="opts sh shields">
        <button data-v="2" aria-pressed="true">2枚</button><button data-v="1" aria-pressed="false">1枚</button><button data-v="0" aria-pressed="false">0枚</button><button data-v="plan" aria-pressed="false" title="敵のSPアタック何発目で使うかを自由に指定">ﾏﾆｭｱﾙ</button>
      </div>
      <div class="popwin custShield" style="display:none">
        <div class="popttl">SPアタック何発目で使う？</div>
        <div class="slots shslots">
          <button data-slot="1">1発目</button><button data-slot="2">2発目</button><button data-slot="3">3発目</button><button data-slot="4">4発目</button><button data-slot="5">5発目</button><button data-slot="6">6発目〜</button>
        </div>
      </div>
      <label class="f">SPアタックタイミング</label>
      <div class="opts timing">
        <button data-v="never" aria-pressed="false" style="display:none" title="SPアタックを撃たずにノーマルアタックだけで戦う">撃たない</button><button data-v="optimal" aria-pressed="true" title="相手のノーマルアタックの最終ターンに合わせて撃つ(上級者の動き)">最適</button><button data-v="asap" aria-pressed="false" title="ゲージが溜まりしだいすぐ撃つ">最短</button><button data-v="sync" aria-pressed="false" title="相手がSPアタックを撃つターンに合わせて撃つ(先に当たるのは攻撃の実数値が高いほう)。相手が撃たないままゲージが満タンになったら合わせるのをやめて撃つ">同時</button><button data-v="stock" aria-pressed="false" style="display:none" title="自分の能力が下がるわざを2発分ためてから2連射します（ためても2発分に届かないわざはゲージが無駄になる一歩手前まで）。実戦の「ためて連続で撃って交代」の撃ち方です。2連射のあとは最適と同じ撃ち方に戻ります">溜め打ち</button><button data-v="plan" aria-pressed="false" title="打つターンを自由に指定">ﾏﾆｭｱﾙ</button>
      </div>
      <label class="f">連戦</label>
      <div class="opts carry">
        <button data-v="off" aria-pressed="true" title="満タン・ゲージ0の状態から開始する">なし</button><button data-v="on" aria-pressed="false" title="前の対面から引き継いだHP・ゲージで開始する">設定する</button>
      </div>
      <div class="popwin custCarry" style="display:none">
        <div class="popttl">開始HP％とゲージを指定</div>
        <div class="cgrid">
          <label>開始HP（％）<input type="number" class="cHp" min="1" max="100" inputmode="numeric"></label>
          <label>開始ゲージ<input type="number" class="cEn" min="0" max="100" inputmode="numeric"></label>
        </div>
        <div class="slots cpre">
          <button data-hp="100">HP満タン</button><button data-hp="75">HP75%</button><button data-hp="50">HP50%</button><button data-hp="25">HP25%</button>
        </div>
      </div>
      <div class="popwin custSp" style="display:none">
        <div class="popttl">発ごとのSP設定</div>
        <div class="legend"></div>
        <div class="sprows"></div>
      </div>
    </div>
  </div>
  <div class="side foe" id="sideR">
    <h2>あいて<button class="shadowtab" aria-pressed="false" aria-label="シャドウ" title="シャドウ（攻撃1.2倍・防御5/6）としてシミュレートする"><i class="shadowmark"></i></button></h2>
    <div class="sugg"><input type="text" placeholder="ポケモン名" autocomplete="off"><div class="sugg-list"></div></div>
    <div class="opts mypkbar"><button class="mypktab" aria-pressed="false" title="★登録したポケモンの一覧を開く">★登録リスト</button></div>
    <div class="popwin mypklist" style="display:none"></div>
    <div class="pkview" style="display:none">
      <div class="pkhead"><span class="nm"></span><span class="ticons"></span><span class="scp" title="SCP＝攻撃・防御・HPを総合した対戦(PvP)向けの評価値です。この値が最大になる個体が理想個体です"></span><button class="savepk" title="このポケモン(個体値・わざ込み)を登録し、「★登録リスト」タブから1タップで呼び出せます">★登録</button></div>
      <div class="ivline"></div>
      <div class="smaxwrap" style="display:none">
        <div class="opts smax">
          <button data-lv="52" title="メガLv4(スーパーマックスレベル)でPL上限+2(52まで)">メガ<wbr>Lv4</button><button data-lv="53" title="メガLv4+最高の相棒でPL上限53まで">メガLv4<wbr>＋相棒</button><button data-lv="55" title="イベントのメガシンカCPブースト中はPL上限+5(55まで。最高の相棒でも55が上限)">CP<wbr>ブースト<small>イベント<wbr>ボーナス</small></button>
        </div>
      </div>
      <div class="mlvwrap" style="display:none"><div class="megalv"><span class="mlvl" title="メガシンカの追加SPアタック（わざ名の最後が「＋」）は、メガレベルが上がるほど威力が上がります。Lv1=1.0倍 ／ Lv2(高レベル)=1.1倍 ／ Lv3(マックス)=1.2倍 ／ Lv4(スーパーマックス)=1.3倍。既定はLv4です。ほかのわざには効きません">メガLv</span><span class="mlvseg"><button type="button" data-lv="1">1</button><button type="button" data-lv="2">2</button><button type="button" data-lv="3">3</button><button type="button" data-lv="4" aria-pressed="true">4</button></span><span class="mlvnote">＋わざの威力だけ変わります</span></div></div>
      <div class="spqwrap"><div class="megalv spq"><span class="mlvl" title="SPアタックのミニゲーム(アイコンをタップする画面)の出来。EXCELLENT=100%／GREAT=75%／NICE=50%／何も取れない=25%の威力になります(ゲーム内公開データ)。この側のSPアタック全部に効きます。既定は100%">SPの出来</span><span class="mlvseg"><button type="button" data-pw="1" aria-pressed="true">100</button><button type="button" data-pw="0.75">75</button><button type="button" data-pw="0.5">50</button><button type="button" data-pw="0.25">25</button></span><span class="mlvnote">％ ＝ EXCELLENT／GREAT／NICE／最低</span></div></div>
      <select class="selFast" title="ノーマルアタック"></select>
      <select class="selC1" title="SPアタック"></select>
      <div class="c2row"><select class="selC2" title="SPアタック2（わざ開放で覚えさせた2本目。選ぶと対面ごとに2本を使い分けます）"></select><button class="c2clear" style="display:none" title="SPアタック2を外す（1本に戻す）">×</button></div>
      <div class="plusbox"></div>
      <div class="bluffwrap" style="display:none">
        <label class="f" title="消費ゲージの少ないSPアタックを撃って、相手にシールドを使わせる駆け引き">ブラフ</label>
        <div class="opts bluff">
          <button data-v="0" aria-pressed="true" title="ブラフはせず、常にダメージ効率が高いSPを撃つ">しない</button><button data-v="1" aria-pressed="false" title="相手にシールドが残っている間は、消費の軽いSPを撃ってシールドを使わせにいく">する</button>
        </div>
      </div>
      <label class="f">個体値・PL</label>
      <div class="opts ivmode">
        <button data-v="auto" aria-pressed="true" title="リーグ上限内でSCPが最大になる理想個体値を自動計算">理想(自動)</button><button data-v="manual" aria-pressed="false" title="手持ちポケモンの個体値とPLを入力">ﾏﾆｭｱﾙ</button>
      </div>
      <div class="popwin custIv" style="display:none">
        <div class="popttl ivpresetttl">入手別の1位個体（タップで反映）</div>
        <div class="slots ivpresets">
          <button data-f="5" title="交換入手(個体値の下限5)の中での1位個体">大親友交換</button><button data-f="6" title="シャドウレイド産(下限6)の中での1位個体">シャドウレイド</button><button data-f="10" title="レイド・ふか・リワード産(下限10)の中での1位個体">レイド/ふか/リワード</button>
        </div>
        <div class="popttl" style="margin-top:10px">手動入力（PLは自動調整）</div>
        <div class="ivgrid">
          <label>攻撃<input type="number" class="ivA" min="0" max="15" inputmode="numeric"></label>
          <label>防御<input type="number" class="ivD" min="0" max="15" inputmode="numeric"></label>
          <label>HP<input type="number" class="ivH" min="0" max="15" inputmode="numeric"></label>
          <label>PL<input type="number" class="ivL" min="1" max="51" step="0.5" inputmode="decimal"></label>
        </div>
        <div class="ivnote"></div>
      </div>
      <label class="f">シールド</label>
      <div class="opts sh shields">
        <button data-v="2" aria-pressed="true">2枚</button><button data-v="1" aria-pressed="false">1枚</button><button data-v="0" aria-pressed="false">0枚</button><button data-v="plan" aria-pressed="false" title="敵のSPアタック何発目で使うかを自由に指定">ﾏﾆｭｱﾙ</button>
      </div>
      <div class="popwin custShield" style="display:none">
        <div class="popttl">SPアタック何発目で使う？</div>
        <div class="slots shslots">
          <button data-slot="1">1発目</button><button data-slot="2">2発目</button><button data-slot="3">3発目</button><button data-slot="4">4発目</button><button data-slot="5">5発目</button><button data-slot="6">6発目〜</button>
        </div>
      </div>
      <label class="f">SPアタックタイミング</label>
      <div class="opts timing">
        <button data-v="never" aria-pressed="false" style="display:none" title="SPアタックを撃たずにノーマルアタックだけで戦う">撃たない</button><button data-v="optimal" aria-pressed="true" title="相手のノーマルアタックの最終ターンに合わせて撃つ(上級者の動き)">最適</button><button data-v="asap" aria-pressed="false" title="ゲージが溜まりしだいすぐ撃つ">最短</button><button data-v="sync" aria-pressed="false" title="相手がSPアタックを撃つターンに合わせて撃つ(先に当たるのは攻撃の実数値が高いほう)。相手が撃たないままゲージが満タンになったら合わせるのをやめて撃つ">同時</button><button data-v="stock" aria-pressed="false" style="display:none" title="自分の能力が下がるわざを2発分ためてから2連射します（ためても2発分に届かないわざはゲージが無駄になる一歩手前まで）。実戦の「ためて連続で撃って交代」の撃ち方です。2連射のあとは最適と同じ撃ち方に戻ります">溜め打ち</button><button data-v="plan" aria-pressed="false" title="打つターンを自由に指定">ﾏﾆｭｱﾙ</button>
      </div>
      <label class="f">連戦</label>
      <div class="opts carry">
        <button data-v="off" aria-pressed="true" title="満タン・ゲージ0の状態から開始する">なし</button><button data-v="on" aria-pressed="false" title="前の対面から引き継いだHP・ゲージで開始する">設定する</button>
      </div>
      <div class="popwin custCarry" style="display:none">
        <div class="popttl">開始HP％とゲージを指定</div>
        <div class="cgrid">
          <label>開始HP（％）<input type="number" class="cHp" min="1" max="100" inputmode="numeric"></label>
          <label>開始ゲージ<input type="number" class="cEn" min="0" max="100" inputmode="numeric"></label>
        </div>
        <div class="slots cpre">
          <button data-hp="100">HP満タン</button><button data-hp="75">HP75%</button><button data-hp="50">HP50%</button><button data-hp="25">HP25%</button>
        </div>
      </div>
      <div class="popwin custSp" style="display:none">
        <div class="popttl">発ごとのSP設定</div>
        <div class="legend"></div>
        <div class="sprows"></div>
      </div>
    </div>
  </div>
</div>

<div class="multi" id="multi" style="display:none"></div>
<div class="multi" id="counter" style="display:none"></div>
<div class="multi" id="party" style="display:none">
  <div class="phead">
    <!-- 見出しは「自分のパーティ」(2026-08-13タダシさん指示)。
         旧「パーティ3匹の穴チェック」の"穴チェック"は下の図の見出しに移ったので、この画面の
         入り口としては「自分のパーティを入れる場所」であることだけを言う。
         「0匹＝穴」は図の凡例が説明するようになったため、「マスをタップ→1対1シミュ」とともに削除 -->
    <h3>自分のパーティ</h3>
    <button class="ptauto" aria-pressed="false" title="マニュアル＝下の欄で選んだわざで計算します。オート＝環境上位にいちばん多く勝てるわざ構成を自動で選びます。タップで切り替わります"><span class="k">わざ</span><span class="v m">マニュアル</span><span class="v a">オート</span></button>
  </div>
  <div class="pslots"></div>
  <div class="pctl">
    <span class="lbl">シールド</span>
    <div class="opts ptsh">
      <button data-v="2" aria-pressed="true">🛡2-2</button><button data-v="1" aria-pressed="false">🛡1-1</button><button data-v="0" aria-pressed="false">🛡0-0</button>
    </div>
  </div>
  <div class="pbody"></div>
</div>

<!-- 対戦記録: 自分が戦った相手を記録して「自分の土俵の環境」を分析する(2026-08-27タダシさん指示)。
     ツールの環境リストは全体像で、レート帯によって採用率はけっこう違う。記録はこの端末の中だけに保存される -->
<div class="multi" id="blog" style="display:none">
  <h3 class="blttl">対戦記録</h3>
  <div class="enote expl">GBLの環境はレート帯で変わります。戦った相手をここに記録すると、<b>あなたの土俵の採用率</b>と<b>刺さるポケモン</b>が分かります。記録はこの端末の中だけに保存されます(リーグごとに別集計)。</div>
  <!-- じぶんのパーティ(2026-09-14テスター#8・タダシさん指示)。パーティ診断と同じ3枠(PT)を共有する。
       ふだんは3枚のカードにまとめ、「変更」で3枠を開く。「最近」も押したときだけ出す(出しっぱなしだと文字が多い)。
       じぶん(水色)とあいて(金)は別の枠に分ける(同日タダシさん指示) -->
  <div class="blentry me">
    <div class="blmybox">
      <div class="blmyhd"><span class="lbl">じぶん</span><span class="blmynames"></span>
        <button class="blmyrecent" aria-expanded="false" hidden title="記録から拾った、最近使ったほかのパーティを出します(押すと3匹まとめて入れ替わります)">最近のパーティ</button>
        <button class="blmyedit" aria-expanded="false" title="自分のパーティを入れ替えます(パーティ診断の3枠と同じ3匹です)">変更</button></div>
      <div class="blmycards"></div>
      <div class="pslots blmyslots" hidden></div>
      <div class="blrecent" hidden></div>
    </div>
  </div>
  <div class="blentry foe">
    <div class="blhd"><span class="lbl">あいて</span></div>
    <div class="pslots blslots"></div>
    <div class="blquick"></div>
    <div class="blctl">
      <div class="opts blres">
        <button data-v="w" aria-pressed="false" title="この対戦に勝ちました(もう一度押すと取り消し)">勝ち</button><button data-v="l" aria-pressed="false" title="この対戦に負けました(もう一度押すと取り消し)">負け</button>
      </div>
      <label class="blratew" title="対戦後のレートが分かるときだけ入れてください(任意・5戦セットの区切りで入れる形でOK)。入れた記録だけがレートの折れ線グラフの点になります"><em>レート</em><input type="text" class="blrate" inputmode="numeric" placeholder="ー"></label>
      <button class="bladd" title="この対戦を記録します。自分のパーティも一緒に控えます">＋ 記録する</button>
    </div>
    <div class="blmsg"></div>
  </div>
  <div class="blsum"></div>
  <div class="blviews">
    <div class="opts blvtabs">
      <button data-v="rate" data-c="cyan" aria-pressed="true" title="記録から集計した、あなたの土俵の採用率ランキングです">採用率</button><button data-v="hit" data-c="gold" aria-pressed="false" title="あなたの環境(記録の上位)に対して、どのポケモンがいちばん勝てるかをシミュレートします">刺さるポケモン</button><button data-v="party" data-c="green" aria-pressed="false" title="自分が使ったパーティごとの戦績(戦った数・勝率)です">パーティ</button><button data-v="lead" data-c="violet" aria-pressed="false" title="あいての初手ごとの勝率と、その初手の裏によくいるポケモン。自分の初手ごとの勝率も見ます">初手</button><button data-v="type" data-c="red" aria-pressed="false" title="記録した相手のタイプを自動集計して、タイプごとに弱点をどれくらい突けるか・どれくらい突かれるかをグラフで見ます">相性</button><button data-v="graph" data-c="blue" aria-pressed="false" title="記録したレートの推移を折れ線グラフで見ます(レートを入れた記録だけが点になります)">レート</button><button data-v="hist" data-c="gray" aria-pressed="false" title="記録した対戦の一覧です。まちがえた記録はここから消せます">履歴</button>
    </div>
    <div class="opts blperiod">
      <button data-v="all" aria-pressed="true" title="このリーグの記録を全部使って集計します">全部</button><button data-v="50" aria-pressed="false" title="新しいほうから50戦だけで集計します(環境の入れ替わりを追いたいとき)">直近50戦</button><button data-v="20" aria-pressed="false" title="新しいほうから20戦だけで集計します">直近20戦</button>
    </div>
  </div>
  <div class="blbody"></div>
</div>

<div class="multi" id="rkteam" style="display:none">
  <div class="rksuggbar" id="rksuggbar"><span class="lbl">おすすめ</span>
    <button data-m="power" aria-pressed="false" title="じぶんの枠の入力欄をタップすると、同じ順番のあいてをいちばん速く倒せるポケモン トップ5を出します">高火力</button><button data-m="safe" aria-pressed="false" title="あいてのどのわざでも先に倒されないポケモンだけに絞って、火力トップ5を出します">高火力＋安定</button>
    <button class="rkdetailtab" id="rkdetailtab" aria-expanded="false" title="こまかい設定（確率で上下するわざ・じぶんの個体値とPL・あいてのわざランダム）を開きます"><i class="gear">⚙</i> 詳細</button></div>
  <div class="rkdetail" id="rkdetail" style="display:none">
    <div class="rkdbody"></div>
    <div class="rkdprob"></div>
  </div>
  <div class="rkteams">
    <div class="rkteamcol">
      <div class="rkcolttl" title="上から順に出します。パーティ診断と共通の3枠です">じぶん</div>
      <div class="pslots myslots"></div>
    </div>
    <div class="rkteamcol">
      <div class="rkcolttl foe" title="上から順に出てきます。リーダー・サカキは上の「だれと」からタップで入ります">あいて</div>
      <div class="pslots foeslots"></div>
    </div>
  </div>
  <div class="rkbody"></div>
</div>

<!-- GBL模擬戦(3匹×3匹の対人戦)。じぶん3枠はパーティ診断・ロケット団と共通のPT -->
<div class="multi" id="mock" style="display:none">
  <!-- ルール切替(2026-09-05タダシさん指示)。見せ合い＝6匹を見せ合ってから3匹を選出する大会形式 -->
  <div class="gbaibar sdrulebar"><span class="lbl" title="ふつう＝3匹どうしをそのまま戦わせます ／ 見せ合い＝おたがい6匹を見せ合い、その中から3匹と並び順を選んでから戦う大会の形式です。相手が選んだ3匹は、場に出てくるまで分かりません">ルール</span>
    <div class="opts mkseg" id="sdrule" style="--f1:#43e0ff;--f2:#b57bff">
      <button data-v="0" data-c="cyan" aria-pressed="true" title="いまの3匹どうしをそのまま戦わせます"><b>ふつう</b><small>3対3</small></button>
      <button data-v="1" data-c="violet" aria-pressed="false" title="おたがい6匹を見せ合って、その中から3匹と並び順を選んでから戦います（大会・チャレンジの形式）"><b>見せ合い</b><small>6匹→3匹選出</small></button>
    </div></div>
  <!-- 操作の切替(2026-09-08タダシさん指示)。リアルタイム＝実戦どおり、流れている最中にSP・交代のボタンを押す -->
  <div class="gbaibar rtbar"><span class="lbl" title="選択式＝SPアタックや交代の場面で止まり、ウィンドウからゆっくり選べます ／ リアルタイム＝実戦どおり止まりません。ゲージがたまったらHUDの下のSPボタン、交代したいときは⇄ボタンを、流れている最中に押します。シールド（10秒）と次のポケモン選び（12秒）だけは実戦と同じく猶予つきの選択です">操作</span>
    <div class="opts mkseg" id="gbrt" style="--f1:#43e0ff;--f2:#ff5abe">
      <button data-v="0" data-c="cyan" aria-pressed="true" title="SPアタック・シールド・交代の場面で止まり、ウィンドウからゆっくり選べます。あとからチップで選び直すこともできます"><b>選択式</b><small>止まって選ぶ</small></button>
      <button data-v="1" data-c="magenta" aria-pressed="false" title="実戦どおり止まりません。ゲージがたまったらSPボタン、交代したいときは⇄を押します（ノーマルアタックは自動）。シールド（10秒）と次のポケモン選び（12秒）は猶予つき。選び直しはできず、やり直しだけできます"><b>リアルタイム</b><small>実戦どおり</small></button>
    </div></div>
  <div class="gbaibar"><span class="lbl" title="あいて(対戦相手)の強さ。EASY=軽いSPをすぐ撃ち、シールドもすぐ使う入門向け ／ NORMAL=実戦の基本戦術で戦う標準 ／ HARD=こちらのポケモンとわざを最初から知っていて、ブラフも効かない最強。どの難易度でも、バトル後にあいての行動のチップをタップすれば選び直せます">あいて難易度</span>
    <div class="opts gbai" id="gbai"></div></div>
  <!-- 見せ合いルールの入力(6枠×2)と選出パネル -->
  <div id="sdwrap" style="display:none">
    <details class="sdentry"><summary>6匹を登録する</summary>
      <div class="rkteams sdteams">
        <div class="rkteamcol">
          <div class="rkcolttl gfhead"><span title="見せ合いに出すじぶんの6匹。★で登録した個体も入れられます">じぶんの6匹</span>
            <button class="ptswbtn sdrandmy" title="環境上位から、たがいの穴（3匹とも勝てない相手）を埋め合う6匹を自動で組みます。押すたびに顔ぶれが変わります">🎲 おまかせ6匹</button></div>
          <div class="pslots sdslots" data-s="my"></div>
          <div class="sdsave" data-s="my"></div>
        </div>
        <div class="rkteamcol">
          <div class="rkcolttl foe gfhead"><span title="あいての6匹。わざの既定は環境の定番構成です">あいての6匹</span>
            <button class="ptswbtn sdrand" title="環境上位から、たがいの穴（3匹とも勝てない相手）を埋め合う6匹を自動で組みます。押すたびに顔ぶれが変わります">🎲 おまかせ6匹</button>
            <button class="ptauto gfauto" aria-pressed="false" title="オートにすると、あいてのわざ欄を隠して環境の定番構成で戦います＝どのわざが飛んでくるかは飛んでくるまで分かりません(実戦と同じ)"><i class="k">わざ</i><span class="v m">えらぶ</span><span class="v a">オート</span></button></div>
          <div class="pslots foeslots sdslots" data-s="foe"></div>
          <div class="sdsave" data-s="foe"></div>
        </div>
      </div>
    </details>
    <div class="sdpick"></div>
    <!-- 能力変化わざの設定(#gopt)を入れるウィンドウ。**ここは作り直されない場所に置く**
         (.sdpick は run() のたびに innerHTML を作り直すので、移動して使い回す #gopt を入れられない)。
         押したボタンのすぐ下に開くよう、選出パネルと提案パネルのあいだに置く -->
    <div class="popwin sdoptwin" id="sdoptwin" style="display:none"></div>
    <div class="sdsugbox"></div>
  </div>
  <div class="rkteams" id="mk3">
    <div class="rkteamcol">
      <div class="rkcolttl" title="上から順に出します。パーティ診断・ロケット団と共通の3枠です">じぶん</div>
      <div class="pslots myslots"></div>
    </div>
    <div class="rkteamcol">
      <div class="rkcolttl foe gfhead"><span title="あいての3匹。わざの既定は環境の定番構成です(選び直せます)">あいて</span>
        <button class="ptswbtn gfrand" title="環境上位から、たがいの穴（3匹とも勝てない相手）を埋め合う3匹を自動で組みます。でたらめな3匹ではなく、パーティ診断と同じ考え方で選ぶので、そのまま編成の参考にもなります。押すたびに顔ぶれが変わります">🎲 おまかせ3匹</button>
        <button class="ptauto gfauto" aria-pressed="false" title="オートにすると、あいてのわざ欄を隠して環境の定番構成で戦います＝どのわざが飛んでくるかは飛んでくるまで分かりません(実戦と同じ)。えらぶ＝今までどおり自分でわざを選び、構成を見ながら戦えます"><i class="k">わざ</i><span class="v m">えらぶ</span><span class="v a">オート</span></button></div>
      <div class="pslots foeslots gfoeslots"></div>
    </div>
  </div>
  <div class="gbbody"></div>
</div>

<!-- ロケット団戦 1対1: おすすめランキング(あいてを決めると出る) -->
<div class="multi" id="rkrank" style="display:none">
  <h3 id="rkranktitle">ノーマルアタック火力ランキング</h3>
  <!-- 絞り込みチップはランキングの枠内(火力チェッカーと同じ形)。
       右端の「⚙ 詳細」で敵硬直(対面の始まり方)を開く(2026-08-17タダシさん指示) -->
  <div class="rkfrow">
    <div class="opts rkfilt" id="rkfilt">
      <button data-f="shadow" aria-pressed="true" aria-label="シャドウを含める" title="シャドウ個体をランキングに含めます（シャドウポケモンは攻撃1.2倍で火力が上がります）"><i class="shadowmark"></i>シャドウ</button><button data-f="mega" aria-pressed="false" title="メガシンカ・ゲンシカイキをランキングに含めます">メガ・ゲンシ</button>
    </div>
    <button class="mdettab" id="rkentdet" aria-expanded="false" title="対面の始まり方（敵硬直）の設定を開きます"><i class="gear">⚙</i> 詳細</button>
  </div>
  <div class="rkentbox" id="rkentbox" style="display:none"></div>
  <div class="rkmy" id="rkmy">
    <button class="rkmytab" id="rkmytab" aria-expanded="false" title="CPと個体値を入れると、自分の個体の実力でランキングに並びます">＋ 自分のポケモン</button>
    <div class="rkmybody" id="rkmybody" style="display:none"></div>
  </div>
  <div class="rkrbody"></div>
  <div class="rkcnt" id="rkcnt" style="display:none" data-snap-skip><span class="gseg"><button type="button" data-n="10" title="上位10位まで表示します">10位</button><button type="button" data-n="20" title="上位20位まで表示します">20位</button><button type="button" data-n="30" title="上位30位まで表示します">30位</button></span></div>
  <!-- 上位10匹のランキング画像を画面にも出す（保存する画像と同じもの・2026-10-23タダシさん指示） -->
  <div class="rkimgview" id="rkimgview" style="display:none"></div>
  <div class="rksaverow" id="rksaverow" style="display:none" data-snap-skip><button id="rksave" type="button" title="上位10匹を1920×1440のPNG画像にします">📷 画像を保存</button></div>
</div>

<!-- 一覧系3モードの「⚙ 詳細」。ブラフ・能力変化わざはここへ畳んで、画面の幅と文字を減らす -->
<div class="mdet" id="mdet" style="display:none">
  <button class="mdettab" id="mdettab" aria-expanded="false" title="こまかい設定（ブラフ・能力変化わざ）を開きます"><i class="gear">⚙</i> 詳細</button>
  <div class="mdetbody" id="mdetbody" style="display:none"></div>
</div>

<div class="gopt" id="gopt">
  <span class="lbl" title="「ねっとう」「かみくだく」など、決まった確率で能力が上下するわざの計算方法。全モード共通で使われます">能力変化わざ</span>
  <div class="goptmain">
    <div class="opts prob" id="prob">
      <button data-v="none" aria-pressed="true" title="効果は起きない前提で計算する（運に頼らない結果・既定）">不発</button><button data-v="avg" aria-pressed="false" title="確率のぶんを平均して反映する（例: 30%で攻⬇なら0.3段階ぶん下がる）">期待値</button><button data-v="always" aria-pressed="false" title="毎回必ず発動する前提で計算する（いちばん効果が出た場合）">必ず発動</button>
    </div>
    <div class="goptnote" id="goptnote"></div>
  </div>
</div>
<div class="gopt" id="gbluff" style="display:none">
  <span class="lbl" title="安いSPアタックをわざと撃ってシールドを使わせる駆け引き。この画面では、じぶんとあいての両方に同じ前提を使います（1対1シミュでは左右のパネルで別々に指定できます）">ブラフ</span>
  <div class="goptmain">
    <div class="opts bluffmeta" id="bluffmeta">
      <button data-v="0" aria-pressed="true" title="ブラフをせず、いつも効率のよいSPアタックを撃つ前提（運に頼らない結果・既定）">しない</button><button data-v="1" aria-pressed="false" title="シールドが残っているあいだは軽いSPアタックを撃ってくる前提（引っ掛かると不利になる厳しめの見方）">する</button>
    </div>
    <div class="goptnote" id="gbluffnote"></div>
  </div>
</div>
<div class="result snapd" id="result" data-snap-cls="snapshot" data-snap-bigw="1180"></div>
<div class="tl" id="tl"></div>

<div class="share" id="share" style="display:none">
  <button id="copyUrl">🔗 URLをコピー</button>
<div id="copyfall" style="display:none"></div>
</div>

<div class="loading" id="loading">データ読み込み中…</div>
<!-- 使い方・見かたの説明。画面の中には結論だけを置き、説明はすべてここにまとめる -->
<div class="helpwrap">
  <button id="helptab" aria-expanded="true">？ 使い方・マークの見かた（閉じる）</button>
  <div id="helpbody"></div>
</div>

<footer>データ: ゲーム内公開データ / 判定基準は独自集計。ポケモンおよびポケモンGOの名称・データは各権利者に帰属します。</footer>
</div>
`;

// ページごとの入口の違いを整える
if (PAGE_ROCKET) {
  // ロケット団対策ページ: モードは固定なのでタブ行ごと隠し、見出しを差し替える
  document.querySelector('header h1').innerHTML = '<span class="wmksuf">GOロケット団</span> <b class="wmk" data-tool="rocket">対策シミュレーター</b>';
  document.querySelector('header .eyebrow').outerHTML = '<div class="eyebrow eb-rocket">Pok&eacute;mon GO Team Rocket</div>';
  document.getElementById('intro1').textContent = 'ロケット団に早く勝てるポケモンを探します。';
  document.getElementById('intro').textContent = 'GOロケット団のしたっぱ・リーダー・サカキに、短い時間で勝てるポケモンを探すシミュレーターです。あいてのポケモンを選ぶと、どのわざで来ても勝てるかを計算したおすすめランキングが出ます。3対3の模擬戦では、交代やSPアタックのタイミングを決めながら通しの流れを試せます。';
  document.getElementById('modes').style.display = 'none';
  // ダーク⇄ライトの切り替えが右端になるよう、リンクはその手前に置く
  document.getElementById('themesw').insertAdjacentHTML('beforebegin',
    '<a class="pagelink" href="/gbl/" title="GOバトルリーグ(対人戦)のGBLシミュレーターへ">GBLシミュレーター ↗</a>');
} else if (PAGE_BLOG) {
  // 対戦記録ページ: モードは 'blog' に固定なのでタブ行ごと隠し、見出しを差し替える(ロケット団と同じ作り)
  const headerEl = document.querySelector('header');
  headerEl.querySelector('h1').innerHTML = '<span class="wmksuf">GBL</span> <b class="wmk" data-tool="battlelog">対戦記録</b>';
  headerEl.querySelector('.eyebrow').outerHTML = '<div class="eyebrow eb-blog">Pok\u00e9mon GO Battle Log</div>';
  document.getElementById('intro1').textContent = '戦った相手を記録して、よく当たるポケモンと勝率をまとめます。';
  document.getElementById('intro').textContent = 'GOバトルリーグで戦った相手を記録して、自分のレート帯の環境を分析するツールです。あいての３匹と勝敗を入れるだけで、よく当たるポケモン・初手の傾向・勝率の高いパーティ・刺さるポケモンが自動でまとまります。記録は端末の中にだけ保存され、レートを入れると推移のグラフも見られます。';
  document.getElementById('modes').style.display = 'none';
  document.getElementById('themesw').insertAdjacentHTML('beforebegin',
    '<a class="pagelink" href="/gbl/" title="GOバトルリーグ(対人戦)のGBLシミュレーターへ">GBLシミュレーター ↗</a>');
  // かんたん案内はGBL/ロケット団のモードを案内するものなので、このページでは出さない
  const er = document.querySelector('.easyrow');
  if (er) er.style.display = 'none';
} else {
  // GBLページ: ロケット団戦・対戦記録は別ページになったので、タブを同じ位置のリンクに差し替える
  const rb = document.querySelector('#modes button[data-m="rocket"]');
  if (rb) rb.outerHTML = '<a class="modelink" href="/rocket/" title="GOロケット団(したっぱ/リーダー/サカキ)対策の専用ページへ"><i class="mk rkr">R</i>ロケット団 ↗</a>';
  const bb = document.querySelector('#modes button[data-m="blog"]');
  if (bb) bb.outerHTML = '<a class="modelink" href="/battlelog/" title="戦った相手を記録して、自分のレート帯の環境(採用率)を分析する専用ページへ"><i class="mk">📒</i>対戦記録 ↗</a>';
}

// 交代マーク(黄色い循環矢印の画像・assets/gbl.css の .swapmark)。「⇄」の文字の代わりに全箇所で使う
const SWAPMK = '<i class="swapmark"></i>';
// 交代タイマー(2026-09-13 テスターの声「あと何秒で溜まるか分かりやすく」→タダシさんが3案から選択＝案A)。
// 待っている間は交代ボタンそのものに「あと◯秒」を出し、金色が左から満ちていく。満ちきると従来どおり金色に点灯
const SWCD_HTML = `<span class="swfill"></span><span class="swcd">${SWAPMK}<small>あと</small><b></b><small>秒</small></span>`;
function setSwapCool(b, cool, left, cd) {
  b.classList.toggle('cool', cool);
  if (!cool) return;
  b.style.setProperty('--p', Math.max(0, Math.min(1, 1 - left / cd)).toFixed(3));
  const n = b.querySelector('.swcd b'); if (n) n.textContent = Math.ceil(left / 2);
}

const D = window.PVP_DATA;
// ---- メガの追加SPアタック「＋わざ」(3本目)を D.moves に合流する(2026-09-04タダシさん指示) ----
// 対戦データでは plusMoves という別枠に入っている。おぼえるメガのSP候補にだけ足し(movePool)、
// 「その他のわざ」には並べない。威力はメガLv4(既定・1.3倍)の値を p に持ち、素の威力は p0 に控える。
// メガレベルを下げた側だけ、エンジンが p0×倍率で計算し直す(cfg.megaLv)。
// エンジンはSP2本前提なので、＋わざはSP1/SP2の欄で「2本のうちの1本」として選ぶ(3本目の枠は作らない)
const MEGA_MULT = PvpEngine.MEGA_MULT, MEGA_LV_DEF = PvpEngine.MEGA_LV_DEF;
Object.entries(D.plusMoves || {}).forEach(([id, m]) => {
  if (D.moves[id]) return;
  D.moves[id] = { ...m, plus: true, p0: m.p, p: m.p * MEGA_MULT[MEGA_LV_DEF] };
});
const isPlusMv = id => !!(id && D.moves[id] && D.moves[id].plus);
// ＋わざを持つメガか(pvp_data の cp = 追加SPアタックのID。対戦データに未収録のわざは対象外)
const hasPlus = key => !!(key && D.pokemon[key] && D.pokemon[key].cp && D.moves[D.pokemon[key].cp]);
const megaLvOf = o => (o && MEGA_MULT[o.megaLv]) ? o.megaLv : MEGA_LV_DEF;
// ---- SPアタックの出来(ミニゲーム)の威力の倍率(2026-09-22タダシさん指示で導入) ----
// 倍率はエンジンの CHARGE_PW(ゲーム内公開データ: 25%/NICE 50%/GREAT 75%/EXCELLENT 100%)。
// 模擬戦は「入力メーター」(spqMeter)で発ごとに決め(答えの pw)、1対1はじぶん／あいての側ごとの設定(S[i].spq)。
// 一覧系(環境一覧・対策さがし・パーティ診断)とAIは常に100%(食い違い禁止)
const SPQ = PvpEngine.CHARGE_PW;
const SPQ_TIERS = [
  { k: 'excellent', pw: SPQ.excellent, label: 'EXCELLENT!', pct: 100 },
  { k: 'great', pw: SPQ.great, label: 'GREAT!', pct: 75 },
  { k: 'nice', pw: SPQ.nice, label: 'NICE!', pct: 50 },
  { k: 'base', pw: SPQ.base, label: '25%', pct: 0 }];
const spqTierOf = pw => SPQ_TIERS.find(t => Math.abs(t.pw - (pw == null ? 1 : pw)) < 1e-6) || SPQ_TIERS[0];
// メーターの％ → 倍率(しきい値はタダシさん指定: 30%未満=25% ／ 30〜69%=NICE ／ 70〜99%=GREAT ／ 100%=EXCELLENT)
const SPQ_NICE_PCT = 30, SPQ_GREAT_PCT = 70;
const spqFromPct = pct => pct >= 100 ? SPQ.excellent : pct >= SPQ_GREAT_PCT ? SPQ.great : pct >= SPQ_NICE_PCT ? SPQ.nice : SPQ.base;
// 入力の猶予(秒)。ゲーム内公開データ minigameDurationSeconds=7.0。過ぎたらその時点の位置で確定(何もしなければ25%)
const SPQ_INPUT_SEC = 7;
const SPQ_SEGS = 20;   // 入力メーターのブロックの数(案2「セグメント」・1つ=5%)
// タイムライン・チップに添える札(EXCELLENT=既定は出さない)
const spqTag = pw => { const t = spqTierOf(pw); return t.pw === 1 ? '' : `<i class="pwtag ${t.k}">${t.label}</i>`; };
const SPQ_CODE = { [SPQ.nice]: 'n', [SPQ.great]: 'g', [SPQ.base]: 'b' }, SPQ_DECODE = { n: SPQ.nice, g: SPQ.great, b: SPQ.base };
const SPQ_FIRE = new Set(['opt', 'fire', 'hold1', 'bluff']);   // 入力メーターを通す答え(じぶんのSPを撃つもの)
// ---- ＋わざは「3本目のSPアタック」として自動で持つ(2026-09-11・公開前の作業B5・タダシさん指示) ----
// ゲームと同じく、＋わざを持つメガはSP1/SP2とは別枠で＋わざも覚えている(選ばなくても常に3本目)。
// 足す場所を1か所にするため、エンジンの入口(PvpEngine.simulate)を包む＝1対1・環境一覧・対策さがし・パーティ診断・
// 模擬戦のどこから呼んでも同じ3本で戦う(食い違い禁止)。模擬戦は決断ボタン・ゲージもわざの一覧から作るので spOf でも足す。
// ロケット団戦では＋わざは使えない(公式: レイドとGOバトルリーグのみ)ので足さない
const plusOn = () => !PAGE_ROCKET && mode !== 'rocket';
const plusIdOf = key => (plusOn() && hasPlus(key)) ? D.pokemon[key].cp : null;
const spOf = (key, arr) => {
  const a = (arr || []).filter(Boolean), cp = plusIdOf(key);
  return (cp && a.length && !a.includes(cp)) ? [...a, cp] : a;
};
const withPlus = cfg => {
  if (!cfg || !cfg.key || !Array.isArray(cfg.charged) || !cfg.charged.length) return cfg;
  const cp = plusIdOf(cfg.key);
  return (cp && !cfg.charged.includes(cp)) ? { ...cfg, charged: [...cfg.charged, cp] } : cfg;
};
['simulate', 'simulateAuto'].forEach(fn => {
  const raw = PvpEngine[fn];
  if (typeof raw === 'function') PvpEngine[fn] = (D0, L, R, opt) => raw(D0, withPlus(L), withPlus(R), opt);
});
// 枠・パネルに出す「＋わざ（自動）」の1行
const plusNoteHtml = key => {
  const cp = plusIdOf(key);
  return cp ? `<div class="plusnote" title="メガシンカの追加SPアタック。SPアタック1・2とは別に、3本目として自動で持ちます（威力はメガLvで変わります）"><b>＋わざ</b>${D.moves[cp].n}<small>（3本目・自動）</small></div>` : '';
};
const MLV_HELP = 'メガシンカの追加SPアタック（わざ名の最後が「＋」）は、メガレベルが上がるほど威力が上がります。'
  + 'Lv1=1.0倍 ／ Lv2(高レベル)=1.1倍 ／ Lv3(マックス)=1.2倍 ／ Lv4(スーパーマックス)=1.3倍。既定はLv4です。ほかのわざには効きません';
// 枠の中に置く小さな「メガLv 1|2|3|4」(＋わざを持つメガの枠だけに出す)
const mlvSegHtml = lv => `<span class="megalv pmlv"><span class="mlvl" title="${MLV_HELP}">メガLv</span><span class="mlvseg">`
  + [1, 2, 3, 4].map(v => `<button type="button" data-lv="${v}" aria-pressed="${v === lv}" title="${MLV_HELP}">${v}</button>`).join('')
  + '</span></span>';
document.getElementById('loading').style.display = 'none';

// ---- 環境リストのわざ構成を、人が確認した確定値(assets/meta_moves.js)で上書きする ----
// 情報元の推奨構成は約7割しか実戦の定番と一致しないため、上位100匹はタダシさんが確認した
// 構成を使う(pvp-tests/answer-key.html で作る)。載っていないポケモンは従来どおり情報元の推奨。
// 読み込んだ直後に一度だけ書き換えるので、環境一覧・パーティ診断・対策さがし・カップの
// すべてが同じ構成を見る＝画面ごとに結果が食い違わない
(function applyMetaMoves() {
  const MM = window.META_MOVES;
  if (!MM) return;
  const put = (list, tbl) => (list || []).forEach(m => {
    const mv = tbl[m.k + (m.s ? '|s' : '')];
    if (!mv) return;
    m.f = mv[0] || m.f;
    m.c1 = mv[1] || m.c1;
    if (mv[2]) m.c2 = mv[2]; else delete m.c2;
  });
  Object.keys(MM).forEach(lg => {
    put((window.META_LISTS || {})[lg], MM[lg]);
    put((window.META_EXT || {})[lg], MM[lg]);
  });
  // カップはCP上限が同じリーグの確定値を使う(マスター相当のカップは "0")
  (window.CUP_LISTS || []).forEach(c => {
    const tbl = MM[c.cp >= 10000 ? '0' : String(c.cp)];
    if (!tbl) return;
    put(c.list, tbl);
    put(c.ext, tbl);
  });
})();

// ---- 検索対象(実装済み・メガ除外) ----
// 実装済み(r)は全て検索可能にする。メガ・ゲンシもメガバージョン系カップ用に含める
const KEYS = Object.keys(D.pokemon).filter(k => D.pokemon[k].r && k !== 'ditto' && k !== 'shedinja');   // 実装済み(一覧・ランキングの候補)
// 検索で選べるのは未実装(r=0)も含めた全ポケモン(2026-09-04タダシさん指示「実装直前の動画で使う」)。
// バトル中の内部フォルム・重複(hid=1)だけは出さない。環境一覧・対策さがし・ランキングの候補(KEYS)は従来どおり実装済みだけ
// **メタモン・ヌケニンはトレーナーバトルで使えない**ので候補に出さない(2026-09-22タダシさん確定のバトルルール)
// メテノ(りゅうせい)はバトル中だけの姿(ボックスではコア)。コアを選べばバトル開始時にりゅうせいになる(エンジンの meteorStats)ので、単独では選ばせない(2026-12-10)
const PVP_BAN = new Set(['ditto', 'shedinja', 'minior_meteor']);
const KEYS_ALL = Object.keys(D.pokemon).filter(k => !D.pokemon[k].hid && !PVP_BAN.has(k));
const isUnreleased = k => !!(D.pokemon[k] && !D.pokemon[k].r);
const UNREL_TAG = '<i class="unrel" title="ゲームにまだ実装されていないポケモンです。データ元の性能（変わることがあります）で計算します">未実装</i>';
const pkSuggName = k => D.pokemon[k].n + (isUnreleased(k) ? UNREL_TAG : '');
const toKata = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
const typeIcons = (p, size) => typePairHTML(p.ty.map(t => D.typeJa[t]), size || 18);
// シャドウは「シャドウ○○」の4文字ぶん名前が長くなり、表や枠から見切れてしまう。
// 表示するところだけ、頭のマークで表す(2026-08-13タダシさん指示)。
// 入力欄はHTMLを入れられないので従来どおり「シャドウ○○」の文字のまま
// nmk = 名前の頭に付けるシャドウマーク。マークの色は文字色を継承する作りなので、
// 名前の中に置くと白くなってしまう。紫(#b06cff)に固定する(2026-08-13タダシさん指摘)
const SHADOWMK = '<i class="shadowmark nmk"></i>';
const shMark = n => (n || '').startsWith('シャドウ') ? SHADOWMK + n.slice(4) : n;
// 診断のまとめは3枚とも**タブを押したら開く**(2026-08-13タダシさん指示)。
// 3枚とも開いていると縦に長く、表にたどり着くまでが遠い。既定は閉じておき、
// 開いた状態は端末に覚えさせる(毎回開き直さなくてよいように)
const PTSEC = { hole: false, diag: false, work: false };
try { Object.assign(PTSEC, JSON.parse(localStorage.getItem('gbl_ptsec') || '{}')); } catch (e) {}
const savePtSec = () => { try { localStorage.setItem('gbl_ptsec', JSON.stringify(PTSEC)); } catch (e) {} };
// パネルの頭(バッジ)。押すと開閉する
const PTSEC_TIPS = {
  hole: '環境上位を1匹1マスで並べた図。赤いマス＝3匹とも勝てない相手（穴）。タップで開閉します',
  diag: 'パーティの弱点と次の一手を短い文でまとめます。タップで開閉します',
  work: 'シールドが残る序盤と切れた終盤、どちらが得意かを1匹ずつ出します。タップで開閉します',
};
const ptSecHead = (k, emoji, label) =>
  `<button class="ptsec" data-sec="${k}" aria-expanded="${!!PTSEC[k]}"` +
  ` title="${PTSEC_TIPS[k] || 'タップで開きます'}">` +
  `<span class="ptdic">${emoji}</span>${label}<span class="ptsecarw"></span></button>`;
// パネルの開閉をつなぐ(描き直すたびに呼ぶ)
function bindPtSec(root) {
  root.querySelectorAll('.ptsec[data-sec]').forEach(b => b.onclick = () => {
    const k = b.dataset.sec;
    PTSEC[k] = !PTSEC[k];
    savePtSec();
    b.setAttribute('aria-expanded', PTSEC[k]);
    const card = b.parentNode;
    card.setAttribute('aria-expanded', PTSEC[k]);
  });
}
// ---- 同じ名前でタイプがちがうわざは、表示名にタイプを添えて一意にする(2026-09-07タダシさん指示) ----
// 対象は**ウェザーボール(5タイプ)とテクノバスター(4タイプ)**。理由は2つ:
//   ①わざ選択の一覧に同じ名前が並ぶと、どれがどのタイプか分からない
//   ②**タイプアイコンはわざ「名」で引く**作りなので、名前がかぶっていると
//     戦闘中のアイコンが別タイプで出る(カバルドンのウェザーボール(いわ)が「みず」で出ていた)
// **表示名を直す**とどちらも一度に解決する(共有リンクや保存はわざIDなので影響なし)
const MOVE_TYPE = {};
const MOVE_COST = {};
const NAME_TYPES = {};
Object.values(D.moves).forEach(m => {
  (NAME_TYPES[m.n] = NAME_TYPES[m.n] || new Set()).add(m.t);
});
Object.values(D.moves).forEach(m => {
  const set = NAME_TYPES[m.n];
  if (set && set.size > 1) m.n = `${m.n}（${D.typeJa[m.t] || m.t}）`;
});
Object.values(D.moves).forEach(m => {
  MOVE_TYPE[m.n] = m.t;
  if (m.e) MOVE_COST[m.n] = m.e;
});
// ---- 自由設定のわざ（性能を自分で決める・2026-09-03タダシさん指示） ----
// 使いどころは「次のシーズンのわざ調整が分かっているのに、まだデータに入っていない」とき。
// もとのわざを選んで数値だけ書き替えるか、ゼロから作る。端末に保存され、どの画面のわざ欄からも選べる。
// ⚠ 共有リンクには載せない（相手の端末にはそのわざが無いため）。開いた側は自動選出に落ちる
const CUST_PREFIX = 'CUSTOM_';
const CUST_PICK = '__cust';        // 選択肢の「＋ 自由設定」を選んだときの目印
const isCustomMv = id => typeof id === 'string' && id.startsWith(CUST_PREFIX);
let CUSTOM = [];
// ⚠ **形の違うものが1件でも混じると、ここで例外が出てツールが起動しなくなる**(2026-09-05に実測で確認)。
// 保存の形が将来変わったとき・書き込みが途中で切れたときに、画面が出ないのがいちばん困るので、
// **読めるものだけ通して、壊れているものは黙って捨てる**(捨てたぶんは保存し直す)
try {
  const raw = JSON.parse(localStorage.getItem('gbl_custom_moves') || '[]');
  CUSTOM = (Array.isArray(raw) ? raw : []).filter(c =>
    c && typeof c === 'object' && typeof c.id === 'string' && c.mv && typeof c.mv === 'object' && c.mv.n && c.mv.t);
  if (CUSTOM.length !== (Array.isArray(raw) ? raw.length : 0))
    localStorage.setItem('gbl_custom_moves', JSON.stringify(CUSTOM));
} catch (e) { CUSTOM = []; }
const saveCustom = () => { try { localStorage.setItem('gbl_custom_moves', JSON.stringify(CUSTOM)); } catch (e) {} };
// D.moves に入れてしまえば、あとは普通のわざとまったく同じ扱いで全画面が動く
function regCustom(c) {
  D.moves[c.id] = c.mv;
  MOVE_TYPE[c.mv.n] = c.mv.t;
  if (c.mv.e) MOVE_COST[c.mv.n] = c.mv.e;
  (NAME_TYPES[c.mv.n] = NAME_TYPES[c.mv.n] || new Set()).add(c.mv.t);
}
CUSTOM.forEach(c => { try { regCustom(c); } catch (e) {} });

// おぼえないわざの一覧（検証・お試し用）。同名・同タイプの別ID（カメックス専用版など）と
// タイプ不定のめざめるパワー、自由設定のわざ（別の枠で出す）は除く
const mvSig = m => D.moves[m].n + '|' + D.moves[m].t;
const mvByName = (a, b) => D.moves[a].n.localeCompare(D.moves[b].n, 'ja');
// ギルガルドのフォルム専用わざ（「（独自性能）」付き）。**どのポケモンのわざ欄にも出さない**
// (2026-09-07タダシさん指摘。ギルガルド本人も通常版を選ぶ作りで、独自性能版は
//  エンジンがフォルムに応じて内部で使うもの。一覧に出しても選べる意味がない)
const isSoloMv = id => /（独自性能）/.test((D.moves[id] || {}).n || '');
function otherMoves(isFast, own) {
  const ownSig = new Set(own.map(mvSig)), seen = new Set();
  return Object.keys(D.moves).filter(m => {
    const mv = D.moves[m];
    if (isFast ? !mv.eg : !mv.e) return false;
    if (own.includes(m) || m === 'HIDDEN_POWER_NORMAL' || isCustomMv(m) || isPlusMv(m)) return false;   // ＋わざは持ち主にしか出さない
    if (isSoloMv(m)) return false;   // ギルガルドのフォルム専用わざは選択肢に出さない
    const s = mvSig(m);
    if (ownSig.has(s) || seen.has(s)) return false;
    seen.add(s);
    return true;
  }).sort(mvByName);
}
// 自由設定のわざの選択肢（一覧＋いちばん下の「＋ 自由設定」）
function customOpts(isFast, sel) {
  const mine = CUSTOM.filter(c => (isFast ? !!c.mv.eg : !!c.mv.e));
  return (mine.length ? `<optgroup label="自由設定のわざ">${mine.map(c =>
      `<option value="${c.id}"${c.id === sel ? ' selected' : ''}>${c.mv.n}</option>`).join('')}</optgroup>` : '')
    + `<option value="${CUST_PICK}">＋ 自由設定（性能を決める）…</option>`;
}
// わざ欄の選択肢ひとそろい（おぼえるわざ → その他のわざ → 自由設定）
function mvOptions(own, isFast, sel) {
  const o = id => `<option value="${id}"${id === sel ? ' selected' : ''}>${D.moves[id] ? D.moves[id].n : ''}</option>`;
  return `<optgroup label="おぼえるわざ">${own.map(o).join('')}</optgroup>`
    + `<optgroup label="その他のわざ（本来おぼえない）">${otherMoves(isFast, own).map(o).join('')}</optgroup>`
    + customOpts(isFast, sel);
}
// 端末に無いわざを指したまま残っていたら落とす（自由設定を消したあと・別端末で開いた共有リンク）。
// 落としたぶんは既定のわざで埋まるので、画面が壊れることはない
function dropUnknownMoves() {
  const fix = o => {
    if (!o || typeof o !== 'object') return;
    ['fast', 'c1', 'c2'].forEach(k => { if (o[k] && !D.moves[o[k]]) o[k] = null; });
    if (o.pin) fix(o.pin);
  };
  [S, PT, RKT, RBM, GBM, GBT].forEach(store => { try { (store || []).forEach(fix); } catch (e) {} });
}
// 枠に控えたノーマルアタックが「データから消えた/入っていない」か。
// **そのポケモンがノーマルアタックを1つも覚えない(マギアナ)ときは false**
// ＝作り直しても空のままなので、無限に作り直さないための歯止め
const mvGone = (id, key) => id ? !D.moves[id] : !!(key && movePool(key).fasts.length);
// ---- データから消えたポケモンが枠に残っていたら落とす(2026-09-05・恒久ルール) ----
// 実装終了・フォルムの整理などで、前に選んでいたポケモンがデータから消えることがある。
// そのキーが枠に残ったまま計算に入ると `D.pokemon[key].q` などで例外が出て、
// **模擬戦もパーティ診断も結果が出なくなる**(2026-09-05に実測で確認。★登録リストは
// 黙って行が消えるので「登録が消えた」ようにも見える)。
// **枠にポケモンを持つ入れ物を増やしたら、必ずここに足すこと**
function dropUnknownPk() {
  // 戦えないポケモン(ノーマルアタックが1つも無い)も、枠に残っていたら落とす
  const ok = m => !m || (m.key && D.pokemon[m.key] && canFight(m.key));
  [S, PT, RKT, RBM, GBM, GBT, SD.my, SD.foe].forEach(store => {
    try {
      (store || []).forEach((m, i) => {
        if (!m || ok(m)) return;
        if (store === S) m.key = null;   // 1対1の左右は入れ物を作り直さず中身だけ空にする
        else store[i] = null;
      });
    } catch (e) {}
  });
  // 手入力の個体値が「3つの数の一覧＋PL」でなければ理想個体値に戻す(2026-09-12)。
  // 壊れていると枠の描画の mIvs.join / mIvs.slice で落ち、その段の部品が全部動かなくなるため
  [PT, RKT, RBM, GBM, GBT, SD.my, SD.foe].forEach(store => { try { (store || []).forEach(fixIvOf); } catch (e) {} });
  // メガ・ゲンシが2匹以上残っていたら、2匹目から落とす(ルール導入前の保存・共有リンクの掃除)
  [PT, RKT, RBM, GBM, GBT, SD.my, SD.foe, BLE.foes].forEach(store => {
    try {
      let seen = false;
      (store || []).forEach((m, i) => {
        if (!isMega(pkKeyOf(m))) return;
        if (seen) store[i] = null;
        else seen = true;
      });
    } catch (e) {}
  });
  try { SD.pick = (SD.pick || []).filter(i => SD.my[i]); } catch (e) {}
  // ★登録リストも掃除する(消えたポケモンの行は選んでも枠に入らないので、残しておく意味がない)
  ['my', 'foe'].forEach(side => {   // じぶん用・あいて用の両方
    try {
      const list = loadMyPk(side);
      const keep = list.filter(m => m && m.key && D.pokemon[m.key]);
      let fixed = false;
      keep.forEach(m => { if (fixIvOf(m)) fixed = true; });
      if (fixed || keep.length !== list.length) saveMyPkList(keep, side);
    } catch (e) {}
  });
}
// 手入力の個体値が正しい形か(攻・防・HPの3つの数とPL)。壊れていたら理想個体値に戻して true を返す
function fixIvOf(m) {
  if (!m || typeof m !== 'object' || (m.mIvs == null && m.ivMode !== 'manual')) return false;
  const num = n => typeof n === 'number' && isFinite(n);
  if (Array.isArray(m.mIvs) && m.mIvs.length === 3 && m.mIvs.every(num) && num(m.mLevel)) return false;
  m.ivMode = 'auto'; m.mIvs = null; m.mLevel = null;
  return true;
}

// 自由設定の入力ウィンドウ。もとのわざを選べば数値が入るので、直したいところだけ書き替えればよい
function openCustom(isFast, cur, done) {
  const ex = isCustomMv(cur) ? CUSTOM.find(c => c.id === cur) : null;
  const pool = Object.keys(D.moves).filter(m => (isFast ? !!D.moves[m].eg : !!D.moves[m].e) && !isCustomMv(m) && !isPlusMv(m)).sort(mvByName);
  const v = ex ? ex.mv : { n: '', t: 'NORMAL', p: 10, tn: 1, eg: 5, e: 50 };
  const kind = isFast ? 'ノーマルアタック' : 'SPアタック';
  const wrap = document.createElement('div');
  wrap.className = 'custwrap';
  wrap.innerHTML = `<div class="custwin">
    <h4>${kind}を自由に作る</h4>
    <label>もとのわざ<select class="cbase"><option value="">（選ばずに作る）</option>${
      pool.map(m => `<option value="${m}"${ex && ex.base === m ? ' selected' : ''}>${D.moves[m].n}</option>`).join('')}</select></label>
    <label>名前<input class="cname" type="text" maxlength="14" value="${v.n}"></label>
    <label>タイプ<select class="ctype">${sortTypes(Object.keys(D.typeJa)).map(t =>
      `<option value="${t}"${t === v.t ? ' selected' : ''}>${D.typeJa[t]}</option>`).join('')}</select></label>
    <label>威力<input class="cpow" type="number" min="0" max="300" value="${v.p}"></label>
    ${isFast
      ? `<label>ためるゲージ<input class="ceg" type="number" min="0" max="60" value="${v.eg || 5}"></label>
         <label>ターン数<input class="ctn" type="number" min="1" max="8" value="${v.tn || 1}"></label>`
      : `<label>消費ゲージ<input class="ce" type="number" min="5" max="100" value="${v.e || 50}"></label>`}
    <div class="custbtns">
      ${ex ? '<button class="cdel">削除</button>' : ''}
      <button class="ccancel">やめる</button><button class="cok">この性能で使う</button>
    </div>
    <p class="custnote">共有リンクには載りません（相手の端末にはこのわざが無いため）</p>
  </div>`;
  document.body.appendChild(wrap);
  const q = c => wrap.querySelector(c);
  const close = id => { wrap.remove(); done(id); };
  // もとのわざを選んだら、その数値を入れる（そこから直す使い方が本命）
  q('.cbase').onchange = e => {
    const m = D.moves[e.target.value];
    if (!m) return;
    q('.cname').value = m.n + '＋';
    q('.ctype').value = m.t;
    q('.cpow').value = m.p;
    if (isFast) { q('.ceg').value = m.eg; q('.ctn').value = m.tn; } else q('.ce').value = m.e;
  };
  q('.ccancel').onclick = () => close(null);
  wrap.onclick = e => { if (e.target === wrap) close(null); };
  if (ex) q('.cdel').onclick = () => {
    CUSTOM = CUSTOM.filter(c => c.id !== ex.id);
    saveCustom();
    delete D.moves[ex.id];
    dropUnknownMoves();   // その わざ を入れていた枠からも外す
    close('');            // ''＝そのわざは無くなったので選び直してもらう
  };
  q('.cok').onclick = () => {
    const num = (c, d) => Math.max(0, Math.round(+q(c).value || d));
    const mv = { n: (q('.cname').value || '').trim() || '自由設定のわざ', t: q('.ctype').value, p: num('.cpow', 10) };
    if (isFast) { mv.eg = num('.ceg', 5); mv.tn = Math.max(1, num('.ctn', 1)); } else mv.e = Math.max(5, num('.ce', 50));
    const c = ex ? { ...ex, mv, base: q('.cbase').value }
                 : { id: CUST_PREFIX + Date.now().toString(36), base: q('.cbase').value, mv };
    if (ex) CUSTOM = CUSTOM.map(x => (x.id === c.id ? c : x)); else CUSTOM.push(c);
    saveCustom(); regCustom(c);
    close(c.id);
  };
}
// 「＋ 自由設定」を選んだときの共通処理。決めたら適用、やめたら元の選択へ戻す
function pickCustom(sel, isFast, prev, apply) {
  openCustom(isFast, prev, id => { if (id) apply(id); else { sel.value = prev || ''; apply(prev || ''); } });
}
// チップ表示ではギルガルド専用わざの「（独自性能）」を「（独自）」に縮める(タイムライン等の省スペース用。
// タイプアイコンの参照はフルネームで行うので縮めるのは表示文字だけ)
const mvChip = (name, size) => `<span class="mvname">${typeIconHTML(D.typeJa[MOVE_TYPE[name]] || '', size || 13)}${name.replace('（独自性能）', '（独自）')}</span>`;

// ---- リーグ上限内の理想個体値(SCP最大)を求める ----
// 通常はPL51(相棒込み)まで。メガのスーパーマックスLvは52、+最高の相棒で53まで
const LEVELS_ALL = Object.keys(D.cpm).map(Number).filter(l => l <= 55).sort((a, b) => a - b);
const LEVELS = LEVELS_ALL.filter(l => l <= 51);
const levelsUpTo = maxLv => (maxLv || 51) > 51 ? LEVELS_ALL.filter(l => l <= maxLv) : LEVELS;
const isMega = key => !!key && (key.includes('_mega') || key.includes('_primal'));
// ---- 編成のルール: メガ・ゲンシは**どんな場合でも1匹まで**(2026-09-05タダシさん指示) ----
// ゲーム本編の揺るぎないルールなので、**枠にポケモンを持つ場所すべて**に効かせる
// (パーティ診断・模擬戦のじぶん/あいて・見せ合いの6枠・対戦記録の入力・おまかせ・
//  AIの選出・入れ替え候補)。判定はキーだけでよい(isMega はゲンシも含む)。
// **新しく編成の枠を作ったら、必ずこのルールを通すこと**
const pkKeyOf = m => (m && (m.key || m.k)) || null;
const megaOver = (arr, key, skip) => isMega(key) &&
  (arr || []).some((m, i) => i !== skip && isMega(pkKeyOf(m)));
const MEGA_NG = 'メガは1匹まで';
// **GOバトルリーグではパーティに同じポケモンを2匹入れられない**(2026-09-22タダシさん確定のバトルルール・基本中の基本)。
// 判定は図鑑番号＝通常⇄シャドウ・メガ・地方のすがたも同じポケモン扱い(見せ合いの sdDup と同じ)。
// ⚠ **ロケット団戦(とフレンドとの対戦)は同じポケモンを使える**ので、ロケット団のページ・モードでは効かせない
//   (じぶんの3枠 PT はロケット団の模擬戦と共用。だから保存データの掃除はせず、選ぶときに止めるだけ)
const dupOver = (arr, key, skip) => {
  if (window.PAGE_ROCKET || (typeof mode !== 'undefined' && mode === 'rocket')) return false;
  const dx = (D.pokemon[key] || {}).dex;
  if (dx == null) return false;
  return (arr || []).some((m, i) => i !== skip && pkKeyOf(m) && (D.pokemon[pkKeyOf(m)] || {}).dex === dx);
};
const DUP_NG = 'すでに入っています';
const partyNg = (arr, key, skip) => dupOver(arr, key, skip) ? DUP_NG : megaOver(arr, key, skip) ? MEGA_NG : '';
// **ノーマルアタックを1つも覚えないポケモンは戦えない**(2026-09-05の総点検で発見)。
// 未実装のマギアナが該当する(未実装ポケモンも選べるようにした2026-09-04以降、枠に入れられた)。
// 入れると対策さがし・パーティ診断・模擬戦が例外で止まり、**結果が出なくなる**ので、
// **戦う枠には入れさせない**(1対1の左右・パーティ3枠・模擬戦のあいて・見せ合いの6枠・
//  ロケット団のあいて・対戦記録の入力・★登録リスト・かんたん案内)
const canFight = key => !!(key && D.pokemon[key] && !PVP_BAN.has(key) && movePool(key).fasts.length);
const NOFIGHT_NG = 'わざのデータがありません';
// 候補に出せない理由(戦えない > メガ1匹 > 呼び出し側の理由)
const ngOf = (k, extra) => !canFight(k) ? NOFIGHT_NG : (extra || '');
// 検索候補の1行。入れられないものは**消さずにグレーで理由を出す**
// (候補ごと消すと「検索しても出てこない＝壊れている」に見えるため)
const suggRow = (k, ng) => `<div${ng ? ' class="dup"' : ` data-k="${k}"`}>` +
  `<span>${pkSuggName(k)}</span>${typeIcons(D.pokemon[k], 16)}${ng ? `<i class="dupn">${ng}</i>` : ''}</div>`;
// ロケット団はメガ・ゲンシを使ってこないので、あいて側(i=1)の候補からは外す。
// こちらは使えるので、じぶん側(i=0)は今までどおり全部出す
const rkFoeOk = (i, key) => !(mode === 'rocket' && i === 1 && isMega(key));
function cpOf(p, a, d, h, c) {
  return Math.max(10, Math.floor((p.a + a) * Math.sqrt(p.df + d) * Math.sqrt(p.h + h) * c * c / 10));
}
// 同じ条件なら答えは変わらないので覚えておく(全ポケモンを回す「対策さがし(全ポケモン)」で
// 1匹あたり4096通りの計算を毎回やり直すと1秒以上かかるため)
const R1C = new Map();
// 交換できないポケモン(幻・ジガルデ等。pvp_data の ivf)は最低個体値10。個体値10未満の個体はゲーム内に存在しない(恒久ルール・2026-08-23)
// シャドウのときだけ別の下限(ivfs)を持つものがある(シャドウダークライ=6・2026-09-15テスター#22)。
// 個体値の下限を見るときは必ずシャドウかどうかも渡す
const ivFloorOf = (key, shadow) => {
  const p = D.pokemon[key];
  if (!p) return 0;
  return (shadow && p.ivfs != null) ? p.ivfs : (p.ivf || 0);
};
// PLの下限(ジガルデ20)。メガ・ゲンシはバトル中にPLが自動で下がるので下限を見ない(メガディアンシーがスーパーで計算できる)。個体値の下限は残す
const lvFloorOf = key => (!isMega(key) && D.pokemon[key] && D.pokemon[key].lvf) || 1;
// GBLのリーグ戦ではメガのPL52・53・55は使えない(公式: スーパーマックスレベルの大きなCPボーナスはマスターリーグでは付かない)。ロケット団戦は従来どおり
const plTop = maxLv => plusOn() ? Math.min(maxLv || 51, 51) : maxLv;
const plOfBattle = lv => plusOn() ? Math.min(lv, 51) : lv;   // 登録した個体のPLも同じ上限で戦う
function rank1(key, cap, minIv, maxLv, shadow) {
  minIv = Math.max(minIv || 0, ivFloorOf(key, shadow));
  maxLv = plTop(maxLv);
  const ck = key + '|' + cap + '|' + (minIv || 0) + '|' + (maxLv || '');
  if (R1C.has(ck)) return R1C.get(ck);
  const v = rank1Calc(key, cap, minIv, maxLv);
  R1C.set(ck, v);
  return v;
}
function rank1Calc(key, cap, minIv, maxLv) {
  const p = D.pokemon[key];
  minIv = minIv || 0;   // 入手方法による個体値の下限(大親友交換5/シャドウレイド6/レイド系10)
  const LV = levelsUpTo(maxLv);
  if (!cap) return { ivs: [15, 15, 15], level: (maxLv || 51) > 51 ? maxLv : 50 };  // マスター
  let best = null;
  for (let a = minIv; a <= 15; a++) for (let d = minIv; d <= 15; d++) for (let h = minIv; h <= 15; h++) {
    // capを超えない最大レベルを二分探索
    let lo = 0, hi = LV.length - 1, li = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (cpOf(p, a, d, h, D.cpm[String(LV[mid])]) <= cap) { li = mid; lo = mid + 1; } else hi = mid - 1;
    }
    if (li < 0 || LV[li] < lvFloorOf(key)) continue;   // PL下限未満の個体は存在しない
    const c = D.cpm[String(LV[li])];
    const prod = (p.a + a) * c * (p.df + d) * c * Math.floor((p.h + h) * c);
    if (!best || prod > best.prod) best = { prod, ivs: [a, d, h], level: LV[li] };
  }
  return best || { ivs: [15, 15, 15], level: 50 };
}

// ---- 技構成の自動最適化(通常技×ゲージ技の総当たり+相互最善応答) ----
const scoreOf = (res, side) => {
  const own = res.final[side], opp = res.final[1 - side];
  return 500 * (1 - opp.hp / opp.hpMax) + 500 * (own.hp / own.hpMax);
};
// リーグのCP上限に収まる個体が1つも存在しないポケモン(交換できない幻・ジガルデなど。
// 最低個体値10・PL下限15〜20の制約で、スーパーでは12種が該当)は、rank1 が理想個体
// (15/15/15・PL50)を返すので、そのリーグではありえないCP(最大4530)で計算される。
// **計算はそのまま続けるが、どの画面でも必ず警告を出す**(2026-09-05タダシさん指示)
function overCapCp(base) {
  if (!base || !base.cap) return 0;
  const cp = PvpEngine.buildStats(D, base).cp;
  return cp > base.cap ? cp : 0;
}
// メガ・ゲンシは上限を超えず自動でPLが下がる。**入手できる最低PL(lvf)より低いPLで戦うときだけ**その旨を出す
// (メガカイリューのように低いPLの個体が手に入るポケモンは、名前を入れた時点でその個体で出るので出さない・2026-10-31タダシさん指示)。
// 伝説のメガ・ゲンシは最低PL20を基準にする(タスク産のPL15は過去の限られた個体のため・2026-10-31タダシさん指示)。
// 新しい伝説のメガ・ゲンシが増えたら LEGEND_MEGA に足す。新しくCPを出す画面も必ずこれを通す
const LEGEND_MEGA = /^(mewtwo|latias|latios|rayquaza|kyogre|groudon)_/;
const overCapTag = base => {
  if (overCapCp(base)) return ' <span class="over">⚠リーグ上限超え</span>';
  if (!base || !base.cap || !isMega(base.key)) return '';
  const lvf = (D.pokemon[base.key] || {}).lvf || (LEGEND_MEGA.test(base.key) ? 20 : 0), st = PvpEngine.buildStats(D, base);
  // 理想個体(ideal)は入手できる最低PLからの調整として見せる。手入力で最初から低いPLにした個体は調整ではないので出さない
  return lvf && st.plUsed < lvf && (st.plFrom || base.ideal) ? ` <span class="pladj">PL${st.plFrom || lvf}→PL${st.plUsed}に自動調整</span>` : '';
};
// 勝者が決まらなかった対面(res.winner)。'draw'=相打ち / null=540ターン(270秒)たっても
// どちらも倒れなかった。**null のときに res.final[winner] を引くと落ちる**ので、
// 残HP%を出す前に必ずこれで弾く(SPアタックを覚えないポケモン同士などで実際に起きる)
const noWin = w => w === 'draw' || w == null;
// 全モード共通の計算設定。確率で能力が上下するわざの扱い(不発/期待値/必ず発動)
// ここを1つの設定にまとめて、一覧系と1対1シミュの結果が食い違わないようにする
const SIMOPT = { buffMode: 'none' };
function movePool(key) {
  // 通常枠と特別枠の両方に載っているわざがあるため重複除去する
  const p = D.pokemon[key];
  const fasts = [...new Set([...p.q, ...p.eq])].filter(m => D.moves[m]);
  // ＋わざ(メガの3本目)はSP1/SP2の候補には入れない。3本目として自動で持つ(spOf/withPlus・2026-09-11 B5)
  const chargeds = [...new Set([...p.c, ...p.ec])].filter(m => D.moves[m] && m !== 'RETURN' && m !== 'FRUSTRATION');
  return { fasts, chargeds };
}
// ロケット団のあいてが使ってくるわざ。おぼえるわざの中からランダムに打ってくるが、
// 特別なわざ(レガシー技)は打ってこないので、通常枠だけに絞る。
// ⚠ データの q/c には特別わざ(eq/ec)も混ざっている(フーディンのカウンター等)ので、eq/ec を必ず引く(2026-10-03タダシさん指摘)
function rkPool(key) {
  const p = D.pokemon[key];
  const eq = new Set(p.eq || []), ec = new Set(p.ec || []);
  return {
    fasts: [...new Set(p.q)].filter(m => D.moves[m] && !eq.has(m)),
    chargeds: [...new Set(p.c)].filter(m => D.moves[m] && !ec.has(m) && m !== 'RETURN' && m !== 'FRUSTRATION'),
  };
}
// ロケット団戦のSPアタック1発ぶんの待ち時間(2026-08-21タダシさん提供の実測)。
// SPアタックを撃つと入力と演出のあいだ手が止まるが、バトルのタイマーは止まらないので、
// その時間ぶんだけ実時間が進む。**GBLの10秒とは別の値**(ロケット団のほうが短い):
//   じぶんが撃つ      … 9秒(18ターン)
//   あいてが撃つ      … シールドで防ぐと7秒(14ターン)／防がないと5秒(10ターン)
// ＝**あいてに撃たせたほうが待ち時間が短い**。ロケット団戦でいちばん大事な「早さ」に直結する。
// あいて(NPC)の硬直(SP後3.5秒など)は**バトル内のターンの話**なので、これとは別に従来どおり効く
const RK_SP_TURNS = { me: 18, foeShd: 14, foe: 10 };
// この対面の「ターンごとの累計待ち時間(ターン換算)」。実時間 = ターン + この値
function rkSpc(res) {
  const a = [];
  let n = 0;
  (res.rows || []).forEach(r => {
    const tn = r.tn === '-' ? Math.max(0, a.length - 1) : r.tn;
    while (a.length <= tn) a.push(n);
    for (let i = 0; i < 2; i++) {
      const e = r.ev[i];
      if (e && e.full !== undefined)
        n += i === 0 ? RK_SP_TURNS.me : (e.shielded ? RK_SP_TURNS.foeShd : RK_SP_TURNS.foe);
    }
    n += mnRowN(r) * MN_FX_TURNS;   // メテノの姿が変わる演出(2.5秒)
    a[tn] = n;
  });
  return a;
}
const rkSpAt = (spc, tn) => spc.length ? spc[Math.max(0, Math.min(tn, spc.length - 1))] : 0;
// 1回のシミュぶんの実時間(ターン換算)。秒にするときは /2
const rkClock = res => res.turns + rkSpAt(rkSpc(res), res.turns);
// ロケット団戦で「こちらにいちばんキツいわざ」を選ぶための評価。低いほどキツい。
// 勝ち負けがまず最優先。勝つ場合は、ロケット団戦でいちばん大事な「早さ」を先に見る
// (決着が遅いほどキツい)＝最悪ケースの秒数が主結果より短く見える逆転を防ぐ。
// 同じ速さなら残りHPが少ないほどキツい。負け(と決着せず)は従来どおり scoreOf で比べる。
// scoreOf は最大1000なので、勝ちはどれも2000以上になり負けと混ざらない
const rkWorstScore = res => {
  if (res.winner !== 0) return scoreOf(res, 0);
  return 2000 + (1000 - rkClock(res)) * 10 + res.final[0].hp / res.final[0].hpMax;
};
// ロケット団のあいてかどうかは statMult(倍率でステータスが決まる)の有無で見分ける
const poolOf = cfg => (cfg && cfg.statMult ? rkPool(cfg.key) : movePool(cfg.key));
// わざ構成の候補を作る。cfg = { fast:固定するノーマル, c1:固定するSP1, c2:指定されたSP2 }
// c2があるときは「SP1候補+SP2」の2本セットを返し、どちらを撃つかはエンジンが相手に合わせて選ぶ
// めざめるパワーは16タイプに展開されるので、素直に並べると候補の先頭を埋め尽くし、
// **実戦の定番わざを押し出してしまう**(ホウオウは19個中17個がめざパで、やきつくすが候補外だった)。
// かといって全部外すと、**でんきカップのレントラーのめざめるパワー(じめん)**のように
// 限られた場面で本命になるものまで消える(2026-08-13タダシさん指摘)。
// そこで **実戦のわざを先に並べてから、めざめるパワーを後ろに全部足す**。
// 先頭5本の枠は実戦のわざが取り、めざパは追加の候補として残るので、
// 刺さる場面ならシミュが選ぶ
const HP_MOVE = /^めざめるパワー/;
const autoFasts = fasts => {
  const real = fasts.filter(m => !HP_MOVE.test(D.moves[m].n));
  if (!real.length) return fasts;
  return real.slice(0, 5).concat(fasts.filter(m => HP_MOVE.test(D.moves[m].n)));
};
// SPアタックの良さ。**タイプ一致(1.2倍)込みのダメージ÷消費ゲージ**に、
// **能力変化ぶんの価値**(PvpEngine.buffAdj)を掛ける。
// タイプ一致を見ないと、一致していない大技(ホウオウのソーラービーム)が上位に残る。
// 能力変化を見ないと、**威力の数字に出ない良いわざが候補から落ちる**
// (シャドウフォレトスの「がんせきふうじ」＝相手の攻撃を下げるわざ・2026-08-13タダシさん指摘)
const dpeOf = (key, m) => {
  const mv = D.moves[m];
  const stab = (D.pokemon[key].ty || []).includes(mv.t) ? 1.2 : 1;
  return mv.p * stab * PvpEngine.buffAdj(mv) / mv.e;
};
function policies(key, cfg) {
  const pool = cfg && cfg.statMult ? rkPool(key) : movePool(key);
  const { chargeds } = pool;
  const fasts = autoFasts(pool.fasts);
  const st = { atk: 1, def: 1, types: D.pokemon[key].ty, buffs: [0, 0] };
  const dpe = m => dpeOf(key, m);
  const top = chargeds.sort((a, b) => dpe(b) - dpe(a)).slice(0, 8);
  const out = [];
  for (const f of (cfg.fast ? [cfg.fast] : fasts)) {
    for (const t of (cfg.c1 ? [cfg.c1] : top)) {
      if (cfg.c2) out.push({ fast: f, charged: t === cfg.c2 ? [t] : [t, cfg.c2] });
      else out.push({ fast: f, throw: t });
    }
  }
  // SPアタックを覚えないポケモン(進化前など)はノーマルアタックだけの構成にする
  if (!out.length) for (const f of (cfg.fast ? [cfg.fast] : fasts)) out.push({ fast: f });
  return out;
}
// 画面で選んでいるわざ(ノーマル/SP1/SP2)を policies 用の指定に変換する。
// 手動で選んだわざが最優先、なければ以前の自動選出で決まったわざ(pin)を使い続ける
// (設定をいじるたびに構成が勝手に変わらないようにする。どちらも無いときだけ自動最適化)
const polOpts = i => ({ fast: S[i].fast || S[i].pin.fast || undefined,
  c1: S[i].c1 || S[i].pin.c1 || undefined, c2: S[i].c2 || undefined });
// 自動選出のわざを未確定に戻す(ポケモンを替えた・リーグを替えたときに呼ぶ)
const resetPin = i => { S[i].pin = { fast: null, c1: null }; };

function optimize(cfgL, cfgR) {
  const PL = policies(cfgL.key, cfgL), PR = policies(cfgR.key, cfgR);
  const cache = new Map();
  const play = (a, b) => {
    const k = a + ':' + b;
    if (!cache.has(k)) {
      const res = PvpEngine.simulate(D, { ...cfgL, ...PL[a], timing: cfgL.timing || 'optimal' },
                                        { ...cfgR, ...PR[b], timing: cfgR.timing || 'optimal' }, SIMOPT);
      cache.set(k, [scoreOf(res, 0), scoreOf(res, 1)]);
    }
    return cache.get(k);
  };
  let a = 0, b = 0;
  const seen = new Set();
  for (let it = 0; it < 24; it++) {
    const key = a + ',' + b;
    if (seen.has(key)) break;
    seen.add(key);
    let bestA = a;
    for (let x = 0; x < PL.length; x++) if (play(x, b)[0] > play(bestA, b)[0]) bestA = x;
    let bestB = b;
    for (let y = 0; y < PR.length; y++) if (play(bestA, y)[1] > play(bestA, bestB)[1]) bestB = y;
    if (bestA === a && bestB === b) break;
    a = bestA; b = bestB;
  }
  return { left: PL[a], right: PR[b] };
}

// ---- ブレイクポイント(専用ページ /breakpoint/ へのリンク) ----
// じぶん側は個体値・PLをそのまま渡す(向こうで強化の余地を計算する)。
// あいて側は実数値ごと渡す(fst=攻~防~HP)。ロケット団のNPC補正込みの実数値もこの形でそのまま扱える
function bpUrl(L, R) {
  const q = new URLSearchParams();
  if (!PAGE_ROCKET && cap) q.set('lg', String(cap));
  if (PAGE_ROCKET) q.set('rk', '1');   // ロケット団戦はメガのPL52以上がそのまま使える
  q.set('me', L.key);
  if (L.shadow) q.set('msh', '1');
  if (L.ivs) q.set('miv', L.ivs.join('.'));
  if (L.level) q.set('mpl', L.level);
  if (L.fast) q.set('mv', L.fast);
  q.set('foe', R.key);
  if (R.shadow) q.set('fsh', '1');
  const st = PvpEngine.buildStats(D, R);
  q.set('fst', [st.atk.toFixed(2), st.def.toFixed(2), st.hp].join('~'));
  if (R.fast) q.set('fmv', R.fast);
  return '/breakpoint/?' + q.toString();
}

// 指定個体値でCP上限を超えない最大PLを返す
function maxLevelFor(key, ivs, capV, maxLv) {
  const LV = levelsUpTo(plTop(maxLv));
  let lo = 0, hi = LV.length - 1, li = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const st = PvpEngine.buildStats(D, { key, ivs, level: LV[mid] });
    if (!capV || st.cp <= capV) { li = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return LV[li];
}
// ---- 画面状態 ----
let cap = 1500;
const mkSide = () => ({ key: null, shields: 2, timing: 'optimal', fast: null, c1: null, c2: null,
  pin: { fast: null, c1: null },   // 自動選出で決まったわざの控え(一度決まったら固定するため)
  shieldMode: null, shieldSlots: [true, true, false, false, false], shieldRest: false,
  spMode: ['opt', 'opt', 'opt', 'opt', 'opt'], spModeRest: 'opt',
  spMv: ['auto', 'auto', 'auto', 'auto', 'auto'], spMvRest: 'auto',
  ivMode: 'auto', mIvs: null, mLevel: null, shadow: false, maxLv: 51, megaLv: 4, spq: 1, spOpen: false,
  carry: false, cHp: 100, cEn: 0, bluff: false });
const S = [mkSide(), mkSide()];
const sideEl = [document.getElementById('sideL'), document.getElementById('sideR')];
// 側のタイミング設定 → 発ごとのSP設定で使う記号(最短=min / 同時=sync / それ以外=最適)
const spModeOf = i => S[i].timing === 'asap' ? 'min' : S[i].timing === 'sync' ? 'sync' : 'opt';

// ---- 検索候補 ----
sideEl.forEach((el, i) => {
  // 「発ごとのSP設定」の見出しをタップで開閉(SPアタック2選択時は既定で折りたたむ)
  el.querySelector('.custSp .popttl').onclick = () => {
    if (S[i].timing === 'plan') return;   // ﾏﾆｭｱﾙ中は常に開いたまま
    S[i].spOpen = !S[i].spOpen;
    const spEl = el.querySelector('.custSp');
    spEl.classList.toggle('fold', !S[i].spOpen);
    spEl.querySelector('.popttl').setAttribute('aria-expanded', S[i].spOpen);
  };
  const inp = el.querySelector('input'), list = el.querySelector('.sugg-list');
  inp.addEventListener('compositionend', () => {
    const v = toKata(inp.value);
    if (v !== inp.value) inp.value = v;
    inp.dispatchEvent(new Event('input'));
  });
  inp.addEventListener('input', e => {
    if (!e.isComposing) {
      const v = toKata(inp.value);
      if (v !== inp.value) inp.value = v;
    }
    const q = toKata(inp.value.trim());
    if (!q) { list.style.display = 'none'; return; }
    const hits = searchPk(q, k => rkFoeOk(i, k));
    if (!hits.length) { list.style.display = 'none'; return; }
    list.innerHTML = hits.map(k => suggRow(k, ngOf(k))).join('');
    list.style.display = 'block';
    list.querySelectorAll('div[data-k]').forEach(d => d.onclick = () => {
      list.style.display = 'none';
      inp.value = D.pokemon[d.dataset.k].n;
      pick(i, d.dataset.k);
    });
  });
  document.addEventListener('click', e => { if (!el.contains(e.target)) list.style.display = 'none'; });
  // シールド・タイミング(ﾏﾆｭｱﾙ選択時は入力欄を表示)
  el.querySelectorAll('.shields button').forEach(b => b.onclick = () => {
    el.querySelectorAll('.shields button').forEach(x => x.setAttribute('aria-pressed', x === b));
    S[i].shieldMode = b.dataset.v === 'plan' ? 'plan' : null;
    if (!S[i].shieldMode) S[i].shields = +b.dataset.v;
    el.querySelector('.custShield').style.display = S[i].shieldMode ? 'block' : 'none';
    run();
  });
  el.querySelectorAll('.timing button').forEach(b => b.onclick = () => {
    el.querySelectorAll('.timing button').forEach(x => x.setAttribute('aria-pressed', x === b));
    S[i].timing = b.dataset.v;
    // 最適/最短/同時を押したら発ごとの設定も一括でそのタイミングに揃える
    if (S[i].timing !== 'plan') {
      const m = spModeOf(i);
      S[i].spMode = [m, m, m, m, m];
      S[i].spModeRest = m;
    }
    el.querySelector('.custSp').style.display = (S[i].timing === 'plan' || S[i].c2) ? 'block' : 'none';
    run();
  });
  // シールドの小窓(何発目で使うか)
  const syncShieldSlots = () => {
    el.querySelectorAll('.shslots button').forEach(b => {
      const k = +b.dataset.slot;
      b.setAttribute('aria-pressed', k === 6 ? !!S[i].shieldRest : !!S[i].shieldSlots[k - 1]);
    });
  };
  syncShieldSlots();
  el.querySelectorAll('.shslots button').forEach(b => b.onclick = () => {
    const k = +b.dataset.slot;
    if (k === 6) S[i].shieldRest = !S[i].shieldRest;
    else S[i].shieldSlots[k - 1] = !S[i].shieldSlots[k - 1];
    syncShieldSlots();
    run();
  });
  // 個体値: 理想(自動)/マニュアル切替。マニュアルを開いたら現在の理想値を初期値に入れる
  const ivInputs = ['ivA', 'ivD', 'ivH', 'ivL'].map(c => el.querySelector('.' + c));
  el.querySelectorAll('.ivmode button').forEach(b => b.onclick = () => {
    el.querySelectorAll('.ivmode button').forEach(x => x.setAttribute('aria-pressed', x === b));
    S[i].ivMode = b.dataset.v;
    el.querySelector('.custIv').style.display = S[i].ivMode === 'manual' ? 'block' : 'none';
    if (S[i].ivMode === 'manual' && S[i].key && !S[i].mIvs) {
      const r1 = rank1(S[i].key, cap, 0, S[i].maxLv, S[i].shadow);
      S[i].mIvs = r1.ivs.slice(); S[i].mLevel = r1.level;
    }
    if (S[i].mIvs) {
      ivInputs[0].value = S[i].mIvs[0]; ivInputs[1].value = S[i].mIvs[1];
      ivInputs[2].value = S[i].mIvs[2]; ivInputs[3].value = S[i].mLevel;
    }
    run();
  });
  // パターン別最適個体: 入手方法の個体値下限つきランク1個体を入力欄へ反映
  el.querySelectorAll('.ivpresets button').forEach(b => b.onclick = () => {
    if (!S[i].key) return;
    const r = rank1(S[i].key, cap, +b.dataset.f, S[i].maxLv, S[i].shadow);
    S[i].mIvs = r.ivs.slice(); S[i].mLevel = r.level;
    ivInputs[0].value = r.ivs[0]; ivInputs[1].value = r.ivs[1];
    ivInputs[2].value = r.ivs[2]; ivInputs[3].value = r.level;
    el.querySelectorAll('.ivpresets button').forEach(x => x.setAttribute('aria-pressed', x === b));
    run();
  });
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  ivInputs.forEach((inp, k) => inp.onchange = () => {
    if (!S[i].mIvs) S[i].mIvs = [15, 15, 15];
    el.querySelectorAll('.ivpresets button').forEach(x => x.setAttribute('aria-pressed', false));   // 手入力したらパターン選択を解除
    if (k < 3) {
      S[i].mIvs[k] = clamp(Math.round(+inp.value || 0), ivFloorOf(S[i].key, S[i].shadow), 15); inp.value = S[i].mIvs[k];   // 交換不可は10未満にできない
      // 個体値に合わせてPLをCP上限内の最大(最適)レベルへ自動調整
      S[i].mLevel = maxLevelFor(S[i].key, S[i].mIvs, cap, S[i].maxLv);
      ivInputs[3].value = S[i].mLevel;
    } else { S[i].mLevel = clamp(Math.round((+inp.value || 1) * 2) / 2, lvFloorOf(S[i].key), plTop(S[i].maxLv)); inp.value = S[i].mLevel; }
    run();
  });
  // メガLv(＋わざを持つメガだけ): 追加SPアタックの威力倍率。既定はLv4(1.3倍)
  el.querySelectorAll('.mlvwrap .mlvseg button').forEach(b => b.onclick = () => {
    S[i].megaLv = +b.dataset.lv; syncSmax(i); run();
  });
  // SPの出来(ミニゲームの威力の倍率・2026-09-22): この側のSPアタック全部に効く。既定は100%
  el.querySelectorAll('.spqwrap .mlvseg button').forEach(b => b.onclick = () => {
    S[i].spq = +b.dataset.pw; syncSideCtl(i); run();
  });
  // スーパーマックスレベル(メガ専用): PL上限を52/53へ拡張。同じタブ再タップで解除
  el.querySelectorAll('.smax button').forEach(b => b.onclick = () => {
    const lv = +b.dataset.lv;
    S[i].maxLv = S[i].maxLv === lv ? 51 : lv;
    syncSmax(i);
    if (S[i].ivMode === 'manual' && S[i].mIvs) {   // マニュアルPLも新上限で自動調整
      S[i].mLevel = maxLevelFor(S[i].key, S[i].mIvs, cap, S[i].maxLv);
      el.querySelector('.ivL').value = S[i].mLevel;
    }
    run();
  });
  // シャドウタブ: この側にシャドウ補正(攻撃1.2倍・防御5/6)をかける
  el.querySelector('.shadowtab').onclick = () => {
    // ロケット団戦のあいてはシャドウ固定(押しても切り替えない)
    if (el.querySelector('.shadowtab').getAttribute('aria-disabled') === 'true') return;
    S[i].shadow = !S[i].shadow;
    el.querySelector('.shadowtab').setAttribute('aria-pressed', S[i].shadow);
    if (S[i].key) {
      el.querySelector('input').value = (S[i].shadow ? 'シャドウ' : '') + D.pokemon[S[i].key].n;
      if (S[i].mvDef) applyDefaultMoves(i, true);   // 既定のままなら、シャドウ用の確定値に入れ替える
      run();
    }
  };
  // ★登録: いまの構成(個体値・わざ込み)を登録リストへ。同じポケモンは上書き
  el.querySelector('.savepk').onclick = () => {
    if (!S[i].key) return;
    // 左(じぶん)はじぶん用・右(あいて)はあいて用のリストへ(2026-09-14)
    const l = loadMyPk(i).filter(m => m.key !== S[i].key);
    l.unshift({ key: S[i].key, ivMode: S[i].ivMode, mIvs: S[i].mIvs, mLevel: S[i].mLevel,
                fast: S[i].fast, c1: S[i].c1, c2: S[i].c2, shadow: S[i].shadow, maxLv: S[i].maxLv, megaLv: S[i].megaLv });
    saveMyPkList(l, i); renderMyPk();
    const b = el.querySelector('.savepk');
    b.textContent = '★登録した！'; setTimeout(() => { b.textContent = '★登録'; }, 1200);
  };
  // ★登録リストのタブ: タップで一覧を開閉
  el.querySelector('.mypktab').onclick = () => {
    const box = el.querySelector('.mypklist');
    const open = box.style.display === 'none';
    if (open) renderMyPk();
    box.style.display = open ? 'block' : 'none';
    el.querySelector('.mypktab').setAttribute('aria-pressed', open);
  };
  // ブラフ: 相手のシールドが残っている間、消費の軽いSPを撃ってシールドを使わせにいくか
  el.querySelectorAll('.bluff button').forEach(b => b.onclick = () => {
    el.querySelectorAll('.bluff button').forEach(x => x.setAttribute('aria-pressed', x === b));
    S[i].bluff = b.dataset.v === '1';
    run();
  });
  // 連戦(引き継ぎ): 開始HP%と開始ゲージ
  el.querySelectorAll('.carry button').forEach(b => b.onclick = () => {
    el.querySelectorAll('.carry button').forEach(x => x.setAttribute('aria-pressed', x === b));
    S[i].carry = b.dataset.v === 'on';
    el.querySelector('.custCarry').style.display = S[i].carry ? 'block' : 'none';
    el.querySelector('.cHp').value = S[i].cHp;
    el.querySelector('.cEn').value = S[i].cEn;
    run();
  });
  el.querySelector('.cHp').onchange = e => {
    S[i].cHp = Math.min(100, Math.max(1, Math.round(+e.target.value || 100)));
    e.target.value = S[i].cHp;
    el.querySelectorAll('.cpre button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.hp === S[i].cHp));
    run();
  };
  el.querySelector('.cEn').onchange = e => {
    S[i].cEn = Math.min(100, Math.max(0, Math.round(+e.target.value || 0)));
    e.target.value = S[i].cEn;
    run();
  };
  el.querySelectorAll('.cpre button').forEach(b => b.onclick = () => {
    S[i].cHp = +b.dataset.hp;
    el.querySelector('.cHp').value = S[i].cHp;
    el.querySelectorAll('.cpre button').forEach(x => x.setAttribute('aria-pressed', x === b));
    run();
  });
  // わざ欄。いちばん下の「＋ 自由設定」を選ぶと、性能を自分で決めたわざを作れる
  const mvPick = (cls, key, isFast) => el.querySelector(cls).onchange = e => {
    const v = e.target.value;
    S[i].mvDef = false;   // 手で選んだ＝以後は既定を入れ直さない
    if (v === CUST_PICK) { pickCustom(e.target, isFast, S[i][key], id => { S[i][key] = id; run(); }); return; }
    S[i][key] = v; run();
  };
  mvPick('.selFast', 'fast', true);
  mvPick('.selC1', 'c1', false);
  mvPick('.selC2', 'c2', false);
  // SPアタック2の「×」= 2本目を外して1本に戻す(2026-08-13タダシさん指示)。
  // プレースホルダーを選び直しても外せるが気づきにくく、発ごとのSP設定が出っぱなしになる
  el.querySelector('.c2clear').onclick = () => { S[i].c2 = null; S[i].mvDef = false; resetSpPlan(i); run(); };
});

// リーグ/カップ切替の共通処理(わざ再選択とマニュアルPLの上限内再調整)
// 自動選出で確定したわざ(pin)だけ新リーグで選び直す。手動で選んだわざは変えない
function afterCapChange() {
  S.forEach((s, i) => resetPin(i));
  S.forEach((s, i) => { if (s.mvDef) applyDefaultMoves(i, true); });   // 既定のままの側は新しいリーグの確定値に入れ替える
  S.forEach((s, i) => {
    if (s.ivMode === 'manual' && s.mIvs && s.key) {
      s.mLevel = maxLevelFor(s.key, s.mIvs, cap, s.maxLv);
      sideEl[i].querySelector('.ivL').value = s.mLevel;
    }
  });
  // パーティ診断の空欄の既定はリーグの確定値に依存する(mockDefaultMoves)ので、
  // リーグ・カップを替えたらわざ欄を描き直す(描き直さないと表示だけ前のリーグの既定が残る)
  if (typeof syncPartySlot === 'function') [0, 1, 2].forEach(i => syncPartySlot(i));
  run();
}
document.getElementById('leagues').querySelectorAll('.lgbtn[data-cap]').forEach(b => b.onclick = () => {
  document.querySelectorAll('.lgbtn').forEach(x => x.setAttribute('aria-pressed', x === b));
  cap = +b.dataset.cap;
  // 特殊カップの選択は解除
  cup = null;
  cupTab.textContent = '特殊カップ';
  cupwin.style.display = 'none';
  afterCapChange();
});

// ---- 特殊カップ(タップで一覧を開き、選ぶとそのカップの上限・環境リストに切替) ----
let cup = null;
const cupTab = document.getElementById('cupTab');
const cupwin = document.getElementById('cupwin');
// 過去のカップ(そのカップが最後に開催されたときの環境)。現行と同じ形なので、選べば全モードがそのまま動く。
// ファイルが大きいので、一覧を開いたときだけ読みに行く
let pastCups = null, pastOpen = false, pastLoad = null;
const cupYm = c => c.ym ? `${+c.ym.slice(0, 4)}年${+c.ym.slice(5, 7)}月` : '';
const cupTitle = c => c.label + (c.ym ? `・${cupYm(c)}` : '');
function loadPast() {
  if (pastLoad) return pastLoad;
  pastLoad = new Promise(res => {
    const sc = document.createElement('script');
    sc.src = '/assets/meta_past.js';
    sc.onload = sc.onerror = () => {
      const live = new Set((window.CUP_LISTS || []).map(c => c.slug));
      // いま一覧に出ているカップは二重に出さない(中身は同じ)
      pastCups = (window.PAST_CUPS || []).filter(c => !live.has(c.slug));
      res(pastCups);
    };
    document.head.appendChild(sc);
  });
  return pastLoad;
}
// 公式の日程（build_meta.py が c.per に入れる・日本時間で各日午前6時に切り替わる）から「開催中・◯/◯まで」「◯/◯から」
const cupMd = d => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
function cupWhen(c) {
  if (!Array.isArray(c.per) || !c.per.length) return '';
  const k = new Date(Date.now() + (9 - 6) * 3600e3).toISOString().slice(0, 10);   // 日本時間の午前6時前は前の日
  const now = c.per.find(p => p[0] <= k && k < p[1]);
  if (now) return `<b class="cuplive">開催中・${cupMd(now[1])}まで</b>・`;
  const next = c.per.find(p => k < p[0]);
  return next ? `${cupMd(next[0])}から・` : '';
}
const cupBtn = c =>
  `<button data-slug="${c.slug}" aria-pressed="${!!(cup && cup.slug === c.slug)}">${c.label}<small>${cupWhen(c)}${c.ym ? cupYm(c) + '・' : ''}${c.cp === 10000 ? 'CP上限なし' : 'CP' + c.cp}</small></button>`;
function pastHtml() {
  if (!pastCups) return '<div class="pastload">読み込み中…</div>';
  let year = '';
  return pastCups.map(c => {
    const y = c.ym.slice(0, 4);
    const head = y === year ? '' : `<div class="pastyear">${+y}年</div>`;
    year = y;
    return head + cupBtn(c);
  }).join('');
}
function renderCups() {
  const box = document.getElementById('cupslots');
  const pbox = document.getElementById('pastslots');
  // マイ環境(対戦記録から作った自分の土俵の環境)。5戦以上記録したリーグだけ出す
  // 記録のあるCP上限を全部見る(リトル(500)などのカップで記録した人も出るように・2026-09-05)
  const myCaps = [...new Set(BLOG.map(r => r.cap))].sort((a, b) => a - b);
  const myBtns = myCaps.map(c0 => {
    const n = BLOG.filter(r => r.cap === c0).length;
    return n >= 5 ? `<button class="mycup" data-my="${c0}" aria-pressed="${!!(cup && cup.slug === 'my' + c0)}" title="対戦記録から作った、あなたの土俵の環境リストです。環境一覧・対策さがし・パーティ診断がこのリストで動きます">📒 マイ環境(${blLgName(c0)})<small>あなたの記録${n}戦から</small></button>` : '';
  }).join('');
  box.innerHTML = myBtns + (window.CUP_LISTS || []).map(cupBtn).join('');
  box.querySelectorAll('button[data-my]').forEach(x => x.onclick = () => selectMyCup(+x.dataset.my));
  document.getElementById('pasttab').setAttribute('aria-expanded', pastOpen);
  pbox.style.display = pastOpen ? 'flex' : 'none';
  if (pastOpen) pbox.innerHTML = pastHtml();
  [box, pbox].forEach(b => b.querySelectorAll('button[data-slug]')
    .forEach(x => x.onclick = () => selectCup(x.dataset.slug)));
}
function selectCup(slug) {
  // マイ環境(対戦記録から作るカップ)はここで分岐(共有URL・リロードの cup=my1500 もここに来る)
  const my = /^my(\d+)$/.exec(slug || '');   // リトル(500)などCP上限が何であっても受ける
  if (my) { selectMyCup(+my[1]); return; }
  const c = (window.CUP_LISTS || []).find(x => x.slug === slug)
    || (pastCups || []).find(x => x.slug === slug);
  if (!c) {
    // 共有リンクから開いたときは、過去のカップをまだ読んでいないことがある
    if (!pastCups) loadPast().then(ps => { if (ps.some(x => x.slug === slug)) selectCup(slug); });
    return;
  }
  cup = c;
  cap = c.cp === 10000 ? 0 : c.cp;
  document.querySelectorAll('.lgbtn').forEach(x => x.setAttribute('aria-pressed', false));
  cupTab.setAttribute('aria-pressed', true);
  cupTab.textContent = c.label;
  cupwin.style.display = 'none';
  afterCapChange();
}
document.getElementById('pasttab').onclick = () => {
  pastOpen = !pastOpen;
  renderCups();
  if (pastOpen && !pastCups) loadPast().then(() => { if (pastOpen) renderCups(); });
};
cupTab.onclick = () => {
  const open = cupwin.style.display === 'none';
  renderCups();
  cupwin.style.display = open ? 'block' : 'none';
  // 一覧を開いているあいだは「特殊カップ」を選択中として光らせる(前のリーグが選ばれたままだと紛らわしい)。
  // 何も選ばずに閉じたら、いま実際に使っているリーグの表示へ戻す
  if (open) {
    document.querySelectorAll('.lgbtn').forEach(x => x.setAttribute('aria-pressed', x === cupTab));
  } else if (!cup) {
    document.querySelectorAll('.lgbtn').forEach(x => x.setAttribute('aria-pressed', +x.dataset.cap === cap));
  }
};

// ---- 使い方・マークの見かた(ページ最下部) ----
// 画面の中には結論だけを置き、説明の文章はすべてここに集める。
// のちに「説明ありモード」を作るときは、ここの文章を画面内へ戻す形にする。
const HELP_HTML = `
  <h4>マークの見かた</h4>
  <div class="hlegend">
    <div><i>🛡</i>シールド（残り枚数・使った回数）</div>
    <div><i>⏱</i>かかった時間（秒）</div>
    <div><i>${SWAPMK}</i>交代する／した</div>
    <div><i>▶</i>SPアタックを撃つ指示</div>
    <div><i>🎲</i>ランダムで決まる</div>
    <div><i>📌</i>固定（必ずこれが出る）</div>
    <div><i>⏸️</i>硬直（あいてが動けない）</div>
    <div><i><i class="shadowmark"></i></i>シャドウ</div>
  </div>

  <h4>「SCP」とは</h4>
  <p>ポケモン名の横に出る<b>SCP＝攻撃・防御・HPを総合した対戦(PvP)向けの評価値</b>です。
  CPは攻撃に寄った計算なので、耐久も効くトレーナーバトルでは<b>SCPのほうが強さの目安</b>になります。
  「理想(自動)」は<b>SCPが最大になる個体値</b>（CP制限のあるリーグでは上限に収まる中で）を選んでいます。</p>

${PAGE_ROCKET ? '' : `
  <h4>「ブラフ」の設定</h4>
  <p>ブラフ＝<b>軽いSPアタックをわざと撃ってシールドを使わせる駆け引き</b>。
  環境一覧・対策さがし・パーティ診断では、<b>じぶんとあいての両方に同じ前提</b>を使います。
  既定は<b>しない</b>（運に頼らない見方）。<b>する</b>にするとお互いが駆け引きしてくる見方になります。
  マスターリーグのようにSPを２本持つポケモンが多いほど差が出ます。
  1対1シミュでは、左右のパネルで別々に指定できます。</p>

  <h4>メガの追加SPアタック「＋わざ」とメガLv</h4>
  <p>スーパーマックスレベルに到達できるメガシンカは、メガシンカ中だけ使える<b>３本目のSPアタック</b>（わざ名の最後が「＋」）を持ちます。
  GOバトルリーグでも使えるので、そのメガのSPアタックの欄に<b>「げきりん＋」のように並びます</b>（このシミュレーターはSP2本で戦うので、3本のうち2本を選びます）。</p>
  <p>＋わざは<b>メガレベルが上がるほど威力が上がります</b>（Lv1=1.0倍／Lv2=1.1倍／Lv3=1.2倍／Lv4＝スーパーマックス=1.3倍）。
  トレーナーバトルでも同じ倍率がかかるので、＋わざを持つメガを選ぶと<b>「メガLv」</b>の切り替えが出ます。
  <b>既定はLv4（最大）</b>。環境一覧・対策さがしなど一覧の相手はLv4で計算します。ほかのわざには効きません。</p>
  <p>対戦データにまだ性能が入っていない＋わざ（消費ゲージが未発表のもの）は出ません。</p>

  <h4>メガ・ゲンシのCP自動調整</h4>
  <p>メガ・ゲンシのCPがリーグやカップの上限を超えるときは、バトルのあいだだけPLが自動で下がり、上限に収まるいちばん高いPL（0.5刻み）で戦います。個体値はそのままです。入手できる最低PLより低いPLで戦うポケモン（メガディアンシーや伝説のメガ・ゲンシなど。伝説はPL20が基準）には「PL◯→PL◯に自動調整」と出ます。
  GOバトルリーグではメガのPLは51までで計算します（ロケット団戦ではPL52以上も使えます）。</p>

  <h4>パーティ診断の「平均勝率」</h4>
  <p>環境上位の相手<b>１匹あたり</b>、パーティの何匹が勝てるかを割合で出したものです。
  ３匹編成で<b>50％</b>なら「どの相手にも平均1.5匹が勝てる」という意味になります。
  数字が大きいほど、どの相手にも選べる手が多いパーティです（勝てるのが0匹の相手が<b>穴</b>）。</p>

  <h4>パーティ診断の「実戦想定」</h4>
  <p>平均勝率は環境上位50匹を<b>同じ重さ</b>で数えたものですが、実際は<b>上位の相手ほどよく当たります</b>。
  そこで順位の重みを掛けたものが<b>実戦想定</b>です（環境勝率と同じ重みの付け方）。
  よく当たる相手に強いパーティほど、平均勝率より高く出ます。</p>

  <h4>対戦記録と「マイ環境」</h4>
  <p>GBLの環境は<b>レート帯によって採用率がけっこう違います</b>。「対戦記録」のページで戦った相手を
  記録すると、ツールの環境リスト（全体像）ではなく<b>あなたの土俵の環境</b>で分析できます。</p>
  <ul>
    <li><b>記録の中身</b> … あいての3匹（1匹目＝初手）・勝敗・自分のパーティ。
      見えたぶんだけの記録でかまいません。記録は<b>この端末の中だけ</b>に保存され、リーグごとに別集計です</li>
    <li><b>じぶんのパーティ</b> … 入力欄のいちばん上の「変更」で入れ替えます（パーティ診断の3枠と同じ3匹です）。
      「最近:」のボタンは記録から自動で拾ったパーティで、押すと３匹まとめて入れ替わります</li>
    <li><b>パーティ(🧩タブ)</b> … 自分が使ったパーティごとの戦った数と勝率です。並び（初手）が違えば別のパーティとして数えます</li>
    <li><b>初手(🎬タブ)</b> … あいての初手ごとの勝率と、その初手の<b>裏（2・3匹目）によくいるポケモン</b>を多い順に３匹（その初手だった対戦のうち裏にいた割合）。
      下には自分の初手ごとの勝率も出ます</li>
    <li><b>裏読み</b> … 入力欄であいての１匹目（初手）を入れた瞬間に、自分の記録からその初手の<b>裏にいた割合</b>を高い順に出します。
      ２匹目まで入れると、その２匹を含む対戦だけに絞って３匹目を読み直します。候補を押すと空いている枠に入ります。
      裏は２匹いるので、割合の合計は100%を超えます。記録が５戦未満のときは参考程度です</li>
    <li><b>採用率</b> … 記録した対戦のうち、そのポケモンがパーティに入っていた割合です。
      「勝率」はそのポケモンがいた対戦でのあなたの勝率で、<b>低いほど苦手な相手</b>です。「対策」を押すと対策さがしへ飛びます</li>
    <li><b>相性(⚔️タブ)</b> … 記録した相手を自動集計して、タイプごとの通りやすさをボタンで選んだ１つずつグラフに出します。
      <b>攻撃面(⚔️)</b>＝そのタイプのわざで攻撃したとき弱点を突ける相手/耐性で軽減される相手の割合(相手のタイプに対して・複合タイプは掛け算)。
      <b>防御面(🛡️)</b>＝そのタイプのポケモンで受けたとき、相手の<b>定番わざ構成</b>(環境の確定値・載っていなければ効率順の
      ノーマル＋SP2本)で弱点を突かれる/耐性で軽減できる割合です。タイプ一致でないわざ(マリルリのれいとうビームなど)も数えます</li>
    <li><b>レート</b> … 記録するときに「レート」欄に数字を入れると、📈タブに折れ線グラフが出ます。
      毎戦入れる必要はありません（レートが分かる<b>５戦セットの区切りで入れる形でOK</b>。入れた記録だけが点になります）</li>
    <li><b>削除</b> … 履歴タブで１件ずつ消せます（×→「削除する?」の２タップ）。いちばん下の
      「🗑 すべて削除」はそのリーグの記録を全部消します（確認ウィンドウが出てから消えるので、押しまちがいでは消えません）</li>
    <li><b>刺さるポケモン</b> … あなたの記録の上位20匹（採用数の重み付き）に、どのポケモンがいちばん勝てるかを
      シミュレートします。前提は環境一覧などと同じ（理想個体値・環境の定番わざ構成・シールド0-0/1-1/2-2の3通り・
      ブラフは画面の設定）です。候補は全体の環境上位100匹＋記録に出てきた相手＋★登録リストです</li>
    <li><b>マイ環境</b> … ５戦以上記録すると、特殊カップの一覧に「📒 マイ環境」が出ます。選ぶと
      <b>環境一覧・対策さがし・パーティ診断がそのまま、あなたの記録から作った採用率順のリスト（直近100戦・上位50匹）で動きます</b>。
      わざ構成は環境の確定値（載っていなければ効率順）を使います。記録を足したら選び直すと最新になります</li>
  </ul>

  <h4>パーティ診断の「🎯 穴チェック」</h4>
  <p><b>１マス＝環境の１匹</b>で、色はその相手に<b>勝てるかどうか</b>です。
  <b>緑（２匹勝ち）</b>＝２匹以上が勝てる／<b>黄（１匹頼み）</b>＝１匹しか勝てない／<b>赤（穴）</b>＝３匹とも勝てない。
  <b>１匹頼み</b>は、その１匹を先に失うとそこが<b>穴になる</b>ということです。</p>
  <p>帯は<b>環境順位のグループ</b>に分かれていて、<b>上の帯ほどよく当たる相手</b>です。
  よく当たるグループほどマスを大きくしてあるので、<b>上に赤や黄があるほど深刻</b>だと形で分かります
  （同じ「穴１匹」でも、1位が相手なのか50位が相手なのかで重さがまるで違うため）。
  凡例をタップするとその相手だけに表を絞り込めます。</p>

  <h4>パーティ診断の「📋 診断」</h4>
  <p>いまの並びが<b>どれだけ弱いか・誰に弱いか・次に何をすればいいか</b>を文でまとめます。
  苦手な相手は<b>名前と環境順位</b>で出します（タイプだけ分かっても次の手は決まらないため）。
  深刻度は<b>環境上位10位に何匹いるか</b>で見ています（使用率の低い相手ばかりなら、急いで埋める必要はありません）。</p>

  <h4>パーティ診断の「⚔️ 得意な場面」</h4>
  <p><b>横棒は勝ち数そのもの</b>です。環境上位50匹と戦って、
  <b>🛡2-2（シールドが残っている序盤）で何勝／🛡0-0（切れた終盤）で何勝</b>かを並べています。
  どちらも<b>おたがい同じ枚数</b>です。
  <b>真ん中の線が半分（25匹）</b>なので、<b>線より右なら半分以上に勝てる</b>と読んでください。
  序盤と終盤は<b>同じ50匹と別々に戦った結果</b>なので、２本を足しても50にはなりません。</p>
  <p><b>役割</b>は、その線をどちら側で越えているかで決まります。
  <b>万能</b>＝どちらも25勝以上／<b>序盤型</b>＝🛡2-2だけ／<b>終盤型</b>＝🛡0-0だけ／
  <b>苦戦</b>＝どちらも25勝未満。シールドは<b>SPアタックしか防げない</b>ので、
  実測では<b>高威力のSPを持つほど終盤型</b>、<b>安いSPを撃てる・ノーマルアタックが強いほど序盤型</b>になります。
  <b>どの型で揃えるのが正解、というものはありません</b>。終盤型で揃えれば相手のシールドが早く尽きて
  終盤に押し込みやすく、序盤型で揃えれば相手はシールドの使いどころを見失います。バランス型も当然ありです。
  ここは<b>いまどうなっているかを映すだけ</b>なので、狙う戦い方に合わせて
  <b>🔧序盤型を探す／🔧終盤型を探す</b>から入れ替え候補を出してください。</p>
  <p>右端の<b>穴+◯</b>は、<b>そのポケモンを抜いたときに増える穴の数</b>です
  （＝その相手に勝てるのがそのポケモンしかいない）。<b>増えない</b>と出たら、
  他の２匹で代われるので入れ替えても穴は増えません。
  行をタップすると、そのポケモンだけが勝てる相手に表を絞り込みます。</p>

  <h4>パーティ診断のシールドの数字</h4>
  <p>🛡のボタンに付く数字は、<b>その枚数で戦ったときの穴の数</b>です。
  わざ構成はいま選んでいる枚数で決めたものを使い回すので、
  「同じ３匹のまま、シールドの枚数だけ変えたらどうなるか」が見られます。</p>

  <h4>パーティ診断の「🔧 入れ替え候補」</h4>
  <p>いまの<b>穴</b>（穴が無ければ<b>１匹頼み</b>以下の対面）を埋められるポケモンを探し、
  <b>どのポケモンと入れ替えると穴が何匹減り、勝率がどう変わるか</b>を出します。
  <b>枠ごとに「①マリルリを替えるなら…」とまとめて、それぞれ３つまで</b>候補を並べます。
  並びは「穴の減り」と「勝率の上がり」の合計順です（穴１匹 ≒ 勝率３ポイントとして扱います）。</p>
  <p>範囲は<b>環境上位</b>（100匹・実戦の定番のわざ構成で計算）と
  <b>全ポケモン</b>（シャドウ込み・約1600匹。わざはダメージ効率で選んだノーマル1本＋SP2本）。
  全ポケモンは数が多いので、<b>穴に強そうな順に絞ってから</b>くらべます（何匹くらべたかは下に出ます）。</p>
  <p>行をタップすると、<b>そこに出ているわざのまま</b>枠に入ります。
  提案の数字はそのわざ構成での結果なので、オートのままだと構成を選び直して数字が変わってしまいます。
  そのため<b>わざはマニュアルに切り替わり</b>、残る２匹も<b>いま出ている構成のまま固定</b>されます
  （＝入れ替えた結果が提案どおりの数字になります）。<b>↩ 元に戻す</b>で１つ前に戻せます。</p>
  <p>入れ替えると<b>続けて次の候補を出します</b>。提案が出なくなるまで繰り返せば、そのリーグでの仕上がりです
  （<b>✅</b>が出ます）。何匹替えて穴と勝率がどう変わったかは<b>入れ替えの記録</b>に残ります
  （リーグやカップを変えると消えます）。</p>

  <h4>パーティ診断の「わざ」ボタン</h4>
  <p><b>白く光っているほうが、いま効いている設定</b>です。タップで切り替わります。</p>
  <p><b>マニュアル</b>（既定）は、枠のわざ欄を自分で選びます。空のままなら効率のよいわざが入ります。
  <b>オート</b>にすると、<b>環境上位にいちばん多く勝てるわざ構成</b>を1匹につき1つ選んで枠に表示します
  （対面ごとに選び直しません）。オート中はわざ欄を操作できません。
  どちらも<b>画面に出ているわざでそのまま計算</b>するので、マスをタップして開く1対1シミュと結果が食い違いません。</p>

  <h4>対策さがしの「範囲」</h4>
  <p>既定は<b>上位50</b>。<b>上位100</b>で51〜100位まで、<b>全ポケモン</b>で順位に関係なく全部（シャドウ込み・約1500匹）から探します。
  あまり使われていないポケモンで刺しにいきたいときは全ポケモンをどうぞ。
  <b>環境一覧・パーティ診断・環境勝率は上位50のまま</b>なので、点数の基準は変わりません。</p>
  <p>全ポケモンのときは、わざを総当たりすると重すぎるので
  <b>そのあいてにいちばん効くノーマル／SPを１本ずつ</b>計算式で選び、名前の下に出しています。
  もっと詰めたいときは行をタップして1対1シミュでわざを変えてみてください。
  表は<b>並び順の上位200件</b>まで出します（全部の件数は表の上に出ます）。</p>

  <h4>特殊カップの「🕘 過去のカップ」</h4>
  <p>特殊カップは開催されていない期間は環境を確かめられませんが、
  <b>そのカップが最後に開催されたときの環境上位100匹</b>を残してあります。
  選べば通常のリーグと同じように<b>環境一覧・対策さがし・パーティ診断・環境勝率</b>が使えるので、
  次にそのカップが来たときに向けて、いまの手持ちで戦えるかを先に試せます。</p>
  <p>カップ名の下の<b>年月がそのカップの最後の開催時期</b>です。
  ここに出るのは<b>環境上位の顔ぶれとわざ構成</b>で、週ごとの推移や実際の使用率ではありません。
  また、勝ち負けの計算は<b>いまのわざ・種族値</b>で行うので、
  古いカップほど当時の実際の戦いとは差が出ます。</p>

  <h4>模擬戦（GBL）の使い方</h4>
  <p><b>じぶん３匹×あいて３匹の対人戦を、実際のバトルの流れで再現する</b>モードです。
  枠にポケモンを入れて<b>▶ バトルスタート！</b>を押すと、タイムラインが1ターン＝0.5秒で流れ、
  <b>決断が要る場面</b>（SPアタックを撃つ？／シールドを使う？／交代する？）で止まって選択肢が出ます。
  選ぶとそこから先が計算し直されて、バトルが続きます。</p>
  <p><b>操作</b>を<b>リアルタイム</b>にすると、実戦どおり<b>止まらずに流れます</b>（既定は止まって選ぶ<b>選択式</b>）。
  ゲージがたまるとHUDの下の<b>SPボタン</b>が点灯するので、実戦と同じタイミングで押します——
  押すと、いま打っているノーマルアタックが終わった切れ目で発動します（２ターンわざの１ターン目に押しても通ります）。
  交代は<b>⇄ボタン</b>。<b>シールド</b>と<b>次のポケモン</b>だけは実戦と同じく画面が出て、シールドは<b>10秒</b>・次のポケモンは<b>12秒</b>の猶予があります
  （過ぎると「受ける」「順番どおり」。選ぶのにかかった時間はバトルの時計に足されます）。リアルタイムでは選び直しはできず、<b>↺やり直し</b>だけできます。
  ノーマルアタックは自動です（連打は要りません）。</p>
  <p><b>ルール</b>を<b>見せ合い</b>にすると、大会・チャレンジと同じ形式になります。
  おたがい<b>６匹を登録して見せ合い</b>、その中から<b>３匹と並び順</b>を選んでから戦います。
  見えるのは<b>ポケモンの種類だけ</b>（わざは見えません）。
  <b>相手が選んだ３匹は、場に出てくるまで分かりません</b>——なので、あいての６匹を見て
  「何を出してくるか」を読みながら選ぶのがこのルールの中身です。</p>
  <ul>
    <li><b>「３匹選出」の相性表</b>が選出の画面です。じぶんの６匹（行）が、あいての６匹（列）それぞれに
    どれだけ勝てるかを、シールド<b>0-0／1-1／2-2の3通り</b>で戦わせた結果を並べています——
    <b>◎</b>＝３通りとも勝ち／<b>◯</b>＝２通りで勝ち／<b>△</b>＝１通りだけ勝ち（惜しい）／<b>✕</b>＝３通りとも負け。
    <b>行を押すとその１匹が選出に入り、押した順が並び順</b>になります（①が初手・もう一度押すと外れます）</li>
    <li>表の<b>いちばん下の行</b>は、<b>選んだ３匹のうち、その相手に勝てる味方が何匹いるか</b>です。
    <b>0＝穴</b>（３匹とも勝てない）で赤、1＝1匹頼みで黄、２匹以上で緑。
    パーティ診断の穴チェックと同じ色・同じ言葉です</li>
    <li><b>あいても同時に選出します</b>。選び方は難易度で変わります——
    <b>EASY</b>＝登録順の上から３匹（こちらを見ずに選ぶ）／
    <b>NORMAL</b>＝<b>あなたの６匹</b>を見て、穴（３匹とも勝てない相手）がいちばん少なくなる３匹／
    <b>HARD</b>＝<b>あなたが選出した３匹</b>を知ったうえで、それに強い３匹。
    並び順は「最悪の対面がいちばんマシな１匹」を初手に置きます</li>
    <li>バトル中も、あいては<b>あなたの６匹を知っている</b>状態で控えを読みます
    （どの３匹を選んだかまでは分からないので、まだ出ていない候補を等しく警戒します）。
    HARDだけは従来どおり、こちらの手の内を最初から全部知っています</li>
    <li><b>🔧 こんな選び方もあります</b>＝あいての６匹すべてへの相性で、じぶんの３匹の組み合わせを
    ぜんぶくらべた候補です。<b>穴（３匹とも勝てない相手）／1匹頼み／2匹勝ち</b>の数はパーティ診断と同じ意味で、
    帯の色（赤・黄・緑）も同じです。<b>正解を出すものではありません</b>ので、好みで選んでください。
    押すとその３匹が並び順ごと入ります（提案の数字と、入れたあとの「いまの選出」の数字は必ず一致します）</li>
    <li><b>同じポケモンは２匹入れられません</b>。<b>メガ・ゲンシもパーティに１匹まで</b>（ゲーム本編と同じ）。
    入れられないポケモンは検索の候補にグレーで出て、理由が出ます</li>
    <li>共有リンクに入るのは<b>あいての６匹</b>だけです（じぶんのパーティは端末内に保存していて、
    ふつうの3対3のときと同じ扱いです）</li>
  </ul>
  <ul>
    <li><b>📋 保存した６匹</b>（見せ合いの６枠の下）＝いま入っている６匹を、わざ構成ごと名前を付けて保存し、あとで「入れる」でまとめて呼び出せます。じぶん側・あいて側で別々に保存できます</li>
    <li><b>🎲 おまかせ３匹</b>（見せ合いでは<b>おまかせ６匹</b>・じぶん側とあいて側の両方にあります）＝
    枠を環境から自動で組みます。でたらめに３匹引くのではなく、
    <b>パーティ診断と同じ考え方</b>で「たがいの穴（３匹とも勝てない相手）を埋め合う組み合わせ」を選ぶので、
    強い相手と練習できて<b>編成の参考にもなります</b>。１匹目は環境上位から採用率の重みでランダムに引き、
    2〜3匹目はその穴をいちばん埋められる候補から選ぶため、<b>押すたびに顔ぶれが変わります</b>。
    わざは環境の定番構成（人が確認した確定値）です</li>
    <li>シールドは<b>両者２枚</b>、交代のクールタイムは<b>両者45秒</b>（GBLの仕様）</li>
    <li><b>SPアタックを撃つと１発につき約10秒かかります</b>（アイコン入力のミニゲームと演出）。
    実際のバトルではそのあいだも<b>タイマーが止まらない</b>ので、下のフレームの時計・タイムラインの
    <b>⏱</b>・決着までの秒数にその時間を足しています。<b>交代のクールタイム45秒にも算入される</b>ので、
    SPを撃つほど次の交代が早く明けます</li>
    <li>手動で交代すると、<b>相手の打ちかけのノーマルアタック１発が交代先に入ります</b>（開幕交代も同じ）</li>
    <li>１匹目の枠の「${SWAPMK}開幕交代」をONにすると、バトル開始と同時に2匹目か3匹目へ交代できます</li>
    <li><b>自分の能力が下がるSPアタック</b>（ブレイブバードなど）を撃った直後は「交代する？」と聞きます。
    下がった能力は交代で消えるので、「ためて連射して下がる」の実戦の動きを再現できます</li>
    <li>SPアタックの選択肢は<b>わざごとのフレーム</b>に<b>「⭐ 最適」「即打ち」</b>の２つのボタンがあります。
    <b>⭐ 最適</b>＝そのわざをいちばん効率のよいタイミングで撃つ（「＋2」なら、ノーマルアタックを
    あと２発はさんでから撃つのが最適という意味）。<b>即打ち</b>＝タイミングを待たず、たまり次第すぐ撃つ。
    おたがいのノーマルアタックが同じターン数の対面では、タイミングを合わせる意味が無いので最適＝即打ちになります。
    ＋1〜＋3発の細かい指定は<b>「…詳細」</b>の中にあります。
    <b>ノーマルアタックだけで倒しきれて、相手のSPアタックも飛んでこない</b>場面では
    <b>「撃たない」が緑に点灯</b>します（撃つのはもったいない＝ゲージを次の対面へ持ち越すのが定石。
    あいてのAIも同じ判断で撃ちません）</li>
    <li><b>あいてのSPアタックが２本のときは、どちらが飛んでくるか分かりません</b>（実戦と同じ。
    見えてしまうと、あいてのブラフが成立しないため）。飛んできたわざはタイムラインで確認できます</li>
    <li>あいての枠の右上の<b>「わざ えらぶ｜オート」</b>で、あいてのわざを<b>オート</b>にすると
    わざ欄が隠れて環境の定番構成で戦います＝<b>何が飛んでくるか完全に分からない実戦の練習</b>ができます。
    「えらぶ」なら今までどおり構成を見ながら戦えます</li>
  </ul>
  <p><b>あいての行動はAIが自動で判断</b>します。上の<b>「あいて難易度」</b>で強さを選べます:</p>
  <ul>
    <li><b>EASY（やさしい）</b>: はじめての人向け。SPアタックは撃てるようになったら<b>すぐ撃ちます</b>が、
    ２本持っていても<b>消費の軽いほうしか使いません</b>。シールドは残っていれば必ず使うので
    <b>軽いわざのブラフにも引っ掛かり</b>、自分からは交代しません</li>
    <li><b>NORMAL（標準・既定）</b>: 実戦の基本戦術で戦う相手。<b>出し負けたらすぐ交代</b>
    （ためたSPは、防がれず効く一撃のときだけ撃ってから）・
    <b>勝てる対面はノーマルアタックだけで倒してゲージをため、次の相手にSPを撃つ</b>（起点づくり）・
    <b>裏に出しても有利にならないときは、SPを１発入れて削ってから下がる</b>・
    ブラフやシールドの温存も使います。不利な相手から逃げ回りながら戦ってきます。
    SPアタックの撃ち方もセオリーどおり: こちらにシールドが残っているあいだは、
    <b>本命の重いわざが撃てるゲージまでためてから</b>撃ってきます（撃つのは軽いほう＝防がれても
    ゲージが残り、重いわざの脅威も消えない）。ためないのは、余裕がないときや、
    軽いわざが弱点を突く・重いわざが通らないなど見せかけの必要がないときです</li>
    <li><b>HARD（最強）</b>: <b>こちらの３匹とわざ構成を最初から全部知っている</b>相手。
    シールドは実際に飛んでくるわざのダメージで判断するので<b>ブラフが効きません</b>。
    戦術はNORMALと同じ基本戦術ですが、控えの読みが予測ではなく実物なので、判断に迷いがありません</li>
  </ul>
  <p>NORMAL・HARDの細かい判断基準は次のとおりです。</p>
  <p><b>対面の頭の交代には細かい基準があります</b>: こちらが<b>自分から交代した</b>ときは、
  いま場にいるあいてのポケモンが「引っ込んだこちらのポケモンへの答え」なら<b>その対面のために温存</b>し、
  新しく出てきたこちらのポケモンには<b>勝てる控えを差し込んで</b>きます
  （例: ウッウ対モルペコでウッウがハガネールに逃げたら、モルペコはウッウ担当のまま下げて、
  ハガネールに勝てる控えを出す——役割の割り当てを守る基本の動きです）。
  <b>五分の対面</b>でも控えの２匹がどちらもこちらの
  ポケモンに強ければ、<b>対応力の高いほうへ即交代</b>して有利を取りにきます。逆に<b>不利な対面</b>でも、
  控えの片方が明らかに弱いときは<b>交代せず残って戦い</b>ます（残る１匹の答えを安売りしないため）。
  このとき<b>シールドは使いません</b>——不利な状況で無理に受けても非効率だからです。</p>
  <p><b>倒されたあと「次に誰を出すか」も効率で決めます</b>: こちらのゲージが乏しくてSPアタックを撃たれない
  （撃たれても痛手にならない）ときは、<b>あえて有利でないポケモンを出して起点</b>にし、ノーマルアタックだけで
  倒してゲージをためてきます（有利なポケモンは後の対面まで温存）。並んだときは
  <b>まだ見せていない３匹目を温存</b>し、次に<b>ノーマルアタックのチャージ効率が高いほう</b>
  （＝より多くためられる＝起点づくりに向いている）、それも同じくらいなら<b>被ダメージが少ないほう</b>を出します。
  <b>おたがいが同時に倒れたとき</b>は読み合いになりようがないので、2分の1で決まります。
  さらに、<b>こちらが交代できないあいだ（交代直後の45秒）は五分の対面でも有利な控えを差し込み</b>、
  こちらの交代に合わせて有利なポケモンを出し返し、<b>デバフを受けたら不利・五分の対面なら交代で下げ消し</b>します
  （有利な対面ならそのまま戦い、勝てる控えがいなければ残ります）。</p>
  <p>EASYとNORMALのAIは<b>ずるをしません</b>: シールドを使うかどうかは、実際に飛んできたわざではなく
  「こちらのわざ構成とゲージから撃たれそうなわざ」を<b>予測</b>して判断します。
  軽いわざでのブラフには本物の対戦相手と同じように引っ掛かります。
  また<b>まだ場に出ていないこちらのポケモンを知りません</b>（実戦と同じで、残りの数は分かっても中身は分かりません）。
  そのかわりNORMALは、<b>採用率とパーティの相性から「残りは何がいそうか」を予測</b>して、迷ったときの判断材料にします。
  <b>HARDだけはこのルールの例外</b>で、こちらの手の内（３匹・わざ・飛んでくるわざのダメージ）を
  すべて知ったうえで戦ってきます。
  シールドには<b>チームの文脈</b>も見ます: あとで戻ってくるこちらのポケモンに勝てるAIの控えが
  １匹しかいないときは、その１匹を温存するために<b>いまの対面をシールドを使ってでも確実に突破</b>しにきます
  （<b>使わなくても勝てる対面では使いません</b>。あくまで「使えば取れる対面で、こちらの動きに合わせて使う」動きです）。
  バトル中・バトル後に<b>金色のチップ</b>（あいての行動）をタップすれば、
  「ここでシールドを使われなかったら？」のように<b>あいての行動も選び直せます</b>。</p>
  <p><b>🔎 オートバトルの「最善」</b>を押して選んでからバトルスタートすると、
  勝ちと手持ちの残りがいちばん良くなる手順を探して、そのまま再生します。
  <b>結果だけ見る</b>で再生を飛ばして一気に結果を出せます。
  決断チップをタップするとその場面からやり直せます（それより後ろの選択は消えます）。</p>`}

  <p style="margin-top:8px">※ 以下は<b>ロケット団戦</b>の説明です（他のモードの説明も順次ここへまとめます）</p>

  <h4>ロケット団戦の勝ち方</h4>
  <p>大事なのは<b>いかに早く倒せるか</b>です。SPアタックは発動に時間がかかるので、
  ノーマルアタックだけで押し切れるならそのほうが速く終わります。
  ただしリーダー戦は撃たないと苦しい場面が多く、サカキ戦は最後の伝説が強いのでほぼ必ず撃つことになります。</p>

  <h4>あいての条件</h4>
  <ul>
    <li>あいては<b>必ずシャドウ</b>です（切り替えできません）</li>
    <li>ステータスは<b>ロケット団専用の計算式</b>で決まります（個体値100%扱い・目安として「PL40の理想個体」の
      およそ攻2.8倍/防1.7倍。<b>リーダーはさらに1.05倍</b>、<b>サカキはさらに1.15倍</b>で、
      ここにシャドウ補正が別途かかります）。実際の数値（CP・攻・防・HP）は<b>あいての欄</b>に出ます</li>
    <li>わざは<b>おぼえるわざからランダム</b>。特別なわざ（レガシー技）は使いません</li>
    <li>したっぱはシールドを使わず、SPアタックの威力は0.6倍。リーダーとサカキは<b>こちらの最初の２発を必ずシールドで防ぎ</b>、威力は等倍です</li>
    <li>あいては同じ個体で２種類のSPアタックを使い分けません</li>
  </ul>

  <h4>硬直（⏸️）と交代のクールタイム</h4>
  <ul>
    <li><b>硬直</b>＝<b>あいてが動けない</b>時間。SPアタックのあと3.5秒、瀕死で交代した直後4秒、手動で交代した直後4.5秒</li>
    <li><b>交代のクールタイム</b>＝<b>自分が次の交代を出せない</b>時間で<b>45秒</b>。硬直とは別のものです</li>
    <li>手動で交代すると自分も0.5秒動けませんが、あいてが4.5秒止まるぶん得になります</li>
  </ul>

  <h4>あいてのわざ全通り</h4>
  <p>あいてのわざはランダムなので決め打ちできません。そこで<b>全通りを試して</b>、どのわざで来ても勝てるかを出しています。
  並び順は<b>キツい順</b>（上ほど危ない）。自分のわざはバトル中に変えられないので、
  <b>全通りに対していちばん強い構成</b>を自動で選び、そのまま相手のわざだけを差し替えています。
  画面の主結果と勝敗表は、<b>いちばんキツいわざで来た場合</b>＝安全側で出しています（水色枠の行）。
  行をタップすると、そのわざで来たときの詳細に切り替わります。</p>

  <h4>おすすめランキング（1対1）</h4>
  <p>あいてを決めると、<b>ノーマルアタックだけで攻撃したときに火力が出る順</b>に並べます。
  ロケット団戦は早く倒すほど有利なので、SPアタックを撃たずに押し切れる相手を先に見つけるのが近道です。</p>
  <ul>
    <li>大きい数字は<b>倒しきるまでの秒数</b>、小さい数字は<b>1ターン（0.5秒）あたりのダメージ（DPT）</b>です。一覧は10位まで（下の「20位」「30位」で広げられます）。その下に上位10匹をまとめた図も出て、「📷 画像を保存」でその図を1920×1440の画像にできます</li>
    <li><b>⚠️</b>が付いたものは、<b>あいてのノーマルアタック次第で先に倒されます</b>。どのわざで負けるかを右に書いています</li>
    <li><b>高火力＋安定</b>に切り替えると、<b>あいてのわざがどれでも先に倒されない</b>ものだけになります</li>
    <li>シールドは<b>２枚とも残っている前提</b>です（SPアタックを撃たないので、まるごとあいてのSPを防ぐのに使えます）</li>
    <li>候補は<b>全ポケモン（理想個体値・PL50）</b>と、<b>★登録リストに入れた自分の個体</b>（★印・自分の個体値とPLで計算）です</li>
    <li>行をタップすると、そのポケモンで<b>シミュレート</b>に切り替わります。シミュレートは<b>SPアタックも使う前提</b>で計算するので、ランキングの秒数とは少し変わります</li>
  </ul>

  <h4>たたかい方の２つ</h4>
  <ul>
    <li><b>1対1</b>… おすすめランキングと、１匹どうしの詳しいシミュレートを切り替えられます</li>
    <li><b>模擬戦</b>… じぶんの３匹とあいての手持ちを通しで戦います。上から順に出し、倒れたら次。シールドはバトル全体で共有し、生き残りはHP・ゲージ・能力変化を引き継ぎます</li>
    <li><b>おすすめ（高火力／高火力＋安定）</b>… どのポケモンを使えばいいか思いつかないときの提案です。タブを押してから<b>じぶんの枠の入力欄をタップ</b>すると、<b>同じ順番のあいて</b>（1匹目↔1匹目…）への<b>対策トップ5</b>が出ます。基準は1対1のランキングと同じ（高火力=ノーマルアタックの火力順・高火力＋安定=あいてのどのわざでも先に倒されないものだけ・⚠=わざ次第で先に倒される）。タップで枠に入り、評価に使ったノーマルアタックがわざ欄にセットされます</li>
  </ul>

  <h4>模擬戦の使い方</h4>
  <p>ポケモンとわざをそろえて<b>▶ バトルスタート！</b>を押すと、バトルが<b>実際と同じ速さ（1ターン=0.5秒）</b>で上から流れ、<b>決断の場面で止まって選択肢が出ます</b>。選ぶとまた流れ出します。画面のいちばん下には、いまの<b>HP・SPゲージ・シールド・能力変化・残り手持ち</b>がつねに見えています。</p>
  <ul>
    <li><b>SPゲージの円</b>は<b>1周=1発ぶん</b>。2周目・3周目は色が変わって重なり、<b>数字はいま撃てる発数</b>です（例: グロウパンチ35なら最大2発＋86%）</li>
    <li>シールドは<b>２枚を全部使う前提</b>です（ロケット団戦では出し惜しみする意味がほぼ無いため、枚数の選択はありません）</li>
  </ul>
  <ul>
    <li><b>⚡ SPアタック</b>… 撃つわざをタップ／<b>＋1〜＋3</b>（ノーマルアタックをそのぶん打ってからもう一度選ぶ）／<b>撃たない</b>（この相手には撃たず、ゲージを次の相手に持ち越す）／<b>おまかせ</b>（AIの判断で進める）</li>
    <li><b>🛡 〜が来る！</b>… シールドで<b>使う</b>か、<b>受ける</b>か（受けた場合のダメージつき）</li>
    <li><b>${SWAPMK} 交代する？</b>… あいての交代直後（硬直中に攻撃したあと）に聞かれます</li>
    <li><b>SPアタックには待ち時間があります</b>（入力と演出のあいだ手が止まる）。
    <b>じぶんが撃つと9秒</b>、<b>あいてが撃つと5秒</b>（シールドで防ぐと7秒）。
    ＝<b>あいてに撃たせたほうが待ち時間が短い</b>ので、ノーマルアタックで押し切れるなら
    そのほうが速く倒せます。時計・⏱・決着までの秒数・<b>交代のクールタイム45秒</b>に算入しています
    （あいての硬直はバトル内のターンの話なので、これとは別に効きます）</li>
    <li><b>${SWAPMK} 開幕交代</b>… １匹目の枠のタブをONにすると、バトルスタート直後に交代先を選びます。あいての打ちかけの１発は交代先に入り、あいては4.5秒硬直します（交代クールタイム45秒もここから始まります）</li>
    <li><b>💀 次に出すのは？</b>… 倒されたときの交代先</li>
    <li>決めた場面はタイムラインに<b>チップ</b>で残ります。タップすると<b>その場面まで巻き戻してやり直せます</b>（それより後ろの選択は消えます）</li>
    <li>下のフレームで <b>⏸</b>（一時停止）と <b>×1</b>（倍速 ×1→×2→×4）を切り替えられます。その下の行は文字つきで、<b>⏭ コマ送り</b>＝1ターン（0.5秒）だけ進める／<b>⏩ 決断まで</b>＝次の決断の場面まで飛ばす／<b>⏱️ 速さ</b>＝押すとウィンドウが開き、タイムラインが流れる速さをつまみで×0.3〜×1に調整できる（×2・×4と組み合わせると掛け算になります。リアルタイム操作でも使え、結果や時計は変わりません）／<b>↺ やり直し</b>＝選んだ手を消して同じ編成でもう一度／<b>🎬 演出</b>＝カットインのON/OFF／<b>🔊 音</b>＝効果音のON/OFF（既定は切。バトル開始・くりだす・交代・SPアタック・撃退・決着で鳴ります。ノーマルアタックは「わざの１ターン目に強い音・2ターン目以降に小さい音」で鳴るので、<b>SPアタックまでの発数を耳で数えられます</b>。SPアタックは効果（等倍／こうかばつぐん／こうかいまひとつ）で音が変わります）／<b>✕ 終了</b>＝バトルをやめて、ポケモンやわざを入れ替える画面に戻る、です。決着後の <b>↻</b> は同じ選択のまま再生し直します</li>
  </ul>
  <h4>わざの決め方</h4>
  <ul>
    <li><b>じぶん</b>… 枠ごとに<b>ノーマルアタック／SPアタック1／SPアタック2</b>を選びます。わざはバトル中に変えられないので、ここで決めたわざで最後まで戦います</li>
    <li>既定では<b>ノーマルアタック・SPアタックともダメージ効率がいちばん高いわざ</b>が選ばれています。ノーマルアタックだけ<b>おまかせ</b>（相手に合わせて自動）も選べます。SP2本目を開放していないなら「なし」にしてください</li>
    <li><b>あいて</b>… ロケット団は<b>おぼえるわざの中からランダムに</b>打ってきます。既定の<b>自動（いちばんキツい）</b>は、全通りのうち<b>こちらにいちばんキツいわざ</b>を引いた前提で計算します（1対1と同じ基準）。わざを決め打ちしたいときは選ぶか、<b>⚙ 詳細</b>の<b>🎲</b>でランダムな引きを再現できます（押すたびに変わります）</li>
    <li><b>⚙ 詳細</b>（おすすめの右）… 使う頻度の低い設定置き場です。<b>確率で能力が上下するわざ</b>の扱い、<b>じぶんの個体値・PL</b>（既定はPL50・個体値100%。「理想個体値」で戻せます）、<b>あいてのわざの🎲ランダム</b>がここにあります</li>
    <li>わざを決め打ちしたときは、結果に<b>🎲 わざ運が最悪でも</b>が添えられ、わざ運がどう転んでも大丈夫かを確かめられます</li>
  </ul>

  <ul>
    <li><b>結果だけ見る</b>（オートバトル行の右）… バトルを流さず、全部おまかせで戦った結果を<b>一気に</b>出します。並んだチップをタップすれば選び直せます。もう一度押すと流れるバトル表示に戻ります</li>
    <li><b>🔎 オートバトル（最速／安定）</b>… <b>押して選んでおき、▶ バトルスタート！で開始</b>すると、決断の組み合わせをAIが自動でさがして再生します（もう一度押すと解除）。<b>最速</b>=勝てる中で決着がいちばん早い手順、<b>安定</b>=勝てる中で手持ちとHPがいちばん残る手順（どちらも「勝てること→倒した数」が最優先）。再生後も続けて手直しできます</li>
    <li>引っ込めたポケモンはHP・ゲージを保ったまま控えに戻り、出し直すと続きから戦います</li>
    <li><b>🎲 わざ運が最悪でも</b>… あいてのわざを決め打ちしたときだけ出ます。対面ごとに<b>こちらがいちばんキツいわざ</b>を引いた場合の結果です（わざ欄が全部「自動」なら主結果がそのまま最悪ケースです）</li>
  </ul>

  <h4>計算の前提</h4>
  <ul>
    <li>ロケット団戦は<b>CP制限なし</b>。じぶんは個体値を理想値・PLを上限まで上げた前提で計算します（★登録リストから呼び出せば自分の個体値・わざで計算します）</li>
    <li>「ねっとう(30%で相手の攻撃⬇)」のような運まかせの効果の扱いは、画面上部で切り替えられます（既定は<b>不発</b>＝運に頼らない見方）</li>
    <li>1ターン＝0.5秒です</li>
  </ul>`;
(() => {
  const tab = document.getElementById('helptab'), body = document.getElementById('helpbody');
  // ページ本体に写してある文章(build_help.py が HELP_HTML から作る)を使い方の箱へ移す。
  // 検索エンジンが読めるように最初からページにある。無ければタップ時に HELP_HTML を流し込む
  const src = document.getElementById('helpsrc');
  if (src) { body.innerHTML = src.innerHTML; src.remove(); }
  tab.onclick = () => {
    const open = body.style.display === 'none';
    if (open && !body.innerHTML) body.innerHTML = HELP_HTML;
    body.style.display = open ? 'block' : 'none';
    tab.setAttribute('aria-expanded', open);
    tab.textContent = open ? '？ 使い方・マークの見かた（閉じる）' : '？ 使い方・マークの見かた';
  };
})();

// ---- ロケット団戦の設定 ----
// 外部の対面シミュレーターに書かれている動き:
//  ・どちらかがSPアタックを撃つと、あいては4ターン(2秒)硬直する
//  ・交代や新しいポケモンが出たとき、あいては6ターン(3秒)硬直する
//  ・したっぱはSPアタックの威力が0.5〜0.7倍(最短で撃つ場合0.6倍として計算)、幹部は1倍
//  ・同じ個体が2種類のSPアタックを使い分けることはない
// ステータスは専用CPM(RCPM)方式(pvp-engine.jsのbuildStats参照)。外部シミュレーターの
// 表示実数値20例(3種別)と完全一致することを2026-08-10に確認した。
// シャドウ補正(攻×1.2・防÷1.2)はこの計算には含まれず、通常のポケモンと同じく戦闘計算でかかる
// (この扱いで「シャドウミュウツーPL40攻13のねんりきで4発(3.8発)」という実測と一致する)
// 硬直(2026年3月時点の確定情報。0.5秒=1ターン):
//   SPアタック発動直後 3.5秒=7ターン / 瀕死による交代直後 4秒=8ターン / 手動交代直後 4.5秒=9ターン
//   手動交代のときは自分も0.5秒(1ターン)動けないので、実質は8ターン分の得になる
// team=3枠を使う画面(模擬戦)か / sh=自分のシールド(バトル全体で共有)
// koFoe=あいてが倒れて次が出た直後の硬直 / koMe=自分が倒れて次を出した直後の硬直(どちらも既定8ターン=4秒)
// who=だれと戦うか(シエラ/クリフ/アルロ/サカキ) / sel=その人の何匹目に誰を選んでいるか(候補の番号)
// play=たたかい方('1v1'=1対1 / 'build'=模擬戦(3匹の通し。手を置かなければ自動で戦う))
// team は「じぶん・あいての3枠を使う画面か」を表す(＝模擬戦)
// swapCd=交代のクールタイム(ターン)。一度自分から交代したら、この時間が過ぎるまで次の交代ができない。
// 「あいてが固まる硬直(4.5秒)」とは別物で、こちら側の制約。45秒=90ターン(ユーザー確定)。
// これが無いと「交代を連打してあいてを硬直させ続ける」抜け道が成立してしまう
// whoBy = 種別ごとに最後に選んだ人(リーダーでアルロ→サカキ→リーダー と戻ってもアルロのまま)
// leadSwap=開幕交代(1匹目を出してすぐ交代し、あいての硬直4.5秒を序盤に稼ぐテク)
const RK = { kind: 'grunt', stall: 7, enter: 'first', play: '1v1', team: false, sh: 2, koFoe: 8, koMe: 8, swapCd: 90, who: null, whoBy: {}, sel: {}, leadSwap: false };
// 共有リンクでSPアタックタイミングが指定されていたか(指定があればロケット団戦の既定「撃たない」で上書きしない)
let timingFromUrl = false;
const RK_PLAY = { 0: '1v1', 1: 'build' };
function setPlay(v) { RK.play = v; RK.team = v !== '1v1'; }
const RK_ENTER = {
  first: { foe: 0, me: 0, label: '先頭（開幕）' },
  ko:    { foe: 8, me: 0, label: '倒されて交代' },
  swap:  { foe: 9, me: 1, label: '手動で交代' },
};
// ステータスは専用CPM(RCPM)方式でエンジン(buildStats)が計算する。ここでは種別の係数だけ渡す。
// 2026-08-10確定: 外部シミュレーターと20例(3種別)で表示値が完全一致
//   サカキ×1.15 … ペルシアン(CP7956・攻415.88・防228.35・HP160)と一致
//   リーダー×1.05 … チゴラス(CP6417・攻397.66・防190.55・HP136)と一致
const RK_BASE = [1, 1, 1];   // したっぱ: 係数1(RCPM素のまま)
const rkMult = r => RK_BASE.map(v => v * r);
const RK_SPEC = {
  grunt:  { name: 'したっぱ', mult: rkMult(1), sp: 0.6, shields: 0 },
  leader: { name: 'リーダー', mult: rkMult(1.05), sp: 1, shields: 2 },
  boss:   { name: 'サカキ',   mult: rkMult(1.15), sp: 1, shields: 2 },
};
const rkSpec = () => RK_SPEC[RK.kind];
const rkShields = () => rkSpec().shields;   // したっぱはシールドを使わない
// ロケット団の相手(NPC)の共通設定。SPアタックは撃てしだい・硬直あり・ステータスは倍率で決まる。
// opt.stallStart=登場したときの硬直ターン / opt.shields=残りシールド枚数(通しの途中から使う)
function rkCfg(c, opt) {
  opt = opt || {};
  const sp = rkSpec();
  c.npc = true; c.stallSp = RK.stall; c.timing = 'asap';
  c.stallStart = opt.stallStart != null ? opt.stallStart : RK_ENTER[RK.enter].foe;
  c.statMult = sp.mult;   // ステータスはPL40・個体値100%基準の倍率で決まる
  c.spMult = sp.sp;       // したっぱのSPアタックは威力0.6倍
  c.shadow = true;        // ロケット団のポケモンはシャドウ(補正は倍率とは別にかかる)
  delete c.shotPlan; delete c.shotRest;
  // 連戦(開始HP・開始ゲージ)はロケット団のあいてには無い設定。パネルの行も隠してあるが、
  // 他モードで入れた値が run() の carryOf(1) 経由で紛れ込むので、ここで必ず落とす
  delete c.startHpPct; delete c.startEn;
  if (opt.shields != null) {
    // 連戦の途中: 残っている枚数をそのまま使う(古い順＝先に撃たれたSPから防ぐので指定は不要)
    c.shields = opt.shields;
    delete c.shieldPlan; delete c.shieldRest;
  } else if (sp.shields) { c.shields = 2; c.shieldPlan = [1, 2]; c.shieldRest = false; }
  else { c.shields = 0; delete c.shieldPlan; delete c.shieldRest; }
  return c;
}
const RK_NOTE = {
  grunt: 'したっぱ（ムサシ・コジロウを含む）は<b>シールドを使いません</b>。SPアタックは手加減してくる（威力<b>0.6倍</b>）ものとして計算します。',
  leader: 'リーダー（シエラ・クリフ・アルロ）は<b>こちらの最初の2発のSPアタックを必ずシールドで防ぎます</b>。SPアタックの威力は等倍です。',
  boss: 'サカキは<b>こちらの最初の2発のSPアタックを必ずシールドで防ぎます</b>。SPアタックの威力は等倍です。',
};

// ---- したっぱ・リーダー・サカキの手持ち(内蔵データ) ----
// データは assets/rocket_roster.js（build_rocket.py が毎日、3つの外部攻略情報が一致したものだけ書き換える）。
// したっぱはタイプ別(同じタイプに2人いれば♂/♀)。リーダー・サカキと違い、種別を選んだだけでは枠を書き換えない
// (自分で選んでいた枠を gbl_rocket_grunt から戻すため)。タイプを押したときだけ入れる
const RR = window.ROCKET_ROSTER || { updated: '', list: {} };
const RK_TYPE_JA = new Set(['ノーマル', 'くさ', 'ほのお', 'みず', 'でんき', 'こおり', 'いわ', 'ひこう', 'むし', 'エスパー',
  'ゴースト', 'かくとう', 'じめん', 'どく', 'ドラゴン', 'はがね', 'あく', 'フェアリー']);
const rkWhoList = () => (RR.list && RR.list[RK.kind]) || [];
const rkWho = () => rkWhoList().find(w => w.id === RK.who) || null;
// 選んでいる並び(各枠の候補番号)。未選択の枠は先頭の候補にする
const rkSel = w => (RK.sel[w.id] = (RK.sel[w.id] || w.slots.map(() => 0)));
const rkLineup = w => w.slots.map((cands, s) => cands[rkSel(w)[s]] || cands[0]).filter(k => D.pokemon[k]);

// 手持ちの1匹を「あいて」として使う。1対1は右パネル、模擬戦は指定の枠に入れる
// (どちらも表示の作り直しと再計算までここで済ませる)
function rkPutOne(slot, key) {
  if (!D.pokemon[key]) return;
  if (!RK.team) { pick(1, key); return; }   // 1対1: pickがシャドウ固定の表示と再計算までやる
  RKT[slot] = { key, fast: null, c1: null };
  saveRkt(); syncRocket(); run();
}
// その人の手持ちをまるごと呼び出す(連戦なら3枠、1対1なら1匹目)
function rkPutAll() {
  const w = rkWho();
  if (!w) return;
  const line = rkLineup(w);
  if (!RK.team) { if (line[0]) pick(1, line[0]); else { syncRocket(); run(); } return; }
  [0, 1, 2].forEach(i => { RKT[i] = line[i] ? { key: line[i], fast: null, c1: null } : null; });
  saveRkt(); syncRocket(); run();
}
// 手持ちパネルの描画(データが無い種別のときは丸ごと隠す)
function renderRoster() {
  const box = document.getElementById('rkroster');
  const list = rkWhoList();
  if (!list.length) { box.style.display = 'none'; return; }
  box.style.display = 'block';
  const grunt = RK.kind === 'grunt';
  // リーダー・サカキの既定はリストの先頭。したっぱは押すまで選ばない(自分で入れた枠を勝手に書き換えないため)
  if (!rkWho() && !grunt) RK.who = list[0].id;
  const whoEl = document.getElementById('rkwho');
  whoEl.classList.toggle('grunt', grunt);
  whoEl.innerHTML = list.map(x => {
    const ty = x.name.replace(/[♂♀]/g, ''), sex = (x.name.match(/[♂♀]/) || [''])[0];
    const label = grunt && RK_TYPE_JA.has(ty) ? `${typeIconHTML(ty, 15)}<span>${ty}</span>${sex ? `<small>${sex}</small>` : ''}` : x.name;
    const who = !grunt ? x.name : RK_TYPE_JA.has(ty) ? `${ty}タイプのしたっぱ${sex}`
      : x.id === 'decoy' ? 'おとり（サカキのふりをしたしたっぱ）' : `セリフにタイプが無いしたっぱ${sex}`;
    return `<button data-w="${x.id}" aria-pressed="${x.id === RK.who}" title="${who}の手持ちを${RK.team ? 'あいての3枠' : 'あいての欄'}に呼び出す">${label}</button>`;
  }).join('');
  const w = rkWho();
  if (!w) {   // したっぱでまだタイプを選んでいない
    document.getElementById('rklineup').innerHTML = '';
    whoEl.querySelectorAll('button').forEach(b => b.onclick = () => { RK.who = RK.whoBy[RK.kind] = b.dataset.w; rkPutAll(); });
    return;
  }
  const sel = rkSel(w);
  const chip = (key, s, j) => {
    const p = D.pokemon[key];
    if (!p) return `<button class="rkchip" disabled>${key}</button>`;
    // 1対1は「いまあいてに入っている1匹」、連戦は「その枠に選んだ1匹」を光らせる
    const on = RK.team ? j === sel[s] : key === S[1].key;
    // ロケット団のあいては全部シャドウなので、チップにはマークを付けない
    // (タイプアイコンと名前のあいだに入って読みにくくなる。あいての入力欄のマークで足りる)
    return `<button class="rkchip${on ? ' on' : ''}" data-s="${s}" data-j="${j}"
      title="シャドウ${p.n}を${RK.team ? `${s + 1}匹目に入れる` : 'あいてにする'}">${p.n}${typeIcons(p, 14)}</button>`;
  };
  // 「固定/ランダム」は文字でなく📌🎲で示す(説明は最下部の「使い方」へ)
  document.getElementById('rklineup').innerHTML = w.slots.map((cands, s) =>
    `<div class="rkslot"><span class="rkslbl">${s + 1}匹目
      <i title="${cands.length < 2 ? '必ずこれが出てきます' : 'この中からランダムで出てきます'}">${cands.length < 2 ? '📌' : '🎲'}</i></span>
      <div class="rkcands">${cands.map((k, j) => chip(k, s, j)).join('')}</div></div>`).join('');
  // 「◯◯時点」の日付は出さない(常に最新に保つ前提。データ側の updated は更新時の目印として残す)
  document.querySelectorAll('#rkwho button').forEach(b => b.onclick = () => {
    RK.who = RK.whoBy[RK.kind] = b.dataset.w;
    rkPutAll();
  });
  document.querySelectorAll('#rklineup .rkchip').forEach(b => b.onclick = () => {
    if (b.disabled) return;
    const s = +b.dataset.s, j = +b.dataset.j;
    rkSel(w)[s] = j;
    rkPutOne(s, w.slots[s][j]);
  });
}

// ---- モード切替(1対1シミュ / 環境一覧) ----
let mode = PAGE_ROCKET ? 'rocket' : PAGE_BLOG ? 'blog' : 'duel', multiToken = 0;   // ロケット団・対戦記録ページはモード固定
// 一覧系3モードの「⚙ 詳細」(ブラフ・能力変化わざ)の開閉
const MDET = { open: false };
function syncMdet() {
  const tab = document.getElementById('mdettab'), body = document.getElementById('mdetbody');
  tab.setAttribute('aria-expanded', MDET.open);
  body.style.display = MDET.open ? '' : 'none';
}
function applyMode() {
  // 環境一覧は「じぶん」だけ、カウンター検索は「あいて」だけ、パーティ診断は専用の3枠を使う
  const rk = mode === 'rocket';
  const rkTeam = rk && RK.team;   // 模擬戦は専用の3枠を使う(1対1の左右パネルは隠す)
  // 1対1のランキング表示のときは「じぶん」を選ぶ必要がない(あいてだけ決めればよい)
  const rkRankView = rk && RK.play === '1v1' && RKR.view !== 'sim';
  const mock = mode === 'mock';   // GBL模擬戦(3匹×3匹)。専用の枠を使うので左右パネルは隠す
  // 既定のわざ: あいてが「わざ全通り」で評価される画面(対策さがし・ロケット団)に入ったら外し、出たら入れ直す
  if (S[1].mvDef) {
    if (defOff(1)) { S[1].fast = S[1].c1 = S[1].c2 = null; resetPin(1); }
    else if (!S[1].fast && !S[1].c1) applyDefaultMoves(1, true);
  }
  // ⚠模擬戦から離れるときは再生を止める。画面は display:none で隠すだけでDOMには残るので、
  // タイマーの「消えていたら止める」判定が効かず、**切り替えた先の画面の上に
  // SP発動・くりだし・KOのカットインが全画面で流れ続けていた**(#fxlayer は最前面)
  if (!mock && !rkTeam) {
    clearInterval(RBV.timer); RBV.timer = null;
    // 全画面ロックも解く。.bfull は document.body ではなく描画先(.gbbody)に付く
    document.querySelectorAll('.bfull').forEach(n => n.classList.remove('bfull'));
  }
  const duelBox = document.querySelector('.duel');
  duelBox.style.display = mode === 'party' || mode === 'blog' || mock || rkTeam ? 'none' : '';
  duelBox.classList.toggle('solo', mode === 'multi' || mode === 'counter');   // 片側だけのときは1列で広く使う
  // ロケット団戦はCP制限が無いのでリーグは選ばせない。相手の設定は専用パネルにまとめる
  document.getElementById('leagues').style.display = rk ? 'none' : '';
  document.getElementById('cupwin').style.display = 'none';
  document.getElementById('rocket').style.display = rk ? 'block' : 'none';
  if (rk) syncRocket(); else restoreFoeInputs();
  syncCounterPanel(mode === 'counter');
  syncMultiPanel(mode === 'multi');
  // 一覧系3モードは表のマスを「最適・連戦なし」で計算するので、見えていない側も含めて
  // 両側の値を既定へ寄せる(片側だけだと、隠れた設定がタップ後の1対1にだけ効いて食い違う)
  const listCalc = ['multi', 'counter', 'party'].includes(mode);
  listDefaults(0, listCalc); listDefaults(1, listCalc);
  sideEl[0].style.display = mode === 'counter' || rkRankView ? 'none' : '';
  sideEl[1].style.display = mode === 'duel' || mode === 'counter' || rk ? '' : 'none';
  duelBox.classList.toggle('solo', mode === 'multi' || mode === 'counter' || rkRankView);
  document.getElementById('multi').style.display = mode === 'multi' ? 'block' : 'none';
  document.getElementById('counter').style.display = mode === 'counter' ? 'block' : 'none';
  document.getElementById('party').style.display = mode === 'party' ? 'block' : 'none';
  document.getElementById('mock').style.display = mock ? 'block' : 'none';
  document.getElementById('blog').style.display = mode === 'blog' ? 'block' : 'none';
  document.getElementById('rkteam').style.display = rkTeam ? 'block' : 'none';
  document.getElementById('rkrank').style.display = rkRankView ? 'block' : 'none';
  // 能力変化わざの設定は、どの画面でも「ポケモンの設定の下・結果の上」に置く。
  // 模擬戦と一覧系3モードは「⚙ 詳細」パネルの中にしまう(常時出すと幅と文字を取りすぎる)
  const goptEl = document.getElementById('gopt');
  const bfEl = document.getElementById('gbluff');
  const detTab = document.getElementById('mdettab');
  const detBody = document.getElementById('mdetbody');
  const detWrap = document.getElementById('mdet');
  const listMode = ['multi', 'counter', 'party'].includes(mode);
  // ブラフの設定は環境リストを使う3モードだけ
  bfEl.style.display = listMode ? '' : 'none';
  const detHome = () => {   // 使わないときはタブも中身も入れ物へ戻しておく
    if (detTab.parentElement !== detWrap) detWrap.insertBefore(detTab, detWrap.firstChild);
    if (detBody.parentElement !== detWrap) detWrap.appendChild(detBody);
  };
  if (listMode) {
    if (bfEl.parentElement !== detBody) detBody.appendChild(bfEl);   // ブラフ→能力変化わざの順
    if (goptEl.previousElementSibling !== bfEl) detBody.appendChild(goptEl);
    if (mode === 'party') {
      // パーティ診断はタブを「わざ｜オート」の右へ、中身は見出しのすぐ下(3枠の上)へ置く
      const ph = document.querySelector('#party .phead'), ps = document.querySelector('#party .pslots');
      if (detTab.parentElement !== ph) ph.appendChild(detTab);
      if (detBody.nextElementSibling !== ps) ps.parentElement.insertBefore(detBody, ps);
      detWrap.style.display = 'none';
    } else {
      const anchor = document.getElementById(mode);
      detHome();
      detWrap.style.display = '';
      if (detWrap.nextElementSibling !== anchor) anchor.parentElement.insertBefore(detWrap, anchor);
    }
  } else {
    detHome();
    detWrap.style.display = 'none';
    if (mock) {
      // GBL模擬戦: 能力変化わざの設定は枠の下・バトルの上に置く(設定の下に結果、の共通ルール)。
      // 見せ合いのときは「⚙ 能力変化わざ」ボタンのウィンドウの中(sdMoveGopt が受け持つ)
      const anchor = document.querySelector('#mock .gbbody');
      if (!SD.on && goptEl.nextElementSibling !== anchor) anchor.parentElement.insertBefore(goptEl, anchor);
    } else if (rkTeam) {
      const pr = document.querySelector('#rkdetail .rkdprob');
      if (pr && goptEl.parentElement !== pr) pr.appendChild(goptEl);
    } else if (mode === 'rocket' && RK.play === '1v1' && RKR.view === 'sim') {
      // ロケット団1対1のシミュレートは「⚙ 詳細」の中(敵硬直の下)へ
      const box = document.getElementById('rksimbox');
      if (goptEl.parentElement !== box) box.appendChild(goptEl);
    } else {
      const anchor = document.getElementById('result');
      if (goptEl.nextElementSibling !== anchor) anchor.parentElement.insertBefore(goptEl, anchor);
    }
  }
  syncMdet();
  renderRkDetail();
  renderMyPk();   // ★登録リストの中身はモードで変わる(ロケット団戦のあいてはメガ・ゲンシ不可)
  if ((mode !== 'duel' && !rk) || rkTeam || rkRankView) {
    document.getElementById('result').style.display = 'none';
    document.getElementById('tl').style.display = 'none';
    // 模擬戦(ロケット団・GBLとも)は「置いた手」ごとURLで共有できるので、コピーボタンは出したままにする
    document.getElementById('share').style.display = (mock || RK.play === 'build') ? 'flex' : 'none';
  }
}

// ロケット団戦パネルの表示を状態に合わせる(あいて側の入力欄も整理する)
function syncRocket() {
  const sp = rkSpec();
  document.querySelectorAll('#rkkind button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === RK.kind));
  // 敵硬直は「途中の対面を切り出す」1対1専用の設定。模擬戦は開幕からの通しなので隠す。
  // ランキング表示中はパネルではなく、枠内チップ行の右端「⚙ 詳細」の中へ行ごと移す
  if (RK.team) RK.enter = 'first';
  const rankView = RK.play === '1v1' && RKR.view !== 'sim';
  const simView = RK.play === '1v1' && RKR.view === 'sim';
  const entRow = document.getElementById('rkenterrow');
  if (rankView || simView) {   // どちらの表示でも「⚙ 詳細」の中(先頭)へ行ごと移す
    const box = document.getElementById(rankView ? 'rkentbox' : 'rksimbox');
    if (entRow.parentElement !== box) box.insertBefore(entRow, box.firstChild);
    entRow.classList.remove('rksep');
    entRow.style.display = '';
  } else {   // 模擬戦はパネルの行に戻して隠す(開幕固定)
    document.getElementById('rkviewrow').before(entRow);
    entRow.classList.add('rksep');
    entRow.style.display = 'none';
  }
  document.getElementById('rkentdet').setAttribute('aria-expanded', RKR.det ? 'true' : 'false');
  document.getElementById('rkentbox').style.display = (rankView && RKR.det) ? '' : 'none';
  const simDet = document.getElementById('rksimdet');
  simDet.style.display = simView ? '' : 'none';
  simDet.setAttribute('aria-expanded', RKR.det ? 'true' : 'false');
  document.getElementById('rksimbox').style.display = (simView && RKR.det) ? '' : 'none';
  document.querySelectorAll('#rkenter button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === RK.enter));
  document.querySelectorAll('#rkmode button').forEach(b => b.setAttribute('aria-pressed', RK_PLAY[b.dataset.v] === RK.play));
  syncFoeSlots();
  renderRoster();   // したっぱ・リーダー・サカキの手持ち
  // 1対1のときだけ「対策」の切り替えを出す
  const vr = document.getElementById('rkviewrow');
  vr.style.display = RK.play === '1v1' ? '' : 'none';
  vr.querySelectorAll('#rkviewbtns button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === RKR.view));
  document.querySelectorAll('#rkfilt button').forEach(b => b.setAttribute('aria-pressed', !!RKR[b.dataset.f]));
  // あいての条件(シャドウ・ステータス倍率・シールド枚数・硬直)は画面に出さない。
  // 見て何かを変えられる情報ではないので、説明はすべて最下部の「使い方」へ。
  // 実際の数値(CP・攻・防・HP)はあいてのパネルに出るので、必要ならそちらで足りる。
  // ロケット団のポケモンはステータスの決まり方が違うので、個体値・PLの欄は使わない
  S[1].c2 = null;   // 同じ個体が2種類のSPアタックを使い分けることはない
  // ロケット団はメガ・ゲンシを使ってこない。他モードから持ち越していたら外す
  if (isMega(S[1].key)) { S[1].key = null; S[1].fast = S[1].c1 = null; resetPin(1); sideEl[1].querySelector('input').value = ''; }
  if (S[1].key) {   // 特別なわざ(レガシー技)は打ってこないので、選ばれていたら自動選択に戻す
    const pool = rkPool(S[1].key);
    if (S[1].fast && !pool.fasts.includes(S[1].fast)) S[1].fast = null;
    if (S[1].c1 && !pool.chargeds.includes(S[1].c1)) S[1].c1 = null;
  }
  const el = sideEl[1];
  // ロケット団はシャドウしか使ってこないので、シャドウは常にON(押しても切り替わらない)
  // ロケット団戦は「SPを撃たずに速く倒す」のが基本なので、タイミングの既定は「撃たない」。
  // 共有リンクでタイミングが指定されているときは尊重する
  if (RK.prevTiming == null && !timingFromUrl) {
    RK.prevTiming = S[0].timing;
    S[0].timing = 'never';
    resetSpPlan(0);
  }
  if (RK.prevShadow == null) RK.prevShadow = S[1].shadow;   // 他モードへ戻したときのために覚えておく
  S[1].shadow = true;
  const tab = el.querySelector('.shadowtab');
  tab.setAttribute('aria-pressed', true);
  tab.setAttribute('aria-disabled', true);
  tab.title = 'ロケット団のポケモンは必ずシャドウです（切り替えできません）';
  if (S[1].key) el.querySelector('input').value = 'シャドウ' + D.pokemon[S[1].key].n;
  // シールド(種別で決まる)・タイミング(常に撃てしだい)・連戦(登場の設定で扱う)は選ばせない
  // ★登録リストは「自分の個体値で計算する」ための機能。あいてはNPCで倍率が決まっているので出さない
  ['.ivmode', '.custIv', '.smaxwrap', '.mlvwrap', '.spqwrap', '.c2row', '.bluffwrap', '.shields', '.custShield',
   '.timing', '.custSp', '.carry', '.custCarry', '.mypkbar', '.mypklist'].forEach(sel => {
    const n = el.querySelector(sel);
    if (n) n.style.display = 'none';
  });
  ['.ivmode', '.c2row', '.shields', '.timing', '.carry'].forEach(sel => hideLabelFor(el, sel));
  syncTimingTabs(true);
}
// SPアタックタイミングのタブは画面で出し分ける(2026-08-10ユーザー指示):
//   ロケット団戦 … 「同時」を出さない（硬直があって相手に合わせるのが現実的でない）代わりに「撃たない」
//   GBL         … 従来どおり「同時」まで。「撃たない」は出さない
function syncTimingTabs(rk) {
  sideEl.forEach((el, i) => {
    el.querySelectorAll('.timing button').forEach(b => {
      // 溜め打ちはGBL専用で、表示するかどうかは run() が「自分デバフわざを選んでいるか」で決める。
      // ここではロケット団戦で隠すことだけ受け持つ
      if (b.dataset.v === 'stock') { if (rk) b.style.display = 'none'; return; }
      const hide = rk ? b.dataset.v === 'sync' : b.dataset.v === 'never';
      b.style.display = hide ? 'none' : '';
    });
    // 隠したタブが選ばれたままにならないよう「最適」へ戻す
    if ((rk && ['sync', 'stock'].includes(S[i].timing)) || (!rk && S[i].timing === 'never')) {
      S[i].timing = 'optimal';
      resetSpPlan(i);
    }
    el.querySelectorAll('.timing button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S[i].timing));
  });
}
// 入力欄のすぐ上の見出し(ラベル)も一緒に隠す/戻す
function hideLabelFor(el, sel, show) {
  const n = el.querySelector(sel);
  const lb = n && n.previousElementSibling;
  if (lb && lb.classList.contains('f')) lb.style.display = show ? '' : 'none';
}
// カウンター検索は「このポケモンがざっくり何に弱いか」を見る画面なので、
// 細かい手順の指定(シールドのﾏﾆｭｱﾙ・SPアタックタイミング・連戦)は出さない(2026-08-11ユーザー指示)。
// 表示を消すだけだと前の設定が裏で効いて結果がズレるので、値も既定へ寄せる(抜けるときに元へ戻す)
const CN = { prev: null };
// 環境一覧のじぶんパネルから、結果の読み方を混乱させる設定を隠す(2026-08-13タダシさん指示)。
// 理屈は対策さがし(下のsyncCounterPanel)と同じ:
//  - シールド: 表が🛡0-0/1-1/2-2の3列を常に全部見せているので、パネルの枚数設定は結果に効かない。
//    見えているのに設定が残っていると「効くのでは」と迷わせる
//  - SPアタックタイミング・発ごとのSP設定・連戦: こちらは**裏で結果に効いてしまう**
//    (S[0].timing と carryOf(0) が50匹ぶんの計算に渡る)。隠すだけでなく値も既定へ寄せ、
//    1対1で入れた設定が見えない前提として働かないようにする。抜けるときは元へ戻す
const MVP = { prev: null };
// ⚠一覧系3モード(環境一覧・対策さがし・パーティ診断)は、表のマスを必ず
// 「最適・連戦なし・シールドplan解除」で計算する。ところがパネルを隠しているのは
// **見えている側だけ**だったので、反対側(環境一覧のあいて・対策さがしのじぶん・診断の両方)は
// 1対1で入れた設定が見えないまま生き残り、マスをタップして開いた1対1にだけ効いていた。
// 実測でマリルリ×キュウコンが一覧「負け」→タップすると「勝ち」になった(食い違い禁止ルール違反)。
// そこで**値の既定化だけは常に両側へ**かける(表示を隠すかどうかとは別の話)。
// 退避した設定はモードタブで抜けたときだけ戻す(マスをタップした1対1へは戻さない)
const LIST_PREV = [null, null];
function listDefaults(i, on) {
  if (!sideEl[i]) return;
  if (on) {
    if (!LIST_PREV[i]) LIST_PREV[i] = { timing: S[i].timing, carry: S[i].carry, shieldMode: S[i].shieldMode, spq: S[i].spq };
    S[i].timing = 'optimal'; S[i].carry = false; S[i].spq = 1;   // 一覧はSPの出来100%(EXCELLENT)で計算している
    if (S[i].shieldMode === 'plan') { S[i].shieldMode = null; S[i].shields = 2; }
    resetSpPlan(i);
  } else if (LIST_PREV[i]) {
    S[i].timing = LIST_PREV[i].timing; S[i].carry = LIST_PREV[i].carry; S[i].shieldMode = LIST_PREV[i].shieldMode; S[i].spq = LIST_PREV[i].spq || 1;
    LIST_PREV[i] = null;
    resetSpPlan(i);
  } else return;   // 触っていない側は何もしない(点灯を勝手に書き換えない)
  syncSideCtl(i);
}
// ボタンの点灯・入力窓を、いまの値(S[i])に合わせ直す
function syncSideCtl(i) {
  const el = sideEl[i];
  if (!el) return;
  el.querySelectorAll('.timing button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S[i].timing));
  el.querySelectorAll('.carry button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === (S[i].carry ? 'on' : 'off')));
  el.querySelectorAll('.spqwrap .mlvseg button').forEach(b => b.setAttribute('aria-pressed', Math.abs(+b.dataset.pw - (S[i].spq || 1)) < 1e-6));
  el.querySelectorAll('.shields button').forEach(b => b.setAttribute('aria-pressed',
    b.dataset.v === (S[i].shieldMode === 'plan' ? 'plan' : String(S[i].shields))));
  const cs = el.querySelector('.custShield'); if (cs) cs.style.display = S[i].shieldMode ? 'block' : 'none';
  const cc = el.querySelector('.custCarry');  if (cc) cc.style.display = S[i].carry ? 'block' : 'none';
  // 「何発目で使うか」のボタンもそろえる(共有リンクから戻したときに点灯が合わないため・2026-09-05)
  el.querySelectorAll('.shslots button').forEach(b => {
    const k = +b.dataset.slot;
    b.setAttribute('aria-pressed', k === 6 ? !!S[i].shieldRest : !!S[i].shieldSlots[k - 1]);
  });
}
function syncMultiPanel(on) {
  const el = sideEl[0];
  if (!el) return;
  ['.timing', '.carry', '.shields'].forEach(sel => {
    const n = el.querySelector(sel);
    if (n) n.style.display = on ? 'none' : '';
    hideLabelFor(el, sel, !on);
  });
  ['.custShield', '.custCarry', '.custSp'].forEach(sel => {
    const n = el.querySelector(sel);
    if (n && on) n.style.display = 'none';
  });
  const sq = el.querySelector('.spqwrap'); if (sq) sq.style.display = on ? 'none' : '';   // SPの出来は一覧では100%固定
}   // 値の既定化・復元は listDefaults(0, …) が担当する(両側に効かせるため)
function syncCounterPanel(on) {
  const el = sideEl[1];
  if (!el) return;
  const planBtn = el.querySelector('.shields button[data-v="plan"]');
  // ⚠ロケット団戦では、あいて(NPC)のシールド・タイミング・連戦は syncRocket が隠している。
  // applyMode は syncRocket のあとにここを呼ぶので、on=false で素直に表示へ戻すと
  // 隠したはずの行が復活する(実際に起きていた)。ロケット団のあいては常に隠したままにする
  const rkHide = mode === 'rocket';
  // シールドは行ごと隠す(2026-08-13タダシさん指示)。表が🛡0-0/1-1/2-2の3列を
  // 常に全部見せているので、パネルの枚数設定は結果に効かず、残すと迷わせるだけ
  ['.timing', '.carry', '.shields'].forEach(sel => {
    const n = el.querySelector(sel);
    if (n) n.style.display = (on || rkHide) ? 'none' : '';
    hideLabelFor(el, sel, !on && !rkHide);
  });
  ['.custShield', '.custCarry', '.custSp'].forEach(sel => {
    const n = el.querySelector(sel);
    if (n && on) n.style.display = 'none';
  });
  if (planBtn) planBtn.style.display = on ? 'none' : '';
  const sq = el.querySelector('.spqwrap'); if (sq) sq.style.display = (on || rkHide) ? 'none' : '';   // SPの出来は一覧・ロケット団のあいてでは出さない
}   // 値の既定化・復元は listDefaults(1, …) が担当する(両側に効かせるため)
// ロケット団戦から他のモードへ戻したときに、隠した欄を元に戻す
function restoreFoeInputs() {
  const el = sideEl[1];
  ['.ivmode', '.c2row', '.shields', '.timing', '.carry'].forEach(sel => {
    const n = el.querySelector(sel);
    if (n) n.style.display = '';
    hideLabelFor(el, sel, true);
  });
  el.querySelector('.mypkbar').style.display = '';   // ★登録リストのタブを戻す
  syncTimingTabs(false);
  el.querySelector('.smaxwrap').style.display = (!plusOn() && S[1].key && isMega(S[1].key)) ? 'block' : 'none';
  el.querySelector('.bluffwrap').style.display =
    S[1].c2 && !['multi', 'counter', 'party'].includes(mode) ? 'block' : 'none';
  hideLabelFor(el, '.ivmode', true); hideLabelFor(el, '.c2row', true);
  // シャドウ固定を解除し、ロケット団戦に入る前の状態へ戻す
  const tab = el.querySelector('.shadowtab');
  if (RK.prevTiming != null) { S[0].timing = RK.prevTiming; RK.prevTiming = null; resetSpPlan(0); }
  if (RK.prevShadow != null) { S[1].shadow = RK.prevShadow; RK.prevShadow = null; }
  tab.setAttribute('aria-pressed', !!S[1].shadow);
  tab.removeAttribute('aria-disabled');
  tab.title = 'シャドウ（攻撃1.2倍・防御5/6）としてシミュレートする';
  if (S[1].key) el.querySelector('input').value = (S[1].shadow ? 'シャドウ' : '') + D.pokemon[S[1].key].n;
}
// したっぱのあいては自分で選んだ枠のこともあるので、リーダー・サカキの手持ちで
// 上書きされて消えないように別に覚えておき、したっぱへ戻したときに復元する
const RKG_KEY = 'gbl_rocket_grunt';
const loadRkGrunt = () => { try { const v = JSON.parse(localStorage.getItem(RKG_KEY)); return Array.isArray(v) ? v : null; } catch (e) { return null; } };
const saveRkGrunt = () => { try { localStorage.setItem(RKG_KEY, JSON.stringify(RKT)); } catch (e) {} };
document.querySelectorAll('#rkkind button').forEach(b => b.onclick = () => {
  const v = b.dataset.v;
  // 選択中の種別をもう一度押しても何もしない(2026-09-05)。
  // 控えは「したっぱ→他へ移るとき」にしか取らないので、押し直すと**古い内容に巻き戻っていた**
  if (v === RK.kind) return;
  if (RK.kind === 'grunt' && v !== 'grunt') saveRkGrunt();   // したっぱの枠を控えておく
  if (RK.who) RK.whoBy[RK.kind] = RK.who;   // 種別ごとに「最後に選んだ人」を覚えておく
  RK.kind = v;
  RK.who = RK.whoBy[v] || null;
  syncRocket();   // ここで renderRoster が走り、だれと戦うかが未選択なら先頭の人になる
  // リーダー・サカキは手持ちが分かっているので、選んだ時点であいての枠に入れる
  if (v !== 'grunt') { if (rkWhoList().length) rkPutAll(); else run(); return; }
  const g = loadRkGrunt();   // したっぱに戻す: 前に自分で選んでいた枠に戻す
  if (g) { [0, 1, 2].forEach(i => RKT[i] = g[i] || null); saveRkt(); syncRocket(); }
  run();
});
document.querySelectorAll('#rkenter button').forEach(b => b.onclick = () => {
  RK.enter = b.dataset.v;
  syncRocket();
  run();
});
// ランキング枠内・シミュレートの「⚙ 詳細」(開閉の状態は共通)
document.getElementById('rkentdet').onclick = () => { RKR.det = !RKR.det; syncRocket(); };
document.getElementById('rksimdet').onclick = () => { RKR.det = !RKR.det; syncRocket(); };
// 1対1の対策(火力ランキング / 高火力＋安定 / シミュレート)
document.querySelectorAll('#rkviewbtns button').forEach(b => b.onclick = () => {
  RKR.view = b.dataset.v;
  syncRocket(); applyMode(); run();
});
// ランキングの絞り込み(シャドウ・メガはそれぞれ独立ON/OFF)
document.querySelectorAll('#rkfilt button').forEach(b => b.onclick = () => {
  RKR[b.dataset.f] = !RKR[b.dataset.f];
  syncRocket(); run();
});
// 1対1 ⇄ 模擬戦
document.querySelectorAll('#rkmode button').forEach(b => b.onclick = () => {
  setPlay(RK_PLAY[b.dataset.v]);
  RB.ans = {}; RBUI.open = null; RBV.cur = 0; RBV.playing = true; RBV.started = false;   // たたかい方を変えたら模擬戦は最初から
  applyMode();
  run();
});
document.querySelectorAll('#modes button').forEach(b => b.onclick = () => {
  document.querySelectorAll('#modes button').forEach(x => x.setAttribute('aria-pressed', x === b));
  mode = b.dataset.m;
  applyMode();
  run();
});

// ---- 確率で能力が上下するわざの扱い(全モード共通・切り替えたら計算し直す) ----
// 説明は最下部の「使い方」へ。ここは選んでいる状態が一言でわかるだけにする
const PROB_NOTE = {
  none: '運まかせの効果は<b>起きない前提</b>',
  avg:  '確率のぶんを<b>平均</b>して反映',
  always: '運まかせの効果が<b>毎回発動する前提</b>',
};
function syncProbNote() {
  document.getElementById('goptnote').innerHTML = PROB_NOTE[SIMOPT.buffMode];
}
// 「ねっとう(30%で相手の攻撃⬇)」のように確率で能力が上下するわざかどうか
const isProbMove = id => { const m = D.moves[id]; return !!(m && m.bf && m.bc < 1); };
// この切り替えは、そういうわざが実際に使われているときだけ出す(使っていないと選ぶ意味がない)
function setProbTab(on) {
  document.getElementById('gopt').style.display = on ? '' : 'none';
}
// 計算に使う設定から、確率わざが混じっているかを見る
const cfgProbMoves = c => [c.fast, c.throw, ...(c.charged || [])].filter(Boolean);
const anyProbMove = cfgs => cfgs.filter(Boolean).some(c => cfgProbMoves(c).some(isProbMove));
// ---- 環境リストから作るポケモンのブラフ(環境一覧のあいて・カウンター検索の候補・パーティ診断のあいて) ----
// エンジンは cfg.bluff 未指定だとブラフするので、必ずこの値を渡すこと(渡し忘れると1対1と食い違う)
let metaBluff = false;
function syncBluffNote() {
  document.getElementById('gbluffnote').innerHTML = metaBluff
    ? '<b>お互いに</b>軽いSPで<b>駆け引きする前提</b>'
    : '<b>お互いにブラフしない前提</b>';
  document.querySelectorAll('#bluffmeta button').forEach(x =>
    x.setAttribute('aria-pressed', (x.dataset.v === '1') === metaBluff));
}
syncBluffNote();
document.querySelectorAll('#bluffmeta button').forEach(b => b.onclick = () => {
  metaBluff = b.dataset.v === '1';
  syncBluffNote(); updateUrl(); run();
});
syncProbNote();
document.querySelectorAll('#prob button').forEach(b => b.onclick = () => {
  document.querySelectorAll('#prob button').forEach(x => x.setAttribute('aria-pressed', x === b));
  SIMOPT.buffMode = b.dataset.v;
  syncProbNote();
  run();
});

// ---- 環境一覧(1対多): 自分1匹×環境上位50匹をシールド0-0/1-1/2-2で一括対戦 ----
// じぶんが決まっていないあいだの環境一覧。**いまの環境の顔ぶれ**（順位・名前・タイプ・わざ構成）を出す。
// 行をタップすると、その相手をあいてに入れて1対1シミュへ移る(従来のマスのタップと同じ動き)
function metaOnlyHtml(list, note) {
  if (!list.length) return '<div class="mtnote">このカップの環境リストがありません</div>';
  const mvn = id => (D.moves[id] && D.moves[id].n) || '';
  return `<h3>環境上位${list.length}匹${cup ? `（${cupTitle(cup)}）` : ''}<small class="cnsub">行をタップ→1対1シミュ</small></h3>
    <div class="mtnote">${note}</div>
    <table class="mttbl metaonly"><tbody><tr><th style="text-align:left">相手</th><th style="text-align:left">わざ構成</th></tr>
    ${list.map((m, k) => {
      const p = D.pokemon[m.k];
      const cs = [m.c1, m.c2].filter(Boolean).map(mvn).join('・');
      return `<tr data-k="${k}"><td class="opname">${k + 1}. ${p ? typeIcons(p, 13) : ''}${shMark(m.n)}</td>` +
        `<td class="mometa"><b>${mvn(m.f)}</b>${cs ? '<i>' + cs + '</i>' : ''}</td></tr>`;
    }).join('')}
    </tbody></table>`;
}
// 環境の1匹(m)との3通り(🛡0-0/1-1/2-2)の勝ち負け。
// 環境一覧(runMulti)と出口(GonaviGbl.env)が同じ関数を呼ぶ＝画面の数字と集計が食い違わない
function multiCellsOf(m, myPols, myCfg) {
  const r1 = rank1(m.k, cap, 0, undefined, !!m.s);
  const opCfg = { key: m.k, ivs: r1.ivs, level: r1.level, shadow: !!m.s, timing: 'optimal', cap,
    bluff: metaBluff, fast: m.f || movePool(m.k).fasts[0], charged: [m.c1, m.c2].filter(Boolean) };
  return [0, 1, 2].map(sh => {
    let best = null;
    for (const pol of myPols) {   // 自分のわざはこの対面・このシールド数での最善を採用
      const res = PvpEngine.simulate(D, myCfg(pol, sh), { ...opCfg, shields: sh }, SIMOPT);
      const sc = scoreOf(res, 0);
      if (!best || sc > best.sc) best = { sc, res };
    }
    const r = best.res, w = r.winner;
    return { w, sc: best.sc, pct: noWin(w) ? 0 : Math.round(r.final[w].hp / r.final[w].hpMax * 100) };
  });
}
// ---- 出口: 1ポケモン1ページの集計用(画面は変えない)。計算は画面と同じ関数を呼ぶ ----
// env(key, shadow, capV)＝そのリーグの環境一覧に、ポケモンを入れただけの状態(既定のわざ・理想個体・設定は既定)で出る結果。
//   環境上位50匹との勝ち負けと環境勝率。戦えないポケモンは null
// rocket(kind, foeKey)＝ロケット団のあいて1匹へのノーマルアタック火力ランキング(rkRankFor・絞り込みは既定＝シャドウあり・メガなし)
window.GonaviGbl = {
  env(key, shadow, capV) {
    if (!canFight(key)) return null;
    const sv = [cap, cup];
    try {
      cap = capV; cup = null;
      const list = (window.META_LISTS || {})[String(cap)] || [];
      const d = mockDefaultMoves(key, shadow);
      const st = { ...mkSide(), key, shadow: !!shadow, fast: d.fast || null, c1: d.c1 || null, c2: d.c2 || null };
      const r = rank1(key, cap, 0, st.maxLv, st.shadow);
      const meBase = { key, ivs: r.ivs, level: r.level, shadow: st.shadow, cap, megaLv: megaLvOf(st) };
      const myPols = policies(key, { fast: st.fast || undefined, c1: st.c1 || undefined, c2: st.c2 || undefined });
      const myCfg = (pol, sh) => listSideCfgOf(st, meBase, pol, sh, 'optimal');
      let wSum = 0, wSc = 0;
      const rows = list.map((m, idx) => {
        const cells = multiCellsOf(m, myPols, myCfg), wgt = metaWgt(idx);
        wSum += wgt;
        cells.forEach(c => { wSc += c.w === 0 ? wgt : noWin(c.w) ? wgt * 0.5 : 0; });
        return { k: m.k, s: !!m.s, cells: cells.map(c => ({ w: c.w, pct: c.pct, sc: Math.round(c.sc) })) };
      });
      return { score: envScore(wSc / (wSum * 3)).toFixed(1), fast: st.fast, c1: st.c1, c2: st.c2,
        ivs: r.ivs, level: r.level, cp: PvpEngine.buildStats(D, meBase).cp, over: !!overCapCp(meBase), rows };
    } finally { [cap, cup] = sv; }
  },
  rocket(kind, foeKey) {
    const sv = [RK.kind, RKR.shadow, RKR.mega];
    try {
      RK.kind = kind; RKR.shadow = true; RKR.mega = false;
      return rkRankFor({ key: foeKey }, false).filter(r => !r.mine).map((r, i) => ({ rank: i + 1, k: r.key, s: !!r.shadow,
        fast: r.fast, dps: r.dps.toFixed(1), dpt: (r.dps / 2).toFixed(2), checked: !!r.checked, win: !!r.win, anyWin: !!r.anyWin,
        sec: r.checked && r.anyWin ? (r.turns / 2).toFixed(1) : null, loseTo: r.loseTo || [] }));
    } finally { [RK.kind, RKR.shadow, RKR.mega] = sv; }
  },
};
function runMulti() {
  const box = document.getElementById('multi');
  const list = cup ? cup.list : ((window.META_LISTS || {})[String(cap)] || []);
  // ⚠ じぶんが決まっていなくても**環境の顔ぶれは出す**(2026-09-07タダシさん指示。
  //   「じぶんが活躍するか」の前に「いまどんな環境なのか」をまず見たいため)。
  //   勝ち負けのマスだけは、じぶんのわざが決まるまで出さない(食い違い禁止ルールは従来どおり)
  const needMy = !S[0].key;
  const needMv = !needMy && (!S[0].fast || (!S[0].c1 && movePool(S[0].key).chargeds.length));
  if (needMy || needMv) {
    if (needMv) {   // わざ欄だけは先に埋めて、すぐ選べるようにする
      const mb = S[0].ivMode === 'manual' && S[0].mIvs
        ? { key: S[0].key, ivs: S[0].mIvs.slice(), level: plOfBattle(S[0].mLevel), shadow: S[0].shadow, cap, megaLv: megaLvOf(S[0]) }
        : (r => ({ key: S[0].key, ivs: r.ivs, level: r.level, shadow: S[0].shadow, cap, megaLv: megaLvOf(S[0]) }))(rank1(S[0].key, cap, 0, S[0].maxLv, S[0].shadow));
      fillMoves(0, mb);
    }
    box.innerHTML = metaOnlyHtml(list, needMy
      ? '左の<b>じぶん</b>を選ぶと、この顔ぶれとの<b>勝ち負け</b>が出ます'
      : 'じぶんの<b>わざ</b>（ノーマルアタック・SPアタック）を選ぶと、<b>勝ち負け</b>が出ます');
    box.querySelectorAll('tr[data-k]').forEach(tr => tr.onclick = () => applyMeta(list[+tr.dataset.k]));
    return;
  }
  const token = ++multiToken;   // 設定変更で再実行されたら古い計算は中断
  const MV = VIEWS.multi;
  MV.results = [];
  MV.pick = (k, j) => {
    // マスをタップして開く1対1は、一覧と同じ前提(最適・連戦なし)のまま渡す。
    // ここで退避した設定を復元すると「最短・連戦あり」が蘇って、マスの勝敗と食い違う
    // (食い違い禁止ルールが優先。モードタブで抜けたときだけ復元する)
    LIST_PREV[0] = LIST_PREV[1] = null;
    if (j != null) setBothShields(j);
    applyMeta(list[k]);
  };
  const meBase = S[0].ivMode === 'manual' && S[0].mIvs
    ? { key: S[0].key, ivs: S[0].mIvs.slice(), level: plOfBattle(S[0].mLevel), shadow: S[0].shadow, cap, megaLv: megaLvOf(S[0]), ...carryOf(0) }
    : (r => ({ key: S[0].key, ivs: r.ivs, level: r.level, shadow: S[0].shadow, cap, megaLv: megaLvOf(S[0]), ...carryOf(0) }))(rank1(S[0].key, cap, 0, S[0].maxLv, S[0].shadow));
  const myTiming = S[0].timing === 'plan' ? 'optimal' : S[0].timing;
  // SPアタック2を選んでいれば、2本を相手に合わせて使い分ける前提で計算する(わざ開放した実戦に合わせる)
  const myPols = policies(S[0].key, polOpts(0));
  const myCfg = (pol, sh) => listSideCfg(0, meBase, pol, sh, myTiming);
  // 左パネルの表示(CP・個体値・PL・わざ)もこのリーグ/カップの内容に更新する
  const pool0 = movePool(S[0].key);
  fillMoves(0, { ...meBase, fast: S[0].fast || S[0].pin.fast || pool0.fasts[0], throw: S[0].c1 || S[0].pin.c1 || pool0.chargeds[0] });
  const myName = (S[0].shadow ? SHADOWMK : '') + D.pokemon[S[0].key].n;
  box.innerHTML = `<h3>${myName} × 環境上位${list.length}匹${cup ? `（${cupTitle(cup)}）` : ''}<small class="cnsub">マスをタップ→1対1シミュ</small></h3>
    ${ctlHtml('multi')}
    <table class="mttbl"><tbody><tr><th style="text-align:left">相手</th><th>🛡0-0</th><th>🛡1-1</th><th>🛡2-2</th></tr>
    ${list.map((m, k) => `<tr data-k="${k}"><td class="opname">${k + 1}. ${shMark(m.n)}</td><td>…</td><td>…</td><td>…</td></tr>`).join('')}
    </tbody></table><div class="mtprog">計算中 0/${list.length}</div>`;
  const rowsEl = [...box.querySelectorAll('tr[data-k]')];
  rowsEl.forEach(tr => tr.onclick = () => applyMeta(list[+tr.dataset.k]));
  updateUrl();
  const prog = box.querySelector('.mtprog');
  const wins = [0, 0, 0], losses = [0, 0, 0], draws = [0, 0, 0];
  // 採用率加重: 環境1位の相手ほど重み大(1位=N点〜最下位=1点)
  const wScore = [0, 0, 0];
  let wSum = 0;
  let idx = 0;
  const step = () => {
    if (token !== multiToken) return;
    const t0 = performance.now();
    while (idx < list.length && performance.now() - t0 < 40) {
      const m = list[idx];
      const cells = multiCellsOf(m, myPols, myCfg);
      const tds = rowsEl[idx].querySelectorAll('td');
      const wgt = metaWgt(idx);
      wSum += wgt;
      cells.forEach((c, j) => {
        if (c.w === 0) { wins[j]++; wScore[j] += wgt; }
        else if (noWin(c.w)) { draws[j]++; wScore[j] += wgt * 0.5; }
        else losses[j]++;
        tds[j + 1].className = noWin(c.w) ? 'd' : c.w === 0 ? 'w' : 'l';
        tds[j + 1].innerHTML = cellHtml(c);
      });
      // 絞り込み・並び替え用に対面の結果を保存(scは0〜1000の対面スコア=与ダメ+残HP)
      MV.results.push({ idx, m, name: `${idx + 1}. ${shMark(m.n)}`, cells,
        sc: (cells[0].sc + cells[1].sc + cells[2].sc) / 3,
        nWin: cells.filter(c => c.w === 0).length,
        nLose: cells.filter(c => c.w === 1).length });
      idx++;
    }
    if (idx < list.length) {
      prog.textContent = `計算中 ${idx}/${list.length}`;
      setTimeout(step, 0);
    } else {
      const wl = j => `${wins[j]}勝${losses[j]}敗${draws[j] ? draws[j] + '分' : ''}`;
      const score = envScore((wScore[0] + wScore[1] + wScore[2]) / (wSum * 3));
      prog.innerHTML = `🛡0-0 ${wl(0)} / 🛡1-1 ${wl(1)} / 🛡2-2 ${wl(2)}<br>` +
        `<span class="mtscore ${envRank(score)}" title="環境上位${list.length}匹×シールド0-0/1-1/2-2の勝敗を、よく当たる相手ほど重く数えた勝率です。50%で環境と互角。文字色は 水色(40%未満)＜黄(40%台)＜赤(50%台)＜金(60%以上)">環境勝率 ${score.toFixed(1)}<small>%</small></span>` +
        `<span class="mtscorenote">※あくまで参考程度に</span>` +
        '';
      bindCtl(box, 'multi');   // 計算が終わったら絞り込み・並び替えを有効化
      applyView(box, 'multi');
    }
  };
  step();
}

// ---- 一括対戦の表: 絞り込み・並び替え(環境一覧とカウンター検索で共用) ----
const VIEWS = {
  multi: {
    results: [], filter: 'all', sort: 'meta', head: '相手',
    filters: [
      { v: 'all',  t: 'すべて',   d: '全ての相手を表示' },
      { v: 'lose', t: '負けあり', d: 'シールド3通りのうち1つでも負け・引き分けがある相手だけ表示' },
      { v: 'bad',  t: '全敗',     d: '3通りとも負けた相手だけ表示（パーティの穴になりやすい相手）' },
    ],
    sorts: [
      { v: 'meta',  t: '環境順',   d: '環境での使用率が高い順（初期表示）' },
      { v: 'bad',   t: '苦手順',   d: '不利な対面が上。大差で負けた相手から並ぶ' },
      { v: 'close', t: '惜しい順', d: 'あと少しで勝てた負け対面が上。個体値やわざの見直しで逆転できる可能性がある相手' },
    ],
  },
  counter: {
    results: [], filter: 'all', sort: 'good', head: '勝てる候補',
    filters: [
      { v: 'all',  t: 'すべて', d: '環境上位の全候補を表示' },
      { v: 'win',  t: '勝ちあり', d: 'シールド3通りのうち1つでも勝てる候補だけ表示' },
      { v: 'best', t: '全勝',   d: '3通りとも勝てる候補だけ表示（安定して有利）' },
    ],
    sorts: [
      { v: 'good', t: '強い順', d: '相手を圧倒できる候補が上（初期表示）' },
      { v: 'meta', t: '環境順', d: '環境での使用率が高い順' },
      { v: 'close', t: '惜しい順', d: 'あと少しで勝てる候補が上。個体値やわざを詰めれば届く可能性がある' },
    ],
  },
  party: {
    results: [], filter: 'all', sort: 'meta', head: '相手', tail: '勝てる数',
    filters: [
      { v: 'all',  t: 'すべて', d: '環境上位の全ての相手を表示' },
      { v: 'hole', t: '穴のみ', d: '3匹とも勝てない相手だけ表示（パーティの穴）' },
      { v: 'thin', t: '1匹以下', d: '勝てるのが1匹だけ（1匹頼み）、または0匹（穴）の相手を表示' },
    ],
    sorts: [
      { v: 'meta',  t: '環境順', d: '環境での使用率が高い順（初期表示）' },
      { v: 'risk',  t: '危険順', d: '勝てる数が少ない相手が上' },
      { v: 'close', t: '惜しい順', d: 'あと少しで勝てた対面が上' },
    ],
    tailHtml: r => `<td class="pcnt c${r.nWin}">${r.nWin}<small>/${r.cells.length}</small></td>`,
  },
};
// 環境上位の重み(2026-09-02タダシさん指示で実データに合わせた)。
// 旧: 直線(1位=50・50位=1)。これは「順位が下がるほど当たりにくい」を手で置いただけの形だった。
// 新: **実際の採用率のカーブに合わせる**。外部の対戦記録集計(利用者が投稿した相手のパーティを
//     数えたもの・約9.6万パーティ)の上位50匹の採用数へ、順位ごとの重み exp(-k×順位) を当てはめた。
//     当てはまりの確認(重みが再現する割合 / 実際の割合):
//       スーパー 上位10匹 38.6% / 38.0%   上位25匹 73.6% / 70.9%
//       ハイパー 上位10匹 47.9% / 47.1%   上位25匹 82.1% / 78.2%
//       マスター 上位10匹 78.4% / 78.9%   上位25匹 97.9% / 97.3%
// ⚠ 実際の環境は**直線よりずっと上位に偏っている**(とくにマスターは上位10匹で約8割)。
//   カップは採用率のデータが無いので、CP上限が同じリーグの値を借りる。
// ⚠ ここを変えると環境勝率の基準値が全部動く(CLAUDE.mdの記録値も直すこと)
const META_W_K = { s: 0.041, h: 0.061, m: 0.153 };
function metaK() {
  const lim = cup ? cup.cp : (cap || 10000);
  return lim <= 1500 ? META_W_K.s : lim <= 2500 ? META_W_K.h : META_W_K.m;
}
const metaWgt = (idx) => Math.exp(-metaK() * (idx + 1));
// 環境勝率: 採用率で加重した勝率 p(0〜1) をそのまま % で出す(2026-09-02タダシさん指示)。
// 旧版は 1-(1-p)^2 の変換を掛けて「2回対面して1回は勝てる確率」としていたが、
//   ①言葉で説明しても伝わらない(タダシさん本人が「理解できない」と評した)
//   ②上に行くほど点差が縮む(勝率87.6%と82.9%が98.4と97.0＝1.4しか離れない)
// の2点で、目的の「その環境でどのくらい活躍できるか」に合っていなかった。
// 素の勝率なら**「環境の相手に何%勝てるか」で説明が1行で済み、差もそのまま出る**。
// 変換は単調なので、旧版と**順位はまったく同じ**(変わるのは数字の見え方だけ)。
const envScore = p => 100 * Math.max(0, Math.min(1, p));
// 高いか低いかを文字色で示す(2026-09-02タダシさん指示・低い順に 水色→黄→赤→金)。
// 満点が実質存在しない(1位でも65%前後)ので、数字だけでは高低が読み取れないため。
// 区切りは**50%＝環境と互角**を中心に上下10ポイント。言葉で言い切れる形にしてある
const envRank = v => v >= 60 ? 'gold' : v >= 50 ? 'red' : v >= 40 ? 'yel' : 'cy';
const cellHtml = c => (noWin(c.w) ? '分' : c.w === 0 ? '勝ち' : '負け') +
  `<small>${noWin(c.w) ? '　' : '残' + c.pct + '%'}</small>`;
// カウンター検索だけの「探す範囲」。環境勝率の基準を動かさないよう、
// 環境一覧・パーティ診断は上位50固定のままにして、逆引きで候補を広げたいときだけ100位まで見る
let cnTop = 50;
const CN_RANGES = [
  { v: '50',  t: '上位50',  d: '環境上位50匹から探す（初期表示）' },
  { v: '100', t: '上位100', d: '51〜100位まで広げて探す。使用率は低いが刺さるポケモン（伝説など）を拾える' },
  { v: 'all', t: '全ポケモン', d: '環境の順位に関係なく全ポケモン（シャドウ込み）から探す。わざはそのあいてにいちばん効く組み合わせを自動で選びます' },
];
function ctlHtml(vn) {
  const V = VIEWS[vn];
  const grp = (cls, items, cur) => `<div class="opts ${cls}">` + items.map(o =>
    `<button data-v="${o.v}" aria-pressed="${o.v === cur}" title="${o.d}" disabled>${o.t}</button>`).join('') + '</div>';
  return `<div class="mtctl" data-v="${vn}">
    <div class="mtctlrow"><span class="lbl">表示</span>${grp('mtfilter', V.filters, V.filter)}</div>
    <div class="mtctlrow"><span class="lbl">並び</span>${grp('mtsort', V.sorts, V.sort)}</div>
    ${vn === 'counter' ? `<div class="mtctlrow"><span class="lbl">範囲</span>${grp('mtrange', CN_RANGES, String(cnTop))}</div>` : ''}
    <div class="enote expl">${vn === 'multi'
      ? '相手は環境上位50匹（理想個体値・実戦の定番わざ構成）。🛡の列は「おたがい同じ枚数」で戦った結果です。環境勝率＝この50匹に勝てる割合（よく当たる相手ほど重く数えます）。50%で環境と互角'
      : vn === 'counter'
      ? 'マスの「残◯%」＝勝った側に残るHPの割合。あいてのわざは「候補にいちばんキツい構成」で判定するので、実戦では表より有利になることが多いです'
      : '相手は環境上位50匹（理想個体値・実戦の定番わざ構成）。穴＝3匹とも勝てない相手。🛡は「おたがい同じ枚数」で戦った結果です'}</div>
  </div>`;
}
function bindCtl(box, vn) {
  const V = VIEWS[vn];
  box.querySelectorAll('.mtctl button').forEach(b => { b.disabled = false; });
  const bind = (cls, key) => box.querySelectorAll('.' + cls + ' button').forEach(b => b.onclick = () => {
    box.querySelectorAll('.' + cls + ' button').forEach(x => x.setAttribute('aria-pressed', x === b));
    V[key] = b.dataset.v;
    applyView(box, vn);
  });
  bind('mtfilter', 'filter');
  bind('mtsort', 'sort');
  // 範囲を変えると候補そのものが変わるので、表を作り直すのではなく計算からやり直す
  if (vn === 'counter') box.querySelectorAll('.mtrange button').forEach(b => b.onclick = () => {
    if (b.dataset.v === String(cnTop)) return;
    cnTop = b.dataset.v === 'all' ? 'all' : +b.dataset.v;
    runCounter();
  });
}
// 保存済みの結果から、いまの絞り込み・並び替えで表を作り直す
function applyView(box, vn) {
  const V = VIEWS[vn];
  const tb = box.querySelector('.mttbl tbody');
  if (!tb || !V.results.length) return;
  let rows = V.results.slice();
  if (V.filter === 'lose') rows = rows.filter(r => r.nWin < 3);
  else if (V.filter === 'bad') rows = rows.filter(r => r.nLose === 3);
  else if (V.filter === 'win') rows = rows.filter(r => r.nWin > 0);
  else if (V.filter === 'best') rows = rows.filter(r => r.nWin === 3);
  else if (V.filter === 'hole') rows = rows.filter(r => r.nWin === 0);
  else if (V.filter === 'thin') rows = rows.filter(r => r.nWin <= 1);
  // 図から選んだ絞り込み(safe=2匹以上が勝てる / nX=勝てる数がちょうどX /
  // onlyX=X番目のポケモンだけが勝てる相手)
  else if (V.filter === 'safe') rows = rows.filter(r => r.nWin >= Math.min(2, r.cells.length));
  else if (/^n\d$/.test(V.filter)) rows = rows.filter(r => r.nWin === +V.filter.slice(1));
  else if (/^only\d$/.test(V.filter)) {
    const j = +V.filter.slice(4);
    rows = rows.filter(r => r.nWin === 1 && r.cells[j] && r.cells[j].w === 0);
  }
  if (V.sort === 'bad') rows.sort((a, b) => a.sc - b.sc);
  else if (V.sort === 'good') rows.sort((a, b) => b.sc - a.sc);
  else if (V.sort === 'risk') rows.sort((a, b) => a.nWin - b.nWin || a.sc - b.sc);   // 勝てる数が少ない順
  else if (V.sort === 'close') {
    // 惜しい順: 負けを含む対面をスコアの高い順(勝ちに近い順)に並べ、全勝は最後
    const lost = rows.filter(r => r.nWin < 3).sort((a, b) => b.sc - a.sc);
    rows = lost.concat(rows.filter(r => r.nWin === 3).sort((a, b) => b.sc - a.sc));
  }
  // 「全ポケモン」は1500匹を超えるので、並び順の上位だけ描く(全部DOMに置くと重い)。
  // 何件を出していて全部で何件あるかは下の件数表示に必ず出す
  const MAXROW = 200;
  const total = rows.length, cut = total > MAXROW;
  if (cut) rows = rows.slice(0, MAXROW);
  const cols = V.cols || ['🛡0-0', '🛡1-1', '🛡2-2'];
  const head = `<tr><th style="text-align:left">${V.head}</th>` + cols.map(c => `<th>${c}</th>`).join('') +
    (V.tail ? `<th>${V.tail}</th>` : '') + '</tr>';
  tb.innerHTML = head + (rows.length ? rows.map(r =>
    `<tr data-k="${r.idx}"><td class="opname">${r.name}</td>` +
    r.cells.map((c, j) => `<td data-j="${j}" class="${noWin(c.w) ? 'd' : c.w === 0 ? 'w' : 'l'}">${cellHtml(c)}</td>`).join('') +
    (V.tailHtml ? V.tailHtml(r) : '') + '</tr>').join('')
    : `<tr><td class="mtempty" colspan="${cols.length + 1}">該当するポケモンはいません（この絞り込みでは0件）</td></tr>`);
  // セルをタップしたときは、その列(シールド枚数/パーティのメンバー)も一緒に渡す
  tb.querySelectorAll('tr[data-k] td').forEach(td => td.onclick = () =>
    V.pick(+td.parentNode.dataset.k, td.dataset.j === undefined ? null : +td.dataset.j));
  // いまの絞り込みを、表示タブと図(グリッドの凡例・3匹の働き)の両方に反映する
  box.querySelectorAll('.mtfilter button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === V.filter));
  box.querySelectorAll('[data-flt]').forEach(el => el.setAttribute('aria-pressed', el.dataset.flt === V.filter));
  const cnt = box.querySelector('.mtcnt');
  if (cnt) cnt.remove();
  if (V.filter !== 'all' || cut)
    box.querySelector('.mtctl').insertAdjacentHTML('beforeend', '<div class="mtcnt">' +
      (cut ? `${total}件のうち<b>上位${MAXROW}件</b>を表示中（全${V.results.length}匹中）。絞り込みや並びで見たいところを出してください`
           : `${rows.length}件を表示中（全${V.results.length}匹中）`) + '</div>');
}

// 両者のシールド枚数をまとめて変更(一覧のマスをタップしたときに同じ条件へ揃える)
function setBothShields(v) {
  [0, 1].forEach(i => {
    S[i].shieldMode = null; S[i].shields = v;
    sideEl[i].querySelectorAll('.shields button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.v === v));
    sideEl[i].querySelector('.custShield').style.display = 'none';
  });
}

// 一覧の行タップ→そのポケモンを指定した側にセットして1対1シミュへ(i=0:じぶん / 1:あいて)
function applyMeta(m, i) {
  i = i === 0 ? 0 : 1;   // 省略時は「あいて」側
  S[i].key = m.k; S[i].shadow = !!m.s;
  S[i].maxLv = 51; S[i].megaLv = MEGA_LV_DEF; syncSmax(i);   // 一覧はメガLv4で計算している(食い違い禁止)
  S[0].spq = S[1].spq = 1; syncSideCtl(0); syncSideCtl(1);   // 一覧はSPの出来100%で計算している(食い違い禁止)
  sideEl[i].querySelector('.shadowtab').setAttribute('aria-pressed', S[i].shadow);
  // 環境リストのわざ構成(SP2本)とブラフの前提をそのまま引き継ぐ→一覧の結果と1対1シミュの結果が一致する。
  // ブラフは一覧では両者に同じ前提を使っているので、左右そろえて渡す
  S[i].fast = m.f || null; S[i].c1 = m.c1 || null; S[i].c2 = m.c2 || null;
  S[i].mvDef = false;   // 一覧の構成を引き継いだ(既定の入れ直しの対象にしない)
  [0, 1].forEach(k => {
    S[k].bluff = metaBluff;
    sideEl[k].querySelectorAll('.bluff button').forEach(x =>
      x.setAttribute('aria-pressed', (x.dataset.v === '1') === metaBluff));
  });
  resetPin(i);   // 前のポケモンで確定したわざを持ち越さない
  resetSpPlan(i);
  S[i].ivMode = 'auto'; S[i].mIvs = null; S[i].mLevel = null;
  sideEl[i].querySelector('input').value = m.n;
  sideEl[i].querySelectorAll('.ivmode button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === 'auto'));
  sideEl[i].querySelector('.custIv').style.display = 'none';
  document.querySelectorAll('#modes button').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === 'duel'));
  mode = 'duel'; applyMode();
  run();
  document.querySelector('.duel').scrollIntoView({ behavior: 'smooth' });
}

// 「全ポケモン」の候補を、環境リストと同じ形({k,n,s,f,c1})で作る。
// わざは総当たりすると重すぎる(1500匹×構成40通り)ので、
// そのあいてに対する実ダメージから「1ターンあたりが最大のノーマル」「ゲージ効率が最大のSP」を計算式で選ぶ。
// 選んだわざはそのまま行に持たせるので、マスをタップして開く1対1シミュとも食い違わない
function cnAllList(foeBase) {
  const foeSt = { ...PvpEngine.buildStats(D, foeBase), buffs: [0, 0] };
  const megaOk = !!(cup && cup.slug.startsWith('mega'));   // メガはメガカップ以外では使えない
  const out = [];
  for (const key of KEYS) {
    if (isMega(key) && !megaOk) continue;
    const p = D.pokemon[key];
    const { fasts, chargeds } = movePool(key);
    if (!fasts.length) continue;
    for (const sh of (p.shadow ? [false, true] : [false])) {
      const r = rank1(key, cap, 0, undefined, sh);   // シャドウは下限が違うことがある(シャドウダークライ=6)
      const me = { ...PvpEngine.buildStats(D, { key, ivs: r.ivs, level: r.level, shadow: sh, cap }), buffs: [0, 0] };
      let f = null, fv = -1, c = null, cv = -1;
      for (const id of fasts) {
        const mv = D.moves[id], v = PvpEngine.damage(D, mv, me, foeSt) / (mv.tn || 1);
        if (v > fv) { fv = v; f = id; }
      }
      for (const id of chargeds) {
        const mv = D.moves[id], v = PvpEngine.damage(D, mv, me, foeSt) / mv.e;
        if (v > cv) { cv = v; c = id; }
      }
      out.push({ k: key, n: (sh ? 'シャドウ' : '') + p.n, s: sh ? 1 : 0, f, c1: c || undefined });
    }
  }
  return out;
}

// ---- 対策さがし(逆引き): 選んだ「あいて」に勝てるポケモンを探す ----
function runCounter() {
  const box = document.getElementById('counter');
  // 基準の上位50に、「上位100」を選んでいるときだけ51〜100位(META_EXT / cup.ext)を足す。
  // 環境一覧・パーティ診断・環境勝率は上位50のままなので、そちらの数値は影響を受けない
  const cnBase = cup ? cup.list : ((window.META_LISTS || {})[String(cap)] || []);
  const cnExt = cup ? (cup.ext || []) : ((window.META_EXT || {})[String(cap)] || []);
  if (!S[1].key) {
    box.innerHTML = '<div class="mtnote">右の<b>あいて</b>を選ぶと、勝てる候補を探します</div>';
    return;
  }
  const token = ++multiToken;
  const CV = VIEWS.counter;
  CV.results = [];
  // 倒したい相手(あいて)の設定。わざは対面ごとに相手側が最善を選ぶ前提で評価する
  const foeBase = S[1].ivMode === 'manual' && S[1].mIvs
    ? { key: S[1].key, ivs: S[1].mIvs.slice(), level: plOfBattle(S[1].mLevel), shadow: S[1].shadow, cap, megaLv: megaLvOf(S[1]), ...carryOf(1) }
    : (r => ({ key: S[1].key, ivs: r.ivs, level: r.level, shadow: S[1].shadow, cap, megaLv: megaLvOf(S[1]), ...carryOf(1) }))(rank1(S[1].key, cap, 0, S[1].maxLv, S[1].shadow));
  // 「全ポケモン」は環境リストの代わりに、全ポケモン(シャドウ込み)から同じ形の候補を作る
  const list = cnTop === 'all' ? cnAllList(foeBase) : cnTop === 100 ? cnBase.concat(cnExt) : cnBase;
  CV.pick = (k, j) => {
    // マスをタップして開く1対1は、一覧と同じ前提(最適・連戦なし)のまま渡す(環境一覧と同じ理由)
    LIST_PREV[0] = LIST_PREV[1] = null;
    // マスをタップしたら、そのマスで使った「あいてのいちばんキツいわざ」も引き継ぐ。
    // これが無いと1対1は「わざを選ぶと結果が出ます」で止まり、表の勝敗を確かめられない
    if (j != null) {
      setBothShields(j);
      const row = CV.results.find(r => r.idx === k);
      const mv = row && row.cells[j] && row.cells[j].mv;
      if (mv) {
        S[1].fast = mv.fast || null; S[1].c1 = mv.c1 || null; S[1].c2 = mv.c2 || null;
        S[1].mvDef = false;
        resetPin(1); resetSpPlan(1);
      }
    }
    applyMeta(list[k], 0);
  };
  const foeTiming = S[1].timing === 'plan' ? 'optimal' : S[1].timing;
  // SPアタック2を選んでいれば、あいても2本を使い分ける前提で評価する
  const foePols = policies(S[1].key, polOpts(1));
  const foeCfg = (pol, sh) => listSideCfg(1, foeBase, pol, sh, foeTiming);
  const pool1 = movePool(S[1].key);
  fillMoves(1, { ...foeBase, fast: S[1].fast || S[1].pin.fast || pool1.fasts[0], throw: S[1].c1 || S[1].pin.c1 || pool1.chargeds[0] });
  const foeName = (S[1].shadow ? SHADOWMK : '') + D.pokemon[S[1].key].n;
  // 候補が多い「全ポケモン」では、計算しながら1行ずつ描くと重いので表は最後にまとめて作る
  const all = cnTop === 'all';
  const sub = all ? `全ポケモン${list.length}匹（シャドウ込み）` : `環境上位${list.length}匹${cup ? `（${cupTitle(cup)}）` : ''}`;
  box.innerHTML = `<h3>${foeName} に勝てるのは？<small class="cnsub">${sub}・マスをタップ→1対1シミュ</small></h3>
    ${ctlHtml('counter')}
    <table class="mttbl"><tbody><tr><th style="text-align:left">勝てる候補</th><th>🛡0-0</th><th>🛡1-1</th><th>🛡2-2</th></tr>
    ${all ? '' : list.map((m, k) => `<tr data-k="${k}"><td class="opname">${k + 1}. ${m.n}</td><td>…</td><td>…</td><td>…</td></tr>`).join('')}
    </tbody></table><div class="mtprog">計算中 0/${list.length}</div>`;
  const rowsEl = [...box.querySelectorAll('tr[data-k]')];
  rowsEl.forEach(tr => tr.onclick = () => applyMeta(list[+tr.dataset.k], 0));
  updateUrl();
  const prog = box.querySelector('.mtprog');
  const beats = [0, 0, 0];
  let idx = 0;
  const step = () => {
    if (token !== multiToken) return;
    const t0 = performance.now();
    while (idx < list.length && performance.now() - t0 < 40) {
      const m = list[idx];
      const r1 = rank1(m.k, cap, 0, undefined, !!m.s);
      const cdCfg = { key: m.k, ivs: r1.ivs, level: r1.level, shadow: !!m.s, timing: 'optimal', cap, ideal: true,
        bluff: metaBluff, fast: m.f || movePool(m.k).fasts[0], charged: [m.c1, m.c2].filter(Boolean) };
      const cells = [0, 1, 2].map(sh => {
        let worst = null;   // あいてが最も得をするわざ構成を選ぶ＝候補にとって最も厳しい結果
        for (const pol of foePols) {
          const res = PvpEngine.simulate(D, { ...cdCfg, shields: sh }, foeCfg(pol, sh), SIMOPT);
          const sc = scoreOf(res, 1);
          if (!worst || sc > worst.sc) worst = { sc, res, pol };
        }
        const r = worst.res, w = r.winner, p = worst.pol;
        return { w, sc: scoreOf(r, 0), pct: noWin(w) ? 0 : Math.round(r.final[w].hp / r.final[w].hpMax * 100),
          // タップしたときに1対1へ渡す「あいての構成」
          mv: { fast: p.fast, c1: p.throw || (p.charged && p.charged[0]), c2: (p.charged && p.charged[1]) || null } };
      });
      const tds = rowsEl[idx] ? rowsEl[idx].querySelectorAll('td') : null;
      cells.forEach((c, j) => {
        if (c.w === 0) beats[j]++;
        if (!tds) return;
        tds[j + 1].className = noWin(c.w) ? 'd' : c.w === 0 ? 'w' : 'l';
        tds[j + 1].innerHTML = cellHtml(c);
      });
      // 全ポケモンのときは並び順の番号に意味が無いので付けず、代わりに使ったわざを添える
      // 「全ポケモン」には、そのリーグに収まる個体が存在しないポケモン(交換できない幻など)も
      // 混ざる。理想個体＝上限超えのCPで計算されるので、行にも必ず警告を出す
      const cnOver = overCapTag(cdCfg);
      CV.results.push({ idx, m, cells,
        name: all
          ? `${shMark(m.n)}${cnOver}<small class="cnmv">${D.moves[m.f] ? D.moves[m.f].n : ''}${m.c1 && D.moves[m.c1] ? ' / ' + D.moves[m.c1].n : ''}</small>`
          : `${idx + 1}. ${shMark(m.n)}${cnOver}`,
        sc: (cells[0].sc + cells[1].sc + cells[2].sc) / 3,
        nWin: cells.filter(c => c.w === 0).length,
        nLose: cells.filter(c => c.w === 1).length });
      idx++;
    }
    if (idx < list.length) {
      prog.textContent = `計算中 ${idx}/${list.length}`;
      setTimeout(step, 0);
    } else {
      prog.innerHTML = `勝てる候補 🛡0-0 <b>${beats[0]}匹</b> / 🛡1-1 <b>${beats[1]}匹</b> / 🛡2-2 <b>${beats[2]}匹</b>`;
      bindCtl(box, 'counter');
      applyView(box, 'counter');
    }
  };
  step();
}

// ---- パーティ診断の図(環境を1匹1マスで並べたグリッド・3匹の働き) ----
const ptWinColor = p => p >= 0.5 ? 'var(--win)' : p >= 0.25 ? 'var(--gold)' : 'var(--lose)';
// 色は3段階だけにする(2026-08-13変更)。旧版は 楽勝/有利/綱渡り/穴 の4段階だったが、
// 「楽勝」と「有利」は緑どうしで見分けが付かないうえ、どちらも次の手が変わらない。
// 手を打つかどうかで分かれるのは「勝てる／1匹しか勝てない／勝てない」の3つ
const ptTier = (k, n) => k === 0 ? 'hole' : k < Math.min(2, n) ? 'n1' : 'safe';
const ptTierColor = t => t === 'hole' ? 'var(--lose)' : t === 'n1' ? 'var(--gold)' : 'var(--win)';
const PT_TIERS = ['safe', 'n1', 'hole'];
// 1匹だけのパーティでは「2匹勝ち」が成り立たないので、そのときだけ「勝てる」に戻す
const ptTierLabel = (t, n) => t === 'hole' ? '穴' : t === 'n1' ? '1匹頼み'
  : n > 1 ? '2匹勝ち' : '勝てる';
const ptTierDesc = (t, n) => t === 'hole' ? (n > 1 ? `${n}匹とも勝てない` : '勝てない')
  : t === 'n1' ? '1匹しか勝てない'
  : n <= 1 ? '勝てる' : n === 2 ? '2匹とも勝てる' : '2匹以上が勝てる';
// 環境の1匹を1マスで表す。
// 旧版は50マスを10列で折り返して並べていたが、「左上ほどよく当たる」という
// 読み方の説明が無いと図の意味がまったく通じなかった(タダシさん指摘・2026-08-13)。
// そこで **順位のグループごとに1本の帯** にした。左から右へ読むだけなので折り返しの説明が要らず、
// よく当たるグループほどマスを大きくしてあるので、重みも形で分かる
function ptGridHtml(res, n) {
  const N = res.length;
  const cell = (r, g) => `<i class="ptgc ${g}" style="background:${ptTierColor(ptTier(r.nWin, n))}"` +
    ` title="${r.idx + 1}位 ${r.m.n}／${ptTierLabel(ptTier(r.nWin, n), n)}` +
    `（${ptTierDesc(ptTier(r.nWin, n), n)}）"></i>`;
  // マスの大きさは g1 > g2 > g3。よく当たるグループほど大きいので、重みが形でも分かる
  const rows = [[0, 10, 'g1'], [10, 25, 'g2'], [25, N, 'g3']]
    .map(([a, b, g]) => [Math.min(a, N), Math.min(b, N), g])
    .filter(([a, b]) => b > a)
    .map(([a, b, g]) => `<div class="ptgrow">` +
      `<span class="ptglb" title="採用率が${a + 1}〜${b}番目のポケモン">${a + 1}-${b}位</span>` +
      `<span class="ptgline">${res.slice(a, b).map(r => cell(r, g)).join('')}</span></div>`).join('');
  const legend = PT_TIERS.map(t => {
    const cnt = res.filter(r => ptTier(r.nWin, n) === t).length;
    if (!cnt && t !== 'hole') return '';   // 穴だけは0でも出す(「穴なし」が分かるように)
    const lbl = ptTierLabel(t, n), desc = ptTierDesc(t, n);
    return `<button data-flt="${t}" aria-pressed="false"` +
      ` title="${desc}相手が${cnt}匹（タップで表を絞り込み）">` +
      `<i style="background:${ptTierColor(t)}"></i><span class="ptglbl">${lbl}</span>` +
      // 1匹だけのパーティは「勝てる／勝てる」と同じ言葉が並ぶので、そのときは添え書きを出さない
      `<b>${cnt}</b>${desc === lbl ? '' : `<small>${desc}</small>`}</button>`;
  }).join('');
  // 並び順は「左から採用率の高い順」。これを書かないと、マスが何の順に並んでいるのか分からない
  // (タダシさん指摘・2026-08-13。「よく当たる順」だけでは左右の並びの話だと伝わらなかった)
  // 見出しは「相性」ではなく「穴チェック」(2026-08-13タダシさん選択)。
  // この図の目的は"穴がないかの点検"なので、ページのタイトル・凡例の「穴」と語彙をそろえる
  return `<div class="ptcard" data-sec="hole" aria-expanded="${!!PTSEC.hole}">` +
    ptSecHead('hole', '🎯', '穴チェック') + `<div class="ptcbody">` +
    `<div class="ptgsub">環境<b>${N}匹</b>を<b>左から採用率の高い順</b>に（1マス＝1匹）</div>` +
    `<div class="ptchart"><div class="ptgwrap">${rows}</div>` +
    `<div class="ptglegend">${legend}</div></div></div></div>`;
}
// ---- 役割の判定(🛡が残る序盤 / 🛡が切れた終盤 の2つの場面) ----
// シールドはSPアタックしか防げないので、この2つの場面で得意なポケモンがはっきり分かれる。
// 環境100匹での実測: 高威力のSPを持つほど終盤型(相関-0.68)、安いSPを撃てるほど序盤型(-0.49)、
// ノーマルアタックが強いほど序盤型(+0.46。シールドがあっても素通りするため)
//
// 指標は **勝ち数そのもの**(2026-08-13にタダシさん指示で変更)。
// 以前は「環境50匹の中でのパーセンタイル(平均収支の順位)」だったが、
// **説明しないと分からない＝理解する努力が要る時点でダメ**という判断。
// 勝ち数なら「50匹中◯勝」とそのまま読めて、真ん中の線がそのまま「半分」になる
const PTR = { sig: '', ops: null };
const ptrSig = () => `${cap}|${cup ? cup.slug : ''}|${metaBluff}|${SIMOPT.buffMode}`;
// その場面での相手側の設定(環境リストの標準構成。表のマスと同じ前提でそろえる)
const ptRoleOps = (list, sh) => list.map(m => {
  const r1 = rank1(m.k, cap, 0, undefined, !!m.s);
  return { key: m.k, ivs: r1.ivs, level: r1.level, shadow: !!m.s, timing: 'optimal', cap,
    bluff: metaBluff, shields: sh, fast: m.f || movePool(m.k).fasts[0],
    charged: [m.c1, m.c2].filter(Boolean) };
});
// 🛡2-2(序盤)と🛡0-0(終盤)の相手セット。リーグごとに1回だけ作って使い回す
function ptRoleSets(list) {
  const sig = ptrSig();
  if (PTR.sig !== sig || !PTR.ops) { PTR.sig = sig; PTR.ops = [ptRoleOps(list, 2), ptRoleOps(list, 0)]; }
  return PTR.ops;
}
// その場面での勝ち数(50匹中)。3匹ぶんでも300戦＝数ミリ秒なので、区切らずその場で計算できる
const ptRoleWins = (me, ops, sh) =>
  ops.reduce((a, op) => a + (PvpEngine.simulate(D, { ...me, shields: sh }, op, SIMOPT).winner === 0 ? 1 : 0), 0);
// 役割の名前。色は状態の3色(赤・黄・緑)とぶつからないよう、水色と紫を使う
const PT_ROLES = {
  // 万能は水色と紫の中間の青。緑にすると相性の図の「2匹勝ち」と紛れる
  all:   { t: '万能',   c: '150,180,255' },
  early: { t: '序盤型', c: '67,224,255' },
  late:  { t: '終盤型', c: '176,108,255' },
  weak:  { t: '苦戦',   c: '139,150,194' },
};
// 半分(50匹中25勝)を超えているかで決める。**メーターの真ん中の線がそのまま基準**なので、
// バッジと横棒が必ず一致し、「なぜこの役割なのか」を figure の中で確かめられる
const ptRoleOf = (w2, w0, n) => {
  const half = n / 2;
  return w2 >= half ? (w0 >= half ? 'all' : 'early') : (w0 >= half ? 'late' : 'weak');
};
// ---- パーティの「型」(2026-09-07実装・2026-08-18にタダシさんが伝えてくれた考え方) ----
// 3匹の役割の並びを A・B・C で見る。**どの型が正解ということはない**(恒久ルール:
// 分析は「こうすべき」ではなく「いまこうなっている」を出す)。狙って組めているかの目安
const PT_FORMS = {
  ABC: { d: '3匹とも役割がちがう<b>バランス型</b>' },
  ABB: { d: '<b>裏の2匹の役割がそろう</b>形。初手で場を作り、裏の2匹で押し切る' },
  ABA: { d: '<b>初手と3匹目の役割が同じ</b>形。同じ役割を2回通す' },
  AAB: { d: '<b>初手と2匹目の役割が同じ</b>形' },
  AAA: { d: '<b>3匹とも同じ役割</b>。得意な場面がそろう' },
};
function ptFormOf(pos) {
  if (!pos || pos.length < 3 || pos.some(p => !p)) return null;
  const [a, b, c] = pos.map(p => p.r);
  if (a === b && b === c) return 'AAA';
  if (b === c) return 'ABB';
  if (a === c) return 'ABA';
  if (a === b) return 'AAB';
  return 'ABC';
}
const ptRoleChip = r => `<span class="ptwrole r-${r}" style="--rc:${PT_ROLES[r].c}">${PT_ROLES[r].t}</span>`;
const ptDistOk = () => !!PTR.ops && PTR.sig === ptrSig();
// 入れ替え候補1匹の役割(相手セットができていないときは null)
function ptCandRole(key, shadow, pol, n) {
  if (!ptDistOk()) return null;
  const me = { ...ptBase({ key, ivMode: 'auto', shadow, maxLv: 51 }), ...pol,
    timing: 'optimal', bluff: metaBluff };
  const w2 = ptRoleWins(me, PTR.ops[0], 2), w0 = ptRoleWins(me, PTR.ops[1], 0);
  return { w2, w0, r: ptRoleOf(w2, w0, n) };
}
// 図で分かることを一言にする(数字を並べるより状況を言い切るほうが頭に入る)
// 環境のどのポケモンに苦しんでいるかを、タイプではなく名前で出す。
// 「じめんが苦手」と分かっても次の手は決まらないが、「この4匹に勝てない」なら
// そのまま入れ替え候補につながる（穴が無いときは、勝てるのが1匹だけ＝1匹頼みの対面を出す）
function ptDiagHtml(res, names, n) {
  const N = res.length;
  const holes = res.filter(r => r.nWin === 0);
  const thin = res.filter(r => r.nWin === 1);
  const pct = v => Math.round(v / N * 100);
  // よく当たる相手かどうかで優先度が変わる。平均順位で見ると
  // 「1位に勝てないのに下位が多いから軽い」と逆の判定になるので、上位10位に何匹いるかで見る
  const topHoles = holes.filter(r => r.idx < 10).length;
  let lead = '', detail = '', next = '', flt = '', list = [], ttl = '', tier = '';
  if (holes.length) {
    list = holes; flt = 'hole'; ttl = '勝てない相手'; tier = 'hole';
    const top = holes.slice(0, 3).map(r => `${shMark(r.m.n)}(${r.idx + 1}位)`).join('・');
    lead = `環境の<b>${holes.length}匹</b>（${pct(holes.length)}%）には、<b>${n}匹とも勝てません</b>。`;
    detail = `とくに <b>${top}</b>${holes.length > 3 ? ' など' : ''}。` +
      (topHoles ? `よく当たる<b>上位10位に${topHoles}匹</b>いるので、優先して埋めたいところです。`
                : '上位の常連は避けられているので、深刻度は高くありません。');
  } else if (thin.length) {
    list = thin; flt = 'n1'; ttl = '1匹頼みの相手'; tier = 'n1';
    // その1匹頼みをだれが支えているか＝失うと崩れる1匹
    const rely = names.map((nm, j) => ({ nm, cnt: thin.filter(r => r.cells[j].w === 0).length }))
      .sort((a, b) => b.cnt - a.cnt)[0];
    lead = `<b>穴はありません</b>。ただし環境の<b>${thin.length}匹</b>（${pct(thin.length)}%）は` +
      `「勝てるのが1匹だけ」の<b>1匹頼み</b>です。`;
    detail = rely && rely.cnt ? `そのうち<b>${rely.cnt}匹</b>は <b>${shMark(rely.nm)}</b> に頼りきりなので、` +
      `この1匹を先に失うと苦しくなります。` : '';
  } else {
    lead = `どの相手にも<b>2匹以上</b>が勝てます。かなり安定した並びです。`;
  }
  // 次の一手。抜いても穴が増えない子(＝他の子で代われる)があれば、そこが替え時
  const dup = names.map((nm, j) => ({ nm,
    only: res.filter(r => r.nWin === 1 && r.cells[j].w === 0).length })).filter(d => !d.only);
  if (n > 1 && dup.length) next = `→ <b>${shMark(dup[0].nm)}</b> は他の${n - 1}匹で代われます。` +
    `下の<b>入れ替え候補</b>で、ここを替えると幅が広がりそうです。`;
  else if (holes.length) next = `→ 下の<b>入れ替え候補</b>で、この穴を埋められるポケモンを探せます。`;
  else next = `→ 下の<b>入れ替え候補</b>で、どの枠を替えるといちばん良くなるか比べられます。`;
  const MAX = 10;
  // 外枠と見出しの色は「穴」を基準にした深刻度で決める(2026-08-13変更)。
  // 旧版は「穴も1匹頼みも無い」を緑にしていたが、環境上位30匹から選んだ20通りのパーティで
  // 1匹頼みは10〜24匹・0匹は1つも無く、**緑が事実上出ない**基準だった(タダシさん指摘)。
  // 判定は診断文の深刻度ルールとそろえる: 赤=よく当たる上位10位に穴 / 黄=穴はあるが下位だけ / 緑=穴なし
  const cls = !holes.length ? ' ok' : topHoles ? ' bad' : ' warn';
  // ⚠リストの枠だけは「そこに並んでいるものの色」で固定する(穴=赤 / 1匹頼み=黄)。
  // 相性の図の凡例と同じ色にして、どの区分の話か迷わないようにする
  return `<div class="ptdiag${cls}" data-sec="diag" aria-expanded="${!!PTSEC.diag}">` +
    ptSecHead('diag', '📋', '診断') + `<div class="ptcbody">` +
    `<p class="ptdtext">${lead}${detail}</p>` +
    (list.length ? `<button class="ptwhead t-${tier}" data-flt="${flt}" aria-pressed="false"` +
      ` title="タップで表をこの相手だけに絞り込みます">⚠ ${ttl} <b>${list.length}匹</b>` +
      `<small>環境での順位つき・タップで絞り込み</small></button>` +
      `<div class="ptwchips t-${tier}">` +
      list.slice(0, MAX).map(r => `<span class="ptwchip"><em>${r.idx + 1}</em>${shMark(r.m.n)}</span>`).join('') +
      (list.length > MAX ? `<span class="ptwmore">ほか${list.length - MAX}匹</span>` : '') + '</div>' : '') +
    `<p class="ptdnext">${next}</p></div></div>`;
}
// 3匹それぞれの働きを「1行1匹」で出す(2026-08-13にタダシさん指示で散布図から作り直し)。
// 旧版は左に4象限の散布図・右に勝ち数のバーを置いていたが、
// ①点が番号だけなので誰か分からず左右を往復させられる ②軸の説明が図の外にある
// ③3匹しかないのに2次元を辿らせる、という3点で「ぱっと見」に届いていなかった。
// 役割を**言葉のバッジ**で出せば軸の説明が要らず、視線も上から下の一方向で済む。
// pos = 場面ごとの勝ち数([{w2,w0,r}])
function ptWorkHtml(res, names, pos) {
  if (!names.length) return '';
  const N = res.length;
  const rows = names.map((nm, j) => {
    // その相手に勝てるのがこの1匹だけ ＝ このポケモンを抜くと、そこがそのまま穴になる
    const only = res.filter(r => r.nWin === 1 && r.cells[j].w === 0).length;
    const p = pos && pos[j];
    // 横棒は勝ち数そのもの(50匹中◯勝)。**真ん中の線がちょうど半分**になるので、
    // 「線より右＝半分以上に勝てる」とだけ読めばよく、役割バッジの根拠もその場で確かめられる。
    // 数字は「25」ではなく「25/50」と書く。序盤と終盤は**同じ50匹と別々に戦った結果**なので
    // 2本の合計は50にならない。数字だけだと「内訳なのに50を超える?」と誤読される(タダシさん指摘・2026-08-13)
    const bar = (lbl, w, cls) => `<span class="ptwb ${cls}"><em>${lbl}</em>` +
      `<i><b style="width:${Math.max(3, Math.round(w / N * 100))}%"></b></i><u>${w}<small>/${N}</small></u></span>`;
    // 行のラベルは「🛡2-2」「🛡0-0」だけにする(2026-08-13タダシさん指示)。
    // 序盤/終盤との対応は、下の役割の基準（🛡2-2だけ＝序盤型…）が示すので重ねて書かない
    return `<button class="ptwk${p ? ' r-' + p.r : ''}" data-flt="only${j}" aria-pressed="false"` +
      (p ? ` style="--rc:${PT_ROLES[p.r].c}"` : '') +
      ` title="${nm}` +
      (p ? `／序盤(おたがい🛡2枚)は${N}匹中${p.w2}勝・終盤(おたがい🛡0枚)は${p.w0}勝` : '') +
      `。抜くと穴が${only}匹ふえます（この${only}匹に勝てるのはこのポケモンだけ）。タップで表を絞り込み">` +
      `<span class="ptwnm"><span class="pcolnum">${j + 1}</span>${shMark(nm)}</span>` +
      (p ? ptRoleChip(p.r) : `<span class="ptwrole wait">…</span>`) +
      `<span class="ptwbars">${p ? bar('🛡2-2', p.w2, 'e') + bar('🛡0-0', p.w0, 'l') : ''}</span>` +
      // 「代役なし6」は何の数か分からなかった(タダシさん指摘・2026-08-13)ので、
      // **抜いたらどうなるか**をそのまま書く。0匹なら入れ替えても穴は増えない
      (only ? `<span class="ptwsub">穴<b>+${only}</b></span>`
            : `<span class="ptwsub dup">増えない</span>`) +
      `</button>`;
  }).join('');
  // 入れ替え候補を「型」で探せるようにする。
  // **足りない型のときだけ出す作りにはしない**(2026-08-13タダシさん指示)。
  // それだと「揃えるべき」という勧めになるが、GBLに正解の型は無い。
  // 終盤型で揃える・序盤型で揃えるのも立派な戦術なので、**両方いつでも選べる**ようにして
  // どちらへ寄せるかは使う人が決める
  // 一言(「序盤に強いのが3匹…」)は廃止(2026-08-13タダシさん判断)。
  // 3行しかないので、すぐ下の役割バッジを数えれば分かる＝言い換えているだけだった
  let find = '';
  if (pos && names.length > 1)
    find = `<div class="ptwfindwrap">` + ['early', 'late'].map(w =>
      `<button class="ptwfind" data-want="${w}"` +
      ` title="${PT_ROLES[w].t}のポケモンを優先して並べた入れ替え候補を出します">` +
      `🔧 ${PT_ROLES[w].t}を探す</button>`).join('') + `</div>`;
  // 列の見出し。**シールドあり/なしという軸が伝わって初めて役割の話が通じる**ので、
  // 小さい注記ではなく、横棒の真上に列見出しとして出す(タダシさん指摘・2026-08-13)
  // 「勝ち数の内訳」は誤り(2026-08-13タダシさん指摘で変更)。"内訳"だと2本の合計が50になると
  // 読めるが、実際は**同じ50匹と場面ごとに別々に戦った結果**。「場面ごとの勝ち数」と書く
  const head = `<div class="ptwk cap"><span></span><span></span>` +
    `<span class="ptwcap">場面ごとの勝ち数<small>それぞれ環境${N}匹と対戦</small></span><span></span></div>` +
    `<div class="ptwk head"><span class="ptwnm">ポケモン</span><span class="ptwrole hd">役割</span>` +
    `<span class="ptwbars"><span class="ptwb e"><em><b>🛡2-2</b></em></span>` +
    `<span class="ptwb l"><em><b>🛡0-0</b></em></span></span>` +
    `<span class="ptwsub">抜くと</span></div>`;
  return `<div class="ptcard" data-sec="work" aria-expanded="${!!PTSEC.work}">` +
    ptSecHead('work', '⚔️', '得意な場面') + `<div class="ptcbody">` +
    (ptFormOf(pos) ? `<div class="ptform"><b>${ptFormOf(pos)}</b><span>${PT_FORMS[ptFormOf(pos)].d}</span></div>
      <p class="ptformx expl">3匹の<b>役割の並び</b>を見たものです。たとえば<b>ABB</b>は
      初手で場を作って交代し、役割のそろった裏の2匹で押し切る形。
      <b>どの型が正解ということはありません</b>——狙ったとおりに組めているかの目安です。</p>` : '') +
    `<div class="ptgsub"><b class="e">シールドが残っている序盤</b>と<b class="l">切れた終盤</b>で` +
    // 枚数は列見出しの「🛡2-2 / 🛡0-0」が示すので、ここには**役割の基準**を書く
    // (2026-08-13タダシさん指示。何勝以上でどの型になるかが分かれば、あとは表を読むだけで済む)
    `得意なポケモンが分かれます<small><b>${N / 2}勝以上</b>で得意：` +
    `両方${ptRoleChip('all')}／<b class="e">🛡2-2</b>だけ${ptRoleChip('early')}／` +
    `<b class="l">🛡0-0</b>だけ${ptRoleChip('late')}／どちらも未満${ptRoleChip('weak')}</small></div>` +
    (pos ? head : '') + rows + find + '</div></div>';
}

// ---- パーティ3匹の穴チェック ----
// PT[i] = ★登録リストと同じ形({key, ivMode, mIvs, mLevel, fast, c1, c2, shadow, maxLv})
const PT = [null, null, null];
let ptShield = 2;   // 既定は2枚(実戦で最も多い前提)
const PT_KEY = 'gbl_party';
try { const v = JSON.parse(localStorage.getItem(PT_KEY)); if (Array.isArray(v)) v.forEach((m, i) => { if (i < 3) PT[i] = m; }); } catch (e) {}
const savePt = () => { try { localStorage.setItem(PT_KEY, JSON.stringify(PT)); } catch (e) {} };
const ptName = m => m ? (m.shadow ? 'シャドウ' : '') + D.pokemon[m.key].n : '';

// 3枠の入力欄を作る(検索・★登録リストからの呼び出し・シャドウ切替・クリア)
// パーティ診断とロケット団戦の連戦で同じ3枠(PT)を共有するので、置き場所(box)を受け取る
// withMoves=true の枠(模擬戦)にだけ、じぶんのわざを選ぶ欄を出す
// ポケモン名の検索候補。「メガ」のように該当が多い語でも埋もれないよう、
// 前方一致(名前の先頭が一致)を先に並べ、件数の上限も広めに取る(一覧はスクロールできる)。
// 上限100は「メガ」の該当数(2026-08時点で56)が今後増えても当分あふれない余裕を見た値
const SEARCH_MAX = 100;
function searchPk(q, ok) {
  const hit = [], sub = [];
  for (const k of KEYS_ALL) {
    if (ok && !ok(k)) continue;
    const n = D.pokemon[k].n;
    const i = n.indexOf(q);
    if (i === 0) hit.push(k);
    else if (i > 0) sub.push(k);
    // ⚠ 合計で打ち切ると、**図鑑順で後ろの前方一致が拾われない**(実測: 「イ」は27件中8件だった)。
    // 前方一致だけで上限に達したときに打ち切る(2026-09-05)
    if (hit.length >= SEARCH_MAX) break;
  }
  return hit.concat(sub).slice(0, SEARCH_MAX);
}
// mvStore = わざ欄の置き場所。'rbm'=ロケット団の模擬戦(RBM) / 'gbm'=GBL模擬戦(GBM) /
// 'pt'=パーティ診断(PTに直接持つ) / 無し=わざ欄なし
function buildPartySlots(box, mvStore) {
  if (!box) return;
  const withMoves = !!mvStore, isRk = mvStore === 'rbm', isMock = mvStore === 'gbm';
  box.innerHTML = [0, 1, 2].map(i => `<div class="pslot mine${withMoves ? ' hasmv' : ''}" data-i="${i}" data-mv="${mvStore || ''}">
    <div class="phd"><span class="pnum">${i + 1}匹目</span>${isRk && i === 0
      ? `<button class="plead" aria-pressed="${RK.leadSwap}" title="バトル開始と同時に2匹目か3匹目へ交代します(あいては4.5秒硬直・打ちかけの1発は交代先に入ります)">${SWAPMK}開幕交代</button>` : ''}
      <button class="pshadow" aria-label="シャドウ" title="シャドウ（攻撃1.2倍・防御5/6）としてシミュレートする"><i class="shadowmark"></i></button>
      <button class="pstar" title="★登録リストから選ぶ（自分の個体値・わざで診断できます）">★</button>
      <button class="pclr" title="この枠を空にする">×</button></div>
    <div class="sugg"><input type="text" placeholder="ポケモン名" autocomplete="off"><div class="sugg-list"></div></div>
    <div class="popwin pstarwin" style="display:none"></div>
    <div class="pmeta"></div>
    ${withMoves ? '<div class="pmv"></div>' : ''}
  </div>`).join('');
  box.querySelectorAll('.pslot').forEach(el => {
    const i = +el.dataset.i;
    const inp = el.querySelector('input'), list = el.querySelector('.sugg-list');
    inp.addEventListener('compositionend', () => {
      const v = toKata(inp.value);
      if (v !== inp.value) inp.value = v;
      inp.dispatchEvent(new Event('input'));
    });
    inp.addEventListener('input', e => {
      if (!e.isComposing) {
        const v = toKata(inp.value);
        if (v !== inp.value) inp.value = v;
      }
      const q = toKata(inp.value.trim());
      if (!q) { list.style.display = 'none'; return; }
      const hits = searchPk(q);
      if (!hits.length) { list.style.display = 'none'; return; }
      list.innerHTML = hits.map(k => suggRow(k, ngOf(k, partyNg(PT, k, i)))).join('');
      list.style.display = 'block';
      list.querySelectorAll('div[data-k]').forEach(d => d.onclick = () => {
        list.style.display = 'none';
        PT[i] = { key: d.dataset.k, ivMode: 'auto', shadow: false, maxLv: 51 };
        savePt(); syncPartySlot(i); run();
      });
    });
    document.addEventListener('click', e => { if (!el.contains(e.target)) list.style.display = 'none'; });
    // 模擬戦: おすすめタブ(高火力/高火力＋安定)が押されていたら、入力欄タップで対策トップ5を出す
    if (isRk) ['focus', 'click'].forEach(ev => inp.addEventListener(ev, () => {
      if (list.style.display !== 'block') rkShowSugg(i, el);
    }));
    el.querySelector('.pshadow').onclick = () => {
      if (!PT[i]) return;
      PT[i].shadow = !PT[i].shadow;
      savePt(); syncPartySlot(i); run();
    };
    el.querySelector('.pclr').onclick = () => { PT[i] = null; savePt(); syncPartySlot(i); run(); };
    const pl = el.querySelector('.plead');
    if (pl) pl.onclick = () => {
      // 開幕交代の状態はロケット団(RK)とGBL模擬戦(MK)で別に持つ(画面ごとに独立した設定)
      if (isMock) { MK.leadSwap = !MK.leadSwap; pl.setAttribute('aria-pressed', MK.leadSwap); }
      else { RK.leadSwap = !RK.leadSwap; pl.setAttribute('aria-pressed', RK.leadSwap); }
      run();   // バトルの署名が変わるので、スタート待ちから仕切り直しになる
    };
    el.querySelector('.pstar').onclick = () => {
      const win = el.querySelector('.pstarwin');
      const open = win.style.display === 'none';
      const saved = loadMyPk();
      win.innerHTML = saved.length
        ? '<div class="popttl">★登録リストから選ぶ</div>' + saved.map((m, k) => {
            const p = D.pokemon[m.key];
            if (!p) return '';
            const iv = m.ivMode === 'manual' && Array.isArray(m.mIvs) ? `<i>${m.mIvs.join('/')} PL${m.mLevel}</i>` : '<i>理想個体値</i>';
            const ng = ngOf(m.key, partyNg(PT, m.key, i));
            return `<div class="mypkrow${ng ? ' dup' : ''}"${ng ? '' : ` data-k="${k}"`}>` +
              `<span>${m.shadow ? SHADOWMK : ''}${p.n}${iv}</span>${ng ? `<i class="dupn">${ng}</i>` : ''}</div>`;
          }).join('')
        : '<div class="mypkempty">まだ登録がありません。1対1シミュでポケモンを選び「★登録」を押すとここに追加されます</div>';
      win.querySelectorAll('.mypkrow[data-k]').forEach(row => row.onclick = () => {
        PT[i] = { ...loadMyPk()[+row.dataset.k] };
        win.style.display = 'none';
        savePt(); syncPartySlot(i); run();
      });
      win.style.display = open ? 'block' : 'none';
      el.querySelector('.pstar').setAttribute('aria-pressed', open);
    };
    syncPartySlot(i);
  });
}
// 枠の表示(名前・タイプ・個体値・わざ)を現在の設定に合わせる(同じ枠が複数の画面にあるので全部そろえる)
function syncPartySlot(i) {
  document.querySelectorAll(`.pslot.mine[data-i="${i}"]`).forEach(el => {
    const m = PT[i];
    el.querySelector('.pshadow').setAttribute('aria-pressed', !!(m && m.shadow));
    el.querySelector('input').value = m ? ptName(m) : '';
    const meta = el.querySelector('.pmeta');
    const mvbox = el.querySelector('.pmv');
    if (mvbox) mvbox.innerHTML = '';
    if (!m) { meta.innerHTML = '<span class="pempty">未選択</span>'; return; }
    const p = D.pokemon[m.key];
    const isPt = el.dataset.mv === 'pt';
    // そのリーグに収まる個体が存在しないポケモン(交換できない幻など)は、理想個体でCP上限を超える。
    // 枠にも必ず警告を出す(この枠はパーティ診断・GBL模擬戦・ロケット団模擬戦で共通)
    // ロケット団戦(plusOn が偽)にCP上限は無いので、ふつうのポケモンの手入力PL50にも「⚠リーグ上限超え」を出さない(2026-10-31の点検で発見・計算は元から cap 0)
    const pb = ptBase(m, plusOn() ? cap : 0);
    const over = overCapTag(pb);
    // PLは入力した値ではなく実際に戦うPL(plUsed)。メガ・ゲンシは上限に収まるPLまで下がるので、1対1の表示(ivline)とそろえる(2026-10-31の点検)
    const iv = (m.ivMode === 'manual' && Array.isArray(m.mIvs) ? `個体値${m.mIvs.join('/')} PL${PvpEngine.buildStats(D, pb).plUsed}` : '理想個体値') + over;
    const mv = m.fast ? `${D.moves[m.fast].n}${m.c1 ? ' / ' + D.moves[m.c1].n : ''}${m.c2 ? ' / ' + D.moves[m.c2].n : ''}` : 'わざは対面ごとに自動';
    // わざを自分で選べる枠(模擬戦)では、わざは下の欄に出るので文字では書かない。
    // 個体値・PLの文字も出さない(⚙詳細にある。ﾏﾆｭｱﾙ入力中だけ小さく出して分かるようにする)
    meta.innerHTML = mvbox
      ? `${typeIcons(p, 15)}${m.ivMode === 'manual' && m.mIvs ? `<span class="pt2">${iv}</span>` : ''}` +
        (m.ivMode === 'manual' && m.mIvs ? '' : (over ? `<span class="pt2">理想個体値${over}</span>` : ''))
      : `${typeIcons(p, 15)}<span class="pt2">${iv}</span><span class="pt2">${mv}</span>`;
    // ＋わざを持つメガだけ「メガLv」(追加SPアタックの威力倍率・既定Lv4)を出す
    if (hasPlus(m.key)) {
      meta.insertAdjacentHTML('beforeend', mlvSegHtml(megaLvOf(m)));
      meta.querySelectorAll('.mlvseg button').forEach(b => b.onclick = () => {
        PT[i].megaLv = +b.dataset.lv; savePt(); syncPartySlot(i); run();
      });
    }
    if (!mvbox) return;
    const isGbm = el.dataset.mv === 'gbm';   // GBL模擬戦のわざ置き場(GBM)
    const cur = isPt ? ptMvOf(i) : isGbm ? gbmOf(i) : rbmOf(i);
    const auto = isPt && ptAuto;   // パーティ診断のオート中はこちらで選ぶので触らせない
    const { fasts, chargeds } = movePool(m.key);
    // おぼえるわざ＋その他のわざ＋自由設定（1対1シミュの欄と同じ並びにそろえる）
    const opts = (list, sel) => mvOptions(list, list === fasts, sel);
    // ノーマルの「おまかせ」はロケット団の模擬戦だけ(GBL模擬戦は必ず具体的なわざで戦う)
    const rkAuto = !isPt && !isGbm;
    mvbox.innerHTML = `
      <select class="mvF"${auto ? ' disabled' : ''} title="ノーマルアタック${rkAuto ? '（おまかせにすると効率のよい構成を自動で選びます）' : ''}">
        ${rkAuto ? `<option value="auto"${cur.fast === 'auto' ? ' selected' : ''}>おまかせ</option>` : ''}${opts(fasts, cur.fast)}</select>
      ${chargeds.length ? `<select class="mvC1"${auto ? ' disabled' : ''} title="SPアタック1">${opts(chargeds, cur.c1)}</select>
      <div class="c2row"><select class="mvC2"${auto ? ' disabled' : ''} title="SPアタック2（2本目を開放していないなら「ー」）">
        <option value=""${!cur.c2 ? ' selected' : ''}>ー</option>${opts(chargeds, cur.c2)}</select>${
        cur.c2 && !auto ? '<button class="c2clear" title="SPアタック2を外す（1本に戻す）">×</button>' : ''}</div>${plusNoteHtml(m.key)}`
        : '<span class="pt2">SPアタックなし</span>'}`;
    // ×でSPアタック2を外す(1対1シミュと同じ操作を全画面にそろえる・2026-08-13タダシさん指示)
    const c2x = mvbox.querySelector('.c2clear');
    if (c2x) c2x.onclick = () => {
      if (isPt) { PT[i].c2 = ''; savePt(); }
      else if (isGbm) { gbmOf(i).c2 = ''; saveGbm(); }
      else { rbmOf(i).c2 = ''; saveRbm(); }
      syncPartySlot(i); run();
    };
    mvbox.querySelectorAll('select').forEach(sel => sel.onchange = () => {
      const c = isPt ? { fast: PT[i].fast, c1: PT[i].c1, c2: PT[i].c2 } : isGbm ? gbmOf(i) : rbmOf(i);
      const isF = sel.classList.contains('mvF');
      // いちばん下の「＋ 自由設定」= 性能を自分で決めたわざを作る
      if (sel.value === CUST_PICK) {
        const prev = isF ? c.fast : sel.classList.contains('mvC1') ? c.c1 : c.c2;
        pickCustom(sel, isF, prev, id => {
          if (isF) c.fast = id; else if (sel.classList.contains('mvC1')) c.c1 = id; else c.c2 = id;
          if (isPt) { PT[i].fast = c.fast; PT[i].c1 = c.c1; PT[i].c2 = c.c2 || ''; savePt(); }
          else if (isGbm) saveGbm(); else saveRbm();
          syncPartySlot(i); run();
        });
        return;
      }
      if (isF) c.fast = sel.value;
      else if (sel.classList.contains('mvC1')) c.c1 = sel.value;
      else c.c2 = sel.value;
      if (c.c2 && c.c2 === c.c1) c.c2 = '';   // 同じわざを2本持っても意味がない
      if (isPt) {
        // 選び直したぶんだけ差し替え、空いている欄は今表示している構成で埋める(全部そろって初めて計算できる)
        const now = ptMvOf(i);
        PT[i].fast = c.fast || now.fast; PT[i].c1 = c.c1 || now.c1;
        PT[i].c2 = c.c2 != null ? c.c2 : (now.c2 || '');   // ''=明示的に外した は保つ
        savePt();
      } else if (isGbm) saveGbm(); else saveRbm();
      syncPartySlot(i); run();
    });
  });
}
// ---- パーティ診断のわざ ----
// オート = 環境上位にいちばん多く勝てる構成を1つ選んで固定する（対面ごとに選び直さない）。
// 手動 = 枠のわざ欄で選んだ構成でそのまま計算する。どちらも「画面に出ているわざで戦う」ので結果と食い違わない
// 既定は**マニュアル**(2026-08-13タダシさん指示)。はじめて触る人は自分のわざを入れたいのに、
// オートだと欄が操作できず「入力できない」と見えてしまうため。切り替えた設定は端末に残る
let ptAuto = false;
try { ptAuto = localStorage.getItem('gbl_party_auto') === '1'; } catch (e) {}
const savePtAuto = () => { try { localStorage.setItem('gbl_party_auto', ptAuto ? '1' : '0'); } catch (e) {} };
const PTA = [null, null, null];   // オートで選ばれた構成(計算のたびに更新して枠にも出す)
// その枠でいま使うわざ(オート中はオートの選出、手動なら選んだわざ。未指定は効率のよい既定で埋める)
function ptMvOf(i) {
  const m = PT[i];
  if (!m) return null;
  if (ptAuto && PTA[i] && PTA[i].key === m.key) return PTA[i];
  // マニュアルの空欄の既定は模擬戦と同じ「環境の確定値 → 無ければ効率(SP2本)」(2026-08-27タダシさん指示)。
  // 以前は効率の叩き台(SP1本・rbmDefault)で、環境300匹の82%が確定値とずれ、
  // 実戦とかけ離れた勝率が出ていた(ハラバリーが でんじほう1本 になり平均勝率9%と表示された件)。
  // c2の '' は「×や「ー」で明示的に外した」印なので既定で埋め戻さない(未設定のときだけ既定を使う)
  const d = mockDefaultMoves(m.key, m.shadow);
  return { key: m.key, fast: m.fast || d.fast, c1: m.c1 || d.c1,
    c2: m.c2 != null ? m.c2 : (d.c2 || '') };
}
// policies() の1構成 → 画面のわざ欄の形に直す
const polToMv = (key, pol) => ({ key, fast: pol.fast,
  c1: pol.throw || (pol.charged && pol.charged[0]) || '', c2: (pol.charged && pol.charged[1]) || '' });
// オートで試すわざ構成。SP1本の全通り(policies)に加えて、
// わざ開放でSP2本にした構成も候補に入れる(効率のよいSP上位3本の組み合わせだけ。全部やると重い)
function ptAutoPols(key) {
  const pool = movePool(key);
  const fasts = autoFasts(pool.fasts);
  const dpe = m => dpeOf(key, m);
  // **SPは必ず2本**(2026-08-13タダシさん指示・絶対条件)。わざ開放は実戦の前提なので、
  // 1本の構成は「2本以上おぼえないポケモン」のときしか候補にしない。
  // 以前は1本の構成も候補に混ぜていたため、勝ち数で上回ると1本が選ばれてしまった(カビゴンで発生)
  if (pool.chargeds.length < 2)
    return fasts.map(f => (pool.chargeds.length ? { fast: f, throw: pool.chargeds[0] } : { fast: f }));
  // SP2本の組み合わせは**上位8本の全ペア**から作る(効率上位3本だけだと、
  // 効率の数字に出ない良いわざ＝シャドウフォレトスのがんせきふうじ が組み合わせに入らない)
  const top = pool.chargeds.slice().sort((a, b) => dpe(b) - dpe(a)).slice(0, 8);
  const out = [];
  for (const f of fasts)
    for (let a = 0; a < top.length; a++)
      for (let b = a + 1; b < top.length; b++) out.push({ fast: f, charged: [top[a], top[b]] });
  return out;
}
// 環境リスト(人が確認した実戦の定番構成)に載っているポケモンなら、その構成を返す。
// **オートはまずこれを使う**(2026-08-13タダシさん指摘で追加)。
// シミュの勝ち数だけで選ぶと、確定値とちがう構成が出てしまう
// (実例: ディアルガ(オリジン)が「ときのほうこう」を外す・キュレム(ホワイト)が
//  「コールドフレア」ではなく「げんしのちから」を選ぶ)。
// **人の選択は式で再現できない**(CLAUDE.mdの確定仕様)ので、確定値がある限りそれに従う。
// シャドウ違いしか無いときはその構成を借りる(通常⇄シャドウのコピーは39/39一致の実績)
function ptMetaMoves(key, shadow) {
  const src = cup ? (cup.list || []).concat(cup.ext || [])
    : ((window.META_LISTS || {})[String(cap)] || []).concat((window.META_EXT || {})[String(cap)] || []);
  const m = src.find(x => x.k === key && !!x.s === !!shadow) || src.find(x => x.k === key);
  if (!m || !m.f || !m.c1) return null;
  return { fast: m.f, c1: m.c1, c2: m.c2 || undefined };
}
// 「わざ｜マニュアル／オート」ボタン。両方を出して、オンの側だけ白く点灯させる
// (片方しか出さないと、いまどちらなのか・押すとどうなるのかが読み取れないため)
function syncPtAuto() {
  const b = document.querySelector('#party .ptauto');
  if (b) b.setAttribute('aria-pressed', ptAuto);
}
// パーティのメンバー1匹分の計算用設定(理想個体値/登録した個体値)
// capX=CP上限(ロケット団戦は制限が無いので0を渡す)
function ptBase(m, capX) {
  const cp = capX != null ? capX : cap;
  if (m.ivMode === 'manual' && m.mIvs)
    return { key: m.key, ivs: m.mIvs.slice(), level: plOfBattle(m.mLevel), shadow: !!m.shadow, cap: cp, megaLv: megaLvOf(m) };
  const r = rank1(m.key, cp, 0, m.maxLv || 51, !!m.shadow);
  return { key: m.key, ivs: r.ivs, level: r.level, shadow: !!m.shadow, cap: cp, megaLv: megaLvOf(m), ideal: true };
}
// シールドの枚数ごとの「穴」(3匹とも勝てない相手)の数。
// わざの構成は選択中の枚数で決まったもの(usedPols)を使い回す＝いま表に出ている3匹の話のまま、
// 枚数だけ変えたらどうなるかを見る。選択中の枚数は表と食い違わないよう PV.results から数える
function ptShieldHoles(list, bases, usedPols, curHoles) {
  const out = { [ptShield]: curHoles };
  [0, 1, 2].filter(sh => sh !== ptShield).forEach(sh => {
    let holes = 0;
    list.forEach(m => {
      const r1 = rank1(m.k, cap, 0, undefined, !!m.s);
      const op = { key: m.k, ivs: r1.ivs, level: r1.level, shadow: !!m.s, timing: 'optimal', cap,
        bluff: metaBluff, shields: sh, fast: m.f || movePool(m.k).fasts[0],
        charged: [m.c1, m.c2].filter(Boolean) };
      const win = bases.some((b, j) => PvpEngine.simulate(D,
        { ...b, ...usedPols[j], timing: 'optimal', shields: sh, bluff: metaBluff }, op, SIMOPT).winner === 0);
      if (!win) holes++;
    });
    out[sh] = holes;
  });
  return out;
}
// シールドのボタンに、その枚数での穴の数をバッジで出す(nullで消す)
function syncPtShieldBadges(h) {
  document.querySelectorAll('#party .ptsh button').forEach(b => {
    const v = +b.dataset.v, n = h ? h[v] : null;
    let e = b.querySelector('.shhole');
    if (n == null) { if (e) e.remove(); b.removeAttribute('title'); return; }
    if (!e) { e = document.createElement('b'); b.appendChild(e); }
    e.className = 'shhole' + (n ? '' : ' zero');
    e.textContent = n ? '穴' + n : '穴なし';
    b.title = `おたがい${v}枚のとき、3匹とも勝てない相手が${n}匹`;
  });
}
function runParty() {
  const box = document.getElementById('party');
  const body = box.querySelector('.pbody');
  const list = cup ? cup.list : ((window.META_LISTS || {})[String(cap)] || []);
  const idxs = [0, 1, 2].filter(i => PT[i]);
  if (!idxs.length) {
    body.style.minHeight = '';
    syncPtShieldBadges(null);   // 前のパーティの「穴◯」バッジを消す(消さないと残る)
    body.innerHTML = '<div class="mtnote">上の枠にポケモンを入れると診断します（1〜3匹）</div>';
    return;
  }
  const token = ++multiToken;
  const PV = VIEWS.party;
  // 図から選んだ絞り込みは、パーティが変わると意味が変わるので持ち越さない
  if ((/^n\d$/.test(PV.filter) && (idxs.length < 2 || +PV.filter.slice(1) > idxs.length))
    || (/^only\d$/.test(PV.filter) && +PV.filter.slice(4) >= idxs.length)) PV.filter = 'all';
  PV.results = [];
  PV.cols = idxs.map(i => `<span class="pcolnum">${i + 1}</span>${shMark(ptName(PT[i]))}`);
  PV.pick = (k, j) => {   // セルをタップ→そのメンバーと相手を同じシールド枚数で1対1シミュへ
    // 診断のマスも「最適・連戦なし」で計算しているので、退避した設定は復元しない(食い違い禁止)
    LIST_PREV[0] = LIST_PREV[1] = null;
    // 表で使ったわざ(オートの選出 or 手動で選んだわざ)をそのまま渡す＝一覧と1対1の結果が食い違わない
    if (j != null && PT[idxs[j]]) { applyMyPk(0, { ...PT[idxs[j]], ...ptMvOf(idxs[j]) }, true); setBothShields(ptShield); }
    applyMeta(list[k], 1);
  };
  const bases = idxs.map(i => ptBase(PT[i]));
  // オート: 全構成を試して「環境にいちばん多く勝てる1構成」をあとで選ぶ / 手動: 選んだ構成だけ
  const pols = idxs.map(i => {
    if (!ptAuto) { const v = ptMvOf(i); return policies(PT[i].key, { fast: v.fast, c1: v.c1 || undefined, c2: v.c2 || undefined }); }
    // オートは環境の確定値(人が確認した定番構成)を最優先。載っていないポケモンだけシミュで選ぶ
    const mm = ptMetaMoves(PT[i].key, PT[i].shadow);
    if (mm) {
      if (mm.c2) return policies(PT[i].key, mm);
      // 確定値がSP1本だけなら、ノーマルと1本目は固定して**2本目だけ残りの全SPから選ぶ**
      // (SP2本は絶対条件。どれを足すかがオートの仕事)
      const rest = movePool(PT[i].key).chargeds.filter(c => c !== mm.c1);
      if (rest.length) return rest.map(c2 => ({ fast: mm.fast, charged: [mm.c1, c2] }));
      return policies(PT[i].key, mm);
    }
    return ptAutoPols(PT[i].key);
  });
  const win = pols.map(ps => ps.map(() => 0));    // 構成ごとの勝った数
  const tot = pols.map(ps => ps.map(() => 0));    // 構成ごとの合計スコア(同数のときの決め手)
  const grid = [];                                 // grid[相手][メンバー][構成] = マスの中身
  const names = idxs.map(i => ptName(PT[i]));
  // 診断のまとめ(図)は表の上に置く。計算中は進み具合をここに出す。
  // 中身を「計算中…」の1行に入れ替えるとページが一瞬短くなり、ブラウザがスクロール位置を
  // 保てず一番上まで飛ぶ(シールドのボタンを押すたびに視点がガクッと動く・2026-08-13タダシさん報告)。
  // 計算のあいだは前の高さのまま固定しておき、結果が出そろったら固定を外す
  body.style.minHeight = body.offsetHeight ? body.offsetHeight + 'px' : '';
  body.innerHTML = `<div class="mtprog">計算中 0/${list.length}</div>
    <div class="ptswap" id="ptswap"></div>
    ${ctlHtml('party')}
    <table class="mttbl ptbl"><tbody></tbody></table>`;
  const prog = body.querySelector('.mtprog');
  syncPtShieldBadges(null);   // 計算し直すあいだ、前回のバッジは消しておく
  updateUrl();
  let idx = 0;
  const step = () => {
    if (token !== multiToken) return;
    const t0 = performance.now();
    while (idx < list.length && performance.now() - t0 < 40) {
      const m = list[idx];
      const r1 = rank1(m.k, cap, 0, undefined, !!m.s);
      // bluff は必ず渡す(エンジンは未指定だとブラフする)。ここを揃えないと、
      // マスの勝敗とタップして開く1対1シミュの結果が食い違う
      const opCfg = { key: m.k, ivs: r1.ivs, level: r1.level, shadow: !!m.s, timing: 'optimal', cap, bluff: metaBluff,
        shields: ptShield, fast: m.f || movePool(m.k).fasts[0], charged: [m.c1, m.c2].filter(Boolean) };
      // 構成ごとの結果をすべて控える。どの構成を使うかは全員ぶん出そろってから決める
      grid[idx] = idxs.map((pi, j) => pols[j].map((pol, pk) => {
        // じぶん側もあいてと同じブラフの前提で計算する(マスをタップした1対1にも同じ値を渡す)
        const me = { ...bases[j], ...pol, timing: 'optimal', shields: ptShield, bluff: metaBluff };
        const r = PvpEngine.simulate(D, me, opCfg, SIMOPT);
        const sc = scoreOf(r, 0), w = r.winner;
        if (w === 0) win[j][pk]++;
        tot[j][pk] += sc;
        return { w, sc, pct: noWin(w) ? 0 : Math.round(r.final[w].hp / r.final[w].hpMax * 100) };
      }));
      idx++;
    }
    if (idx < list.length) {
      prog.textContent = `計算中 ${idx}/${list.length}`;
      setTimeout(step, 0);
    } else {
      // 各メンバーの構成を1つに決める。
      // ①勝った数が最多 ②同数なら**SPアタック2本**を優先 ③それも同じなら合計スコアが上。
      // ②は2026-08-13にタダシさん指摘で追加。実戦は**わざ開放して2本持つのが基本**で、
      // 2本あれば相手のシールドに応じて撃ち分けられる。勝ち数が同じなら1本を選ぶ理由がない
      const nSp = pol => (pol.charged ? pol.charged.length : (pol.throw ? 1 : 0));
      const use = idxs.map((pi, j) => {
        let bk = 0;
        pols[j].forEach((pol, pk) => {
          if (win[j][pk] !== win[j][bk]) { if (win[j][pk] > win[j][bk]) bk = pk; return; }
          const n = nSp(pol), bn = nSp(pols[j][bk]);
          if (n !== bn) { if (n > bn) bk = pk; return; }
          if (tot[j][pk] > tot[j][bk]) bk = pk;
        });
        PTA[pi] = polToMv(PT[pi].key, pols[j][bk]);   // 枠のわざ欄にも同じ構成を出す
        return bk;
      });
      idxs.forEach(pi => syncPartySlot(pi));
      PV.results = grid.map((row, k) => {
        const cells = row.map((byPol, j) => byPol[use[j]]);
        return { idx: k, m: list[k], name: `${k + 1}. ${shMark(list[k].n)}`, cells,
          sc: cells.reduce((a, c) => a + c.sc, 0) / cells.length,
          nWin: cells.filter(c => c.w === 0).length,
          nLose: cells.filter(c => c.w === 1).length };
      });
      // 平均勝率は「相手1匹に何匹が勝てるか」を割合にして出す(1.50/3匹 = 50％)
      const avg = Math.round(PV.results.reduce((a, r) => a + r.nWin, 0)
        / (PV.results.length * idxs.length) * 100);
      // 「実戦想定」(採用率で重みを付けた勝率)は廃止(2026-08-13タダシさん指示)。
      // 何のパーセントか説明しないと分からず、上位の相手が重いことは
      // 穴チェックの図がマスの大きさで、診断が「上位10位に何匹」で既に示している
      // シールドの枚数ごとの穴の数。わざの構成は選択中の枚数で決めたものを使い回す
      // (枚数ごとに構成を選び直すと、いま表に出ている構成の話ではなくなるため)
      syncPtShieldBadges(ptShieldHoles(list, bases, idxs.map((pi, j) => pols[j][use[j]]),
        PV.results.filter(r => r.nWin === 0).length));
      // 「3匹の働き」の勝ち数(🛡2-2と🛡0-0)。3匹ぶんで300戦＝数ミリ秒なので、その場で計算できる
      // (以前は環境50匹の分布を作っていて0.2〜0.45秒かかり、あとから差し込む必要があった)
      const rops = ptRoleSets(list);
      PTS.pos = bases.map((b, j) => {
        const me = { ...b, ...pols[j][use[j]], timing: 'optimal', bluff: metaBluff };
        const w2 = ptRoleWins(me, rops[0], 2), w0 = ptRoleWins(me, rops[1], 0);
        return { w2, w0, r: ptRoleOf(w2, w0, PV.results.length) };
      });
      // 穴の数はグリッドの凡例に出るので、文字では繰り返さない(平均勝率と前提だけ添える)
      // 3枚は同じ入れ物に入れる。閉じたパネルは幅を取らずに横へ並び、
      // 開いたものだけ全幅になる(閉じているときはタブが1行に収まってスッキリする)
      prog.innerHTML = `<div class="ptcards">${ptGridHtml(PV.results, idxs.length)}` +
        ptDiagHtml(PV.results, names, idxs.length) +
        ptWorkHtml(PV.results, names, PTS.pos) + `</div>` +
        `<div class="holesub">平均勝率：<b>${avg}％</b>` +
        `（環境上位${list.length}匹・🛡${ptShield}-${ptShield}）</div>` +
        // わざの前提。ふだんは出さず、のちに作る「説明ありモード」で出す(class="expl")
        `<div class="holenote expl">${ptAuto
          ? '※わざは<b>オート選出</b>（枠に表示）／あいては環境の標準構成'
          : '※わざは枠で<b>指定した構成</b>／あいては環境の標準構成'}</div>`;
      // 図をタップしたら表を絞り込む(同じところをもう一度押すと解除)
      const bindFlt = el => el.onclick = () => {
        PV.filter = PV.filter === el.dataset.flt ? 'all' : el.dataset.flt;
        applyView(body, 'party');
      };
      // 「🔧 ◯◯型を探す」= 足りない役割を優先して入れ替え候補を並べ直す
      const bindFind = el => el.onclick = e => {
        e.stopPropagation();                      // 行のタップ(絞り込み)と兼ねない
        PTS.want = el.dataset.want;
        runPtSwap();
        const sw = document.getElementById('ptswap');
        if (sw) sw.scrollIntoView({ block: 'nearest' });
      };
      prog.querySelectorAll('[data-flt]').forEach(bindFlt);
      prog.querySelectorAll('[data-want]').forEach(bindFind);
      bindPtSec(prog);   // 3枚のパネルの開閉
      // 入れ替え候補は、いまの診断結果を土台にして探す(パーティや条件が変わったら作り直す)
      PTS.base = { list, idxs, bases, results: PV.results,
        usedPols: idxs.map((pi, j) => pols[j][use[j]]) };
      // リーグやカップが変わったら、入れ替えの記録は別の話になるので消す
      const psig = `${cap}|${cup ? cup.slug : ''}`;
      if (PTS.sig !== psig) { PTS.sig = psig; PTS.log = []; PTS.start = null; PTS.undo = null; }
      PTS.rows = null; PTS.busy = false;
      renderPtSwap();
      bindCtl(body, 'party');
      applyView(body, 'party');
      body.style.minHeight = '';   // 結果が出そろったので高さの固定を外す
      // 入れ替えた直後は、続けて次の候補を出す(提案が出なくなるまで繰り返すのが実用の使い方)
      if (PTS.chain) { PTS.chain = false; runPtSwap(); }
    }
  };
  step();
}

// ---- 入れ替え候補: 穴を埋められるポケモンを探して「①を△△に替えると穴が8→1」を出す ----
// 手順は3つ。①埋めたい相手(穴。無ければ1匹頼みの対面)を決める
// ②計算式で見込みのある候補まで絞る(環境上位なら全部・全ポケモンは約1600匹あるので絞る)
// ③絞った候補を環境の全員と戦わせて、入れ替えたあとの穴の数と勝率を出す
// 提案は「そこに出ているわざ構成で戦ったら」の数字なので、入れ替えるときはその構成ごと枠に入れる
// (オートのままだと構成を選び直して数字が変わるため、わざはマニュアルへ切り替える)
// log/start = 入れ替えの記録（はじめの状態からどう良くなったか）。chain = 入れ替えた直後に続けて次の候補を出す
// want = 優先したい役割('early'=序盤型 / 'late'=終盤型)。pos = 3匹の役割(「3匹の働き」で計算したもの)
const PTS = { range: 100, rows: null, base: null, busy: false, undo: null, msg: '', scan: null,
  log: [], start: null, chain: false, sig: '', want: '', pos: null, noMega: false };
// いまのパーティの穴の数と平均勝率(診断結果から数えるだけ。候補を計算していなくても出せる)
function ptNowStat() {
  const B = PTS.base, n = B.idxs.length;
  return { holes: B.results.filter(r => r.nWin === 0).length,
    avg: B.results.reduce((a, r) => a + r.nWin, 0) / (B.results.length * n) };
}
const PTS_RANGES = [
  { v: '100', t: '環境上位', d: '環境上位100匹から探す（初期表示）。人が確認した実戦の定番構成で計算します' },
  { v: 'all', t: '全ポケモン', d: '環境の順位に関係なく全ポケモン（シャドウ込み・約1600匹）から探す。環境上位は必ず候補に入れたうえで、残りは穴に強そうな順に絞ってくらべます' },
];
// 1回に進める時間。画面に出ているあいだは40msずつ区切って操作をふさがないようにするが、
// 他のタブを見ているあいだはブラウザがタイマーを1分に1回まで絞るので、区切りを大きくして進める
// (見えていないので固まっても困らない。これが無いと裏に回した瞬間に計算がほぼ止まる)
const ptSwapSlice = () => (document.hidden ? 1500 : 40);
// シミュにかける候補の数。環境上位(約100匹)は全部くらべる。
// 全ポケモン(約1600匹)は全部やると数十秒かかるので、計算式で見込みのある順に絞る
const ptRoughN = () => (PTS.range === 'all' ? 120 : 999);

// 候補の一覧。すでにパーティにいるポケモンは除く
function ptSwapPool() {
  const used = new Set(PTS.base.idxs.map(i => PT[i].key + (PT[i].shadow ? '|s' : '')));
  // GOバトルリーグではパーティに同じポケモンを入れられない(図鑑番号で判定)＝いまの3匹と同じポケモンは提案しない
  const usedDex = new Set(PTS.base.idxs.map(i => (D.pokemon[PT[i].key] || {}).dex));
  // 「メガなし」を押しているあいだはメガを候補から外す(メガ枠はもう決まっていて、
  // 残りの2匹をメガ以外から選びたいときのため。2026-09-03タダシさん指示)
  const noMega = PTS.noMega;
  if (PTS.range !== 'all') {
    const src = cup ? (cup.list || []).concat(cup.ext || [])
      : ((window.META_LISTS || {})[String(cap)] || []).concat((window.META_EXT || {})[String(cap)] || []);
    return src.filter(m => !used.has(m.k + (m.s ? '|s' : '')) && !usedDex.has((D.pokemon[m.k] || {}).dex) && !(noMega && isMega(m.k)));
  }
  // 全ポケモンは構成の総当たりが重すぎるので、わざはダメージ効率で選ぶ
  // (ノーマルは1ターンあたり・SPは効率のよい2本。実戦のわざ開放に合わせてSPは2本持たせる)
  // ただし環境上位に載っているポケモンは、人が確認した確定値の構成をそのまま使う
  const meta = new Map();
  (cup ? (cup.list || []).concat(cup.ext || [])
    : ((window.META_LISTS || {})[String(cap)] || []).concat((window.META_EXT || {})[String(cap)] || []))
    .forEach(m => meta.set(m.k + (m.s ? '|s' : ''), m));
  const megaOk = !!(cup && cup.slug.startsWith('mega')) && !noMega;
  const out = [];
  for (const key of KEYS) {
    if (isMega(key) && !megaOk) continue;
    const p = D.pokemon[key];
    if (usedDex.has(p.dex)) continue;
    const { fasts, chargeds } = movePool(key);
    if (!fasts.length) continue;
    const dpt = m => D.moves[m].p * (p.ty.includes(D.moves[m].t) ? 1.2 : 1) / (D.moves[m].tn || 1);
    // SPは確定仕様どおり**タイプ一致(1.2倍)と能力変化のぶんを込みで**効率を見る(dpeOf・2026-09-05)。
    // 素の威力÷ゲージだと、タイプ一致でない大技や、威力に出ない良いわざの扱いがノーマル側とずれる
    const dpe = m => dpeOf(key, m);
    const f = fasts.slice().sort((a, b) => dpt(b) - dpt(a))[0];
    const cs = chargeds.slice().sort((a, b) => dpe(b) - dpe(a)).slice(0, 2);
    for (const sh of (p.shadow ? [false, true] : [false])) {
      const mk = key + (sh ? '|s' : '');
      if (used.has(mk)) continue;
      // meta=1 の印を付けた候補は、計算式の絞り込みに関係なく必ずくらべる
      // (「全ポケモン」の提案が「環境上位」より悪くなるのはおかしいため)
      const mm = meta.get(mk);
      out.push(mm ? { ...mm, meta: 1 }
        : { k: key, n: (sh ? 'シャドウ' : '') + p.n, s: sh ? 1 : 0, f,
            c1: cs[0] || undefined, c2: cs[1] || undefined });
    }
  }
  return out;
}
// 1ターンあたりの総ダメージ(ノーマルを打ちながらSPをためて撃つ想定)。
// シミュを回さずに強さを見積もるための式で、候補を絞る前段にだけ使う
function ptCycleDpt(fastId, chargedId, me, foe) {
  const mf = D.moves[fastId];
  if (!mf) return 0;
  const df = PvpEngine.damage(D, mf, me, foe);
  const mc = chargedId ? D.moves[chargedId] : null;
  const add = mc && mc.e ? PvpEngine.damage(D, mc, me, foe) * ((mf.e || 0) / mc.e) : 0;
  return (df + add) / (mf.tn || 1);
}
const ptBestDpt = (fasts, chargeds, me, foe) => {
  let v = 0;
  for (const f of fasts) {
    if (!chargeds.length) { v = Math.max(v, ptCycleDpt(f, null, me, foe)); continue; }
    for (const c of chargeds) v = Math.max(v, ptCycleDpt(f, c, me, foe));
  }
  return v;
};
// いちばん痛いSPアタックのダメージ。シールドで防げるぶんを耐久に足すのに使う
const ptBestSp = (chargeds, me, foe) => {
  let v = 0;
  for (const c of chargeds) v = Math.max(v, PvpEngine.damage(D, D.moves[c], me, foe));
  return v;
};
// 粗選別用のざっくりした個体(理想個体値で、CP上限に収まる最大レベル)。
// 正規の rank1 は1匹あたり4096通りを調べるので、全ポケモン(約1600匹)に掛けると数秒かかる。
// 候補を並べるだけならこの近似で足りる(本計算に回す数十匹は正規の rank1 で計算し直す)
const PTRB = new Map();
function ptRoughBase(key, shadow) {
  const ck = key + '|' + cap;
  let v = PTRB.get(ck);
  if (!v) {
    const p = D.pokemon[key];
    if (!cap) v = { ivs: [15, 15, 15], level: 50 };
    else {
      const LV = levelsUpTo(51);
      let lo = 0, hi = LV.length - 1, li = 0;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (cpOf(p, 15, 15, 15, D.cpm[String(LV[mid])]) <= cap) { li = mid; lo = mid + 1; } else hi = mid - 1;
      }
      v = { ivs: [15, 15, 15], level: LV[li] };
    }
    PTRB.set(ck, v);
  }
  return { key, ivs: v.ivs, level: v.level, shadow, cap };
}
// 見込みのある候補を計算式で選ぶ。全候補をシミュすると1匹あたり50戦で重すぎるため、
// ここで数十匹まで絞ってから本計算に回す。
// 見るのは「埋めたい相手(穴)への強さ」だけではなく「環境全体への強さ」も。
// 穴だけで選ぶと、そこにしか刺さらない尖ったポケモンばかりが上がってきてパーティが弱くなる
function ptSwapRough(pool, targets, wide, keep) {
  const mk = list => list.map(m => {
    const r1 = rank1(m.k, cap, 0, undefined, !!m.s);
    const st = { ...PvpEngine.buildStats(D, { key: m.k, ivs: r1.ivs, level: r1.level, shadow: !!m.s, cap }),
      buffs: [0, 0] };
    const mp = movePool(m.k);
    const cs = [m.c1, m.c2].filter(Boolean);
    return { st, fasts: m.f ? [m.f] : mp.fasts, chargeds: cs.length ? cs : mp.chargeds };
  });
  const tg = mk(targets), wd = mk(wide);
  const scored = pool.map(c => {
    const me = { ...PvpEngine.buildStats(D, ptRoughBase(c.k, !!c.s)), buffs: [0, 0] };
    const mp = movePool(c.k);
    const cs = [c.c1, c.c2].filter(Boolean);
    const fasts = c.f ? [c.f] : mp.fasts, chargeds = cs.length ? cs : mp.chargeds;
    const sum = (arr, w) => {
      let s = 0;
      for (const t of arr) {
        const mine = ptBestDpt(fasts, chargeds, me, t.st);
        const theirs = ptBestDpt(t.fasts, t.chargeds, t.st, me);
        if (!mine || !theirs) continue;
        // シールドで防げるぶんを耐久に足す。ここを見ないと、
        // 防御が低いかわりに火力で押す強豪(シールドがあれば十分戦える)を落としてしまう
        const myHp = me.hp + ptShield * ptBestSp(t.chargeds, t.st, me);
        const foeHp = t.st.hp + ptShield * ptBestSp(chargeds, me, t.st);
        const myTtk = foeHp / mine;   // 相手を倒すまでのターン数
        // 制限時間(540ターン)内に倒しきれない相手は勝ちようがない。
        // こういう候補はシミュも最後まで回って重いので、ここで落としておく
        if (myTtk > 400) { s -= w; continue; }
        // 倒すまでのターン数と、自分が倒されるまでのターン数の比(1匹に偏らないよう上限を付ける)
        s += w * Math.min(2.5, (myHp / theirs) / myTtk);
      }
      return s;
    };
    // 穴を埋められるかを重く見つつ、環境全体への強さも見る(1匹あたりの平均でそろえる)
    const sc = (tg.length ? sum(tg, 2) / tg.length : 0) + (wd.length ? sum(wd, 1) / wd.length : 0);
    return { c, sc };
  });
  // 環境上位(meta=1)は必ず残し、残りは見込みのある順に keep 匹だけ足す
  const must = scored.filter(x => x.c.meta);
  return must.concat(scored.filter(x => !x.c.meta).sort((a, b) => b.sc - a.sc).slice(0, keep));
}
// 候補1匹を環境の全員と戦わせて、勝てたかどうかの配列を返す。
// 埋めたい相手(hot)を先に戦って、1匹も勝てなければ残りは省く(穴を埋められない候補に50戦かけない)
function ptSwapWins(cb, pol, foes, hot) {
  const me = { ...cb, ...pol, timing: 'optimal', shields: ptShield, bluff: metaBluff };
  const sim = k => PvpEngine.simulate(D, me, foes[k], SIMOPT).winner === 0;
  const wins = new Array(foes.length);
  let any = false;
  for (const k of hot) { wins[k] = sim(k); if (wins[k]) any = true; }
  if (!any) return null;
  for (let k = 0; k < foes.length; k++) if (wins[k] === undefined) wins[k] = sim(k);
  return wins;
}
// 候補を j 番目のメンバーと入れ替えたときの穴の数・勝ち数の合計
function ptSwapScore(wins, rest, j, n) {
  let holes = 0, tot = 0;
  for (let k = 0; k < wins.length; k++) {
    const nw = rest[k][j] + (wins[k] ? 1 : 0);
    tot += nw;
    if (!nw) holes++;
  }
  return { holes, avg: tot / (wins.length * n) };
}
function runPtSwap() {
  const B = PTS.base;
  if (!B || PTS.busy) return;
  PTS.busy = true; PTS.rows = null; PTS.msg = ''; PTS.scan = null;
  renderPtSwap();
  const n = B.idxs.length;
  const foes = B.list.map(m => {
    const r1 = rank1(m.k, cap, 0, undefined, !!m.s);
    return { key: m.k, ivs: r1.ivs, level: r1.level, shadow: !!m.s, timing: 'optimal', cap,
      bluff: metaBluff, shields: ptShield, fast: m.f || movePool(m.k).fasts[0],
      charged: [m.c1, m.c2].filter(Boolean) };
  });
  // rest[相手][メンバー] = そのメンバーを抜いた残りが勝てる数(いまの診断結果から作る)
  const rest = B.results.map(r => r.cells.map((c, j) => r.nWin - (c.w === 0 ? 1 : 0)));
  const now = ptNowStat();
  const pool = ptSwapPool();
  const token = ++multiToken;
  const found = [];
  let short = [], hot = [], idx = 0;
  // ①埋めたい相手(穴。無ければ1匹頼みの対面)を決めて、そこに強い候補だけを計算式で選ぶ
  const step0 = () => {
    if (token !== multiToken) { PTS.busy = false; return; }
    let tg = B.results.filter(r => r.nWin === 0);
    if (!tg.length) tg = B.results.filter(r => r.nWin <= 1);
    if (!tg.length) tg = B.results.slice(0, 10);
    hot = tg.map(r => r.idx);
    // 環境全体への強さは、採用率の高い上位20匹で見る(全員だと計算式でも重い)
    short = ptSwapRough(pool, tg.map(r => r.m), B.list.slice(0, 20), ptRoughN());
    PTS.scan = { pool: pool.length, short: short.length, target: tg.length };
    setTimeout(step1, 0);
  };
  // ②絞った候補を環境の全員と戦わせて、入れ替えたときの穴の数と勝率を出す
  const step1 = () => {
    if (token !== multiToken) { PTS.busy = false; return; }
    const t0 = performance.now();
    while (idx < short.length && performance.now() - t0 < ptSwapSlice()) {
      const { c } = short[idx++];
      // 本計算はここから。個体値は正規の rank1(CP上限内でいちばん強い個体)で計算し直す
      const cb = ptBase({ key: c.k, ivMode: 'auto', shadow: !!c.s, maxLv: 51 });
      const pol = { fast: c.f || movePool(c.k).fasts[0], charged: [c.c1, c.c2].filter(Boolean) };
      const wins = ptSwapWins(cb, pol, foes, hot);
      if (!wins) continue;   // 埋めたい相手に1匹も勝てない＝入れ替える意味がない
      // 枠ごとに「そのポケモンと入れ替えたらどうなるか」を全部控える(あとで枠ごとにまとめて出す)
      const gains = [];
      for (let j = 0; j < n; j++) {
        const s = ptSwapScore(wins, rest, j, n);
        // いまより悪くなる入れ替えは出さない(穴が増える・勝率が下がる)
        if (s.holes < now.holes || (s.holes === now.holes && s.avg > now.avg)) gains.push({ ...s, j });
      }
      if (gains.length) found.push({ c, pol, gains });
    }
    if (idx < short.length) {
      ptSwapProg(`くらべています ${idx}/${short.length}`);
      setTimeout(step1, 0);
    } else {
      // 並びは「穴がどれだけ減るか」と「勝率がどれだけ上がるか」の合計。
      // 穴だけで並べると、穴を1匹減らすかわりに勝率を大きく落とす候補が上に来てしまう
      // (穴1匹 ≒ 勝率3ポイントとして扱う)
      const base = r => (now.holes - r.holes) * 3 + (r.avg - now.avg) * 100;
      // 役割(序盤型/終盤型)を出す。1匹あたり100戦かかるので、見込みの高い上位だけにする。
      // 「◯◯型を探す」を押しているときは、合う候補に穴1匹ぶん(3点)の下駄をはかせる。
      // 並べ替えではなく下駄にするのは、型が合うだけで中身の悪い候補を上に出さないため
      const ROLE_MAX = 60;
      const roles = new Map();
      const rkey = c => c.k + (c.s ? '|s' : '');
      if (ptDistOk())
        found.map(r => ({ r, g: Math.max(...r.gains.map(base)) })).sort((a, b) => b.g - a.g)
          .slice(0, ROLE_MAX).forEach(({ r }) => {
            const v = ptCandRole(r.c.k, !!r.c.s, r.pol, B.list.length);
            if (v) roles.set(rkey(r.c), v);
          });
      const half = B.list.length / 2;
      const fits = ro => !!ro && (PTS.want === 'early' ? ro.w2 >= half : ro.w0 >= half);
      const gain = r => base(r) + (PTS.want && fits(r.role) ? 3 : 0);
      // 「①マリルリを替えるなら A / B / C」と枠ごとにまとめる。
      // 総合順に混ぜて並べると、どのポケモンを替える話なのか読み取りづらい
      const bySlot = new Map();
      // メガ・ゲンシはパーティに1匹まで(ゲームのルール)。他の枠にメガがいる枠へメガは提案しない
      const megaElse = j => B.idxs.some((pi, k) => k !== j && PT[pi] && isMega(PT[pi].key));
      found.forEach(r => r.gains.forEach(g => {
        if (isMega(r.c.k) && megaElse(g.j)) return;
        const a = bySlot.get(g.j) || [];
        a.push({ key: r.c.k, name: r.c.n, shadow: !!r.c.s, holes: g.holes, avg: g.avg,
          mv: polToMv(r.c.k, r.pol), role: roles.get(rkey(r.c)) || null });
        bySlot.set(g.j, a);
      }));
      PTS.rows = [...bySlot.entries()]
        .map(([j, arr]) => ({ j: +j, cands: arr.sort((a, b) => gain(b) - gain(a)).slice(0, 3) }))
        .sort((a, b) => gain(b.cands[0]) - gain(a.cands[0]));
      PTS.now = now;
      PTS.busy = false; PTS.msg = '';
      renderPtSwap();
    }
  };
  ptSwapProg('候補を絞っています…');
  setTimeout(step0, 0);
}
// 計算中の進み具合。枠ごと描き直すと下の表まで並べ直しになって重いので、文字だけ差し替える
function ptSwapProg(msg) {
  PTS.msg = msg;
  const e = document.querySelector('#ptswap .ptswmsg');
  if (e) e.textContent = msg; else renderPtSwap();
}
// 入れ替えの記録。はじめの状態から何匹替えて、穴と勝率がどう変わったかをまとめて出す
// (提案が出なくなるまで繰り返す使い方をするので、どこから来たのかが見えるようにする)
function ptSwapLogHtml() {
  if (!PTS.log.length || !PTS.start) return '';
  const s = ptNowStat();
  const arrow = (a, b, less) => `<b>${a}</b><em>→</em>` +
    `<b class="${(less ? b < a : b > a) ? 'good' : ''}">${b}</b>`;
  return `<div class="ptswlog"><div class="ptttl">入れ替えの記録<small>／${PTS.log.length}匹</small></div>` +
    PTS.log.map(l => `<div class="ptswlogrow"><span class="pcolnum">${l.i + 1}</span>` +
      `<s>${shMark(l.from)}</s><i class="swapmark"></i><b>${shMark(l.to)}</b></div>`).join('') +
    `<div class="ptswlogsum"><small>穴</small>${arrow(PTS.start.holes, s.holes, true)}` +
    `<span class="sep">／</span><small>勝率</small>` +
    `${arrow(Math.round(PTS.start.avg * 100), Math.round(s.avg * 100), false)}<small>％</small></div></div>`;
}
// 入れ替え候補の表示(ボタン→計算中→結果)。パーティが変わるたびに作り直す
function renderPtSwap() {
  const box = document.getElementById('ptswap');
  if (!box || !PTS.base) return;
  const B = PTS.base;
  const names = B.idxs.map(i => ptName(PT[i]));
  const range = `<div class="opts ptswrange">` + PTS_RANGES.map(o =>
    `<button data-v="${o.v}" aria-pressed="${o.v === String(PTS.range)}" title="${o.d}">${o.t}</button>`).join('') + '</div>';
  // 「元に戻す」は、入れ替えたポケモンがまだ枠にいるときだけ出す
  // (そのあと自分で枠を変えたなら、戻す先はもう意味がない)
  const u = PTS.undo;
  const canUndo = u && PT[u.i] && PT[u.i].key === u.key && !!PT[u.i].shadow === !!u.shadow;
  const head = `<div class="ptswbar"><button class="ptswbtn" ${PTS.busy ? 'disabled' : ''}` +
    ` title="いまの穴を埋められるポケモンを探して、どのメンバーと入れ替えると何匹減るかを出します">🔧 入れ替え候補</button>${range}` +
    // どの型を優先して並べているかを出す(タップで解除)。押した覚えのない並び順にならないように
    (PTS.want ? `<button class="ptswwant" style="--rc:${PT_ROLES[PTS.want].c}"` +
      ` title="この型を優先して並べています（タップで解除）">${PT_ROLES[PTS.want].t}を優先 ✕</button>` : '') +
    // メガカップだけ: メガシンカばかり候補に出てくるのを止める
    (cup && cup.slug.startsWith('mega')
      ? `<button class="ptswnomega" aria-pressed="${PTS.noMega}"` +
        ` title="メガシンカを候補から外します（メガ枠が決まっていて、残りの2匹を選びたいとき）">メガなし</button>` : '') +
    (canUndo ? `<button class="ptswundo" title="入れ替える前のポケモンに戻します">↩ 元に戻す</button>` : '') + '</div>';
  let body = '';
  if (PTS.busy) body = `<div class="ptswmsg">${PTS.msg || '計算中…'}</div>`;
  else if (PTS.rows && !PTS.rows.length) {
    // 探したけれど、いまより良くなる入れ替えが無かった＝ここが仕上がり
    const s = ptNowStat();
    body = `<div class="ptswdone"><b>${s.holes ? '✅ これ以上よくなる入れ替えはありません' : '✅ 穴なしで仕上がりました'}</b>` +
      `<small>いま 穴${s.holes}・勝率${Math.round(s.avg * 100)}％` +
      `（${PTS.range === 'all' ? '全ポケモン' : '環境上位'}から探した結果）</small></div>`;
  }
  else if (PTS.rows && PTS.rows.length) {
    const now = PTS.now;
    body = '<div class="ptswlist">' + PTS.rows.map((g, gi) => {
      const rows = g.cands.map((r, i) => {
        const mv = [r.mv.fast, r.mv.c1, r.mv.c2].filter(Boolean)
          .map(m => D.moves[m] ? D.moves[m].n : '').filter(Boolean).join(' / ');
        return `<button class="ptswrow" data-g="${gi}" data-i="${i}"` +
          ` title="${names[g.j]}を${r.name}に替えたときの診断結果です（タップで枠に入れます）">` +
          `<span class="ptswnm"><b>${shMark(r.name)}</b><small>${mv}</small></span>` +
          (r.role ? ptRoleChip(r.role.r) : '') +
          `<span class="ptswd"><small>穴</small>${now.holes}<em>→</em>` +
          `<b class="${r.holes < now.holes ? 'good' : ''}">${r.holes}</b></span>` +
          `<span class="ptswd"><small>勝率</small>${Math.round(now.avg * 100)}<em>→</em>` +
          `<b class="${r.avg > now.avg ? 'good' : ''}">${Math.round(r.avg * 100)}</b><small>％</small></span>` +
          `</button>`;
      }).join('');
      return `<div class="ptswgrp"><div class="ptswgh"><span class="pcolnum">${B.idxs[g.j] + 1}</span>` +
        `<b>${shMark(names[g.j])}</b>を替えるなら</div>${rows}</div>`;
    }).join('') +
      `<div class="ptswnote">タップすると、下に出ているわざのまま枠に入ります（わざは<b>マニュアル</b>に切り替わります）` +
      (PTS.scan ? '<br>' + (PTS.scan.short >= PTS.scan.pool
        ? `${PTS.scan.pool}匹すべてとくらべました`
        : `${PTS.scan.pool}匹から、環境上位＋穴に強そうな<b>${PTS.scan.short}匹</b>をくらべました`)
        : '') + '</div></div>';
  }
  box.innerHTML = head + body + ptSwapLogHtml();
  const btn = box.querySelector('.ptswbtn');
  if (btn) btn.onclick = () => runPtSwap();
  box.querySelectorAll('.ptswrange button').forEach(b => b.onclick = () => {
    if (b.dataset.v === String(PTS.range) || PTS.busy) return;
    PTS.range = b.dataset.v === 'all' ? 'all' : +b.dataset.v;
    runPtSwap();
  });
  const wt = box.querySelector('.ptswwant');
  if (wt) wt.onclick = () => { PTS.want = ''; runPtSwap(); };
  const nm = box.querySelector('.ptswnomega');
  if (nm) nm.onclick = () => {
    if (PTS.busy) return;
    PTS.noMega = !PTS.noMega;
    if (PTS.rows) runPtSwap(); else renderPtSwap();   // 候補を出す前なら押した状態だけ変える
  };
  const un = box.querySelector('.ptswundo');
  if (un) un.onclick = () => {
    const u = PTS.undo;
    PTS.undo = null;
    PT[u.i] = u.was;
    PTS.log.pop();                               // 記録も1つ戻す
    if (!PTS.log.length) PTS.start = null;
    if (u.auto && !ptAuto) { ptAuto = true; savePtAuto(); syncPtAuto(); }
    savePt();
    [0, 1, 2].forEach(i => syncPartySlot(i));
    run();
  };
  box.querySelectorAll('.ptswrow').forEach(el => el.onclick = () => {
    const g = PTS.rows[+el.dataset.g], r = g.cands[+el.dataset.i], pi = B.idxs[g.j];
    PTS.undo = { i: pi, was: PT[pi] ? { ...PT[pi] } : null, auto: ptAuto, key: r.key, shadow: r.shadow };
    // はじめの状態を控えて、入れ替えを記録に積む。続けて次の候補も出す
    if (!PTS.log.length) PTS.start = ptNowStat();
    PTS.log.push({ i: pi, from: names[g.j], to: r.name });
    PTS.chain = true;
    // 提案は「このわざ構成で戦ったら」の数字なので、オートのままだと構成を選び直して数字が変わる。
    // 残る2匹はいま出ている構成をそのまま欄に書き込んでからマニュアルへ切り替える
    // (こうすると、入れ替えた結果が提案どおりの数字になる＝表示と計算が食い違わない)
    if (ptAuto) {
      // 書き込むのは「診断で実際に使った構成」(usedPols)。ここで ptMvOf を通すと、
      // 前に手で選んで PT に残っていたわざのほうが優先され、オートで出ていた構成とすり替わる
      // (実際にチャーレムがサイコカッター型→カウンター型に変わり、提案の数字と食い違った)
      B.idxs.forEach((slot, j) => {
        if (!PT[slot] || !B.usedPols[j]) return;
        const mv = polToMv(PT[slot].key, B.usedPols[j]);
        PT[slot].fast = mv.fast; PT[slot].c1 = mv.c1; PT[slot].c2 = mv.c2 || '';
      });
      ptAuto = false; savePtAuto(); syncPtAuto();
    }
    PT[pi] = { key: r.key, ivMode: 'auto', shadow: r.shadow, maxLv: 51,
      fast: r.mv.fast, c1: r.mv.c1, c2: r.mv.c2 || '' };
    savePt();
    [0, 1, 2].forEach(i => syncPartySlot(i));
    run();
  });
}

// ---- ロケット団戦: あいての3枠(模擬戦で使う) ----
// RKT[i] = あいての手持ち1匹({key, fast, c1})。ステータスは種別の倍率で決まるので個体値は持たない
const RKT = [null, null, null];
const RKT_KEY = 'gbl_rocket_team';
try { const v = JSON.parse(localStorage.getItem(RKT_KEY)); if (Array.isArray(v)) v.forEach((m, i) => { if (i < 3) RKT[i] = m; }); } catch (e) {}
const saveRkt = () => { try { localStorage.setItem(RKT_KEY, JSON.stringify(RKT)); } catch (e) {} };
const rktName = m => m ? 'シャドウ' + D.pokemon[m.key].n : '';
// あいて1匹分の計算用設定(わざが未選択なら、おぼえるわざの先頭を使う)
// 特別なわざ(レガシー技)は打ってこないので候補から外す
function rktCfg(m, opt) {
  const { fasts, chargeds } = rkPool(m.key);
  const fast = m.fast && fasts.includes(m.fast) ? m.fast : fasts[0];
  const sp = m.c1 && chargeds.includes(m.c1) ? m.c1 : chargeds[0];
  // SPアタックを覚えないポケモン(進化前など)はノーマルアタックだけで戦う
  return rkCfg({ key: m.key, ivs: [15, 15, 15], level: 40, cap: 0, fast,
    charged: sp ? [sp] : [], throw: sp }, opt);
}

// あいての3枠(ポケモン検索＋わざ選択)
function buildFoeSlots() {
  const box = document.querySelector('#rkteam .foeslots');
  if (!box) return;
  box.innerHTML = [0, 1, 2].map(i => `<div class="pslot fslot" data-i="${i}">
    <div class="phd"><span class="pnum">${i + 1}匹目</span>
      <span class="fshadow" title="ロケット団のポケモンは必ずシャドウです"><i class="shadowmark"></i></span>
      <button class="pclr" title="この枠を空にする">×</button></div>
    <div class="sugg"><input type="text" placeholder="ポケモン名" autocomplete="off"><div class="sugg-list"></div></div>
    <div class="fbody" style="display:none">
      <select class="selFast" title="あいてのノーマルアタック"></select>
      <select class="selC1" title="あいてのSPアタック"></select>
      <div class="fstat"></div>
    </div>
  </div>`).join('');
  box.querySelectorAll('.fslot').forEach(el => {
    const i = +el.dataset.i;
    const inp = el.querySelector('input'), list = el.querySelector('.sugg-list');
    inp.addEventListener('compositionend', () => {
      const v = toKata(inp.value);
      if (v !== inp.value) inp.value = v;
      inp.dispatchEvent(new Event('input'));
    });
    inp.addEventListener('input', e => {
      if (!e.isComposing) {
        const v = toKata(inp.value);
        if (v !== inp.value) inp.value = v;
      }
      const q = toKata(inp.value.trim());
      if (!q) { list.style.display = 'none'; return; }
      // ロケット団はメガ・ゲンシを使ってこないので、あいての候補には出さない
      const hits = searchPk(q, k => !isMega(k));
      if (!hits.length) { list.style.display = 'none'; return; }
      list.innerHTML = hits.map(k => suggRow(k, ngOf(k))).join('');
      list.style.display = 'block';
      list.querySelectorAll('div[data-k]').forEach(d => d.onclick = () => {
        list.style.display = 'none';
        RKT[i] = { key: d.dataset.k, fast: null, c1: null };
        saveRkt(); syncFoeSlots(); run();
      });
    });
    document.addEventListener('click', e => { if (!el.contains(e.target)) list.style.display = 'none'; });
    el.querySelector('.pclr').onclick = () => { RKT[i] = null; saveRkt(); syncFoeSlots(); run(); };
    el.querySelectorAll('select').forEach(sel => sel.onchange = () => {
      if (!RKT[i]) return;
      // 空値=「自動(いちばんキツい)」。全通り試していちばんキツいわざで計算する
      RKT[i][sel.classList.contains('selFast') ? 'fast' : 'c1'] = sel.value || null;
      saveRkt(); syncFoeSlots(); run();
    });
  });
  syncFoeSlots();
}
// あいての枠の表示(わざの選択肢・実数値)を今の設定に合わせる
function syncFoeSlots() {
  document.querySelectorAll('#rkteam .fslot').forEach(el => {
    const m = RKT[+el.dataset.i];
    const fb = el.querySelector('.fbody');
    el.querySelector('input').value = m ? rktName(m) : '';   // 必ずシャドウなので名前もそう出す
    if (!m) { fb.style.display = 'none'; return; }
    fb.style.display = 'block';
    const cfg = rktCfg(m);
    const { fasts, chargeds } = rkPool(m.key);   // 特別なわざ(レガシー技)は打ってこない
    // 既定は「自動(いちばんキツい)」＝全通りのうちこちらにいちばんキツいわざで計算する。
    // 1対1(最悪ケース基準)と結果の基準がそろい、わざを決め打ちしたいときだけ選べばよい
    const auto = '<option value="">自動（いちばんキツい）</option>';
    const opts = (list, sel) => list.map(x => `<option value="${x}"${x === sel ? ' selected' : ''}>${D.moves[x].n}</option>`).join('');
    el.querySelector('.selFast').innerHTML = auto + opts(fasts, m.fast);
    el.querySelector('.selC1').innerHTML = chargeds.length ? auto + opts(chargeds, m.c1) : '';
    const st = PvpEngine.buildStats(D, cfg);
    // 実数値はシャドウ補正をかける前の値(ゲームの表示に合わせる)
    el.querySelector('.fstat').innerHTML =
      `${typeIcons(D.pokemon[m.key], 15)} CP${st.cp}／攻${st.baseAtk.toFixed(1)}・防${st.baseDef.toFixed(1)}・HP${st.hp}`;
  });
}

// ---- ロケット団戦 1対1: おすすめランキング ----
// ロケット団戦の目的は「いかに早く倒すか」なので、あいてを決めたらまず
// 「ノーマルアタックだけで攻撃したときにいちばん火力が出るポケモンとわざ」を並べる。
// 火力＝そのあいてに対するノーマルアタックのDPS(ダメージ÷秒)。画面と画像はDPT(＝DPS÷2・1ターン0.5秒あたり)で出す(2026-10-23タダシさん指示)。
// あいてのわざはランダムなので、倒され判定(⚠)は「いちばんキツいわざで来た場合」で見る。
const RKR = { view: 'power', shadow: true, mega: false, top: 10, cache: null, det: false };   // top=一覧に出す件数(既定10・20／30で広げる・2026-10-23タダシさん指示)   // det=枠内「⚙ 詳細」(敵硬直)の開閉

// ---- 「自分のポケモン」の追加(CPと個体値からPLを逆算して★登録リストに入れる) ----
// 保存先は★登録リストと同じ(gbl_mypoke)なので、追加したものは左右パネルからも呼び出せる
const RKM = { key: null, shadow: false };
// そのCPになりうるPLを探す(個体値が決まればふつう1つに定まる)
function levelsFromCP(key, cp, ivs) {
  const p = D.pokemon[key], hits = [];
  for (let l = 1; l <= 51; l += 0.5) {
    const m = D.cpm[String(l)];
    if (m && cpOf(p, ivs[0], ivs[1], ivs[2], m) === cp) hits.push(l);
  }
  return hits;
}
const rkmIvs = () => [0, 1, 2].map(k => {
  const v = +document.getElementById(['rkmA', 'rkmD', 'rkmH'][k]).value;
  return isNaN(v) ? 15 : Math.max(0, Math.min(15, v));
});
function renderRkMy() {
  const box = document.getElementById('rkmybody');
  const saved = loadMyPk();
  const p = RKM.key && D.pokemon[RKM.key];
  box.innerHTML = `
    <div class="sugg rkmysugg"><input type="text" placeholder="ポケモン名" autocomplete="off"><div class="sugg-list"></div></div>
    ${p ? `<div class="rkmysel">
      <button class="rkmyshadow" aria-pressed="${RKM.shadow}" title="シャドウとして計算する"><i class="shadowmark"></i></button>
      <b>${RKM.shadow ? SHADOWMK : ''}${p.n}</b>${typeIcons(p, 15)}</div>
    <div class="rkmyrow">
      <label for="rkmCP">CP</label><input type="number" id="rkmCP" min="10" inputmode="numeric" placeholder="例 2387">
      <label for="rkmA">攻</label><input type="number" id="rkmA" min="0" max="15" value="15" inputmode="numeric">
      <label for="rkmD">防</label><input type="number" id="rkmD" min="0" max="15" value="15" inputmode="numeric">
      <label for="rkmH">HP</label><input type="number" id="rkmH" min="0" max="15" value="15" inputmode="numeric">
    </div>
    <div class="rkmylv" id="rkmlv"></div>
    <button class="rkmyadd" id="rkmadd" disabled>ランキングに追加</button>` : ''}
    ${saved.length ? `<div class="rkmylist">${saved.map((m, k) => {
      const q = D.pokemon[m.key];
      if (!q) return '';
      const iv = m.ivMode === 'manual' && Array.isArray(m.mIvs) ? `${m.mIvs.join('/')} PL${m.mLevel}` : '理想個体値';
      return `<div class="rkmyrowsaved"><span>★${m.shadow ? SHADOWMK : ''}${q.n}<i>${iv}</i></span>
        <b class="rkmydel" data-del="${k}" title="消す">×</b></div>`;
    }).join('')}</div>` : ''}`;
  // ポケモンの検索
  const inp = box.querySelector('.rkmysugg input'), list = box.querySelector('.rkmysugg .sugg-list');
  inp.addEventListener('compositionend', () => { inp.value = toKata(inp.value); inp.dispatchEvent(new Event('input')); });
  inp.addEventListener('input', e => {
    if (!e.isComposing) inp.value = toKata(inp.value);
    const q = toKata(inp.value.trim());
    if (!q) { list.style.display = 'none'; return; }
    const hits = searchPk(q);
    if (!hits.length) { list.style.display = 'none'; return; }
    list.innerHTML = hits.map(k => suggRow(k, ngOf(k))).join('');
    list.style.display = 'block';
    list.querySelectorAll('div[data-k]').forEach(d => d.onclick = () => {
      RKM.key = d.dataset.k; RKM.shadow = false; renderRkMy();
    });
  });
  if (!p) return;
  box.querySelector('.rkmyshadow').onclick = () => { RKM.shadow = !RKM.shadow; renderRkMy(); };
  // CP・個体値を入れるたびにPLを逆算して出す(合わなければ追加させない)
  const lv = box.querySelector('#rkmlv'), add = box.querySelector('#rkmadd');
  const recalc = () => {
    const cp = +document.getElementById('rkmCP').value;
    if (!cp) { lv.textContent = ''; add.disabled = true; return; }
    const hits = levelsFromCP(RKM.key, cp, rkmIvs());
    if (!hits.length) {
      lv.innerHTML = '<span class="ng">CPと個体値の組み合わせが合いません</span>';
      add.disabled = true; return;
    }
    lv.innerHTML = `PL <b>${hits[hits.length - 1]}</b>` +
      (hits.length > 1 ? `<span class="rkrdim">（候補 ${hits.join(' / ')}・いちばん高いPLで計算します）</span>` : '');
    add.disabled = false;
  };
  ['rkmCP', 'rkmA', 'rkmD', 'rkmH'].forEach(id => document.getElementById(id).oninput = recalc);
  add.onclick = () => {
    const cp = +document.getElementById('rkmCP').value;
    const ivs = rkmIvs(), hits = levelsFromCP(RKM.key, cp, ivs);
    if (!hits.length) return;
    saveMyPkList([...loadMyPk(), { key: RKM.key, shadow: RKM.shadow, ivMode: 'manual', mIvs: ivs, mLevel: hits[hits.length - 1] }]);
    RKM.key = null; RKM.shadow = false;
    renderRkMy(); renderMyPk(); run();
  };
  box.querySelectorAll('.rkmydel').forEach(b => b.onclick = () => {
    const l = loadMyPk(); l.splice(+b.dataset.del, 1); saveMyPkList(l);
    renderRkMy(); renderMyPk(); run();
  });
}
document.getElementById('rkmytab').onclick = () => {
  const body = document.getElementById('rkmybody'), open = body.style.display === 'none';
  if (open) renderRkMy();
  body.style.display = open ? 'block' : 'none';
  document.getElementById('rkmytab').setAttribute('aria-expanded', open);
};

// ランキングの候補を作る。全ポケモン(理想個体値・PL上限)＋★登録リスト(自分の個体)
function rkCandidates() {
  const out = [];
  for (const key of KEYS) {
    const mega = isMega(key);
    if (mega && !RKR.mega) continue;
    out.push({ key, shadow: false, ivs: [15, 15, 15], level: 50 });
    // シャドウは攻撃1.2倍で火力が出るぶん、ロケット団戦の主力になりやすい
    if (RKR.shadow && D.pokemon[key].shadow && !mega) out.push({ key, shadow: true, ivs: [15, 15, 15], level: 50 });
  }
  // ★登録リスト(自分の強化段階・個体値)も混ぜる。行には★を付けて見分けられるようにする
  loadMyPk().forEach(m => {
    if (!D.pokemon[m.key]) return;
    const b = ptBase(m, 0);
    out.push({ key: m.key, shadow: !!m.shadow, ivs: b.ivs, level: b.level, megaLv: b.megaLv, mine: true, fixFast: m.fast || null });
  });
  return out;
}
// あいて1匹に対するランキングを作る(1対1画面用。わざは全通りで最悪ケースを見る)
function rkRanking() { return rkRankFor({ key: S[1].key }, false); }
// foe = {key, fast, c1}。respectPicked=true なら指定済みのわざだけに絞る(模擬戦の枠を尊重)
function rkRankFor(foe, respectPicked) {
  const foeBase = rkCfg({ key: foe.key, ivs: [15, 15, 15], level: 40, cap: 0,
    fast: rkPool(foe.key).fasts[0], charged: [], throw: null });
  const foeSt = PvpEngine.buildStats(D, foeBase);
  const combos = rkSuggCombos(respectPicked ? foe : { key: foe.key });
  const rows = [];
  for (const c of rkCandidates()) {
    const me = { key: c.key, ivs: c.ivs, level: c.level, shadow: c.shadow, cap: 0, megaLv: megaLvOf(c) };
    const st = PvpEngine.buildStats(D, me);
    const fasts = c.fixFast && D.moves[c.fixFast] ? [c.fixFast] : movePool(c.key).fasts;
    let best = null;
    for (const id of fasts) {
      const mv = D.moves[id];
      const dmg = PvpEngine.damage(D, mv, { ...st, buffs: [0, 0] }, { ...foeSt, buffs: [0, 0] });
      const dps = dmg / (mv.tn * 0.5);
      if (!best || dps > best.dps) best = { id, mv, dmg, dps };
    }
    if (!best) continue;
    rows.push({ ...c, me, st, fast: best.id, dmg: best.dmg, dps: best.dps });
  }
  rows.sort((a, b) => b.dps - a.dps || a.key.localeCompare(b.key));
  // 上位だけ実際にシミュレートして「先に倒されないか」を見る(全部やると重いので絞る)。
  // ただし★登録リストの自分の個体は、順位が下でも必ず調べる(必ず一覧に出すため)
  const CHECK = 160;
  rows.filter((r, i) => i < CHECK || r.mine).forEach(r => {
    // SPアタックは撃たない(ノーマルアタックだけで攻撃する前提)。
    // こちらがSPを撃たないぶん、シールド2枚はまるごとあいてのSPを防ぐのに使える
    const L = { ...r.me, fast: r.fast, charged: [], shields: 2, timing: 'shots', shotPlan: [], shotRest: null };
    // 勝ち負けを分けるのは主に「あいてのノーマルアタックがどれか」なので、そこでまとめる
    const byFast = new Map();
    for (const c of combos) {
      const res = PvpEngine.simulate(D, L,
        { ...foeBase, fast: c.fast, charged: c.throw ? [c.throw] : [], throw: c.throw }, SIMOPT);
      const cur = byFast.get(c.fast);
      if (!cur || rkWorstScore(res) < rkWorstScore(cur)) byFast.set(c.fast, res);
    }
    const list = [...byFast.entries()].map(([f, res]) => ({ f, res, win: res.winner === 0 }));
    r.nFast = list.length;
    r.nWin = list.filter(x => x.win).length;
    r.win = r.nWin === list.length;
    r.loseTo = list.filter(x => !x.win).map(x => D.moves[x.f].n);
    // 秒数は「勝てる中でいちばん遅いケース」＝安全側で出す
    const wins = list.filter(x => x.win);
    const show = (wins.length ? wins : list).reduce((a, b) => rkWorstScore(a.res) < rkWorstScore(b.res) ? a : b);
    r.turns = rkClock(show.res);   // 表示する秒数はSPの待ち時間込みの実時間
    r.myPct = Math.round(show.res.final[0].hp / show.res.final[0].hpMax * 100);
    r.foePct = Math.round(show.res.final[1].hp / show.res.final[1].hpMax * 100);
    r.anyWin = wins.length > 0;
    r.checked = true;
  });
  return rows;
}

// ---- 模擬戦: おすすめ提案(「どのポケモンを使えばいいか」が思いつかない人向け) ----
// じぶんの枠の上の「高火力 / 高火力＋安定」タブを押した状態で枠の入力欄をタップすると、
// 同じ順番のあいて(1匹目↔1匹目…)への対策トップ5を出す。基準は1対1のランキングと同じ
const RKS = { mode: null, cache: new Map() };
// あいての枠のわざ指定を尊重した全通り(未指定=自動はおぼえるわざ全部)
function rkSuggCombos(f) {
  const pool = rkPool(f.key);
  const fl = f.fast && pool.fasts.includes(f.fast) ? [f.fast] : pool.fasts;
  const sl = f.c1 && pool.chargeds.includes(f.c1) ? [f.c1]
    : (pool.chargeds.length ? pool.chargeds : [null]);
  const out = [];
  for (const fa of fl) for (const sp of sl) out.push({ fast: fa, throw: sp });
  return out;
}
// あいて1匹へのランキング(キャッシュ付き。★登録や絞り込みが変わったら作り直す)
function rkSlotRank(foe) {
  // ⚠ SIMOPT.buffMode(能力変化わざ)を入れないと、⚙詳細で切り替えても前の設定の結果が出る(2026-09-05)
  const sig = JSON.stringify([foe.key, foe.fast, foe.c1, RK.kind, RKR.shadow, RKR.mega, loadMyPk(), SIMOPT.buffMode]);
  if (!RKS.cache.has(sig)) {
    if (RKS.cache.size > 8) RKS.cache.clear();
    RKS.cache.set(sig, rkRankFor(foe, true));
  }
  return RKS.cache.get(sig);
}
// 枠 i の入力欄の下に、あいて i への対策トップ5を出す
function rkShowSugg(i, el) {
  if (RKS.mode === null) return false;
  const list = el.querySelector('.sugg-list');
  const foe = RKT[i];
  if (!foe) {
    list.innerHTML = `<div class="rksgnote">あいての${i + 1}匹目を入れると、対策トップ5が出ます</div>`;
    list.style.display = 'block';
    return true;
  }
  const rows = rkSlotRank(foe);
  const safe = RKS.mode === 'safe';
  const cand = (safe ? rows.filter(r => r.checked && r.win) : rows).slice(0, 5);
  const hd = `<div class="rksgnote">${shMark(rktName(foe))} への対策トップ5${safe ? '（先に倒されない）' : ''}</div>`;
  if (!cand.length) {
    list.innerHTML = hd + '<div class="rksgnote">先に倒されない候補が見つかりません（「高火力」を見てください）</div>';
    list.style.display = 'block';
    return true;
  }
  list.innerHTML = hd + cand.map((r, k) => {
    const p = D.pokemon[r.key];
    const warn = r.checked && !r.win;
    return `<div class="rksgrow" data-k="${k}" title="${warn ? 'あいてのわざ次第で先に倒されます' : ''}">
      <b class="rksgno">${k + 1}</b>
      <span class="rksgnm">${r.mine ? '<span class="rkrmine">★</span>' : ''}${r.shadow ? '<i class="shadowmark"></i>' : ''}${p.n}</span>${typeIcons(p, 15)}
      <span class="rksgmv">${mvChip(D.moves[r.fast].n, 12)}</span>
      <span class="rksgdps" title="1ターン（0.5秒）あたりのダメージ">${warn ? '⚠' : ''}<small>DPT</small>${(r.dps / 2).toFixed(2)}</span>
    </div>`;
  }).join('');
  list.style.display = 'block';
  list.querySelectorAll('.rksgrow').forEach(row => row.onclick = () => {
    const r = cand[+row.dataset.k];
    list.style.display = 'none';
    // ★の個体は登録リストの内容(個体値・PL)ごと、それ以外は理想個体値で枠に入れる
    const saved = r.mine ? loadMyPk().find(m => m.key === r.key && !!m.shadow === r.shadow) : null;
    PT[i] = saved ? { ...saved } : { key: r.key, ivMode: 'auto', shadow: r.shadow, maxLv: 51 };
    // 評価に使ったノーマルアタックをそのまま模擬戦のわざにする(表示と結果を食い違わせない)
    RBM[i] = { ...rbmDefault(r.key), fast: r.fast };
    saveRbm(); savePt(); syncPartySlot(i); run();
  });
  return true;
}

// ---- 模擬戦: 「⚙ 詳細」パネル ----
// 使う頻度の低い設定(確率わざ・じぶんの個体値とPL・あいてのわざランダム)をここへ集めて、
// トップの画面をすっきりさせる。確率わざの設定(#gopt)は模擬戦のあいだこのパネルへ移動する
const RKD = { open: false };
function renderRkDetail() {
  const box = document.getElementById('rkdetail');
  const tab = document.getElementById('rkdetailtab');
  if (!box || !tab) return;
  tab.setAttribute('aria-expanded', RKD.open);
  box.style.display = RKD.open ? 'block' : 'none';
  if (!RKD.open) return;
  const body = box.querySelector('.rkdbody');
  // じぶんの個体値・PL(既定は理想個体値=PL50・100%。枠にポケモンが居るときだけ出す)
  const ivRow = i => {
    const m = PT[i];
    const man = m.ivMode === 'manual' && m.mIvs;
    const iv = man ? m.mIvs : [15, 15, 15];
    const lv = man ? m.mLevel : 50;
    return `<div class="rkdrow rkdiv" data-i="${i}"><span class="lbl">${i + 1}匹目</span>
      <button class="rkdideal" aria-pressed="${!man}" title="PL50・個体値100%に戻す">理想個体値</button>
      <label>攻<input type="number" class="dA" min="0" max="15" value="${iv[0]}" inputmode="numeric"></label>
      <label>防<input type="number" class="dD" min="0" max="15" value="${iv[1]}" inputmode="numeric"></label>
      <label>HP<input type="number" class="dH" min="0" max="15" value="${iv[2]}" inputmode="numeric"></label>
      <label>PL<input type="number" class="dL" min="1" max="51" step="0.5" value="${lv}" inputmode="decimal"></label>
    </div>`;
  };
  const myRows = [0, 1, 2].filter(i => PT[i]).map(ivRow).join('');
  const anyFoe = [0, 1, 2].some(i => RKT[i]);
  body.innerHTML =
    (myRows ? `<div class="rkdttl">じぶんの個体値・PL</div>${myRows}` : '') +
    (anyFoe ? `<div class="rkdttl">あいてのわざを🎲でランダムに引き直す</div>
      <div class="rkdrow">${[0, 1, 2].map(i =>
        `<button class="rkdrand" data-i="${i}" ${RKT[i] ? '' : 'disabled'}>🎲 ${i + 1}匹目</button>`).join('')}</div>` : '');
  // 個体値・PLの入力: 変えたらﾏﾆｭｱﾙ扱い。「理想個体値」で既定に戻す
  body.querySelectorAll('.rkdiv').forEach(row => {
    const i = +row.dataset.i;
    const commit = () => {
      const n = (sel, lo, hi, st) => {
        const el2 = row.querySelector(sel);
        let v = +el2.value || 0;
        if (st) v = Math.round(v * 2) / 2; else v = Math.round(v);
        v = Math.min(hi, Math.max(lo, v));
        el2.value = v;
        return v;
      };
      PT[i].ivMode = 'manual';
      PT[i].mIvs = [n('.dA', 0, 15), n('.dD', 0, 15), n('.dH', 0, 15)];
      PT[i].mLevel = n('.dL', 1, 51, true);
      savePt(); syncPartySlot(i); renderRkDetail(); run();
    };
    row.querySelectorAll('input').forEach(inp => inp.onchange = commit);
    row.querySelector('.rkdideal').onclick = () => {
      PT[i].ivMode = 'auto'; PT[i].mIvs = null; PT[i].mLevel = null;
      savePt(); syncPartySlot(i); renderRkDetail(); run();
    };
  });
  // あいてのわざランダム(おぼえるわざから引き直す。ロケット団はランダムに打ってくる)
  body.querySelectorAll('.rkdrand').forEach(b => b.onclick = () => {
    const i = +b.dataset.i;
    if (!RKT[i]) return;
    const { fasts, chargeds } = rkPool(RKT[i].key);
    const pickRnd = list => list.length ? list[Math.floor(Math.random() * list.length)] : null;
    RKT[i].fast = pickRnd(fasts);
    RKT[i].c1 = pickRnd(chargeds);
    saveRkt(); syncFoeSlots(); run();
  });
}

function runRkRank() {
  const box = document.getElementById('rkrank');
  const body = box.querySelector('.rkrbody');
  // 何のランキングかが一目で分かるように見出しを出す
  document.getElementById('rkranktitle').innerHTML = 'ノーマルアタック火力ランキング' +
    (RKR.view === 'safe' ? '<small>先に倒されないものだけ</small>' : '');
  updateUrl();
  // 計算し直すあいだは画像の保存を出さない（前のあいて・絞り込みの数字で保存されないように・2026-10-23点検）
  RKR.img = null; rkSaveSync();
  if (!S[1].key) { body.innerHTML = '<div class="mtnote">あいてのポケモンを選ぶとランキングが出ます</div>'; return; }
  body.innerHTML = '<div class="mtprog">計算中…</div>';
  setTimeout(() => {
    const all = RKR.cache = rkRanking();
    // 全体での順位を持たせてから絞る(自分の個体が圏外でも、本当の順位のまま出せるように)
    const ranked = (RKR.view === 'safe' ? all.filter(r => r.checked && r.win) : all)
      .map((r, i) => ({ ...r, rank: i + 1 }));
    RKR.ranked = ranked;
    if (!ranked.length) {
      RKR.img = null; rkSaveSync();
      body.innerHTML = '<div class="mtnote">' + (RKR.view === 'safe'
        ? '<b>先に倒されずに勝てる</b>候補がありません（SPアタックを使うなら「シミュレート」か模擬戦へ）'
        : '候補がありません') + '</div>';
      return;
    }
    // 画像に使う上位10匹（画面の順位・数字と同じもの。圏外の★個体は入れない）
    RKR.img = ranked.slice(0, 10);
    rkRenderList();
  }, 20);
}
// 一覧を描く（件数の切り替えでは計算し直さず、ここだけ呼ぶ）
function rkRenderList() {
  const body = document.querySelector('#rkrank .rkrbody'), ranked = RKR.ranked || [];
  const list = ranked.slice(0, RKR.top)
    .concat(ranked.slice(RKR.top).filter(r => r.mine));   // ★自分の個体は圏外でも必ず出す
  body.innerHTML = list.map((r, i) => rkRankCard(r, i)).join('');
  rkFit(body);
  rkSaveSync();
  body.querySelectorAll('.rkrcard').forEach(el => el.onclick = () => {
    const r = list[+el.dataset.i];
    applyMyPk(0, { key: r.key, fast: r.fast, shadow: r.shadow,
      ivMode: r.mine ? 'manual' : 'auto', mIvs: r.mine ? r.ivs : null, mLevel: r.mine ? r.level : null }, true);
    RKR.view = 'sim'; syncRocket(); applyMode(); run();
  });
}
// 負けるあいてのわざ名を短くまとめる（2026-10-14タダシさん指示）。
// 「めざめるパワー（ひこう）・めざめるパワー（じめん）」→「めざめるパワー（ひこう・じめん）」。括弧の中がタイプなら共通の並びにそろえる
// 名前・わざの行が枠に収まらないときだけ、実際の幅を測って字を少しずつ小さくする（全行の高さをそろえるため・2026-10-14）
function rkFit(root) {
  // 9pxまで縮めても入らない名前は、名前の終わりを「…」にする（全文は長押し）
  const over = el => { const t = el.querySelector('.rkrnm'); return t ? t.scrollWidth > t.clientWidth + 1 : el.scrollWidth > el.clientWidth + 1; };
  root.querySelectorAll('.rkrname, .rkrmv').forEach(el => {
    if (!el.clientWidth) return;
    let fs = parseFloat(getComputedStyle(el).fontSize), n = 0;
    while (over(el) && fs > 9 && n++ < 10) { fs -= 0.6; el.style.fontSize = fs + 'px'; }
  });
}
// ---- ロケット団 1対1ランキングの画像（2026-10-23タダシさん選択の案B「タイムアタック風の横棒」・1920×1440） ----
// 行＝順位・名前とわざ・火力の横棒(DPT＝1ターン0.5秒あたり)・右端に倒すまでの秒数。数字は画面の行と同じもの（RKR.img）
let RK_LOGO = '';
const RK_FLAME = 'M348 8C362 130 400 232 452 330C512 442 566 536 572 640C575 700 560 742 540 772C566 700 566 620 552 556C596 596 640 660 656 726C672 668 682 610 676 548C724 610 768 686 782 772C800 884 700 1010 470 1018C250 1026 30 962 14 812C2 700 60 596 132 520C124 590 138 650 168 700C168 620 196 540 244 486C244 546 258 596 282 634C300 566 292 486 268 410C238 314 262 150 348 8Z';
const rkDevClean = () => { try { return !!(window.GonaviDev && window.GonaviDev()); } catch (e) { return false; } };
function rkSaveSync() {
  const row = document.getElementById('rksaverow');
  if (!row) return;
  const on = !!(RKR.img && RKR.img.length && RKR.view !== 'sim');
  row.style.display = on ? '' : 'none';
  // 件数の切り替え（11位より下があるときだけ）
  const cnt = document.getElementById('rkcnt'), more = on && (RKR.ranked || []).length > 10;
  cnt.style.display = more ? '' : 'none';
  cnt.querySelectorAll('button').forEach(b => {
    const n = +b.dataset.n;
    b.setAttribute('aria-pressed', String(n === RKR.top));
    b.style.display = n === 10 || (RKR.ranked || []).length > n - 10 ? '' : 'none';
    b.onclick = () => { RKR.top = n; rkRenderList(); };
  });
  // 画面にも同じランキング画像を出す
  const view = document.getElementById('rkimgview');
  view.style.display = on ? '' : 'none';
  view.innerHTML = on ? rkImgSVG() : '';
  const btn = document.getElementById('rksave');
  btn.textContent = rkDevClean() ? '📷 画像を保存（ロゴなし・開発者）' : '📷 画像を保存';
  btn.onclick = rkSaveImage;
  if (on && !RK_LOGO) fetch('/assets/icons/home/icon-192.png').then(r => r.blob()).then(b => new Promise(res => {
    const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b);
  })).then(u => { RK_LOGO = u; rkSaveSync(); }).catch(() => {});   // ロゴが届いたら画面の画像も描き直す
}
// 見出しの前書き: 「リーダー シエラ 2匹目」のように、選んでいる人と何匹目かが分かれば添える
function rkImgWho(foeKey) {
  const sp = rkSpec(), list = (window.ROCKET_ROSTER && ROCKET_ROSTER.list && ROCKET_ROSTER.list[RK.kind]) || [];
  const w = Array.isArray(list) ? list.find(x => x.id === RK.who) : null;
  if (!w) return sp.name;
  const at = (w.slots || []).findIndex(sl => (sl || []).includes(foeKey));
  // 選んだ人の手持ちに入っていないあいて（自分で選び直した等）は、人の名前を出さない（別の人の手持ちに見えるため・2026-10-23点検）
  if (at < 0) return sp.name;
  if (RK.kind === 'boss') return `${sp.name} ${at + 1}匹目`;   // 「サカキ サカキ」と重ねない
  return RK.kind === 'grunt' ? `${sp.name}（${w.name}）${at + 1}匹目` : `${sp.name} ${w.name} ${at + 1}匹目`;
}
function rkImgSVG() {
  const W = 1920, H = 1440, rows = RKR.img || [], esc = escH;
  const tw = (str, fs) => [...String(str)].reduce((a, ch) => a + (ch.charCodeAt(0) > 255 ? fs : fs * 0.62), 0);
  const foe = D.pokemon[S[1].key], clean = rkDevClean();
  const MD = { 1: '#ffd873', 2: '#dfe8f2', 3: '#e8a06a' };
  const C1 = '#F1A062';
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="'Hiragino Kaku Gothic ProN','Hiragino Sans',system-ui,sans-serif"><defs>
<linearGradient id="rki-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151628"/><stop offset="1" stop-color="#0b1023"/></linearGradient>
<radialGradient id="rki-tint" cx=".12" cy="0" r="1"><stop offset="0" stop-color="#ff6b6b" stop-opacity=".16"/><stop offset=".55" stop-color="#ff6b6b" stop-opacity="0"/></radialGradient>
<linearGradient id="rki-barh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9b5a2e"/><stop offset=".55" stop-color="${C1}"/><stop offset="1" stop-color="#ffd6a8"/></linearGradient>
<linearGradient id="rki-chip" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9a9a"/><stop offset="1" stop-color="#d64040"/></linearGradient>
<linearGradient id="rki-hl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".25" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="rki-ul" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff6b6b"/><stop offset="1" stop-color="#ff6b6b" stop-opacity="0"/></linearGradient>
<linearGradient id="rki-edge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7a7a"/><stop offset=".5" stop-color="#4f8dff"/><stop offset="1" stop-color="#8a7bff"/></linearGradient>
<linearGradient id="rki-gmega" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d63384"/><stop offset="1" stop-color="#7a3cc4"/></linearGradient></defs>
<rect x="3" y="3" width="${W - 6}" height="${H - 6}" rx="34" fill="url(#rki-bg)"/><rect x="3" y="3" width="${W - 6}" height="${H - 6}" rx="34" fill="url(#rki-tint)"/>
<rect x="3" y="3" width="${W - 6}" height="${H - 6}" rx="34" fill="none" stroke="url(#rki-edge)" stroke-width="6"/>`;
  // 右上: 絞り込みの札（先に幅を決める＝見出しがここに重ならないように字の大きさを合わせるため・2026-10-23点検）
  const pills = [];
  if (RKR.shadow) pills.push({ t: 'シャドウ含む', fill: '#7c3aed', flame: true });
  if (RKR.mega) pills.push({ t: 'メガ・ゲンシ含む', fill: 'url(#rki-gmega)' });
  let px = W - 70 - (clean ? 0 : 128);
  for (const p2 of pills.reverse()) {
    const pfs = 31, ph = 60, py = 92, padL = p2.flame ? 58 : 24, pw = tw(p2.t, pfs) + padL + 24;
    px -= pw;
    s += `<rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="${ph / 2}" fill="${p2.fill}"/><rect x="${px}" y="${py}" width="${pw}" height="${ph / 2}" rx="${ph / 4}" fill="url(#rki-hl)" opacity=".5"/>`;
    if (p2.flame) s += `<path d="${RK_FLAME}" transform="translate(${px + 16},${py + 9}) scale(${40 / 1024})" fill="#fff"/>`;
    s += `<text x="${px + padL}" y="${py + ph / 2 + 11}" font-size="${pfs}" font-weight="800" fill="#fff">${esc(p2.t)}</text>`;
    px -= 16;
  }
  const headR = px - 10;   // 見出しが使える右端
  // 見出し（長い名前や札が2つのときは字を小さくして、右上の札に重ねない）
  const t1 = foe ? foe.n : '', t2 = 'を倒すノーマルアタック';
  const headW = f => 72 + f * 0.87 + tw(t1, f) + 8 + tw(t2, f) + 26 + 150 * f / 62;
  let fs = 62; while (headW(fs) > headR && fs > 36) fs -= 2;
  const fl = fs * 0.87, w1 = tw(t1, fs) + fl, w2 = tw(t2, fs), cw = 150 * fs / 62, ch = 56 * fs / 62;
  s += `<text x="72" y="74" font-size="26" font-weight="700" fill="#8b96c2" letter-spacing="6">ポケモンGO ロケット団対策 ／ ${esc(rkImgWho(S[1].key))}</text>
<path d="${RK_FLAME}" transform="translate(72,${152 - fs * 0.86}) scale(${fs / 1024 * 0.95})" fill="#b06cff"/>
<text x="${72 + fl}" y="152" font-size="${fs}" font-weight="800" fill="url(#rki-chip)">${esc(t1)}</text>
<text x="${72 + w1 + 8}" y="152" font-size="${fs}" font-weight="800" fill="#fff">${t2}</text>
<rect x="${72 + w1 + 8 + w2 + 26}" y="${152 - ch + 8}" width="${cw}" height="${ch}" rx="13" fill="url(#rki-chip)"/><rect x="${72 + w1 + 8 + w2 + 26}" y="${152 - ch + 8}" width="${cw}" height="${ch * 0.46}" rx="13" fill="url(#rki-hl)"/>
<text x="${72 + w1 + 8 + w2 + 26 + cw / 2}" y="${152 - ch * 0.16}" font-size="${32 * fs / 62}" font-weight="800" fill="#2a0b0b" text-anchor="middle">TOP10</text>
<rect x="72" y="176" width="640" height="5" rx="2.5" fill="url(#rki-ul)"/>`;
  if (RKR.view === 'safe') s += `<text x="72" y="222" font-size="24" font-weight="700" fill="#8b96c2">先に倒されないものだけ</text>`;
  if (!clean) {
    const lg = 88, bm = W - 72 - lg / 2;
    if (RK_LOGO) s += `<image href="${RK_LOGO}" x="${bm - lg / 2}" y="30" width="${lg}" height="${lg}" opacity=".92"/>`;
    s += `<text x="${bm}" y="${30 + lg + 26}" font-size="22" font-weight="700" fill="#8b96c2" text-anchor="middle" opacity=".92">gonavi.jp</text>`;
  }
  // 行
  const L = 72, R = W - 72, T = 272, rowH = 110, nameW = 450, timeW = 300, bL = L + 98 + nameW, bR = R - timeW - 30;
  const dpts = rows.map(r => r.dps / 2), mx = Math.max(...dpts, 1), mn = Math.min(...dpts, mx);
  const v0 = Math.max(0, Math.floor(mn * 0.55)), v1 = mx * 1.08, x = v => bL + (v - v0) / (v1 - v0) * (bR - bL);
  s += `<text x="${bR}" y="${T - 14}" font-size="22" font-weight="700" fill="#6b76a3" text-anchor="end">ノーマルアタックの火力（DPT＝0.5秒あたり）</text>
<text x="${R - 20}" y="${T - 14}" font-size="22" font-weight="700" fill="#6b76a3" text-anchor="end">倒すまで</text>`;
  rows.forEach((r, i) => {
    const p = D.pokemon[r.key], mv = D.moves[r.fast], y0 = T + i * rowH, cy = y0 + rowH / 2, n = r.rank || i + 1;
    const sp = (p.eq || []).includes(r.fast), warn = r.checked && !r.win;
    s += `<rect x="${L}" y="${y0 + 8}" width="${R - L}" height="${rowH - 16}" rx="18" fill="${i % 2 ? '#141b36' : '#18203f'}"/>`;
    const md = MD[n];
    s += `<rect x="${L + 14}" y="${cy - 30}" width="62" height="60" rx="14" fill="${md || '#232c55'}"/><text x="${L + 45}" y="${cy + 12}" font-size="30" font-weight="900" fill="${md ? '#2a1a00' : '#cfd6f0'}" text-anchor="middle">${n}</text>`;
    const nx = L + 98;
    // ★＝★登録リストの自分の個体（画面と同じ印・2026-10-23点検）
    const star = r.mine ? 34 : 0, fl = r.shadow ? 30 : 0;
    let nfs = 34; while (tw(p.n, nfs) + fl + star > nameW - 10 && nfs > 20) nfs -= 2;
    if (r.mine) s += `<text x="${nx}" y="${cy - 4}" font-size="${nfs}" font-weight="900" fill="#ffd54a">★</text>`;
    if (r.shadow) s += `<path d="${RK_FLAME}" transform="translate(${nx + star},${cy - 4 - nfs * 0.9}) scale(${nfs / 1024 * 0.95})" fill="#b06cff"/>`;
    s += `<text x="${nx + star + fl}" y="${cy - 4}" font-size="${nfs}" font-weight="800" fill="#eef1fb">${esc(p.n)}</text>`;
    let sub = warn ? (r.anyWin ? `⚠負け：${rkLoseNames(r.loseTo)}` : '⚠どのわざでも負け') : '';
    // わざ名と「負け」が棒の手前に収まるように、字を小さく・それでも入らなければ末尾を「…」に（2026-10-23点検）
    const mvt = mv.n + (sp ? '*' : ''), room = bL - nx - 24;
    let mfs = 22; while (tw(mvt, mfs) + (sub ? 14 + tw(sub, mfs) : 0) > room && mfs > 16) mfs -= 1;
    while (sub && tw(mvt, mfs) + 14 + tw(sub, mfs) > room && sub.length > 4) sub = sub.slice(0, -2) + '…';
    s += `<text x="${nx}" y="${cy + 30}" font-size="${mfs}" font-weight="700" fill="${sp ? '#ff9750' : '#8b96c2'}">${esc(mvt)}<tspan fill="#ff7a7a" dx="14">${esc(sub)}</tspan></text>`;
    const bx2 = x(r.dps / 2);
    s += `<rect x="${bL}" y="${cy - 16}" width="${Math.max(4, bx2 - bL)}" height="32" rx="16" fill="url(#rki-barh)"/><rect x="${bL}" y="${cy - 16}" width="${Math.max(4, bx2 - bL)}" height="14" rx="7" fill="url(#rki-hl)"/>
<text x="${bx2 + 14}" y="${cy + 10}" font-size="26" font-weight="800" fill="#fff">${(r.dps / 2).toFixed(2)}</text>`;
    const sec = r.checked && r.anyWin ? `⏱${(r.turns / 2).toFixed(1)}<tspan font-size="28">秒</tspan>` : '—';
    s += `<text x="${R - 20}" y="${cy + 18}" font-size="52" font-weight="900" fill="${warn ? '#ff9a7a' : '#ffd678'}" text-anchor="end">${sec}</text>`;
  });
  return s + '</svg>';
}
function rkSaveImage() {
  if (!RKR.img || !RKR.img.length) return;
  const W = 1920, H = 1440;
  const url = URL.createObjectURL(new Blob([rkImgSVG()], { type: 'image/svg+xml;charset=utf-8' }));
  const img = new Image();
  img.onload = () => {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    cv.getContext('2d').drawImage(img, 0, 0, W, H);
    URL.revokeObjectURL(url);
    cv.__rounded = true;   // 四隅は SVG 側で丸めて描いているので snap.js で二重に切らせない
    const foe = D.pokemon[S[1].key];
    const name = `ロケット団対策ランキング_${foe ? foe.n : ''}${RKR.shadow ? '_シャドウ' : ''}${RKR.mega ? '_メガ・ゲンシ' : ''}${RKR.view === 'safe' ? '_先に倒されない' : ''}_TOP10_1920x1440.png`;
    // ⚠ 押した瞬間に保存しない。見本を見せてから「保存する」（全ツール共通・iPhoneが保存を断るため）
    if (window.GonaviSnap && GonaviSnap.preview) { GonaviSnap.preview(cv, name); return; }
    cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, 'image/png');
  };
  img.src = url;
}
function rkLoseNames(list) {
  const grp = new Map();
  for (const nm of list) {
    const m = /^(.+?)（(.+)）$/.exec(nm);
    const base = m ? m[1] : nm;
    if (!grp.has(base)) grp.set(base, []);
    if (m) grp.get(base).push(m[2]);
  }
  return [...grp].map(([base, subs]) => {
    if (!subs.length) return base;
    const s2 = typeof sortTypes === 'function' ? sortTypes(subs.slice(), x => x) : subs;
    return `${base}（${s2.join('・')}）`;
  }).join('・');
}
function rkRankCard(r, i) {
  const n = r.rank || i + 1;   // 全体での順位(圏外の自分の個体もこの順位で出す)
  const p = D.pokemon[r.key];
  const mv = D.moves[r.fast];
  const nm = (r.shadow ? 'シャドウ' : '') + p.n;
  const warn = r.checked && !r.win;
  // ⚠は「あいてのどのわざで負けるか」の左に付ける。
  // わざ名の前に付けると、こちらのわざが悪いように読めてしまう(ローブシンのはっけい等)
  const num = !r.checked ? '<span class="rkrdim">—</span>'
    : r.anyWin ? `<b${warn ? ' class="warn"' : ''}>${(r.turns / 2).toFixed(1)}</b>秒`
    : '<span class="rkrdim">—</span>';   // 全部負けるなら秒数に意味がない
  const sub = !r.checked ? ''
    : r.win ? `残HP${r.myPct}%`
    // 「負け」を先に書く（多すぎて2行目で切れても、負けることは必ず見える・全文は長押し）
    : r.anyWin ? (t => `<span class="ng" title="${t}だと負け">⚠️負け：${t}</span>`)(rkLoseNames(r.loseTo))
    : `<span class="ng">⚠️どのわざでも負け</span>`;
  return `<div class="rkrcard${warn ? ' warn' : ''}" data-i="${i}">
    <div class="rkrank ${n === 1 ? 'r1' : n === 2 ? 'r2' : n === 3 ? 'r3' : ''}">${n}</div>
    <div class="rkrmain">
      <div class="rkrname${(L => L >= 12 ? ' long xl' : L >= 10 ? ' long' : '')(p.n.length + (r.shadow ? 1 : 0) + (r.mine ? 1 : 0))}">${r.mine ? '<span class="rkrmine" title="★登録リストの個体">★</span>' : ''}
        ${r.shadow ? '<i class="shadowmark"></i>' : ''}<span class="rkrnm" title="${nm}">${p.n}</span>${typeIcons(p, 15)}</div>
      <div class="rkrmv">${mvChip(mv.n)}
        <span class="rkrdim">${r.mine ? `個体値${r.ivs.join('/')} PL${r.level}` : ''}</span></div>
    </div>
    <div class="rkrnum"><span class="rkrtop"><i class="rkrdps" title="1ターン（0.5秒）あたりのダメージ（DPT）">${(r.dps / 2).toFixed(2)}DPT</i>${num}</span><small>${sub}</small></div>
  </div>`;
}

// ---- ロケット団戦: 模擬戦 ----
// ans  = 決断への答え（キーは rbKey。決めていない場面は「おまかせ」でAIが判断する）
// step = 見かた。true=バトル（1ターン=0.5秒で再生し、決断で止まる）／false=結果だけ（一気に出す）
// rseed=バトルごとの乱数の種(2026-09-01タダシさん指示・あいてのブラフ率の癖に使う)。
// バトル開始ごとに引き直し、バトル中は固定(決断を選び直しても結果が揺れない)。
// 共有URLには rsd= で載せて、開いた人にも同じ癖が再現されるようにする(rseedLock=URL由来の種を守る印)
const RB = { ans: {}, step: true, found: null, goal: null, rseed: 0, rseedLock: false };
const rbAnsCount = () => Object.keys(RB.ans).length;
// 共有URL用: 決断の答えを短い文字列にする(キーの : は . に置き換える)
const RB_CODE = { fire: 'f', wait: 'w', hold: 'h', use: 'u', no: 'n', stay: 'y', order: 'o', to: 't', toq: 'q', auto: 'a', opt: 'p', bluff: 'b', hold1: 'g' };
const rbAnsToStr = () => Object.keys(RB.ans).map(k => {
  const a = RB.ans[k], c = RB_CODE[a.a] || 'a';
  // SPの出来は わざID の後ろに「!n」(NICE)「!g」(GREAT)「!b」(25%) を添える(EXCELLENT=無印・2026-09-22)
  const mvq = a.mv + (a.pw != null && a.pw !== 1 && SPQ_CODE[a.pw] ? '!' + SPQ_CODE[a.pw] : '');
  const v = a.a === 'fire' ? (a.after ? `${mvq}~${a.after}` : mvq)
    : a.a === 'opt' || a.a === 'hold1' ? mvq : a.a === 'bluff' ? `${mvq}~${a.until}`
    : a.a === 'wait' ? a.n : (a.a === 'to' || a.a === 'toq') ? a.to : null;
  return `${k.replace(/:/g, '.')}~${c}${v != null ? '~' + v : ''}`;
}).join(',');
function rbAnsFromStr(str) {
  str.split(',').forEach(s => {
    const [k, c, v0, v2] = s.split('~');
    if (!k || !c) return;
    // わざIDの後ろの「!n/!g/!b」はSPの出来(2026-09-22)。無印はEXCELLENT
    const [v, q0] = (v0 || '').split('!');
    const pw = SPQ_DECODE[q0];
    const wp = a => (a && pw != null) ? { ...a, pw } : a;
    const a = c === 'f' ? wp(D.moves[v] ? { a: 'fire', mv: v, ...(+v2 ? { after: Math.max(1, Math.min(9, +v2)) } : {}) } : null)
      : c === 'p' ? wp(D.moves[v] ? { a: 'opt', mv: v } : null)   // このわざを最適タイミングで(2026-08-20)
      : c === 'g' ? wp(D.moves[v] ? { a: 'hold1', mv: v } : null)   // 0.5秒待ってから撃つ=交代受けを防ぐ(2026-09-08)
      : c === 'b' ? wp(D.moves[v] ? { a: 'bluff', mv: v, until: Math.max(0, Math.min(100, +v2 || 0)) } : null)   // ためてブラフ(2026-08-30)
      : c === 'w' ? { a: 'wait', n: Math.max(1, Math.min(9, +v || 1)) }
      : c === 'h' ? { a: 'hold' } : c === 'u' ? { a: 'use' } : c === 'n' ? { a: 'no' }
      : c === 'y' ? { a: 'stay' } : c === 'o' ? { a: 'order' }
      : c === 't' ? (isNaN(+v) ? null : { a: 'to', to: +v })
      : c === 'q' ? (isNaN(+v) ? null : { a: 'toq', to: +v }) : null;
    if (a) RB.ans[k.replace(/\./g, ':')] = a;
  });
}

// ---- 模擬戦: じぶんが使うわざ(枠ごとに自分で選ぶ) ----
// パーティ診断は「わざを対面ごとに最適化」する仕様なので、PT には書かず別に持つ。
// SPアタックは必ず具体的なわざを指定する（おまかせにしない＝画面に出ているわざで必ず戦う）。
// ノーマルアタックだけ「おまかせ」を選べる（policies が効率のよい構成を選ぶ）
const RBM = [null, null, null];
const RBM_KEY = 'gbl_rocket_mymoves';
try { const v = JSON.parse(localStorage.getItem(RBM_KEY)); if (Array.isArray(v)) v.forEach((m, i) => { if (i < 3) RBM[i] = m; }); } catch (e) {}
const saveRbm = () => { try { localStorage.setItem(RBM_KEY, JSON.stringify(RBM)); } catch (e) {} };
// 既定のわざ: ノーマルは「1ターンあたりのダメージ(タイプ一致1.2倍込み)が最高のわざ」、
// SPは「ダメージ効率(威力÷ゲージ)がいちばん高いわざ」
function rbmDefault(key) {
  const { fasts, chargeds } = movePool(key);
  const ty = D.pokemon[key].ty;
  const dpt = m => D.moves[m].p * (ty.includes(D.moves[m].t) ? 1.2 : 1) / (D.moves[m].tn || 1);
  const dpe = m => D.moves[m].p / D.moves[m].e;
  return { v: 2, key,
    fast: fasts.slice().sort((a, b) => dpt(b) - dpt(a))[0] || 'auto',
    c1: chargeds.slice().sort((a, b) => dpe(b) - dpe(a))[0] || '', c2: '' };
}
// その枠のわざ指定(ポケモンを入れ替えたら作り直す。v無しは旧形式なので既定を選び直す)
function rbmOf(i) {
  if (!PT[i]) return null;
  // わざがデータから消えたときも作り直す(GBM と同じ・2026-09-05)
  if (!RBM[i] || RBM[i].key !== PT[i].key || !RBM[i].v || mvGone(RBM[i].fast, PT[i].key)) {
    RBM[i] = rbmDefault(PT[i].key); saveRbm(); }
  return RBM[i];
}
const rbMyMoves = () => [0, 1, 2].filter(i => PT[i]).map(i => rbmOf(i));

// じぶんの各枠のわざ構成を決める(1対1の rkOptimize と同じ最悪ケース基準)。バトル中は変えられない
// 置いた手には左右されない(バトル前に決めるもの)ので、同じ条件なら計算し直さずに使い回す。
// これが無いと、ターンをタップするたびに45ms×3通りの選び直しが走って画面が重くなる
// (シールド枚数ごとに選び直すので、0/1/2の3通りを覚えておけるようにMapで持つ)
const RBP = new Map();
const rbPkKey = (mine, foes, sh) => JSON.stringify([mine, foes, sh, RK.kind, RK.stall, SIMOPT.buffMode, rbMyMoves()]);
const rbPicksHas = (mine, foes, sh) => RBP.has(rbPkKey(mine, foes, sh));
function rbPicksCached(mine, foes, myShields) {
  const key = rbPkKey(mine, foes, myShields);
  if (!RBP.has(key)) {
    if (RBP.size > 6) RBP.clear();   // 設定を変えながら使うと溜まるので、たまに捨てる
    RBP.set(key, rbPicks(mine, foes, myShields, rbMyMoves()));
  }
  return RBP.get(key);
}
// moves = 画面で選んだわざ(mine と同じ並び)。ノーマルが 'auto' のときだけ構成を選ばせる
function rbPicks(mine, foes, myShields, moves) {
  moves = moves || [];
  return mine.map((m, k) => {
    const base = ptBase(m, 0);
    const mv = moves[k] || {};
    const pols = policies(m.key, {
      fast: (mv.fast && mv.fast !== 'auto') ? mv.fast : (m.fast || undefined),
      c1: mv.c1 || m.c1 || undefined,
      c2: mv.c2 || m.c2 || undefined });
    let best = null;
    for (const pol of pols) {
      const L = { ...base, ...pol, timing: 'optimal', shields: myShields, bluff: true };
      let sc = 0;
      for (const f of foes) {
        const R = rktCfg(f, { stallStart: 0, shields: rkShields() });
        const { fasts, chargeds } = rkPool(f.key);
        const spList = chargeds.length ? chargeds : [null];
        let worst = null;
        for (const fm of fasts) for (const sp of spList) {
          const s = rkWorstScore(PvpEngine.simulate(D, L, { ...R, fast: fm, charged: sp ? [sp] : [], throw: sp }, SIMOPT));
          if (worst === null || s < worst) worst = s;
        }
        sc += worst;
      }
      if (!best || sc > best.sc) best = { sc, pol };
    }
    return { m, base, pol: best.pol, name: ptName(m) };
  });
}
// ---- 模擬戦「1手ずつ」: 決断が要る場面だけ止まって選ぶ ----
// 実際のバトルと同じ流れを再現する。ノーマルアタックの応酬はまとめて進み、
// 次の4つのどれかに来たら止まって選択肢を出す(選ぶたびに先へ伸びていく):
//   sp   … 自分のSPアタックが撃てるようになった → 撃つ(どちらを) / 撃たない / あとN発攻撃してから
//   sh   … あいてのSPアタックが飛んできた → シールドを使う / 使わない
//   swap … あいての次のポケモンが出てきた(倒した直後など) → すぐ交代 / 硬直ぶん攻撃してから交代 / このまま
//   next … 自分が倒された → 次にどれを出すか
// 答えは RB.ans[キー] に持つ。キーは「対面の番号:種別:連番:待った発数」なので、
// 前の決断を変えなければ後ろの決断のキーも変わらない(選び直しに強い)。
// 決めていない場面は「おまかせ」(AIの判断)で進む。これは従来の自動と完全に同じ動きになる
// ＝ 一気に結果を出してから、気になる場面だけタップして選び直せる。
const rbKey = (li, kind, seq, w) => `${li}:${kind}:${seq}:${w || 0}`;
const RB_AUTO = { sp: { a: 'auto' }, sh: { a: 'use' }, swap: { a: 'stay' }, next: { a: 'order' }, lead: { a: 'to', to: 1 } };

// 1対面ぶんのシミュ結果から、決断が要る場面を時系列に並べる。
// dec はいまの対面で決まっている内容(撃つと決めた発・使うと決めたシールド)。
function rbPoints(turns, ctx, dec) {
  const pts = [];
  // --- あいてのSPアタック(シールドを使うかどうか) ---
  let shSeq = 0, shUsed = 0;
  // --- 自分のSPアタック(撃つかどうか) ---
  // asked = その発についてもう聞いた（撃つ or 撃たないが決まるまで、毎ターン聞き直さない）
  let spIdx = 0, armed = false, normals = 0, asked = false;
  const cost = ctx.cost;
  // ターンごとの能力変化を追う(SPの質問に「その時点の状態」を持たせて与ダメージを出すため・2026-09-15)
  const bb = [((ctx.bAt || [])[0] || [0, 0]).slice(), ((ctx.bAt || [])[1] || [0, 0]).slice()];
  for (const t of turns) {
    for (let i = 0; i < 2; i++) for (const e of t.ev[i]) {
      if (!e.buff) continue;
      bb[e.buff.target === 'opponent' ? 1 - i : i] = e.buff.to.slice();
    }
    // あいてのSPアタックが飛んできた(1ターンに複数入ることは無いが念のため配列で見る)
    for (const e of t.ev[1]) {
      if (e.full === undefined) continue;
      // mv/dmg は選択ウィンドウの表示用(何が来て、受けたら何ダメージか)
      if (ctx.myShLeft - shUsed > 0) pts.push({ kind: 'sh', seq: shSeq, tn: t.tn, spSeen: shSeq + 1, mv: e.move, dmg: e.full });
      if (dec.shieldAt.includes(shSeq + 1)) shUsed++;
      shSeq++;
    }
    // 自分がSPアタックを撃った → 次の発の判断へ
    if (t.ev[0].some(e => e.full !== undefined)) { spIdx++; armed = false; asked = false; normals = 0; continue; }
    if (armed && t.ev[0].some(e => e.full === undefined)) normals++;   // 待っているあいだのノーマル
    // 決着したターンではSPの質問を出さない(2026-08-10バグ修正)。
    // SPアタックは次の行動ターンに発動するので、すでに倒しきった(倒された)ターンで
    // 「撃つ?」と聞いても撃ちようがない。あいてのHPが0なのにSPを聞かれて見えていた原因
    const over = t.state[0].hp <= 0 || t.state[1].hp <= 0;
    // 交代すると決めたあとはSPの質問を出さない(攻撃して下がる途中に撃つ判断は混乱のもと)
    if (!armed && !asked && !over && !dec.hold && dec.swapTo == null && cost && t.state[0].en >= cost) { armed = true; normals = 0; }
    if (armed && !over) {
      // 「あとN発攻撃してから」を選んでいれば、そのぶん後ろにずれたところが判断の場面
      // (撃つと決めた発は、そのとき決めた待ち発数の位置に判断の場面が残る＝キーが変わらない)
      const sht = spIdx < dec.shots.length ? dec.shots[spIdx] : null;
      const dw = sht ? sht.wait : dec.wait;
      const w = typeof dw === 'number' ? dw : (sht && sht.after) || 0;
      // en = この時点のゲージ。選択ウィンドウで「ゲージが足りないわざはあと何発で発動か」を出すのに使う
      if (normals >= w) {
        pts.push({ kind: 'sp', seq: spIdx, w, tn: t.tn, en: t.state[0].en,
          st0: { hp: t.state[0].hp, en: t.state[0].en, b: bb[0].slice() },
          st1: { hp: t.state[1].hp, en: t.state[1].en, b: bb[1].slice(), sh: ctx.foeSh || 0 } });
        armed = false; asked = true;
      }
    }
  }
  // --- あいての次のポケモンが出てきた(倒した直後など・硬直中): こちらも交代するか ---
  // 質問は「次のあいてが出てきたターン」に出す。すぐ交代するか、硬直のあいだ
  // ノーマルアタックを打ちきってから交代するか(rbChoices)を選べる。
  // クールタイムが明けない・出せる控えが無いときは出さない
  if (ctx.foeEntry > 0 && (ctx.ck ? ctx.ck(ctx.foeEntry) : ctx.base + ctx.foeEntry) >= ctx.swOkAt && ctx.swTo.length) {
    pts.push({ kind: 'swap', seq: 0, tn: 1 });
  }
  // 質問は必ず時系列の順に出す(同じターンに並んだら交代→SP・シールドの順。
  // 「交代する？」が最初の判断で、残る場合にだけSPを撃つかが意味を持つため)。
  // 時系列を崩して交代を先頭に出すと、答えたあとに時間が巻き戻る逆順が起きる(実装時に踏んだ)
  pts.sort((a, b) => a.tn - b.tn || (a.kind === 'swap' ? -1 : b.kind === 'swap' ? 1 : 0));
  return pts;
}

// 決断ひとつぶんの選択肢(画面に出すボタン)を作る
function rbChoices(p, ctx) {
  if (p.kind === 'lead') return ctx.swTo.map(k => ({ a: 'to', to: k, label: `${SWAPMK} ${shMark(ctx.picks[k].name)}`, cls: 'fire',
    tip: '開幕にこのポケモンへ交代します(あいての打ちかけの1発は交代先に入ります)' }));
  if (p.kind === 'sp') {
    // GBL模擬戦と同じ形(2026-08-23にロケット団へ反映): わざごとのフレームに「⭐最適」「即打ち」の2大ボタン。
    // ロケット団は「SPを撃たずに速く倒す」が基本なので「撃たない」をいちばん左に置く(確定仕様)。
    // ＋1〜＋3の細かい指定は「…詳細」に畳む。
    // 質問は「いちばん軽いSPが撃てるようになったターン」に出るので、重いほうのわざは
    // ゲージが足りず、ノーマルを追加で打ってからの発動になる。それをボタンに出す(「選んだらすぐ撃てる」と錯覚しないように)
    const fm = ctx.fast && D.moves[ctx.fast];
    const list = [
      p.noSp
        ? { a: 'hold', label: '撃たない<i class="rtag">おすすめ</i>', cls: 'hold reco',
            tip: 'ノーマルアタックだけで倒しきれて、あいてのSPアタックも飛んできません。撃たずにゲージを次の相手へ持ち越すのがおすすめです' }
        : { a: 'hold', label: '撃たない', cls: 'hold', tip: 'この相手には撃たず、ゲージを次の相手に持ち越します' },
    ];
    // 与ダメージ(2026-09-15): その瞬間の両者の状態で、このあいてにいくつ入るか
    const dmgTag = (p.st0 && p.st1 && ctx.me && ctx.foe)
      ? m => spDmgTag(m, spAtt(ctx.me, p.st0.b, p.st0.hp), spDfn(ctx.foe, p.st1.b, p.st1.hp), p.st1.hp, p.st1.sh)
      : () => '';
    ctx.spList.forEach(id => {
      const m = D.moves[id];
      const need = fm && fm.eg > 0 && p.en != null
        ? Math.max(0, Math.ceil((m.e - p.en) / fm.eg)) : 0;
      const head = `${mvChip(m.n, 14)}<i class="cost">${m.e}</i>${dmgTag(m)}${
        need ? `<i class="need">${fm.n}＋${need}</i>` : ''}`;
      const optN = p.optNs ? p.optNs[id] : null;
      list.push({ a: 'opt', mv: id, grp: id, head, cls: 'best',
        label: `⭐ 最適${optN > 0 ? `<i class="need">＋${optN}</i>` : ''}`,
        tip: optN > 0
          ? `${m.n}を、いちばん効率のよいタイミングで撃ちます(ノーマルアタックをあと${optN}発はさんでから)`
          : `${m.n}を、いちばん効率のよいタイミングで撃ちます` });
      list.push({ a: 'fire', mv: id, grp: id, cls: 'fire',
        label: '即打ち',
        tip: need ? `ゲージが足りないので、${fm.n}をあと${need}発打って、たまり次第すぐ${m.n}を撃ちます`
                  : `タイミングを待たず、ここですぐ${m.n}を撃ちます` });
    });
    return list.concat([
      { a: 'wait', n: 1, det: true, label: '＋1', cls: 'wait', tip: 'ノーマルアタックをあと1発打ってから、もう一度ここで選びます' },
      { a: 'wait', n: 2, det: true, label: '＋2', cls: 'wait', tip: 'ノーマルアタックをあと2発打ってから、もう一度ここで選びます' },
      { a: 'wait', n: 3, det: true, label: '＋3', cls: 'wait', tip: 'ノーマルアタックをあと3発打ってから、もう一度ここで選びます' },
    ]);
  }
  if (p.kind === 'sh') return [
    { a: 'use', label: '🛡 使う', cls: 'fire', tip: 'シールドで防ぎます(ダメージ1)' },
    { a: 'no', label: `受ける${p.dmg ? `<b class="dmg">-${p.dmg}</b>` : ''}`, cls: 'hold', tip: 'シールドを使わずにダメージを受けます' },
  ];
  if (p.kind === 'swap') {
    // すぐ交代するか、あいての硬直のあいだノーマルアタックを打ちきってから交代するか。
    // ＋N = 硬直(foeEntryターン)のあいだに打ちきれる発数
    const fm = ctx.fast && D.moves[ctx.fast];
    const n = fm ? Math.floor(ctx.foeEntry / (fm.tn || 1)) : 0;
    const opts = [];
    for (const k of ctx.swTo) {
      opts.push({ a: 'toq', to: k, cls: 'fire',
        label: `${SWAPMK} ${shMark(ctx.picks[k].name)} <i class="need">すぐ</i>`,
        tip: 'いますぐ交代します(あいてはここから4.5秒動けません／自分も0.5秒動けません)' });
      if (n > 0) opts.push({ a: 'to', to: k, cls: 'fire',
        label: `${SWAPMK} ${shMark(ctx.picks[k].name)} <i class="need">${fm.n}＋${n}</i>`,
        tip: `あいてが動けないあいだに${fm.n}をあと${n}発打ってから交代します(硬直ぶんを攻撃してから下がる)` });
    }
    return opts.concat([{ a: 'stay', label: 'このまま', cls: 'hold', tip: '交代せずにこのまま戦います' }]);
  }
  // 手動交代(HUDの⇄ボタン)の編集: 交代先だけ選び直せる(取り消しは↺)
  if (p.kind === 'msw') return ctx.swTo.map(k => ({ a: 'toq', to: k, cls: 'fire',
    label: `${SWAPMK} ${shMark(ctx.picks[k].name)}`,
    tip: 'このポケモンに交代します(あいては4.5秒動けませんが、じぶんも0.5秒動けません・次の交代は45秒後)' }));
  return ctx.swTo.map(k => ({ a: 'to', to: k, label: shMark(ctx.picks[k].name), cls: 'fire',
    tip: '次にこのポケモンを出します' }));
}

// 決めた答えを、その対面の決定(dec)に反映する
// 答えがいまの場面に合っているか(2026-09-16 テスター#18「マッギョがキュウコンのウェザーボールを撃った」の根治):
// わざ(mv)は**その場に出ているポケモンのSPアタック**に、交代先(to)は**出せる控え**に限る。
// 前の決断を選び直す・⇄で交代する、と対面の並びが変わるので、記録(RB.ans)に残った古い答え
// (別のポケモンのわざ・倒れた控え)が同じ鍵(対面:側:種別:連番)に当たることがある。
// エンジンは台本に渡されたわざをそのまま撃つので、**使う瞬間にここで弾く**(合わなければ無かったことにする)。
// ⚠ 答えを台本へ渡す場所を新しく作るときも、必ずこれを通すこと
const ansFits = (a, charged, swTo) => !!a
  && (a.mv == null || (charged || []).includes(a.mv))
  && (a.to == null || !swTo || swTo.includes(a.to));
function rbApply(dec, p, ans) {
  if (p.kind === 'sp') {
    // おまかせ＝エンジンの最適タイミング判断にゆだねる(従来の自動とまったく同じ動き)
    if (ans.a === 'auto') { dec.shots[p.seq] = { wait: 'opt', after: dec.wait, mv: null }; dec.wait = 0; }
    // 最適(わざ指定・2026-08-20): このわざを、エンジンの最適タイミングで撃つ
    else if (ans.a === 'opt') { dec.shots[p.seq] = { wait: 'opt', after: dec.wait, mv: ans.mv, pw: ans.pw }; dec.wait = 0; }
    // 交代受けを防ぐ(2026-09-08): **0.5秒(1ターン)何も打たずに待ってから**そのわざを撃つ。
    // 自分のノーマルアタックの周期が1ターンずれるので、あいての交代の切れ目から外れる
    else if (ans.a === 'hold1') { dec.shots[p.seq] = { wait: 'hold', hold: 1, after: dec.wait, mv: ans.mv, pw: ans.pw }; dec.wait = 0; }
    else if (ans.a === 'fire') { dec.shots[p.seq] = { wait: dec.wait + (ans.after || 0), mv: ans.mv, pw: ans.pw }; dec.wait = 0; }
    // ためてブラフ(2026-08-30): 重いわざのゲージ(until)までためてから軽いわざ(mv)を撃つ
    else if (ans.a === 'bluff') { dec.shots[p.seq] = { wait: 'en', until: ans.until, mv: ans.mv, pw: ans.pw }; dec.wait = 0; }
    else if (ans.a === 'wait') dec.wait += ans.n;
    else dec.hold = true;
  } else if (p.kind === 'sh') {
    if (ans.a !== 'no') dec.shieldAt.push(p.spSeen);   // おまかせは「残っていれば使う」
  }
  // swap / next は対面をまたぐので、呼び出し側(rbPlay)で使う
}

// 決断リスト(ans)のとおりにバトルを進める。まだ決めていない場面に来たら
// そこで止めて pending に入れて返す(画面はそこまでを出して選択肢を見せる)。
// stepwise=true なら「1手ずつ」＝決めていない場面に来たら止まる。
// false（おまかせ）なら決めていない場面はAIの判断で進み、最後まで結果を出す。
// worst=true はあいてのわざを対面ごとに「こちらがいちばんキツいもの」にする(わざ運の最悪ケース)
function rbPlay(picks, foes, myShields, ans, stepwise, worst) {
  ans = ans || {};
  const legs = [];
  const st = picks.map(() => ({ alive: true, resume: null }));
  const nextAlive = from => {
    for (let i = 0; i < st.length; i++) if (st[(from + i) % st.length].alive) return (from + i) % st.length;
    return -1;
  };
  let mi = 0, fi = 0, base = 0, pending = null;
  let myShLeft = myShields, foeShLeft = rkShields();
  let foeResume = null;
  // あいてのわざはバトル中に変わらない。「自動(いちばんキツい)」も最初の対面で採用したわざに
  // 固定し、こちらの交代・被弾後の出し直しで同じあいてと再戦しても選び直さない
  const foeMvLock = {};
  let myEntry = RK_ENTER[RK.enter].me, foeEntry = RK_ENTER[RK.enter].foe;
  let swOkAt = 0;   // 交代が解禁される**実時間**(ターン換算)
  let spTot = 0;    // ここまでに撃たれたSPの待ち時間の合計(ターン換算)
  // ---- 開幕交代(1匹目を出してすぐ交代し、あいての硬直4.5秒を序盤に稼ぐ) ----
  // あいての打ちかけのノーマルアタック1発は交代先に入り、あいてはそのぶんのゲージを得る。
  // そのあと あいて9ターン硬直・自分1ターン硬直・交代クールタイム開始(通常の手動交代と同じ)
  let lead = null;
  if (RK.leadSwap && picks.length > 1 && foes.length) {
    const key = rbKey(0, 'lead', 0, 0);
    const lctx = { li: 0, base: 0, picks, swTo: picks.map((p, k) => k).filter(k => k > 0) };
    const opts = rbChoices({ kind: 'lead' }, lctx);
    const a = ans[key] || (stepwise ? null : RB_AUTO.lead);
    if (!a) {
      pending = { kind: 'lead', seq: 0, w: 0, key, tn: 0, gt: 0, ctx: lctx, opts };
    } else {
      const to = picks[a.to] ? a.to : 1;
      // 飛んでくる1発のダメージは、交代先 vs あいて で小さくシミュして読み取る
      // (タイプ相性・シャドウ・倍率込みの正確な値になる)。
      // わざ欄が「自動(いちばんキツい)」なら、いちばん痛いノーマルアタックが来るとして読む
      const R0 = rktCfg(foes[0], { shields: foeShLeft, stallStart: 0 });
      const lfList = foes[0].fast ? [R0.fast] : rkPool(foes[0].key).fasts;
      let hit = null;
      for (const f of lfList) {
        const probe = PvpEngine.simulate(D, { ...picks[to].base, ...picks[to].pol,
          charged: [], timing: 'shots', shotPlan: [], shotRest: null, shields: myShields },
          { ...R0, fast: f }, { ...SIMOPT, stopAt: 8 });
        for (const row of probe.rows) {
          const e = row.ev && row.ev[1];
          if (e && e.full === undefined && e.dmg != null) {
            if (!hit || e.dmg > hit.dmg) hit = { dmg: e.dmg, mv: e.move, eg: D.moves[f] ? D.moves[f].eg : 0 };
            break;
          }
        }
      }
      if (!hit) hit = { dmg: 1, mv: D.moves[R0.fast] ? D.moves[R0.fast].n : '',
        eg: D.moves[R0.fast] ? D.moves[R0.fast].eg : 0 };
      const maxB = PvpEngine.buildStats(D, picks[to].base).hp;
      const maxF = PvpEngine.buildStats(D, R0).hp;
      gulpOff(st[mi].resume);   // ウッウ: 場を離れると通常の姿に戻る
      const fromIdx = mi;   // VSカードには交代する前の初手を出す(タダシさん指示)
      mi = to;
      st[to].resume = { hp: Math.max(0, maxB - hit.dmg), en: 0, buffs: [0, 0], stall: 0 };
      foeResume = { hp: maxF, en: Math.min(100, hit.eg), buffs: [0, 0], stall: 0 };
      myEntry = RK_ENTER.swap.me;
      foeEntry = RK_ENTER.swap.foe;
      swOkAt = RK.swapCd;
      lead = { from: picks[fromIdx].name, hit: { mv: hit.mv, dmg: hit.dmg },
        pt: { kind: 'lead', seq: 0, w: 0, key, tn: 0, gt: 0, ctx: lctx, opts, ans: a, auto: !ans[key] } };
    }
  }
  while (fi < foes.length && mi >= 0 && legs.length < 12 && !pending) {
    const li = legs.length;
    const pol = picks[mi].pol;
    const spList = rbSpList(pol);
    const cost = spList.length ? Math.min(...spList.map(id => D.moves[id].e)) : 0;
    const swTo = picks.map((p, k) => k).filter(k => k !== mi && st[k].alive);
    const ctx = { li, base, cost, spList, picks, myShLeft, foeEntry, swOkAt, swTo, fast: pol.fast,
      ck: tn => base + tn + spTot,   // その時点の実時間(SPの待ち時間を含む)
      // 与ダメージ表示用(2026-09-15): じぶん・あいての実数値と、対面開始時の能力変化・あいてのシールド
      me: picks[mi].base, foe: rktCfg(foes[fi], { shields: foeShLeft, stallStart: foeEntry }), foeSh: foeShLeft,
      bAt: [((st[mi].resume && st[mi].resume.buffs) || [0, 0]).slice(), ((foeResume && foeResume.buffs) || [0, 0]).slice()] };
    const dec = { shots: [], wait: 0, hold: false, shieldAt: [], swapTo: null, swapAt: 0 };
    // 決めた場面はキーで覚える(「撃たない」を選ぶとその場面自体が消えるなど、
    // 決めるたびに場面の並びが変わるので、番号ではなくキーで対応づける)
    const handled = new Set(), log = [];   // log = 決めた場面の履歴(画面に出して選び直せるようにする)
    let res = null, foeMv = null;   // foeMv = 採用したあいてのわざ(自動のときHUDの表示に使う)
    // あいての採用わざ(自動=いちばんキツい)は、この対面をはじめて迎えた時点で
    // 「全部おまかせ」基準(1対1と同じエンジンの自動プレイ)の全通り評価で決めて、バトル中固定する。
    // 決断を反映した再計算で選び直すと、SP・シールド・交代に答えるたびに
    // あいてのわざが変わって見えてしまう(2026-08-10バグ修正)
    if (!foeMvLock[fi]) {
      const pool0 = rkPool(foes[fi].key);
      const Rb = rktCfg(foes[fi], { shields: foeShLeft, stallStart: foeEntry });
      if (foeResume) Rb.resume = { ...foeResume, stall: Math.max(foeResume.stall || 0, foeEntry) };
      const Lb = { ...picks[mi].base, ...pol, charged: spList.slice(), shields: myShLeft,
        bluff: true, timing: 'optimal' };
      if (st[mi].resume) Lb.resume = { ...st[mi].resume, stall: Math.max(st[mi].resume.stall || 0, myEntry) };
      else if (myEntry) Lb.stallStart = myEntry;
      const fl = (worst || !foes[fi].fast) ? pool0.fasts : [Rb.fast];
      const sl = (worst || !foes[fi].c1) ? (pool0.chargeds.length ? pool0.chargeds : [null]) : [Rb.throw || null];
      let bs = null, bmv = null;
      for (const f of fl) for (const sp of sl) {
        const r = PvpEngine.simulate(D, Lb, { ...Rb, fast: f, charged: sp ? [sp] : [], throw: sp }, SIMOPT);
        const s = rkWorstScore(r);
        if (bmv === null || s < bs) { bs = s; bmv = { fast: f, sp: sp || null }; }
      }
      if (bmv) foeMvLock[fi] = bmv;
    }
    // 決断を1つずつ解決する(1つ決めるたびに1ターン目から回し直す)
    for (let guard = 0; guard < 60; guard++) {
      // charged は必ず入れる(SPが1本の構成だと、わざ未指定のときエンジンが選べないため)
      const L = { ...picks[mi].base, ...pol, charged: spList.slice(), shields: myShLeft, bluff: true,
        timing: 'shots', shotPlan: dec.shots.map(s => ({ mode: s.wait, move: s.mv, after: s.after, until: s.until, hold: s.hold })), shotRest: null,
        shieldPlan: dec.shieldAt.slice(), shieldRest: false };
      if (st[mi].resume) L.resume = { ...st[mi].resume, stall: Math.max(st[mi].resume.stall || 0, myEntry) };
      else if (myEntry) L.stallStart = myEntry;
      const R = rktCfg(foes[fi], { shields: foeShLeft, stallStart: foeEntry });
      if (foeResume) R.resume = { ...foeResume, stall: Math.max(foeResume.stall || 0, foeEntry) };
      const sopt = { ...SIMOPT, stopAt: dec.swapAt };
      // あいてのわざ欄が「自動(いちばんキツい)」の項目は全通り試して、こちらに
      // いちばんキツいものを採用する(1対1の最悪ケース基準と結果がそろう)。
      // worst=true(わざ運の最悪) は、わざを指定していても全通りにする
      const pool = rkPool(foes[fi].key);
      const lock = foeMvLock[fi];   // 2対面目以降は最初に採用したわざで固定(途中で変わらない)
      const fList = lock ? [lock.fast] : (worst || !foes[fi].fast) ? pool.fasts : [R.fast];
      const spL = lock ? [lock.sp]
        : (worst || !foes[fi].c1) ? (pool.chargeds.length ? pool.chargeds : [null]) : [R.throw || null];
      // じぶんの設定(Lx)で、あいてのわざ候補を全部回して最悪ケースを返す(下読みにも同じ基準を使う)
      const simWorst = Lx => {
        let best = null, bsc = null, mv = null;
        for (const f of fList) for (const sp of spL) {
          const r = PvpEngine.simulate(D, Lx, { ...R, fast: f, charged: sp ? [sp] : [], throw: sp }, sopt);
          const sc = rkWorstScore(r);
          if (!best || sc < bsc) { best = r; bsc = sc; mv = { fast: f, sp: sp || null }; }
        }
        return { res: best, mv };
      };
      const w0 = simWorst(L);
      res = w0.res; foeMv = w0.mv;
      const withShots = shots => ({ ...L, shotPlan: shots.map(x => ({ mode: x.wait, move: x.mv, after: x.after, until: x.until, hold: x.hold })) });
      // 「⭐最適」ボタン用: この発を最適タイミング(mvId指定)にしたとき、あと何発ノーマルアタックを
      // はさんでから撃つことになるか(GBL模擬戦と同じ・2026-08-23にロケット団へ反映)
      const optNOf = (p, mvId) => {
        if (p.kind !== 'sp') return null;
        const shots = dec.shots.slice(); shots[p.seq] = { wait: 'opt', after: dec.wait, mv: mvId || null };
        const r = simWorst(withShots(shots)).res;
        let spCnt = 0, fasts = 0;
        for (const t of rbTurns(r)) for (const e of t.ev[0]) {
          if (e.full !== undefined) { if (spCnt === p.seq) return fasts; spCnt++; }
          else if (spCnt === p.seq && t.tn > p.tn) fasts++;
        }
        return null;
      };
      const optNsOf = p => {
        if (p.kind !== 'sp') return null;
        const m = {}; spList.forEach(id => { m[id] = optNOf(p, id); }); return m;
      };
      // 「撃たない」が正解の場面か(GBL模擬戦と同じ判定): この発から先SPを撃たなくても
      // ノーマルアタックだけで倒しきれて、あいてのSPアタックも飛んでこないなら撃つのはもったいない
      const finishNoSp = p => {
        if (p.kind !== 'sp') return false;
        const r = simWorst(withShots(dec.shots.slice(0, p.seq))).res;
        if (r.winner !== 0) return false;
        for (const t of rbTurns(r)) {
          if (t.tn < p.tn) continue;
          if (t.ev[1].some(e => e.full !== undefined)) return false;
        }
        return true;
      };
      // その時点の実時間。**この対面で撃たれたSPの待ち時間も足す**(2026-09-05)。
      // 足さないと交代クールタイムの判定が実際より早く見え、「交代する?」の質問が出ないのに
      // HUDの⇄からは交代できる食い違いになる(GBL側の gbPlay と同じ数え方にそろえた)
      const spcNow = rkSpc(res);
      ctx.ck = tn => base + tn + spTot + rkSpAt(spcNow, tn);
      const pts = rbPoints(rbTurns(res), ctx, dec);
      // 手動交代(HUDの⇄ボタン・kind msw・2026-09-01・GBLと同じ)。検証に通らない古い記録は黙って捨てる
      const mkey = Object.keys(ans).find(k => k.indexOf(li + ':msw:') === 0 && !handled.has(k));
      const mtn = mkey ? +mkey.split(':')[2] : -1;
      const p = pts.find(x => !handled.has(rbKey(li, x.kind, x.seq, x.w)));
      if (mkey && (!p || mtn <= p.tn)) {   // 同じターンの質問より先に交代を反映する(GBLとそろえる・2026-09-10)
        handled.add(mkey);
        const ma = ans[mkey];
        if (ma && ma.a === 'toq' && ctx.swTo.includes(ma.to) && dec.swapTo == null
            && mtn >= 1 && mtn <= res.turns
            && base + spTot + mtn + rkSpAt(rkSpc(res), mtn) >= swOkAt) {
          log.push({ kind: 'msw', seq: mtn, w: 0, tn: mtn, key: mkey, gt: base + mtn, ans: ma, auto: false });
          dec.swapTo = ma.to; dec.swapAt = mtn;
        }
        continue;
      }
      if (!p) break;                              // この対面で決めることはもう無い
      p.key = rbKey(li, p.kind, p.seq, p.w);
      p.gt = base + p.tn;
      if (p.kind === 'sp') { p.optNs = optNsOf(p); p.noSp = finishNoSp(p); }
      // 古い答えが、いま場に出ているポケモンのわざ／出せる控えに合わなければ無かったことにする(ansFits・GBLと同じ守り)
      if (ans[p.key] && !ansFits(ans[p.key], ctx.spList, p.kind === 'swap' ? ctx.swTo : null)) delete ans[p.key];
      const a = ans[p.key] || (stepwise ? null : RB_AUTO[p.kind]);
      if (!a) { pending = { ...p, ctx, opts: rbChoices(p, ctx) }; break; }
      handled.add(p.key);
      log.push({ ...p, ans: a, auto: !ans[p.key] });
      if (p.kind === 'swap') {
        if (a.a === 'stay') continue;             // 交代しないなら、そのまま先へ
        dec.swapTo = a.to;
        // すぐ交代=そのターンのうちに ／ それ以外=硬直のあいだ攻撃しきってから(旧共有リンクの t~ も同じ)
        dec.swapAt = a.a === 'toq' ? 1 : Math.max(1, ctx.foeEntry);
        continue;
      }
      rbApply(dec, p, a);
    }
    res.final[0].name = picks[mi].name;
    res.final[1].name = rktName(foes[fi]);
    const meDown = res.final[0].hp <= 0, foeDown = res.final[1].hp <= 0;
    const swapped = !!(res.stopped && dec.swapTo != null && !meDown && !foeDown);
    // この対面の「決断の場面」を最終状態で作り直す(画面に出してタップで選び直せるようにする)
    const points = log.map(p => ({ ...p, gt: base + p.tn, ctx, opts: rbChoices(p, ctx) }));
    legs.push({ res, base, myIdx: mi, foeIdx: fi, meName: picks[mi].name, foeName: rktName(foes[fi]),
      swOk: swOkAt,   // この対面中に交代が解禁される通しターン(HUDの交代タイマー用)
      meDown, foeDown, swapped, swapTo: swapped ? dec.swapTo : null, pol, li, points, foeMv,
      leadHit: li === 0 && lead ? lead.hit : null, leadPt: li === 0 && lead ? lead.pt : null,
      leadFrom0: li === 0 && lead ? lead.from : null,
      // hud = この対面が始まった時点の両者の状態(下の常駐フレームの表示に使う)
      hud: { hp0: st[mi].resume ? Math.max(0, st[mi].resume.hp) : res.final[0].hpMax,
             en0: st[mi].resume ? st[mi].resume.en : 0,
             b0: ((st[mi].resume && st[mi].resume.buffs) || [0, 0]).slice(),
             hp1: foeResume ? Math.max(0, foeResume.hp) : res.final[1].hpMax,
             en1: foeResume ? foeResume.en : 0,
             b1: ((foeResume && foeResume.buffs) || [0, 0]).slice(),
             g0: (st[mi].resume && st[mi].resume.gulp) || null,
             g1: (foeResume && foeResume.gulp) || null },
      pending: pending && pending.key.slice(0, pending.key.indexOf(':')) === String(li) ? pending : null });
    if (pending) break;
    base += res.turns;
    spTot += rkSpAt(rkSpc(res), res.turns);   // この対面で撃たれたSPの待ち時間
    myShLeft = res.final[0].shields;
    foeShLeft = res.final[1].shields;
    st[mi].alive = !meDown;
    st[mi].resume = meDown ? null : res.final[0].resume;
    foeResume = foeDown ? null : res.final[1].resume;
    if (!meDown && !foeDown && !swapped) break;   // 上限ターンまで決着せず
    if (foeDown) fi++;
    if (swapped) {
      gulpOff(st[mi].resume);   // ウッウ: 場を離れると通常の姿に戻る
      mi = dec.swapTo;
      swOkAt = base + spTot + RK.swapCd;   // 交代の45秒はSPの演出中も進む
      foeEntry = Math.max(RK_ENTER.swap.foe, foeDown ? RK.koFoe : 0);
      myEntry = RK_ENTER.swap.me;
    } else {
      if (meDown) {
        // 倒された → 次に出すポケモンを選ぶ(残り1匹なら選ぶまでもない)
        const rest = picks.map((p, k) => k).filter(k => st[k].alive);
        if (rest.length > 1) {
          const key = rbKey(li, 'next', 0, 0), nctx = { ...ctx, swTo: rest };
          if (ans[key] && !ansFits(ans[key], null, rest)) delete ans[key];   // 倒れた控えを指す古い答えは捨てる
          const a = ans[key] || (stepwise ? null : RB_AUTO.next);
          const pt = { kind: 'next', seq: 0, w: 0, key, tn: res.turns, gt: base, ctx: nctx,
            opts: rbChoices({ kind: 'next' }, nctx), ans: a, auto: !ans[key] };
          if (!a) { pending = pt; legs[legs.length - 1].pending = pt; break; }
          legs[legs.length - 1].nextPoint = pt;
          mi = a.a === 'to' && rest.includes(a.to) ? a.to : nextAlive(mi);
        } else mi = rest.length ? rest[0] : -1;
      }
      foeEntry = Math.max(meDown ? RK.koMe : 0, foeDown ? RK.koFoe : 0);
      myEntry = 0;
    }
  }
  const meLeft = st.filter(s => s.alive).length;
  const foeLeft = foes.length - fi;
  const outcome = pending ? 'playing'
    : foeLeft === 0 ? (meLeft > 0 ? 'win' : 'draw') : (meLeft === 0 ? 'lose' : 'timeout');
  // 生き残っているぶんの残HP(割合の合計)。手順のよしあしを比べるのに使う
  const hpLeft = st.reduce((sum, s, i) => {
    if (!s.alive) return sum;
    const max = PvpEngine.buildStats(D, picks[i].base).hp;
    return sum + (s.resume ? Math.max(0, s.resume.hp) / max : 1);
  }, 0);
  return { legs, picks, st, outcome, meLeft, foeLeft, pending, turns: base, hpLeft,
    clock: base + spTot,   // 実時間(ターン換算)。SPアタックの待ち時間を含む
    myShLeft, foeShLeft, nMe: picks.length, nFoe: foes.length };
}

// ---- 手順の自動探索 ----
// 対面ごとに「どのポケモンを出すか」「SPをどう撃つか（作戦）」「すぐ交代するか」を
// 総当たりし、ビームサーチ(見込みのある手順だけ残して次の対面へ)で通しの手順を組み立てる。
// goal='fast' … 早く倒しきる手順 ／ goal='safe' … 手持ちを多く残して確実に勝つ手順
const RB_GOAL = {
  fast: { label: '最速', tip: '倒しきるまでの時間がいちばん短い手順をさがします（ロケット団戦はここがいちばん大事）' },
  safe: { label: '安定', tip: '手持ちとHPをできるだけ多く残して勝つ手順をさがします（負けにくさ重視）' },
};
function rbScore(bt, goal) {
  const win = bt.outcome === 'win' ? 1 : 0;
  const killed = bt.nFoe - bt.foeLeft;
  // まず「倒した数」、次に目的に応じて 速さ / 残り、の順で比べる
  const core = win * 1e7 + killed * 1e5;
  const clock = bt.clock != null ? bt.clock : bt.turns;   // SPの待ち時間込みの実時間で比べる
  return goal === 'fast'
    ? core - clock * 10 + bt.hpLeft * 20 + bt.meLeft * 30
    : core + bt.meLeft * 2000 + bt.hpLeft * 800 - clock;
}
// 「最速 / 安定」の手順をさがす。決断そのものを組み合わせて探すので、
// 見つかった手順は**そのまま画面の選択(ans)になる**＝探索の結果と表示が食い違わない。
// 各段で「まだ決めていない最初の場面」を選択肢ぶんだけ枝分かれさせ、見込みのある手だけ残す
function rbFind(picks, foes, myShields, goal) {
  const evalAns = ans => {
    const bt = rbPlay(picks, foes, myShields, ans, false);   // 残りはおまかせで最後まで通す
    return { ans, bt, sc: rbScore(bt, goal) };
  };
  let best = evalAns({});          // 何も決めない(全部おまかせ)を出発点にする
  let beam = [best];
  for (let depth = 0; depth < 24; depth++) {
    const cand = [];
    for (const b of beam) {
      const step = rbPlay(picks, foes, myShields, b.ans, true);
      if (!step.pending) continue;   // この手順はもう決めることが無い
      for (const o of step.pending.opts) cand.push(evalAns({ ...b.ans, [step.pending.key]: { ...o } }));
    }
    if (!cand.length) break;
    cand.sort((x, y) => y.sc - x.sc);
    beam = cand.slice(0, 5);
    if (beam[0].sc > best.sc) best = beam[0];
  }
  return best;
}

// 1ターン=0.5秒。通しターンから経過秒を出す
const rbSec = t => (t / 2).toFixed(1);
// 対面の中身を「1ターン=1行」にまとめ直す(番号行＋そのあとの'-'行を1ターンとして扱う)
function rbTurns(res) {
  const out = [];
  res.rows.forEach(row => {
    if (row.tn !== '-') out.push({ tn: row.tn, rows: [row] });
    else if (out.length) out[out.length - 1].rows.push(row);
  });
  return out.map(t => {
    const ev = [[], []];
    let stalled = false;
    t.rows.forEach(r => {
      for (let i = 0; i < 2; i++) if (r.ev[i]) ev[i].push(r.ev[i]);
      if (r.stalled && r.stalled[1]) stalled = true;
    });
    const last = t.rows[t.rows.length - 1];
    // SPアタック・シールド・能力変化・決着のあるターンは「見どころ」として必ず表示する
    const key = ev.some(list => list.some(e => e.full !== undefined || e.buff || e.shielded || e.disguised)) ||
      last.state[0].hp === 0 || last.state[1].hp === 0;
    // sub=エンジンの行そのまま(処理された順)。模擬戦のタイムラインはこの順で1行ずつ描く
    // (2026-08-20タダシさん指示。同じターンのSPの撃ち合いはCMP=攻撃実数値の高い側が先に解決される。
    //  ターン単位にまとめて描くと、この順番とどちらがブロックしたのかが見えなくなる)
    return { tn: t.tn, ev, state: last.state, stalled, key, sub: t.rows };
  });
}
// そのターンの終わりに、その側のノーマルアタックの「切れ目」か(＝打ちかけのノーマルアタックが無い)。
// ノーマルアタックが着弾した・SPが解決した・相手のSPで前倒し完了した・0.5秒待った、のどれかなら切れ目。
// ⚠ 「切れ目＝ターン数の倍数」で決めてはいけない(2026-09-10): SPを撃つと両者の周期がそこで
//   仕切り直しになり、0.5秒待つとその側だけ1ターンずれるので、対面の途中で位相が動く。
//   交代受けの判定・交代の先行入力の丸めは、必ずタイムラインの実際の行で見る
const cutAt = (t, side) => !!t && ((t.ev[side] || []).length > 0 || (t.sub || []).some(r => r.idle && r.idle[side]));
// そのターン、その側が硬直していた(交代の1ターン・ロケット団の硬直)＝何も打ち始めていないので打ちかけのノーマルアタックは無い
const stalledAt = (t, side) => !!t && (t.sub || []).some(r => r.stalled && r.stalled[side]);
// そのターンにSPアタックが解決したか(どちらの側でも)。SP発動直後の交代は1ターンを消費しない(2026-09-22タダシさん確定)
const spAt = t => !!t && [0, 1].some(sd => (t.ev[sd] || []).some(e => e && e.full !== undefined));
// じぶんが撃てるSPアタックの一覧(1本でも2本でも同じ形にする)
const rbSpList = pol => (pol.charged && pol.charged.length ? pol.charged : (pol.throw ? [pol.throw] : []));

// ==== 模擬戦の画面: ゲームと同じ流れで「観て・選ぶ」 ====
// タイムラインは実際のバトルと同じ 1ターン=0.5秒 で上から下へ流れ、
// 決断の場面に来ると止まって、下の常駐フレーム(HUD)の上に選択ウィンドウが出る。
// HUD = 両者の HP・ゲージ・シールド・能力変化・残り手持ち(モンスターボール)を常に表示
// started=false のあいだは再生せず「バトルスタート！」ボタンを出す
// (ポケモンやわざの入力中に勝手にシミュが動き始めないように)
const RBV = { cur: 0, playing: true, speed: 1, timer: null, started: false, sig: undefined,
  hold: 0,               // 決断に答えた直後に置く「間」(ms)。交代受けの構えを取る時間(2026-09-07)
  fxDone: new Set(),     // 再生済みの演出(決断後の再描画で同じ演出を二重に出さない/取りこぼさないための記録)
  pvDone: new Set(),     // 交代受けの演出を出したターン(シールドの質問と同時に出すので、行では二度出さない)
  sndDone: new Set() };  // 効果音を鳴らした行(決断後の描き直しやコマ送りで、同じ行の音が二度鳴らないように)
// タイムラインの流れる速さ(2026-09-17テスター#24・タダシさん指示): ボタンを押すとウィンドウが開き、つまみで×0.3〜×1を選ぶ
// (動画の再生速度の調整と同じ形・0.05刻み)。実戦より体感が速く感じる人・わざのモーションを見て撃つ人向け。
// 流れる間隔だけを延ばし、バトルの計算・時計・リアルタイムの猶予(シールド10秒・次のポケモン12秒)・演出の長さは変えない。
// 端末に保存する(gbl_ で引っ越しにも入る)
const PACE_MIN = 0.3, PACE_MAX = 1, PACE_STEP = 0.05, PACE_PRESETS = [0.3, 0.5, 0.7, 0.8, 1];
const paceFix = v => Math.min(PACE_MAX, Math.max(PACE_MIN, Math.round(v / PACE_STEP) * PACE_STEP));
RBV.pace = (() => { try { const v = parseFloat(localStorage.getItem('gbl_mock_pace')); return isFinite(v) ? +paceFix(v).toFixed(2) : 1; } catch (e) { return 1; } })();
const rbRate = () => (RBV.speed || 1) * (RBV.pace || 1);
const paceNum = v => (v === 1 ? '1' : String(+v.toFixed(2)));   // 0.8→「0.8」・0.85→「0.85」
const paceLabel = () => '速さ×' + paceNum(RBV.pace);
const paceHtml = () => `<button class="hpace${RBV.pace < 1 ? ' slow' : ''}" title="タイムラインが流れる速さ。押すとつまみで×0.3〜×1を選べます。バトルの結果や時計には影響しません">⏱️<b>${paceLabel()}</b></button>`;
function bindPace(dock, startTimer) {
  const b = dock.querySelector('.hpace'); if (!b) return;
  const set = v => {
    RBV.pace = +paceFix(v).toFixed(2);
    try { localStorage.setItem('gbl_mock_pace', String(RBV.pace)); } catch (e) {}
    b.querySelector('b').textContent = paceLabel();
    b.classList.toggle('slow', RBV.pace < 1);
    if (RBV.timer) startTimer();
  };
  b.onclick = () => {
    document.getElementById('pacewin')?.remove();
    const ov = document.createElement('div');
    ov.id = 'pacewin'; ov.className = 'pacewin';
    ov.innerHTML = `<div class="pwbox" role="dialog" aria-label="タイムラインの速さ">
      <div class="pwgrip"></div>
      <div class="pwval"></div>
      <div class="pwrow"><button class="pwstep" data-d="-1" aria-label="遅くする">−</button>
        <input class="pwrange" type="range" min="${PACE_MIN}" max="${PACE_MAX}" step="${PACE_STEP}" aria-label="速さ">
        <button class="pwstep" data-d="1" aria-label="速くする">＋</button></div>
      <div class="pwpre">${PACE_PRESETS.map(v => `<button data-v="${v}">${v === 1 ? '1.0' : v}${v === 1 ? '<small>標準</small>' : ''}</button>`).join('')}</div>
      <p class="pwnote">タイムラインが流れる速さだけが変わります（結果・時計は同じ）</p>
    </div>`;
    document.body.appendChild(ov);
    const range = ov.querySelector('.pwrange'), val = ov.querySelector('.pwval');
    const sync = () => {
      range.value = RBV.pace;
      range.style.setProperty('--pct', ((RBV.pace - PACE_MIN) / (PACE_MAX - PACE_MIN) * 100) + '%');
      val.textContent = '×' + RBV.pace.toFixed(2);
      ov.querySelectorAll('.pwpre button').forEach(x => x.setAttribute('aria-pressed', String(Math.abs(+x.dataset.v - RBV.pace) < 1e-6)));
    };
    sync();
    range.oninput = () => { set(+range.value); sync(); };
    ov.querySelectorAll('.pwstep').forEach(x => x.onclick = () => { set(RBV.pace + PACE_STEP * +x.dataset.d); sync(); });
    ov.querySelectorAll('.pwpre button').forEach(x => x.onclick = () => { set(+x.dataset.v); sync(); });
    ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
  };
}
// ==== SPアタックの出来(ミニゲーム)の入力メーター「威力調整」(2026-09-22タダシさん指示) ====
// 模擬戦でじぶんのSPを撃つと決めた瞬間(カットインの前)に、画面の真ん中へ出す。
// 指を左から右へスライドし、離した位置の％で威力が決まる:
//   30%未満=25%(何も取れない) ／ 30〜69%=NICE(50%) ／ 70〜99%=GREAT(75%) ／ 右端(100%)=EXCELLENT(100%)(2026-09-22タダシさん指定)
// 離した瞬間に、出来に応じた色で光る(NICE=白〜氷色・GREAT=黄・EXCELLENT=オレンジ)。
// 実戦と同じく時間は流れる: 入力の猶予7秒(過ぎたらその位置で確定)と、バトルの残り時間(opt.ck=その瞬間の時計)を減らして見せる。
// ⚠ 表示だけ。バトルの時計はSP1発10秒(GB_SP_TURNS)で数えるのは従来どおり
// 倍率はエンジンの CHARGE_PW(ゲーム内公開データ)。見た目は gbl.css の .spqwin 〜
// ---- リアルタイムのSPボタンのゲージアイコン（2026-09-24タダシさん指示）----
// ゲームのSPボタンのように、丸の中に**いつものタイプアイコン**、下から水面のように満ちる。
// 1周（SP1発ぶん）ごとに色が濃くなる: 1周目＝タイプ色・2周目＝暗い側に黒を25%・3周目以降＝黒を55%
// （点灯中のボタンの地もタイプ色なので、ゲージはそれより濃くして浮かせる）。
// 例: 消費35でゲージ100なら2.85発ぶん＝3周目(いちばん濃い)が85%まで
const spGaugeMix = (h, t, a) => { const n = parseInt(String(h).slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
  return 'rgb(' + [r, g, b].map(v => Math.round(v + (t - v) * a)).join(',') + ')'; };
function spGaugeSvg(en, cost, ja) {
  const c = (window.typeColorOf && typeColorOf(ja)) || { top: '#9ff3ff', mid: '#2b9fd8', bot: '#1b6fb0' };
  const lv = k => [c.mid, spGaugeMix(c.bot, 0, .25), spGaugeMix(c.bot, 0, .55)][Math.min(2, k)];
  const r = cost > 0 ? Math.max(0, en) / cost : 0, full = Math.floor(r + 1e-9), frac = r - full;
  const cur = frac > 1e-6 ? full : Math.max(0, full - 1), fill = frac > 1e-6 ? frac : (full ? 1 : 0);
  const under = cur > 0 ? `<rect x="0" y="0" width="36" height="36" fill="${lv(cur - 1)}"/>` : '';
  const y = +(36 * (1 - fill)).toFixed(2), part = fill > 0 && fill < 1;
  const body = part ? `M0 ${y} Q9 ${y - 2.2} 18 ${y} T36 ${y} V36 H0 Z` : `M0 ${y} H36 V36 H0 Z`;
  const top = part ? `<path d="M0 ${y} Q9 ${y - 2.2} 18 ${y} T36 ${y}" stroke="rgba(255,255,255,.75)" stroke-width="1.6" fill="none"/>` : '';
  return `<svg viewBox="0 0 36 36" aria-hidden="true">${under}<path d="${body}" fill="${lv(cur)}"/>${top}</svg><span class="sym">${typeIconHTML(ja, 20)}</span>`;
}
// ---- SPアタックが始まる演出（2026-09-23タダシさん選択・案D）----
// メーターの直前に約0.5秒: 画面のふちがわざのタイプ色で光り、真ん中から波紋が2回広がる。効果音は GonaviSound.spStart。
// 🎬演出OFF・動きを減らす設定のときは見た目を省く（音は🔊の設定どおり）。終わったら then() でメーターへ
function spStartFx(mvId, then) {
  try { if (window.GonaviSound) GonaviSound.spStart(); } catch (e) {}
  if (!fxOk()) { then(); return; }
  document.getElementById('spstfx')?.remove();
  const m = D.moves[mvId];
  const ja = m ? (D.typeJa[m.t] || '') : '';
  const col = (window.typeColorOf && typeColorOf(ja)) || { top: '#43e0ff', mid: '#2b9fd8', bot: '#1b6fb0' };
  const fx = document.createElement('div');
  fx.id = 'spstfx'; fx.className = 'spstfx';
  fx.style.cssText = `--tc1:${col.top};--tc2:${col.bot}`;
  fx.innerHTML = '<i class="edge"></i><i class="ring"></i><i class="ring r2"></i>';
  document.body.appendChild(fx);
  RBV.spstUntil = performance.now() + 520;   // 演出が終わる時刻(この間にメーターの番が来たら、終わるのを待ってから出す)
  setTimeout(then, 520);
  setTimeout(() => fx.remove(), 900);
}
// ---- ⇄交代ボタンを押した瞬間の演出（2026-09-25タダシさん選択・案A）----
// 押したボタンが一瞬白く光り、そこから金の輪が2つ広がる（約0.55秒・再生は止めない）。効果音は GonaviSound.swapPress（案5 トン・キン）。
// 受け付けた交代だけで呼ぶ（間に合わなかった入力では出さない＝SPの演出と同じ考え方）。🎬演出OFF・動きを減らす設定では見た目を省く
function swapPressFx(btn) {
  try { if (window.GonaviSound) GonaviSound.swapPress(); } catch (e) {}
  if (!fxOk() || !btn || !btn.getBoundingClientRect) return;
  const r = btn.getBoundingClientRect();
  if (!r.width) return;
  const fx = document.createElement('div');
  fx.className = 'swpfx';
  fx.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  fx.innerHTML = '<i class="flash"></i><i class="ring"></i><i class="ring r2"></i>';
  document.body.appendChild(fx);
  setTimeout(() => fx.remove(), 900);
}
function spqMeter(mvId, done, cancel, opt) {
  document.getElementById('spqwin')?.remove();
  const m = D.moves[mvId];
  const ja = m ? (D.typeJa[m.t] || '') : '';
  const col = (window.typeColorOf && typeColorOf(ja)) || { top: '#43e0ff', mid: '#2b9fd8', bot: '#1b6fb0' };
  const ov = document.createElement('div');
  ov.id = 'spqwin'; ov.className = 'spqwin';
  ov.innerHTML = `<div class="sqbox" role="dialog" aria-label="威力調整" data-zone="base" style="--tc1:${col.top};--tc2:${col.bot}">
    <button class="sqx" title="やめる（選び直す）" aria-label="やめる">✕</button>
    <div class="sqtime"><span class="sqleft" title="バトルの残り時間（入力のあいだも減ります）">⏱ <b>--:--</b></span><span class="sqttl">威力調整</span></div>
    <div class="sqhead"><span class="sqty">${typeIconHTML(ja, 34)}</span><b class="sqmv">${m ? m.n : ''}</b></div>
    <div class="sqpct"><b>0</b><i>%</i></div>
    <div class="sqmeter"><div class="sqtrack">
      ${Array.from({ length: SPQ_SEGS }, (_, i) => `<i class="sqs ${(i + 1) * (100 / SPQ_SEGS) <= SPQ_NICE_PCT ? 'z1' : (i + 1) * (100 / SPQ_SEGS) <= SPQ_GREAT_PCT ? 'z2' : 'z3'}"></i>`).join('')}<b class="sqknob"></b>
    </div><div class="sqscale"><span class="s0">0</span><span style="left:${SPQ_NICE_PCT}%">NICE</span><span style="left:${SPQ_GREAT_PCT}%">GREAT</span><span class="s100">MAX</span></div></div>
    <div class="sqjudge" aria-live="polite"></div>
    <div class="sqhint">左から右へスライドして、はなす</div>
    <i class="sqburst"></i><i class="sqring"></i><i class="sqring r2"></i>
    <span class="sqsp p1"></span><span class="sqsp p2"></span><span class="sqsp p3"></span><span class="sqsp p4"></span><span class="sqsp p5"></span><span class="sqsp p6"></span><span class="sqsp p7"></span><span class="sqsp p8"></span>
  </div>`;
  document.body.appendChild(ov);
  const box = ov.querySelector('.sqbox'), track = ov.querySelector('.sqtrack');
  const pctEl = ov.querySelector('.sqpct b'), judge = ov.querySelector('.sqjudge');
  const segs = [...ov.querySelectorAll('.sqs')];
  let pct = 0, dragging = false, fired = false, litPrev = 0;
  const tierOf = v => v >= 100 ? 'excellent' : v >= SPQ_GREAT_PCT ? 'great' : v >= SPQ_NICE_PCT ? 'nice' : 'base';
  const LIVE = { excellent: 'EXCELLENT!', great: 'GREAT!', nice: 'NICE!', base: '' };
  const setPct = v => {
    pct = Math.max(0, Math.min(100, v));
    if (pct >= 97) pct = 100;   // 右端は指が届きにくいので少し甘く
    box.style.setProperty('--pct', pct + '%');
    // 案2「セグメント」(2026-09-22タダシさん選択): 20個のブロックが左から点いていく。100%なら全部オレンジ
    const lit = Math.round(pct / (100 / SPQ_SEGS));
    // 指の動きに合わせて鳴る(⚠ 古い sound.js が残っている端末でも止まらないよう関数の有無を見る)
    if (lit !== litPrev) { const S1 = SND(); if (S1 && S1.spqSlide && lit > 0 && dragging) S1.spqSlide(pct); litPrev = lit; }
    segs.forEach((el, i) => el.classList.toggle('on', i < lit));
    pctEl.textContent = String(Math.round(pct));
    box.dataset.zone = tierOf(pct);
    judge.textContent = LIVE[tierOf(pct)];
  };
  const xToPct = x => { const r = track.getBoundingClientRect(); return r.width ? (x - r.left) / r.width * 100 : 0; };
  const onDown = e => {
    if (fired) return;
    dragging = true; box.classList.add('drag');
    try { track.setPointerCapture(e.pointerId); } catch (x) {}
    setPct(xToPct(e.clientX)); e.preventDefault();
  };
  const onMove = e => { if (!dragging || fired) return; setPct(xToPct(e.clientX)); e.preventDefault(); };
  // 時間: バトルの残り時間(opt.ck=その瞬間の時計・ターン換算)と入力の猶予7秒を0.1秒ごとに減らす。猶予が切れたらその位置で確定
  const t0 = performance.now();
  const leftEl = ov.querySelector('.sqleft b');
  const ck0 = opt && opt.ck != null ? opt.ck : null;
  // 猶予の残りは画面に出さない(2026-09-22タダシさん指示で右上のメーターは廃止)。過ぎたらその位置で確定するのは同じ
  const tickT = () => {
    const el = (performance.now() - t0) / 1000;
    const inLeft = Math.max(0, SPQ_INPUT_SEC - el);
    if (ck0 != null) {
      const leftT = Math.max(0, GB_ROUND_TURNS - ck0 - el * 2);
      leftEl.textContent = rbClock(leftT) + '.' + Math.floor((leftT / 2 % 1) * 10);
      ov.querySelector('.sqleft').classList.toggle('low', leftT < 120);
    }
    if (inLeft <= 0 && !fired) { dragging = true; onUp(); }   // 猶予切れ: 触っていなければ0%=25%で確定
  };
  const timer = setInterval(tickT, 100);
  const onUp = () => {
    if (!dragging || fired) return;
    clearInterval(timer);
    dragging = false; fired = true; box.classList.remove('drag');
    const tier = tierOf(pct), pw = spqFromPct(pct);
    box.dataset.tier = tier; box.classList.add('fire');
    judge.textContent = tier === 'base' ? '威力 25%' : LIVE[tier];
    const S2 = SND(); if (S2 && S2.spqResult) S2.spqResult(tier);   // 出来ごとの音(NICE未満／NICE／GREAT／EXCELLENT)
    setTimeout(() => { ov.remove(); done(pw); }, tier === 'base' ? 700 : 1150);
  };
  track.addEventListener('pointerdown', onDown);
  track.addEventListener('pointermove', onMove);
  track.addEventListener('pointerup', onUp);
  track.addEventListener('pointercancel', onUp);
  ov.querySelector('.sqx').onclick = () => { if (fired) return; clearInterval(timer); ov.remove(); if (cancel) cancel(); };
  setPct(0); tickT();
}
const RBUI = { pts: {}, order: [], open: null };
// next(倒れて次を出す)に💀を付けない: 場に出したポケモンが倒れたように見える(2026-08-30タダシさん指摘)
const RB_ICON = { sp: '⚡', sh: '🛡', swap: SWAPMK, msw: SWAPMK, next: '', lead: SWAPMK, msp: '⚡' };
// 決断チップのマーク。⚠ シールドを**使わなかった**ときは盾を出さない
// (2026-09-07タダシさん指示: 盾があると「シールドを使った」と錯覚する)
// ⚡=SPアタックの判断。**「＋N」(ノーマルアタックを余分に打ってから選び直す)は👊**にして区別する
// (2026-09-10タダシさん指示: ⚡にすると、ノーマルアタックのマークなのかSPのマークなのか分からなくなる)
const chipIcon = p => (p.kind === 'sh' && p.ans && p.ans.a === 'no') ? ''
  : (p.kind === 'sp' && p.ans && p.ans.a === 'wait') ? '👊' : RB_ICON[p.kind];

// ---- 模擬戦の演出(FX・2026-08-30タダシさん指示「ゲームっぽく動きのある演出を」) ----
// くりだした／交代／SP発動／たおれた／フォルムチェンジ の場面で再生を止めてカットインを見せる。
// **見た目だけ**の追加で、バトルの計算・ターン・⏱秒には一切影響しない(停滞するのは再生だけ)。
// ×2/×4では時間を短縮。「結果だけ見る」・⏩スキップ・reduced-motion・✨OFFでは出さない。
// ポケモン本体の絵は著作権の都合で使えないので、光・カットイン・揺れで戦闘の熱を出す方針
const FX_KEY = 'gbl_fx';
const FX = { on: (() => { try { return localStorage.getItem(FX_KEY) !== '0'; } catch (e) { return true; } })() };
const fxSave = () => { try { localStorage.setItem(FX_KEY, FX.on ? '1' : '0'); } catch (e) {} };
const fxOk = () => FX.on && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const fxLayer = () => {
  let l = document.getElementById('fxlayer');
  if (!l) { l = document.createElement('div'); l.id = 'fxlayer'; document.body.appendChild(l); }
  return l;
};
// 演出全体の速さ(2026-08-31タダシさん指示「全てを50%遅く」＝時間を1.5倍)。
// 個別の長さ(1400等)はこの係数を掛ける前の値のまま持ち、速さの調整はここ1か所で行う
const FX_SLOW = 1.5;
// 1つの演出を出して、時間(再生速度で短縮)を返す
function fxShow(cls, html, dur) {
  const d = Math.max(300, Math.round(dur * FX_SLOW / (RBV.speed || 1)));
  const el = document.createElement('div');
  el.className = 'fxitem ' + cls;
  el.style.setProperty('--fxd', d + 'ms');
  el.innerHTML = html;
  fxLayer().appendChild(el);
  // ⚠ 演出のアニメが終わったら **.fxhold** を付けて「名前の帯」だけを残す(2026-09-07タダシさん指示)。
  //   キーフレームはどれも最後に opacity:0 で消えるので、要素を残すだけでは画面が空になり、
  //   一呼吸のあいだ固まったように見える(「交代した！」の表示は硬直のあいだ出したままにする)
  // ⚠ 付けるのは**アニメが終わる少し前(82%)**(2026-09-07タダシさん報告)。
  //   ちょうど終わりに付けると、キーフレームの最後(opacity:0)を通ってから静止表示に変わるので
  //   「一瞬消えて、また出る」ちらつきになる。
  //   ⚠ **ちょうど80%**にする(2026-09-07タダシさん報告)。キーフレームの節目が80%なので、
  //   そこで止めれば姿勢が一致してピクッと揺れない(82%だと補間の途中で、固定値との差が揺れになる)
  setTimeout(() => el.classList.add('fxhold'), Math.round(d * 0.80));
  // 片づけは fxRun が「次の演出を出す直前」と「done の直前」に行う。これは取りこぼしの保険
  setTimeout(() => el.remove(), d + 80 + Math.round((FX_POST + FX_GAP) / (RBV.speed || 1)));
  return d;
}
// 名前(シャドウ○○を含む)からタイプアイコンを引く(2026-09-01タダシさん指示・
// 場に出る演出とVSカードで名前の横に出す=どのポケモンかの判断が速くなる)。結果はキャッシュ
const TY_BY_NAME = {};
function tyIco(nm) {
  if (!nm) return '';
  const base = nm.replace(/^シャドウ/, '');
  if (!(base in TY_BY_NAME)) {
    const p = Object.values(D.pokemon).find(x => x.n === base);
    TY_BY_NAME[base] = p ? typePairHTML(p.ty.map(t => D.typeJa[t]), 15) : '';
  }
  return TY_BY_NAME[base];
}
// ゲームのシールド(六角形タイルの結晶)を再現したアイコン(2026-08-31タダシさん指示)。
// 半径2の六角形クラスタ=19枚のタイルに、ピンク→紫→水色のグラデーションを通しで敷く
function shieldSvg() {
  const s = 15, polys = [];
  for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) {
    if (Math.abs(q + r) > 2) continue;
    const cx = s * Math.sqrt(3) * (q + r / 2), cy = s * 1.5 * r, c = [];
    for (let i = 0; i < 6; i++) { const th = Math.PI / 180 * (60 * i - 30);
      c.push((cx + s * 0.9 * Math.cos(th)).toFixed(1) + ',' + (cy + s * 0.9 * Math.sin(th)).toFixed(1)); }
    polys.push(`<polygon points="${c.join(' ')}"/>`);
  }
  return `<svg class="shcry" viewBox="-62 -58 124 116" aria-hidden="true"><defs>
    <linearGradient id="shcg" gradientUnits="userSpaceOnUse" x1="0" y1="-56" x2="0" y2="56">
      <stop offset="0" stop-color="#ffb1e8"/><stop offset=".45" stop-color="#c07bff"/><stop offset="1" stop-color="#8fd6ff"/>
    </linearGradient></defs>${polys.join('')}</svg>`;
}
// HPバーの「残像」(2026-08-31タダシさん指示・HPが減る動きの演出):
// 本体のバーはすぐ減り、うしろの白い残像がひと呼吸おいてゆっくり追いかけて減る。
// 増えたとき(対面が替わった・巻き戻した)は残像も即座に合わせる(変な逆再生をしない)
function hpGhost(gEl, w, instant) {
  if (!gEl) return;
  const prev = +(gEl.dataset.p || 100);
  // ⚠ instant = HUDを作り直した直後。DOMが新しいと「前の値」が分からず(CSSの初期値=100%)、
  //   そのままだと**HPバーが白くなって100%からグイッと縮む**変な動きになる(2026-09-07タダシさん報告)
  gEl.style.transition = (!instant && w < prev - 0.5) ? 'width 1.24s cubic-bezier(.25,.6,.3,1) .39s' : 'none';
  gEl.style.width = w + '%';
  gEl.dataset.p = w;
}
// 画面の揺れ(SPの着弾)。transformはタイムラインとHUDにだけ当てる
function fxQuake() {
  document.querySelectorAll('.rbfeed, .rbhud').forEach(e => {
    e.classList.remove('fxquake'); void e.offsetWidth; e.classList.add('fxquake');
    setTimeout(() => e.classList.remove('fxquake'), 750);
  });
}
// 1件の演出。f = {k, side, name, mv, mk} 。返り値=かかる時間(ms)
// ⚠ **効果音はここで鳴らす**(2026-09-19)。行が現れた瞬間にまとめて鳴らすと、
//   ①カットインの順番と音がずれる ②決断に答えた直後にまとめて出る行の音が丸ごと鳴らない、の2つが起きていた
function fxOne(f) {
  sndFx(f);
  const sideCls = f.side ? 'foe' : 'me';
  if (f.k === 'vs') {
    return fxShow('fxvs', `<div class="vswrap"><span class="pn me">${f.me || ''}${tyIco(f.me)}</span><em>VS</em><span class="pn foe">${f.foe || ''}${tyIco(f.foe)}</span></div>`, 1400);
  }
  if (f.k === 'in') {   // くりだした: ボールが開いて閃光→名前の帯
    return fxShow('fxin ' + sideCls, `<div class="inwrap"><i class="fball"></i><i class="burst"></i>
      <span class="spark s1"></span><span class="spark s2"></span><span class="spark s3"></span>
      <span class="spark s4"></span><span class="spark s5"></span><span class="spark s6"></span>
      <div class="tx"><b class="wh">${f.side ? 'あいて' : 'じぶん'}</b>は ${f.name || ''}${tyIco(f.name)} をくりだした！</div></div>`, 1400);
  }
  if (f.k === 'swap') {   // 交代: ボールに戻して飛び去る→⇄→新しいボールが飛び込んで開く(2段)＋名前の帯
    return fxShow('fxswapfx ' + sideCls, `<div class="swwrap"><div class="stage">
      <i class="fball out"></i><i class="swspin">${SWAPMK}</i><i class="fball in"></i>
      <i class="burst"></i>
      <span class="spark s1"></span><span class="spark s2"></span><span class="spark s3"></span>
      <span class="spark s4"></span><span class="spark s5"></span><span class="spark s6"></span></div>
      <div class="tx"><b class="wh">${f.side ? 'あいて' : 'じぶん'}</b>は ${f.name || ''}${tyIco(f.name)} に交代した！</div></div>`, 1700);
  }
  // 交代受けが決まった瞬間(2026-09-07タダシさん指示)。SPほど長くない**短い一撃の演出**で、
  // 「よし決まった！」「うわ、決められた！」の気持ちが出るようにする。
  // side = 交代受けを決めた側(じぶん=水色・あいて=金)
  // 2026-09-08タダシさん指示「もう少し大きく、見栄えよく」→ SPと同じ横いっぱいの帯に、回る⇄＋大きな見出し
  if (f.k === 'pivot') {
    return fxShow('fxpivot ' + sideCls, `<div class="pvband"><i class="pvshine"></i>
      <div class="pvmk"><i class="ring"></i><i class="ring r2"></i><i class="pvspin">${SWAPMK}</i>
        <span class="spark s1"></span><span class="spark s2"></span><span class="spark s3"></span>
        <span class="spark s4"></span><span class="spark s5"></span><span class="spark s6"></span></div>
      <div class="tx"><b class="ttl">${f.side ? '交代受けされた！' : '交代受け成功！'}</b>${
        f.name ? `<span class="who">${f.name}${tyIco(f.name)} が受けた</span>` : ''}</div></div><i class="flash"></i>`, 1150);
  }
  if (f.k === 'sp') {   // SP発動: タイプ色の斜め帯のカットイン＋着弾の揺れ
    const ja = D.typeJa[MOVE_TYPE[f.mv]] || '';
    const c = (window.typeColorOf && typeColorOf(ja)) || { top: '#43e0ff', mid: '#2b9fd8', bot: '#1b6fb0' };
    // SPカットインだけさらに30%遅く(1150→1495・2026-08-31タダシさん指示)
    const d = fxShow('fxsp ' + sideCls, `<div class="band" style="--fc1:${c.top};--fc2:${c.bot}">
      <span class="mvn">${f.mv || 'SPアタック'}</span></div><i class="flash"></i>`, 1920);   // 2026-09-13タダシさん指示: SPの再生は前後の間込みで約4秒(1920×FX_SLOW＋FX_PRE＋FX_POST)
    if (f.shd) {
      // シールドでブロック: カットインに続けて六角形のドームを出す(防いだので着弾の揺れは無し)
      const delay = Math.min(Math.round(d * 0.55), Math.round(806 * FX_SLOW));
      setTimeout(() => fxOne({ k: 'shd', side: 1 - f.side }), delay);   // ドームは防いだ側
      return delay + Math.max(300, Math.round(950 * FX_SLOW / (RBV.speed || 1)));
    }
    setTimeout(fxQuake, Math.min(d * 0.62, Math.round(700 * FX_SLOW)));
    return d;
  }
  if (f.k === 'shd') {   // シールドのドーム(ゲームのブロック画面を六角形の光の面で再現)
    const hex = (cx, cy, r) => { const p = [];
      for (let a = 0; a < 6; a++) { const th = Math.PI / 3 * a + Math.PI / 6;
        p.push((cx + r * Math.cos(th)).toFixed(1) + ',' + (cy + r * Math.sin(th)).toFixed(1)); }
      return p.join(' '); };
    // 最下段の両端は置かない(2026-08-31タダシさん指示・ゲームのドームの丸みを再現)
    const cs = [[160, 84], [260, 84], [360, 84],
      [110, 171], [210, 171], [310, 171], [410, 171],
      [160, 258], [260, 258], [360, 258]];
    const polys = cs.map(([x, y], i) => `<polygon points="${hex(x, y, 56)}" style="animation-delay:${i * 33}ms"/>`).join('');
    return fxShow('fxshd ' + sideCls, `<div class="shwrap">
      <svg viewBox="0 0 520 330" aria-hidden="true"><defs>
        <linearGradient id="fxshg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#d24bff"/><stop offset=".5" stop-color="#7b5cff"/><stop offset="1" stop-color="#38c7ff"/>
        </linearGradient></defs>${polys}</svg>
      <div class="shcap"><div class="tx">🛡 ブロック！</div></div></div>`, 950);
  }
  if (f.k === 'ko') {   // たおれた／たおした(2026-08-31タダシさん指示で強化)
    if (f.win) {
      // たおした: 白い閃光→二重の衝撃波リング→金の破片が飛び散る→💥がズドン＋画面の揺れ
      const d = fxShow('fxko win', `<div class="kowrap">
        <i class="kflash"></i><i class="kring r1"></i><i class="kring r2"></i>
        <span class="kshard k1"></span><span class="kshard k2"></span><span class="kshard k3"></span>
        <span class="kshard k4"></span><span class="kshard k5"></span><span class="kshard k6"></span>
        <span class="kshard k7"></span><span class="kshard k8"></span>
        <i class="mk">💥</i><div class="tx"><b class="wh">あいて</b>の ${f.name || ''} をたおした！</div></div>`, 1550);
      setTimeout(fxQuake, Math.min(Math.round(d * 0.2), 600));
      return d;
    }
    // たおれた: 赤い被弾フラッシュ→画面が暗転→💀が傾きながら沈み、足元に土煙
    return fxShow('fxko lose', `<div class="kowrap">
      <i class="mk">💀</i>
      <span class="kdust d1"></span><span class="kdust d2"></span><span class="kdust d3"></span>
      <div class="tx"><b class="wh">じぶん</b>の ${f.name || ''} はたおれた…</div></div>`, 1550);
  }
  if (f.k === 'end') {   // 決着: WIN=金の閃光とリング ／ LOSE=暗転
    const win = !!f.win;
    const ttl = f.timeUp ? `TIME UP<small>${win ? 'WIN' : f.outcome === 'draw' ? 'DRAW' : 'LOSE'}</small>`
      : win ? 'WIN' : (f.outcome === 'timeout' ? 'TIME UP' : f.outcome === 'draw' ? 'DRAW' : 'LOSE');
    return fxShow('fxend ' + (win ? 'win' : 'lose'), `<div class="endwrap">
      <i class="ering e1"></i><i class="ering e2"></i><i class="eflash"></i>
      <div class="ebig">${ttl}</div></div>`, 2100);
  }
  if (f.k === 'form') {   // フォルムチェンジ: 光の輪＋マーク
    return fxShow('fxform', `<div class="fmwrap"><i class="ring"></i><i class="mk">${f.mk || '✨'}</i><div class="tx">${f.name || ''}</div></div>`, 1910);
  }
  return 0;
}
// 演出の「再生済みキー」。決断(シールドの使う/受ける等)の直後は画面を作り直して
// 途中まで一気に表示するため、これが無いと質問で隠れていたSPの演出が飛んだり(取りこぼし)、
// 逆に同じ演出が二重に出たりする(2026-08-30タダシさん報告で追加)
// ⚠⚠ 記録は「行ごと」ではなく**演出1つごと**にする(2026-09-20タダシさん報告で根治)。
//   行ごと(gt + data-fx全体)を鍵にしていたため、**あとから同じ行に演出が増えると鍵が変わり、
//   すでに流した演出まで「未再生」と判定されてもう一度流れていた**。
//   例: バトルスタート直後に⇄で交代すると、VSカードの行の演出が
//       [VS] → [VS, じぶん交代, あいて交代] に変わる ＝ 交代のあとにVSがもう一度流れる。
//   演出ごとの鍵にすれば、増えたぶん(交代)だけが流れる。
const fxList = el => {
  try { const a = JSON.parse(el.dataset.fx); return Array.isArray(a) ? a : (a ? [a] : []); }
  catch (e) { return []; }
};
const fxKey1 = (el, f) => el.dataset.gt + '|' + (el.dataset.li || '') + '|' + JSON.stringify(f);
const fxNew = el => fxList(el).filter(f => !RBV.fxDone.has(fxKey1(el, f)));
const fxPending = els => els.filter(e => e.dataset.fx && fxNew(e).length);
// 今あらわれた要素の未再生の演出を返す。✨OFF・reduced-motionのときは再生済み扱いにして
// 空を返す(あとでONに切り替えたとき、たまっていたぶんがまとめて出ないように)
const fxConsume = els => {
  const list = fxPending(els);
  if (fxOk()) return list;
  list.forEach(e => fxList(e).forEach(f => RBV.fxDone.add(fxKey1(e, f))));
  return [];
};
// data-fx を持つ要素の演出を順番に再生して、終わったら done()
// 演出の前後の「一呼吸」(2026-09-07タダシさん指示・進みが早すぎる感を無くす)。
// 速さの設定(×2/×4)で割るので、急ぎたい人は従来どおり速く見られる
const FX_PRE = 420, FX_POST = 700, FX_GAP = 260;
// 演出のフレームを片づける。一呼吸のあいだは出したままにして、次を出す直前に消す
const fxClear = () => { const l = document.getElementById('fxlayer'); if (l) l.textContent = ''; };
// 演出の要素から「その演出が属する対面(leg)の番号」を取り出す(HUDをその時点の状態にするため)
const fxLi = el => { const v = el && el.dataset ? el.dataset.li : null; return v == null || v === '' ? undefined : +v; };
// その行が終わった時点の状態の番号(rowHud の位置)。⚠ HUDはこれで**行ごと**に塗る
// (同じターンに両者のSPが解決したとき、ターン終わりの状態で塗ると両方のHPバーが一度に減る・2026-09-19タダシさん報告)
const fxHf = el => { const v = el && el.dataset ? el.dataset.hf : null; return v == null || v === '' ? null : +v; };
// その行の演出が**再生を止めない演出**（HUDの⇄ボタンで交代したときのカットイン）かどうか。
// 実戦の交代はリアルタイムなので、演出のあいだもタイムラインを流し続ける(2026-09-07タダシさん指示)
const fxLive = el => {
  try { const a = JSON.parse(el.dataset.fx); return Array.isArray(a) && a.length > 0 && a.every(x => x && x.live); }
  catch (e) { return false; }
};
// 演出の世代。あとから始まった演出が優先＝止めない演出の途中で次の演出が来たら、そちらへ譲る
let FX_GEN = 0;
// list=演出の並び ／ done=すべて終わったあと ／ onHit=最初の演出の後半で1回だけ呼ぶ
// (⚠ HUDの更新はここで行う。先に更新すると、カットインを見ているあいだにHPバーが
//   減り終わってしまい「HPが減る演出が無い」ように見える・2026-09-07タダシさん報告)
// 演出を再生中か。⚠ **再生中に次の演出が来たら、いまのを最後まで流してから始める**
// (2026-09-19タダシさん報告「SPを2発ためて連続でタップすると1発目の演出がカットされる」)。
// 原因は、入力を受け付けた直後の画面の作り直し(run)が fxRun を呼び、FX_GEN で再生中の演出を降ろしていたこと
// ⚠ 待ちは**1枠ではなく列**(FX_Q・2026-09-24タダシさん報告「あいてを倒したのに『くりだした！』ではなく『交代した！』で出てきた」)。
//   1枠(FX_WAIT)だと、待っている演出があるところへ次の演出が来ると**前のものを上書きして捨てていた**
//   (捨てられた「くりだした！」は再生済みにならず二度と出ない→次の「交代した！」だけが見える)。
//   FX_CUR = いま流している並び(⇄の割り込みで降ろされたとき、まだ流していない行を列の先頭へ戻すため)
let FX_BUSY = false, FX_Q = [], FX_CUR = null;
// 仕切り直し(バトルスタート・↺やり直し)で、前の演出と音を降ろす。
// ⚠ これが無いと、前のバトルの静止表示(.fxhold)が残ったままスタートし、
//   「交代した！」が出てから VS が出る順番違いに見える(2026-09-19タダシさん報告)
function fxDrop() {
  FX_GEN++; FX_BUSY = false; FX_Q = []; FX_CUR = null; fxClear();
  const S = SND(); if (S) S.stop();
}
function fxRun(list, done, onHit) {
  // ⇄交代のカットイン(再生を止めない演出)だけは、従来どおり割り込んでよい
  const live = list.length > 0 && list.every(fxLive);
  if (FX_BUSY && !live) { FX_Q.push({ list: list, done: done, onHit: onHit }); return; }
  // ⇄交代(止めない演出)の割り込み: 降ろされる並びの**まだ流していない行**は捨てずに列の先頭へ戻す。
  //   続きの進行(done)は割り込んだ側がタイマーを動かし直すので、戻した分は演出を流すだけ(done は空)
  if (FX_BUSY && live && FX_CUR) {
    const rest = FX_CUR.list.slice(FX_CUR.i);
    if (rest.length) FX_Q.unshift({ list: rest, done: () => {}, onHit: null });
  }
  let i = 0;
  const gen = ++FX_GEN;                       // 途中で新しい演出が始まったら、この回は静かに降りる
  FX_BUSY = true;
  const cur = { list: list, i: 0 };
  FX_CUR = cur;
  const sp = () => Math.max(1, RBV.speed || 1);
  // ⚠ 再生中に画面を作り直していたら、そちらを優先する(古い done は捨てる＝古いDOMへ進めない)
  const fin = () => {
    if (gen !== FX_GEN) return;               // 新しい演出に譲った(FX_BUSY はそちらが持っている)
    FX_BUSY = false; FX_CUR = null; fxClear();
    // 待っている演出があれば順に流す(いちばん新しい画面の done が最後に呼ばれる＝従来の1枠と同じ考え方)。
    // ⚠ 待っているあいだに再生済みになった行(同じ行が何度も積まれる)は**流さずに飛ばす**(2026-09-25・点検の自動検査で発見)。
    //   演出中に答えや⏩を続けて押すと、画面を作り直すたびに同じ行が列に積まれ、中身の無い演出ごとに
    //   一呼吸(FX_PRE＋FX_POST≒1.1秒)の空白が積み重なって、10秒以上なにも動かない時間ができていた
    let w;
    while ((w = FX_Q.shift())) {
      const rest = w.list.filter(el => fxNew(el).length);
      if (rest.length) { fxRun(rest, w.done, w.onHit); return; }
      w.done();                 // 流すものが無い＝すぐ次へ(古い画面の done は onScreen で自分から降りる)
      if (FX_BUSY) return;      // done の中で新しい演出が始まった
    }
    done();
  };
  let played = 0;   // この並びで実際に流した演出の数(⏩で全部が再生済みになったときは、一呼吸を置かずに終える・2026-09-25)
  const step = () => {
    if (gen !== FX_GEN) return;
    // ⚠ 最後の演出も「一呼吸のあいだ出したまま」にして、done の直前に片づける
    if (i >= list.length) { setTimeout(fin, played ? FX_POST / sp() : 0); return; }
    fxClear();   // 前の行の演出を片づけてから次へ
    const el = list[i];
    // ⚠ この行の**まだ流していない演出だけ**を流す(2026-09-20)。
    //   行ごとに再生済みを持つと、あとから演出が増えたときに最初から流し直してしまう
    const fs = fxNew(el);
    fs.forEach(f => RBV.fxDone.add(fxKey1(el, f)));
    i++; cur.i = i;
    if (!fs.length) { setTimeout(step, 0); return; }
    played += fs.length;
    // ⚠ 同じ行に演出が複数あるときは**順番に**流す(2026-09-07タダシさん指示)。
    //   まとめて同時に出すと、たとえば「VSカード」と「開幕交代」が重なって、
    //   どちらが先に起きたのか分からなくなる
    let first = true;
    const seq = k => {
      if (gen !== FX_GEN) return;
      if (k >= fs.length) { setTimeout(step, FX_GAP / sp()); return; }
      if (k > 0) fxClear();   // 同じ行の次の演出へ移るときも、直前に片づける
      const d = fxOne(fs[k]);
      // 着弾(SPの揺れ)と同じタイミングでHUDを更新する＝カットインのあとにHPがガクッと減って見える。
      // ⚠ **演出ごとに呼ぶ**(まとめて1回にすると、SPのカットインの最中に
      //   もう交代後のポケモンがHUDに出て、頭がぐちゃぐちゃになる)
      // ⚠ 「交代受け成功！」はSPの前に出すので、HUDの更新(HPが減る)はその**後ろのSPの着弾**に合わせる
      //   (2026-09-08タダシさん指示。成功！の最中にHPが減ると順番が逆に見える)
      if (first && (fs[k].k !== 'pivot' || k === fs.length - 1)) {
        first = false;
        if (onHit) setTimeout(() => onHit(el), Math.min(Math.round(d * 0.62), Math.round(700 * FX_SLOW / sp())));
      }
      setTimeout(() => seq(k + 1), d + FX_GAP / sp());
    };
    seq(0);
  };
  setTimeout(step, FX_PRE / sp());
}
// 演出が流れていなければすぐ、流れていれば**いま待っている演出の最後**に回して呼ぶ(2026-09-25)。
// ⏩決断まで で決着に達したときの「決着の演出・パネル」など、演出の順番を崩さずに続きを頼むときに使う
function fxIdle(fn) { if (FX_BUSY) FX_Q.push({ list: [], done: fn, onHit: null }); else fn(); }
// data-fx属性のHTML(単引用符で囲むのでJSONの単引用符だけ実体参照にする)
const fxAttr = fx => fx && fx.length ? ` data-fx='${JSON.stringify(fx).replace(/'/g, '&#39;')}'` : '';
// ---- 模擬戦の効果音(assets/sound.js・2026-09-18タダシさん選択) ----
// ねらいは**ノーマルアタックの回数を耳で数えられるようにすること**。音は演出(🎬)とは別に入り切りできる。
// ⚠ 音を鳴らすのは**再生で行が新しく現れたとき**だけ(revealStep)。決断後の描き直しで過去の行をまとめて
//    出すとき(revealTo)は鳴らさない＝同じ場面の音が二重に鳴らない
const SND = () => (window.GonaviSound && window.GonaviSound.isOn()) ? window.GonaviSound : null;
const sndOn = () => !!(window.GonaviSound && window.GonaviSound.isOn());
// SPアタックの効果(音の出し分け)。's'=こうかばつぐん / 'w'=いまひとつ / 'n'=等倍
function sndEff(mvName, defKey) {
  try {
    const ty = MOVE_TYPE[mvName], p = defKey && D.pokemon[defKey];
    if (!ty || !p || !D.chart[ty]) return 'n';
    const row = D.chart[ty];
    let m = 1;
    (p.ty || []).forEach(t => { const i = D.types.indexOf(t); if (i >= 0) m *= row[i]; });
    return m > 1.01 ? 's' : m < 0.99 ? 'w' : 'n';
  } catch (e) { return 'n'; }
}
// 行に持たせる音の情報(カットインの無いものだけ。SP・交代・撃退は data-fx から拾う)
const sndAttr = s => s && s.length ? ` data-snd='${JSON.stringify(s)}'` : '';
// じぶんのノーマルアタック {k:'atk', tn:わざのターン数} と、
// ミミッキュの「ばけのかわがはがれた！」{k:'form'}（＝すがたが変わる音。カットイン演出は無いので音だけ）
function sndOfRow(r) {
  const out = [];
  const e = r.ev[0];
  if (e && e.full === undefined) out.push({ k: 'atk', tn: e.tn || 1 });
  // disguised は**撃った側**のイベントに付く（はがれたのは受けた側）
  if ((r.ev[0] && r.ev[0].disguised) || (r.ev[1] && r.ev[1].disguised)) out.push({ k: 'form' });
  // ギルガルド（シールド⇄ブレード）・モルペコ（まんぷく⇄はらぺこ）もすがたが変わる音（2026-09-21タダシさん指示）。
  // SPを撃つたびに切り替わるので、**SPのカットインが終わってから**鳴らす＝SPの音と重ねない（演出を分ける）。
  // 1行に何回変わっても音は1回（ギルガルド同士でブレード化と防御でのシールド戻りが同じ行に来ることがある）
  else if ([r.ev[0], r.ev[1]].some(x => x && (x.formTo || x.foeFormTo || x.mformTo))) out.push({ k: 'form' });
  // 能力変化（2026-09-21タダシさん指示）: 上がった／下がった・変わった側（0=じぶん・1=あいて）。SPが当たった少しあとに鳴らす
  [0, 1].forEach(sd => {
    const b = r.ev[sd] && r.ev[sd].buff;
    if (!b || !b.from || !b.to) return;
    const d = (b.to[0] - b.from[0]) + (b.to[1] - b.from[1]);
    const up = d > 0 || (d === 0 && (b.to[0] > b.from[0] || b.to[1] > b.from[1]));
    out.push({ k: 'buff', up, side: b.target === 'opponent' ? 1 - sd : sd });
  });
  return out.length ? out : null;
}
// ⚠ 1つの行に演出が複数あるとき、音も**カットインと同じ順番・同じ間**でずらす(2026-09-19)。
//   まとめて同時に鳴らすと、SPの音とシールドやフォルムチェンジの音が重なって潰れる。
//   値は fxOne / fxShow / fxRun と同じ式なので、**演出の長さを変えたらここもそろえる**
const SND_FXD = { vs: 1400, in: 1400, swap: 1700, pivot: 1150, sp: 1920, ko: 1550, form: 1910 };
// その演出ぶん進む時間(秒)。演出OFFのときは短く一定にする(音は演出とは別に鳴るため)
function sndStep(f) {
  const sp = Math.max(1, RBV.speed || 1);
  if (!fxOk()) return f.k === 'sp' ? .9 : .5;
  let d = Math.max(300, Math.round((SND_FXD[f.k] || 600) * FX_SLOW / sp));
  if (f.k === 'sp' && f.shd) d = sndShdMs(sp) + Math.max(300, Math.round(950 * FX_SLOW / sp));
  return (FX_PRE / sp + d + FX_POST / sp + FX_GAP / sp) / 1000;
}
// シールドのドームが出るまでの時間(fxOne の sp の delay と同じ式)
const sndShdMs = sp => Math.min(Math.round(Math.max(300, Math.round(1920 * FX_SLOW / sp)) * .55), Math.round(806 * FX_SLOW));
// 1つの演出の音。⚠ SPアタックだけ**じぶんとあいてで別の音**(2026-09-19タダシさん指示・あいて＝怪光線)。
// 交代・くりだす・撃退は両側とも同じ音（画面のカットインで側が分かるため）。
// 決着(end)だけはここで鳴らさない（RBV.endSnd で1バトル1回だけ鳴らす）
function sndFx(f, at) {
  const S = SND(); if (!S || !f) return;
  if (f.k === 'sp') S.sp(f.eff, f.side, at);
  else if (f.k === 'vs') S.vs(at);            // バトルスタート
  else if (f.k === 'in') S.intro(at);         // ポケモンをくりだす
  else if (f.k === 'swap') S.swap(at);
  // あいてをたおした(win)は専用の音(2026-09-24タダシさん指示・候補の選択待ちのあいだは従来と同じ音)。たおされたは「叩きつける」
  else if (f.k === 'ko') (f.win && S.koWin ? S.koWin : S.ko)(at);
  else if (f.k === 'pivot') S.pivot(f.side, at);          // 交代受け(じぶん=成功・あいて=された で別の音)
  else if (f.k === 'shd') S.shield(at);                   // シールドのブロック
  else if (f.k === 'form') (f.spit ? S.spit : S.form)(at); // 吐き出した=反撃／咥えた=すがたが変わる
}
// 行が現れたときに鳴らす。i = タイムライン内の位置(描き直しても変わらないので、二重再生の見分けに使う)
// ⚠ カットインが流れるとき、その音は fxOne が**演出と同じ瞬間**に鳴らす。ここで鳴らすのは
//   ①ノーマルアタック(カットイン無し) ②ミミッキュのばけのかわ(カットイン無し)
//   ③演出OFF・reduced-motion のときのカットインぶん、の3つだけ
function sndRow(el, i) {
  const S = SND(); if (!S || !el || !el.dataset) return;
  // ⚠ 鳴らし済みの印は「行ごとの番号(data-hf)」で持つ（2026-09-21）。タイムラインの何行目か(i)で持つと、
  //   決断に答えて行が差し込まれたとき番号がずれ、**まだ鳴らしていない行（あいてのSPなど）を鳴らし済みと取り違える**
  //   （演出OFFでSPの音が抜けていた原因）。data-hf の無い行（チップなど）だけ従来の i を使う
  //   行の中身（演出・音の印）も混ぜる＝選び直して同じ番号に別の行が来ても取り違えない
  const key = (el.dataset.hf != null && el.dataset.hf !== '' ? 'h' + el.dataset.hf : i) + '|' + el.dataset.gt + '|' + (el.dataset.fx || '') + '|' + (el.dataset.snd || '');
  if (RBV.sndDone.has(key)) return;
  RBV.sndDone.add(key);
  let extra = [];   // カットインの無い音(ミミッキュ)は、カットインの音が終わってから鳴らす
  if (el.dataset.snd) {
    try {
      let a = JSON.parse(el.dataset.snd);
      if (!Array.isArray(a)) a = [a];
      a.forEach(x => { if (x.k === 'atk') S.atk(x.tn, rbRate()); else extra.push(x); });
    } catch (e) { }
  }
  let t = 0, spAt = null;
  if (el.dataset.fx) {
    const play = !fxOk();   // 演出が流れないときだけ、ここで鳴らす
    try {
      JSON.parse(el.dataset.fx).forEach(f => {
        if (play) {
          sndFx(f, t);
          if (f.k === 'sp' && f.shd) S.shield(t + .7);   // シールドのドームぶん遅らせる
        }
        // SPの音が鳴り始める時刻（演出あり＝FX_PREのあと・なし＝その場）。能力変化の音はここから数える
        if (f.k === 'sp' && spAt == null) spAt = t + (play ? 0 : FX_PRE / Math.max(1, RBV.speed || 1) / 1000);
        t += sndStep(f);
      });
    } catch (e) { }
  }
  // 能力変化はSPの着弾（音の1.05秒）の少しあと。SPの無い行（あり得ないが念のため）はカットインのあと
  const buffAt = spAt != null ? spAt + 1.45 / Math.max(1, RBV.speed || 1) : t;
  let nb = 0;
  extra.forEach(x => {
    if (x.k === 'form') S.form(t);
    else if (x.k === 'buff' && S.buff) S.buff(x.up, x.side, buffAt + .5 * nb++);
  });
}
// タイムラインの1行(エンジンのsub行)から、SP発動とフォルムチェンジの演出を拾う
// keys = [じぶんのkey, あいてのkey]（SPアタックの音を相性で出し分けるために使う）
function fxOfRow(r, keys) {
  const out = [];
  [0, 1].forEach(sd => {
    const e = r.ev[sd];
    if (!e || e.full === undefined) return;
    out.push({ k: 'sp', side: sd, mv: e.move, shd: !!e.shielded, eff: sndEff(e.move, keys && keys[1 - sd]) });
    if (e.gulpOn) out.push({ k: 'form', side: sd, mk: GULP_MK[e.gulpOn], name: `${GULP_JA[e.gulpOn]}のすがた` });
    if (e.gulp) out.push({ k: 'form', side: 1 - sd, mk: GULP_MK[e.gulp.form], name: '獲物を吐き出した！', spit: true });
  });
  return out.length ? out : null;
}
// 選び直したら、その決断より後ろの答えは消す(前提が変わるので、そこから先はおまかせに戻る)
function rbTrim(key) {
  const i = RBUI.order.indexOf(key);
  if (i < 0) return;
  // ⚠ 決断の順(order)だけで消さない(2026-09-10): あいての交代受けのチップは「決めたのは対面の頭・
  //   表示は交代したターン」なので、順だけで消すと**それより前のターンの答えまで消える**。
  //   消すのは時系列で後ろのもの＝通しターンが後ろか、同じターンで決断の順が後ろのもの
  const p = RBUI.pts[key], g = p && p.gt != null ? p.gt : -Infinity;
  RBUI.order.forEach((k, j) => {
    const q = RBUI.pts[k];
    if (j > i && (!q || q.gt == null || q.gt >= g)) delete RB.ans[k];
  });
  // 画面に出ていない答え(古い並びのときに記録され、いまの再生では使われなかったもの)も、
  // 選び直した対面より後ろの対面ぶんは消す(2026-09-16 テスター#18: 残っていると並びが変わったとき別のポケモンに当たる)
  const li0 = +key.split(':')[0];
  Object.keys(RB.ans).forEach(k => { if (!RBUI.pts[k] && +k.split(':')[0] > li0) delete RB.ans[k]; });
}
function rbAskTitle(p) {
  if (p.kind === 'lead') return SWAPMK + ' 開幕交代';
  if (p.kind === 'sp') return '⚡ SPアタック';
  if (p.kind === 'sh') return `🛡 ${p.mv || 'SPアタック'}が来る！`;
  if (p.kind === 'swap' || p.kind === 'msw') return SWAPMK + ' 交代する？';
  return '💀 次に出すのは？';
}
function rbAnsLabel(p, a) {
  if (!a) return '？';
  if (p.kind === 'sp') {
    if (a.a === 'auto') return 'おまかせ';
    if (a.a === 'opt') return `${D.moves[a.mv] ? D.moves[a.mv].n : a.mv}`;
    if (a.a === 'fire') return `▶ ${D.moves[a.mv] ? D.moves[a.mv].n : a.mv}`;
    if (a.a === 'wait') return `＋${a.n}`;
    return '撃たない';
  }
  // チップは種別アイコン(RB_ICON)と並べて出すので、ここでは🛡や⇄を重ねない
  if (p.kind === 'sh') return a.a === 'no' ? '受けた' : '使う';
  // 「場に出した」と「交代した」を言葉で区別する(2026-08-30タダシさん指示・GBL模擬戦とそろえる)
  if (p.kind === 'swap' || p.kind === 'lead' || p.kind === 'msw') {
    if (a.a === 'stay') return 'このまま';
    const nm = p.ctx.picks[a.to] ? shMark(p.ctx.picks[a.to].name) : '';
    if (p.kind === 'lead' || p.kind === 'msw') return `${nm}に交代した！`;
    if (a.a === 'toq') return `${nm}にすぐ交代した！`;
    const fm = p.ctx.fast && D.moves[p.ctx.fast];
    const n = fm ? Math.floor((p.ctx.foeEntry || 0) / (fm.tn || 1)) : 0;
    return `${fm && n ? `${fm.n}＋${n}のあと` : ''}${nm}に交代した！`;
  }
  return a.a === 'order' ? '順番どおり' : (p.ctx.picks[a.to] ? `${shMark(p.ctx.picks[a.to].name)}をくりだした！` : '');
}
const rbSameAns = (a, o) => !!a && a.a === o.a && a.mv === o.mv && a.n === o.n && a.to === o.to;
// ウッウのフォルム名。咥えた瞬間と、吐き出した瞬間をタイムラインに出す。
// マークは咥えている獲物: うのみ=サシカマス🐟 ／ まるのみ=ピカチュウ⚡(2026-08-20タダシさん指示)
const GULP_JA = { gulping: 'うのみ', gorging: 'まるのみ' };
const GULP_MK = { gulping: '🐟', gorging: '⚡' };
// 咥えた(gulpOn)／吐き出した(gulp)を、SPアタックを撃った側のセルに続けて出す。
// 吐き出しの能力ダウンは**撃った側が受ける**ので、そのセルの中では「相手」を付けずに書く
function gulpCell(e) {
  let h = '';
  if (e.gulpOn) h += `<span class="ev gulp">${GULP_MK[e.gulpOn]}${GULP_JA[e.gulpOn]}のすがた</span>`;
  if (e.gulp) h += `<span class="ev gulp spit">${GULP_MK[e.gulp.form]}${GULP_JA[e.gulp.form]}：反撃${
    e.gulp.dmg ? `<b class="dmg">-${e.gulp.dmg}</b>` : ''}${buffTag({ ...e.gulp.buff, target: 'self' })}</span>`;
  return h;
}
// メテノ: HPが半分を切ってりゅうせい→コアに変わった(エンジンの row.mnTo・2026-12-10)。その側の列に出す
const MN_CHIP = '<span class="ev gulp mncore" title="HPが半分を切ったので、メテノがコアのすがたに変わりました（攻撃が上がり、防御が下がります）">☄コアのすがた</span>';
function mnCell(r, i) { return r && r.mnTo && r.mnTo[i] ? MN_CHIP : ''; }
// 場を離れたら元の姿に戻る(交代でリセット)。引き継ぎ状態からフォルムを落とす。
// ・ウッウ: 咥えた獲物を落とす(咥え直しが必要)
// ・ギルガルド: ブレードフォルムからシールドフォルムへ戻す(2026-09-19タダシさん報告で追加。
//   戻さないと、交代して出し直したのに攻撃の高いブレードの実数値のまま戦ってしまう)
// ⚠ 相手だけが倒れて次の相手を迎えるときは場に残っているので呼ばない(その場合はフォルム維持が正しい)
// ・能力変化(わざによる攻撃・防御の上下)は交代で消える(2026-09-22タダシさん確定のバトルルール。
//   それまでは消さずに持ち越していて、出し直したポケモンが上がった攻撃のまま戦っていた)。
//   ⚠ ミミッキュの「ばれたすがた」の防御-1だけは特殊で、交代しても消えない(rs.busted・エンジンの resume)
const gulpOff = rs => {
  if (!rs) return;
  if (rs.gulp) rs.gulp = null;
  if (rs.form === 'blade') rs.form = 'shield';
  if (rs.mform) rs.mform = 'full';   // モルペコ: 交代で下がると「まんぷく」に戻る(2026-09-22タダシさん確定。倒して次を迎えるときは持ち越す)
  rs.buffs = [0, rs.busted ? -1 : 0];
};
// 能力変化のタグ(⬆⬇)。1段階ちょうど以外は段階数を添える
function buffTag(bf) {
  let out = '';
  for (let k = 0; k < 2; k++) {
    const d = Math.round((bf.to[k] - bf.from[k]) * 10) / 10;
    if (!d) continue;
    out += `<i class="bf ${d > 0 ? 'up' : 'dn'}">${bf.target === 'opponent' ? '相手' : ''}${'攻防'[k]}${d > 0 ? '⬆' : '⬇'}${Math.abs(d) === 1 ? '' : Math.abs(d)}</i>`;
  }
  return out;
}

function runRkBuild() {
  const body = document.querySelector('#rkteam .rkbody');
  const mine = [0, 1, 2].filter(i => PT[i]).map(i => PT[i]);
  const foes = [0, 1, 2].filter(i => RKT[i]).map(i => RKT[i]);
  updateUrl();
  renderRkDetail();   // 詳細パネル(開いていれば、枠の増減に追従する)
  clearInterval(RBV.timer); RBV.timer = null;
  if (!mine.length || !foes.length) {
    body.innerHTML = `<div class="mtnote">${!mine.length ? '<b>じぶん</b>' : ''}${!mine.length && !foes.length ? 'と' : ''}` +
      `${!foes.length ? '<b>あいて</b>' : ''}のポケモンを枠に入れてください（1匹ずつでもOK）</div>`;
    return;
  }
  // 入力(ポケモン・わざ・あいて等)が変わったら、前のバトルの選択と再生位置は仕切り直す
  const sig = JSON.stringify([mine, foes, rbMyMoves(), RK.kind, RK.enter, RK.stall, SIMOPT.buffMode, RK.leadSwap]);
  if (RBV.sig !== sig) {
    if (RBV.sig !== undefined) { RB.ans = {}; RBUI.open = null; RB.found = null; }
    RBV.sig = sig; RBV.started = false; RBV.cur = 0; RBV.playing = true;
  }
  const token = ++multiToken;
  const go = () => {
    if (token !== multiToken) return;
    const picks = rbPicksCached(mine, foes, RK.sh);
    const bt = rbPlay(picks, foes, RK.sh, RB.ans, RB.step);
    // 決着まで出ているときだけ、まとめ(わざ運の最悪)を添える。
    // あいてのわざが全部「自動(いちばんキツい)」なら主結果がそのまま最悪ケースなので出さない
    const anyFixed = foes.some(f => f.fast || f.c1);
    const extra = bt.pending || !anyFixed ? {} : { worst: rbPlay(picks, foes, RK.sh, RB.ans, false, true) };
    rbRender(body, bt, picks, foes, extra);
  };
  if (rbPicksHas(mine, foes, RK.sh)) go();
  else { body.innerHTML = '<div class="mtprog">計算中…</div>'; setTimeout(go, 0); }
}

function rbRender(body, bt, picks, foes, extra) {
  // わざ欄が「自動(いちばんキツい)」のあいては、候補の全わざを確率わざの判定に含める
  setProbTab(anyProbMove(picks.map(p => p.pol).concat(foes.map(f => {
    const pool = rkPool(f.key);
    return { charged: (f.fast ? [f.fast] : pool.fasts).concat(f.c1 ? [f.c1] : pool.chargeds) };
  }))));
  extra = extra || {};
  RBUI.pts = {}; RBUI.order = [];
  const regPt = p => { if (p) { RBUI.pts[p.key] = p; RBUI.order.push(p.key); } };
  bt.legs.forEach(leg => { regPt(leg.leadPt); (leg.points || []).forEach(regPt); regPt(leg.nextPoint); regPt(leg.pending); });

  // ---- タイムラインの項目(全ターン)と、ターンごとの状況(HUD用)を作る ----
  // items は時系列どおりに積む(gt=通しターン。表示はそこまで「再生」が進んだら出す)
  const items = [], frames = [], legEnd = [], rowHud = [];   // rowHud=行ごとの状態(同時発動でHPを片方ずつ減らすため)
  const hfPut = st => { if (!st) return null; rowHud.push(st); return rowHud.length - 1; };
  // 通しターンごとの「それまでのSPアタックの待ち時間」(RK_SP_TURNSの項)。
  // 経過時間の表示と交代クールタイムの残りは、この実時間で出す
  const spByGt = [];
  let spSeen = 0;
  const ckOf = gt => gt +
    (spByGt.length ? spByGt[Math.max(0, Math.min(gt, spByGt.length - 1))] : 0);
  let alive0 = picks.length, alive1 = foes.length;
  let sh0 = RK.sh, sh1 = rkShields();
  const shMax0 = RK.sh, shMax1 = rkShields();
  let rvArr = [];   // フレームのrv用(GBLの「判明したあいてのSP」と形をそろえる。ロケット団では常に空)
  const evCell = (list, defKey) => list.map(e => {
    const b = e.buff ? buffTag(e.buff) : '';
    // 「こうかばつぐん／いまひとつ」の札は2026-09-10タダシさん指示で廃止(行がうるさくて見づらい)
    if (e.full !== undefined) return `<span class="ev sp">${mvChip(e.move, 13)}${spqTag(e.pw)}${
      e.shielded ? '' : `<b class="dmg">-${e.dmg}</b>`}${b}</span>${gulpCell(e)}`;
    return `<span class="ev">${mvChip(e.move, 12)}<b class="dmg">-${e.dmg}</b>${b}</span>`;
  }).join('');
  // 🛡ブロックのマークは**シールドを使った側**の列に出す(2026-08-20タダシさん指示。
  // 撃った側の列に出すと「どちらが使ったのか」がややこしく、使った側の列に何も出ない)
  const shdCell = oppList => oppList.filter(e => e.shielded)
    .map(e => `<span class="ev shd" title="相手の${e.move}をシールドで防ぎました(ダメージ1)"><i class="blk">🛡ブロック</i></span>`).join('');
  // ミミッキュ: シールドを使わずにSPアタックを受けたとき、初回だけ ばけのかわ が身代わりになる(ダメージ1)。
  // 受けた側の列に出す(2026-09-04タダシさん指示「ばけのかわがはがれた！」)
  const dgCell = oppList => oppList.filter(e => e.disguised)
    .map(e => `<span class="ev shd dg" title="相手の${e.move}をばけのかわが身代わりになって受けました(ダメージ1・1回だけ)"><i class="blk">👻ばけのかわがはがれた！</i></span>`).join('');
  // 0.5秒(1ターン)何も打たずに待ったターン(2026-09-08タダシさん指示)。
  // 何も起きない行になって訳が分からなくなるので、**どちらが待ったのか**を必ず出す
  const waitCell = (r, sd) => r.idle && r.idle[sd]
    ? `<span class="ev wt" title="0.5秒（1ターン）何も打たずに待ちました。ノーマルアタックの周期が1ターンずれるので、あいては交代を差し込めません（交代受けを防ぐ動き）"><i class="blk"><b>${sd ? 'あいて' : 'じぶん'}</b> 1ターン待った</i></span>`
    : '';
  const chipItem = (p, gt) => ({ gt, html: `<div class="fc"><button class="fchip${p.auto ? ' auto' : ''}"
    data-k="${p.key}" title="タップすると、この場面からやり直せます">${chipIcon(p)}<b>${rbAnsLabel(p, p.ans)}</b></button></div>` });
  bt.legs.forEach(leg => {
    const i0 = items.length;   // この対面が押し込む要素の先頭(あとで li を付ける)
    const res = leg.res, base = leg.base;
    while (spByGt.length <= base) spByGt.push(spSeen);
    // あいてのSPは実際に採用されたわざ(自動なら「いちばんキツい」と選ばれたもの)で出す
    const fsp = leg.foeMv ? leg.foeMv.sp : rktCfg(foes[leg.foeIdx]).throw;
    const meta = {
      name0: leg.meName, name1: leg.foeName,
      cp0: res.final[0].cp, cp1: res.final[1].cp,
      max0: res.final[0].hpMax, max1: res.final[1].hpMax,
      sp0: rbSpList(leg.pol).map(id => ({ n: D.moves[id].n, e: D.moves[id].e })),
      sp1: fsp ? [{ n: D.moves[fsp].n, e: D.moves[fsp].e }] : [],
      swOk: leg.swOk || 0,   // 交代が解禁される通しターン(残り秒は表示時に gt から計算)
    };
    let b0 = leg.hud.b0.slice(), b1 = leg.hud.b1.slice();
    let g0 = leg.hud.g0 || null, g1 = leg.hud.g1 || null;   // ウッウのフォルム(咥えているか)
    // 演出(FX): 対面の頭に「バトル開始のVS」または「くりだした／交代した」を付ける。
    // 開幕交代はVSに続けて交代の演出を出す
    const pv = bt.legs[leg.li - 1] || null;
    // 開幕交代をした側は、VSカードには**交代する前の初手**を出す(2026-09-07タダシさん指示。
    // 交代後の名前を出すと、直後の「◯◯に交代した！」と食い違って分からなくなる)
    const vsMe = leg.leadFrom0 || leg.meName;
    // HUDの⇄ボタン(msw)で交代した対面は**リアルタイム**＝演出でタイムラインを止めない
    const pvMsw = !!(pv && (pv.points || []).some(x => x.kind === 'msw'));
    const fxv = !pv ? [{ k: 'vs', me: vsMe, foe: leg.foeName }]
      : [pv.meDown && { k: 'in', side: 0, name: leg.meName },
         pv.foeDown && { k: 'in', side: 1, name: leg.foeName },
         pv.swapped && { k: 'swap', side: 0, name: leg.meName, live: pvMsw || undefined }].filter(Boolean);
    if (!pv && leg.leadPt && leg.leadPt.ans && leg.leadPt.ans.a === 'to')
      fxv.push({ k: 'swap', side: 0, name: leg.meName });
    // 交代で出てきた側には「交代」の札(2026-09-25タダシさん指示・GBLと同じ)
    const swTag0 = pv && pv.swapped ? '<i class="swtag">交代</i>' : '';
    items.push({ gt: base, o: IT.vs, fx: fxv, html: `<div class="flg"><span class="me">${shMark(vsMe)}${tyIco(vsMe)}${swTag0}</span><em>VS</em><span class="foe">${shMark(leg.foeName)}${tyIco(leg.foeName)}</span></div>` });
    // 開幕交代のチップは**VSカードの後ろ**(演出の順=VS→交代 と合わせる)
    if (leg.leadPt) items.push({ ...chipItem(leg.leadPt, base), o: IT.lead });
    if (leg.leadHit) items.push({ gt: base, o: IT.hit, html: `<div class="ft"><div class="c me"></div><i class="tn">${base}</i>
      <div class="c foe">${evCell([{ move: leg.leadHit.mv, dmg: leg.leadHit.dmg }])}</div></div>` });
    // ⚠ 対面の切れ目は同じ通しターンを共有するので、上書きの前に退避する(GBL模擬戦と同じ理由)
    if (leg.li > 0 && frames[base]) legEnd[leg.li - 1] = frames[base];
    let hpA = leg.hud.hp0, hpB = leg.hud.hp1;   // 行ごとに追うHP(ターン終わりの値とは別)
    frames[base] = { meta, li: leg.li, hp0: leg.hud.hp0, en0: leg.hud.en0, hp1: leg.hud.hp1, en1: leg.hud.en1,
      b0: b0.slice(), b1: b1.slice(), g0, g1, sh0, sh1, alive0, alive1, rv: rvArr };
    const ptAt = {};
    (leg.points || []).forEach(p => (ptAt[p.tn] = ptAt[p.tn] || []).push(p));
    // 決断待ちより先は「まだ起きていない」ので描かない。ただし同じターンの中でも
    // 「もう決まった出来事」は見せる＝出来事の単位で隠す。
    //   sp待ち: 質問はゲージが条件を満たした(=ノーマルが当たった)ターンに出るが、
    //           撃つ場合も発動は次の行動ターン。質問ターンの出来事はすべて確定なので全部見せる
    //           (隠すと「＋2で待った2発目」が見えず、打ったかどうか確認できない。実装時に踏んだ)
    //   sh待ち: 質問対象のあいてのSPから先を隠す(それより前のノーマルの応酬は決まっている)
    //   swap待ち: そのターンまで攻撃してから聞く仕様なので、ターンはすべて見せる
    const pend = leg.pending && leg.pending.kind !== 'next' ? leg.pending : null;
    rbTurns(res).forEach(t => {
      if (pend && t.tn > pend.tn) return;
      const gt = base + t.tn;
      const partial = pend && pend.kind === 'sh' && t.tn === pend.tn;
      // 出来事は**処理された順**のまま1行ずつ描く(2026-08-20タダシさん指示・GBL模擬戦と同じ)。
      // 同じターンにSPを撃ち合うとCMP(攻撃実数値×能力変化の高い側が先)で解決の先後が決まる
      let subs = t.sub;
      if (partial) {
        // sh待ち: 質問対象のあいてのSPが入った行から先は「まだ起きていない」ので隠す
        const k = subs.findIndex(r => r.ev[1] && r.ev[1].full !== undefined);
        if (k >= 0) subs = subs.slice(0, k);
      }
      // シールド・能力変化の追跡は「見せる出来事」だけに対して行う(仮の結果を混ぜない)
      // ⚠ HPは**行ごと**に追う(2026-09-19タダシさん報告)。同じターンに両者のSPが解決したとき、
      //    ターン終わりの状態だけで塗ると**両方のHPバーが一度に減って**しまい、カットインの順番と食い違う
      const rowAt = new Map();
      for (const r of subs) {
        spSeen += mnRowN(r) * MN_FX_TURNS;   // メテノの姿が変わる演出(2.5秒)
        for (let i = 0; i < 2; i++) {
          const e = r.ev[i];
          if (!e) continue;
          // SPアタック1発ぶんの待ち時間(じぶん9秒／あいて5秒・シールドで防ぐと7秒)
          if (e.full !== undefined)
            spSeen += i === 0 ? RK_SP_TURNS.me : (e.shielded ? RK_SP_TURNS.foeShd : RK_SP_TURNS.foe);
          if (e.shielded) { if (i === 0) sh1--; else sh0--; }
          if (e.buff) { const tgt = e.buff.target === 'opponent' ? 1 - i : i;
            if (tgt === 0) b0 = e.buff.to.slice(); else b1 = e.buff.to.slice(); }
          // ウッウ: 咥えた(撃った側)／吐き出した(受けた側が通常の姿に戻り、撃った側の能力が下がる)
          if (e.gulpOn) { if (i === 0) g0 = e.gulpOn; else g1 = e.gulpOn; }
          if (e.gulp) {
            if (i === 0) { g1 = null; b0 = e.gulp.buff.to.slice(); }
            else { g0 = null; b1 = e.gulp.buff.to.slice(); }
          }
          const dm = e.full !== undefined ? (e.shielded || e.disguised ? 1 : e.full) : (e.dmg || 0);   // ミミッキュのばけのかわも1だけ(2026-09-21)
          if (i === 0) hpB = Math.max(0, hpB - dm); else hpA = Math.max(0, hpA - dm);
          // ウッウの反撃のダメージは**撃った側**が受ける
          if (e.gulp && e.gulp.dmg) { if (i === 0) hpA = Math.max(0, hpA - e.gulp.dmg); else hpB = Math.max(0, hpB - e.gulp.dmg); }
        }
        rowAt.set(r, { li: leg.li, hp0: hpA, hp1: hpB, b0: b0.slice(), b1: b1.slice(), g0, g1, sh0, sh1, rv: rvArr });
      }
      // ⚠ 最後の行は**ターン終わりの確定値**にそろえる(細かなずれを次のターンへ持ち越さない)
      if (!partial && subs.length) {
        hpA = t.state[0].hp; hpB = t.state[1].hp;
        const lastSt = rowAt.get(subs[subs.length - 1]);
        if (lastSt) { lastSt.hp0 = hpA; lastSt.hp1 = hpB; }
      }
      while (spByGt.length <= gt) spByGt.push(spSeen);
      spByGt[gt] = spSeen;
      if (!partial) {
        frames[gt] = { meta, li: leg.li, hp0: t.state[0].hp, en0: t.state[0].en, hp1: t.state[1].hp, en1: t.state[1].en,
          b0: b0.slice(), b1: b1.slice(), g0, g1, sh0, sh1, alive0, alive1, rv: rvArr };
      } else {
        // 決断待ちのターンのHUDは前のターンのHP・ゲージを土台に、**すでに解決した出来事(見せている行)だけ**反映する
        // (GBL模擬戦と同じ規則・2026-09-10。隠している行の結果は混ぜない)
        const pf = frames[gt - 1] || frames[base];
        let hp0p = pf.hp0, hp1p = pf.hp1;
        for (const r of subs) for (let i = 0; i < 2; i++) {
          const e = r.ev[i]; if (!e) continue;
          const dm = e.full !== undefined ? (e.shielded || e.disguised ? 1 : e.full) : (e.dmg || 0);   // ミミッキュのばけのかわも1だけ(2026-09-21)
          if (i === 0) hp1p = Math.max(0, hp1p - dm); else hp0p = Math.max(0, hp0p - dm);
        }
        frames[gt] = { meta, li: leg.li, hp0: hp0p, en0: pf.en0, hp1: hp1p, en1: pf.en1,
          b0: b0.slice(), b1: b1.slice(), g0, g1, sh0, sh1, alive0, alive1, rv: rvArr };
      }
      // ロケット団: あいてが硬直で1歩も動かないターンは⏸を出す(最初の行の右列)
      let stallMark = t.stalled && !t.ev[1].length ? '<i class="stall">⏸</i>' : '';
      let first = true;
      for (const r of subs) {
        // 受ける側のキーを渡して「こうかばつぐん／いまひとつ」を出す
        const kOf = x => x && (x.key || (x.m && x.m.key));
        const e0 = evCell(r.ev[0] ? [r.ev[0]] : [], kOf(foes[leg.foeIdx])) + shdCell(r.ev[1] ? [r.ev[1]] : []) + dgCell(r.ev[1] ? [r.ev[1]] : []) + waitCell(r, 0) + mnCell(r, 0);
        const e1 = evCell(r.ev[1] ? [r.ev[1]] : [], kOf(picks[leg.myIdx])) + shdCell(r.ev[0] ? [r.ev[0]] : []) + dgCell(r.ev[0] ? [r.ev[0]] : []) + waitCell(r, 1) + mnCell(r, 1) + (first ? stallMark : '');
        if (!e0 && !e1) continue;
        items.push({ gt, hf: hfPut(rowAt.get(r)), fx: fxOfRow(r, [kOf(picks[leg.myIdx]), kOf(foes[leg.foeIdx])]), snd: sndOfRow(r),
          html: `<div class="ft"><div class="c me">${e0}</div><i class="tn">${first ? gt : ''}</i><div class="c foe">${e1}</div></div>` });
        first = false;
      }
      if (first) items.push({ gt, html: stallMark
        ? `<div class="ft"><div class="c me"></div><i class="tn">${gt}</i><div class="c foe">${stallMark}</div></div>`
        : `<div class="ft q"><i class="tn">${gt}</i></div>` });
      (ptAt[t.tn] || []).forEach(p => items.push(chipItem(p, gt)));
    });
    const endGt = base + res.turns;
    // 決断待ちのあいだは倒れたかどうかもまだ決まっていない(仮の結果)ので出さない
    if (!pend) {
      if (leg.foeDown) { alive1--; items.push({ gt: endGt, fx: [{ k: 'ko', win: true, name: leg.foeName }],
        html: `<div class="fko win">💥 <b class="wh">あいて</b>の ${leg.foeName} をたおした！<i>⏱${rbSec(ckOf(endGt))}</i></div>` }); }
      if (leg.meDown) { alive0--; items.push({ gt: endGt, fx: [{ k: 'ko', name: leg.meName }],
        html: `<div class="fko lose">💀 <b class="wh">じぶん</b>の ${leg.meName} はたおれた</div>` }); }
      if (leg.meDown || leg.foeDown) {
        const f = frames[endGt] || frames[endGt - 1];
        if (f) frames[endGt] = { ...f, alive0, alive1 };
      }
    }
    if (leg.nextPoint) items.push(chipItem(leg.nextPoint, endGt));
    tagLeg(items, i0, leg.li);   // KO・次に出すチップも含めて「この対面のもの」にする
  });
  // 開幕交代の質問中はまだ対面が無いので、1匹目とあいて1匹目の初期状態を出しておく
  if (!bt.legs.length && bt.pending && foes.length) {
    const F = rktCfg(foes[0]);
    const sA = PvpEngine.buildStats(D, picks[0].base), sF = PvpEngine.buildStats(D, F);
    items.push({ gt: 0, html: `<div class="flg"><span class="me">${shMark(picks[0].name)}${tyIco(picks[0].name)}</span><em>VS</em><span class="foe">${shMark(rktName(foes[0]))}${tyIco(rktName(foes[0]))}</span></div>` });
    frames[0] = { meta: { name0: picks[0].name, name1: rktName(foes[0]), cp0: sA.cp, cp1: sF.cp, max0: sA.hp, max1: sF.hp,
      sp0: rbSpList(picks[0].pol).map(id => ({ n: D.moves[id].n, e: D.moves[id].e })),
      sp1: F.throw ? [{ n: D.moves[F.throw].n, e: D.moves[F.throw].e }] : [] },
      hp0: sA.hp, en0: 0, hp1: sF.hp, en1: 0, b0: [0, 0], b1: [0, 0], sh0, sh1, alive0, alive1, rv: rvArr };
  }
  const stop = bt.pending ? bt.pending.gt : bt.turns;
  for (let g = 1; g <= stop; g++) if (!frames[g]) frames[g] = frames[g - 1];
  // 決着のまとめ(再生が最後まで来たら出る)
  if (!bt.pending) {
    const o = RK_OUTCOME[bt.outcome];
    const wo = extra.worst && RK_OUTCOME[extra.worst.outcome];
    items.push({ gt: stop, html: `<div class="rbfin">
      <div class="rkverdict ${o.cls}">${o.mark} ${o.txt}
        <small>じぶん ${bt.meLeft}/${bt.nMe} ／ あいて ${bt.foeLeft}/${bt.nFoe} ・ ⏱<b>${rbSec(bt.clock != null ? bt.clock : bt.turns)}</b>秒 ・ 🛡${bt.myShLeft}／${bt.foeShLeft}</small></div>
      ${!wo ? '' : `<div class="rkworst ${wo.cls === 'win' ? 'ok' : 'ng'}"
        title="あいてが対面ごとに、こちらにいちばんキツいわざを打ってきた場合">
        🎲 わざ運が最悪でも <b>${wo.txt}</b>
        <small>じぶん${extra.worst.meLeft}/${extra.worst.nMe} ／ あいて${extra.worst.foeLeft}/${extra.worst.nFoe} ・ ⏱${rbSec(extra.worst.clock != null ? extra.worst.clock : extra.worst.turns)}秒</small></div>`}
    </div>` });
  }

  // ---- 画面を組む ----
  { const pf = body.querySelector('.rbfeed'); if (pf) RBV.feedTop = pf.scrollTop; }   // 再描画の前に読み返し位置を控える
  body.innerHTML = `<div class="rbctlbar">
      <div class="rbctl">
        <div class="rbrow1 rbfind"><span class="lbl">🔎 オートバトル</span>
          ${Object.keys(RB_GOAL).map(g => `<button class="rbgo" data-g="${g}" aria-pressed="${RB.goal === g}" title="${RB_GOAL[g].tip}（押して選んでから ▶ バトルスタート！で開始）">${RB_GOAL[g].label}</button>`).join('')}
          ${RB.step ? `<button class="rbclear" style="display:${RBV.started || rbAnsCount() ? '' : 'none'}" title="選んだ手を消して、もう一度はじめからバトルします">▶ バトルスタート！</button>`
            : (rbAnsCount() ? '<button class="rbclear" title="選んだ手をすべて消して、全部おまかせに戻します">選び直す</button>' : '')}
        </div>
        ${RB.found ? `<div class="rbfound">${RB.found}</div>` : ''}
      </div>
      <button class="rbonly" aria-pressed="${!RB.step}" title="バトルを流さず、結果を一気に出します。もう一度押すとバトル表示に戻ります">結果だけ見る</button>
    </div>
    <div class="rbfeed">${sortTimeline(items).map(x => `<div class="fi future g${x.gt % 2}" data-gt="${x.gt}" data-li="${x.li == null ? '' : x.li}"${x.hf == null ? '' : ` data-hf="${x.hf}"`}${fxAttr(x.fx)}${sndAttr(x.snd)}>${x.html}</div>`).join('')}</div>
    <div class="rbdock">
      <button class="hfollow" type="button" title="いちばん新しい行まで戻り、以後また自動で追いかけます">⬇ 最新へ</button>
      <div class="rbwinbox"></div>
      <div class="rbhud">
        <div class="hs me"><div class="hn"><span class="nm"></span><b class="hpn"></b></div>
          <div class="hb"><em></em><i></i></div>
          <div class="hx"><span class="balls"></span><span class="shds"></span><span class="gqg"><span class="gqs"></span><b class="gqn" title="いまのゲージ量(100でまんたん)"></b></span><span class="bfs"></span></div>
          <div class="hswap" title="次に交代できるまでの残り時間（一度交代すると45秒間は次の交代ができません）"></div>
        </div>
        <div class="hm"><b class="clk">0.0</b><i class="trn">0T</i>
          <div class="hctl">${RB.step ? `<button class="hplay" title="一時停止／再生">⏸</button><button class="hspd" title="再生の速さ（×1→×2→×4）">×${RBV.speed}</button>` : ''}</div>
        </div>
        <div class="hs foe"><div class="hn"><b class="hpn"></b><span class="nm"></span></div>
          <div class="hb"><em></em><i></i></div>
          <div class="hx"><span class="balls"></span><span class="shds"></span><span class="gqg"><span class="gqs"></span><b class="gqn" title="いまのゲージ量(100でまんたん)"></b></span><span class="bfs"></span></div>
        </div>
      </div>
      ${RB.step ? `<div class="hswaprow">
        <button class="hmsw" disabled title="いつでも交代できます（押すと控えを選べます・一度交代すると45秒間は次の交代ができません）。⏭コマ送りで1ターンずつ進めながら、あいてのSPアタックが飛んでくるターンに合わせて押すと、その一撃を交代先に受けさせられます（交代受け）"><span class="swnm">${SWAPMK}<b>交代</b></span>${SWCD_HTML}</button>
      </div>
      <div class="hbtns">
        <button class="hstep" title="1ターン（0.5秒）だけ進めます。⏸で止めて、相手のわざの周期を見ながら交代したいときに使います">⏭<b>コマ送り</b></button>
        <button class="hskip" title="次の決断の場面まで一気に飛ばします">⏩<b>決断まで</b></button>
        ${paceHtml()}
        <button class="hstop" title="選んだ手を消して、同じ編成でもう一度はじめから戦います">↺<b>やり直し</b></button>
        <button class="hfx" aria-pressed="${FX.on}" title="くりだし・SPアタック発動などの演出のON/OFF。演出のあいだ再生は止まりますが、バトルの結果には影響しません">🎬<b>演出</b></button>
        <button class="hsnd" aria-pressed="${sndOn()}" title="効果音のON/OFF。ノーマルアタックは「1ターン目に強い音・2ターン目以降に小さい音」で鳴るので、SPアタックまでの発数を耳で数えられます（バトルの結果には影響しません）">🔊<b>音</b></button>
        <button class="hend" title="バトルをやめて、ポケモンやわざを入れ替える画面に戻ります">✕<b>終了</b></button>
      </div>` : ''}
    </div>`;

  // ---- 再生(1ターン=0.5秒で流す)と HUD の更新 ----
  const feedEl = body.querySelector('.rbfeed');
  const els = [...feedEl.children];
  // ---- 自動スクロールの追従(2026-09-04タダシさん報告「途中で追従しなくなる」を根治) ----
  // 旧実装は「下端との距離」で読み返し中かを推定していたが、決断のたびに body を再描画すると
  // フィードの scrollTop が 0 に戻るので、そのたびに「読み返し中」と誤解して追従をやめていた。
  // いまは追従するかどうかを RBV.follow に**明示的に**持ち、変えるのはユーザーの操作だけ:
  //   ・ユーザーが上へスクロールした → follow=false ／ 下端まで戻した(または⬇最新へ) → follow=true
  //   ・こちらからの scrollTo は autoUntil の印を立て、その途中の scroll イベントでは判定しない
  //   ・再描画の直後(feedFresh)は、follow なら下端へ・そうでなければ控えておいた位置へ戻す
  //   見分け方は**向き**: こちらからのスクロールは必ず下へ(下端へ・控えた位置へ)しか動かないので、
  //   scrollTop が前より減ったら「ユーザーが上へ動かした」と断定できる(時間で推定しない)
  RBV.feedFresh = true;
  let lastTop = 0;   // このフィード要素で最後に見た scrollTop(再描画で要素が替わったら 0 から)
  const feedScroll = (top, smooth) => feedEl.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
  const followBtn = body.querySelector('.hfollow');
  const syncFollowBtn = () => { followBtn.classList.toggle('on', body.classList.contains('bfull') && RBV.follow === false); };
  feedEl.addEventListener('scroll', () => {
    const top = feedEl.scrollTop, gap = feedEl.scrollHeight - top - feedEl.clientHeight;
    if (gap < 24) { if (RBV.follow === false) { RBV.follow = true; syncFollowBtn(); } }   // 下端まで戻した＝追従を再開
    else if (top < lastTop - 2) { if (RBV.follow !== false) { RBV.follow = false; syncFollowBtn(); } }   // 上へ動かした＝読み返し
    lastTop = top; RBV.feedTop = top;   // 次の再描画で戻す位置
  }, { passive: true });
  followBtn.onclick = () => { RBV.follow = true; syncFollowBtn(); feedScroll(feedEl.scrollHeight, !document.hidden); };
  // バトル中の全画面ロック(2026-09-01タダシさん指示・2度目の調整):
  // スタート前は通常の流れ(大きな空白を作らない)。▶を押した瞬間に .bfull で
  // 「タイムライン＋下に固定のHUDだけ」の全画面に切り替え、決着したら解除する。
  // これでHUDはバトル中1pxも動かず、下のURLコピーや上の入力へもスクロールできない
  const dock = body.querySelector('.rbdock');
  const winbox = dock.querySelector('.rbwinbox');
  const hud = dock.querySelector('.rbhud');
  const sideRefs = side => {
    const el = hud.querySelector('.hs.' + side);
    return { nm: el.querySelector('.nm'), cp: el.querySelector('.cp'), bar: el.querySelector('.hb i'),
      ghost: el.querySelector('.hb em'),
      hpn: el.querySelector('.hpn'),
      balls: el.querySelector('.balls'), shds: el.querySelector('.shds'),
      gqs: el.querySelector('.gqs'), gqn: el.querySelector('.gqn'), bfs: el.querySelector('.bfs') };
  };
  const R0 = sideRefs('me'), R1 = sideRefs('foe');
  const clk = hud.querySelector('.clk'), trn = hud.querySelector('.trn');
  const swapEl = hud.querySelector('.hs.me .hswap');   // 交代タイマー(じぶん側だけ)
  const mswBtn = dock.querySelector('.hmsw');          // ⇄いつでも交代(rbhudの外＝独立した大きな行)
  let ptr = 0, lastEl = null, curLegKey = '';
  let hudFresh = true;   // 画面を作り直した直後は、HPバーをアニメさせずに置く(2026-09-07)
  function updateHud(gt, li, hf) {
    // バトル中の全画面ロック(2026-09-01): スタート中だけ.bfull。決着・スタート前は解除
    // ⚠ ロックを解いた瞬間、フィードは自前のスクロールを失って**ページの一番上**へ飛ぶ
    //   (2026-09-07タダシさん報告「勝利したとき勝手に一番上までスクロールする」)。
    //   解いた直後に、いちばん新しい行が見えるところまでページを送って位置を保つ
    const wasLock = body.classList.contains('bfull');
    body.classList.toggle('bfull', RB.step && RBV.started && !ended());
    gbNoZoom(body.classList.contains('bfull'));   // バトル中だけ拡大を止める(2026-09-24)
    if (wasLock && !body.classList.contains('bfull') && lastEl) {
      const el = lastEl;
      requestAnimationFrame(() => {
        const y = el.getBoundingClientRect().bottom + scrollY - (innerHeight - dock.offsetHeight - 10);
        if (y > 0) scrollTo({ top: y, behavior: 'auto' });
      });
    }
    // ⚠ スタート前はドックを画面下に貼り付けない(2026-09-06タダシさん報告)。
    //   sticky のままだと「▶ バトルスタート！」が、上にある
    //   「オートバトル」「結果だけ見る」の行に重なって見える
    body.classList.toggle('prestart', !RBV.started);
    let f = frames[Math.max(0, Math.min(gt, stop))];
    // ⚠ 演出は**その演出が属する対面**の状態で出す(2026-09-07タダシさん報告)。
    //   対面の切れ目は同じ通しターンを共有するので、これが無いと
    //   「前の対面の最後のSPのカットイン中に、もう交代後のポケモンがHUDに出る」ことになる
    if (li != null && f && f.li != null && li < f.li && legEnd[li]) f = legEnd[li];
    if (!f) return;
    // ⚠ 行ごとの状態があればそれを重ねる(2026-09-19タダシさん報告)。
    //   同じターンに両者のSPが解決したとき、ターン終わりの状態で塗ると**両方のHPバーが一度に減る**。
    //   カットインは1つずつ流れるので、HPも**その行までの分**だけ減らす＝演出とダメージの反映がそろう
    const rs = hf != null ? rowHud[hf] : null;
    if (rs && rs.li === f.li) f = { ...f, hp0: rs.hp0, hp1: rs.hp1, b0: rs.b0, b1: rs.b1, g0: rs.g0, g1: rs.g1, sh0: rs.sh0, sh1: rs.sh1, rv: rs.rv };
    RBV.hudLi = f.li;   // いま表示している対面。再描画の直後の塗りに使う(下の run() 参照)
    const legKey = f.meta.name0 + '|' + f.meta.name1;
    if (legKey !== curLegKey) {   // 対面が変わったときだけ名前・CP・ゲージの器を作り直す
      curLegKey = legKey;
      [[R0, f.meta.name0, f.meta.cp0, f.meta.sp0], [R1, f.meta.name1, f.meta.cp1, f.meta.sp1]].forEach(([Rf, nm, cp, sps]) => {
        // 下のフレームは幅が狭いので「シャドウ○○」は「S○○」に縮める(ロケット団はほぼ全部シャドウ)
        Rf.nm.textContent = nm.replace(/^シャドウ/, 'S');
        Rf.nm.title = nm;
        Rf.gqs.innerHTML = sps.map(m => `<span class="gq" data-e="${m.e}" title="${m.n}（ゲージ${m.e}）"><i>${typeIconHTML(D.typeJa[MOVE_TYPE[m.n]] || '', 13)}</i><b></b></span>`).join('');
      });
    }
    const fresh = hudFresh; hudFresh = false;   // このHUDへの最初の書き込みか
    // ⚠ 作り直した直後は**直前に見えていたHP**をそのまま置く(2026-09-07タダシさん報告)。
    //   これが無いと、作り直した瞬間はCSSの初期値(満タン)で描かれ、演出が終わってから
    //   実際の値へ動くので「HPが一瞬グレーになって、グイッと動く」ように見える。
    //   いまのターンの結果は、このあと演出に合わせて反映される
    const lk = f.meta.name0 + '|' + f.meta.name1;
    let hp0 = f.hp0, hp1 = f.hp1;
    // 🛡の枚数・ゲージ・能力変化も同じく「直前に見えていた値」を置く(2026-09-10タダシさん指示)。
    // HPだけ控えていると、決断に答えた瞬間に🛡とゲージだけが演出より先に変わって見えた
    let hen0 = f.en0, hen1 = f.en1, hsh0 = f.sh0, hsh1 = f.sh1, hb0 = f.b0, hb1 = f.b1;
    const SN = RBV.hpSnap;
    if (fresh && SN && SN.k === lk) {
      hp0 = SN.a; hp1 = SN.b;
      if (SN.e0 != null) { hen0 = SN.e0; hen1 = SN.e1; hsh0 = SN.s0; hsh1 = SN.s1; hb0 = SN.b0; hb1 = SN.b1; }
    }
    RBV.hpSnap = { k: lk, a: hp0, b: hp1, e0: hen0, e1: hen1, s0: hsh0, s1: hsh1, b0: hb0, b1: hb1 };
    const set = (Rf, hp, max, en, sh, shMax, alive, total, b, g) => {
      const pct = Math.max(0, Math.min(100, hp / max * 100));
      // HPが1でも残っているうちはバーを空に見せない(残りわずかでも「まだ倒せていない」と分かるように)
      const w = hp > 0 ? Math.max(pct, 4) : 0;
      // 作り直した直後(fresh)は、バーも残像もアニメさせずにその値へ置く
      if (fresh) { Rf.bar.style.transition = 'none'; Rf.bar.style.width = w + '%'; void Rf.bar.offsetWidth; Rf.bar.style.transition = ''; }
      else Rf.bar.style.width = w + '%';
      hpGhost(Rf.ghost, w, fresh);   // 白い残像がゆっくり追いかけて「減った量」を見せる
      const cls = pct > 50 ? 'g' : pct > 20 ? 'y' : 'r';
      Rf.bar.className = cls;
      // バーだけでは残りわずかが読み取れないので、実数値も出す(色はバーと同じ基準)
      Rf.hpn.textContent = hp + '/' + max;
      if (Rf.gqn) Rf.gqn.textContent = Math.floor(en);   // ゲージ残量を数字で大きく(2026-08-20タダシさん指示)
      Rf.hpn.className = 'hpn ' + cls;
      Rf.balls.innerHTML = Array.from({ length: total }, (_, i) => `<i class="pb${i < alive ? '' : ' off'}"></i>`).join('');
      Rf.shds.innerHTML = Array.from({ length: shMax }, (_, i) => `<i class="shd${i < sh ? '' : ' off'}">🛡</i>`).join('');
      Rf.bfs.innerHTML = (g ? `<i class="bf gulp" title="${GULP_JA[g]}のすがた（相手のSPアタックを受けると吐き出します）">${GULP_MK[g]}${GULP_JA[g]}</i>` : '') +
        [0, 1].map(k => !b[k] ? '' :
        `<i class="bf ${b[k] > 0 ? 'up' : 'dn'}">${'攻防'[k]}${b[k] > 0 ? '⬆' : '⬇'}${Math.abs(b[k]) === 1 ? '' : Math.abs(b[k])}</i>`).join('');
      // SPゲージ: 1周=1発ぶん。2周目・3周目は色を変えて重ね、数字は「いま撃てる発数」
      // (グロウパンチ35なら最大2.86周。何発ぶん溜まっているかが一目で分かるように)
      Rf.gqs.querySelectorAll('.gq').forEach(g => {
        const e = +g.dataset.e;
        const laps = Math.floor(en / e);                       // 撃てる発数
        const prog = (en - laps * e) / e * 100;                // いまの周の溜まり具合
        const cur = cols[Math.min(laps, cols.length - 1)];
        const below = laps > 0 ? cols[Math.min(laps - 1, cols.length - 1)] : 'rgba(255,255,255,.09)';
        g.style.background = `conic-gradient(${cur} ${prog}%, ${below} 0)`;
        g.style.setProperty('--gqc', laps > 0 ? below : cur);
        g.classList.toggle('on', laps >= 1);
        g.querySelector('b').textContent = laps >= 1 ? laps : '';
      });
    };
    const GQC_ME = ['#43e0ff', '#ffd54a', '#ff6b81'], GQC_FOE = ['#ffd54a', '#ff6b81', '#b06cff'];
    let cols = GQC_ME;
    set(R0, hp0, f.meta.max0, hen0, hsh0, shMax0, f.alive0, picks.length, hb0, f.g0);
    cols = GQC_FOE;
    set(R1, hp1, f.meta.max1, hen1, hsh1, shMax1, f.alive1, foes.length, hb1, f.g1);
    clk.textContent = rbSec(ckOf(gt));   // SPアタックの待ち時間を含む実時間
    trn.textContent = gt + 'T';
    // ⇄いつでも交代は hctl(位置が動かない再生コントロールの並び)のボタンで受ける
    // (2026-09-01タダシさん指摘: HUDの左右は数字の更新で常に動くので押せない)。
    // じぶん側のここは従来どおり残り時間の表示だけ
    const swLeft = Math.max(0, (f.meta.swOk || 0) - ckOf(gt));
    swapEl.innerHTML = !mswBtn && swLeft > 0 ? `${SWAPMK}<b>${Math.ceil(swLeft / 2)}</b><small>秒</small>` : '';
    if (mswBtn) {
      const canSwap = RB.step && RBV.started && f.alive0 > 1 && swLeft <= 0 && gt < stop;
      mswBtn.disabled = !canSwap;
      mswBtn.classList.toggle('rdy', canSwap);
      setSwapCool(mswBtn, RBV.started && swLeft > 0 && f.alive0 > 1, swLeft, RK.swapCd);
    }
  }
  const revealTo = g => {
    const out = [];   // 今あらわれた要素(演出の判定に使う)
    while (ptr < els.length && +els[ptr].dataset.gt <= g) {
      els[ptr].classList.remove('future'); els[ptr].classList.add('in');
      lastEl = els[ptr]; out.push(els[ptr]); ptr++;
    }
    return out;
  };
  // ⚠ 再生中は**演出のある行までで止める**(2026-09-07タダシさん指示)。
  //   ターンの行をまとめて出すと、SPのカットインを見ているあいだに
  //   「たおした」や「次のポケモン」の行までタイムラインに出てしまい、時系列が崩れて見える。
  //   演出を1つ見終わってから、その先の行を出す(advance が繰り返し呼ぶ)
  const revealStep = g => {
    const out = [];
    while (ptr < els.length && +els[ptr].dataset.gt <= g) {
      const el = els[ptr];
      el.classList.remove('future'); el.classList.add('in');
      lastEl = el; out.push(el); ptr++;
      sndRow(el, ptr - 1);   // 効果音（🔊がONのときだけ・演出のON/OFFとは別）
      if (el.dataset.fx && fxOk() && fxPending([el]).length) break;
    }
    return out;
  };
  const moreThisTurn = () => ptr < els.length && +els[ptr].dataset.gt <= RBV.cur;
  // HUDは**いま出したいちばん新しい行の対面(li)**に合わせる。対面の切れ目は同じ通しターンを
  // 共有するので、li を渡さないと「SPが当たった行を出しているのに、HUDだけ次の対面」になり、
  // **HPが減る演出が飛ぶ**(2026-09-07タダシさん報告)
  const curLi = () => fxLi(lastEl);
  // ⚠ HUDは**いま出ているいちばん新しい行まで**の状態で塗る(2026-09-19)。
  //   これを渡さないと、同じターンに両者のSPが解決したとき両方のHPが一度に減る
  const curHf = () => fxHf(lastEl);
  const autoScroll = () => {
    // 全画面ロック中はフィード自身がスクロールする(手で上へ読み返し中なら連れ戻さない)
    if (body.classList.contains('bfull')) {
      syncFollowBtn();
      if (RBV.follow === false) {
        // 読み返し中: 再描画で 0 に戻った直後だけ、控えておいた位置へ戻す(以後は触らない)
        if (RBV.feedFresh) { RBV.feedFresh = false; if (RBV.feedTop) feedEl.scrollTop = RBV.feedTop; }
        return;
      }
      // ⚠ 再描画の直後(fresh)は**即時**で下端へ戻す。smooth にすると
      //   「0に戻ってから下までゆっくり戻る」動きが見えて、決断のたびに画面が飛んで見える
      //   (2026-09-07タダシさん報告)
      const fresh = RBV.feedFresh;
      RBV.feedFresh = false;
      feedScroll(feedEl.scrollHeight, !fresh && RBV.speed === 1 && !document.hidden);   // 見えていないタブでは滑らかに動かせない(即時にする)
      return;
    }
    if (!lastEl) return;
    const fresh2 = RBV.feedFresh;
    RBV.feedFresh = false;
    const target = lastEl.getBoundingClientRect().bottom + scrollY - (innerHeight - dock.offsetHeight - 10);
    // 手で上へスクロールして読み返しているときは連れ戻さない
    if (target > scrollY && target - scrollY < innerHeight * 1.5)
      scrollTo({ top: target, behavior: !fresh2 && RBV.speed === 1 ? 'smooth' : 'auto' });
  };
  const stopTimer = () => { clearInterval(RBV.timer); clearTimeout(RBV.timer); RBV.timer = null; };
  const ended = () => RBV.cur >= stop && !bt.pending;
  const setPlayBtn = () => {
    const b = hud.querySelector('.hplay');
    if (b) b.textContent = ended() ? '↻' : RBV.timer ? '⏸' : '▶';
  };
  function showWin(p, editing, det) {
    RBV.playing = !editing && RBV.playing;
    stopTimer(); setPlayBtn();
    // GBL模擬戦と同じ作り(2026-08-23反映): わざごとのフレーム(grp)＋「…詳細」(det)で＋1〜＋3を畳む
    const hasDet = p.opts.some(o => o.det);
    const btn = ({ o, i }) => `<button class="${o.cls || ''}${rbSameAns(p.ans, o) ? ' on' : ''}"
        data-k="${p.key}" data-i="${i}" title="${o.tip || ''}">${o.label}</button>`;
    const groups = [], rest = [];
    p.opts.forEach((o, i) => {
      if (o.grp) {
        let g = groups.find(x => x.grp === o.grp);
        if (!g) { g = { grp: o.grp, head: '', items: [] }; groups.push(g); }
        if (o.head) g.head = o.head;
        g.items.push({ o, i });
      } else rest.push({ o, i });
    });
    // ロケット団は「撃たない」が先頭(det無しのrestの先頭に来る)。フレームはそのあと
    const lead = rest.filter(x => !x.o.det && x.o.a === 'hold');
    const tail = rest.filter(x => !(x.o.a === 'hold' && !x.o.det));
    // SPが2本あるときは実際の戦闘画面と同じ横並び(2026-08-31タダシさん指示・左右どちらを撃つかの形)
    // シールドの質問は実際のゲーム画面を再現(2026-08-31タダシさん指示・GBLと同じ形)
    const shWin = () => {
      const iUse = p.opts.findIndex(o => o.a === 'use'), iNo = p.opts.findIndex(o => o.a === 'no');
      const fr = frames[Math.max(0, (p.gt || 1) - 1)] || frames[p.gt] || {};
      const left = Math.max(1, fr.sh0 || 1);
      return `<div class="shwin">
        <button class="shuse" data-i="${iUse}" title="${p.opts[iUse].tip}">${shieldSvg()}<i class="shx">×${left}</i></button>
        <button class="shlater" data-i="${iNo}" title="${p.opts[iNo].tip}">あとで</button>
      </div>`;
    };
    const btns = (p.kind === 'sh' ? shWin()
      : lead.map(btn).join('')
      + (groups.length ? `<div class="mvrow">${groups.map(g => `<div class="mvopt"><div class="mh">${g.head}</div><div class="mb">${g.items.map(btn).join('')}</div></div>`).join('')}</div>` : '')
      + tail.filter(x => det || !x.o.det).map(btn).join('')
      + (hasDet && !det ? '<button class="hold wdet" title="ノーマルアタックを＋1〜＋3発はさむ細かい指定を出します">…詳細</button>' : ''))
      + (editing && p.ans && !p.auto ? `<button class="hold" data-k="${p.key}" data-i="reset" title="この場面をおまかせに戻します">↺</button>` : '');
    winbox.innerHTML = `<div class="rbwin">
      <div class="rwt">${rbAskTitle(p)}<span>${p.gt}T ⏱${rbSec(ckOf(p.gt))}</span>${editing ? '<button class="wx" title="閉じる">✕</button>' : ''}</div>
      <div class="rwb">${btns}</div></div>`;
    winbox.querySelectorAll('.rwb button').forEach(b => {
      if (b.classList.contains('wdet')) { b.onclick = () => showWin(p, editing, true); return; }
      b.onclick = () => {
        rbTrim(p.key);
        if (b.dataset.i === 'reset') delete RB.ans[p.key];
        else RB.ans[p.key] = { ...p.opts[+b.dataset.i] };
        RBUI.open = null; RBV.playing = true;
        run();
      };
    });
    const wx = winbox.querySelector('.wx');
    if (wx) wx.onclick = () => { RBUI.open = null; RBV.playing = true; run(); };
    // ウィンドウが出たぶん画面下が高くなるので、最新のターンが隠れないように追従する。
    // ⚠ レイアウトが変わった直後なので**即時**で合わせる(feedFresh を立てる)。
    //   smooth のままだと、決断のたびに画面が上へ飛んでから戻る動きに見える
    //   (2026-09-07タダシさん報告)
    RBV.feedFresh = true;
    autoScroll();
  }
  function atStop() {
    stopTimer();
    if (bt.pending) showWin(bt.pending, false);
    else {
      RBV.playing = false;
      // 決着のバナー(2026-09-07タダシさん指示・締めくくりの演出)。1回のバトルで1度だけ
      if (RBV.endSnd !== RBV.sig) {
        RBV.endSnd = RBV.sig;
        const S = SND();
        if (S) setTimeout(() => { if (onScreen()) (bt.outcome === 'win' ? S.win() : S.lose()); }, 260);
      }
      if (fxOk() && RBV.endFx !== RBV.sig) {
        RBV.endFx = RBV.sig;
        setTimeout(() => { if (onScreen()) fxOne({ k: 'end', win: bt.outcome === 'win', outcome: bt.outcome }); }, 260);
      }
    }
    setPlayBtn();
  }
  // いまこの模擬戦の画面が出ているかどうか。display:none で隠れているだけだと
  // document.body.contains() は真のままなので、これを見ないとモードを切り替えたあとも
  // タイマーと演出の後始末(startTimer)が動き続け、**切り替えた先の画面の上に
  // カットインが全画面で流れ続ける**
  const onScreen = () => document.body.contains(feedEl) && (mode === 'rocket' && RK.team);
  // そのターンの行を「演出で区切りながら」順に出す。演出を1つ見終わってから次の行へ進む
  // (停滞するのは見せる側だけで、バトルのターン・⏱には影響しない)
  function advance() {
    const rev = revealStep(RBV.cur);
    autoScroll();
    const fxEls = fxConsume(rev);
    // ⚠ HUDの⇄ボタンで交代したときのカットインは**再生を止めない**(2026-09-07タダシさん指示)。
    //   実戦の交代はリアルタイムなので、演出は流しっぱなしで行も進め続ける
    if (fxEls.length && fxEls.every(fxLive)) {
      fxRun(fxEls, () => {});          // HUDは下の通常の流れで更新する(onHitは渡さない)
      updateHud(RBV.cur, curLi(), curHf());
      if (moreThisTurn()) { advance(); return; }
      if (RBV.cur >= stop) atStop();
      else if (RBV.playing && !RBV.timer) startTimer();
      return;
    }
    if (fxEls.length) {
      stopTimer();
      // HUD(HP・ゲージ・シールド)の更新は演出の後半に回す＝カットインのあとにHPが減って見える
      fxRun(fxEls, () => {
        if (!onScreen()) return;
        updateHud(RBV.cur, curLi(), curHf());
        if (moreThisTurn()) { advance(); return; }   // 同じターンの残りの行を続ける
        if (RBV.cur >= stop) atStop();
        else if (RBV.playing) startTimer();
        else setPlayBtn();
      }, el => updateHud(RBV.cur, fxLi(el), fxHf(el)));
      return;
    }
    updateHud(RBV.cur, curLi(), curHf());
    if (RBV.cur >= stop) atStop();
    // ⚠ 演出が無いまま行を出し切ったときは、タイマーが止まっていれば動かし直す
    //   (スタート直後・決断に答えた直後は advance から入るので、これが無いと再生が始まらない)
    else if (RBV.playing && !RBV.timer) startTimer();
  }
  function tick() {
    if (!onScreen()) { stopTimer(); return; }
    RBV.cur++;
    advance();
  }
  // ⚠ 決断に答えた直後は**少し間を置いてから**進める(2026-09-07タダシさん指示)。
  // すぐ動き出すと、あいてのSPに合わせて交代する(交代受け)構えが取れない。
  // 速さの設定(×2/×4)で割るので、急ぎたい人は従来どおり速く見られる
  const startTimer = () => {
    stopTimer(); if (!onScreen()) return;
    const wait = RBV.hold ? Math.round(RBV.hold / rbRate()) : 0;
    RBV.hold = 0;
    const go = () => { if (!onScreen()) return; RBV.timer = setInterval(tick, 500 / rbRate()); setPlayBtn(); };
    if (wait) { setPlayBtn(); RBV.timer = setTimeout(() => { RBV.timer = null; go(); }, wait); }
    else go();
  };

  // ---- 操作の配線 ----
  // 「結果だけ見る」: バトルを流さず一気に表示。もう一度押すとバトル表示へ戻る
  const only = body.querySelector('.rbonly');
  if (only) only.onclick = () => {
    RB.step = !RB.step;
    RBV.cur = RB.step ? 0 : 1e9; RBV.playing = true; RBUI.open = null;
    run();
  };
  const restart = () => {
    fxDrop();   // ⚠ 前の演出の静止表示・鳴りかけの音を降ろしてから作り直す(2026-09-19)
    RB.ans = {}; RBUI.open = null; RB.found = null;
    RBV.cur = 0; RBV.playing = true;
    if (RB.step) RBV.started = true;   // そのまま新しいバトルが最初から始まる
    if (RB.step && RB.goal) { applyGoal(); return; }   // オートバトルを選んでいれば探索してから再生
    run();
  };
  const clr = body.querySelector('.rbclear');
  if (clr) clr.onclick = restart;
  // 手順の自動探索: 見つかった手順をそのまま決断の答えに入れて、バトルで再生する
  // 最速/安定は「押して選んでおく」だけ。▶ バトルスタート！を押したときに探索して再生する
  body.querySelectorAll('.rbgo').forEach(b => b.onclick = () => {
    const g = b.dataset.g;
    RB.goal = RB.goal === g ? null : g;
    body.querySelectorAll('.rbgo').forEach(x => x.setAttribute('aria-pressed', x.dataset.g === RB.goal));
  });
  const mine2 = () => [0, 1, 2].filter(i => PT[i]).map(i => PT[i]);
  // 選んでおいたオートバトル(最速/安定)の手順をさがして、そのまま再生する
  const applyGoal = () => {
    const r = rbFind(rbPicksCached(mine2(), foes, RK.sh), foes, RK.sh, RB.goal);
    if (!r) { RB.found = '手順が見つかりませんでした。'; run(); return; }
    RB.ans = r.ans; RBUI.open = null;
    const o2 = RK_OUTCOME[r.bt.outcome];
    RB.found = `🔎 ${RB_GOAL[RB.goal].label} → <b class="${o2.cls === 'win' ? 'ok' : 'ng'}">${o2.txt}</b>` +
      `　⏱<b>${rbSec(r.bt.clock != null ? r.bt.clock : r.bt.turns)}</b>秒　じぶん ${r.bt.meLeft}/${r.bt.nMe}`;
    RBV.cur = 0; RBV.playing = true; RBV.started = true;
    run();
  };
  // 決めた場面のチップ → その場面からやり直す
  feedEl.querySelectorAll('.fchip').forEach(b => b.onclick = () => {
    const p = RBUI.pts[b.dataset.k];
    if (!p) return;
    RBUI.open = p.key; RBV.cur = p.gt;
    run();
  });
  // HUDの再生コントロール
  const hplay = hud.querySelector('.hplay'), hspd = hud.querySelector('.hspd'), hskip = dock.querySelector('.hskip');
  const startBattle = () => {
    fxDrop();   // ⚠ 前の演出の静止表示が残っていると、VSより先に出てしまう(2026-09-19)
    RBV.started = true; RBV.playing = true;
    body.classList.add('bfull');   // ▶を押した瞬間に全画面ロックへ(2026-09-01タダシさん指示)
    // ⚠ スタート前に隠していた行(開幕交代のチップ・打ちかけの1発)は、一度に出さずに
    //   **まだ出していない状態へ戻す**(2026-09-07タダシさん指示)。VSの演出を見せたあと、
    //   advance() が「行 → 演出 → 行」の順で出し直す
    const hid = [...feedEl.querySelectorAll('.prehide')];
    if (hid.length) {
      hid.forEach(e => { e.classList.add('future'); e.classList.remove('prehide', 'in'); });
      const i0 = els.indexOf(hid[0]);
      if (i0 >= 0) ptr = i0;
    }
    if (RB.goal) { applyGoal(); return; }   // オートバトルを選んでいれば探索してから再生
    winbox.innerHTML = '';
    if (clr) clr.style.display = '';   // 走り出したら上にも「▶ バトルスタート！」(やり直し)を出す
    // スタートの瞬間に、すでに見えている開幕(VSカード)の演出を見せてから続きを出す
    // (2026-08-31タダシさん報告: ここで見せないと最初の決断のあとまで遅れて出ていた)
    RBV.fxDone.clear(); RBV.pvDone.clear();
    const fx0 = fxConsume(els.slice(0, ptr));
    const go = () => {
      if (!document.body.contains(feedEl)) return;
      advance();   // 開幕交代などの残りの行を、演出で区切りながら出す(出し切ったら再生へ)
    };
    if (fx0.length) fxRun(fx0, go, el => updateHud(RBV.cur, fxLi(el), fxHf(el))); else go();
  };
  if (hplay) hplay.onclick = () => {
    if (!RBV.started) { startBattle(); return; }
    if (ended()) { RBV.cur = 0; RBV.playing = true; run(); return; }   // ↻ 最初から再生
    if (RBV.cur >= stop) return;   // 決断待ちのあいだは選択がすべて
    if (RBV.timer) { RBV.playing = false; stopTimer(); } else { RBV.playing = true; startTimer(); }
    setPlayBtn();
  };
  if (hspd) hspd.onclick = () => {
    RBV.speed = RBV.speed === 1 ? 2 : RBV.speed === 2 ? 4 : 1;
    hspd.textContent = '×' + RBV.speed;
    if (RBV.timer) startTimer();
  };
  bindPace(dock, startTimer);
  if (hskip) hskip.onclick = () => {
    RBV.started = true;
    // ⏩で飛ばした演出は再生済み扱いにする(あとでまとめて再生されないように)
    revealTo(stop).forEach(e => { if (e.dataset.fx) fxList(e).forEach(f => RBV.fxDone.add(fxKey1(e, f))); });
    RBV.cur = stop; updateHud(stop); autoScroll();
    // ⚠ 決着に達したら、⏸で止めていた(タイマーが無い)ときも決着の演出・音を出す(2026-09-25・GBL側と同じ直し)
    if (RBV.timer || bt.pending) atStop();
    else if (ended()) fxIdle(() => { if (onScreen()) atStop(); });
    else { RBV.playing = false; setPlayBtn(); }
  };
  const hstop = dock.querySelector('.hstop');
  if (hstop) hstop.onclick = restart;
  const hsnd = dock.querySelector('.hsnd');
  if (hsnd) hsnd.onclick = () => {
    // ⚠ 音は**押した瞬間**に用意する（ブラウザは操作のない再生を止めるため）
    const on = window.GonaviSound ? window.GonaviSound.toggle() : false;
    hsnd.setAttribute('aria-pressed', on);
  };
  const hfx = dock.querySelector('.hfx');
  if (hfx) hfx.onclick = () => {
    FX.on = !FX.on; fxSave();
    hfx.setAttribute('aria-pressed', FX.on);
  };
  // ✕ 終了(2026-09-02タダシさん指示): 途中でやめてポケモンやわざを入れ替えたいとき、
  // どこで終われるのか分からなかった、という指摘への答え。全画面ロックを解いて入力画面へ戻す
  // (選んだ手は消さない。編成を変えればバトルの署名が変わって自動で仕切り直しになる)
  const hend = dock.querySelector('.hend');
  if (hend) hend.onclick = () => {
    stopTimer();
    // ⚠⚠ GBL模擬戦と同じ扱い(2026-09-20)。選んだ手と演出の再生済み記録も消す。
    //   残すと、もう一度スタートしたときに前回の選択が自動で再現される
    RB.ans = {}; RBUI.open = null;
    fxDrop();
    RBV.started = false; RBV.playing = false; RBV.cur = 0;
    RBV.fxDone.clear(); RBV.pvDone.clear(); RBV.sndDone.clear();
    RBV.hpSnap = null; RBV.hudLi = null; RBV.endFx = null; RBV.endSnd = null;
    body.classList.remove('bfull');
    run();
  };
  // ⏭ 1ターン送り(2026-09-01タダシさん指示・GBLと同じ)
  const hstep = dock.querySelector('.hstep');
  if (hstep) hstep.onclick = () => {
    if (!RBV.started || ended()) return;
    stopTimer(); RBV.playing = false;
    if (RBV.cur < stop) tick();
    setPlayBtn();
  };
  // HUDの⇄ボタン=いつでも交代(2026-09-01タダシさん指示・GBLと同じ。キーの形だけロケット団版)
  const manualSwap = () => {
    if (!RB.step || !RBV.started || ended()) return;
    const gt = RBV.cur;
    if (bt.pending && gt >= stop) return;
    let li = bt.legs.findIndex(l => gt < l.base + l.res.turns);
    if (li < 0) li = bt.legs.length - 1;
    const leg = bt.legs[li]; if (!leg) return;
    const dead = new Set(); bt.legs.slice(0, li).forEach(l => { if (l.meDown) dead.add(l.myIdx); });
    const bench = picks.map((_, k) => k).filter(k => k !== leg.myIdx && !dead.has(k));
    if (!bench.length) return;
    const tn = Math.max(1, gt - leg.base);
    stopTimer(); RBV.playing = false; setPlayBtn();
    winbox.innerHTML = `<div class="rbwin"><div class="rwt">${SWAPMK} 交代する？<span>${gt}T ⏱${rbSec(ckOf(gt))}</span><button class="wx" title="やめて再生に戻る">✕</button></div>
      <div class="rwb">${bench.map(k => `<button class="fire" data-to="${k}" title="このポケモンに交代します(あいては4.5秒動けませんが、じぶんも0.5秒動けません・次の交代は45秒後)">${SWAPMK} ${shMark(picks[k].name)}${tyIco(picks[k].name)}</button>`).join('')}
      <button class="hold mswx">やめる</button></div></div>`;
    const key = rbKey(li, 'msw', tn, 0);
    winbox.querySelectorAll('[data-to]').forEach(b => b.onclick = () => {
      Object.keys(RB.ans).forEach(k2 => {
        const pt2 = RBUI.pts[k2];
        if ((pt2 && pt2.gt > gt) || (!pt2 && +k2.split(':')[0] > li) || k2.indexOf(li + ':msw:') === 0)
          delete RB.ans[k2];
      });
      RB.ans[key] = { a: 'toq', to: +b.dataset.to };
      swapPressFx(b);   // 押した瞬間の演出と音(2026-09-25)
      RBUI.open = null; RBV.playing = true;
      RBV.keepFx = true;   // 途中の操作なので、0ターン目でも演出はやり直さない
      run();
    });
    // ⏸で止めてから⇄を押して「やめる」と、勝手に再生が始まっていた。止めていたなら止めたまま戻す
    const cancel = () => { winbox.innerHTML = ''; if (RBV.playing) startTimer(); else setPlayBtn(); };
    winbox.querySelector('.mswx').onclick = cancel;
    winbox.querySelector('.wx').onclick = cancel;
  };
  if (mswBtn) mswBtn.onclick = manualSwap;

  // ---- 初期表示(再生の途中状態を引き継ぐ) ----
  RBV.cur = Math.max(0, Math.min(RBV.cur, stop));
  if (!RB.step) RBV.cur = stop;   // 結果だけ: 最後まで一気に出す
  if (RB.step && !RBV.started) {
    // まだスタートしていない: VSカードと両者の状態だけ見せて、スタートボタンを待つ
    RBV.cur = 0;
    // ⚠ 0ターン目には**開幕交代のチップ**と、その**打ちかけの1発**も入っている。
    //   そのまま出すと「押す前にもう交代して攻撃している」画面になる(2026-09-02タダシさん報告)。
    //   ptrは順番にしか進められないので、いったん出してからVSカード以外を隠す
    //   (スタート時に .prehide を外せば、正しい順番で出てくる)
    revealTo(0).forEach(e => {
      if (!(e.dataset.fx || '').includes('"k":"vs"')) e.classList.add('prehide');
    });
    updateHud(0);
    winbox.innerHTML = '<button class="rbstart">▶ バトルスタート！</button>';
    winbox.querySelector('.rbstart').onclick = startBattle;
    setPlayBtn();
    return;
  }
  // ⚠ 0ターン目でも「途中の操作」なら演出をやり直さない(2026-09-07タダシさん報告)。
  //   開幕直後に⇄で交代すると RBV.cur が 0 のままなので、ここで演出を未再生に戻すと
  //   VSカードからの再生し直しになり「最初からやり直し」に見えていた
  if (RBV.cur === 0 && !RBV.keepFx && !(RBUI.open && RBUI.pts[RBUI.open])) { fxDrop(); RBV.fxDone.clear(); RBV.pvDone.clear(); RBV.sndDone.clear(); RBV.hpSnap = null; RBV.hudLi = null; RBV.endFx = null; RBV.endSnd = null; }   // 最初からの再生(スタート・↻)だけ・途中の演出も降ろす
  RBV.keepFx = false;
  // ⚠ 1手ずつの再生中は advance() に任せる＝**行 → 演出 → 行**の順で出す(2026-09-07タダシさん指示)。
  //   ここで revealTo すると、決断に答えた瞬間に「SP・たおした・次のポケモン」の行が
  //   まとめて出てしまい、そのあとに演出が流れて時系列が崩れる。
  //   巻き戻し(チップをタップ)と「結果だけ見る」は、過去の再現なので一度に出してよい
  const stepping = RB.step && !(RBUI.open && RBUI.pts[RBUI.open]);
  const rev0 = stepping ? [] : revealTo(RBV.cur);
  // ⚠ **行を出す前に autoScroll を呼ばない**(2026-09-07タダシさん報告・再発防止)。
  //   ここで呼ぶと「再描画の直後」の印(RBV.feedFresh)を、まだ行が1つも出ていない状態で
  //   使い切ってしまい、そのあと advance() が出した行への追従が smooth になる。
  //   scrollTop は再描画で 0 に戻っているので、**上へ飛んでから下へ流れる**動きに見える。
  //   段階的に出すとき(stepping)は advance() の中の autoScroll に任せる
  if (!stepping) autoScroll();
  // ⚠ HUDの更新は「隠れていた演出」のあとに回す（決断に答えた直後にHPだけ先に減ると、
  //    そのあとに流れるカットインと順番が逆になる・2026-09-07タダシさん報告）
  const upd = el => updateHud(RBV.cur, el ? fxLi(el) : curLi());
  // 巻き戻し(チップをタップ)は、そのチップの決断が属する対面でHUDを塗る(2026-09-10)。
  // 対面の切れ目のチップ(次に出す・交代)では、いちばん新しい行が次の対面のVSカードになっていて
  // HUDだけ次のポケモンに進んでいた
  const openLi = () => { const q = RBUI.pts[RBUI.open]; return q && q.ctx && q.ctx.li != null ? q.ctx.li : curLi(); };
  if (RBUI.open && RBUI.pts[RBUI.open]) { updateHud(RBV.cur, openLi()); showWin(RBUI.pts[RBUI.open], true); }
  else if (stepping) {
    // ⚠ 作り直したHUDは**すぐ塗る**(空のままだとCSSの初期値=HPバー100%が見えてしまう)。
    //   HPだけは「直前に見えていた値」を置くので、満タンに戻ったようには見えない(updateHud の中)
    // ⚠ 塗る対面は**直前に表示していた対面**(RBV.hudLi)にする(2026-09-09タダシさん報告)。
    //   交代受けのように対面の切れ目が同じ通しターンのとき、frames[cur] はもう次の対面
    //   (交代後のポケモン・満タン)に書き替わっているので、そのまま塗ると
    //   「あいてのSPが飛んできた瞬間に、交代後のポケモンのHPが一瞬出る」。
    //   このあと advance() が演出の着弾に合わせて正しい順で更新する
    updateHud(RBV.cur, RBV.hudLi);
    advance();   // 行と演出を順に出し、出し切ったら atStop / startTimer
  }
  else { upd(); if (RBV.cur >= stop) atStop(); }
  setPlayBtn();
}

// ==================================================================
// ---- 対戦記録(mode 'blog'): 戦った相手を記録して「自分の土俵の環境」を分析する(2026-08-27タダシさん指示) ----
// ツールの環境リストは全体像で、採用率はレート帯によってけっこう違う。
// 記録した相手はそのまま「マイ環境」のカップになり、環境一覧・対策さがし・パーティ診断でも使える(答えの二重管理をしない)
const BLOG_KEY = 'gbl_battlelog';
let BLOG = [];
try { const v = JSON.parse(localStorage.getItem(BLOG_KEY)); if (Array.isArray(v)) BLOG = v; } catch (e) {}
const saveBlog = () => { try { localStorage.setItem(BLOG_KEY, JSON.stringify(BLOG)); } catch (e) {} };
const BLE = { foes: [null, null, null], win: null };              // 入力中(未保存)の1戦ぶん
const BLV = { view: 'rate', period: 'all', del: null, token: 0 }; // 表示の状態(端末に保存しない=毎回まっさら)
const BL_LGN = { 1500: 'スーパー', 2500: 'ハイパー', 0: 'マスター', 500: 'リトル' };
// リーグの呼び名(記録は「CP上限」で持つので、表に無いCP上限は「CP◯◯」と書く)
const blLgName = c => BL_LGN[c] || ('CP' + c);
const blName = f => (f.s ? 'シャドウ' : '') + (D.pokemon[f.k] ? D.pokemon[f.k].n : f.k);
const blRecs = cap0 => BLOG.filter(r => r.cap === (cap0 != null ? cap0 : cap));
const blUse = recs => BLV.period === 'all' ? recs : recs.slice(-parseInt(BLV.period));

// そのポケモンの定番わざ構成(環境の確定値 → 載っていなければ効率の叩き台)。
// マイ環境カップの行と「刺さるポケモン」の両方がこれを使う(前提をそろえる)
function blMovesOf(k, s, cap0) {
  const src = ((window.META_LISTS || {})[String(cap0)] || []).concat((window.META_EXT || {})[String(cap0)] || []);
  const m = src.find(x => x.k === k && !!x.s === !!s) || src.find(x => x.k === k);
  if (m && m.f && m.c1) return { f: m.f, c1: m.c1, c2: m.c2 };
  const { chargeds } = movePool(k);
  const byDpe = chargeds.slice().sort((a, b) => dpeOf(k, b) - dpeOf(k, a));
  return { f: bestFastOf(k) || '', c1: byDpe[0] || '', c2: byDpe[1] };   // ノーマルは DPT＋EPT×1.3 の総合(bestFastOf)
}

// 集計: 1匹1行(通常とシャドウは別)。cnt=出現数 / lead=初手(1匹目)の数 / w,l=その相手がいた対戦の自分の勝ち負け
function blAgg(use) {
  const map = new Map();
  for (const r of use) r.foes.forEach((f, idx) => {
    if (!f || !D.pokemon[f.k]) return;
    const kk = f.k + (f.s ? '|s' : '');
    let e = map.get(kk);
    if (!e) { e = { k: f.k, s: !!f.s, cnt: 0, lead: 0, w: 0, l: 0 }; map.set(kk, e); }
    e.cnt++;
    if (idx === 0) e.lead++;
    if (r.win === 'w') e.w++; else if (r.win === 'l') e.l++;
  });
  return { battles: use.length, rows: [...map.values()].sort((a, b) => b.cnt - a.cnt || b.lead - a.lead) };
}

// 候補の並び順の材料: ポケモンごとの「自分の記録での出現数(cnt)・そのうちシャドウ(sh)・環境上位の順位(meta)」。
// リーグ(cap)と記録の件数が変わったときだけ作り直す
let BL_RANK = { key: '', map: null };
function blSuggRank() {
  const recs = blRecs();
  const key = cap + '|' + recs.length + '|' + (recs.length ? recs[recs.length - 1].id : 0);
  if (BL_RANK.key === key && BL_RANK.map) return BL_RANK.map;
  const map = new Map();
  const at = k => { let e = map.get(k); if (!e) { e = { cnt: 0, sh: 0, meta: 999 }; map.set(k, e); } return e; };
  blAgg(recs).rows.forEach(e => { const x = at(e.k); x.cnt += e.cnt; if (e.s) x.sh += e.cnt; });
  ((window.META_LISTS || {})[String(cap)] || []).concat((window.META_EXT || {})[String(cap)] || [])
    .forEach((m, idx) => { const x = at(m.k); if (idx < x.meta) x.meta = idx; });
  BL_RANK = { key, map };
  return map;
}
// 入力の3枠(あいて)。パーティ診断の枠と同じ見た目・同じ検索
function buildBlogSlots() {
  const box = document.querySelector('#blog .blslots');
  if (!box) return;
  box.innerHTML = [0, 1, 2].map(i => `<div class="pslot fslot blslot${i === 0 ? ' lead' : ''}" data-i="${i}">
    <div class="phd"><span class="pnum">${i + 1}匹目</span>${i === 0 ? '<small class="bllead">初手</small>' : ''}<span class="pfill"></span>
      <button class="pshadow" aria-label="シャドウ" title="シャドウとして記録する"><i class="shadowmark"></i></button>
      <button class="pclr" title="この枠を空にする">×</button></div>
    <div class="sugg"><input type="text" placeholder="ポケモン名" autocomplete="off"><div class="sugg-list"></div></div>
  </div>`).join('');
  // 裏読みは**1匹目のすぐ下**に置く(スマホでは1匹目が横いっぱい・2/3匹目が半分ずつ・その間に裏読み。2026-09-14タダシさん指示)。
  // パソコン幅では3枠の下へ回す(CSSの order)
  const pred = document.createElement('div'); pred.className = 'blpred';
  box.insertBefore(pred, box.children[1]);
  box.querySelectorAll('.blslot').forEach(el => {
    const i = +el.dataset.i;
    const inp = el.querySelector('input'), list = el.querySelector('.sugg-list');
    inp.addEventListener('compositionend', () => {
      const v = toKata(inp.value);
      if (v !== inp.value) inp.value = v;
      inp.dispatchEvent(new Event('input'));
    });
    inp.addEventListener('input', e => {
      if (!e.isComposing) { const v = toKata(inp.value); if (v !== inp.value) inp.value = v; }
      const q = toKata(inp.value.trim());
      if (!q) { list.style.display = 'none'; return; }
      const hits0 = searchPk(q, k => !isMega(k) || !!(cup && cup.slug.startsWith('mega')));
      if (!hits0.length) { list.style.display = 'none'; return; }
      // バトル中の入力を速くする(2026-09-14タダシさん指示): **採用率の高い順**に並べる(自分の記録 → 環境上位の順位)。
      // ひらがな2文字でも上に出るので、全部打たずに選べる。よく出る相手にはその回数を添える
      const rk = blSuggRank();
      const hits = hits0.map((k, j) => ({ k, j, r: rk.get(k) })).sort((a, b) => {
        const ca = a.r ? a.r.cnt : 0, cb = b.r ? b.r.cnt : 0;
        if (ca !== cb) return cb - ca;
        const ma = a.r ? a.r.meta : 999, mb = b.r ? b.r.meta : 999;
        if (ma !== mb) return ma - mb;
        return a.j - b.j;
      });
      list.innerHTML = hits.map(x => {
        const row = suggRow(x.k, ngOf(x.k, partyNg(BLE.foes, x.k, i)));
        const tag = x.r && x.r.cnt ? `<i class="bs blsug">${x.r.cnt}回</i>` : '';
        return tag ? row.replace(/<\/div>$/, tag + '</div>') : row;
      }).join('');
      list.style.display = 'block';
      list.querySelectorAll('div[data-k]').forEach(d => d.onclick = () => {
        list.style.display = 'none';
        // 記録ではシャドウのほうが多い相手なら、最初からシャドウで入れる(ボタンで切り替えられる)
        const r = rk.get(d.dataset.k);
        BLE.foes[i] = { k: d.dataset.k, s: !!(r && r.sh > r.cnt - r.sh) };
        syncBlogSlot(i);
      });
    });
    document.addEventListener('click', e => { if (!el.contains(e.target)) list.style.display = 'none'; });
    el.querySelector('.pshadow').onclick = () => {
      if (!BLE.foes[i]) return;
      BLE.foes[i].s = !BLE.foes[i].s;
      syncBlogSlot(i);
    };
    el.querySelector('.pclr').onclick = () => { BLE.foes[i] = null; syncBlogSlot(i); };
  });
}
function syncBlogSlot(i) {
  const el = document.querySelector(`.blslot[data-i="${i}"]`);
  if (!el) return;
  const f = BLE.foes[i];
  el.querySelector('input').value = f ? blName(f) : '';
  el.querySelector('.pshadow').setAttribute('aria-pressed', !!(f && f.s));
  blRenderPred();
}
// ---- 裏読み(2026-09-14タダシさん指示「勝率が2〜3%は上がる」) ----
// あいての初手を入れた瞬間に、自分の記録から「その初手の裏(2・3匹目)にいた割合」を高い順に出す。
// 2匹目まで見えたら、その2匹を含む対戦だけに絞って3匹目を読み直す。記録はいま見ているリーグの全部を使う
function blPredOf(foes) {
  const f0 = foes[0];
  if (!f0) return null;
  const same = (a, b) => !!(a && b && a.k === b.k && !!a.s === !!b.s);
  const recs = blRecs();
  let pool = recs.filter(r => same(r.foes[0], f0)), loose = false;
  // 通常⇄シャドウの記録しか無いときは、それも含めて読む(その旨を添える)
  if (!pool.length) { pool = recs.filter(r => r.foes[0] && r.foes[0].k === f0.k); loose = pool.length > 0; }
  const seen = foes.slice(1).filter(Boolean);
  if (seen.length) pool = pool.filter(r => seen.every(s => r.foes.slice(1).some(b => same(b, s))));
  const map = new Map();
  pool.forEach(r => r.foes.slice(1).forEach(b => {
    if (!b || !D.pokemon[b.k] || seen.some(s => same(s, b))) return;
    const kk = b.k + (b.s ? '|s' : '');
    const x = map.get(kk) || { f: b, n: 0 };
    x.n++; map.set(kk, x);
  }));
  return { n: pool.length, loose, narrowed: seen.length > 0,
    rows: [...map.values()].sort((a, b) => b.n - a.n).slice(0, 6) };
}
function blRenderPred() {
  const box = document.querySelector('#blog .blpred');
  if (!box) return;
  const f0 = BLE.foes[0];
  if (!f0 || BLE.foes.every(Boolean)) { box.innerHTML = ''; return; }
  const p = blPredOf(BLE.foes);
  const ttl = '<span class="blpredttl">裏読み</span>';
  if (!p.n) {
    box.innerHTML = `<div class="blpredhd">${ttl}<small>${p.narrowed ? 'この組み合わせ' : 'この初手'}の記録はまだありません</small></div>`;
    return;
  }
  const note = (p.narrowed ? '見えた2匹を含む' : '初手が同じ') + `${p.n}戦から` +
    (p.loose ? '(シャドウ違いも含む)' : '') + (p.n < 5 ? '・記録が少ないので参考程度' : '');
  box.innerHTML = `<div class="blpredhd">${ttl}<small>${note}</small></div><div class="blpredrows">` +
    p.rows.map((x, i) => {
      const pct = Math.round(x.n / p.n * 100);
      return `<button class="blpredrow" data-i="${i}" title="${p.n}戦のうち${x.n}戦で裏にいました。タップすると空いている枠に入ります">` +
        `<span class="blnm">${shMark(blName(x.f))}${typeIcons(D.pokemon[x.f.k], 14)}</span>` +
        `<span class="blbar"><i style="width:${pct}%"></i></span><b>${pct}%</b></button>`;
    }).join('') + '</div>';
  box.querySelectorAll('.blpredrow').forEach(b => b.onclick = () => {
    const x = p.rows[+b.dataset.i];
    const slot = BLE.foes.findIndex(v => !v);
    if (slot < 0) return;
    BLE.foes[slot] = { k: x.f.k, s: !!x.f.s };
    syncBlogSlot(slot);
  });
}
function blSetMsg(t) { const m = document.querySelector('#blog .blmsg'); if (m) m.textContent = t || ''; }
function blAddRecord() {
  if (!BLE.foes.some(Boolean)) { blSetMsg('あいてのポケモンを1匹以上えらんでください'); return; }
  let id = Date.now();
  const last = BLOG[BLOG.length - 1];
  if (last && last.id >= id) id = last.id + 1;   // 連打しても記録のidがかぶらないように
  // レート(任意)。日本語キーボードの全角数字も受ける(打っている最中は書き換えない・確定時に整える恒久ルール)
  const rEl = document.querySelector('#blog .blrate');
  const rv = parseInt((rEl.value || '').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[^\d]/g, ''), 10);
  const rate = rv >= 0 && rv < 10000 ? rv : null;
  BLOG.push({ id, t: Date.now(), cap,
    foes: BLE.foes.map(f => f ? { ...f } : null),
    win: BLE.win, rate,
    mine: PT.map(p => p ? { k: p.key, s: !!p.shadow } : null) });
  saveBlog();
  BLE.foes = [null, null, null]; BLE.win = null;
  rEl.value = '';
  [0, 1, 2].forEach(syncBlogSlot);
  document.querySelectorAll('#blog .blres button').forEach(b => b.setAttribute('aria-pressed', false));
  // 押した手応え: ボタンが勝ち＝緑／負け＝赤に一瞬光って「◯戦目」を出す(2026-09-14タダシさん指示)
  const btn = document.querySelector('#blog .bladd');
  if (btn) {
    const win = BLOG[BLOG.length - 1].win;
    btn.dataset.flash = win || 'n';
    btn.innerHTML = `記録しました <b>${blRecs().length}戦目</b>`;
    clearTimeout(btn._ft);
    btn._ft = setTimeout(() => { delete btn.dataset.flash; btn.textContent = '＋ 記録する'; }, 1400);
  }
  blSetMsg('');
  runBlog();
}

function runBlog() {
  const recs = blRecs();
  blRenderMine(recs);
  // よく出る相手のワンタップ入力(このリーグの全記録から)
  const qbox = document.querySelector('#blog .blquick');
  const freq = blAgg(recs).rows.slice(0, 8);   // 8個まで(多いと同じ色の札が並ぶだけ・2026-09-14)
  qbox.innerHTML = freq.length ? '<span class="blqlbl">よく出る</span>' + freq.map((e, i) =>
    `<button class="blchip${i < 3 ? ' top' : ''}" data-i="${i}" title="採用率${i + 1}位。タップすると空いている枠に入ります">${shMark(blName(e))}</button>`).join('') : '';
  qbox.querySelectorAll('.blchip').forEach(b => b.onclick = () => {
    const e = freq[+b.dataset.i];
    const slot = BLE.foes.findIndex(x => !x);
    if (slot < 0) return;
    BLE.foes[slot] = { k: e.k, s: e.s };
    syncBlogSlot(slot);
  });
  // 集計のあらまし
  const use = blUse(recs);
  const w = use.filter(r => r.win === 'w').length, l = use.filter(r => r.win === 'l').length;
  const sumEl = document.querySelector('#blog .blsum');
  // まとめは「数字の帯」(戦数・勝率・最新レート)。文章で並べない(2026-09-14タダシさん指示)
  const rated = use.filter(r => r.rate != null);
  const lastR = rated.length ? rated[rated.length - 1].rate : null;
  const prevR = rated.length > 1 ? rated[rated.length - 2].rate : null;
  const dlt = lastR != null && prevR != null ? lastR - prevR : null;
  const wr = w + l ? Math.round(w / (w + l) * 100) : null;
  sumEl.innerHTML = recs.length
    ? `<div class="blstats">
        <div class="blst"><b>${use.length}</b><small>${BL_LGN[cap] || 'このリーグ'}${BLV.period !== 'all' ? '・直近' : ''}の記録</small></div>
        <div class="blst ${wr == null ? '' : wr >= 50 ? 'ok' : 'bad'}"><b>${wr == null ? 'ー' : wr + '%'}</b><small>勝率 ${w}勝${l}敗</small></div>
        <div class="blst rate"><b>${lastR == null ? 'ー' : lastR}</b><small>レート${dlt == null ? '' : ` <i class="${dlt >= 0 ? 'up' : 'dn'}">${dlt >= 0 ? '▲' : '▼'}${Math.abs(dlt)}</i>`}</small></div>
      </div>` +
      (recs.length >= 5 ? `<button class="blusecup" title="記録から作った採用率順のリスト(マイ環境)を相手にして、自分のパーティの穴をチェックします">マイ環境でパーティ診断</button>` : '')
    : `<div class="blguide"><div class="blgttl">${BL_LGN[cap] || 'このリーグ'}の記録はまだありません</div>
        <ol class="blgsteps">
          <li><i>1</i><span>あいての枠に、戦った相手を入れる</span></li>
          <li><i>2</i><span>勝ち／負けを押す<small>レートは分かるときだけ</small></span></li>
          <li><i>3</i><span>記録する</span></li>
        </ol>
        <div class="blgnote">記録がたまると、採用率・裏読み・刺さるポケモンが出ます</div></div>`;
  const useBtn = sumEl.querySelector('.blusecup');
  if (useBtn) useBtn.onclick = blToParty;
  document.querySelectorAll('#blog .blvtabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === BLV.view));
  document.querySelectorAll('#blog .blperiod button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === BLV.period));
  document.querySelector('#blog .blviews').style.display = recs.length ? '' : 'none';
  const body = document.querySelector('#blog .blbody');
  if (!recs.length) { body.innerHTML = ''; return; }
  if (BLV.view === 'rate') { body.innerHTML = blRateHtml(use); blBindRate(body); }
  else if (BLV.view === 'hist') { body.innerHTML = blHistHtml(recs); blBindHist(body); }
  else if (BLV.view === 'graph') body.innerHTML = blGraphHtml(use);
  else if (BLV.view === 'party') body.innerHTML = blPartyHtml(use);
  else if (BLV.view === 'lead') body.innerHTML = blLeadHtml(use);
  else if (BLV.view === 'type') {
    body.innerHTML = blTypeHtml(use);
    body.querySelectorAll('.bltysel button').forEach(b => b.onclick = () => { BLV.tsel = b.dataset.t; runBlog(); });
  }
  else blHitStart(use, body);
}

// ---- じぶんのパーティ(2026-09-14テスター#8・タダシさん指示) ----
// 記録の mine と同じ形({k,s}の3枠)の見分け用の鍵。並び(初手)も含めて同じなら同じパーティ
const blMineKey = arr => arr && arr.some(Boolean) ? arr.map(f => f ? f.k + (f.s ? '|s' : '') : '-').join(',') : null;
const blPtMine = () => PT.map(p => p ? { k: p.key, s: !!p.shadow } : null);
const blMineNames = arr => arr.filter(Boolean).map(f => shMark(blName(f))).join('・');
// 1行のまとめ＋「最近のパーティ」(記録から自動で拾う・保存の操作は要らない)
function blRenderMine(recs) {
  const box = document.querySelector('#blog .blmybox');
  if (!box) return;
  const cur = blPtMine(), curKey = blMineKey(cur);
  box.querySelector('.blmynames').innerHTML = curKey ? '' : '<small>未設定(入れておくとパーティ別の戦績が出ます)</small>';
  // 3匹はタイプアイコン付きの小さなカードで(2026-09-14タダシさん指示「文字が多い」)。空きは点線の枠
  box.querySelector('.blmycards').innerHTML = cur.map((f, i) => f
    ? `<span class="blmc"><i class="blmcn">${i + 1}</i>${typeIcons(D.pokemon[f.k], 15)}<span>${shMark(blName(f))}</span></span>`
    : `<span class="blmc empty"><i class="blmcn">${i + 1}</i><span>ー</span></span>`).join('');
  const seen = new Set([curKey]), recent = [];
  for (let j = recs.length - 1; j >= 0 && recent.length < 2; j--) {
    const m = recs[j].mine, key = blMineKey(m);
    if (!key || seen.has(key) || !m.every(f => !f || D.pokemon[f.k])) continue;
    seen.add(key); recent.push(m);
  }
  const rb = box.querySelector('.blrecent');
  rb.innerHTML = recent.map((m, i) =>
    `<button class="blchip blptchip" data-i="${i}" title="このパーティに入れ替えます">${blMineNames(m)}</button>`).join('');
  // 「最近のパーティ」は押したときだけ出す(2026-09-14タダシさん指示)。候補が無ければボタンごと隠す
  const rbtn = box.querySelector('.blmyrecent');
  if (rbtn) { rbtn.hidden = !recent.length; if (!recent.length) { rb.hidden = true; rbtn.setAttribute('aria-expanded', 'false'); } }
  rb.querySelectorAll('.blptchip').forEach(b => b.onclick = () => {
    const m = recent[+b.dataset.i];
    // 同じポケモンが入っている枠は個体値・わざの設定ごと残す(パーティ診断の枠と共有しているため)
    const old = PT.slice();
    [0, 1, 2].forEach(i => {
      const f = m[i];
      const keep = f && old.find(p => p && p.key === f.k && !!p.shadow === !!f.s);
      PT[i] = !f ? null : keep ? keep : { key: f.k, ivMode: 'auto', shadow: !!f.s, maxLv: 51 };
    });
    savePt(); [0, 1, 2].forEach(syncPartySlot);
    blSetMsg('自分のパーティを入れ替えました');
    rb.hidden = true; if (rbtn) rbtn.setAttribute('aria-expanded', 'false');
    runBlog();
  });
}
// 勝率の表示(勝敗を記録したぶんだけで出す)
const blWr = (w, l) => w + l ? Math.round(w / (w + l) * 100) : null;
const blWrCell = (w, l, tip) => {
  const wr = blWr(w, l);
  return `<span class="blcell ${wr == null ? 'dim' : wr >= 50 ? 'ok' : 'bad'}" title="${tip}">${wr == null ? 'ー' : wr + '%'}<small>${w}勝${l}敗</small></span>`;
};
// パーティ別の戦績。並び(初手)が違えば別のパーティとして数える
function blPartyHtml(use) {
  const map = new Map();
  let none = 0;
  for (const r of use) {
    const key = blMineKey(r.mine);
    if (!key) { none++; continue; }
    let e = map.get(key);
    if (!e) { e = { m: r.mine, n: 0, w: 0, l: 0, last: 0 }; map.set(key, e); }
    e.n++; e.last = r.t;
    if (r.win === 'w') e.w++; else if (r.win === 'l') e.l++;
  }
  const noneNote = none ? `<div class="mtnote">自分のパーティを入れずに記録した${none}戦は数えていません</div>` : '';
  if (!map.size) return '<div class="mtnote">自分のパーティを入れて記録すると、パーティごとの戦績が出ます</div>' + noneNote;
  const curKey = blMineKey(blPtMine());
  const rows = [...map.entries()].sort((a, b) => b[1].n - a[1].n || b[1].last - a[1].last).map(([key, e], i) =>
    `<div class="bltr blptr">
      <span class="blrank${i < 3 ? ' r' + (i + 1) : ''}">${i + 1}</span>
      <span class="blnm blptnm">${blMineNames(e.m)}${key === curKey ? '<b class="blnow">いま</b>' : ''}</span>
      <span class="blcell" title="このパーティで戦った数です">${e.n}<small>戦</small></span>
      ${blWrCell(e.w, e.l, 'このパーティでの勝率です(勝敗を記録したぶんだけ)')}
    </div>`).join('');
  return `<div class="bltbl"><div class="blth blptr"><span></span><span>パーティ(左が初手)</span><span>戦数</span><span>勝率</span></div>${rows}</div>${noneNote}`;
}
// 初手: あいての初手ごとの勝率と、その裏(2・3匹目)によくいるポケモン／自分の初手ごとの勝率
function blLeadHtml(use) {
  const foe = new Map(), me = new Map();
  for (const r of use) {
    const f0 = r.foes[0];
    if (f0 && D.pokemon[f0.k]) {
      const kk = f0.k + (f0.s ? '|s' : '');
      let e = foe.get(kk);
      if (!e) { e = { f: f0, n: 0, w: 0, l: 0, back: new Map() }; foe.set(kk, e); }
      e.n++;
      if (r.win === 'w') e.w++; else if (r.win === 'l') e.l++;
      r.foes.slice(1).forEach(b => {
        if (!b || !D.pokemon[b.k]) return;
        const bk = b.k + (b.s ? '|s' : '');
        const x = e.back.get(bk) || { f: b, n: 0 };
        x.n++; e.back.set(bk, x);
      });
    }
    const m0 = r.mine && r.mine[0];
    if (m0 && D.pokemon[m0.k]) {
      const kk = m0.k + (m0.s ? '|s' : '');
      let e = me.get(kk);
      if (!e) { e = { f: m0, n: 0, w: 0, l: 0 }; me.set(kk, e); }
      e.n++;
      if (r.win === 'w') e.w++; else if (r.win === 'l') e.l++;
    }
  }
  if (!foe.size && !me.size) return '<div class="mtnote">この期間の記録がありません</div>';
  const foeRows = [...foe.values()].sort((a, b) => b.n - a.n).slice(0, 12).map((e, i) => {
    const back = [...e.back.values()].sort((a, b) => b.n - a.n).slice(0, 3);
    return `<div class="blldr">
      <div class="blldtop">
        <span class="blrank${i < 3 ? ' r' + (i + 1) : ''}">${i + 1}</span>
        <span class="blnm">${shMark(blName(e.f))}${typeIcons(D.pokemon[e.f.k], 15)}</span>
        <span class="blcell" title="この期間の${use.length}戦のうち、初手で出てきた回数です">${Math.round(e.n / use.length * 100)}%<small>${e.n}回</small><i class="blmini" style="--w:${Math.round(e.n / use.length * 100)}%"></i></span>
        ${blWrCell(e.w, e.l, 'このポケモンが初手だった対戦での、あなたの勝率です')}
      </div>
      ${back.length ? `<div class="blback"><span class="blbl">裏</span>${back.map(x =>
        `<span class="blbk" title="この初手だった${e.n}戦のうち、${x.n}戦で裏(2・3匹目)にいました">${shMark(blName(x.f))}<b>${Math.round(x.n / e.n * 100)}%</b></span>`).join('')}</div>` : ''}
    </div>`;
  }).join('');
  const meRows = [...me.values()].sort((a, b) => b.n - a.n).map((e, i) => `<div class="bltr blmer">
      <span class="blrank${i < 3 ? ' r' + (i + 1) : ''}">${i + 1}</span>
      <span class="blnm">${shMark(blName(e.f))}${typeIcons(D.pokemon[e.f.k], 15)}</span>
      <span class="blcell" title="このポケモンを初手にして戦った数です">${e.n}<small>戦</small></span>
      ${blWrCell(e.w, e.l, 'このポケモンを初手にした対戦での勝率です')}
    </div>`).join('');
  return `<div class="blsec">あいての初手<small class="expl">「裏」はその初手と一緒に出てきた2・3匹目。多い順に3匹</small></div>
    <div class="bltbl">${foeRows}</div>
    ${meRows ? `<div class="blsec">じぶんの初手</div><div class="bltbl"><div class="blth blmer"><span></span><span>ポケモン</span><span>戦数</span><span>勝率</span></div>${meRows}</div>` : ''}`;
}

// タイプ相性の自動集計(2026-08-27タダシさん指示)。記録した相手のタイプから、
// 攻撃面(こちらがそのタイプのわざで攻撃)と防御面(こちらがそのタイプのポケモンで受ける)を
// 弱点・耐性の4グラフで出す。重みは採用数(よく出る相手ほど大きく数える)
function blTypeHtml(use) {
  const a = blAgg(use);
  if (!a.rows.length) return '<div class="mtnote">この期間の記録がありません</div>';
  const idx = Object.fromEntries(D.types.map((t, i) => [t, i]));
  const tot = a.rows.reduce((s, e) => s + e.cnt, 0);
  const stats = sortTypes(D.types).map(T => ({ t: T, aw: 0, ar: 0, dw: 0, dr: 0 }));
  for (const e of a.rows) {
    const ty = D.pokemon[e.k].ty;
    // 防御面は相手の定番わざ構成(環境の確定値→無ければ効率順)のタイプで見る(2026-08-27タダシさん確認で
    // タイプ一致基準から変更。マリルリのれいとうビームのような不一致わざも数えるため)
    const mv = blMovesOf(e.k, e.s, cap);
    const atkTy = [...new Set([mv.f, mv.c1, mv.c2].filter(m => m && D.moves[m]).map(m => D.moves[m].t))];
    for (const st of stats) {
      // 攻撃面: 複合タイプは掛け算(二重弱点・二重耐性込み)
      const m = ty.reduce((x, t) => x * D.chart[st.t][idx[t]], 1);
      if (m > 1.01) st.aw += e.cnt;
      else if (m < 0.99) st.ar += e.cnt;
      // 防御面: 相手の定番わざがタイプ st.t にどう入るか(1本でも該当すれば数える)
      if (atkTy.some(s2 => D.chart[s2][idx[st.t]] > 1.01)) st.dw += e.cnt;
      if (atkTy.some(s2 => D.chart[s2][idx[st.t]] < 0.99)) st.dr += e.cnt;
    }
  }
  const graph = (key, cls, ttl, sub, tip) => {
    const rows = stats.slice().sort((x, y) => y[key] - x[key]).map(st => {
      const pct = Math.round(st[key] / tot * 100);
      return `<div class="bltyr" title="${D.typeJa[st.t]}: 記録した相手のべ${tot}匹のうち${st[key]}匹(${pct}%)が${tip}">
        ${typePairHTML([D.typeJa[st.t]], 17)}<span class="bltyb"><i class="${cls}" style="width:${pct}%"></i></span><b>${pct}%</b></div>`;
    }).join('');
    return `<div class="bltyg"><div class="bltyt">${ttl}</div><div class="bltys">${sub}</div>${rows}</div>`;
  };
  // 4つを一気に出すと視覚的にうるさいので、ボタンで1つずつ表示する(2026-08-27タダシさん指示)
  const G = {
    aw: ['good', '⚔️ 弱点を突ける', '高いタイプほど、そのタイプのわざがあなたの環境に刺さります', '弱点(×1.6以上)です'],
    ar: ['bad', '⚔️ 耐性で軽減される', '高いタイプほど、通りが悪い相手が多いです', '耐性(×0.63以下)で軽減してきます'],
    dw: ['bad', '🛡️ 弱点を突かれる', '高いタイプほど、相手の定番わざ構成で弱点を突かれやすいです', 'そのタイプの弱点を突けるわざを持ちます(定番構成)'],
    dr: ['good', '🛡️ 耐性で軽減できる', '高いタイプほど、相手の定番わざ構成を軽減しやすいです', 'そのタイプが軽減できるわざを持ちます(定番構成)'],
  };
  const sel = G[BLV.tsel] ? BLV.tsel : 'aw';
  // 攻撃面(⚔️)＝赤・防御面(🛡️)＝水色の役割色(共通の立体タブ・2026-09-14)
  const btn = (k, lbl, tip) => `<button data-t="${k}" data-c="${k[0] === 'a' ? 'red' : 'cyan'}" aria-pressed="${sel === k}" title="${tip}">${lbl}</button>`;
  return `<div class="bltype">
    <div class="enote expl">あなたの記録(採用数の重み付き・のべ${tot}匹)からタイプごとの通りやすさを集計したものです。攻撃面(⚔️)＝相手のタイプに対して(複合タイプは掛け算・二重弱点/二重耐性込み)、防御面(🛡️)＝相手の定番わざ構成(環境の確定値・載っていなければ効率順)のノーマル＋SP2本のタイプに対して、1本でも当てはまれば数えます。</div>
    <div class="opts bltysel">
      ${btn('aw', '⚔️弱点', '攻撃面: そのタイプのわざで攻撃したとき、弱点を突ける相手の割合を出します')}${btn('ar', '⚔️耐性', '攻撃面: そのタイプのわざで攻撃したとき、耐性で軽減される相手の割合を出します')}${btn('dw', '🛡️弱点', '防御面: そのタイプのポケモンで受けたとき、相手の定番わざ構成で弱点を突かれる割合を出します')}${btn('dr', '🛡️耐性', '防御面: そのタイプのポケモンで受けたとき、相手の定番わざ構成を耐性で軽減できる割合を出します')}
    </div>
    ${graph(sel, ...G[sel])}
  </div>`;
}

// レートの折れ線グラフ(レートを入れた記録だけが点になる)
function blGraphHtml(use) {
  const pts = [];
  use.forEach(r => { if (r.rate != null) pts.push({ y: r.rate, t: r.t }); });
  if (!pts.length) return '<div class="mtnote">記録するときに「レート」欄に数字を入れると、ここに折れ線グラフが出ます(5戦セットの区切りで入れる形でOK)</div>';
  const last = pts[pts.length - 1].y;
  if (pts.length === 1) return `<div class="mtnote">レート <b>${last}</b> を記録しました。2つ以上たまると折れ線グラフが出ます</div>`;
  const hi = Math.max(...pts.map(p => p.y)), lo = Math.min(...pts.map(p => p.y));
  const diff = last - pts[0].y;
  const W = 600, H = 250, L = 50, R = 16, T = 16, B = 28;
  const span = Math.max(hi - lo, 20), pad = span * 0.18;
  const y0 = lo - pad, y1 = hi + pad;
  const xs = i => L + (W - L - R) * i / (pts.length - 1);
  const ys = v => T + (H - T - B) * (1 - (v - y0) / (y1 - y0));
  // 横のガイド線(4本・きりのいい値)
  const grid = [];
  for (let g = 0; g < 4; g++) {
    const v = Math.round((y0 + (y1 - y0) * (g + 0.5) / 4) / 10) * 10;
    grid.push(`<line x1="${L}" x2="${W - R}" y1="${ys(v).toFixed(1)}" y2="${ys(v).toFixed(1)}" class="blggrid"/>
      <text x="${L - 6}" y="${(ys(v) + 3).toFixed(1)}" class="blgy">${v}</text>`);
  }
  const line = pts.map((p, i) => `${xs(i).toFixed(1)},${ys(p.y).toFixed(1)}`).join(' ');
  const area = `${L},${H - B} ${line} ${(W - R)},${H - B}`;
  const dots = pts.map((p, i) => {
    const d = new Date(p.t);
    return `<circle cx="${xs(i).toFixed(1)}" cy="${ys(p.y).toFixed(1)}" r="${i === pts.length - 1 ? 5 : 3.5}"
      class="blgdot${i === pts.length - 1 ? ' cur' : ''}"><title>${d.getMonth() + 1}/${d.getDate()}　レート${p.y}</title></circle>`;
  }).join('');
  const dt = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
  return `<div class="blgraph">
    <div class="blghead">最新 <b>${last}</b><span> ・ 最高 ${hi} ・ この期間 <i class="${diff >= 0 ? 'up' : 'down'}">${diff >= 0 ? '+' : ''}${diff}</i></span></div>
    <svg viewBox="0 0 ${W} ${H}" class="blgsvg" role="img" aria-label="レートの推移">
      ${grid.join('')}
      <polygon points="${area}" class="blgarea"/>
      <polyline points="${line}" class="blgline"/>
      ${dots}
      <text x="${L}" y="${H - 8}" class="blgx">${dt(pts[0].t)}</text>
      <text x="${W - R}" y="${H - 8}" class="blgx" text-anchor="end">${dt(pts[pts.length - 1].t)}</text>
    </svg>
  </div>`;
}

// 採用率(あなたの土俵のランキング)
function blRateHtml(use) {
  const a = blAgg(use);
  if (!a.rows.length) return '<div class="mtnote">この期間の記録がありません</div>';
  // 「対策」ボタンを全行に並べず、行をタップしたときだけ2つの行き先を出す(2026-09-14タダシさん指示・文字を減らす)
  const rows = a.rows.map((e, i) => {
    const pct = Math.round(e.cnt / a.battles * 100);
    const wl = e.w + e.l;
    const wr = wl ? Math.round(e.w / wl * 100) : null;
    const kk = e.k + (e.s ? '|s' : ''), open = BLV.openRate === kk;
    return `<div class="bltr${open ? ' open' : ''}" data-kk="${kk}" role="button" tabindex="0" title="タップすると対策さがし・裏読みへの近道が出ます">
      <span class="blrank${i < 3 ? ' r' + (i + 1) : ''}">${i + 1}</span>
      <span class="blnm">${shMark(blName(e))}${typeIcons(D.pokemon[e.k], 15)}</span>
      <span class="blcell" title="この期間の${a.battles}戦のうち、${e.cnt}回パーティに入っていました">${pct}%<small>${e.cnt}回</small><i class="blmini" style="--w:${pct}%"></i></span>
      <span class="blcell dim" title="初手(1匹目)で出てきた回数です">${e.lead || 'ー'}</span>
      <span class="blcell ${wr == null ? 'dim' : wr >= 50 ? 'ok' : 'bad'}" title="このポケモンがいた対戦での、あなたの勝率です(勝敗を記録したぶんだけ)。低いほど苦手な相手です">${wr == null ? 'ー' : wr + '%'}</span>
      <span class="blchev" aria-hidden="true">›</span>
    </div>${open ? `<div class="blact">
      <button class="blcnt" data-k="${e.k}" data-s="${e.s ? 1 : 0}" title="このポケモンに勝てるポケモンを対策さがしで調べます">対策さがし</button>
      <button class="blpk" data-k="${e.k}" data-s="${e.s ? 1 : 0}" title="このポケモンを初手として入力欄に入れ、裏読みを出します">裏読みで見る</button>
    </div>` : ''}`;
  }).join('');
  return `<div class="bltbl"><div class="blth"><span></span><span>ポケモン</span><span title="この期間の対戦のうち、パーティに入っていた割合です">採用率</span><span title="初手(1匹目)で出てきた回数です">初手</span><span title="そのポケモンがいた対戦でのあなたの勝率です。低いほど苦手な相手です">勝率</span><span></span></div>${rows}</div>`;
}
function blBindRate(body) {
  body.querySelectorAll('.bltr[data-kk]').forEach(r => {
    const tog = () => { BLV.openRate = BLV.openRate === r.dataset.kk ? null : r.dataset.kk; runBlog(); };
    r.onclick = tog;
    r.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(); } };
  });
  body.querySelectorAll('.blcnt').forEach(b => b.onclick = () => blToCounter(b.dataset.k, b.dataset.s === '1'));
  body.querySelectorAll('.blpk').forEach(b => b.onclick = () => {
    BLE.foes = [{ k: b.dataset.k, s: b.dataset.s === '1' }, null, null];
    [0, 1, 2].forEach(syncBlogSlot);
    document.querySelector('#blog .blentry.foe').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
// 「対策」→ 対策さがしのあいて欄へ入れてモードを切り替える(applyMetaと同じ手順の縮小版)。
// 対戦記録ページ(/battlelog/)からはGBLページへURL引き継ぎで移動する(ロケット団と同じ「入口は別」の作り)
function blToCounter(k, s) {
  if (PAGE_BLOG) { location.href = `/gbl/?lg=${cap}&md=counter&r=${k}${s ? '&shr=1' : ''}`; return; }
  S[1].key = k; S[1].shadow = s; S[1].maxLv = 51; S[1].megaLv = MEGA_LV_DEF; syncSmax(1);
  sideEl[1].querySelector('.shadowtab').setAttribute('aria-pressed', s);
  S[1].fast = null; S[1].c1 = null; S[1].c2 = null;
  S[1].mvDef = true;   // 対策さがしでは全通り。1対1へ移ったら既定を入れる
  resetPin(1); resetSpPlan(1);
  S[1].ivMode = 'auto'; S[1].mIvs = null; S[1].mLevel = null;
  sideEl[1].querySelector('input').value = (s ? 'シャドウ' : '') + D.pokemon[k].n;
  document.querySelectorAll('#modes button').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === 'counter'));
  mode = 'counter'; applyMode(); run();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function blToParty() {
  if (PAGE_BLOG) { location.href = `/gbl/?lg=${cap}&md=party&cup=my${cap}`; return; }
  selectMyCup(cap);
  document.querySelectorAll('#modes button').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === 'party'));
  mode = 'party'; applyMode(); run();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// 履歴(新しい順)。×→「削除する?」の2タップで消す(押しまちがい防止)
function blHistHtml(recs) {
  // 日付ごとにまとめ、勝ち負けは文字ではなく左端の色の帯(緑／赤)で示す。相手は札・初手は金の枠(2026-09-14タダシさん指示)
  const days = [];
  recs.slice().reverse().forEach(r => {
    const d = new Date(r.t), key = `${d.getMonth() + 1}/${d.getDate()}`;
    let g = days[days.length - 1];
    if (!g || g.key !== key) { g = { key, w: 0, l: 0, rows: [] }; days.push(g); }
    if (r.win === 'w') g.w++; else if (r.win === 'l') g.l++;
    g.rows.push(r);
  });
  const rows = days.map(g => `<div class="blhday"><b>${g.key}</b><small>${g.rows.length}戦${g.w + g.l ? `・${g.w}勝${g.l}敗` : ''}</small></div>` +
    g.rows.map(r => {
      const foes = r.foes.filter(Boolean).map((f, i) => `<span class="blfc${i === 0 ? ' lead' : ''}">${shMark(blName(f))}</span>`).join('') || '<span class="blfc none">相手の記録なし</span>';
      const mine = r.mine && r.mine.some(Boolean) ? r.mine.filter(Boolean).map(f => shMark(blName(f))).join('・') : '';
      const del = BLV.del === r.id;
      return `<div class="blhrow ${r.win || 'n'}">
        <span class="blfoes">${foes}${mine ? `<small class="blvs">${mine}</small>` : ''}</span>
        ${r.rate != null ? `<span class="blhrate" title="記録したレート">${r.rate}</span>` : ''}
        <button class="bldel${del ? ' arm' : ''}" data-id="${r.id}" title="この記録を消します">${del ? '削除する?' : '×'}</button>
      </div>`;
    }).join('')).join('');
  // 全削除(リセット)。まちがえて押しても消えないよう、確認ウィンドウを出してから消す(2026-08-27タダシさん指示)
  const reset = BLV.resetArm
    ? `<div class="blconfirm"><b>${BL_LGN[cap] || 'このリーグ'}の記録${recs.length}戦をすべて削除します。</b>元に戻せません。よろしいですか?
        <div class="blcbtns"><button class="blcyes">すべて削除する</button><button class="blcno">やめる</button></div></div>`
    : `<button class="blreset" title="このリーグの記録を全部消します(確認ウィンドウが出ます)">🗑 ${BL_LGN[cap] || 'このリーグ'}の記録をすべて削除</button>`;
  // 記録は端末の中にしか無いので、機種変更・アプリとSafariの行き来に備えて書き出せるようにする(2026-09-11)
  const bk = `<a class="blbackup" href="/backup/" title="対戦記録・★登録・パーティなどをファイルに書き出して、別の端末へ移せます">💾 記録を書き出す・読み込む</a>`;
  return `<div class="blhist">${rows}</div>${bk}${reset}`;
}
function blBindHist(body) {
  body.querySelectorAll('.bldel').forEach(b => b.onclick = () => {
    const id = +b.dataset.id;
    if (BLV.del === id) {
      BLOG = BLOG.filter(r => r.id !== id);
      saveBlog(); BLV.del = null; runBlog();
    } else { BLV.del = id; runBlog(); }
  });
  const rs = body.querySelector('.blreset');
  if (rs) rs.onclick = () => { BLV.resetArm = true; runBlog(); };
  const yes = body.querySelector('.blcyes');
  if (yes) yes.onclick = () => {
    BLOG = BLOG.filter(r => r.cap !== cap);   // 消すのはいま見ているリーグのぶんだけ
    saveBlog(); BLV.resetArm = false; BLV.del = null;
    blSetMsg('記録を削除しました');
    runBlog();
  };
  const no = body.querySelector('.blcno');
  if (no) no.onclick = () => { BLV.resetArm = false; runBlog(); };
}

// 「刺さるポケモン」: あなたの環境(記録の上位・採用数の重み付き)にいちばん勝てる候補をシミュレートする。
// 前提は一覧系3モードとそろえる(理想個体値・定番わざ構成・🛡0-0/1-1/2-2の3通り・ブラフは画面のブラフ設定)
function blHitStart(use, body) {
  const agg = blAgg(use);
  const foesE = agg.rows.slice(0, 20).filter(e => D.pokemon[e.k]);
  if (!foesE.length) { body.innerHTML = '<div class="mtnote">この期間の記録がありません</div>'; return; }
  body.innerHTML = `<div class="mtnote">計算中…(あなたの環境上位${foesE.length}匹と総当たり)</div>`;
  const token = ++BLV.token;
  const mkCfg = (k, s, sh) => {
    const mv = blMovesOf(k, s, cap);
    const r1 = rank1(k, cap, 0, undefined, !!s);
    return { key: k, ivs: r1.ivs, level: r1.level, shadow: !!s, timing: 'optimal', cap,
      bluff: metaBluff, shields: sh, fast: mv.f || movePool(k).fasts[0], charged: [mv.c1, mv.c2].filter(Boolean) };
  };
  const foeCfgs = foesE.map(e => [0, 1, 2].map(sh => mkCfg(e.k, e.s, sh)));
  const wsum = foesE.reduce((s, e) => s + e.cnt, 0);
  const cands = blCandidates();
  const out = [];
  let idx = 0;
  const step = () => {
    if (token !== BLV.token || mode !== 'blog') return;
    const t0 = performance.now();
    while (idx < cands.length && performance.now() - t0 < 40) {
      const c = cands[idx++];
      const cCfgs = [0, 1, 2].map(sh => mkCfg(c.k, c.s, sh));
      let wp = 0, beat = 0;
      for (let f = 0; f < foesE.length; f++) {
        let wins = 0;
        for (let sh = 0; sh < 3; sh++)
          if (PvpEngine.simulate(D, cCfgs[sh], foeCfgs[f][sh], SIMOPT).winner === 0) wins++;
        wp += foesE[f].cnt * (wins / 3);
        if (wins >= 2) beat++;
      }
      out.push({ k: c.k, s: c.s, p: wp / wsum, beat });
    }
    if (idx < cands.length) { setTimeout(step, 0); return; }
    out.sort((a, b) => b.p - a.p || b.beat - a.beat);
    body.innerHTML = blHitHtml(out.slice(0, 15), foesE.length);
  };
  setTimeout(step, 0);
}
// 候補 = 全体の環境上位100 + 記録に出てきた相手 + ★登録リスト(メガは除く)
function blCandidates() {
  const seen = new Set(), outp = [];
  const add = (k, s) => {
    if (!k || !D.pokemon[k] || isMega(k)) return;
    const kk = k + (s ? '|s' : '');
    if (seen.has(kk)) return;
    seen.add(kk); outp.push({ k, s: !!s });
  };
  ((window.META_LISTS || {})[String(cap)] || []).concat((window.META_EXT || {})[String(cap)] || [])
    .forEach(m => add(m.k, m.s));
  blRecs().forEach(r => r.foes.forEach(f => f && add(f.k, f.s)));
  loadMyPk().forEach(m => add(m.key, m.shadow));
  return outp;
}
function blHitHtml(rows, nf) {
  const items = rows.map((r, i) => `<div class="blhitrow">
    <span class="blrank">${i + 1}</span>
    <span class="blnm">${shMark((r.s ? 'シャドウ' : '') + D.pokemon[r.k].n)}${typeIcons(D.pokemon[r.k], 15)}</span>
    <span class="blbar"><i style="width:${Math.round(r.p * 100)}%"></i></span>
    <span class="blpct" title="あなたの環境上位${nf}匹に採用数の重みを付けた勝率です(🛡0-0/1-1/2-2の3通りの平均)">${Math.round(r.p * 100)}%</span>
    <span class="blbeat" title="あなたの環境上位${nf}匹のうち、🛡3通り中2通り以上で勝てる相手の数です">${r.beat}/${nf}</span>
  </div>`).join('');
  return `<div class="blhit">
    <div class="enote expl">あなたの記録の上位${nf}匹(採用数の重み付き)に、どのポケモンがいちばん勝てるかの一覧です。理想個体値・定番わざ構成でシミュレートしています。</div>
    ${items}</div>`;
}

// マイ環境をカップとして使う(記録から作った採用率順のリスト。現行カップと同じ形なので全モードがそのまま動く)
function myCupOf(cap0) {
  const recs = BLOG.filter(r => r.cap === cap0).slice(-100);   // 直近100戦ぶん
  const rows = blAgg(recs).rows.filter(e => D.pokemon[e.k]).slice(0, 50);
  const list = rows.map(e => {
    const mv = blMovesOf(e.k, e.s, cap0);
    const m = { k: e.k, n: (e.s ? 'シャドウ' : '') + D.pokemon[e.k].n, f: mv.f, c1: mv.c1 };
    if (e.s) m.s = 1;
    if (mv.c2) m.c2 = mv.c2;
    return m;
  });
  return { slug: 'my' + cap0, label: '📒 マイ環境(' + blLgName(cap0) + ')', cp: cap0 === 0 ? 10000 : cap0, list, ext: [], my: 1 };
}
function selectMyCup(cap0) {
  // 記録が無い(別の端末で開いた共有URLなど)ときは、ふつうのリーグとして開く
  if (!BLOG.some(r => r.cap === cap0)) {
    cup = null; cap = cap0;
    cupTab.textContent = '特殊カップ';
    document.querySelectorAll('.lgbtn').forEach(x => x.setAttribute('aria-pressed', +x.dataset.cap === cap0));
    afterCapChange();
    return;
  }
  cup = myCupOf(cap0);   // 選ぶたびに最新の記録から作り直す
  cap = cap0;
  document.querySelectorAll('.lgbtn').forEach(x => x.setAttribute('aria-pressed', false));
  cupTab.setAttribute('aria-pressed', true);
  cupTab.textContent = cup.label;
  cupwin.style.display = 'none';
  afterCapChange();
}

// GBL模擬戦(mode 'mock'): じぶん3匹×あいて3匹の対人戦を決断ごとに進める
// ロケット団の模擬戦(rbPlay/rbRender)の対人版。GBLのルールに合わせた違い:
//  - 硬直なし(NPCではないので、SPアタックのあと・交代のあとも両者すぐ動く)
//  - シールドは両者2枚固定(GBLの仕様。枚数の設定UIは出さない)
//  - 交代のクールタイムは両者45秒(2026-08-18タダシさん確認・ロケット団と同じ値)
//  - 手動交代では、相手の打ちかけのノーマルアタック1発が交代先に入る(開幕交代と同じ扱い)。
//    自分の打ちかけのノーマルアタックは失われる
//  - あいても人間なので、あいて側にも決断(SP・シールド・交代)がある。
//    既定は「あいて難易度」(GB_AI・EASY/NORMAL/HARD)のAIが自動で答え、
//    タイムラインのチップをタップすれば「ここでシールドを使わなかったら？」を試せる
// 再生まわりの状態(RB/RBV/RBUI)と決断の共有コーデック(rb=)はロケット団と共用する
// (ロケット団は/rocket/専用・この画面は/gbl/専用なので、同じページで混ざることはない)
// ==================================================================
// あいて難易度(2026-08-20タダシさん指示で、5種の「性格」から EASY/NORMAL/HARD の3段階へ作り替えた)。
// 既定は**NORMAL**＝これまでの「実戦」AIそのまま(かけひき＋温存＋スイッチの全部あり)。
// フラグの意味:
//  bluff=軽いSPでシールドを釣る ／ save=小さいSPにはシールドを使わない ／
//  sw=基本戦術の「逃げ回り」(2026-08-18タダシさん指示。不利な相手との対面は長引くほど負けに
//  つながるので、①出し負けたらすぐ交代 ②ためたSPがあれば撃ってから交代 ③倒されたら、いまの相手に
//  いちばん有利な控え(倒した起点の初手など)を出し直す) ／
//  farm=起点づくり(SPを撃たなくても勝てる対面ではノーマルアタックだけで倒してゲージをため、次の相手にSPを撃つ) ／
//  spam=EASY専用: SPアタックは撃てるようになったらすぐ撃つが、消費の軽いわざしか撃たない
//  (「反応がおくれる」案は2026-08-20タダシさん指示で不採用。初心者でも画面連打は常にするため) ／
//  omni=HARD専用: **ユーザーの3匹とわざ構成を最初から知っている**(「AIはずるをしない」恒久ルールの
//  明示的な例外。2026-08-20タダシさん指示「常にユーザーの手を知った上で最適な行動を取る」) ／
//  truth=HARD専用: シールドは予測ではなく**実際に飛んでくるわざのダメージ**で判断する(ブラフが効かない)
const GB_AI = {
  easy: { label: 'EASY', jp: 'やさしい', bluff: false, save: false, sw: false, farm: false, spam: true,
    tip: 'はじめての人向け。SPアタックは撃てるようになったらすぐ撃ちますが、2本持っていても消費の軽いほうしか使いません。シールドは飛んできたSPアタックに残っていれば必ず使い(軽いわざのブラフにも引っ掛かります)、自分からは交代しません' },
  normal: { label: 'NORMAL', jp: '標準', bluff: true, save: true, sw: true, farm: true,
    tip: '実戦の基本戦術で戦う標準の相手(これまでの「実戦」AIと同じ)。かけひき(ブラフ)・シールドの温存・出し負けたらすぐ交代・起点づくりを全部使いますが、こちらのまだ見せていないポケモンは知らない、という実戦と同じ情報量で戦います' },
  hard: { label: 'HARD', jp: '最強', bluff: true, save: true, sw: true, farm: true, omni: true, truth: true,
    proBluff: true,
    tip: 'こちらの3匹とわざ構成を最初から全部知っている最強の相手。シールドは実際に飛んでくるわざのダメージで判断するのでブラフは効きません。控えの読みも予測ではなく実物で行い、常にこちらの手の内を知った上で最適な行動を取ります' },
};
// foeAuto=あいてのわざを「オート」にする(2026-08-20タダシさん指示)。
// ONのあいだ、あいてのわざ欄を隠して環境の定番構成(mockDefaultMoves)で戦う＝
// どのわざが飛んでくるか、飛んでくるまで分からない(実戦と同じ情報量)。既定はOFF(今までどおり選べる)
// ⚠ leadSwap(じぶんの開幕交代)は2026-09-07に廃止＝常にfalse。
//   HUDの下の⇄交代ボタンでいつでも交代できるので、開幕専用のボタンは要らない(タダシさん指示)。
//   **あいて(AI)の開幕交代はそのまま**なので、gbPlay 側の lead の仕組みは残してある
const MK = { ai: 'normal', leadSwap: false, foeAuto: false, rt: false };
try { if (localStorage.getItem('gbl_mock_foeauto') === '1') MK.foeAuto = true; } catch (e) {}
// 操作: 選択式(止まって選ぶ・既定)／リアルタイム(実戦どおり・2026-09-08タダシさん指示)。
// リアルタイムでは、ノーマルアタック以外の操作＝SP・交代は**流れている最中にボタンを押す**。
// シールドと次のポケモンだけは実戦にも選ぶ画面があるので、10秒の猶予つきの選択にする
try { if (localStorage.getItem('gbl_mock_rt') === '1') MK.rt = true; } catch (e) {}
const saveMkRt = () => { try { localStorage.setItem('gbl_mock_rt', MK.rt ? '1' : '0'); } catch (e) {} };
const rtOn = () => !!MK.rt && mode === 'mock';
const GB_RT_WAIT = 10000;   // リアルタイムのシールドの猶予(ミリ秒・タダシさん指定10秒)
// ---- 連打で画面が拡大しない(2026-09-08タダシさん報告・2段構え) ----
// CSSの touch-action:manipulation だけでは iPhone で「2回タップ＝拡大」が残った。
// バトル中の全画面(.bfull)では、**前のタップから350ms以内の2回目のタップ**を JS で打ち消す
// (拡大の判定は2回目のタップで起きる)。ボタンの上なら押した扱いは残す(click を自分で起こす)
// ⚠ 2026-09-24タダシさん報告「SPボタン連打でたまにまだ拡大される」→ バトル中の全画面では**拡大を完全に止める**(3段目以降を追加):
//   ① 2回タップの判定を350→500ms(iPhoneの2回タップの受付はもっと長いことがある)・ボタンの外や全画面の外に重なる演出の上でも打ち消す
//   ② 2本指(ピンチ)の拡大を止める: gesturestart/gesturechange(iPhoneのSafari)と、2本指の touchmove
//   ③ 画面幅の設定に maximum-scale=1, user-scalable=no をバトル中だけ足す(ホーム画面のアプリで効く。終わったら元に戻す)
//   ④ CSS は gbl.css の html.gbnozoom(バトル中だけ・touch-action:pan-x pan-y＝スクロールだけ許して拡大を止める)
//   バトルの外(一覧・1対1など)は拡大できるまま(読みにくいときに拡大したい人がいるため)
// ⚠ 画面を切り替えて全画面が隠れただけ(display:none)のときはバトルの外として扱う(getClientRects が空)
// ---- 決着パネル(2026-09-24タダシさん指示) ----
// 模擬戦の決着の演出(WIN/LOSE)が終わったら、同じ場所に消えないパネルを出す: WIN/LOSE ＋
// 「再戦(同じポケモンでやり直す)」「入れ替えて再戦(ポケモンを入れ替えてやり直す)」「終了(GBLページの一番上へ)」。
// ✕で閉じるとタイムラインを見返せる(ドックの ↺やり直し・✕終了 は今までどおり使える)。
// 🎬演出OFF・動きを減らす設定でも、パネルだけは出す(ボタンが要るため)
function gbEndHide() { document.getElementById('gbend')?.remove(); }
function gbEndShow(outcome, timeUp, acts) {
  gbEndHide();
  const win = outcome === 'win';
  const ttl = timeUp ? `TIME UP<small>${win ? 'WIN' : outcome === 'draw' ? 'DRAW' : 'LOSE'}</small>`
    : win ? 'WIN' : (outcome === 'timeout' ? 'TIME UP' : outcome === 'draw' ? 'DRAW' : 'LOSE');
  const el = document.createElement('div');
  el.id = 'gbend'; el.className = 'gbend ' + (win ? 'win' : 'lose');
  el.innerHTML = `<div class="gbendbox" role="dialog" aria-label="バトルの結果">
      <button class="gbendx" aria-label="閉じる" title="閉じてタイムラインを見返す">✕</button>
      <div class="ebig">${ttl}</div>
      <div class="gbendbtns">
        <button class="gbe gbe-re"><b>再戦</b><small>同じポケモンでやり直す</small></button>
        <button class="gbe gbe-sw"><b>入れ替えて再戦</b><small>ポケモンを入れ替えてやり直す</small></button>
        <button class="gbe gbe-end"><b>終了</b></button>
      </div></div>`;
  el.querySelector('.gbendx').onclick = gbEndHide;
  el.querySelector('.gbe-re').onclick = () => { gbEndHide(); acts.re(); };
  el.querySelector('.gbe-sw').onclick = () => { gbEndHide(); acts.sw(); };
  el.querySelector('.gbe-end').onclick = () => { gbEndHide(); acts.end(); };
  document.body.appendChild(el);
}
const gbInBattle = () => { const el = document.querySelector('.bfull'); const on = !!(el && el.getClientRects().length); if (!on) gbNoZoom(false); return on; };
let gbZoomVp = null;
function gbNoZoom(on) {
  const root = document.documentElement;
  if (root.classList.contains('gbnozoom') === !!on) return;
  root.classList.toggle('gbnozoom', !!on);
  const vp = document.querySelector('meta[name="viewport"]');
  if (!vp) return;
  if (on) { gbZoomVp = vp.getAttribute('content'); vp.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no'); }
  else if (gbZoomVp != null) { vp.setAttribute('content', gbZoomVp); gbZoomVp = null; }
}
(function () {
  let last = 0;
  document.addEventListener('touchend', e => {
    if (!gbInBattle()) return;
    if (e.touches && e.touches.length) return;   // まだ指が残っている(2本指の途中)
    const now = Date.now(), dbl = now - last <= 500;
    last = now;
    if (!dbl || !e.cancelable) return;
    e.preventDefault();
    const b = e.target && e.target.closest ? e.target.closest('button') : null;
    if (b && !b.disabled) b.click();
  }, { passive: false });
  const stopPinch = e => { if (gbInBattle() && e.cancelable) e.preventDefault(); };
  document.addEventListener('gesturestart', stopPinch, { passive: false });
  document.addEventListener('gesturechange', stopPinch, { passive: false });
  document.addEventListener('touchmove', e => { if (e.touches && e.touches.length > 1) stopPinch(e); }, { passive: false });
  document.addEventListener('dblclick', e => { if (gbInBattle() && e.cancelable) e.preventDefault(); }, { passive: false });
})();
// 倒れたあと次のポケモンを選ぶ猶予＝実戦と同じ12秒(ゲーム内公開データ changePokemonDurationSeconds=12・2026-09-08タダシさん指示)
const GB_NEXT_WAIT = 12000;
// バトルの制限時間(2026-09-08タダシさん指示「4分半も裏でカウント」)。ゲーム内公開データ COMBAT_SETTINGS の
// roundDurationSeconds=270 と日本語の解説が一致(英語圏の「4分」は古い情報)。ターン換算(0.5秒=1ターン)
const GB_ROUND_TURNS = 540;
const rbClock = t => { const sec = Math.max(0, Math.round(t / 2)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
const saveMkFoeAuto = () => { try { localStorage.setItem('gbl_mock_foeauto', MK.foeAuto ? '1' : '0'); } catch (e) {} };
// 旧「あいてのAIの性格」(basic/bluff/save/switch/pro)の保存値・共有リンクは難易度へ読み替える
// (きほん→EASY・それ以外→NORMAL。かけひき/温存/スイッチはNORMALの部分集合なのでNORMALへ寄せる)
const GB_AI_OLD = { basic: 'easy', bluff: 'normal', save: 'normal', switch: 'normal', pro: 'normal' };
try {
  const v = localStorage.getItem('gbl_mock_ai');
  if (v) MK.ai = GB_AI_OLD[v] || v;
  if (!GB_AI[MK.ai]) MK.ai = 'normal';
} catch (e) {}
const saveMkAi = () => { try { localStorage.setItem('gbl_mock_ai', MK.ai); } catch (e) {} };
const GB_SWAP_CD = 90;        // 交代のクールタイム45秒(90ターン)
// SPアタック1発ぶんの時間(2026-08-21タダシさん指示・10秒＝20ターン)。
// SPアタックを撃つと、アイコン入力のミニゲームと演出のあいだ手が止まるが、
// **バトルのタイマーはそのあいだも止まらない**ので、その時間ぶんだけ実時間が進む。
// したがって経過時間の表示だけでなく、**交代のクールタイム45秒にも算入する**。
// 根拠: ゲーム内公開データの minigameDurationSeconds は7.0秒(アイコン入力のミニゲームだけ)。
// 演出まで含めた1発ぶんとして、外部シミュレーターと同じ10秒を採る(タダシさん選択)。
// **ロケット団戦には適用しない**(今年のアプデでSPの発動がGBLより速くなったため。実測待ち)
const GB_SP_TURNS = 20;
// メテノの姿が変わる演出(りゅうせい→コア)も、バトルのタイマーは止まらない(2026-12-10タダシさん指示)。
// ゲーム内公開データ ibfc の animationDurationTurns = 5(2.5秒)。SPと同じく時計(制限時間・交代のクールタイム)だけ進め、
// ターン・ダメージ・ゲージは変えない。GBLは「SPの発数」で時計を数えるので、5ターン＝SP 0.25発ぶんとして足す
const MN_FX_TURNS = 5;
const mnRowN = r => r && r.mnTo ? (r.mnTo[0] ? 1 : 0) + (r.mnTo[1] ? 1 : 0) : 0;
// 決断に答えたあとに置く「間」(ms・2026-09-07タダシさん指示)。
// すぐ動き出すと、あいてのSPに合わせて交代する(交代受け)構えが取れない。速さの設定で割る
const GB_ANS_HOLD = 900;
// この対面の「ターンごとの累計SP発動数」(両者ぶん)。時計 = ターン + GB_SP_TURNS×累計
function gbSpc(res) {
  const a = [];
  let n = 0;
  (res.rows || []).forEach(r => {
    const tn = r.tn === '-' ? Math.max(0, a.length - 1) : r.tn;
    while (a.length <= tn) a.push(n);
    for (let i = 0; i < 2; i++) if (r.ev[i] && r.ev[i].full !== undefined) n++;
    n += mnRowN(r) * MN_FX_TURNS / GB_SP_TURNS;   // メテノの姿が変わる演出
    a[tn] = n;
  });
  return a;
}
const gbSpAt = (spc, tn) => spc.length ? spc[Math.max(0, Math.min(tn, spc.length - 1))] : 0;
const GB_SHIELD_BIG = 0.30;   // 「温存」がシールドを使うダメージのしきい値(最大HPの30%)
const GB_KEEP_HP = 0.35;      // 出し勝った初手を温存する残りHPの目安(2026-08-31タダシさん指示で35%に)
// 「辛勝」の目安(2026-09-08タダシさん指示): いまの対面に勝てても残りHPがこれ以下なら、
// 余裕で勝てる控え(残りHPが GB_COMFORT_WIN 以上)がいるときはそちらに替える
const GB_NARROW_WIN = 0.2;
const GB_COMFORT_WIN = 0.45;
const GB_DUMP_WORTH = 0.25;   // 「撃ってから交代」を選ぶダメージのしきい値(相手の現在HPの25%)
// ---- ブラフが割に合う場面のしきい値(2026-09-06タダシさん指示・HARD専用) ----
// **ブラフのしすぎは負け筋**。1回のバトルでSPアタックが飛んでくる機会は**10回以上が普通**なのに、
// シールドは**2枚しか使えない**。同じ状況でSPを撃つ機会がその回数あるとすると、
// 任意の1発が防がれる見込みは 2/10＝**2割ほど**しかない。
// だから「なんとなく軽いわざ」を撃つブラフは期待値が低く、連発するのは非効率。
// 強い人は**「ここは8割以上シールドを張る」場面でしかブラフしない**——それは
// **本命の重いわざが、防がなければ致命的**なとき。基準は**相手の現在HPの7割以上を削る**こと
// (「受けたら瀕死」ならほぼ確実に防ぐ)。**倒しきれる場面は上の①がすでに拾っている**ので、
// ここに来るのは「倒しきれないが大きく削る」場面だけ。
// ⚠ 数値を動かすときは、おまかせユーザー相手の勝ち数だけで判断しないこと——
// おまかせは**毎バトル必ずシールドを2枚使い切る**(実測: 56戦で防いだ回数がちょうど112＝2×56)ので、
// **ブラフが常に得になる相手**。人間の強者は致命打にだけ使うので、そこでは逆になる
const GB_BLUFF_MIN = 0.7;
// ブラフに使ってよい軽いわざの下限(2026-09-07タダシさん指示)。
// **二重耐性(0.390625)のわざはブラフにならない**——ほとんど削れないので相手はシールドを使わず、
// そのぶん存分にゲージをためられて起点にされる(例: バルジーナ(あく/ひこう)にナマズンのどろばくだん)。
// 単なる耐性(0.625)は従来どおり使ってよい(確定仕様: ザシアンのインファイト対メガミュウツーX)
const GB_BLUFF_EFF = 0.5;
// 「通らないわざを撃たずに、後続のノーマルアタックで倒してもらう」と判断してよい残HPの下限
// (2026-09-07タダシさん指示。後続が余裕をもって倒し切れるときだけ＝60%以上残ること)
const GB_BENCH_HP = 0.6;
// 「クールタイム狙い」とみなす相手の交代不能の残り(40ターン=20秒以上)。
// 10秒では相手にSPを撃たれて時間を稼がれるとすぐ逃げられてしまう。20秒なら、SPを撃たれても
// 約10秒の有利時間が残り、AI側もSPを撃てる(2026-08-18タダシさん指示で10秒→20秒へ)
const GB_LOCK_MIN = 40;
// 交代受け(HARDだけ)で、交代を待ってよいターン数の上限。読みが外れたときに待ち続けないための保険
const GB_PIVOT_WAIT = 12;
// 交代したあと、この何ターン以内にSPを受けたら「交代受けが決まった」として演出を出すか
const GB_PIVOT_SHOW = 6;
// 「起点にできる」とみなすSPアタックの痛さの上限(候補の残りHPの40%未満なら痛手にならない。
// 2026-08-18タダシさん指示で30%→40%)
const GB_FARM_HURT = 0.40;
// 起点づくりの「チャージ効率が同じくらい」とみなす幅(15%以内なら横並びとして被ダメージで決める)
const GB_FARM_TIE = 0.15;
// 「勝ち幅が同じくらい」とみなす幅(1000点満点で50点以内)
const GB_MARGIN_TIE = 50;
// 起点にする1匹を選ぶときの点数の重み(大きいほど優先)。
// **裏読み(GB_W_PRED)だけ意図的に小さい**＝上の基準が拮抗したときにしか結論を動かさない
// **3匹目の温存は軽い後押しにとどめる**(2026-08-18タダシさん判断)。
// 「最後にこの1匹を残して尻上がりに」という戦術ならともかく、基本はその場その場で効率よく動くもので、
// 最初から3匹目を温存する前提では戦わない。1000点だと他の基準を全部押しつぶしていた
const GB_W_SHOWN = 80;     // ②まだ見せていない3匹目は温存する(軽い後押し)
const GB_W_GAIN = 300;     // ③チャージ効率(いちばん高い候補を1.0とした比)
const GB_W_TAKE = 8;       // ④被ダメージ(残HP比の点。ふつう5〜25点ぶんの差になる)
const GB_W_PRED = 60;      // ⑤ユーザーの控えの裏読み(実測: 候補が並ぶ30場面のうち2回=約7%だけ結論が変わる)

// ---- じぶんのわざ(GBL模擬戦用。ロケット団のRBM・パーティ診断のPTとは別に持つ) ----
const GBM = [null, null, null];
const GBM_KEY = 'gbl_mock_mymoves';
try { const v = JSON.parse(localStorage.getItem(GBM_KEY)); if (Array.isArray(v)) v.forEach((m, i) => { if (i < 3) GBM[i] = m; }); } catch (e) {}
const saveGbm = () => { try { localStorage.setItem(GBM_KEY, JSON.stringify(GBM)); } catch (e) {} };
// 既定のわざ: 環境の確定値(人が確認した実戦の定番構成)があればそれ。SP2本目が無い行は
// 残りから効率のよいわざを足す。載っていないポケモンは効率の式で叩き台を作る(選び直せる)
// 確定値が無いポケモンのノーマルアタックの既定(2026-09-14タダシさん指示):
// **ダメージ効率(DPT)とチャージ効率(EPT)の総合**で選ぶ。それぞれ候補の中の最大値を1として足し、
// **チャージ効率のほうを3割重く**見る(1.3倍)。ダメージ効率だけで選ぶと、ゲージのたまらないわざが上に来る
function bestFastOf(key) {
  const { fasts } = movePool(key);
  if (!fasts.length) return '';
  const ty = D.pokemon[key].ty;
  const dpt = m => D.moves[m].p * (ty.includes(D.moves[m].t) ? 1.2 : 1) / (D.moves[m].tn || 1);
  const ept = m => (D.moves[m].eg || 0) / (D.moves[m].tn || 1);
  const mD = Math.max(...fasts.map(dpt)) || 1, mE = Math.max(...fasts.map(ept)) || 1;
  const score = m => dpt(m) / mD + 1.3 * ept(m) / mE;
  return fasts.slice().sort((a, b) => score(b) - score(a))[0];
}
function mockDefaultMoves(key, shadow) {
  const mm = ptMetaMoves(key, shadow);
  const { chargeds } = movePool(key);
  const byDpe = chargeds.slice().sort((a, b) => dpeOf(key, b) - dpeOf(key, a));
  const fast = (mm && mm.fast) || bestFastOf(key) || '';
  const c1 = (mm && mm.c1) || byDpe[0] || '';
  const c2 = (mm && mm.c2) || byDpe.find(x => x !== c1) || '';
  return { fast, c1, c2 };
}
function gbmOf(i) {
  if (!PT[i]) return null;
  // ⚠ **わざがデータから消えたときも作り直す**(2026-09-05)。dropUnknownMoves が fast を null にしても
  // キーが同じだと作り直さないので、`fast: null` のまま模擬戦に入って落ちていた。
  // ⚠ ただし**ノーマルアタックを1つも覚えないポケモン**(マギアナ)では、作り直しても空のままなので、
  // 「空だから作り直す」だけにすると毎回の描画で作り直し＋保存が走り続ける(実際に踏んだ)
  if (!GBM[i] || GBM[i].key !== PT[i].key || mvGone(GBM[i].fast, PT[i].key)) {
    // ★登録リストの個体はわざも登録されていることがある。あればそちらを既定にする
    const d = mockDefaultMoves(PT[i].key, PT[i].shadow);
    GBM[i] = { v: 1, key: PT[i].key,
      fast: PT[i].fast || d.fast, c1: PT[i].c1 || d.c1, c2: PT[i].c2 || d.c2 };
    saveGbm();
  }
  return GBM[i];
}

// ---- あいての3枠(GBL用。ロケット団のRKTとは別・シャドウは切り替え式・わざ3欄) ----
const GBT = [null, null, null];
const GBT_KEY = 'gbl_mock_foes';
try { const v = JSON.parse(localStorage.getItem(GBT_KEY)); if (Array.isArray(v)) v.forEach((m, i) => { if (i < 3) GBT[i] = m; }); } catch (e) {}
const saveGbt = () => { try { localStorage.setItem(GBT_KEY, JSON.stringify(GBT)); } catch (e) {} };
const gbtName = m => m ? (m.shadow ? 'シャドウ' : '') + D.pokemon[m.key].n : '';
// あいて1匹の計算用設定(理想個体値・リーグ上限)
const gbtBase = m => ptBase({ key: m.key, shadow: !!m.shadow, ivMode: 'auto', maxLv: 51, megaLv: m.megaLv });
function buildGbFoeSlots() {
  const box = document.querySelector('#mock .gfoeslots');
  if (!box) return;
  box.innerHTML = [0, 1, 2].map(i => `<div class="pslot fslot gfoe" data-i="${i}">
    <div class="phd"><span class="pnum">${i + 1}匹目</span>
      <button class="pshadow" aria-label="シャドウ" title="シャドウ（攻撃1.2倍・防御5/6）として計算する"><i class="shadowmark"></i></button>
      <button class="pclr" title="この枠を空にする">×</button></div>
    <div class="sugg"><input type="text" placeholder="ポケモン名" autocomplete="off"><div class="sugg-list"></div></div>
    <div class="fbody" style="display:none">
      <select class="selFast" title="あいてのノーマルアタック"></select>
      <select class="selC1" title="あいてのSPアタック1"></select>
      <select class="selC2" title="あいてのSPアタック2（2本目を開放していないなら「ー」）"></select>
      <div class="fstat"></div>
      <div class="gmlv"></div>
    </div>
  </div>`).join('');
  box.querySelectorAll('.gfoe').forEach(el => {
    const i = +el.dataset.i;
    const inp = el.querySelector('input'), list = el.querySelector('.sugg-list');
    inp.addEventListener('compositionend', () => {
      const v = toKata(inp.value);
      if (v !== inp.value) inp.value = v;
      inp.dispatchEvent(new Event('input'));
    });
    inp.addEventListener('input', e => {
      if (!e.isComposing) {
        const v = toKata(inp.value);
        if (v !== inp.value) inp.value = v;
      }
      const q = toKata(inp.value.trim());
      if (!q) { list.style.display = 'none'; return; }
      // メガはメガカップのときだけ(GBLでは他のリーグで使えない。対策さがしの全ポケモンと同じ基準)
      const hits = searchPk(q, k => !isMega(k) || !!(cup && cup.slug.startsWith('mega')));
      if (!hits.length) { list.style.display = 'none'; return; }
      list.innerHTML = hits.map(k => suggRow(k, ngOf(k, partyNg(GBT, k, i)))).join('');
      list.style.display = 'block';
      list.querySelectorAll('div[data-k]').forEach(d => d.onclick = () => {
        list.style.display = 'none';
        // わざの既定は環境の確定値(なければ効率の叩き台)。表示と計算が食い違わないよう具体値で持つ
        GBT[i] = { key: d.dataset.k, shadow: false, ...mockDefaultMoves(d.dataset.k, false) };
        saveGbt(); syncGbFoeSlots(); run();
      });
    });
    document.addEventListener('click', e => { if (!el.contains(e.target)) list.style.display = 'none'; });
    el.querySelector('.pshadow').onclick = () => {
      if (!GBT[i]) return;
      GBT[i].shadow = !GBT[i].shadow;
      saveGbt(); syncGbFoeSlots(); run();
    };
    el.querySelector('.pclr').onclick = () => { GBT[i] = null; saveGbt(); syncGbFoeSlots(); run(); };
    el.querySelectorAll('select').forEach(sel => sel.onchange = () => {
      const m = GBT[i];
      if (!m) return;
      const isF = sel.classList.contains('selFast');
      // いちばん下の「＋ 自由設定」= 性能を自分で決めたわざを作る
      if (sel.value === CUST_PICK) {
        const prev = isF ? m.fast : sel.classList.contains('selC1') ? m.c1 : m.c2;
        pickCustom(sel, isF, prev, id => {
          if (isF) m.fast = id; else if (sel.classList.contains('selC1')) m.c1 = id; else m.c2 = id;
          saveGbt(); syncGbFoeSlots(); run();
        });
        return;
      }
      if (isF) m.fast = sel.value;
      else if (sel.classList.contains('selC1')) m.c1 = sel.value;
      else m.c2 = sel.value;
      if (m.c2 && m.c2 === m.c1) m.c2 = '';   // 同じわざを2本持っても意味がない
      saveGbt(); syncGbFoeSlots(); run();
    });
  });
  syncGbFoeSlots();
}
// あいての枠の表示(名前・わざの選択肢・実数値)を今の設定に合わせる
function syncGbFoeSlots() {
  // わざオート(2026-08-20): ONのあいだ、わざの選択欄を隠す(CSSの .gfoeslots.auto)
  const box = document.querySelector('#mock .gfoeslots');
  if (box) box.classList.toggle('auto', MK.foeAuto);
  // わざオートのボタンは3枠側と見せ合い側の2か所にあるので両方そろえる
  document.querySelectorAll('#mock .gfauto').forEach(ab => ab.setAttribute('aria-pressed', MK.foeAuto));
  const sb = document.querySelector('#sdwrap .sdslots[data-s="foe"]');
  if (sb) sb.classList.toggle('auto', MK.foeAuto);
  document.querySelectorAll('#mock .gfoe').forEach(el => {
    // データから消えたポケモンが枠に残っていても、画面ごと落とさずに枠を空にする
    if (GBT[+el.dataset.i] && !D.pokemon[GBT[+el.dataset.i].key]) { GBT[+el.dataset.i] = null; saveGbt(); }
    const m = GBT[+el.dataset.i];
    const fb = el.querySelector('.fbody');
    el.querySelector('.pshadow').setAttribute('aria-pressed', !!(m && m.shadow));
    el.querySelector('input').value = m ? gbtName(m) : '';
    if (!m) { fb.style.display = 'none'; return; }
    fb.style.display = 'block';
    const { fasts, chargeds } = movePool(m.key);
    // ⚠「おぼえるわざ」に無いだけで巻き戻してはいけない。わざ欄には「その他のわざ(本来おぼえない)」と
    // 「自由設定」も並ぶので、それらを選んだ瞬間に既定へ戻されて**永久に選べなかった**。
    // 直すのは「データから消えたわざ」だけなので、D.moves にあるかどうかで見る
    if (!D.moves[m.fast]) { m.fast = fasts[0] || ''; saveGbt(); }
    // おぼえるわざ＋その他のわざ＋自由設定（じぶんの欄と同じ並びにそろえる）
    const opts = (list, sel) => mvOptions(list, list === fasts, sel);
    el.querySelector('.selFast').innerHTML = opts(fasts, m.fast);
    el.querySelector('.selC1').innerHTML = chargeds.length ? opts(chargeds, m.c1) : '';
    el.querySelector('.selC2').innerHTML = chargeds.length
      ? `<option value=""${!m.c2 ? ' selected' : ''}>ー</option>` + opts(chargeds, m.c2) : '';
    el.querySelector('.selC1').style.display = chargeds.length ? '' : 'none';
    el.querySelector('.selC2').style.display = chargeds.length ? '' : 'none';
    // 実数値は1対1のﾏﾆｭｱﾙ欄と同じ基準(シャドウ補正込み)。リーグが変わると変わる
    const base = gbtBase(m);
    const st = PvpEngine.buildStats(D, base);
    const f1 = v => (Math.round(v * 10) / 10).toFixed(1);
    el.querySelector('.fstat').innerHTML =
      `${typeIcons(D.pokemon[m.key], 15)} CP${st.cp}・PL${st.plUsed}／攻${f1(st.atk)}・防${f1(st.def)}・HP${st.hp}` +
      overCapTag(base);   // そのリーグに収まる個体が無いポケモンは理想個体で上限を超える
    // ＋わざを持つメガだけ「メガLv」(追加SPアタックの威力倍率・既定Lv4)を出す
    const gm = el.querySelector('.gmlv');
    gm.innerHTML = hasPlus(m.key) ? mlvSegHtml(megaLvOf(m)) : '';
    gm.querySelectorAll('.mlvseg button').forEach(b => b.onclick = () => {
      m.megaLv = +b.dataset.lv; saveGbt(); syncGbFoeSlots(); run();
    });
  });
}

// ---- あいての3匹を環境から自動で組む「🎲 おまかせ3匹」(2026-09-02タダシさん指示) ----
// あいてを毎回3匹えらぶのが手間なので自動化する。ただし**でたらめに3匹引くと弱いパーティ**になり、
// 練習にも参考にもならない。そこでパーティ診断と同じ考え方――**環境の相手に穴(3匹とも勝てない相手)が
// 少ない組み合わせ**――で組む。「オートで組んだあいてのパーティ、強いじゃん」と、
// 練習相手と編成の参考の一石二鳥にするのがねらい。
//   1匹目 : 環境上位から採用率の重み付きでランダムに引く(押すたびに顔ぶれが変わる)
//   2〜3匹目: すでに入れた面子が勝てない相手を、いちばん多く埋められる候補から選ぶ。
//             同じくらい良い候補が並ぶので、その中からランダム＝毎回同じ答えにはならない
// わざは環境の定番構成(mockDefaultMoves＝人が確認した確定値が最優先)。手で入れたときと同じ形になる。
const GBAUTO = { sig: null, wins: null, cands: null, busy: false };
const GBAUTO_FOES = 50;    // 相手として戦わせる環境の数(環境一覧・パーティ診断と同じ上位50)
const GBAUTO_CANDS = 30;   // 候補にする環境上位の数(「流行り」の範囲。増やすと計算が伸びる)
const GBAUTO_LABEL = '🎲 おまかせ3匹';
const gbAutoSig = () => JSON.stringify([cap, cup && cup.slug, metaBluff, SIMOPT.buffMode]);
// 候補×環境の勝敗表を作る。リーグ・カップ・前提が同じあいだは作り直さない(2回目以降は即座に出る)
function gbAutoPrepare(onDone, onProg) {
  if (GBAUTO.sig === gbAutoSig() && GBAUTO.wins) { onDone(true); return; }
  const list = (cup ? cup.list : ((window.META_LISTS || {})[String(cap)] || [])) || [];
  if (list.length < 3) { onDone(false); return; }
  const foes = list.slice(0, GBAUTO_FOES);
  const cands = list.slice(0, Math.min(GBAUTO_CANDS, list.length));
  // 相手の前提は環境一覧・パーティ診断とそろえる(理想個体値・定番わざ・ブラフは画面の設定)。
  // シールドはおたがい1枚(0-0と2-2の真ん中)で1回だけ測る
  const cfg = m => {
    const r1 = rank1(m.k, cap, 0, undefined, !!m.s), d = mockDefaultMoves(m.k, !!m.s);
    return { key: m.k, ivs: r1.ivs, level: r1.level, shadow: !!m.s, cap, timing: 'optimal',
      bluff: metaBluff, shields: 1, fast: d.fast, charged: [d.c1, d.c2].filter(Boolean) };
  };
  const fc = foes.map(cfg), cc = cands.map(cfg);
  const wins = cands.map(() => new Array(foes.length));
  let i = 0, j = 0;
  const step = () => {
    const t0 = performance.now();
    while (i < cands.length && performance.now() - t0 < 40) {
      wins[i][j] = PvpEngine.simulate(D, cc[i], fc[j], SIMOPT).winner === 0;
      if (++j >= foes.length) { j = 0; i++; if (onProg) onProg(i, cands.length); }
    }
    if (i < cands.length) { setTimeout(step, 0); return; }
    GBAUTO.sig = gbAutoSig(); GBAUTO.wins = wins; GBAUTO.cands = cands;
    onDone(true);
  };
  step();
}
// 重み付きの抽選(w(要素, 番号) が大きいほど当たりやすい)
function gbAutoRnd(arr, w) {
  let s = arr.reduce((a, x, i) => a + w(x, i), 0) * Math.random();
  for (let i = 0; i < arr.length; i++) { s -= w(arr[i], i); if (s <= 0) return i; }
  return arr.length - 1;
}
// 勝敗表から3匹を選ぶ。1匹目はランダム、2〜3匹目は「穴をいちばん埋める候補」から
function gbAutoPick() {
  const { wins, cands } = GBAUTO;
  if (!wins || !wins.length) return null;
  const nF = wins[0].length;
  const picked = [gbAutoRnd(cands, (c, i) => cands.length - i)];   // 上位ほど当たりやすい
  const covered = wins[picked[0]].slice();
  while (picked.length < 3) {
    // 同じポケモンは2匹入れられない(通常・シャドウの違いも同じポケモン扱い)
    // 同じポケモンは2匹入れられない／メガ・ゲンシは1匹まで(ゲームのルール)
    const dexOf = k => (D.pokemon[k] || {}).dex;
    const rest = cands.map((c, i) => i).filter(i => !picked.some(p => dexOf(cands[p].k) === dexOf(cands[i].k))
      && !(isMega(cands[i].k) && picked.some(p => isMega(cands[p].k))));
    if (!rest.length) break;
    const scored = rest.map(i => {
      let fill = 0, tot = 0;
      for (let j = 0; j < nF; j++) if (wins[i][j]) { tot++; if (!covered[j]) fill++; }
      return { i, sc: fill * 3 + tot };   // 穴を埋める数を重く見つつ、全体への強さも見る
    }).sort((a, b) => b.sc - a.sc);
    const top = scored.slice(0, 6);       // 同じくらい良い候補からランダムに引く
    const pick = top[gbAutoRnd(top, (x, k) => top.length - k)];
    picked.push(pick.i);
    for (let j = 0; j < nF; j++) if (wins[pick.i][j]) covered[j] = true;
  }
  return picked.map(i => cands[i]);
}
// ボタンを押したときの動き(初回だけ勝敗表を作るので、進み具合をボタンに出す)
function gbAutoFill() {
  if (GBAUTO.busy) return;
  const btn = document.querySelector('#mock .gfrand');
  const say = t => { if (btn) btn.textContent = t; };
  GBAUTO.busy = true;
  if (btn) btn.disabled = true;
  say('組み立て中…');
  gbAutoPrepare(ok => {
    GBAUTO.busy = false;
    if (btn) { btn.disabled = false; }
    const three = ok && gbAutoPick();
    if (!three) {   // 環境リストが3匹に満たないカップ。黙って何も起きないと壊れて見える
      say('環境の顔ぶれが足りません');
      setTimeout(() => say(GBAUTO_LABEL), 2000);
      return;
    }
    say(GBAUTO_LABEL);
    three.forEach((m, i) => { GBT[i] = { key: m.k, shadow: !!m.s, ...mockDefaultMoves(m.k, !!m.s) }; });
    saveGbt(); syncGbFoeSlots(); run();
  }, (a, b) => say(`組み立て中 ${Math.round(a / b * 100)}%`));
}

// ==================================================================
// 見せ合いルール(6匹→3匹選出)  2026-09-05 タダシさん指示
// ==================================================================
// 大会・チャレンジと同じ形式。おたがい**6匹を見せ合って**から、そこから3匹と並び順を選ぶ。
// 決めごと(タダシさん確定):
//  - 見せ合うのは**ポケモンの種類だけ**。わざ構成は見せない(実際の見せ合いと同じ)
//  - **選出した3匹は伏せる**。相手の6匹は知っているが、どの3匹を選んだかは場に出るまで分からない
//    → AIの裏読み(aiPredict)の候補が「環境上位40匹」から「相手の6匹のうち、まだ見ていないもの」に絞られる
//  - この情報の制限は**3段階の難易度すべてに効く**(見せ合ったのだから当然知っている、という整理)。
//    HARD(omni)だけは従来どおり明示的な例外で、実物の3匹とわざ構成まで知っている
//  - AIの**選出の賢さ**だけは難易度で差をつける(sdFoePick)
// じぶん・あいての6枠は PT/GBT とは**別に持つ**(いまの3枠の画面を1行も壊さないため)。
// 枠の中身は PT と同じ形＋わざ(fast/c1/c2)なので、ptBase/ptName がそのまま使える
const SD_KEY = 'gbl_showdown';
const SD = { on: false, my: [null, null, null, null, null, null],
  foe: [null, null, null, null, null, null], pick: [], edit: true, sug: false, foeSel: null, foeSig: null };
try {
  const v = JSON.parse(localStorage.getItem(SD_KEY));
  if (v && typeof v === 'object') {
    SD.on = !!v.on;
    ['my', 'foe'].forEach(s => { if (Array.isArray(v[s])) v[s].forEach((m, i) => { if (i < 6 && m && m.key) SD[s][i] = m; }); });
    if (Array.isArray(v.pick)) SD.pick = v.pick.filter(i => Number.isInteger(i) && i >= 0 && i < 6).slice(0, 3);
    if (v.edit === false) SD.edit = false;
    if (v.sug === false) SD.sug = false;
  }
} catch (e) {}
const saveSd = () => { try { localStorage.setItem(SD_KEY,
  JSON.stringify({ on: SD.on, my: SD.my, foe: SD.foe, pick: SD.pick, edit: SD.edit, sug: SD.sug })); } catch (e) {} };
// 見せ合いルールが効いているか(gbPlay は模擬戦からしか呼ばれないが、念のためモードも見る)
const sdOn = () => SD.on && mode === 'mock';
const sdList = s => [0, 1, 2, 3, 4, 5].filter(i => SD[s][i]);
// 枠1匹ぶんの中身(PTと同じ形＋わざ)。わざの既定は環境の定番構成(人が確認した確定値が最優先)
const sdNew = (key, shadow) => ({ key, shadow: !!shadow, ivMode: 'auto', maxLv: 51,
  ...mockDefaultMoves(key, !!shadow) });
// 見せ合いでは**わざは見せない**ので、AIは「環境の定番構成だろう」と想定して読む
const sdAssumed = m => ({ ...m, ...mockDefaultMoves(m.key, !!m.shadow) });
// ⚠ **わざオート(MK.foeAuto)のときは、あいては枠のわざではなく環境の定番構成で戦う**。
// 選出の提案とAIの選出も同じ前提で計算しないと、**出した数字と実際のバトルが食い違う**
// (食い違い禁止ルール。2026-09-05の総点検で発見)
const sdFoeMv = m => (m && MK.foeAuto) ? sdAssumed(m) : m;
// **同じポケモンは6匹の中に2匹入れられない**(2026-09-05タダシさん指示・ゲーム本編と同じ)。
// 「同じポケモン」の判定は**図鑑番号**なので、通常⇄シャドウだけでなく
// メガ・ゲンシ・地方フォルム(アローラ/ガラル/ヒスイ/パルデア)も同じポケモン扱いになる
const sdDex = key => (D.pokemon[key] || {}).dex;
// その枠(skip)以外に、同じ図鑑番号のポケモンがすでに入っているか
const sdDup = (side, key, skip) => {
  const dx = sdDex(key);
  if (dx == null) return false;
  return SD[side].some((m, i) => i !== skip && m && sdDex(m.key) === dx);
};
// 編成のルールに反するものが残っていたら**あとの枠を空にする**
// (共有リンク・古い保存・ルール導入前のデータの掃除。renderSd が毎回そうじする)
//  ①同じポケモンは2匹入れられない(判定は図鑑番号) ②メガ・ゲンシは1匹まで
function sdDedupe() {
  let ch = false;
  ['my', 'foe'].forEach(side => {
    const used = new Set();
    let mega = false;
    SD[side].forEach((m, i) => {
      if (!m) return;
      const dx = sdDex(m.key);
      const ng = (dx != null && used.has(dx)) || (isMega(m.key) && mega);
      if (ng) { SD[side][i] = null; ch = true; if (side === 'my') SD.pick = SD.pick.filter(x => x !== i); return; }
      if (dx != null) used.add(dx);
      if (isMega(m.key)) mega = true;
    });
  });
  if (ch) saveSd();
  return ch;
}

// ---- 選出の下ごしらえ: 候補×相手の勝ち数(シールド0-0/1-1/2-2の3通り中いくつ勝てるか) ----
// 前提は一覧系とそろえる(理想個体値・SPは最適タイミング・ブラフなし＝運に頼らない既定)。
// 6×6×3＝108回のシミュレートなので数ミリ秒で終わる
function sdWinTable(mine, foes) {
  const cf = (m, sh) => ({ ...ptBase(m), timing: 'optimal', bluff: false, shields: sh,
    fast: m.fast, charged: [m.c1, m.c2].filter(Boolean) });
  return mine.map(a => foes.map(b => {
    let w = 0;
    for (let sh = 0; sh <= 2; sh++)
      if (PvpEngine.simulate(D, cf(a, sh), cf(b, sh), SIMOPT).winner === 0) w++;
    return w;
  }));
}
// 3匹の組み合わせの点数。**穴(3通り中2通り以上で勝てる味方が1匹もいない相手)を減らすのが最優先**で、
// 同じなら合計の勝ち数が多いほう(パーティ診断の考え方をそのまま選出に当てる)
function sdComboScore(W, idx) {
  const nF = W[0] ? W[0].length : 0;
  let holes = 0, tot = 0;
  for (let j = 0; j < nF; j++) {
    let best = 0;
    for (const i of idx) { tot += W[i][j]; if (W[i][j] > best) best = W[i][j]; }
    if (best < 2) holes++;
  }
  return { holes, tot, sc: -holes * 100 + tot };
}
// 並び順: 初手は**最悪の対面がいちばんマシな1匹**(出し負けにくい)。残りは合計の勝ち数が多い順。
// leadBonus(i)=初手の加点(0か1)。**選出の提案だけ**が渡す(あいてAIの選出は従来どおり)。
// 1なら「最悪の対面」を1段ぶん底上げして比べ、同じ段なら加点のあるほうを初手にする＝少し強めに初手に寄せる
function sdOrder(W, idx, leadBonus) {
  const nF = W[0] ? W[0].length : 0;
  const worst = i => { let v = 3; for (let j = 0; j < nF; j++) v = Math.min(v, W[i][j]); return nF ? v : 0; };
  const tot = i => { let v = 0; for (let j = 0; j < nF; j++) v += W[i][j]; return v; };
  const bn = i => (leadBonus ? leadBonus(i) : 0);
  const lead = idx.slice().sort((a, b) => (worst(b) + bn(b)) - (worst(a) + bn(a)) || bn(b) - bn(a)
    || tot(b) - tot(a) || a - b)[0];
  return [lead, ...idx.filter(i => i !== lead).sort((a, b) => tot(b) - tot(a) || a - b)];
}
// 6匹から3匹の組み合わせを全部くらべて、いちばん良いものを並び順まで決めて返す
function sdBestCombo(W, pool, megaLimit) {
  let best = null;
  for (let a = 0; a < pool.length; a++)
    for (let b = a + 1; b < pool.length; b++)
      for (let c = b + 1; c < pool.length; c++) {
        const idx = [pool[a], pool[b], pool[c]];
        if (megaLimit && idx.filter(i => megaLimit(i)).length > 1) continue;   // メガ・ゲンシは1匹まで
        const s = sdComboScore(W, idx);
        if (!best || s.sc > best.s.sc) best = { idx, s };
      }
  if (best) return sdOrder(W, best.idx);
  // 合う組み合わせが1つも無いとき(候補がメガだらけ等)は、上から順にルールを守って3匹取る
  const out = [];
  for (const i of pool) {
    if (out.length >= 3) break;
    if (megaLimit && megaLimit(i) && out.some(j => megaLimit(j))) continue;
    out.push(i);
  }
  return out;
}
// ---- AIの選出(難易度で賢さが変わる・2026-09-05タダシさん指示) ----
//  EASY  : 登録順の上から3匹(相手を見て選ばない)
//  NORMAL: **相手の6匹**(わざは環境の定番構成だと想定)に対して、いちばん穴が少ない3匹
//  HARD  : **相手が実際に選出した3匹**(わざも実物)に対して、いちばん穴が少ない3匹
// 決定的(同じ入力なら必ず同じ答え)なので、再生し直しても選出は変わらない
function sdFoePick() {
  const ai = GB_AI[MK.ai] || GB_AI.normal;
  const pool = sdList('foe');
  if (pool.length <= 3) return pool;   // 6匹そろっていないときは、あるだけで戦う
  // EASY: 登録順の上から3匹。ただしメガ・ゲンシが2匹目以降なら飛ばす(ゲームのルール)
  if (!ai.sw && !ai.farm) {
    const out = [];
    for (const i of pool) {
      if (out.length >= 3) break;
      if (isMega(SD.foe[i].key) && out.some(j => isMega(SD.foe[j].key))) continue;
      out.push(i);
    }
    return out;
  }
  const targets = ai.omni
    ? SD.pick.map(i => SD.my[i]).filter(Boolean)             // HARD: 実際の3匹・実物のわざ
    : sdList('my').map(i => sdAssumed(SD.my[i]));            // NORMAL: 6匹・定番構成の想定
  if (!targets.length) return pool.slice(0, 3);
  const W = sdWinTable(pool.map(i => sdFoeMv(SD.foe[i])), targets);   // 行はpoolの並び
  // メガ・ゲンシは1匹まで(ゲームのルール)。行番号kから枠番号へ戻して見る
  const megaLimit = k => isMega(SD.foe[pool[k]].key);
  return sdBestCombo(W, pool.map((_, k) => k), megaLimit).map(k => pool[k]);
}
// あいての6匹からランダムに3匹(メガ・ゲンシは1匹まで＝ゲームのルール)。決着パネルの「入れ替えて再戦」用
function sdFoeRandom() {
  const pool = sdList('foe').slice();
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const sel = [];
  for (const i of pool) {
    if (sel.length >= 3) break;
    if (isMega(SD.foe[i].key) && sel.some(j => isMega(SD.foe[j].key))) continue;
    sel.push(i);
  }
  SD.foeFix = { foe: JSON.stringify(SD.foe), sel };
}
// 選出は「あいての6匹・(HARDなら)じぶんの選出・難易度・リーグ」が同じあいだ作り直さない
function sdFoePickCached() {
  // 決着パネルの「入れ替えて再戦」で決めた、あいての6匹からランダムの3匹(2026-09-24タダシさん指示)。
  // あいての6匹が同じあいだだけ使う(6匹を入れ替えたら、ふだんのAIの選び方に戻る)
  if (SD.foeFix && SD.foeFix.foe === JSON.stringify(SD.foe)) {
    const ok = SD.foeFix.sel.filter(i => SD.foe[i]);
    if (ok.length) return ok;
  }
  const ai = GB_AI[MK.ai] || GB_AI.normal;
  const sig = JSON.stringify([SD.foe, ai.omni ? SD.pick.map(i => SD.my[i]) : SD.my,
    MK.ai, MK.foeAuto, cap, cup && cup.slug, SIMOPT.buffMode]);
  if (SD.foeSig !== sig) { SD.foeSig = sig; SD.foeSel = sdFoePick(); }
  return SD.foeSel || [];
}

// ==================================================================
// 選出の提案(2026-09-05タダシさん指示・「あくまでこういうのもいいかもよ？くらいの表現」)
// ==================================================================
// **正解を出す機能ではない**。GBLに正解の型は無い(恒久ルール)ので、
// 「考え方のちがう3つ」を並べて、選ぶのは使う人にまかせる。
//
// 見かた: **あいての6匹すべて**に対する相性で、じぶんの3匹の組み合わせ(6匹なら20通り)をくらべる。
// 相手がどの3匹を出してくるかは分からないので、**6匹のどれが来ても対応できるか**で見るのが素直。
// 数字と語彙は**パーティ診断とそろえる**(穴／1匹頼み／2匹勝ち・色も同じ)＝画面をまたいで同じ意味で読める。
// 勝敗の前提もAIの選出(sdWinTable)と同じものを使うので、**提案の数字と、選んだあとの数字は必ず一致する**
const SDS = { sig: null, data: null };
// **自分の能力が確定で下がる強いSPを持っているか**(2026-09-10タダシさん指示)。
// 例: デオキシスのサイコブースト・ライチュウのボルテッカー。撃ったあとは交代してデバフを消す(打ち逃げ)のが定石なので、
// **交代の自由がいちばん利く初手**に置くと強い。選出の提案では、こういうポケモンを少し強めに初手へ寄せる
const sdSelfDebuffSp = m => !!m && [m.c1, m.c2].some(id => {
  const mv = id && D.moves[id];
  return !!(mv && mv.bt === 'self' && (mv.bc == null || mv.bc >= 1) && (mv.bf || []).some(x => x < 0));
});
function sdSuggest() {
  const my = sdList('my'), foe = sdList('foe');
  if (my.length < 3 || foe.length < 3) return null;
  // ⚠ **キーに選出(SD.pick)を入れない**。入れると1匹タップするたびに
  // 6×6×3＝108回のシミュレートをやり直して重くなる(実測 約95ms)。
  // 選出で変わるのは「いまの選出」の数え直しだけなので、そこだけ毎回やる
  const sig = JSON.stringify([my.map(i => SD.my[i]), foe.map(i => SD.foe[i]),
    MK.foeAuto, cap, cup && cup.slug, SIMOPT.buffMode]);
  if (SDS.sig === sig && SDS.data) {
    const d = SDS.data;
    d.cur = d.statOf(SD.pick);
    return d;
  }
  // W[じぶん(myの並び)][あいて(foeの並び)] = 🛡0-0/1-1/2-2 の3通り中いくつ勝てるか
  const W = sdWinTable(my.map(i => SD.my[i]), foe.map(i => sdFoeMv(SD.foe[i])));
  const isM = k => isMega(SD.my[my[k]].key);
  const leadDbf = k => sdSelfDebuffSp(SD.my[my[k]]) ? 1 : 0;   // 初手の加点(自分デバフの強いSP持ち)
  // 1つの組み合わせを、パーティ診断と同じ語彙で数える
  const stat = idx => {
    const tier = [];   // あいて1匹ごとに「勝てる味方の数」(0=穴 / 1=1匹頼み / 2以上=2匹勝ち)
    let tot = 0;
    for (let j = 0; j < foe.length; j++) {
      let w = 0;
      for (const i of idx) { tot += W[i][j]; if (W[i][j] >= 2) w++; }
      tier.push(w);
    }
    return { idx, tier, tot,
      holes: tier.filter(t => t === 0).length,
      n1: tier.filter(t => t === 1).length,
      // 初手の安定度＝「最悪の対面がいちばんマシな1匹」がどれだけマシか(出し負けにくさ)
      worst: Math.max(...idx.map(i => Math.min(...W[i]))),
      sc: 0 };
  };
  const combos = [];
  for (let a = 0; a < my.length; a++)
    for (let b = a + 1; b < my.length; b++)
      for (let c = b + 1; c < my.length; c++) {
        const idx = [a, b, c];
        if (idx.filter(isM).length > 1) continue;   // メガ・ゲンシは1匹まで(ゲームのルール)
        const st = stat(idx);
        st.sc = -st.holes * 100 + st.tot;
        combos.push(st);
      }
  if (!combos.length) { SDS.sig = sig; SDS.data = null; return null; }
  // **見かたのちがう3つ**の「いちばん」を出す。
  // ⚠ 同じ組み合わせになったときに**別の組み合わせで埋めてはいけない**(実際に踏んだ)——
  // 「勝てる場面が多い」の札が付いているのに勝ち数が2番目、という**札と中身の食い違い**が起きる。
  // 重なったら**札をまとめて1行にする**(全部重なれば「どの見かたでもこの3匹」というはっきりした答えになる)
  const key = c => c.idx.join(',');
  const best = f => combos.slice().sort(f)[0];
  const picks = [
    { label: '穴が少ない', tip: 'あいての6匹のどれが来ても、勝てる1匹がいる組み合わせです',
      c: best((x, y) => y.sc - x.sc) },
    { label: '勝てる場面が多い', tip: 'シールドの枚数がどうであれ、勝てるマスがいちばん多い組み合わせです',
      c: best((x, y) => y.tot - x.tot || y.sc - x.sc) },
    { label: '出し負けにくい', tip: '最悪の対面がいちばんマシな1匹がいるので、初手で大きく崩れにくい組み合わせです',
      c: best((x, y) => y.worst - x.worst || y.sc - x.sc) },
  ];
  const byKey = new Map();
  for (const p of picks) {
    if (!p.c) continue;
    const k = key(p.c);
    const e = byKey.get(k) || { c: p.c, labels: [], tips: [] };
    e.labels.push(p.label); e.tips.push(p.tip);
    byKey.set(k, e);
  }
  const rows = [...byKey.values()].sort((x, y) => y.c.sc - x.c.sc).map(e => ({
    // 3つの見かたが同じ組み合わせを指したときは、札を並べずに一言でまとめる
    label: e.labels.length === picks.length ? 'どの見かたでもこれ' : e.labels.join('・'),
    tip: e.labels.length === picks.length
      ? '穴の少なさ・勝てる場面の多さ・出し負けにくさ、どの見かたでもこの3匹になりました'
      : e.tips.join(' ／ '),
    c: e.c, order: sdOrder(W, e.c.idx, leadDbf).map(k => my[k]) }));   // 枠番号へ戻す
  // 3つまでは**別の候補も並べる**(「こういうのもいいかもよ」なので、選べるほうがよい)。
  // 札は「もう一つの候補」＝中身と食い違わない言い方にする
  const seen = new Set(rows.map(r => key(r.c)));
  for (const c of combos.slice().sort((x, y) => y.sc - x.sc)) {
    if (rows.length >= 3) break;
    if (seen.has(key(c))) continue;
    seen.add(key(c));
    rows.push({ label: rows.length >= 2 ? 'さらにもう一つ' : 'もう一つの候補',
      tip: '次に穴が少ない組み合わせです。好みで選んでください',
      c, order: sdOrder(W, c.idx, leadDbf).map(k => my[k]) });
  }
  // 「いまの選出」を同じ物差しで数える(比べられるように・タップのたびにここだけ走る)
  const statOf = pick => {
    const ix = (pick || []).map(i => my.indexOf(i)).filter(k => k >= 0);
    return ix.length && ix.length === (pick || []).length ? stat(ix) : null;
  };
  SDS.sig = sig;
  // W(勝敗の表)と my も持たせる。相性表(sdGridHtml)が同じものを描くので、
  // **表の色と提案の数字は必ず同じ計算から出る**(食い違い禁止)
  SDS.data = { rows, my, foe, W, nFoe: foe.length, statOf, cur: statOf(SD.pick) };
  return SDS.data;
}
// あいて1匹＝1マスの帯(パーティ診断の穴チェックと同じ色・同じ語彙)
function sdTierBar(tier, foe, n) {
  return `<span class="sdbar">${tier.map((t, j) => {
    const g = ptTier(t, n);
    return `<i style="background:${ptTierColor(g)}" title="${ptName(SD.foe[foe[j]])}／${ptTierLabel(g, n)}"></i>`;
  }).join('')}</span>`;
}

// ---- 見せ合いの6枠(じぶん・あいて共通の作り。あいての3枠 buildGbFoeSlots と同じ流儀) ----
function buildSdSlots(side) {
  const box = document.querySelector('#sdwrap .sdslots[data-s="' + side + '"]');
  if (!box) return;
  const A = SD[side];
  // 2列×3行のカード(2026-09-06タダシさん指示)。タイプの色をカードの地に使う＝ゲームらしい見た目にする。
  // 番号(1〜6)は出さない——見せ合いの登録順に意味は無く(並び順は選出で決める)、場所を取るだけだった
  box.innerHTML = [0, 1, 2, 3, 4, 5].map(i => `<div class="pslot fslot sdslot" data-i="${i}">
    <i class="sdbar"></i>
    <div class="sdin">
      <div class="sdtop"><span class="sdty"></span>
        <span class="sdops">
          <button class="pshadow" aria-label="シャドウ" title="シャドウ（攻撃1.2倍・防御5/6）として計算する"><i class="shadowmark"></i></button>
          <button class="pstar" title="★登録リストから選ぶ（登録した個体値・わざで計算できます）">★</button>
          <button class="pclr" title="この枠を空にする">×</button></span></div>
      <div class="sdname">
        <div class="sugg"><input type="text" placeholder="ポケモン名" autocomplete="off"><div class="sugg-list"></div></div>
        <b class="sdcp"></b></div>
      <div class="popwin pstarwin" style="display:none"></div>
      <div class="fbody" style="display:none">
        <details class="sdmv"><summary class="mvsum"></summary>
          <select class="selFast" title="ノーマルアタック"></select>
          <select class="selC1" title="SPアタック1"></select>
          <select class="selC2" title="SPアタック2（2本目を開放していないなら「ー」）"></select>
        </details>
        <div class="gmlv"></div>
      </div>
    </div>
  </div>`).join('');
  box.querySelectorAll('.sdslot').forEach(el => {
    const i = +el.dataset.i;
    const inp = el.querySelector('input'), list = el.querySelector('.sugg-list');
    inp.addEventListener('focus', () => el.classList.add('editing'));
    inp.addEventListener('blur', () => el.classList.remove('editing'));
    inp.addEventListener('compositionend', () => {
      const v = toKata(inp.value);
      if (v !== inp.value) inp.value = v;
      inp.dispatchEvent(new Event('input'));
    });
    inp.addEventListener('input', e => {
      if (!e.isComposing) {
        const v = toKata(inp.value);
        if (v !== inp.value) inp.value = v;
      }
      const q = toKata(inp.value.trim());
      if (!q) { list.style.display = 'none'; return; }
      // メガはメガカップのときだけ(他のリーグでは使えない。あいての3枠と同じ基準)
      const hits = searchPk(q, k => !isMega(k) || !!(cup && cup.slug.startsWith('mega')));
      if (!hits.length) { list.style.display = 'none'; return; }
      // すでに6匹の中に入っているポケモンは**消さずにグレーで出して押せなくする**
      // (候補から丸ごと消すと「検索しても出てこない」＝壊れて見えるため)
      list.innerHTML = hits.map(k => suggRow(k, ngOf(k,
        sdDup(side, k, i) ? 'すでに入っています' : megaOver(A, k, i) ? MEGA_NG : ''))).join('');
      list.style.display = 'block';
      list.querySelectorAll('div[data-k]').forEach(d => d.onclick = () => {
        list.style.display = 'none';
        // ⚠ 候補(div)をタップしても入力欄のフォーカスが外れない端末がある(iPhone)。
        //   外れないと .editing(入力中は欄を2列ぶんに広げる)が残り、確定後も欄が拡大したままになる
        //   (2026-09-10タダシさん報告)。選んだら必ず入力を終える
        inp.blur(); el.classList.remove('editing');
        inp.value = D.pokemon[d.dataset.k].n;   // 描き直しを待たずに、入力欄の文字も選んだ名前にそろえる
        A[i] = sdNew(d.dataset.k, false);
        sdChanged();
      });
    });
    document.addEventListener('click', e => { if (!el.contains(e.target)) list.style.display = 'none'; });
    el.querySelector('.pshadow').onclick = () => {
      if (!A[i]) return;
      A[i].shadow = !A[i].shadow;
      sdChanged();
    };
    el.querySelector('.pclr').onclick = () => {
      A[i] = null;
      if (side === 'my') SD.pick = SD.pick.filter(x => x !== i);   // 選出から外す
      sdChanged();
    };
    const star = el.querySelector('.pstar');
    if (star) star.onclick = () => {
      const win = el.querySelector('.pstarwin');
      const open = win.style.display === 'none';
      const saved = loadMyPk(side);   // じぶんの6匹=じぶん用・あいての6匹=あいて用のリスト
      win.innerHTML = saved.length
        ? `<div class="popttl">★登録リスト(${side === 'foe' ? 'あいて' : 'じぶん'})から選ぶ</div>` + saved.map((m, k) => {
            const p = D.pokemon[m.key];
            if (!p) return '';
            const iv = m.ivMode === 'manual' && Array.isArray(m.mIvs) ? `<i>${m.mIvs.join('/')} PL${m.mLevel}</i>` : '<i>理想個体値</i>';
            // 同じポケモンは6匹に2匹入れられない／メガ・ゲンシは1匹まで
            const ng = ngOf(m.key, sdDup(side, m.key, i) ? 'すでに入っています' : megaOver(A, m.key, i) ? MEGA_NG : '');
            return `<div class="mypkrow${ng ? ' dup' : ''}"${ng ? '' : ` data-k="${k}"`}>` +
              `<span>${m.shadow ? SHADOWMK : ''}${p.n}${iv}</span>${ng ? `<i class="dupn">${ng}</i>` : ''}</div>`;
          }).join('')
        : `<div class="mypkempty">まだ登録がありません。1対1シミュの${side === 'foe' ? '右(あいて)' : '左(じぶん)'}でポケモンを選び「★登録」を押すとここに追加されます</div>`;
      win.querySelectorAll('.mypkrow[data-k]').forEach(row => row.onclick = () => {
        const src = loadMyPk(side)[+row.dataset.k];
        const d = mockDefaultMoves(src.key, !!src.shadow);
        // ★登録の個体はわざも登録されていることがある。無い欄だけ環境の定番構成で埋める
        A[i] = { ...src, fast: src.fast || d.fast, c1: src.c1 || d.c1, c2: src.c2 || d.c2 };
        win.style.display = 'none';
        sdChanged();
      });
      win.style.display = open ? 'block' : 'none';
      star.setAttribute('aria-pressed', open);
    };
    el.querySelectorAll('select').forEach(sel => sel.onchange = () => {
      const m = A[i];
      if (!m) return;
      const isF = sel.classList.contains('selFast');
      if (sel.value === CUST_PICK) {   // ＋ 自由設定(性能を自分で決めたわざ)
        const prev = isF ? m.fast : sel.classList.contains('selC1') ? m.c1 : m.c2;
        pickCustom(sel, isF, prev, id => {
          if (isF) m.fast = id; else if (sel.classList.contains('selC1')) m.c1 = id; else m.c2 = id;
          sdChanged();
        });
        return;
      }
      if (isF) m.fast = sel.value;
      else if (sel.classList.contains('selC1')) m.c1 = sel.value;
      else m.c2 = sel.value;
      if (m.c2 && m.c2 === m.c1) m.c2 = '';   // 同じわざを2本持っても意味がない
      sdChanged();
    });
  });
}
// 6枠の中身が変わったとき: 保存して選出を作り直し、バトルを仕切り直す
function sdChanged() { saveSd(); SD.foeSig = null; run(); }
// 枠の表示(名前・わざの選択肢・実数値)を今の設定に合わせる
function syncSdSlots() {
  ['my', 'foe'].forEach(side => {
    const A = SD[side];
    document.querySelectorAll('#sdwrap .sdslots[data-s="' + side + '"] .sdslot').forEach(el => {
      const i = +el.dataset.i;
      // データから消えたポケモンが枠に残っていても、画面ごと落とさずに枠を空にする
      if (A[i] && !D.pokemon[A[i].key]) { A[i] = null; saveSd(); }
      const m = A[i];
      const fb = el.querySelector('.fbody');
      const ty = el.querySelector('.sdty');
      el.querySelector('.pshadow').setAttribute('aria-pressed', !!(m && m.shadow));
      const inp = el.querySelector('input');
      inp.value = m ? (D.pokemon[m.key] ? D.pokemon[m.key].n : '') : '';
      // 長い名前は字を小さくする(CSS側)。10文字以上は同じ大きさでよいので、そこで頭打ちにする
      inp.dataset.len = Math.min(inp.value.length, 10);
      const pk = side === 'my' ? SD.pick.indexOf(i) : -1;
      el.classList.toggle('picked', pk >= 0);
      el.classList.toggle('filled', !!m);
      el.dataset.no = pk >= 0 ? String(pk + 1) : '';
      if (!m) {
        fb.style.display = 'none';
        ty.innerHTML = '';
        el.querySelector('.sdcp').innerHTML = '';
        el.style.removeProperty('--tc1'); el.style.removeProperty('--tc2');
        return;
      }
      // タイプの色は**上のラインだけ**に使う(2026-09-06タダシさん指示。
      // 地まで染めると6匹がばらばらに見えるので、フレームの色は6匹とも同じにする)
      ty.innerHTML = typeIcons(D.pokemon[m.key], 14);
      const tys = D.pokemon[m.key].ty.map(t => D.typeJa[t]);
      const c1 = typeColorOf(tys[0]), c2 = typeColorOf(tys[1] || tys[0]) || c1;
      if (c1) { el.style.setProperty('--tc1', c1.top); el.style.setProperty('--tc2', (c2 || c1).bot); }
      fb.style.display = 'block';
      const { fasts, chargeds } = movePool(m.key);
      // ⚠「おぼえるわざ」に無いだけで巻き戻してはいけない。直すのは「データから消えたわざ」だけ
      if (!D.moves[m.fast]) { m.fast = fasts[0] || ''; saveSd(); }
      const opts = (l, sel) => mvOptions(l, l === fasts, sel);
      el.querySelector('.selFast').innerHTML = opts(fasts, m.fast);
      el.querySelector('.selC1').innerHTML = chargeds.length ? opts(chargeds, m.c1) : '';
      el.querySelector('.selC2').innerHTML = chargeds.length
        ? `<option value=""${!m.c2 ? ' selected' : ''}>ー</option>` + opts(chargeds, m.c2) : '';
      el.querySelector('.selC1').style.display = chargeds.length ? '' : 'none';
      el.querySelector('.selC2').style.display = chargeds.length ? '' : 'none';
      // 畳んでいても何を選んでいるか分かるように、見出しにわざ名を出す
      const mvn = id => (D.moves[id] && D.moves[id].n) || '';
      const cs = [m.c1, m.c2].filter(Boolean).map(mvn).join('・');
      el.querySelector('.mvsum').innerHTML =
        `<span class="mvf"><i>わざ</i>${mvn(m.fast)}</span>` +
        `<span class="mvc">${cs || 'ー'}</span>`;
      const base = ptBase(m);
      const st = PvpEngine.buildStats(D, base);
      const f1 = v => (Math.round(v * 10) / 10).toFixed(1);
      // 自動調整の文は長く、名前の行に入れると入力欄が潰れるので、名前の行の下に出す
      const tag = overCapTag(base), adj = tag.includes('pladj');
      el.querySelector('.sdcp').innerHTML =
        `<span title="PL${st.plUsed}／攻${f1(st.atk)}・防${f1(st.def)}・HP${st.hp}"><i>CP</i>${st.cp}</span>` +
        (adj ? '' : tag);
      const gm = el.querySelector('.gmlv');
      gm.innerHTML = (adj ? `<div class="sdadj">${tag}</div>` : '') + (hasPlus(m.key) ? mlvSegHtml(megaLvOf(m)) : '');
      gm.querySelectorAll('.mlvseg button').forEach(b => b.onclick = () => {
        m.megaLv = +b.dataset.lv; sdChanged();
      });
    });
  });
}
// ---- 選出パネル ----
// **主役は相性表**(2026-09-06タダシさん指示で全面刷新)。
// 実際の見せ合いで人がやるのは「相手の6匹を見て、じぶんの誰が刺さるかを考える」ことなのに、
// 旧版は名前のチップが3ブロック並ぶだけで、**肝心の相性がどこにも出ていなかった**
// (タダシさん評「この状態では使おうとは思わない」)。
// いまは **じぶん6匹×あいて6匹の勝ち負けのマス目**を画面の中心に置き、
// **その行を押すことがそのまま選出**になる(押した順が①②③の並び順)。
// 表のいちばん下に「選んだ3匹で、その相手に勝てる味方の数」を出すので、
// **どの相手が穴なのかが縦に見える**(パーティ診断の穴チェックと同じ色・同じ語彙)
// 名前を1文字ずつ縦に積む。**CSSの writing-mode は実機のiPhoneで効かなかった**ので、
// 縦書きは文字ごとの要素で作る(長音符・波線だけ寝かせて縦書きらしく見せる)
const V_ROT = new Set(['ー', '−', '-', '―', '〜', '～', '(', ')', '（', '）']);
const vName = n => [...n].map(c => `<i${V_ROT.has(c) ? ' class="r"' : ''}>${c}</i>`).join('');
// 6対6の相性を1つの数字にする。**選出の前**に「この6匹どうしなら、どちらが有利か」を掴むためのもの。
// じぶん6匹×あいて6匹×シールド3通り＝108通りの対面のうち、じぶんが勝てる割合(50%で互角)
const sdIndex = (W, nMy, nFoe) => {
  let tot = 0;
  for (let i = 0; i < nMy; i++) for (let j = 0; j < nFoe; j++) tot += W[i][j];
  return Math.round(tot / (nMy * nFoe * 3) * 100);
};
const sdIxLabel = p => p >= 62 ? { t: 'じぶんが有利', c: 'good' }
  : p >= 54 ? { t: 'やや有利', c: 'good' }
  : p > 46 ? { t: 'ほぼ互角', c: 'even' }
  : p > 38 ? { t: 'やや不利', c: 'bad' }
  : { t: 'あいてが有利', c: 'bad' };
const PROB_LABEL = { none: '不発', avg: '期待値', always: '必ず発動' };
const SD_MK = ['✕', '△', '◯', '◎'];   // 🛡3通り中の勝ち数 0/1/2/3
const SD_MKN = ['負け', '惜しい', '勝ち', '完勝'];
const SD_MKT = ['シールドの枚数がどれでも負けます', '3通りのうち1通りだけ勝てます（惜しい）',
  '3通りのうち2通りで勝てます', 'シールドの枚数がどれでも勝てます'];
function sdPickHtml() {
  const my = sdList('my'), foe = sdList('foe');
  if (my.length < 3 || foe.length < 3)
    return '<div class="mtnote">じぶんとあいてに<b>3匹以上</b>ずつ入れてください（6匹ずつがこのルールの本来の形です）</div>';
  const done = SD.pick.length === 3;
  // ⚠ 開幕交代のボタンは廃止(2026-09-07タダシさん指示)。HUDの下の⇄交代ボタンでいつでも交代できるので、
  //    開幕だけの専用ボタンは要らない。**あいて(AI)の開幕交代はそのまま**
  const tail = (SD.pick.length ? '<button class="sdbtn sdreset" title="選出をぜんぶ外してもう一度選び直します">選び直す</button>' : '')
    + `<button class="sdbtn sdopt" aria-expanded="false" title="「ねっとう」「かみくだく」など、決まった確率で能力が上下するわざの計算方法を選びます"><i class="gear">⚙</i>能力変化わざ<em>${PROB_LABEL[SIMOPT.buffMode]}</em></button>`;
  return `<div class="sdpickbox">
    ${sdGridHtml()}
    ${tail ? `<div class="sdrow sdlead">${tail}</div>` : ''}
  </div>`;
}
// 相性表。**選出のUIそのもの**なので、行がボタンになっている
function sdGridHtml() {
  const d = sdSuggest();
  if (!d) return '';
  const { my, foe, W, nFoe, cur } = d;
  const n = 3, NO = ['1', '2', '3'];
  const done = SD.pick.length === 3;
  // あいての見出しは**縦書き**。1マス40px前後しか取れないので、横書きだと名前が入らない
  const head = foe.map(i => {
    const m = SD.foe[i];
    const nm = ptName(m), sh = nm.startsWith('シャドウ');
    return `<th class="sdfh" title="${nm}">` +
      `<span class="nm" data-len="${(sh ? nm.length - 4 : nm.length)}">${sh ? SHADOWMK : ''}${vName(sh ? nm.slice(4) : nm)}</span>` +
      `<span class="ic">${typeIcons(D.pokemon[m.key], 12)}</span></th>`;
  }).join('');
  const rows = my.map((i, k) => {
    const m = SD.my[i], p = SD.pick.indexOf(i);
    const cells = foe.map((fi, j) => {
      const w = W[k][j];
      return `<td class="sdw w${w}" title="${ptName(m)} 対 ${ptName(SD.foe[fi])}／${SD_MKN[w]}（${SD_MKT[w]}）">${SD_MK[w]}</td>`;
    }).join('');
    const tip = p >= 0 ? `${p + 1}番目に出します（もう一度押すと外れます）`
      : done ? '3匹そろっています（どれかを外すと選び直せます）' : '押すと選出に入ります';
    return `<tr class="sdmr${p >= 0 ? ' on' : ''}${done && p < 0 ? ' dim' : ''}" data-i="${i}" title="${tip}"` +
      ` role="button" tabindex="0" aria-pressed="${p >= 0}">` +
      `<th class="sdmh"><span class="in"><i class="no">${p >= 0 ? NO[p] : ''}</i>` +
      `${typeIcons(D.pokemon[m.key], 12)}<b>${shMark(ptName(m))}</b></span></th>${cells}</tr>`;
  }).join('');
  // いちばん下の行＝選んだ3匹で、その相手に勝てる味方の数(列がそろうので穴が縦に見える)
  const foot = cur
    ? `<tr class="sdft"><th class="sdmh sdfl" title="選んだ3匹のうち、その相手に勝てる味方が何匹いるか。0＝穴（3匹とも勝てない）"><span class="in"><b>勝てる数</b></span></th>${cur.tier.map((t, j) => {
        const g = ptTier(t, n);
        return `<td class="sdt ${g}" title="${ptName(SD.foe[foe[j]])}／${ptTierLabel(g, n)}（${ptTierDesc(g, n)}）">${t}</td>`;
      }).join('')}</tr>`
    : `<tr class="sdft"><th class="sdftn" colspan="${nFoe + 1}">3匹選ぶと、ここに<b>勝てる味方の数</b>が出ます</th></tr>`;
  // 表の左上のあき地に「6対6の相性」を出す(選出の前に、この6匹どうしの相性を掴むための数字)
  const ix = sdIndex(W, my.length, nFoe), ixl = sdIxLabel(ix);
  const ixHtml = `<div class="sdix ${ixl.c}" title="じぶんの${my.length}匹とあいての${nFoe}匹が、シールド0-0／1-1／2-2の3通りで戦った${my.length * nFoe * 3}通りのうち、じぶんが勝った数の割合です。50%で互角。選出を決める前の「この6匹どうしの相性」を表します">` +
    `<i>6対6の相性</i><b>${ix}<small>%</small></b><em>${ixl.t}</em>` +
    `</div><span class="sdixyou">↓ じぶんの${my.length}匹</span>`;   // 「↓ じぶんの6匹」は枠の外(2026-09-16タダシさん指示)
  // 「穴◯／1匹頼み◯／2匹勝ち◯」の要約は出さない(2026-09-06タダシさん指示)——
  // 表のいちばん下の行を見れば分かるので、同じことを文章で繰り返さない
  return `<div class="sdgrid">
    <div class="sdglbl"><span class="sdgeb">6匹の中から3匹と並び順を決める</span><span class="sdgrow"><span class="sdgt">3匹選出</span><span class="sdgtag">相性表</span></span><span class="sdgul"></span><small class="expl">行を押すと選出（押した順が並び順・①が初手）。じぶんの${my.length}匹が、あいての${nFoe}匹それぞれにどれだけ勝てるかを、シールド0-0／1-1／2-2の3通りで戦わせた結果です</small></div>
    <div class="sdgwrap"><table class="sdtbl">
      <thead><tr class="sdhh"><th class="sdch" rowspan="2">${ixHtml}</th>
      <th class="sdfg" colspan="${nFoe}" title="見せ合いでは、あいてが選んだ3匹も、わざの構成も見えません">あいての${nFoe}匹 <i>この中から3匹が来ます<span class="expl">・わざは見えません</span></i></th></tr>
      <tr>${head}</tr></thead>
      <tbody>${rows}</tbody><tfoot>${foot}</tfoot></table></div>
    <div class="sdleg expl">${SD_MK.map((mk, w) => `<span class="w${w}"><i>${mk}</i>${SD_MKN[w]}</span>`).join('')}
      <small>🛡0-0／1-1／2-2 の3通りで戦った結果です</small></div>
  </div>`;
}
// 選出の提案。**あくまで「こういうのもいいかもよ」**なので、既定で開いてはいるが押せば閉じる
function sdSuggHtml() {
  const d = sdSuggest();
  if (!d || !d.rows.length) return '';
  const n = 3;
  // 「いまの選出」の数字は相性表のいちばん下と要約に出ているので、ここには出さない(二重表示をしない)
  // いま選んでいる3匹と同じ候補には印を付ける(同じものが2つ並んで見えるのを防ぐ)
  const same = r => d.cur && r.order.length === SD.pick.length &&
    r.order.every((k, j) => SD.pick[j] === k);
  // 候補の行は「帯 ＋ 3匹を1行3列」だけにする(2026-09-06タダシさん指示)。
  // 札(どの見かたでもこれ)と数字(穴1／1匹頼み1…)は消し、シャドウはマークで表す(恒久ルール)。
  // タイプアイコンも出さない——3列に収めると名前が切れるので、**名前を優先**する
  const rows = d.rows.map((r, i) => `<button class="sdsg${same(r) ? ' on' : ''}" data-i="${i}" ` +
    `title="${r.label}／${r.tip}（穴${r.c.holes}・1匹頼み${r.c.n1}・2匹勝ち${d.nFoe - r.c.holes - r.c.n1}）">
      <span class="sdsgh">${sdTierBar(r.c.tier, d.foe, n)}${same(r) ? '<i class="sdsgnow">いまこれ</i>' : ''}</span>
      <span class="sdsgp">${r.order.map((k, j) =>
        `<span class="sdchip"><i class="no">${j + 1}</i><b>${shMark(ptName(SD.my[k]))}</b></span>`).join('')}</span>
    </button>`).join('');
  return `<div class="sdrow sdsug">
    <div class="sdlbl"><button class="sdsugtab" aria-expanded="${SD.sug}">🔧 こんな選び方もあります</button>
      ${SD.sug ? '<small>あいての6匹すべてへの相性で選んだ候補です。<b>正解はありません</b>ので、好みで選んでください<span class="expl">（押すとその3匹が入ります）</span></small>' : ''}</div>
    ${SD.sug ? '<div class="sdsgs">' + rows + '</div>' : ''}
  </div>`;
}
function bindSdPick(box) {
  box.querySelectorAll('tr.sdmr').forEach(b => {
    b.onkeydown = e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault(); b.click();
    };
    b.onclick = () => {
      const i = +b.dataset.i;
      if (SD.pick.includes(i)) SD.pick = SD.pick.filter(x => x !== i);
      else if (SD.pick.length < 3) SD.pick = SD.pick.concat(i);
      else return;
      if (SD.pick.length === 3) SD.edit = false;   // そろったら6匹の入力は畳んで、バトルを見せる
      saveSd(); run();
    };
  });
  const tab = box.querySelector('.sdsugtab');
  if (tab) tab.onclick = () => { SD.sug = !SD.sug; saveSd(); run(); };
  box.querySelectorAll('.sdsg').forEach(b => b.onclick = () => {
    const d = sdSuggest();
    const r = d && d.rows[+b.dataset.i];
    if (!r) return;
    SD.pick = r.order.slice();   // 提案の並び順のまま入れる(提案の数字と結果を食い違わせない)
    SD.edit = false;
    saveSd(); run();
  });
  const rs = box.querySelector('.sdreset');
  if (rs) rs.onclick = () => { SD.pick = []; saveSd(); run(); };
  const ob = box.querySelector('.sdopt'), ow = document.getElementById('sdoptwin');
  if (ob && ow) ob.onclick = () => {
    const open = ow.style.display === 'none';
    ow.style.display = open ? 'block' : 'none';
    ob.setAttribute('aria-expanded', open);
  };
  const pl = box.querySelector('.plead');
  if (pl) pl.onclick = () => { MK.leadSwap = !MK.leadSwap; run(); };
}
// 見せ合いの画面(ルールの切替・6枠・選出パネル)を今の設定に合わせる
function renderSd() {
  const wrap = document.getElementById('sdwrap'), three = document.getElementById('mk3');
  if (!wrap || !three) return;
  document.querySelectorAll('#sdrule button').forEach(b =>
    b.setAttribute('aria-pressed', (b.dataset.v === '1') === SD.on));
  wrap.style.display = SD.on ? '' : 'none';
  three.style.display = SD.on ? 'none' : '';
  // ⚠ 早期リターンの前に置く。ここを通さないと、ふつう(3対3)に戻したときに
  //    能力変化わざの設定が #sdwrap(display:none) の中に取り残されて画面から消える(実際に踏んだ)
  sdMoveGopt();
  // 見せ合いをやめたら、あいての名前の伏せ字も必ず外す(バトルが組めていない間に残らないように)
  if (!SD.on) document.querySelectorAll('.sdmask').forEach(n => n.classList.remove('sdmask'));
  if (!SD.on) return;
  sdDedupe();   // 共有リンク・古い保存に重複が混じっていたら、あとの枠を空にする
  // 枠から消えたポケモンを選出に残さない
  SD.pick = SD.pick.filter(i => SD.my[i]);
  syncSdSlots();
  renderSdSave();
  const ent = wrap.querySelector('.sdentry');
  if (ent) ent.open = SD.edit;
  const box = wrap.querySelector('.sdpick'), sug = wrap.querySelector('.sdsugbox');
  if (box) box.innerHTML = sdPickHtml();
  if (sug) sug.innerHTML = sdList('my').length >= 3 && sdList('foe').length >= 3 ? sdSuggHtml() : '';
  bindSdPick(wrap);
  sdMoveGopt();
}
// 能力変化わざの設定(#gopt)の置き場所。見せ合いでは「⚙ 能力変化わざ」ボタンのウィンドウの中、
// ふつうの3対3では従来どおり枠の下・バトルの上に置く
function sdMoveGopt() {
  if (mode !== 'mock') return;
  const gopt = document.getElementById('gopt'), win = document.getElementById('sdoptwin');
  if (!gopt || !win) return;
  if (SD.on) {
    if (gopt.parentElement !== win) win.appendChild(gopt);
  } else {
    win.style.display = 'none';
    const anchor = document.querySelector('#mock .gbbody');
    if (anchor && gopt.nextElementSibling !== anchor) anchor.parentElement.insertBefore(gopt, anchor);
  }
}
// 6匹を環境から自動で組む(「🎲 おまかせ3匹」を2回まわして重複を除く)。
// じぶん側にも置いてある(はじめて使う人が、登録の前に中身をためせるように)
function sdAutoFill(side) {
  side = side || 'foe';
  if (GBAUTO.busy) return;
  const btn = document.querySelector('#sdwrap .' + (side === 'my' ? 'sdrandmy' : 'sdrand'));
  const say = t => { if (btn) btn.textContent = t; };
  GBAUTO.busy = true;
  if (btn) btn.disabled = true;
  say('組み立て中…');
  gbAutoPrepare(ok => {
    GBAUTO.busy = false;
    if (btn) btn.disabled = false;
    const out = [], used = new Set();
    for (let t = 0; ok && t < 12 && out.length < 6; t++) {
      const three = gbAutoPick();
      if (!three) break;
      three.forEach(m => {   // 同じポケモンは2匹入れない(判定は図鑑番号)／メガ・ゲンシは1匹まで
        const dx = sdDex(m.k);
        if (dx == null || used.has(dx) || out.length >= 6) return;
        if (isMega(m.k) && out.some(x => isMega(x.k))) return;
        used.add(dx); out.push(m);
      });
    }
    if (!out.length) {   // 環境リストが足りないカップ。黙って何も起きないと壊れて見える
      say('環境の顔ぶれが足りません');
      setTimeout(() => say(SD_AUTO_LABEL), 2000);
      return;
    }
    say(SD_AUTO_LABEL);
    for (let i = 0; i < 6; i++) SD[side][i] = out[i] ? sdNew(out[i].k, !!out[i].s) : null;
    if (side === 'my') SD.pick = [];   // 顔ぶれが変わったので選出はいったん外す
    sdChanged();
  }, (a, b) => say(`組み立て中 ${Math.round(a / b * 100)}%`));
}
const SD_AUTO_LABEL = '🎲 おまかせ6匹';

// ---- 6匹まるごとの保存と呼び出し(2026-09-11・公開前の作業B2) ----
// ★登録は1匹ずつなので、大会などで何度も当たる6匹の顔ぶれを、わざ構成ごと名前を付けて取っておく。
// じぶん側・あいて側で別々の一覧を持つ。保存先は gbl_ で始まるので「データの引っ越し」にも自動で含まれる
const SDT_KEY = 'gbl_sd_teams', SDT_MAX = 30;
const SDT = { list: [], open: { my: false, foe: false }, del: null, msg: { my: '', foe: '' } };
try { const v = JSON.parse(localStorage.getItem(SDT_KEY));
  if (Array.isArray(v)) SDT.list = v.filter(e => e && (e.side === 'my' || e.side === 'foe') && Array.isArray(e.mons)); } catch (e) {}
const saveSdt = () => { try { localStorage.setItem(SDT_KEY, JSON.stringify(SDT.list)); } catch (e) {} };
const escH = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 1匹ぶんを枠へ戻す。データから消えたポケモン・戦えないポケモンは空に、消えたわざは定番構成で埋める
function sdtRestore(m) {
  if (!m || !D.pokemon[m.key] || !canFight(m.key)) return null;
  const o = JSON.parse(JSON.stringify(m)), d = mockDefaultMoves(o.key, !!o.shadow);
  ['fast', 'c1', 'c2'].forEach(f => { if (o[f] && !D.moves[o[f]]) o[f] = d[f] || null; });
  return o;
}
function sdtFlash(side, t) {
  SDT.msg[side] = t; renderSdSave();
  setTimeout(() => { if (SDT.msg[side] === t) { SDT.msg[side] = ''; renderSdSave(); } }, 2600);
}
function renderSdSave() {
  document.querySelectorAll('#sdwrap .sdsave').forEach(box => {
    const side = box.dataset.s, mine = SDT.list.filter(e => e.side === side);
    const open = SDT.open[side], has = SD[side].some(Boolean);
    const d = new Date();
    const ph = `${blLgName(cap)} ${d.getMonth() + 1}/${d.getDate()}`;
    const rows = mine.map(e => {
      const nms = e.mons.filter(Boolean).map(m => D.pokemon[m.key] ? (m.shadow ? SHADOWMK : '') + D.pokemon[m.key].n : '？').join('・');
      const arm = SDT.del === e.id;
      return `<div class="sdsvrow"><span class="nm"><b>${escH(e.name)}<i>${blLgName(e.cap)}</i></b><small>${nms}</small></span>
        <button class="sdsvld" data-id="${e.id}" title="この6匹をわざ構成ごと枠に入れます(いまの6匹は置き換わります)">入れる</button>
        <button class="sdsvdl${arm ? ' arm' : ''}" data-id="${e.id}" title="この保存を消します">${arm ? '削除する?' : '×'}</button></div>`;
    }).join('');
    box.innerHTML = `<button class="sdsvtab" aria-expanded="${open}" title="${side === 'my' ? 'じぶん' : 'あいて'}の6匹を、わざ構成ごと名前を付けて保存・呼び出しできます">📋 保存した6匹${mine.length ? ` <b>${mine.length}</b>` : ''}</button>` +
      (open ? `<div class="sdsvbody">
        <div class="sdsvsave"><input type="text" maxlength="24" placeholder="${escH(ph)}" aria-label="保存する名前">
          <button class="ptswbtn sdsvadd"${has ? '' : ' disabled'} title="いま枠に入っている6匹を、わざ構成ごと保存します">いまの6匹を保存</button></div>
        ${rows || '<div class="sdsvempty">まだ保存がありません。6匹を入れて「いまの6匹を保存」を押すと、ここに並びます</div>'}
      </div>` : '') +
      (SDT.msg[side] ? `<div class="sdsvmsg">${escH(SDT.msg[side])}</div>` : '');
    box.querySelector('.sdsvtab').onclick = () => { SDT.open[side] = !open; SDT.del = null; renderSdSave(); };
    const add = box.querySelector('.sdsvadd');
    if (add) add.onclick = () => {
      if (mine.length >= SDT_MAX) { sdtFlash(side, `保存は${SDT_MAX}件までです。いらないものを消してから保存してください`); return; }
      const inp = box.querySelector('.sdsvsave input');
      const name = (inp.value || '').trim() || ph;
      SDT.list.unshift({ id: Date.now(), side, cap, name, t: Date.now(), mons: JSON.parse(JSON.stringify(SD[side])) });
      saveSdt(); sdtFlash(side, `「${name}」を保存しました`);
    };
    box.querySelectorAll('.sdsvld').forEach(b => b.onclick = () => {
      const e = SDT.list.find(x => x.id === +b.dataset.id);
      if (!e) return;
      for (let i = 0; i < 6; i++) SD[side][i] = sdtRestore(e.mons[i]);
      if (side === 'my') SD.pick = [];   // 顔ぶれが変わったので選出はいったん外す
      SDT.del = null; SDT.open[side] = false;
      SDT.msg[side] = `「${e.name}」を入れました`;
      setTimeout(() => { if (SDT.msg[side] === `「${e.name}」を入れました`) { SDT.msg[side] = ''; renderSdSave(); } }, 2600);
      sdChanged();
    });
    box.querySelectorAll('.sdsvdl').forEach(b => b.onclick = () => {
      const id = +b.dataset.id;
      if (SDT.del === id) { SDT.list = SDT.list.filter(x => x.id !== id); SDT.del = null; saveSdt(); }
      else SDT.del = id;
      renderSdSave();
    });
  });
}

// ---- 決断のキーと選択肢 ----
// キーは「対面:側:種別:連番:待った発数」(側 0=じぶん 1=あいて)。ロケット団(4要素)と形式が
// 違うので、同じ rb= コーデックで共有しても混ざらない
const gbKey = (li, side, kind, seq, w) => `${li}:${side}:${kind}:${seq}:${w || 0}`;
// ---- タイムラインの並び順(2026-09-02タダシさん指示「同じバグが起こらないように徹底した仕組みに」) ----
// 同じターン(gt)の中で何を先に出すかを**1か所で決める**。押し込む順を間違えても
// sortTimeline() が必ずこの順に直すので、行と演出の順番が食い違うバグが起きない。
//   きっかけ: 開幕交代のチップがVSカードの**上**に出ていた
//   (演出は「VS→交代」の順に出るのに、行だけ「交代→VS」だった)
// 2026-09-04タダシさん報告で2段目の仕組みを追加: 「○○をたおした！」(対面nの最後)より先に次の対面のVSカードが
// 出ていた。KOと次の対面の頭は**同じ通しターン**になるので、種別の順(VS=0が先)だけでは前後が逆になる。
// そこで**対面の番号(li)を gt の次のキー**にした。対面nの行・チップ・KOは、同じターンでも必ず対面n+1より前に並ぶ。
// li は各レンダラーの対面ループが押し込んだ要素にまとめて付ける(押し込む側が付け忘れても tagLeg が付ける)
const IT = {
  vs: 0,     // 対面の頭のVSカード(場に出た)
  lead: 1,   // 開幕交代のチップ
  hit: 2,    // 開幕交代・手動交代で入る「打ちかけの1発」
  ev: 3,     // ターンごとの出来事・決断のチップ・KO・次に出すチップ
};
// gt(通しターン) → 種別の順 → 押し込んだ順(同点は元の順のまま)で並べ直す
function sortTimeline(items) {
  items.forEach((x, i) => { x._i = i; });
  // ⚠ `a.o || IT.ev` と書くと **0(=VSカード)が falsy で潰れる**ので必ず ?? を使う
  // gt → 対面(li・無いものは最後) → 種別 → 押し込んだ順
  items.sort((a, b) => a.gt - b.gt || (a.li ?? Infinity) - (b.li ?? Infinity) || (a.o ?? IT.ev) - (b.o ?? IT.ev) || a._i - b._i);
  checkTimeline(items);
  return items;
}
// 対面ループが押し込んだ要素(i0番目以降)にその対面の番号を付ける
function tagLeg(items, i0, li) { for (let k = i0; k < items.length; k++) if (items[k].li == null) items[k].li = li; }
// 並びの自己点検(バトルの順番はシビアなので、崩れていたらコンソールに出して気づけるようにする):
//   KOバナー(.fko)のあとに来る最初のVSカード(.flg)は、必ず同じ対面より後ろの対面のもの
function checkTimeline(items) {
  let lastKo = null;
  for (const x of items) {
    if (x.html.indexOf('class="fko') >= 0) lastKo = x;
    else if (lastKo && x.html.indexOf('class="flg"') >= 0) {
      if (x.li != null && lastKo.li != null && x.li <= lastKo.li)
        console.warn('タイムラインの順番が崩れています(KOより前に次のVS)', lastKo, x);
      lastKo = null;
    }
  }
}
// わざ名→わざ本体(自分デバフわざの判定に使う。名前は一意)
let MOVE_BY_NAME = null;
function gbMoveByName(name) {
  if (!MOVE_BY_NAME) {
    MOVE_BY_NAME = {};
    for (const id in D.moves) MOVE_BY_NAME[D.moves[id].n] = D.moves[id];
  }
  return MOVE_BY_NAME[name];
}
// 確定で自分の能力が下がるわざ(溜め打ちの対象と同じ判定)
const gbSelfDebuff = mv => !!(mv && mv.bf && mv.bt !== 'opponent' && (mv.bc == null || mv.bc >= 1) && (mv.bf[0] < 0 || mv.bf[1] < 0));
// ---- ユーザーの「まだ出ていないポケモン」の裏読み(2026-08-18タダシさん指示) ----
// **知識ではなく予測**。実際の控えは絶対に見ず、環境リストと「見えている情報」だけで組み立てる
// (見てしまうと恒久ルール「AIは未登場のポケモンを知らない」に違反する)。材料は3つ:
//  ①**採用率**(環境リストの順位。上位ほど組まれやすい)
//  ②**相性の補完**(見えているポケモンに刺さるタイプを受けられるか＝一緒に組まれやすい)
//  ③**並びの型**(ABB/ABA。見えている裏のポケモンと役割が似たものが残っていそう
//    → CLAUDE.md「GBLのパーティ構成の考え方」)
// 断定はせず**確率の重み**として持ち、使いどころは**優先度をいちばん低く**する(タダシさん指示)。
const GB_PRED_TOP = 40;   // 予測に使う環境上位の数
const GB_PRED_N = 5;      // 予測として残す候補の数
const gbMetaPool = () => cup ? (cup.list || []) : ((window.META_LISTS || {})[String(cap)] || []);
// そのポケモンに「刺さるタイプ」「受けられるタイプ」(タイプ相性表から。1匹1回だけ計算)
const GBTP = new Map();
function gbTypeProf(key) {
  const ck = key;
  if (!GBTP.has(ck)) {
    const ty = D.pokemon[key].ty, weak = new Set(), res = new Set();
    for (const t of D.types) {
      const e = PvpEngine.effectiveness(D, t, ty);
      if (e > 1.05) weak.add(t); else if (e < 0.95) res.add(t);
    }
    GBTP.set(ck, { weak, res, ty });
  }
  return GBTP.get(ck);
}
// 場面から作るコイントス。読み合いにならない場面(両者が同時に倒れたときの出し直し)で使う。
// **同じ場面なら必ず同じ結果**になるので、決断を選び直して計算し直しても結果がぶれない
// (毎回ランダムにすると、別の場面を選び直すたびにここの結果まで変わって混乱する)
function gbCoin(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0);
}

// 1対面ぶんのシミュ結果から、決断が要る場面を両側ぶん時系列に並べる。
// 中身はロケット団の rbPoints と同じ考え方を側ごとに繰り返す＋GBL特有の交代質問:
//  - 対面の頭: 相手の新しいポケモンが出てきたら「交代する？」(クールタイム中・控えなしは出さない)
//  - 自分の能力が下がるSPを撃った直後: 「交代する？」(溜め打ち→2連射して交代、の再現)
// 「相手の新しいポケモンを見てから交代を決める」までの反応ターン(2026-08-19タダシさん指示・1秒)。
// **倒されて出し直した直後**に使う: 相手の登場からノーマルアタックを打ちながら1秒待つ＝
// 0.5秒わざは2発(2ターン)、1秒わざは1発(2ターン)、1.5秒わざは1発(3ターン)、2秒わざは1発(4ターン)。
// 式は tn * ceil(2 / tn)。
// **開幕交代への反応はこれを使わない**(2026-08-20タダシさん指摘で分離): 開幕交代では
// 「打ちかけのノーマルアタック1発」がすでに交代先に入っている(leadHit)ので、その1発が
// 反応待ちの攻撃ぶん。1秒わざ以上なら追加の攻撃なしで交代する(質問はT1に出す。
// 0.5秒わざだけはT1に2発目が自然に入ってから=実時間1.0秒でちょうど反応)
function gbReactTn(fm) {
  const tn = Math.max(1, (fm && fm.tn) || 1);
  return tn * Math.ceil(2 / tn);
}
function gbPoints(turns, ctx, dec) {
  const pts = [];
  // ck(tn) = その時点の**時計**(通しターン + 撃ったSPアタックぶんの時間)。
  // 交代のクールタイムは実時間なので、SPの演出中も進む(GB_SP_TURNSの項)
  const ck = ctx.ck || (tn => ctx.base + tn);
  // 交代の打ち切りが決まっているなら、それより先のターンの質問は出さない(その先は次の対面の話)
  const cutA = [0, 1].filter(s => dec[s].swapTo != null).map(s => dec[s].swapAt);
  const cut = cutA.length ? Math.min(...cutA) : Infinity;
  // ターンごとの「その時点の状態」(HP・ゲージ・能力変化)を先に作っておく。
  // 交代の質問にこれを持たせると、AIが**対面の途中の削れ込み**で有利不利を下読みできる
  // (SPを1発入れてから交代すれば裏が勝てる、という判断に必要)
  const snap = {}, dbf = {};
  {
    const bb = [ctx.bAt[0].slice(), ctx.bAt[1].slice()];
    const sh = [ctx.shLeft[0], ctx.shLeft[1]];
    for (const t of turns) {
      let hit = false;   // こちらのわざであいての能力が下がったターンか(下げ消し交代のきっかけ)
      for (let i = 0; i < 2; i++) for (const e of t.ev[i]) {
        if (e.shielded) sh[1 - i] = Math.max(0, sh[1 - i] - 1);
        if (!e.buff) continue;
        const tgt = e.buff.target === 'opponent' ? 1 - i : i;
        bb[tgt] = e.buff.to.slice();
        if (i === 0 && tgt === 1 && (e.buff.to[0] < 0 || e.buff.to[1] < 0)) hit = true;
      }
      snap[t.tn] = { st0: { hp: t.state[0].hp, en: t.state[0].en, b: bb[0].slice(), sh: sh[0] },
                     st1: { hp: t.state[1].hp, en: t.state[1].en, b: bb[1].slice(), sh: sh[1] } };
      dbf[t.tn] = hit;
    }
  }
  for (const s of [0, 1]) {
    const d = dec[s], o = 1 - s;
    let shSeq = 0, shUsed = 0, spIdx = 0, armed = false, normals = 0, asked = false;
    const cost = ctx.cost[s];
    for (const t of turns) {
      if (t.tn > cut) break;
      for (const e of t.ev[o]) {   // 相手のSPアタックが飛んできた(シールドを使うかどうか)
        if (e.full === undefined) continue;
        if (ctx.shLeft[s] - shUsed > 0) {
          // hpB=被弾前のHP ／ enB=相手が撃つ直前のゲージ(あいてAIの「わざ予測」に使う。
          // 実際に飛んできたわざで判断するとユーザーから見てインチキになるため)
          const mvA = gbMoveByName(e.move);
          // st0/st1 = **その瞬間の状態**(HP・ゲージ・能力変化)。AIはこれを使って
          // 「いまの形勢」を読み直す(対面の頭の読みを使い回すと、途中でひっくり返った形勢に
          // ついていけない。2026-08-19タダシさん指摘)。被弾するHPだけは当たる前の値に戻す
          const sn = snap[t.tn];
          const hpB = t.state[s].hp + e.full;
          // so=そのターンの中での解決順(エンジンの行の位置)。同時発動では**先に解決した側の
          // シールド判断が先**＝先に撃った側は、相手が食らったか防いだかを見てから自分の判断をする
          // (2026-08-31タダシさん指示・時系列の再現。並べ替えとgbPlayの決断順に効く)
          const so = t.sub ? t.sub.findIndex(r => r.ev[o] === e) : 0;
          pts.push({ side: s, kind: 'sh', seq: shSeq, w: 0, tn: t.tn, spSeen: shSeq + 1,
            so: Math.max(0, so),
            mv: e.move, dmg: e.full, ko: t.state[s].hp <= 0,
            hpB, enB: t.state[o].en + (mvA ? mvA.e : 0),
            st0: sn && { ...sn.st0, hp: s === 0 ? hpB : sn.st0.hp },
            st1: sn && { ...sn.st1, hp: s === 1 ? hpB : sn.st1.hp } });
        }
        if (d.shieldAt.includes(shSeq + 1)) shUsed++;
        shSeq++;
      }
      const fired = t.ev[s].find(e => e.full !== undefined);
      if (fired) {
        spIdx++; armed = false; asked = false; normals = 0;
        // SPを撃った直後の「交代する？」:
        //  - 自分の能力が下がるSPのあと(下げた能力は交代で消える実戦の動き・両側)
        //  - あいてが「逃げ回り」のAIのとき(不利対面でためたSPを撃ってから下がる基本戦術・ctx.foeDump)
        const mv = gbMoveByName(fired.move);
        const over0 = t.state[0].hp <= 0 || t.state[1].hp <= 0;
        if ((gbSelfDebuff(mv) || (s === 1 && ctx.foeDump)) && !over0 && d.swapTo == null
            && ctx.swTo[s].length && ck(t.tn) >= ctx.swOk[s])
          // dbf=撃ったのが自分の能力が下がるわざか(AIの「打ち逃げ必須」はデバフ技のときだけ)
          pts.push({ side: s, kind: 'swap', seq: spIdx, w: 0, tn: t.tn, dbf: gbSelfDebuff(mv), ...(snap[t.tn] || {}) });
        continue;
      }
      if (armed && t.ev[s].some(e => e.full === undefined)) normals++;
      const over = t.state[0].hp <= 0 || t.state[1].hp <= 0;
      if (!armed && !asked && !over && !d.hold && d.swapTo == null && cost && t.state[s].en >= cost) { armed = true; normals = 0; }
      if (armed && !over) {
        const sht = spIdx < d.shots.length ? d.shots[spIdx] : null;
        const dw = sht ? sht.wait : d.wait;
        const w = typeof dw === 'number' ? dw : (sht && sht.after) || 0;
        if (normals >= w) {
          pts.push({ side: s, kind: 'sp', seq: spIdx, w, tn: t.tn, en: t.state[s].en, ...(snap[t.tn] || {}) });
          armed = false; asked = true;
        }
      }
    }
    // 対面の頭の交代質問: 相手の新しいポケモンが出てきた対面で、交代できるなら聞く。
    // **相手が倒されて次を出した直後だけは、あいて(AI)は1秒たってから聞く**
    // (2026-08-19タダシさん指示)。出てきたポケモンを確認してから決める動きなので、
    // 開幕交代の反応と同じ間合いにする(0.5秒わざなら2発・1秒〜のわざなら1発ぶん攻撃してから交代)
    if (ctx.newIn[o] && ctx.swTo[s].length && dec[s].swapTo == null) {
      const htn = s === 1 && ctx.koIn && ctx.koIn[o] ? gbReactTn(D.moves[ctx.fast[s]]) : 1;
      const ht = htn > 1 ? turns.find(x => x.tn === htn) : null;
      if (ck(htn) >= ctx.swOk[s] && htn <= cut
          && (htn === 1 || (ht && ht.state[0].hp > 0 && ht.state[1].hp > 0)))
        pts.push({ side: s, kind: 'swap', seq: 0, w: 0, tn: htn, ...(htn > 1 ? (snap[htn] || {}) : {}) });
    }
    // 開幕に**片方だけ**が交代したとき、もう片方は**1秒後**に「交代する？」を選べる(gbReactTn)
    if (ctx.react && ctx.react.side === s && ctx.swTo[s].length && dec[s].swapTo == null
        && ck(ctx.react.tn) >= ctx.swOk[s]) {
      const rt = turns.find(x => x.tn === ctx.react.tn);
      if (rt && rt.tn <= cut && rt.state[0].hp > 0 && rt.state[1].hp > 0)
        pts.push({ side: s, kind: 'swap', seq: 0, w: 0, tn: ctx.react.tn, ...(snap[rt.tn] || {}) });
    }
  }
  // 受けたデバフの下げ消し交代(w=1・あいて側だけ・逃げ回りのAIのとき):
  // ターンを歩きながら能力変化を追いかけ、こちらのわざであいての能力が下がった直後に交代質問を置く。
  // その瞬間のHP・ゲージ・能力変化を持たせて、AIが「その状態で有利か不利か」を下読みできるようにする
  if (ctx.foeDump && ctx.swTo[1].length) {
    let seq = 0;
    for (const t of turns) {
      if (t.tn > cut) break;
      const over = t.state[0].hp <= 0 || t.state[1].hp <= 0;
      if (!dbf[t.tn]) continue;
      if (!over && dec[1].swapTo == null && ck(t.tn) >= ctx.swOk[1])
        pts.push({ side: 1, kind: 'swap', seq: seq, w: 1, tn: t.tn, ...(snap[t.tn] || {}) });
      seq++;   // 質問を出さなかった回も数えて、キーが前の決断とずれないようにする
    }
  }
  // 倒されそうなときの「逃げて控えに起点を作らせる」交代(w=2・あいて側だけ・逃げ回りのAI＝NORMAL/HARD・2026-09-23タダシさん指示):
  // あいてのHPが「ユーザーのノーマルアタック3発で倒れる」ところまで減ったら、HPかゲージが動いたターンごとに
  // 「交代する？」を置く(撃てる軽いSPで倒れるより、逃げて控えにユーザーのポケモンを倒させ、あとで重いSPを撃つほうが得な場面がある)。
  // 判断は aiAnswer の w=2(ユーザーが逃げられない・控えがノーマルアタックだけで倒せる、などを見る)
  if (ctx.foeDump && ctx.swTo[1].length) {
    let seq = 0, uHit = 0, prev = null;
    for (const t of turns) {
      if (t.tn > cut) break;
      for (const e of t.ev[0]) if (e.full === undefined && e.dmg > 0) uHit = Math.max(uHit, e.dmg);
      const over = t.state[0].hp <= 0 || t.state[1].hp <= 0;
      const now = t.state[1].hp + ':' + t.state[1].en;
      const moved = prev !== null && now !== prev;
      prev = now;
      if (over || !moved || !uHit || t.state[1].hp > uHit * 3) continue;
      if (t.ev[0].some(e => e.full !== undefined)) continue;   // ユーザーのSPが飛んできたターンはシールドの判断に任せる
      if (dec[1].swapTo == null && ck(t.tn) >= ctx.swOk[1])
        pts.push({ side: 1, kind: 'swap', seq, w: 2, tn: t.tn, ...(snap[t.tn] || {}) });
      seq++;   // 質問を出さなかった回も数えて、キーが前の決断とずれないようにする
    }
  }
  // 時系列の順に(同じターンは 対面の頭の交代 → SP・シールド → SPを撃った直後・下げ消しの交代、
  // じぶん→あいての順)。**SPを撃った直後の交代(seq>0)と下げ消し(w=1)は後ろに置く**
  // (2026-08-31タダシさん報告で修正: 前に置くと、シールドの質問に答える前にAIの交代が決まって
  // 「交代した！」チップが先に見えてしまう＝時系列が崩れる。後ろに置けば、シールドの答えを
  // 反映したシミュでAIが交代を判断することにもなり、「その瞬間の状態で読み直す」の確定仕様どおり)
  // 倒されそうなときの交代(w=2)は**同じターンのSPより前**(逃げるなら、そのターンに軽いSPを撃って倒れる答えは要らない)
  const ord = p => p.kind !== 'swap' ? 1 : (p.w === 2 ? 0 : p.seq > 0 || p.w === 1 ? 2 : 0);
  // 同じターンのシールド質問どうしは**解決順(so)**で並べる(2026-08-31タダシさん指示・同時発動の時系列:
  // 先に解決したSPへのシールド判断が先。先に撃った側は相手の結果を見てから自分の判断をする)
  pts.sort((a, b) => a.tn - b.tn || ord(a) - ord(b)
    || (a.kind === 'sh' && b.kind === 'sh' ? (a.so || 0) - (b.so || 0) : 0)
    || a.side - b.side);
  pts.forEach(p => { p.ck = ck(p.tn); });   // 決断ごとの時計(表示とAIの交代判断に使う)
  return pts;
}

// 決断ひとつぶんの選択肢(画面に出すボタン)。ロケット団の rbChoices の側つき版。
// GBLは硬直が無いので、交代は「すぐ」だけ(＋N発攻撃してから、はロケット団専用)
// ---- SPアタックの与ダメージ表示(2026-09-15テスター#23・タダシさん指示) ----
// 選択ウィンドウのわざの見出しと、リアルタイムのSPボタンに「この相手にいくつ入るか」を小さく添える。
// 計算はエンジンと同じ PvpEngine.damage(その瞬間の能力変化込み)。**シールドで防がれれば1**になるので、
// 出す数字は「防がれなければ」の値(あいてのシールドが残っていれば長押し説明でそう断る)。
// あいての残りHP以上なら .ko(金)＝倒しきれる
// spAtt = 攻める側の実数値(ギルガルドはSPをブレードの攻撃で撃つ・メガLvの倍率も側ごと)
// メテノ(コア)はHPが半分以上のあいだりゅうせいの攻撃・防御で戦う(エンジンの meteorStats と同じ・2026-12-10)。
// hp を渡さなければ「場に出た直後」＝りゅうせいとみなす
function mnForm(base, s, hp) {
  if (!base || base.key !== 'minior_core' || base.statMult) return s;
  if (hp != null && hp * 2 < s.hp) return s;
  const ms = PvpEngine.meteorStats && PvpEngine.meteorStats(D, base);
  return ms ? { ...s, atk: ms.atk, def: ms.def } : s;
}
function spAtt(base, buffs, hp) {
  const s = mnForm(base, PvpEngine.buildStats(D, base), hp);
  if (base.key === 'aegislash_shield' && D.pokemon.aegislash_blade)
    s.atk = PvpEngine.buildStats(D, { ...base, key: 'aegislash_blade' }).atk;
  const o = { ...s, buffs: (buffs || [0, 0]).slice() };
  if (MEGA_MULT[base.megaLv]) o.megaMult = MEGA_MULT[base.megaLv];
  return o;
}
function spDfn(base, buffs, hp) {
  return { ...mnForm(base, PvpEngine.buildStats(D, base), hp), buffs: (buffs || [0, 0]).slice() };
}
function spDmgTag(m, att, dfn, foeHp, foeSh) {
  if (!m || !att || !dfn || !m.e) return '';
  const d = PvpEngine.damage(D, m, att, dfn);
  const ko = foeHp != null && d >= foeHp;
  const tip = `${m.n}の与ダメージ（いまの能力変化込み）。` +
    (ko ? 'あいての残りHPを上回るので倒しきれます'
        : (foeHp ? `あいての残りHP ${foeHp} のうち約${Math.round(100 * d / foeHp)}%` : '')) +
    (foeSh > 0 ? '。あいてがシールドで防ぐとダメージは1' : '');
  return `<i class="dmg${ko ? ' ko' : ''}" title="${tip}">-${d}</i>`;
}

function gbChoices(p, ctx) {
  const s = p.side || 0;
  const ros = ctx.ros;
  if (p.kind === 'msp') return [];   // リアルタイムで押したSP(選び直しは無い)
  if (p.kind === 'lead') {
    const list = ctx.swTo[s].map(k => ({ a: 'to', to: k, cls: 'fire',
      label: `${SWAPMK} ${shMark(ros[s][k].name)}`,
      tip: '開幕にこのポケモンへ交代します(相手の打ちかけの1発は交代先に入ります)' }));
    // 「交代しない」も選び直せるようにする(じぶんは開始直後の⇄で入るので、取り消しの道として)
    return list.concat([{ a: 'stay', label: 'このまま', cls: 'hold',
      tip: '開幕は交代せず、そのまま戦います' }]);
  }
  if (p.kind === 'sp') {
    // わざごとのフレームに「最適」「即打ち」の2大ボタン(2026-08-20タダシさん指示・最適が左)。
    // 最適=このわざをいちばん効率のよいタイミングで撃つ(＋N=あと何発ノーマルアタックをはさむか)
    // 即打ち=タイミングを待たず、たまり次第すぐ撃つ。
    // ＋1〜＋3の細かい指定は使う頻度が低いので「…詳細」(det)に畳む
    const fm = ctx.fast[s] && D.moves[ctx.fast[s]];
    const list = [];
    // 与ダメージ(2026-09-15): その瞬間の両者の状態(st0/st1)で、この相手にいくつ入るか
    const oS = 1 - s, stMe = p['st' + s], stFoe = p['st' + oS];
    const meE = ros && ros[s] && ctx.cur ? ros[s][ctx.cur[s]] : null;
    const foeE = ros && ros[oS] && ctx.cur ? ros[oS][ctx.cur[oS]] : null;
    const dmgTag = (stMe && stFoe && meE && meE.base && foeE && foeE.base)
      ? m => spDmgTag(m, spAtt(meE.base, stMe.b, stMe.hp), spDfn(foeE.base, stFoe.b, stFoe.hp), stFoe.hp, stFoe.sh)
      : () => '';
    ctx.spList[s].forEach(id => {
      const m = D.moves[id];
      const need = fm && fm.eg > 0 && p.en != null
        ? Math.max(0, Math.ceil((m.e - p.en) / fm.eg)) : 0;
      const head = `${mvChip(m.n, 14)}<i class="cost">${m.e}</i>${dmgTag(m)}${
        need ? `<i class="need">${fm.n}＋${need}</i>` : ''}`;
      const optN = p.optNs ? p.optNs[id] : null;
      list.push({ a: 'opt', mv: id, grp: id, head, cls: 'best',
        label: `⭐ 最適${optN > 0 ? `<i class="need">＋${optN}</i>` : ''}`,
        tip: optN > 0
          ? `${m.n}を、いちばん効率のよいタイミングで撃ちます(ノーマルアタックをあと${optN}発はさんでから)`
          : `${m.n}を、いちばん効率のよいタイミングで撃ちます` });
      list.push({ a: 'fire', mv: id, grp: id, cls: 'fire',
        label: '即打ち',
        tip: need ? `ゲージが足りないので、${fm.n}をあと${need}発打って、たまり次第すぐ${m.n}を撃ちます`
                  : `タイミングを待たず、ここですぐ${m.n}を撃ちます` });
      // 「交代受けを防ぐ」(2026-09-08タダシさん指示・HARDのときだけ・そのわざ専用):
      // **0.5秒(1ターン)何も打たずに待ってから撃つ**＝自分のノーマルアタックの周期が1ターンずれて、
      // あいてが交代を差し込める切れ目から外れる(実戦の上級テクの再現)。
      // **ノーマルアタックを足す形では周期が変わらないので防げない**——待つのが正解。
      // 必要のない場面(重なっていない・待っても外れない・0.5秒わざどうし・周期がずれている)では出さない
      if (p.holds && p.holds[id]) {
        list.push({ a: 'hold1', mv: id, grp: id, cls: 'safe',
          label: '交代受け防ぐ<i class="need">（1ターン待つ）</i>',
          tip: `0.5秒（1ターン）何も打たずに待ってから${m.n}を撃ちます。` +
            `ノーマルアタックの周期が1ターンずれるので、あいては交代を差し込めません（交代受けを防げます）` });
      }
    });
    // 「撃たない」が正解の場面(noSp)は点灯させておすすめ表示(2026-08-20タダシさん指示。
    // ノーマルアタックだけで倒しきれて相手のSPも飛んでこない=撃つのはもったいない)
    const out = list.concat([
      p.noSp
        ? { a: 'hold', label: '撃たない<i class="rtag">おすすめ</i>', cls: 'hold reco',
            tip: 'ノーマルアタックだけで倒しきれて、相手のSPアタックも飛んできません。撃たずにゲージを次の対面へ持ち越すのがおすすめです' }
        : { a: 'hold', label: '撃たない', cls: 'hold', tip: 'この対面では撃たず、ゲージを次の対面に持ち越します' },
      { a: 'wait', n: 1, det: true, label: '＋1', cls: 'wait', tip: 'ノーマルアタックをあと1発打ってから、もう一度ここで選びます' },
      { a: 'wait', n: 2, det: true, label: '＋2', cls: 'wait', tip: 'ノーマルアタックをあと2発打ってから、もう一度ここで選びます' },
      { a: 'wait', n: 3, det: true, label: '＋3', cls: 'wait', tip: 'ノーマルアタックをあと3発打ってから、もう一度ここで選びます' },
    ]);
    // ためてブラフ(2026-08-30タダシさん指示・基本中の基本のセオリー):
    // 消費のちがう2本を持っているとき、**重いわざのゲージまでためてから軽いわざを撃つ**。
    // 相手はどちらが来るか分からないので、軽いわざにシールドを使わせられたらラッキー。
    // すでに重いわざぶんたまっているなら「即打ち」と同じなので出さない
    if (!s && fm && fm.eg > 0 && p.en != null && ctx.spList[s].length >= 2) {
      const mvs = ctx.spList[s].map(id => ({ id, m: D.moves[id] })).filter(x => x.m)
        .sort((a, b) => a.m.e - b.m.e);
      const light = mvs[0], heavy = mvs[mvs.length - 1];
      if (heavy.m.e > light.m.e && p.en < heavy.m.e) {
        const needN = Math.ceil((heavy.m.e - p.en) / fm.eg);
        out.push({ a: 'bluff', mv: light.id, until: heavy.m.e, end: true, cls: 'fire bluffbtn',
          label: `<span>ためてブラフ<i class="need">＋${needN}</i></span><small>${heavy.m.n}分ため→${light.m.n}</small>`,
          tip: `${heavy.m.n}が撃てるゲージ(${heavy.m.e})までためてから、軽い${light.m.n}を撃ちます。` +
            `相手はどちらのわざが来るか分からないので、軽いわざにシールドを使わせられたらラッキー、というセオリーの動きです` });
      }
    }
    return out;
  }
  if (p.kind === 'sh') {
    // あいてがSPを2本持っている(またはわざオート)なら、どちらが飛んでくるかを見せない
    // (2026-08-20タダシさん指示。見せるとあいてのブラフが成立しない。実戦でも飛んでくるまで分からない)
    const hide = !s && ((ctx.spList[1] || []).length >= 2 || MK.foeAuto);
    return [
      { a: 'use', label: '🛡 使う', cls: 'fire', tip: 'シールドで防ぎます(ダメージ1)' },
      { a: 'no', label: `受ける${!hide && p.dmg ? `<b class="dmg">-${p.dmg}</b>` : ''}`, cls: 'hold',
        tip: hide ? 'シールドを使わずにダメージを受けます(どのわざが飛んでくるかは受けるまで分かりません)'
                  : 'シールドを使わずにダメージを受けます' },
    ];
  }
  // 手動交代(HUDの⇄ボタン)の編集: 交代先だけ選び直せる(取り消しは↺)
  if (p.kind === 'msw') return ctx.swTo[0].map(k => ({ a: 'toq', to: k, cls: 'fire',
    label: `${SWAPMK} ${shMark(ros[0][k].name)}`,
    tip: 'このポケモンに交代します(相手の打ちかけの1発は交代先に入ります・次の交代は45秒後)' }));
  if (p.kind === 'swap') {
    const opts = ctx.swTo[s].map(k => ({ a: 'toq', to: k, cls: 'fire',
      label: `${SWAPMK} ${shMark(ros[s][k].name)}`,
      tip: 'このポケモンに交代します(相手の打ちかけの1発は交代先に入ります・次の交代は45秒後)' }));
    return opts.concat([{ a: 'stay', label: 'このまま', cls: 'hold', tip: '交代せずにこのまま戦います' }]);
  }
  return ctx.swTo[s].map(k => ({ a: 'to', to: k, label: shMark(ros[s][k].name), cls: 'fire',
    tip: '次にこのポケモンを出します' }));
}
function gbAskTitle(p) {
  const who = p.side ? '<i class="rbwho">あいて</i> ' : '';
  if (p.kind === 'lead') return who + SWAPMK + ' 開幕交代';
  if (p.kind === 'sp') return who + '⚡ SPアタック';
  if (p.kind === 'sh') {
    // あいてのSPが2本(またはわざオート)のときは、どちらが飛んでくるか見せない(2026-08-20タダシさん指示)
    const hide = !p.side && p.ctx && ((p.ctx.spList[1] || []).length >= 2 || MK.foeAuto);
    return `${who}🛡 ${hide ? 'SPアタック' : (p.mv || 'SPアタック')}が来る！`;
  }
  if (p.kind === 'swap' || p.kind === 'msw') return who + SWAPMK + ' 交代する？';
  if (p.kind === 'msp') return who + '⚡ SPアタック';
  return who + '💀 次に出すのは？';
}
function gbAnsLabel(p, a) {
  if (!a) return '？';
  if (p.kind === 'msp') return a.a === 'late' ? 'SPの入力が間に合わなかった' : `▶ ${D.moves[a.mv] ? D.moves[a.mv].n : a.mv}${spqTag(a.pw)}`;   // リアルタイムで押したSP
  if (p.kind === 'sp') {
    if (a.a === 'auto') return 'おまかせ';
    // あいてのSPが2本(またはわざオート)なら、チップにもわざ名を出さない(2026-08-20タダシさん指示。
    // 撃つ前にチップが見えるので、名前を出すとあいてのブラフが成立しない)
    const hide = p.side && p.ctx && ((p.ctx.spList[1] || []).length >= 2 || MK.foeAuto);
    if (a.a === 'opt') return hide ? '▶ SPアタック' : `${D.moves[a.mv] ? D.moves[a.mv].n : a.mv}${spqTag(a.pw)}`;
    // 0.5秒待ってから撃った(交代受けを防ぐ)。あいて側は従来どおり名前を隠す
    if (a.a === 'hold1') return hide ? '▶ SPアタック' : `⏸ ${D.moves[a.mv] ? D.moves[a.mv].n : a.mv}${spqTag(a.pw)}`;
    // 「交代受けを防ぐ」(after付き)は、はさんだ発数もチップに出す(あとから見て何をしたか分かるように)
    if (a.a === 'fire') return hide ? '▶ SPアタック'
      : `▶ ${D.moves[a.mv] ? D.moves[a.mv].n : a.mv}${a.after ? `＋${a.after}` : ''}${spqTag(a.pw)}`;
    if (a.a === 'bluff') return hide ? '▶ SPアタック' : `ため→${D.moves[a.mv] ? D.moves[a.mv].n : a.mv}${spqTag(a.pw)}`;
    if (a.a === 'wait') return `＋${a.n}`;
    return '撃たない';
  }
  if (p.kind === 'sh') return a.a === 'no' ? '受けた' : '使う';
  const ros = p.ctx.ros[p.side || 0];
  // 「場に出した」と「交代した」を言葉で区別する(2026-08-30タダシさん指示・一瞬で見分けづらかったため)
  if (p.kind === 'swap' || p.kind === 'lead' || p.kind === 'msw') {
    if (a.a === 'stay') return 'このまま';
    if (a.a === 'late') return a.why === 'end' ? '交代する前に対面が終わった'
      : a.why === 'carry' ? '交代は次の対面に持ち越し' : '交代が間に合わなかった';   // SP発動のあとの入力は反映されない(実戦と同じ)
    return `${ros[a.to] ? shMark(ros[a.to].name) : ''}に交代した！`;
  }
  return a.a === 'order' ? '順番どおり' : (ros[a.to] ? `${shMark(ros[a.to].name)}をくりだした！` : '');
}

// ---- 通しの計算 ----
// picks/foes = [{ m, base, pol:{fast, charged[]}, name }]。わざは画面の欄の具体値で固定
// (表示と結果を食い違わせない)。ans=決断の答え(RB.ans)。stepwise=1手ずつ(じぶんの決断で止まる)。
// あいての決断は止まらず、あいて難易度(GB_AI)のAIが自動で答える(ansにあればそちらを優先)
// 同時発動で攻撃実数値がまったく同じときの先後はランダム(2026-09-22タダシさん確定)。模擬戦では**バトルごとの種**から決める
// (決断のたびに1ターン目から回し直すので、同じバトルの同じ場面なら必ず同じ結果にする＝gbCoin)。
// gbPlay の中のすべてのシミュ(本番・下読み・ラベル)が同じ SIMOPT を使うので、ここで出し入れする
function gbPlay(picks, foes, ans, stepwise) {
  SIMOPT.cmpTie = (turn, a, b) => gbCoin('cmp' + (RB.rseed || 0) + '|' + turn + '|' + a + '|' + b) % 2;
  try { return gbPlayCore(picks, foes, ans, stepwise); } finally { delete SIMOPT.cmpTie; }
}
function gbPlayCore(picks, foes, ans, stepwise) {
  ans = ans || {};
  const ai = GB_AI[MK.ai] || GB_AI.normal;
  const ros = [picks, foes];
  const st = ros.map(r => r.map(() => ({ alive: true, resume: null })));
  const cur = [0, 0], shLeft = [2, 2], swOk = [0, 0];
  // ---- シールドの残り枚数は「いま」を見る(2026-09-05修正・確定仕様の取りこぼし) ----
  // shLeft は**対面(leg)の切れ目でしか更新されない**ので、対面の途中の下読みにそのまま使うと
  // 「相手はまだ2枚持っている」と誤読する。確定仕様「下読みは決断のたびに、その瞬間の状態で」
  // (2026-08-19)の `_sh` は**場に出ている側にしか渡っていなかった**ため、
  // 控えの評価・チーム文脈のシールド判断・「撃ってから交代」が対面開始時の枚数で動いていた。
  // 決断のたびに aiAnswer が shNow に「その瞬間の枚数」を入れ、下読みは必ず shAt() を見る
  const shNow = [null, null];
  const shAt = sd => shNow[sd] != null ? shNow[sd] : shLeft[sd];
  // 下読みのキャッシュのキーに必ず混ぜる。あいてAIに見えているじぶんのSP(aiPlanSig)も混ぜる＝見え方が違う読みを使い回さない
  const shSig = () => shAt(0) + ',' + shAt(1) + (aiPlanSig ? '#' + aiPlanSig : '');
  const newIn = [false, false];   // この対面の頭で「新しく出てきた」側(交代質問のきっかけ)
  const koIn = [false, false];    // そのうち「倒されて出し直した」側(あいての交代判断を1秒遅らせる)
  // 出し勝った初手の温存(2026-08-30タダシさん指示・上級者の動き):
  // ユーザーが**交代できたのに**不利な対面から交代せず倒された(=ABAで出し負けた形)。
  // それは「裏にこのポケモンが苦手なもう1匹がいる」と知らせたのと同じなので、
  // 勝ったこのポケモンには後で必ず仕事がある＝次のポケモンが出てきたらすぐ交代して温存する
  let keepLead = false;
  // **AIは場に出ていないユーザーのポケモンを知らない**(2026-08-18タダシさん指示・恒久ルール)。
  // 一度でも場に出たポケモンだけ「見えている」として、AIの下読みに使ってよい
  // (何匹残っているかは分かるが、それが何かは分からない、が実戦の情報量)。
  // **HARD(omni)だけはこのルールの明示的な例外**(2026-08-20タダシさん指示):
  // ユーザーの手の内を最初から知っているので、控えも実物で下読みする
  const seen = [new Set(), new Set()];
  const revealed0 = () => ai.omni ? benches(0)
    : benches(0).filter(k => seen[0].has(k));   // 見えているユーザーの控え
  let base = 0, spTot = 0, pending = null;
  // 開幕交代(0秒)。両者が同時に決めるので、おたがい相手の選択は見えない
  const leadPts = [null, null], leadHits = [null, null], leadFrom = [null, null];
  let react = null;   // 片方だけが開幕交代したとき、もう片方が反応できる場面 {side, tn}
  // **追っている側かどうか**(2026-08-19タダシさん指示)。ユーザーが自分から交代した＝不利だから
  // 逃げた、ということなので、そのあとAIは「追っている側」になる。
  // 追っている側の基本は**対面を維持したい**なので、五分の対面でも安定して突破できる控えがいるなら
  // 出していく(勝ち負けがはっきりしない対面に付き合って主導権を手放さない)
  let chase = false;
  // ⚠ 両者のノーマルアタックの**周期がそろっているか**(2026-09-07タダシさん指示)。
  //   交代受けが成立するのは「同じターン数のわざどうし」かつ「周期がそろっている」ときだけ。
  //   **手動交代(クイックスワップ)は0.5秒(1ターン)のラグが出るのでズレる**（片方だけ交代したとき）。
  //   開幕と、倒されて出し直した対面は、両者が打ち始めからそろう
  let aligned = true;
  // ⚠ 交代は1ターン(0.5秒)かかる(2026-09-13 テスター報告で修正)。片方だけが交代したら、交代した側は
  //   次の対面の1ターン目に動けない(登場直後の待ち＝エンジンの stallStart)。これが無いと、交代先と相手の
  //   ノーマルアタックの周期がぴったりそろってしまい、本来ずれるはずのSPアタックが同時発動になっていた。
  //   両方同時の交代・倒されて次を出したときは付けない
  let lagIn = [0, 0];
  // **直前に自分から引っ込んだユーザーのポケモン**(2026-08-20タダシさん指示・「答えの温存」に使う)。
  // 交代で下がった=倒されていない=あとで必ず戻ってくる相手
  let went0 = null;
  // 直前の交代で交代先に入った「打ちかけのノーマルアタック1発」。次の対面の頭に表示する
  // (2026-08-20タダシさん報告: 表示しないと、対面の切れ目をまたいだノーマルアタックが
  //  タイムラインから消えたように見える。HPは正しく減っていた=表示だけの問題)
  let swapHitEv = null;
  let swapKo = null;   // 交代先が、入ってきた1発でその場で倒れる(次の対面はその1ターンだけ)
  // 倒れたあと次のポケモンを選ぶのにかかった時間(ターン換算・累計)。時計＝ターン＋SPの演出＋これ
  // (2026-09-08タダシさん指示「すべての時間経過を交代可能時間に反映」)。あいて(AI)は即答＝0
  let extraTot = 0;
  let timeUpAll = false;   // 制限時間(4分30秒)に達した
  // 交代前に投げられたSP(2026-09-08タダシさん指示): 対面が切れた次のターンに着弾するはずだったSPは
  // 「投げ済み」として持ち越し、新しい対面の頭でそのわざを即打ちする(交代先を見て選び直さない)。両側とも同じ扱い
  let inflight = [null, null];
  let inflightPw = [null, null];   // 投げ済みSPの出来(威力の倍率・入力メーターで決めた値を交代先にもそのまま当てる)
  let carryMsw = null;   // 押したまま起きなかった交代を次の対面へ持ち越す(2026-09-10)
  // ---- あいてAIは「判断した時点より前に押されたSP」しか知らない(2026-09-10・リアルタイム) ----
  // じぶんが押したSPは台本(mspPlan)としてエンジンに渡すが、全部をそのまま渡すと、**押す前のターンにしたAIの判断まで
  // あとから押したSPを知った状態で計算し直され、すでに表示した過去のあいての行動が変わっていた**
  // (＝時系列の守りが入力を断る原因・「SPが打てなくなる」の正体。あいてが先の入力を読むずるにもなる)。
  // aiSee＝いまAIが判断しているターン。legCfg(0) はその時点より前に押されたSPだけを台本に入れる
  let aiSee = null, aiPlanSig = '';
  const legs = [];
  const nextAlive = (sd, from) => {
    for (let i = 0; i < st[sd].length; i++) { const k = (from + i) % st[sd].length; if (st[sd][k].alive) return k; }
    return -1;
  };
  const benches = sd => ros[sd].map((p, k) => k).filter(k => k !== cur[sd] && st[sd][k].alive);
  // 側sd・番号idxの「いまの状態込み」の設定(交代AIの下読みに使う。おまかせ最適で通す)。
  // ov を渡すと、その状態(対面の途中のHP・ゲージ・能力変化)から始める
  const plainCfg = (sd, idx, ov) => {
    const P = ros[sd][idx];
    const c = { ...P.base, fast: P.pol.fast, charged: (P.pol.charged || []).slice(),
      // ⚠ HARD(proBluff)はエンジンの**無条件ブラフ**(相手にシールドが残っていれば必ず軽いわざ)を
      // 切って、効率が高いほう＝本命を撃たせる。ブラフは下の aiAnswer が場面を選んで名指しする
      shields: shAt(sd), timing: 'optimal', bluff: sd === 1 ? (ai.bluff && !ai.proBluff) : false };
    const rs = ov || st[sd][idx].resume;
    // _sh = その下読みでのシールドの残り枚数(「防いだあと」は1枚減った状態で読む)
    if (rs) { const { _sh, ...r } = rs; c.resume = r; if (_sh != null) c.shields = _sh; }
    return c;
  };
  const duelAt = (i0, i1, ov0, ov1) => PvpEngine.simulate(D, plainCfg(0, i0, ov0), plainCfg(1, i1, ov1), SIMOPT);
  const duel = (i0, i1) => duelAt(i0, i1);
  // 「安定して勝てるか」＝**シールドの持ち方を総当たりしたときの勝率**(2026-08-19タダシさん指示)。
  // どちらの控えでも倒せる状況では、1対1の勝率が高い＝安定して対面させられるほうを出す。
  // ユーザーが先に交代していればゲージも溜まっているが、それは resume(いまの状態)に入っているので
  // そのまま計算に乗る。返すのは 勝率 と、平均の勝ち幅(同率のときの比べ物)
  const wrCache = {};
  const aiWinRate = (k, ov0, ov1) => {
    const ck = k + '|' + cur[0] + '|' + shSig() + '|' + (ov0 ? ov0.hp + ',' + ov0.en : '') + '|' + (ov1 ? ov1.hp + ',' + ov1.en : '');
    if (ck in wrCache) return wrCache[ck];
    let win = 0, n = 0, mg = 0;
    for (let a = 0; a <= shAt(0); a++) for (let b = 0; b <= shAt(1); b++) {
      const r = PvpEngine.simulate(D, { ...plainCfg(0, cur[0], ov0), shields: a },
        { ...plainCfg(1, k, ov1), shields: b }, SIMOPT);
      n++;
      if (r.winner === 1) win++;
      mg += 500 * (1 - r.final[0].hp / r.final[0].hpMax) + 500 * (r.final[1].hp / r.final[1].hpMax);
    }
    const v = { rate: n ? win / n : 0, margin: n ? mg / n : 0 };
    wrCache[ck] = v;
    return v;
  };
  // 交代AI: いまの対面をおまかせで通して勝てないなら、勝てる控えのうち一番よいものを返す(なければnull)。
  //  opt.even=true … どっちもどっち(引き分け・時間切れ)でも交代を探す(既定は負けのときだけ)
  //  opt.ov0/ov1  … 対面の途中の状態から下読みする(受けたデバフの下げ消し交代で使う)
  const aiSwapTo = (sd, opt) => {
    const o = opt || {};
    let narrow = false;
    // force=true は「答えの温存」用: いまの対面に勝てるかどうかを見ずに、
    // 新しく出てきた相手に勝てる控えを探す(2026-08-20タダシさん指示)
    if (!o.force) {
      const now = duelAt(cur[0], cur[1], o.ov0, o.ov1);
      if (now.winner === sd) {
        // ---- 辛勝なら、余裕で勝てる控えに替える(2026-09-08タダシさん指示) ----
        // 実例: エンペルトに交代受けされたウッウが、シールドの枚数差で「残りHP9で辛勝」と読んで残った。
        // 裏のナマズンは残りHP142で圧勝できるのに、「勝てる対面なら残る」の1点で止まっていた。
        // 勝てても残りHPが GB_NARROW_WIN 以下なら、GB_COMFORT_WIN 以上残して勝てる控えを探す
        const own = now.final[sd];
        if (own.hp / own.hpMax > GB_NARROW_WIN) return null;   // ふつうに勝てる対面なら残る
        narrow = true;
      } else if (now.winner !== (1 - sd) && !o.even) return null;   // どっちもどっちは指定があるときだけ動く
    }
    // ---- HARDは「自分からの逃げ交代」をしない(2026-08-30タダシさん指示・核心ルール) ----
    // GBLの核心は**「いかに有利対面を取り続けるか」**。負け対面でも、ユーザーの交代が自由な
    // あいだに自分から交代すると、控えを合わせ返されて有利対面を取り返される
    // (合わせた側が勝つかどうかの1点では測れない——勝ってもシールド消費などの不利は残る)。
    // **残って倒させてから次を出せば、クールタイム消費なしで確実に有利対面を取れる**
    // (倒れた後の交代はペナルティなし＝仕組み上の基本の動き)。
    // ユーザーが逃げられないとき(クールタイム20秒以上・ラスト1匹)だけ自分から取りにいく
    // (そのときは guard=false で来る)。実例: ウッウに負けるブルンゲルがモルペコへ逃げる→
    // Gマッギョを合わせられて交代の無駄打ち、が正しく「倒させてからモルペコ」になる。
    // ※「有利対面をとっているのにあえて交代する」例外パターンは今後タダシさんが指示予定
    // 辛勝から余裕の控えへ替えるのは「逃げ交代」ではない(勝ち対面を維持したまま強い答えに替える)ので、ガードの対象外
    if (sd === 1 && o.guard && ai.omni && !o.force && !narrow) return null;
    let best = null;
    for (const k of benches(sd)) {
      const r = sd === 1 ? duelAt(cur[0], k, o.ov0, null) : duelAt(k, cur[1], null, o.ov1);
      if (r.winner !== sd) continue;
      if (narrow && r.final[sd].hp / r.final[sd].hpMax < GB_COMFORT_WIN) continue;   // 辛勝を辛勝に替えても意味がない
      // **どちらも倒せるなら、1対1の勝率が高い＝安定して対面させられるほうを出す**
      // (シールドの持ち方を総当たりして数える。AI側だけこの見方をする)
      const own = r.final[sd], opp = r.final[1 - sd];
      const mg = 500 * (1 - opp.hp / opp.hpMax) + 500 * (own.hp / own.hpMax);
      const w = sd === 1 ? aiWinRate(k, o.ov0, null) : null;
      const sc = w ? w.rate * 1e4 + w.margin : mg;
      if (!best || sc > best.sc) best = { k, sc };
    }
    return best ? best.k : null;
  };
  // 出し勝った初手の温存の交代先: ユーザーの新しいポケモンに勝てる控えを最優先、
  // いなければ形勢のいちばんマシな控え(それでも温存はする=セオリーの動き)
  const aiKeepSwap = ov => {
    let best = null;
    for (const k of benches(1)) {
      const r = duelAt(cur[0], k, ov && ov.ov0, null);
      const sc = (r.winner === 1 ? 1e6 : 0)
        + 500 * (1 - r.final[0].hp / r.final[0].hpMax) + 500 * (r.final[1].hp / r.final[1].hpMax);
      if (!best || sc > best.sc) best = { k, sc };
    }
    return best ? best.k : null;
  };
  // このまま居残ると「SPを1発も撃てないまま、ノーマルアタックだけで倒される」か
  // (=ユーザーに起点にされてゲージを献上するだけの対面。2026-08-31/09-07タダシさん指示)
  const aiFarmed = ov => {
    const r = duelAt(cur[0], cur[1], ov && ov.ov0, ov && ov.ov1);
    return r.winner === 0 && !rbTurns(r).some(t => t.ev[1].some(e => e.full !== undefined));
  };
  // ---- 交代受け(2026-09-07タダシさん指示・HARDだけ) ----
  // **ユーザーのSPアタックが発動するのに合わせて交代し、その一撃を控えに受けさせる**技。
  // 実戦は先行入力が効くので、入力は発動の0.5秒前＝**1ターン前**。うちのエンジンは
  // 「交代したターンで対面を切って次の対面へ持ち越す」作りなので、
  // **発動の1つ前のターンで切れば、相手はゲージを持ったまま交代先に撃つ**＝同じ形になる。
  // **主な使いどころは奇襲ではなく「どうせ交代するなら、そのタイミングを合わせる」**(タダシさん)。
  // したがってこれは**交代先が決まったあとのタイミング調整**で、交代の動機そのものは増やさない。
  // 周期がそろっているか。対面の頭は ctx.aligned(片方だけが交代して始まった対面はズレる)。
  // ⚠ **どちらかがSPアタックを撃つと、その時点で両者の周期はそろい直す**(2026-09-10):
  //   発動のあいだ相手の打ちかけのノーマルアタックは完了し、演出が明けたら両者同時に打ち始めるため
  //   (エンジンもそのとおり動く)。交代でズレた対面でも、SPが1発解決したあとは交代受けが成立する
  const alignedAt = (ctx, tl, tn) => !!ctx.aligned
    || tl.some(t => t.tn <= tn && (t.ev[0].some(e => e.full !== undefined) || t.ev[1].some(e => e.full !== undefined)));
  const aiPivotAt = (p, ctx, to, ov, strict) => {
    if (!ai.omni || to == null) return null;   // 交代受けはHARDだけ
    const tl = ctx.tlPred || ctx.tl;
    if (!tl) return null;
    const fm = D.moves[ctx.fast[1]], fm0 = D.moves[ctx.fast[0]];
    const tnMe = fm && fm.tn ? fm.tn : 1, tnYou = fm0 && fm0.tn ? fm0.tn : 1;
    // ⚠ 交代受けを狙えるのは**両者のノーマルアタックのターン数が同じ**で、
    //   かつ**周期がそろっている**ときだけ(2026-09-07タダシさん指示)。
    //   ターン数が違ったり、手動交代の0.5秒のラグでズレていると、
    //   相手がいつ撃つのかを読み切れない＝狙って合わせられない
    if (tnMe !== tnYou || !alignedAt(ctx, tl, p.tn)) return null;
    // ユーザーのSPがこの先いつ発動するか(まだ答えていない決断は「おまかせ」で回した予測)
    const hit = tl.find(t => t.tn > p.tn && t.ev[0].some(e => e.full !== undefined));
    if (!hit) return null;
    // **交代を入力できるのは自分のノーマルアタックの切れ目だけ**。
    // そこで交代すると、交代先が場に出るのは**その次のターン**なので、
    // **SPが発動するターンの1つ前が切れ目**でなければ間に合わない。
    // ⚠ 切れ目は**タイムラインの実際の行**で見る(cutAt・2026-09-10)。
    //   「ターン数の倍数」で見ると、SPを1発撃ったあと(周期がそこで仕切り直し)や0.5秒待ったあとに
    //   位相が1ターンずれて、**受けられる場面を弾き、受けられない場面を狙う**逆転が起きていた
    //   (2026-09-08の「1ターンずれ」修正と同じ種類の穴・精読で発覚)
    const at = hit.tn - 1;                       // 実戦の先行入力＝発動の0.5秒(1ターン)前
    if (at < 1 || !cutAt(tl.find(t => t.tn === at), 1)) return null;
    if (at < p.tn || at - p.tn > GB_PIVOT_WAIT) return null;   // 待ちすぎるなら普通に交代する
    const ok = { at, x: hit.tn };                // x=そのターンにSPが来るという読み(外れたら取り消す)
    if (ctx.ck(at) < ctx.swOk[1]) return null;   // 交代のクールタイムが明けていない
    const f = tl.find(t => t.tn === at);         // 待っているあいだに倒れないか
    if (!f || !f.state || f.state[1].hp <= 0) return null;
    const ev = hit.ev[0].find(e => e.full !== undefined);
    const ty = ev && ev.move ? MOVE_TYPE[ev.move] : null;
    const pk = ros[1][to].m && D.pokemon[ros[1][to].m.key];
    // ①そのSPに耐性がある控えなら、いちばん狙いどおりの交代受け
    if (ty && pk && PvpEngine.effectiveness(D, ty, pk.ty) < 1) return ok;
    // ②捨て駒受け: ユーザーの生き残り全員に負ける控えなら、もう働き場所が無いので受けに出してよい
    if (picks.every((_, u) => !st[0][u].alive || duelAt(u, to, null, null).winner === 0)) return ok;
    // ③**どうせ交代する場面**(strictでない)なら、耐性が無くても
    //   「その一撃で交代先が倒れない」ならタイミングを合わせるほうが得(タダシさんの主用途)。
    //   終盤の奇襲(strict)だけは、①②のどちらかを満たすときに限る
    if (strict) return null;
    const mv = ev && D.moves[ev.move];
    if (!mv) return null;
    const dRs = st[1][to].resume, dSt = PvpEngine.buildStats(D, ros[1][to].base);
    const dfn = { ...dSt, buffs: dRs && dRs.buffs ? dRs.buffs.slice() : [0, 0] };
    const hpTo = dRs ? dRs.hp : dSt.hp;
    return PvpEngine.damage(D, mv, sbuf(0, cur[0]), dfn) < hpTo ? ok : null;
  };
  // sd側が交代したとき、相手の打ちかけのノーマルアタック1発が交代先に入る(ダメージと相手のゲージ)
  const holdsIn = d => (d.shots || []).filter(x => x && x.hold).length;   // その側の答えに入っている「0.5秒待つ」の数
  const swapHit = (sd, to) => {
    const od = 1 - sd;
    const fm = D.moves[ros[od][cur[od]].pol.fast];
    if (!fm) return null;
    const aSt = PvpEngine.buildStats(D, ros[od][cur[od]].base);
    const aRs = st[od][cur[od]].resume;
    const att = { ...aSt, buffs: aRs && aRs.buffs ? aRs.buffs.slice() : [0, 0] };
    const dSt = PvpEngine.buildStats(D, ros[sd][to].base);
    const dRs = st[sd][to].resume;
    const dfn = { ...dSt, buffs: dRs && dRs.buffs ? dRs.buffs.slice() : [0, 0] };
    return { dmg: PvpEngine.damage(D, fm, att, dfn), mv: fm.n, eg: fm.eg || 0 };
  };
  // sd側の手動交代を実行する。withHit=false は両者同時交代(打ちかけの1発は無し)
  const doSwap = (sd, to, gt, withHit) => {
    const od = 1 - sd;
    if (sd === 0) went0 = cur[0];   // 自分から引っ込んだ=あとで戻ってくる(答えの温存の対象)
    gulpOff(st[sd][cur[sd]].resume);   // ウッウ: 場を離れると通常の姿に戻る(咥え直しが必要)
    // ⚠ 相手が交代の瞬間にSPアタックを投げていた(inflight)なら、打ちかけのノーマルアタックは存在しない
    //   (SPは切れ目でしか撃てない＝そのとき相手のノーマルアタックは着弾ずみ)。
    //   そのSPは次の対面の頭で交代先に当たるので、打ちかけの1発まで足すと二重になる(2026-09-10)
    if (withHit && !inflight[od]) {
      const hit = swapHit(sd, to);
      if (hit) {
        const maxB = PvpEngine.buildStats(D, ros[sd][to].base).hp;
        const rs = st[sd][to].resume || { hp: maxB, en: 0, buffs: [0, 0], stall: 0 };
        if (rs.hp - hit.dmg <= 0) {
          // ⚠ この1発で交代先のHPが尽きるなら、**出てきたその場で倒れる**(2026-09-22タダシさん確定のバトルルール)。
          //   それまではHPを1残して戦わせていた。次の対面を「交代の1ターンに1発が入って倒れた」だけの対面にする
          //   (swapKoRes)。ダメージと相手のゲージはそちらで入れるので、ここでは入れない
          swapKo = { side: sd, mv: hit.mv, dmg: hit.dmg, eg: hit.eg };
        } else {
          st[sd][to].resume = { ...rs, hp: rs.hp - hit.dmg };
          const ors = st[od][cur[od]].resume;
          if (ors) ors.en = Math.min(100, (ors.en || 0) + hit.eg);
          swapHitEv = { side: sd, mv: hit.mv, dmg: hit.dmg };   // 次の対面の頭に表示する
        }
      }
    }
    cur[sd] = to;
    swOk[sd] = gt + GB_SWAP_CD;
    newIn[sd] = true;
  };
  // ステータス(いまの能力変化込み・対面開始時点の近似)。AIの下読み用
  const sbuf = (sd, idx) => {
    const stt = PvpEngine.buildStats(D, ros[sd][idx].base);
    const rs = st[sd][idx].resume;
    return { ...stt, buffs: rs && rs.buffs ? rs.buffs.slice() : [0, 0] };
  };
  // ---- 下読みは**決断のたびに、その瞬間の状態から**やり直す(2026-08-19タダシさん指摘) ----
  // GBLは1手で形勢がひっくり返るので、対面の頭で1回読んだ結果を対面の終わりまで使い回すと、
  // 「もう勝てるようになっているのにシールドを温存し続ける」ような判断のズレが出る。
  // ov = { ov0, ov1 } … その瞬間のHP・ゲージ・能力変化。同じ状態なら計算し直さない(キャッシュのキー)
  // 飛んできたSPアタックを「防いだあと(ダメージ1)」「受けたあと(予測ダメージ)」の状態にする。
  // これを挟まないと、**当たる直前のHPのまま**下読みしてしまい、
  // 「いま食らう一撃を勘定に入れずに『まだ勝てる』と読む」ズレが出る
  const ovHit = (ov, sd, dmg, useSh) => {
    if (!ov) return null;
    const o = { ov0: { ...ov.ov0, buffs: (ov.ov0.buffs || []).slice() },
                ov1: { ...ov.ov1, buffs: (ov.ov1.buffs || []).slice() } };
    const k = sd ? 'ov1' : 'ov0';
    o[k].hp = Math.max(1, o[k].hp - dmg);
    // 防ぐならシールドを1枚使う。ここを減らさずに読むと「まだ2枚ある前提」で強気に読んでしまい、
    // 使っては読み直し…を繰り返してシールドを無駄打ちする(実測でAIが弱くなった)
    if (useSh) o[k]._sh = Math.max(0, (o[k]._sh != null ? o[k]._sh : shAt(sd)) - 1);
    return o;
  };
  const ovKey = ov => {
    if (!ov || (!ov.ov0 && !ov.ov1)) return '';
    const f = o => o ? [o.hp, o.en, (o.buffs || []).join('/'), o._sh].join(',') : '';
    return f(ov.ov0) + '|' + f(ov.ov1);
  };
  // 起点づくり(farm)の下読み: いまの対面、あいてはSPを1発も撃たなくても勝てるか。
  // 勝てるならノーマルアタックだけで倒してゲージをため、次の相手にSPを撃つ(基本戦術)
  const farmCache = {}, loseCache = {};
  const bfkCache = {};
  const aiFarmWin = (li, ov) => {
    const ck = li + '#' + ovKey(ov) + '#' + shSig();
    if (!(ck in farmCache)) {
      const R = { ...plainCfg(1, cur[1], ov && ov.ov1), timing: 'shots', shotPlan: [], shotRest: null };
      farmCache[ck] = PvpEngine.simulate(D, plainCfg(0, cur[0], ov && ov.ov0), R, SIMOPT).winner === 1;
    }
    return farmCache[ck];
  };
  // 後の戦況の下読み: いまの状態から、あいては(SPも使って)おまかせで通して負けるか
  const aiLosing = (li, ov) => {
    const ck = li + '#' + ovKey(ov) + '#' + shSig();
    if (!(ck in loseCache)) loseCache[ck] = duelAt(cur[0], cur[1], ov && ov.ov0, ov && ov.ov1).winner !== 1;
    return loseCache[ck];
  };
  // ---- 対面の頭(相手の新しいポケモンが出てきた場面)の交代基準 ----
  // 2026-08-18タダシさんが伝えた詳細な基準をそのまま実装したもの。
  // 「対応力の高いほう」＝ その相手に勝てる幅(残HP・削り)＋わざのタイプの広さ＋耐久 で決める
  // 「対応力の高いほう」＝**まず1対1の勝率（シールドの持ち方を総当たりした勝ち数）**
  // (2026-08-19タダシさん指示: どちらも倒せる状況では「安定して倒せる」＝勝率の高いほうを出す)。
  // 勝率が同じくらいのときだけ、勝ち幅・わざのタイプの広さ・耐久で比べる
  const aiAdaptive = (list, ov) => {
    let best = null;
    for (const { k, r } of list) {
      const margin = 500 * (1 - r.final[0].hp / r.final[0].hpMax) + 500 * (r.final[1].hp / r.final[1].hpMax);
      const P = ros[1][k];
      const types = new Set([P.pol.fast].concat(P.pol.charged || [])
        .map(id => D.moves[id] && D.moves[id].t).filter(Boolean));
      const s2 = PvpEngine.buildStats(D, P.base);
      const w = aiWinRate(k, ov && ov.ov0, null);
      const sc = w.rate * 1e6 + margin + types.size * 60 + s2.def * s2.hp / 1000;
      if (!best || sc > best.sc) best = { k, sc };
    }
    return best ? best.k : null;
  };
  // ①どっちもどっちの対面で、**控えの2匹がどちらもユーザーの初手に強い**なら、
  //   対応力の高いほうへ**即座に交代**する(五分の対面に付き合わず、有利を取りにいく)
  const aiEvenSwitch = (li, ov) => {
    const r = duelAt(cur[0], cur[1], ov && ov.ov0, ov && ov.ov1);
    if (r.winner === 0 || r.winner === 1) return null;   // 勝ち負けがはっきりしている＝五分ではない
    const bench = benches(1);
    if (bench.length < 2) return null;
    const wins = bench.map(k => ({ k, r: duelAt(cur[0], k, ov && ov.ov0, null) }))
      .filter(x => x.r.winner === 1);
    if (wins.length !== bench.length) return null;       // 「2匹ともユーザーの初手に強い」が条件
    return aiAdaptive(wins, ov);
  };
  // ②AIの初手がユーザーの初手に**弱く**、かつ**控えの2匹のうち片方が明らかに弱い**なら、
  //   交代せず残って戦う(残る1匹の答えを安売りしない)。
  //   このとき**シールドは使わない**——不利な状況で無理に受けても非効率だから(タダシさん指示・重要)。
  //   「明らかに弱い」＝その控えでも負け、しかもユーザーのポケモンが半分以上HPを残す
  const weakCache = {};
  const aiStayWeak = (li, ov) => {
    const ck = li + '#' + ovKey(ov) + '#' + shSig();
    if (!(ck in weakCache)) {
      let v = false;
      if (aiLosing(li, ov)) {
        const bench = benches(1);
        v = bench.length >= 2 && bench.some(k => {
          const r = duelAt(cur[0], k, ov && ov.ov0, null);
          return r.winner !== 1 && r.final[0].hp >= r.final[0].hpMax * 0.5;
        });
      }
      weakCache[ck] = v;
    }
    return weakCache[ck];
  };
  // チーム文脈での「ここでシールドを使う価値」(2026-08-18タダシさん指示):
  // ユーザー側の場にいないポケモン(あとで戻ってくる)に勝てるAIの控えが**1匹しかいない**なら、
  // その1匹を後の対面のために温存したい＝いまの対面はシールドを使ってでも確実に突破して場を取る。
  // (例: ユーザーの初手が引っ込んだ。AIの3匹目がその初手に弱いなら、初手処理はAIの初手の役目。
  //  だから交代先のいまの対面はシールドで確実に勝ち切るのが正解)
  // 使う条件は**「シールドを使えば取れるが、使わないと取れない対面」だけ**(2026-08-18タダシさん指示。
  // 軸は「シールドを使えば突破できる対面で、ユーザーの動きに合わせて使う」なので、
  // **使わなくても突破できるなら使わない**)。控えの2匹ともが勝てるなら急所ではないので、
  // ふつうの判断に任せる(温存なら無理に使わない)。
  // 勝てない対面でまで使わない(そこはシールドを後続に残す既存ルールが受け持つ)
  // 「SPを1発入れてから交代すれば裏が勝てる」か(2026-08-18タダシさん指示)。
  // ユーザーが交代してきたが、AIの裏はそのままではそこまで有利にならない。
  // でも**いまのポケモンで少し居残ってSPを撃ってから**下がれば、削り(と能力変化)のぶんで
  // 裏が有利に戦える——そのときは撃つために残る。返り値は撃つべきわざのid(なければnull)。
  // p には決断の時点の状態(st0/st1・HP・ゲージ・能力変化・シールドの残り)が入っている
  const aiSpThenSwap = (ctx, p) => {
    if (!p || !p.st0 || !p.st1) return null;
    const bench = benches(1);
    if (!bench.length || !ctx.spList[1].length) return null;
    const ov1 = { hp: p.st1.hp, en: p.st1.en, buffs: p.st1.b.slice(), stall: 0 };
    const nowOv0 = { hp: p.st0.hp, en: p.st0.en, buffs: p.st0.b.slice(), stall: 0 };
    // いまのまま下がっても勝てる控えがいるなら、この判断は要らない(ふつうの交代でよい)
    if (bench.some(k => duelAt(cur[0], k, nowOv0, null).winner === 1)) return null;
    const att = { ...PvpEngine.buildStats(D, ros[1][cur[1]].base), buffs: p.st1.b.slice() };
    const dfn = { ...PvpEngine.buildStats(D, ros[0][cur[0]].base), buffs: p.st0.b.slice() };
    // 撃てるSPを、軽いほうから試す(同じ効果なら消費が少ないほうがよい)
    const list = ctx.spList[1].map(id => ({ id, m: D.moves[id] }))
      .filter(x => x.m && x.m.e <= p.st1.en).sort((a, b) => a.m.e - b.m.e);
    for (const { id, m } of list) {
      // ユーザーにシールドが残っていればダメージは1。ただし能力変化は防がれても入る
      const dealt = p.st0.sh > 0 ? 1 : PvpEngine.damage(D, m, att, dfn);
      const nb = p.st0.b.slice();
      if (m.bf && m.bt === 'opponent') {   // 相手の能力を下げるわざ(がんせきふうじ等)
        const sc = m.bc == null ? 1 : m.bc;
        nb[0] = Math.max(-4, nb[0] + m.bf[0] * sc);
        nb[1] = Math.max(-4, nb[1] + m.bf[1] * sc);
      }
      const ov0 = { hp: Math.max(1, p.st0.hp - dealt), en: p.st0.en, buffs: nb, stall: 0 };
      if (bench.some(k => duelAt(cur[0], k, ov0, null).winner === 1)) return id;
    }
    return null;
  };
  // ---- ユーザーの控えの裏読み(予測)。実際の控えは見ない ----
  // 見えているポケモンの組み合わせごとに1回だけ作って使い回す
  const predCache = {};
  const aiPredict = () => {
    // HARD(omni): 裏読みではなく**実物の控え**をそのまま使う(手の内を知っているので予測が要らない)。
    // わざも画面の欄の具体値。確率は等分(どれを出してくるかまでは決め打ちしない)
    if (ai.omni) {
      const rest = benches(0);
      const ck = 'omni:' + rest.join(',');
      if (!(ck in predCache)) predCache[ck] = rest.map(i => ({
        k: picks[i].m.key, s: !!picks[i].m.shadow, f: picks[i].pol.fast,
        c1: (picks[i].pol.charged || [])[0] || null, c2: (picks[i].pol.charged || [])[1] || null,
        p: 1 / rest.length }));
      return predCache[ck];
    }
    // 見せ合いルール(2026-09-05): 相手の6匹は知っているので、候補は**その6匹のうち、まだ
    // 場に出ていないもの**に絞られる。どの3匹を選出したかまでは分からないので確率は等分。
    // わざは見せ合いでは見えないので、環境の定番構成だと想定して読む
    if (sdOn()) {
      const ck2 = 'sd:' + [...seen[0]].sort().join(',');
      if (!(ck2 in predCache)) {
        const shown = new Set([...seen[0]].map(i => picks[i].m.key));
        const rows2 = sdList('my').map(i => SD.my[i]).filter(m => !shown.has(m.key)).map(m => {
          const d = mockDefaultMoves(m.key, !!m.shadow);
          return { k: m.key, s: !!m.shadow, f: d.fast, c1: d.c1, c2: d.c2 };
        });
        rows2.forEach(r => { r.p = 1 / (rows2.length || 1); });
        predCache[ck2] = rows2;
      }
      return predCache[ck2];
    }
    const ck = [...seen[0]].sort().join(',');
    if (ck in predCache) return predCache[ck];
    const shownIdx = [...seen[0]];
    const shownKeys = shownIdx.map(i => picks[i].m.key);
    const shownSet = new Set(shownKeys);
    const profs = shownKeys.map(k => gbTypeProf(k));
    // 見えている「裏」のポケモン(初手以外)。ABB/ABAの読みに使う
    const back = shownIdx.filter(i => i !== 0)[0];
    const backProf = back != null ? gbTypeProf(picks[back].m.key) : null;
    const rows = [], usedK = new Set();
    gbMetaPool().slice(0, GB_PRED_TOP).forEach((m, idx) => {
      if (shownSet.has(m.k)) return;
      // 環境リストは通常とシャドウが別の行なので、予測では**同じポケモンとしてまとめる**
      // (分けると同じ名前が2つ並び、確率も割れてしまう)。順位が上のほうを代表にする
      if (usedK.has(m.k)) return;
      usedK.add(m.k);
      const q = gbTypeProf(m.k);
      let sc = (GB_PRED_TOP - idx) / GB_PRED_TOP;   // ①採用率(順位が上ほど高い)
      let comp = 0, n = 0;                           // ②相性の補完
      for (const r of profs) for (const t of r.weak) {
        n++;
        if (q.res.has(t)) comp += 1;                 // 見えている子の弱点を受けられる＝組まれやすい
        else if (q.weak.has(t)) comp -= 0.6;         // 同じ弱点が重なる＝組まれにくい
      }
      if (n) sc += 0.9 * (comp / n);
      if (backProf) {                                // ③ABB: 裏の役割が似ていると、残りも似た役割
        const same = [...q.res].filter(t => backProf.res.has(t)).length;
        const tot = new Set([...q.res, ...backProf.res]).size || 1;
        sc += 0.35 * (same / tot);
      }
      rows.push({ k: m.k, s: !!m.s, f: m.f, c1: m.c1, c2: m.c2, sc: Math.max(0.01, sc) });
    });
    rows.sort((a, b) => b.sc - a.sc);
    const top = rows.slice(0, GB_PRED_N);
    // 確率にする。素の点数の比だとほぼ横並び(19〜24%)になって読みが効かないので、
    // 差を強調してから正規化する(それでも断定はせず、あくまで重み)
    top.forEach(r => { r.w = Math.exp(r.sc * 3); });
    const sum = top.reduce((t, r) => t + r.w, 0) || 1;
    top.forEach(r => { r.p = r.w / sum; });
    predCache[ck] = top;
    return top;
  };
  // 予測した相手に対する強さ(シミュではなく軽い式。優先度の低いタイブレークなので精度より速さ)
  const predCache2 = {};
  const aiPredScore = k => {
    // omniのときは「見えた順」ではなく控えの実物でキーを作る(倒れて控えが減ったら読み直す)
    const ck = k + '|' + (ai.omni ? 'omni:' + benches(0).join(',')
      : (sdOn() ? 'sd:' : '') + [...seen[0]].sort().join(','));
    if (ck in predCache2) return predCache2[ck];
    const list = aiPredict();
    const P = ros[1][k];
    const me = { ...PvpEngine.buildStats(D, P.base), buffs: [0, 0] };
    let s = 0;
    for (const c of list) {
      const foe = { ...PvpEngine.buildStats(D, ptRoughBase(c.k, !!c.s)), buffs: [0, 0] };
      const mp = movePool(c.k);
      const mine = ptBestDpt([P.pol.fast], P.pol.charged || [], me, foe);
      const theirs = ptBestDpt(c.f ? [c.f] : mp.fasts,
        [c.c1, c.c2].filter(Boolean).length ? [c.c1, c.c2].filter(Boolean) : mp.chargeds, foe, me);
      if (!mine || !theirs) continue;
      s += c.p * Math.min(2.5, (me.hp / theirs) / (foe.hp / mine));
    }
    predCache2[ck] = s;
    return s;
  };
  // 倒されたあと「次に誰を出すか」(2026-08-18タダシさん指示・基本理念「効率よく行動する」)。
  // 順番は次のとおり:
  //  ①**起点にできる候補**をさがす＝いまのユーザーのポケモンを**SPアタックを1発も撃たずに**倒せて、
  //    かつ**撃ち返されても痛手にならない**(ユーザーのいまのゲージで撃てるSPが、その候補の残りHPの
  //    40%未満)。ここに入るなら、有利不利にかかわらず出してよい＝ノーマルアタックだけで倒してためる
  //  ②起点にできる候補が複数なら **まだ見せていない3匹目は温存**して、すでに見せたポケモンから出す
  //    (手の内を隠す。タダシさん指示)
  //  ③**ノーマルアタックのチャージ効率が高いほう**(1ターンあたりのゲージ増)。
  //    起点づくりの目的はゲージをためることなので、より多くためられるポケモンが向いている
  //    (2026-08-18タダシさん指示)
  //  ④チャージ効率が同じくらい(15%以内)なら **被ダメージが少ないほう**を出す
  //    (相手のノーマルアタックとSPアタックの両方で見る)
  //  ⑤**ユーザーの控えの裏読み**(採用率・相性の補完・並びの型からの予測)。断定できない読みなので
  //    **重みをいちばん小さく**する(2026-08-18タダシさん指示)＝上の基準が拮抗したときだけ効く
  //  ②〜⑤は**順番に比べるのではなく点数を足して比べる**。順番待ちだと②でほぼ決着してしまい、
  //  ⑤に順番が回ってこない(実測: 候補が並ぶ30場面すべてが②〜④で決着し、⑤の出番は0回だった)
  //  ⑥起点にできる候補が無ければ、従来どおり「その相手にいちばん強い1匹」を出す
  const aiNextPick = rest => {
    if (!rest || !rest.length) return null;
    if (rest.length === 1) return rest[0];
    const u = cur[0], P0 = ros[0][u];
    // 同じターンにこちらも倒れて、相手が出し直す前(cur[0]が未確定)なら順番どおりに任せる
    if (!P0 || !st[0][u]) return null;
    const uRs = st[0][u].resume;
    const uEn = uRs ? (uRs.en || 0) : 0;
    const att = { ...PvpEngine.buildStats(D, P0.base), buffs: uRs && uRs.buffs ? uRs.buffs.slice() : [0, 0] };
    const uFast = D.moves[P0.pol.fast];
    const uSp = (P0.pol.charged || []).map(id => D.moves[id]).filter(Boolean);
    const rows = rest.map(k => {
      const stK = PvpEngine.buildStats(D, ros[1][k].base);
      const rsK = st[1][k].resume;
      const dfn = { ...stK, buffs: rsK && rsK.buffs ? rsK.buffs.slice() : [0, 0] };
      const hpK = rsK ? Math.max(1, rsK.hp) : stK.hp;
      // 被ダメージ: ノーマルアタック(1ターンあたり)とSPアタック(いちばん痛い1発)を残HP比で見る
      const fd = uFast ? PvpEngine.damage(D, uFast, att, dfn) / (uFast.tn || 1) : 0;
      const sdMax = uSp.length ? Math.max(...uSp.map(m => PvpEngine.damage(D, m, att, dfn))) : 0;
      // いまのゲージで実際に撃てるSPの痛さ(これが小さければ「撃たれても痛手にならない」)
      const nowSp = uSp.filter(m => m.e <= uEn);
      const sdNow = nowSp.length ? Math.max(...nowSp.map(m => PvpEngine.damage(D, m, att, dfn))) : 0;
      // SPを1発も撃たずに倒しきれるか(＝起点にできるか)
      const R = { ...plainCfg(1, k), timing: 'shots', shotPlan: [], shotRest: null };
      const farm = PvpEngine.simulate(D, plainCfg(0, u), R, SIMOPT).winner === 1;
      const r = duel(u, k);
      const win = r.winner === 1;
      const margin = 500 * (1 - r.final[0].hp / r.final[0].hpMax) + 500 * (r.final[1].hp / r.final[1].hpMax);
      // チャージ効率＝1ターンあたりのゲージ増(起点づくりに向いているかの本体)
      const myFast = D.moves[ros[1][k].pol.fast];
      const gain = myFast ? (myFast.eg || 0) / (myFast.tn || 1) : 0;
      return { k, farm, safe: sdNow < GB_FARM_HURT * hpK, take: fd / hpK * 100 + sdMax / hpK * 50,
        gain, shown: seen[1].has(k), win, margin };
    });
    const farmers = rows.filter(r => r.farm && r.safe);
    if (farmers.length) {
      // ③チャージ効率は「同じくらい(15%以内)」なら横並びとして④被ダメージで決める
      // **順番に比べるのではなく点数で決める**(2026-08-18)。
      // 順番待ちだと、上の基準(とくに「3匹目の温存」)でほぼ決着してしまい、
      // 優先度の低い⑤裏読みに**一生順番が回ってこない**(実測で256編成中0回だった)。
      // 点数なら、上の基準が拮抗したときにだけ裏読みが結論を動かせる
      const top = Math.max(...farmers.map(r => r.gain));
      const score = r =>
        (r.shown ? GB_W_SHOWN : 0)                                  // ②見せていない3匹目の温存(最重視)
        + (top > 0 ? r.gain / top : 0) * GB_W_GAIN                  // ③チャージ効率
        - r.take * GB_W_TAKE                                        // ④被ダメージ
        + aiPredScore(r.k) * GB_W_PRED;                             // ⑤裏読み(重みは小さく)
      farmers.sort((a, b) => score(b) - score(a) || a.margin - b.margin);
      return farmers[0].k;
    }
    // ④起点にできないなら、その相手にいちばん強い1匹で受ける
    // 起点にできる候補が無いときは「その相手にいちばん強い1匹」。
    // **勝敗が並んだら勝率(シールド総当たり)が高いほう＝安定して倒せるほう**を出す
    // (2026-08-19タダシさん指示)。それも並んだら裏読みで決める(優先度は最低)
    const wr = k => aiWinRate(k, null, null);
    const rateTie = (x, y) => Math.abs(wr(x.k).rate - wr(y.k).rate) < 0.01;
    const marginTie = (x, y) => Math.abs(x.margin - y.margin) <= GB_MARGIN_TIE;
    const best = rows.slice().sort((a, b) => (b.win ? 1 : 0) - (a.win ? 1 : 0)
      || (rateTie(a, b) ? 0 : wr(b.k).rate - wr(a.k).rate)   // 安定して倒せるほう
      || (marginTie(a, b) ? 0 : b.margin - a.margin)
      || aiPredScore(b.k) - aiPredScore(a.k)
      || b.margin - a.margin)[0];
    return best ? best.k : null;
  };
  const shvCache = {};
  const teamShieldValue = (li, ov, freeOv) => {
    const ck = li + '#' + ovKey(ov) + '#' + ovKey(freeOv) + '#' + shSig();
    if (!(ck in shvCache)) {
      let v = null;
      // ユーザーの控えは**一度でも場に出たもの**だけ数える(まだ見ていないポケモンは知らない)
      const myBench = benches(1), userOff = revealed0();
      // シールド無しでも取れる対面なら、そもそも使う必要がない
      // 「使わなくても取れる対面」か＝この一撃を受けたあと、以後もシールド無しで勝てるか
      const fo = freeOv || ov;
      const freeWin = () => PvpEngine.simulate(D, plainCfg(0, cur[0], fo && fo.ov0),
        { ...plainCfg(1, cur[1], fo && fo.ov1), shields: 0 }, SIMOPT).winner === 1;
      if (myBench.length && userOff.length && shAt(1) > 0 && !aiLosing(li, ov) && !freeWin()) {
        for (const u of userOff) {
          let winners = 0;
          for (const k of myBench) if (duelAt(u, k).winner === 1) winners++;
          if (winners === 1) { v = 'use'; break; }
        }
      }
      shvCache[ck] = v;
    }
    return shvCache[ck];
  };
  // ---- HARD専用: シールドの使い先を総当たりで最後まで読む(2026-08-30タダシさん指示) ----
  // HARDは「コンピュータができる限りの最適な行動」が前提。いま防ぐか・あとの一撃のために
  // 取っておくかを、残り枚数の使い先(この先の何発目を防ぐか)の全組み合わせで
  // 対面の最後までシミュレートして決める。デバフが重なって後の一撃ほど痛くなる相手
  // (サイコファング連打など)では、個別ルールを書かなくても
  // 「安い序盤を受けて高い終盤を防ぐ」が自動で正解になる。
  // 視野はこの先6発(1つの対面でSPが6発を超えることはまず無い)
  const SH_HORIZON = 6;
  const shPlansOf = n => {   // 「この先の何発目を防ぐか」の全組み合わせ(要素数はn枚まで)
    const out = [[]];
    const rec = (start, acc) => {
      if (acc.length >= n) return;
      for (let i = start; i <= SH_HORIZON; i++) { const a = acc.concat(i); out.push(a); rec(i + 1, a); }
    };
    rec(1, []);
    return out;
  };
  // その状態から使い先の最良の結末を点数化する。勝ち＝残りHP＋残した枚数の持ち越し価値 ／
  // 負け＝相手をどれだけ削れたか＋持ち越し価値。持ち越し価値は「1枚＝最大HPの30%ぶんの一撃を
  // 防げる権利」(GB_SHIELD_BIG)で、バトルがこの対面で終わるなら0
  const shAllocCache = {};
  const shAllocScore = (li, ov) => {
    const ck = li + '#' + ovKey(ov) + '#' + shSig();
    if (ck in shAllocCache) return shAllocCache[ck];
    const sh1 = ov && ov.ov1 && ov.ov1._sh != null ? ov.ov1._sh : shAt(1);
    let best = -Infinity;
    for (const plan of shPlansOf(sh1)) {
      const r = PvpEngine.simulate(D, plainCfg(0, cur[0], ov && ov.ov0),
        { ...plainCfg(1, cur[1], ov && ov.ov1), shieldPlan: plan }, SIMOPT);
      const F = r.final;
      let sc;
      if (r.winner === 1) {
        const carry = benches(0).length ? GB_SHIELD_BIG * F[1].hpMax : 0;
        sc = 1e6 + F[1].hp + carry * F[1].shields;
      } else {
        const carry = benches(1).length ? GB_SHIELD_BIG * F[1].hpMax : 0;
        sc = (F[0].hpMax - F[0].hp) + carry * F[1].shields;
      }
      if (sc > best) best = sc;
    }
    shAllocCache[ck] = best;
    return best;
  };
  // あいてのAIの自動回答(ansに答えがあればそちらが優先される)。
  // **下読みは決断のたびに、その瞬間の状態(p.st0/p.st1)から読み直す**(2026-08-19タダシさん指摘)
  // 決断のたびに、**その瞬間のシールドの残り枚数**を控えてから下読みに入る(2026-09-05修正)。
  // これが無いと、控えの評価だけ「対面開始時の枚数」のままになる
  const aiAnswer = (p, ctx) => {
    shNow[0] = p.st0 && p.st0.sh != null ? p.st0.sh : null;
    shNow[1] = p.st1 && p.st1.sh != null ? p.st1.sh : null;
    let a;
    try { a = aiAnswerAt(p, ctx); } finally { shNow[0] = shNow[1] = null; }
    return aiHoldCare(p, ctx, a);
  };
  // ---- 交代受けを警戒して 0.5秒(1ターン)待ってから撃つ(たまに・2026-09-08タダシさん指示) ----
  // ユーザーは**あいてのSPが発動するターンに交代**すると、その一撃を控えに受けさせられる(交代受け)。
  // 外す方法は**1ターン何も打たずに待って周期を1つずらす**ことだけ(ノーマルアタックを足しても周期は同じ)。
  // **でも毎回きっちり外すと「絶対に引っかからないコンピュータ」**になって実戦っぽくないので、
  // **バトルごとの癖(RB.rseed)で警戒する率を決めて、たまにだけ外す**。
  // **HARDだけの動き**(NORMAL・EASYは警戒しない＝いつでも引っかかる)
  const aiHoldCare = (p, ctx, a) => {
    if (!a || !ai.omni || p.kind !== 'sp' || p.w || !ctx.swTo[0].length || !ctx.spHit) return a;
    if (a.a !== 'fire' && a.a !== 'opt' && a.a !== 'auto') return a;   // ためてブラフはそのまま
    if (!alignedAt(ctx, ctx.tl, p.tn)) return a;   // 周期がずれている＝そもそも交代受けされない
    const f0 = D.moves[ctx.fast[0]], f1 = D.moves[ctx.fast[1]];
    const tn0 = f0 && f0.tn ? f0.tn : 1, tn1 = f1 && f1.tn ? f1.tn : 1;
    if (tn0 !== tn1 || tn0 < 2) return a;         // ターン数がちがう・0.5秒わざどうしは対象外
    const hit = ctx.spHitTl(p, a);                // その答えで撃つと、当たるのは何ターン目か
    // 受けられるのは「発動ターンの1つ前がユーザーの切れ目」のとき(切れ目は実際の行で見る・cutAt)
    const cutBefore = h => h.tn != null && h.tn >= 2 && cutAt(h.tl.find(t => t.tn === h.tn - 1), 0);
    if (!cutBefore(hit)) return a;                // もう切れ目から外れている
    // 警戒度は0〜3(バトルごとの癖)。**0なら一度も警戒しない**＝そのバトルはよく決まる相手になる
    const care = gbCoin('pvcare:' + RB.rseed) % 4;
    const roll = gbCoin('pvhold:' + RB.rseed + ':' + ctx.li + ':' + p.seq + ':' + p.tn) % 4;
    if (roll >= care) return a;
    const held = { a: 'hold1', mv: a.mv || null };
    const h2 = ctx.spHitTl(p, held);
    return h2.tn != null && !cutBefore(h2) ? held : a;   // 待って本当に外れるときだけ
  };
  // ---- 投げようとしたSPは引っ込められない(2026-09-07タダシさん指摘で追加) ----
  // ユーザーが**自分から交代した直後**(ctx.chase)に、あいてが毎回きっちり合わせ返して交代すると、
  // **交代受け(ユーザーがSPの発動に合わせて交代する)が一度も成立しない**(実測で成功率0%だった)。
  // 実戦では、ゲージがたまっている側は**もう撃つ入力をしている**ので、合わせ返しより発射を選ぶ。
  // 確率は**60 ＋ いまのゲージ×0.4**（ゲージが撃てる量に届いているときだけ）。
  // タダシさんの説明どおり **消費の重いわざほど発射寸前のゲージが100に近い＝撃ちにいく確率も高い**
  // ので、重いわざを構えている相手ほど交代受けが決まる(デカハンマー60なら84%以上・満タンで100%)。
  // ⚠ 「ゲージがたまっているのに、その場では撃つ気が無かった」ぶんだけ外す＝**たまに外れる**
  //   （あいてが絶対に引っかからないのは実戦っぽくない・タダシさん指示）。
  // キーに対面(li)だけを使うので、**交代の判断とSPの判断で必ず同じ答え**になる
  const aiThrown = (ctx, en) => {
    if (!ctx.chase || en == null) return false;
    if (!ctx.spList[1].length || en < ctx.cost[1]) return false;
    return gbCoin('thrown:' + RB.rseed + ':' + ctx.li) % 100 < Math.min(100, 60 + en * 0.4);
  };
  const aiAnswerAt = (p, ctx) => {
    // その瞬間のHP・ゲージ・能力変化・**シールドの残り枚数**。
    // 枚数まで入れないと「相手はまだ2枚持っている」と読んで、AIが弱気になる(実測で判明)
    const nowOv = p.st0 && p.st1 ? {
      ov0: { hp: p.st0.hp, en: p.st0.en, buffs: p.st0.b.slice(), stall: 0, _sh: p.st0.sh },
      ov1: { hp: p.st1.hp, en: p.st1.en, buffs: p.st1.b.slice(), stall: 0, _sh: p.st1.sh } } : null;
    // ---- **ためる判断は、相手(ユーザー)のHPとゲージを見てから**(2026-09-06タダシさん指示・NORMAL以上で絶対) ----
    // 相手がSPを撃てる状態なのに悠長にためていると、こちらが一方的に削られる
    // (実例: ドオーがゲージ90までためて撃たず、そのあいだに相手のイカサマが飛んできた)。
    // **「ゲージがたまってSPを撃たれる直前」まで含める**(ノーマルアタックあと1発で届くなら、
    // もう撃たれる直前と見る)。バトルはなるべく効率よく、が基本なので、
    // ここでためるのは無駄どころか**負け筋**になる
    const userThreat = () => {
      if (!p.st0 || !p.st1) return false;
      const att = { ...PvpEngine.buildStats(D, ros[0][cur[0]].base), buffs: p.st0.b.slice() };
      const dfn = { ...PvpEngine.buildStats(D, ros[1][cur[1]].base), buffs: p.st1.b.slice() };
      const uf = D.moves[ctx.fast[0]];
      const en = (p.st0.en || 0) + (uf ? (uf.eg || 0) : 0);   // あと1発ぶん先まで見る
      const hit = (ctx.spList[0] || []).map(id => D.moves[id])
        .filter(m => m && m.e <= en).map(m => PvpEngine.damage(D, m, att, dfn));
      return hit.length ? Math.max(...hit) >= GB_FARM_HURT * p.st1.hp : false;
    };
    // **相手がSPを撃てるようになるまで、こちらのノーマルアタック何発ぶんか**(2026-09-06)。
    // ためる・撃たないの判断は**ここで打ち切る**——タダシさんの言う
    // 「相手のゲージがたまってSPを撃たれる直前に、こちらのSPでトドメをさす」を式にしたもの。
    // これが無いと「20発ためる」のような長い待ちを選び、そのあいだに撃たれる(実際に踏んだ)
    const untilUserSp = () => {
      const uf = D.moves[ctx.fast[0]], mf = D.moves[ctx.fast[1]];
      if (!p.st0 || !uf || !mf || !ctx.cost[0]) return Infinity;
      const need = ctx.cost[0] - (p.st0.en || 0);
      if (need <= 0) return 0;                                   // もう撃てる
      const ut = Math.ceil(need / (uf.eg || 1)) * (uf.tn || 1);   // 相手が撃てるまでのターン数
      return Math.floor(ut / (mf.tn || 1));                      // こちらのノーマル何発ぶんか
    };
    // **もう倒されてもおかしくないか**(2026-09-07タダシさん指示)。
    // 「相手がいま撃てるSPを受けたら倒れる」「相手のノーマルアタック3発で倒れる」のどちらかなら true。
    // この状況では**ためる・脅威づくり(ためてブラフ)より、撃てるうちに撃つのが正しい**
    // ——撃たないまま倒されたら、ためたゲージごと無駄になる
    const aboutToDie = () => {
      if (!p.st0 || !p.st1) return false;
      const att = { ...PvpEngine.buildStats(D, ros[0][cur[0]].base), buffs: p.st0.b.slice() };
      const dfn = { ...PvpEngine.buildStats(D, ros[1][cur[1]].base), buffs: p.st1.b.slice() };
      const uf = D.moves[ctx.fast[0]];
      if (uf && PvpEngine.damage(D, uf, att, dfn) * 3 >= p.st1.hp) return true;
      const sp = (ctx.spList[0] || []).map(id => D.moves[id]).filter(m => m && m.e <= (p.st0.en || 0));
      return sp.length ? Math.max(...sp.map(m => PvpEngine.damage(D, m, att, dfn))) >= p.st1.hp : false;
    };
    // ユーザーがまだ交代できない(クールタイムが20秒以上残っている)か。
    // 交代の判断で使っているものと同じ式(GB_LOCK_MIN)
    const userLocked = () => ctx.swOk[0] - (p.ck != null ? p.ck : ctx.base + p.tn) >= GB_LOCK_MIN;
    // **控えが「ノーマルアタックだけで、いまのユーザーのポケモンを倒し切れて、
    //   しかも自分のHPを60%以上残せる」か**(2026-09-07タダシさん指示)。
    // これが成り立つなら、通らないわざをここで撃つより、倒されてから後続でゲージをためたほうが得
    const benchFarmKill = () => {
      const ck = 'bfk#' + cur[0] + '#' + ovKey(nowOv) + '#' + shSig();
      if (!(ck in bfkCache)) {
        let ok = false;
        for (const idx of benches(1)) {
          const R = { ...plainCfg(1, idx), timing: 'shots', shotPlan: [], shotRest: null };
          const r = PvpEngine.simulate(D, plainCfg(0, cur[0], nowOv && nowOv.ov0), R, SIMOPT);
          if (r.winner === 1 && r.final[1].hp >= GB_BENCH_HP * r.final[1].hpMax) { ok = true; break; }
        }
        bfkCache[ck] = ok;
      }
      return bfkCache[ck];
    };
    if (p.kind === 'sp') {
      // ---- 交代受け: **投げたSPは引っ込められない**(2026-09-07タダシさん指摘で追加) ----
      // ユーザーが交代した直後の対面で、あいてのゲージがたまっているなら、
      // あいては**もう撃つ入力をしていた**とみなして、そのまま撃つ。
      // 確率は**ゲージが100に近いほど高い**——タダシさんの説明どおり、
      // **消費の重いわざほどゲージは100の近くに居座るので、交代受けが決まりやすい**。
      // ⚠ これが無いと、あいてが交代を見てから撃つのをやめられるので
      //   **交代受けが一度も決まらない**(実測で0%だった)
      if (p.seq === 0 && p.tn <= 2 && p.en != null && aiThrown(ctx, ctx.enAt[1])) {
        const av = ctx.spList[p.side].map(id => ({ id, m: D.moves[id] }))
          .filter(x => x.m && x.m.e <= p.en).sort((x, y) => y.m.e - x.m.e)[0];
        if (av) return { a: 'fire', mv: av.id };
      }
      // EASY(spam): SPアタックは撃てるようになったら**すぐ撃つ**。ただし
      // 2本持っていても**消費の軽いわざしか使わない**(入門向けの相手)。
      // 「反応がノーマルアタック1発ぶんおくれる」案は不採用(2026-08-20タダシさん指示。
      // 初心者のレートでも画面連打は常にするので、撃てるようになってからの遅れは実態に合わない)。
      // タイミングをエンジンの最適(auto)に任せず、この場で名指しして即撃ちする
      if (ai.spam) {
        const av = ctx.spList[p.side].map(id => ({ id, m: D.moves[id] }))
          .filter(x => x.m && x.m.e <= (p.en != null ? p.en : 0)).sort((a, b) => a.m.e - b.m.e)[0];
        return av ? { a: 'fire', mv: av.id } : { a: 'auto' };
      }
      // **ノーマルアタックだけで倒しきれる相手にはSPを撃たない**(2026-08-20タダシさん指示)。
      // 残りHPわずかな相手にSPを使うのはもったいない・ふつうはやらない。
      // 条件は「撃たなくても倒しきれる」＋「相手のSPも飛んでこない」。ゲージは次の対面へ持ち越す。
      // **確定自己バフSPの即打ち(2026-08-19)よりもこちらを優先**する(実例: HPわずかなウッウに
      // モルペコがオーラぐるまを撃っていた。バフ即打ちルールが先に効いていたため)
      if ((ai.sw || ai.farm) && ctx.finishNoSp && ctx.finishNoSp(p)) {
        // 「撃たない」と決め切ってよいのは、**相手がこの先SPを撃てないとき**だけ。
        // 撃てるようになるなら、その**直前まで**引っぱってから撃つ(ゲージを捨てない・撃たれない)
        const u = untilUserSp();
        if (u === Infinity) return { a: 'hold' };
        if (u <= 1) return { a: 'auto' };
        return { a: 'wait', n: u - 1 };
      }
      // ---- **倒しきれるなら、倒しきれる中でいちばん軽いわざ**(2026-09-06タダシさん報告で追加) ----
      // 「こちらの残りHPが少ないのに大技を撃ってくる」のは実戦ではありえない動き。
      // 重いわざは決め手が要るときのもので、軽いわざで足りるならそれで倒すのが効率。
      // 防がれても、軽いわざならゲージの痛手が小さく、シールドを1枚剥がせる。
      // **ためてブラフのセオリー・確定バフの即打ち・起点づくりより先**に見る(倒せるなら倒すのが最善)
      if (p.st0 && p.st1) {
        const att0 = { ...PvpEngine.buildStats(D, ros[1][cur[1]].base), buffs: p.st1.b.slice() };
        const dfn0 = { ...PvpEngine.buildStats(D, ros[0][cur[0]].base), buffs: p.st0.b.slice() };
        const en0 = p.en != null ? p.en : 0;
        const kill = ctx.spList[p.side].map(id => ({ id, m: D.moves[id] }))
          .filter(x => x.m && x.m.e <= en0 && PvpEngine.damage(D, x.m, att0, dfn0) >= p.st0.hp)
          .sort((a, b) => a.m.e - b.m.e)[0];
        if (kill) {
          // ---- HARD: 倒しきれても、安全なうちはノーマルアタックでチャージしてから撃つ(2026-09-23タダシさん指示) ----
          // GBLの基本は「チャージできる場面ではチャージする」。①相手が交代で逃げられない
          // ②相手のSPアタックがまだ飛んでこない ③こちらのHPに相手のノーマルアタックを受けても余裕がある
          // ——のあいだはノーマルアタックを打ってゲージをため、どれかが崩れる直前にトドメを撃つ。
          // NORMAL は従来どおり倒しきれるならすぐ撃つ
          if (ai.omni) {
            const mf = D.moves[ctx.fast[1]], uf = D.moves[ctx.fast[0]];
            const eg = mf ? (mf.eg || 0) : 0, ftn = mf ? (mf.tn || 1) : 1;
            const now = p.ck != null ? p.ck : ctx.base + p.tn;
            // ①相手が交代できるようになる前に撃つ(控えがいなければ逃げられない)
            // (交代できる時刻が読めない場面は待たない)
            const nSwap = !benches(0).length ? Infinity
              : Number.isFinite(ctx.swOk[0] - now) ? Math.floor((ctx.swOk[0] - now) / ftn) - 1 : 0;
            // ②相手のSPが撃てるようになる直前まで
            const nSp = untilUserSp() - 1;
            // ③待つあいだに受ける相手のノーマルアタックに、もう1発ぶん耐えられる余裕を残す
            const ud = uf ? PvpEngine.damage(D, uf, dfn0, att0) : 0;
            let nHp = Infinity;
            if (ud > 0) { nHp = 0; while (nHp < 30 && (Math.ceil((nHp + 1) * ftn / (uf.tn || 1)) + 1) * ud < p.st1.hp) nHp++; }
            // ゲージがあふれる手前まで
            const nEn = eg > 0 ? Math.floor((100 - en0) / eg) : 0;
            const n = Math.min(nSwap, nSp, nHp, nEn, 30);
            if (n >= 1) return { a: 'wait', n };
          }
          return { a: 'fire', mv: kill.id };
        }
      }
      // ---- **もう倒されてもおかしくない場面では、ためずにすぐ撃つ**(2026-09-07タダシさん指示) ----
      // 効率のよい撃ち方(CCT)は大事だが、いつ倒されてもおかしくないときは「撃てるうちに撃つ」が優先。
      // **撃つわざは「相手にいちばん効くもの」**(実ダメージが最大・同じなら軽いほう)——
      // 軽さや効率で選ぶと、耐性で通らないわざを撃ってしまい**相手の起点にされる**
      // (タダシさんの例: バルジーナ(あく/ひこう)にナマズンが「どろばくだん」を撃つのは論外。
      //  じめんはひこうに通らず、高耐久のバルジーナに存分にゲージをためられる。ふぶき一択)
      if ((ai.sw || ai.farm) && p.st0 && p.st1 && aboutToDie()) {
        const attD = { ...PvpEngine.buildStats(D, ros[1][cur[1]].base), buffs: p.st1.b.slice() };
        const dfnD = { ...PvpEngine.buildStats(D, ros[0][cur[0]].base), buffs: p.st0.b.slice() };
        const enD = p.en != null ? p.en : 0;
        const best = ctx.spList[p.side].map(id => ({ id, m: D.moves[id] }))
          .filter(x => x.m && x.m.e <= enD)
          .map(x => ({ ...x, d: PvpEngine.damage(D, x.m, attD, dfnD) }))
          .sort((a, b) => b.d - a.d || a.m.e - b.m.e)[0];
        if (best) {
          // **撃てるのが「通らないわざ」だけのときは、後続に任せたほうが効率がいい場合がある**
          // (2026-09-07タダシさん指示): ユーザーがまだ交代できず、こちらの控えが
          // **ノーマルアタックだけでいまの相手を倒し切れて、しかもHPを60%以上残せる**なら、
          // ここで通らないわざを撃つより、倒されてから後続でゲージをためたほうが得。
          // 逆に**それ以外＝ほかに選択肢が無いなら、通らないわざでも撃つ**(撃たずにやられるよりマシ)
          const uTy = D.pokemon[ros[0][cur[0]].m.key].ty;
          if (PvpEngine.effectiveness(D, best.m.t, uTy) < GB_BLUFF_EFF && userLocked() && benchFarmKill())
            return { a: 'hold' };
          return { a: 'fire', mv: best.id };
        }
      }
      // **確定で自分の能力が上がるSPは即打ち**(2026-08-19タダシさん指示)。
      // 上がった能力はその対面のあいだ効き続けるので、早く撃つほど得
      // (例: オコリザルの「ふんどのこぶし」=確定で攻撃+1。ノーマルアタックが2ターンなら
      //  待つ理由がなく、能力が上がるならなおさら即打ちが正解)。
      // 起点づくりでゲージをためる判断より優先する
      if (ai.sw || ai.farm) {
        const buff = ctx.spList[p.side].map(id => ({ id, m: D.moves[id] })).filter(x => {
          const m = x.m;
          return m && m.bf && m.bt !== 'opponent' && (m.bc == null || m.bc >= 1)
            && (m.bf[0] > 0 || m.bf[1] > 0);
        }).sort((x, y) => x.m.e - y.m.e)[0];
        if (buff) return { a: 'fire', mv: buff.id };
      }
      // 起点づくり: 撃たなくても勝てる対面では撃たず、ゲージを次の相手に持ち越す。
      // ただし**ゲージが満タン(100)に近づいたら撃つ**(2026-08-19タダシさん報告で修正)。
      // 「撃たない」と一度答えるとその対面では二度と撃たなくなるので、満タンでも撃たず
      // ゲージを捨てていた。ためる意味があるあいだだけ待って、無駄になる手前で撃つ
      if (ai.farm && !userThreat() && aiFarmWin(ctx.li, nowOv)) {
        const fm = D.moves[ctx.fast[p.side]];
        const eg = fm ? (fm.eg || 0) : 0;
        const en = p.en != null ? p.en : 0;
        const cap = untilUserSp();
        if (cap <= 1) {
          // 相手がSPを撃てる直前 → ためるのをやめて、ここで撃つ(下の発射へ落ちる)
        } else if (eg > 0 && en + eg * 2 <= 100) {
          // 満タンの一歩手前までノーマルアタックで引っぱる(そこでもう一度考える)。
          // **相手が撃てるようになる直前で打ち切る**(2026-09-06タダシさん指示)
          const n = Math.max(1, Math.floor((100 - en) / eg) - 1);
          return { a: 'wait', n: Math.min(n, cap - 1) };
        }
        // これ以上ためても無駄になるので撃つ。**おまかせ(auto)では溜めた意味が消える**
        // (auto は「発ごとの指定」を捨ててエンジンの最適タイミングに任せるので、
        //  ためる前の早い段階で撃ったことになってしまう)。撃つわざを名指しして、
        //  ここまで引っぱった位置で発射させる。わざは**いちばん軽いもの**
        //  (ためたぶんを無駄なく吐き出せて、続けてもう1発にもつなげやすい)
        const av = ctx.spList[p.side].map(id => ({ id, m: D.moves[id] }))
          .filter(x => x.m && x.m.e <= en).sort((a, b) => a.m.e - b.m.e)[0];
        return av ? { a: 'fire', mv: av.id } : { a: 'auto' };
      }
      // 「撃ってから交代」(2026-08-18タダシさん指示): このまま下がっても裏が有利にならないが、
      // ここでSPを入れてから下がれば裏が勝てる——というときは、待たずにすぐ撃って下がる準備をする
      if (ai.sw && aiLosing(ctx.li, nowOv)) {
        const mv = aiSpThenSwap(ctx, p);
        if (mv) return { a: 'fire', mv };
      }
      // ---- 「重いわざぶんためてから撃つ」セオリー(2026-08-20タダシさん指示・基本中の基本) ----
      // 相手はどちらのSPが飛んでくるか分からないので、シールドを使うかの読み合いになる。
      // だから本命の重いわざが撃てるゲージまでためてから、(ブラフでもブラフでなくても)撃つのがセオリー。
      // ためきったら**軽いほう**を撃つ＝防がれてもゲージが残り、重いわざの脅威も消えない。
      // ためない例外: ①余裕がない(この対面が負け読み) ②見せかけの必要がない
      // (軽いわざが弱点を突く／重いわざが等倍未満で本命にならない) ③相手のシールドが無い
      // **ただし軽いわざが相手の耐性で軽減されるときは、負け読みでもためる**
      // (2026-08-31タダシさん指示。例: ザシアン対メガミュウツーX——かくとう耐性の相手に
      //  インファイトを即打ちするのはおかしい。きょじゅうざんの脅威を作ってから
      //  ブラフで軽いわざを撃つ(そして打ち逃げ)が正しい。シールドが無い相手なら下のautoに落ち、
      //  エンジンの効率判断が等倍の重いわざを選ぶので即打ち事故は起きない)
      // ⚠ このブロックは「重いわざぶんためてから撃つ」＝**脅威を作る**ためのもの。
      // HARDは、ためきったあとに撃つわざを下の proBluff の判断で決める(ブラフは場面を選ぶ)
      if (ai.bluff && p.st0 && p.st1 && p.st0.sh > 0) {
        const mvs = ctx.spList[p.side].map(id => ({ id, m: D.moves[id] })).filter(x => x.m)
          .sort((a, b) => a.m.e - b.m.e);
        if (mvs.length >= 2 && mvs[mvs.length - 1].m.e > mvs[0].m.e) {
          const light = mvs[0], heavy = mvs[mvs.length - 1];
          const uTy = D.pokemon[ros[0][cur[0]].m.key].ty;
          const effL = PvpEngine.effectiveness(D, light.m.t, uTy);
          const effH = PvpEngine.effectiveness(D, heavy.m.t, uTy);
          if (effH >= 1 && effL < 1.6 && (effL < 1 || !aiLosing(ctx.li, nowOv))) {
            const en = p.en != null ? p.en : 0;
            const fm = D.moves[ctx.fast[p.side]];
            const eg = fm ? (fm.eg || 0) : 0;
            // 相手がSPを撃てる直前なら、脅威づくりのために待つのは負け筋(上の userThreat)
            if (en < heavy.m.e && eg > 0 && !userThreat())
              return { a: 'wait', n: Math.max(1, Math.ceil((heavy.m.e - en) / eg)) };
            if (en >= heavy.m.e) {
              // ---- HARD: ブラフは「相手がほぼ確実に防ぐ場面」だけ(2026-09-06タダシさん指示) ----
              // 強い人はブラフを連発しない(GB_BLUFF_MIN の説明を参照)。
              // **本命の重いわざが、防がなければ致命的**なときだけ軽いわざを撃つ＝
              // そこは相手が8割以上シールドを張るので、軽いわざで1枚剥がせる見込みが高い。
              // それ以外は本命を撃つ(ブラフしない)
              if (ai.proBluff) {
                const att = { ...PvpEngine.buildStats(D, ros[1][cur[1]].base), buffs: p.st1.b.slice() };
                const dfn = { ...PvpEngine.buildStats(D, ros[0][cur[0]].base), buffs: p.st0.b.slice() };
                const dh = PvpEngine.damage(D, heavy.m, att, dfn);
                // ⚠ 軽いわざが二重耐性で通らないならブラフに使わない＝起点にされる
                return { a: 'fire', mv: (effL >= GB_BLUFF_EFF && dh >= GB_BLUFF_MIN * p.st0.hp) ? light.id : heavy.id };
              }
              // NORMAL: 毎回ブラフだと読まれて単調(2026-09-01タダシさん指示・2段階で確定):
              // **ブラフ率そのものをバトルごとに抽選する**(人によって撃ち分けの癖が違う実戦の再現)。
              // heavyN=「3発中なん発を本命の重いわざにする癖か」(0〜3を等確率・バトルの種RB.rseedから)。
              // 発射ごとの抽選は場面ハッシュ(gbCoin)＝同じ場面なら必ず同じ・決断を選び直しても揺れない
              const heavyN = gbCoin('brate:' + RB.rseed) % 4;
              const roll = gbCoin('bluff:' + RB.rseed + ':' + ctx.li + ':' + p.seq + ':' + p.tn + ':'
                + ros[1][cur[1]].name + ':' + ros[0][cur[0]].name) % 3;
              // ⚠ 軽いわざが二重耐性のときは抽選せず本命(heavy)を撃つ＝通らないわざで起点にされない
              return { a: 'fire', mv: (effL < GB_BLUFF_EFF || roll < heavyN) ? heavy.id : light.id };
            }
          }
        }
      }
      // **相手にシールドが無いなら、耐性のわざを撃ち続けない**(2026-09-01タダシさん指示)。
      // エンジンは同ターン周期の対面で「いま撃てるわざ」から選ぶ確定仕様(参照実装)なので、
      // 軽いわざが相手の耐性だと、重い等倍のわざまで一生たまらない
      // (実例: 両者りゅうのいぶきのメガギャラドスが、水耐性のディアルガにアクアテールを打ち続けた)。
      // エンジンは変えず、ここ(AI)でわざを名指しして「ためて等倍以上のわざ」を撃たせる
      if ((ai.sw || ai.farm) && p.st0 && p.st0.sh <= 0) {
        const fmS = D.moves[ctx.fast[p.side]], fmU = D.moves[ctx.fast[1 - p.side]];
        if (fmS && fmU && fmS.tn === fmU.tn) {
          const uTy = D.pokemon[ros[0][cur[0]].m.key].ty;
          const en2 = p.en != null ? p.en : 0;
          const mvs2 = ctx.spList[p.side].map(id => ({ id, m: D.moves[id] })).filter(x => x.m);
          const avail2 = mvs2.filter(x => x.m.e <= en2);
          const better = mvs2.filter(x => x.m.e > en2 && PvpEngine.effectiveness(D, x.m.t, uTy) >= 1)
            .sort((a, b) => a.m.e - b.m.e)[0];
          // ⚠ **ためきる前に倒されるなら、ためても意味がない**(2026-09-07タダシさん指示)。
          //    そのときは下の判断に落として、通らないわざでも撃つ(撃たずにやられるよりマシ)
          const needT = Math.ceil(Math.max(0, better ? better.m.e - en2 : 0) / (fmS.eg || 1)) * (fmS.tn || 1);
          const attU = { ...PvpEngine.buildStats(D, ros[0][cur[0]].base), buffs: p.st0.b.slice() };
          const dfnU = { ...PvpEngine.buildStats(D, ros[1][cur[1]].base), buffs: p.st1.b.slice() };
          const uHit = PvpEngine.damage(D, fmU, attU, dfnU) * Math.ceil(needT / (fmU.tn || 1));
          if (better && avail2.length && uHit < p.st1.hp
              && avail2.every(x => PvpEngine.effectiveness(D, x.m.t, uTy) < 1))
            return { a: 'opt', mv: better.id };
        }
      }
      return { a: 'auto' };
    }
    if (p.kind === 'sh') {
      // インチキ防止(2026-08-18タダシさん指示): 実際に飛んできたわざでは判断しない。
      // ユーザー側のわざ構成とゲージから「撃ってくる可能性の高いわざ」を予測して判断する
      // (予測=倒しきれるわざがあればそれ、なければ能力変化込みの効率が高いほう。
      //  なので軽いわざのブラフには正しく引っ掛かる)。
      // **HARD(truth)だけは明示的な例外**(2026-08-20タダシさん指示):
      // 実際に飛んでくるわざのダメージそのもので判断する＝**ブラフが効かない**
      let predDmg;
      if (ai.truth) predDmg = p.dmg || 0;
      else {
        const att = { ...sbuf(0, cur[0]), buffs: p.st0 ? p.st0.b.slice() : sbuf(0, cur[0]).buffs };
        const dfn = { ...sbuf(1, cur[1]), buffs: p.st1 ? p.st1.b.slice() : sbuf(1, cur[1]).buffs };
        const dmgOf = m => PvpEngine.damage(D, m, att, dfn);
        const cand = ctx.spList[0].map(id => D.moves[id]).filter(m => m && m.e <= (p.enB || 0));
        let pred = null;
        if (cand.length) {
          const lethal = cand.filter(m => dmgOf(m) >= (p.hpB || 0)).sort((a, b) => a.e - b.e)[0];
          pred = lethal || cand.slice().sort((a, b) =>
            dmgOf(b) * PvpEngine.buffAdj(b) / b.e - dmgOf(a) * PvpEngine.buffAdj(a) / a.e)[0];
        }
        predDmg = pred ? dmgOf(pred) : (p.dmg || 0);
      }
      // ---- 下読みは「この一撃をどう処理したあと」の状態で行う(2026-08-19タダシさん指摘) ----
      // blockOv=防いだあと(ダメージ1) ／ takeOv=受けたあと(予測ダメージ)。
      // 「どうせ負け」の判定は**防いでも負けるか**で見る(受けたあとで見ると、
      //  受けたせいで負けになる＝受ける理由が自分で作れてしまう)
      const blockOv = ovHit(nowOv, p.side, 1, true);
      const takeOv = ovHit(nowOv, p.side, predDmg);
      // 不利な初手対面で「残って戦う」と決めた場面では**シールドを使わない**
      // (不利な状況で無理に受けても非効率。2026-08-18タダシさん指示・重要)
      if (ai.sw && aiStayWeak(ctx.li, blockOv)) return { a: 'no' };
      // ---- HARDは読み切りで決める(2026-08-30タダシさん指示) ----
      // 「いま防ぐ」と「あとの一撃のために取っておく」を、使い先の全組み合わせで最後まで
      // シミュレートして良いほうを選ぶ。teamShieldValueの「勝ちを取りにいく」判断も
      // 読み切りの勝ち優先の点数に含まれるので、HARDではこちらに一本化する
      if (ai.truth) {
        // どうせ負けの対面ならシールドは後続へ(温存ルールは読み切りより優先)
        if (benches(1).length && aiLosing(ctx.li, blockOv)) return { a: 'no' };
        if (p.hpB && predDmg >= p.hpB) return { a: 'use' };   // 受けたら倒される一撃は防ぐ
        // 同点なら「いま確実に防ぐ」ほうを取る。この先の読みは、実際のAIの駆け引き
        // (重いわざぶんためてから撃つ等)と完全には一致しないので、
        // 同じ結末予測なら確実な現在を優先する(実測: ここを「受ける」にすると
        // ためのぶん読みとずれて、取れたはずの対面を落とすことがあった)
        return { a: shAllocScore(ctx.li, blockOv) >= shAllocScore(ctx.li, takeOv) ? 'use' : 'no' };
      }
      // チーム文脈: いまの対面を確実に取る価値が高い(勝てる控えが1匹だけの相手が戻ってくる)なら、
      // 逃げ回り・温存のAIはためらわずシールドを使って突破する
      if ((ai.sw || ai.save) && teamShieldValue(ctx.li, blockOv, takeOv) === 'use') return { a: 'use' };
      if (!ai.save) return { a: 'use' };
      // 後の戦況: どうせ負けの対面なら(倒される一撃でも)受けて、シールドは後続のために残す。
      // 控えがいないときは残す先が無いので、ふつうに判断する
      if (benches(1).length && aiLosing(ctx.li, blockOv)) return { a: 'no' };
      if (p.hpB && predDmg >= p.hpB) return { a: 'use' };   // 倒される予測なら防ぐ
      return predDmg >= GB_SHIELD_BIG * ctx.maxHp[1] ? { a: 'use' } : { a: 'no' };
    }
    if (p.kind === 'swap') {
      if (!ai.sw) return { a: 'stay' };
      // 対面の途中の質問(SPを撃った直後・デバフを受けた直後)は、その瞬間の状態で下読みする。
      // これがあるので「SPで削ってから交代すれば裏が勝てる」という判断が成り立つ
      const ov = nowOv || {};
      // ---- 倒されそうなら逃げて、控えに起点を作らせる(w=2・2026-09-23タダシさん指示・NORMAL/HARD) ----
      // 「どうせやられるなら撃つ」が基本。ただし次の条件がそろえば、いま撃てる軽いSPで倒れるより、
      // 控えに交代してユーザーのポケモンをノーマルアタックだけで倒させ(控えはゲージをためる＝起点)、
      // このポケモンはHPとゲージを残して下げておき、あとで出し直して本命の重いSPを撃つほうが得:
      //  ①ユーザーが交代で逃げられない(クールタイムが20秒以上残っている・またはラスト1匹)
      //  ②いま撃てるSPでユーザーのポケモンを倒しきれない(倒せるなら撃って倒すのが最善)
      //  ③本命のいちばん重いSPにはまだ届いていない(届いているなら撃つほうが得)
      //  ④(そろえば最適・無くてもよい)控えのだれかが、いまのユーザーのポケモンをノーマルアタックだけで倒せて、HPを6割以上残せる
      //    → いればその控えへ。いなければ形勢のいちばんマシな控えへ(下)
      // 例(タダシさん): マリルリが交代できない場面で、倒されそうなチャーレムが逃げ、後続がマリルリを起点にし、
      //    チャーレムはあとでじゃれつくぶんまでためて撃つ
      if (p.w === 2) {
        if (!p.st0 || !p.st1 || !(ai.sw || ai.farm)) return { a: 'stay' };
        if (!(userLocked() || ctx.swTo[0].length === 0)) return { a: 'stay' };
        const en1 = p.st1.en || 0;
        const myC = (ctx.spList[1] || []).map(id => D.moves[id]).filter(Boolean);
        if (!myC.length || en1 >= Math.max(...myC.map(m => m.e))) return { a: 'stay' };
        const att1 = { ...PvpEngine.buildStats(D, ros[1][cur[1]].base), buffs: p.st1.b.slice() };
        const dfn0 = { ...PvpEngine.buildStats(D, ros[0][cur[0]].base), buffs: p.st0.b.slice() };
        if (myC.some(m => m.e <= en1 && PvpEngine.damage(D, m, att1, dfn0) >= p.st0.hp)) return { a: 'stay' };
        let best = null, bestHp = -1;
        for (const idx of benches(1)) {
          const R = { ...plainCfg(1, idx), timing: 'shots', shotPlan: [], shotRest: null };
          const r = PvpEngine.simulate(D, plainCfg(0, cur[0], ov.ov0), R, SIMOPT);
          if (r.winner !== 1) continue;
          const frac = r.final[1].hp / r.final[1].hpMax;
          if (frac >= GB_BENCH_HP && frac > bestHp) { best = idx; bestHp = frac; }
        }
        if (best != null) return { a: 'toq', to: best };
        // ④を満たす控えがいなくても逃がす(2026-09-23同日タダシさん指示): 逃がしたポケモンは、のちに交代受け要員として使えるし、
        // 場面によっては重いわざまでためる機会も来る。交代先は「形勢のいちばんマシな控え」(打ち逃げ・起点回避と同じ選び方)
        const keep = aiKeepSwap(nowOv);
        return keep != null ? { a: 'toq', to: keep } : { a: 'stay' };
      }
      // **投げようとしたSPは引っ込められない**: ユーザーの交代に合わせ返さず、残って撃つ。
      // これが無いと、ユーザーが交代した瞬間にあいてが必ず逃げるので交代受けが成立しない
      if (p.seq === 0 && !p.w && aiThrown(ctx, p.st1 ? p.st1.en : ctx.enAt[1])) return { a: 'stay' };
      // 受けたデバフの下げ消し交代(w=1・2026-08-18タダシさん指示):
      // それなりに有利ならそのまま戦い、不利かどっちもどっちなら交代でリセット。
      // ただし勝てる控えがいなければ残って戦う
      if (p.w === 1) {
        const lockedW = ctx.swOk[0] - (p.ck != null ? p.ck : ctx.base + p.tn) >= GB_LOCK_MIN;
        const to = aiSwapTo(1, { even: true, guard: !(lockedW || ctx.swTo[0].length === 0), ...ov });
        if (to == null) return { a: 'stay' };
        const pv = aiPivotAt(p, ctx, to, nowOv);     // 交代受けに合わせられるなら待つ(HARDだけ)
        return pv ? { a: 'toq', to, at: pv.at, x: pv.x } : { a: 'toq', to };
      }
      // ---- 打ち逃げ(2026-08-31タダシさん指示・恒久ルール) ----
      // 『交代が可能な場面でデバフ技を打つ時は必ず交代する』。**自分の能力が下がるSP**を
      // 撃った直後の質問(seq>0・dbf)は、デバフを背負ったまま残らず**必ず交代してリセットする**
      // (この質問は交代できる場面でしか出ない)。行き先は勝てる控えを最優先、
      // いなければ形勢のいちばんマシな控え(aiKeepSwap)。
      // HARDの「自分から逃げ交代しない」ガードより優先する明示的な例外。
      // **デバフ技でないSP(逃げ回りの吐き出し)は対象外**(2026-08-31同日タダシさん指摘で限定:
      // ミラーのサイコブレイクをシールドで防いで勝ち対面を取ったのに交代してしまった。
      // こちらは下の従来判断に落ちる=勝っている対面なら残ってそのまま倒す)
      if (p.seq > 0 && p.dbf) {
        const to = aiKeepSwap(nowOv);
        if (to != null) return { a: 'toq', to };
        return { a: 'stay' };   // 控えがいない保険(質問の条件上ほぼ通らない)
      }
      // ---- 起点にされるなら撃った直後に下がる(2026-09-07タダシさん指示・恒久ルール) ----
      // SPを撃ったあと、このまま居残っても**SPをもう1発も撃てずノーマルアタックだけで倒される**なら、
      // 残るのはユーザーにゲージを献上する(起点にされる)だけ＝初心者がやりがちな動き。
      // 交代できる場面なのだから**撃ったらすぐ下がる**のが効率のよい動き。
      // 打ち逃げと同じく、HARDの「自分から逃げ交代しない」ガードより優先する明示的な例外。
      // **勝っている対面・SPをまだ撃てる対面は対象外**なので、
      // 「シールドで防いで勝ち対面を取ったのに交代する」不自然な動きにはならない
      if (p.seq > 0 && aiFarmed(nowOv)) {
        const to = aiKeepSwap(nowOv);
        if (to != null) return { a: 'toq', to };
      }
      // ---- 出し勝った初手の温存(2026-08-30タダシさん指示・上級者の動き・NORMALから適用) ----
      // ユーザーは**交代できたのに**不利な対面から交代せず倒された(ABAで出し負けた形)＝
      // 「裏にこのポケモンが苦手なもう1匹がいる」と知らせたのと同じ。
      // 勝ったこのポケモンには後で必ず仕事があるので、ユーザーの次のポケモンが出てきたら
      // **すぐ他へ交代して温存する**。残りHPが2割以下なら温存する価値が薄いのでふつうの判断に戻す。
      // これが「有利対面をとっているのにあえて交代する」例外パターンの1つ目
      if (p.seq === 0 && ctx.keepLead && ctx.koIn && ctx.koIn[0]) {
        const hpFrac = p.st1 ? p.st1.hp / ctx.maxHp[1] : 1;
        let go = hpFrac >= GB_KEEP_HP;   // 残り35%以上なら温存の価値あり=すぐ交代
        if (!go) {
          // 35%未満は基本そのまま戦う。ただし**SPを1発も撃てずにノーマルアタックだけで
          // 倒される**(=ユーザーに起点にされてゲージを献上するだけ)ときに限り、それでも逃がす
          // (2026-08-31タダシさん指示)
          if (aiFarmed(nowOv)) go = true;
        }
        if (go) {
          const to = aiKeepSwap(nowOv);
          if (to != null) return { a: 'toq', to };
        }
      }
      // ---- 答えの温存(2026-08-20タダシさん指示・基本の考え方) ----
      // 相手が**自分から**交代した場面(開幕交代・手動交代)では、いま場にいるこのポケモンが
      // 「引っ込んだ相手への答え」(=その相手に勝てる)なら、あとで必ず戻ってくるその相手のために温存する。
      // 例: ウッウ対モルペコでウッウがハガネールに逃げた → モルペコはウッウ担当のまま下げて、
      // ハガネールには勝てる控えを差し込む。**いまの対面に勝てるかどうかより役割の割り当てを守る**
      // (モルペコがハガネールにシミュ上勝てる場合でも、接戦を拾いにいかず割り当てを優先する)
      if (p.seq === 0 && ctx.chase && went0 != null && went0 !== cur[0]
          && st[0][went0] && st[0][went0].alive
          && duelAt(went0, cur[1], null, nowOv && nowOv.ov1).winner === 1) {
        const to = aiSwapTo(1, { force: true, ...(nowOv || {}) });
        if (to != null) return { a: 'toq', to };
      }
      // ---- 対面の頭の基準(2026-08-18タダシさんが伝えた詳細ルール) ----
      if (p.seq === 0) {
        // ②不利な対面でも、控えの片方が明らかに弱いなら交代せず残って戦う
        //   (残る1匹の答えを安売りしない。このときシールドも使わない＝上のsh分岐)
        if (aiStayWeak(ctx.li, nowOv)) return { a: 'stay' };
        // ①どっちもどっちの対面で、控えの2匹がどちらもユーザーの初手に強いなら、
        //   対応力の高いほうへ即座に交代する
        const ev = aiEvenSwitch(ctx.li, nowOv);
        if (ev != null) {
          const pv = aiPivotAt(p, ctx, ev, nowOv);   // 交代受けに合わせられるなら待つ(HARDだけ)
          return pv ? { a: 'toq', to: ev, at: pv.at, x: pv.x } : { a: 'toq', to: ev };
        }
      }
      // クールタイム狙い(2026-08-18タダシさん承認): 相手が交代できないあいだ(残り20秒以上)は、
      // どっちもどっちの対面でも有利な控えを差し込む(相手は逃げられない)。相手が自由なら負けのときだけ
      const locked = ctx.swOk[0] - (p.ck != null ? p.ck : ctx.base + p.tn) >= GB_LOCK_MIN;
      // **手持ちがラスト1匹**のときも同じ扱い(2026-08-19タダシさん指示)。
      // 交代先そのものが無いので、こちらが有利対面を取りに動いても逃げられない
      const noEsc = locked || ctx.swTo[0].length === 0;
      // **追っている側は対面を維持したい**(2026-08-19タダシさん指示)。
      // ユーザーが不利で逃げた直後は主導権がこちらにあるので、五分の対面に付き合わず、
      // 安定して突破できる(勝率の高い)控えがいるなら出して対面を取り続ける
      const to = aiSwapTo(1, { even: noEsc || (p.seq === 0 && ctx.chase), guard: !noEsc, ...ov });
      if (to == null) {
        // 勝てる控えが無い＝いま下がっても有利にならない。ただし
        // **SPを1発入れてから下がれば裏が勝てる**なら、撃つために残る(2026-08-18タダシさん指示)。
        // 撃った直後にまた交代の質問が出るので、そこで実際に下がる
        if (p.seq === 0 && aiSpThenSwap(ctx, p)) return { a: 'stay' };
        // ---- 負け対面では、交代受けが成立するなら仕掛ける(2026-09-07タダシさん指示) ----
        // HARDの「自分から逃げ交代しない」ガードは**適当なタイミングの逃げ交代**を止めるためのもの。
        // 交代受けは**相手のSPを控えで吸う見返りがある**ので、無駄打ちにならない＝明示的な例外。
        // ここは「交代する」と決まっていない場面なので、受け先は**耐性がある控えか捨て駒**に限る
        // (strict=true)。それでこそ「わざわざ動く価値がある」交代になる
        if (ai.omni && aiLosing(ctx.li, nowOv)) {
          const pref = aiSwapTo(1, { even: true, guard: false, ...ov });
          const cands = pref != null ? [pref, ...benches(1).filter(k => k !== pref)] : benches(1);
          for (const k of cands) {
            const pv = aiPivotAt(p, ctx, k, nowOv, true);
            if (pv) return { a: 'toq', to: k, at: pv.at, x: pv.x };
          }
        }
        return { a: 'stay' };   // 勝てる対面(または打つ手が無い)なら残る
      }
      // 不利対面: 「撃ってから交代」は状況判断(2026-08-18タダシさん指示)。
      // ゲージは交代しても残るので、撃つのは「ちゃんと当たって効く」ときだけ:
      //  - 相手にシールドが残っている(防がれる)なら撃たずにすぐ交代
      //  - 当ててもダメージが薄い(相手の現在HPの25%未満)なら撃たずにすぐ交代
      if (p.seq === 0 && ctx.spList[1].length && ctx.enAt[1] >= ctx.cost[1] && shAt(0) === 0) {
        const att = sbuf(1, cur[1]), dfn = sbuf(0, cur[0]);
        const rs0 = st[0][cur[0]].resume;
        const myHp = rs0 ? rs0.hp : ctx.maxHp[0];
        const best = Math.max(0, ...ctx.spList[1].map(id => D.moves[id])
          .filter(m => m && m.e <= ctx.enAt[1]).map(m => PvpEngine.damage(D, m, att, dfn)));
        if (best >= myHp || best >= GB_DUMP_WORTH * myHp) return { a: 'stay' };
      }
      // **交代すると決まったので、そのタイミングをユーザーのSPに合わせる**(交代受け・HARDだけ)。
      // 合わせられないときは at が付かず、従来どおりこのターンで交代する
      const pv = aiPivotAt(p, ctx, to, nowOv);
      return pv ? { a: 'toq', to, at: pv.at, x: pv.x } : { a: 'toq', to };
    }
    if (p.kind === 'next') {
      // 倒されたあと、次に出すポケモンを選ぶ。逃げ回りのAIだけ(それ以外は次の枠の順)。
      // **タイプ相性や勝てるかどうかだけで決めない**(2026-08-18タダシさん指示・戦いの基本理念
      // 「なるべく無駄な動きはせず効率よく行動する」)。ユーザーのゲージが乏しくてSPアタックを
      // 撃たれない(撃たれても痛手にならない)なら、**あえて有利でないポケモンを出して起点にする**
      // ＝ノーマルアタックだけで倒してゲージをため、有利なポケモンは後の対面のために取っておく
      if (!ai.sw) return { a: 'order' };
      const to = aiNextPick(ctx.swTo[1]);
      return to == null ? { a: 'order' } : { a: 'to', to };
    }
    return { a: 'order' };
  };

  // 開幕交代の実行。交代先には**相手の打ちかけのノーマルアタック1発**が入り、相手はそのぶん
  // ゲージを得る(両者が同時に交代したときは無し)。次の交代は45秒後
  const doLead = (sd, to, withHit) => {
    const od = 1 - sd;
    if (sd === 0) went0 = cur[0];   // 開幕交代で引っ込んだ初手(答えの温存の対象)
    gulpOff(st[sd][cur[sd]].resume);   // ウッウ: 場を離れると通常の姿に戻る
    const hit = withHit ? swapHit(sd, to) : null;
    const maxB = PvpEngine.buildStats(D, ros[sd][to].base).hp;
    st[sd][to].resume = { hp: Math.max(1, maxB - (hit ? hit.dmg : 0)), en: 0, buffs: [0, 0], stall: 0 };
    const o = st[od][cur[od]].resume;
    const maxO = PvpEngine.buildStats(D, ros[od][cur[od]].base).hp;
    st[od][cur[od]].resume = { hp: o ? o.hp : maxO,
      en: Math.min(100, (o ? o.en || 0 : 0) + (hit ? hit.eg : 0)), buffs: [0, 0], stall: 0 };
    cur[sd] = to;
    swOk[sd] = GB_SWAP_CD;
    leadHits[sd] = hit && { side: sd, mv: hit.mv, dmg: hit.dmg };
  };
  // あいての開幕交代の判断(2026-08-19タダシさん指示)。基準は**対面の頭の交代とそろえる**:
  // 出し負けていて勝てる控えがいるなら出る／控えの片方が明らかに弱いなら残って戦う／
  // どっちもどっちで控えの2匹とも初手に強いなら、対応力の高いほうへ即座に交代する。
  // 下読みのキャッシュは対面(li)ごとなので、開幕の判断は 'lead' という別のキーで持つ
  // (対面0のキャッシュを汚すと、交代後の対面で古い読みが使い回されてしまう)
  const aiLead = () => {
    if (aiStayWeak('lead', null)) return { a: 'stay' };
    const ev = aiEvenSwitch('lead', null);
    if (ev != null) return { a: 'to', to: ev };
    const to = aiSwapTo(1, {});
    return to == null ? { a: 'stay' } : { a: 'to', to };
  };

  // ---- 開幕交代(0秒・両者が同時に決める) ----
  // **おたがい相手の選択は見えない**(AIはずるをしない・恒久ルール)ので、あいての判断は
  // ユーザーが開幕交代する**前**の初手に対して行う
  const leadTo = [null, null];
  if (foes.length && picks.length) {
    // じぶん: 開始直後に⇄を押した(答えが記録されている)ときだけ。トグル(MK.leadSwap)は廃止済み
    if ((MK.leadSwap || ans[gbKey(0, 0, 'lead', 0, 0)]) && picks.length > 1) {
      const key = gbKey(0, 0, 'lead', 0, 0);
      const lctx = { li: 0, base: 0, ros, swTo: [benches(0), benches(1)] };
      const opts = gbChoices({ kind: 'lead', side: 0 }, lctx);
      const a = ans[key] || (stepwise ? null : { a: 'to', to: 1 });
      if (!a) pending = { kind: 'lead', side: 0, seq: 0, w: 0, key, tn: 0, gt: 0, ctx: lctx, opts };
      else {
        if (a.a !== 'stay' && picks[a.to]) leadTo[0] = a.to;
        else if (a.a !== 'stay') leadTo[0] = 1;
        leadPts[0] = { kind: 'lead', side: 0, seq: 0, w: 0, key, tn: 0, gt: 0, ctx: lctx, opts,
          ans: a, auto: !ans[key] };
      }
    }
    // あいて: 自分から交代するAI(NORMAL・HARD)のときだけ。チップをタップして選び直せる
    if (!pending && ai.sw && foes.length > 1) {
      const key = gbKey(0, 1, 'lead', 0, 0);
      const lctx = { li: 0, base: 0, ros, swTo: [benches(0), benches(1)] };
      const opts = gbChoices({ kind: 'lead', side: 1 }, lctx);
      const a = ans[key] || aiLead();
      if (a.a !== 'stay' && foes[a.to]) leadTo[1] = a.to;
      leadPts[1] = { kind: 'lead', side: 1, seq: 0, w: 0, key, tn: 0, gt: 0, ctx: lctx, opts,
        ans: a, auto: !ans[key] };
    }
  }
  if (!pending && (leadTo[0] != null || leadTo[1] != null)) {
    const bothLead = leadTo[0] != null && leadTo[1] != null;
    // VSカード(対戦最初のタイトル)には**初手同士**を出すので、交代する前の名前を控えておく
    // (2026-09-07タダシさん指示。交代後の名前を出すと、直後の「◯◯に交代した！」と食い違う)
    [0, 1].forEach(sd => { if (leadTo[sd] != null) { leadFrom[sd] = ros[sd][cur[sd]].name; doLead(sd, leadTo[sd], !bothLead); } });
    // 開幕交代も1ターンかかる(片方だけのとき、交代した側は1ターン目に動けない)
    if (!bothLead) [0, 1].forEach(sd => { if (leadTo[sd] != null) lagIn[sd] = 1; });
    chase = leadTo[0] != null && leadTo[1] == null;   // ユーザーだけが逃げた＝AIは追っている側
    aligned = bothLead;   // 片方だけ開幕交代したらノーマルアタックの周期がズレる
    if (!bothLead) {
      // 交代しなかった側は、**1秒たってから**「交代する？」を選べる(打ちかけのわざが終わり次第)
      const rs = leadTo[0] != null ? 1 : 0;
      // 反応はT1(2026-08-20タダシさん指摘で修正)。開幕交代では「打ちかけの1発」(leadHit)が
      // すでに交代先に入っており、それが反応待ちの攻撃ぶん。従来は gbReactTn を使っていたため、
      // 1秒わざでも余分にもう1発撃ってから交代していた(でんきショック2発問題)
      react = { side: rs, tn: 1 };
    }
  }
  while (cur[0] >= 0 && cur[1] >= 0 && legs.length < 16 && !pending) {
    const li = legs.length;
    const legSwapHit = swapHitEv;   // 直前の交代で交代先に入った1発(この対面の頭に表示)
    swapHitEv = null;
    const legSwapKo = swapKo;       // 直前の交代で、交代先がその1発で倒れる
    swapKo = null;
    seen[0].add(cur[0]); seen[1].add(cur[1]);   // 場に出た＝おたがいに見えた
    const P0 = picks[cur[0]], P1 = foes[cur[1]];
    const spL = [P0, P1].map(P => (P.pol.charged || []).slice());
    const enOf = sd => { const r = st[sd][cur[sd]].resume; return r ? (r.en || 0) : 0; };
    // この対面の頭の時計(実時間)。初手温存の合図は「対面の頭から交代が自由だったのに残った」
    // ときだけ有効にする(終わりぎわにロックが切れただけでは合図にならない・2026-08-31タダシさん報告で修正)
    const legStartCk = base + GB_SP_TURNS * spTot + extraTot;
    const ctx = { li, base, ros, cur: cur.slice(),
      cost: spL.map(l => l.length ? Math.min(...l.map(id => D.moves[id].e)) : 0),
      spList: spL, fast: [P0.pol.fast, P1.pol.fast],
      shLeft: shLeft.slice(), swOk: swOk.slice(),
      maxHp: [PvpEngine.buildStats(D, P0.base).hp, PvpEngine.buildStats(D, P1.base).hp],
      swTo: [benches(0), benches(1)], newIn: newIn.slice(), koIn: koIn.slice(), keepLead,
      chase,                      // 追っている側か(ユーザーが自分から交代した直後)
      aligned,                    // 両者のノーマルアタックの周期がそろっているか(交代受けの成立条件)
      react: li === 0 ? react : null,   // 開幕に片方だけ交代したとき、もう片方が反応できる場面
      enAt: [enOf(0), enOf(1)],   // 対面開始時のゲージ(「撃ってから交代」の判断に使う)
      bAt: [0, 1].map(sd => {     // 対面開始時の能力変化(受けたデバフの追跡の起点)
        const r = st[sd][cur[sd]].resume;
        return r && r.buffs ? r.buffs.slice() : [0, 0];
      }),
      foeDump: ai.sw };           // あいてが逃げ回りのAIなら、SPを撃った直後にも交代を検討する
    newIn[0] = newIn[1] = koIn[0] = koIn[1] = false;
    keepLead = false;
    const dec = [0, 1].map(() => ({ shots: [], wait: 0, hold: false, shieldAt: [], swapTo: null, swapAt: 0 }));
    // ---- リアルタイム操作(2026-09-08タダシさん指示): こちらのSPは「押した切れ目」で撃つ ----
    // HUDのSPボタンを押すと msp(li:0:msp:発動ターン:0)が記録される。エンジンの台本モード(plan)＝
    // 「指定ターン以降の最初の切れ目で撃つ」をそのまま使う。押していなければ一度も撃たない(実戦と同じ)
    const rt = rtOn();
    const mspPlan = !rt ? [] : Object.keys(ans).filter(k => k.indexOf(li + ':0:msp:') === 0)
      .map(k => ({ on: +k.split(':')[3], move: ans[k] && ans[k].mv, pw: ans[k] && ans[k].pw, key: k }))
      .filter(x => x.on >= 1 && x.move && (P0.pol.charged || []).includes(x.move))
      .sort((a, b) => a.on - b.on);
    // 交代前に押していたSP(投げ済み)は、この対面の頭で撃つ(あいてが交代受けをしても押したぶんは消えない)
    if (rt && inflight[0] && (P0.pol.charged || []).includes(inflight[0])) {
      const k1 = gbKey(li, 0, 'msp', 1, 0);
      if (!mspPlan.some(x => x.key === k1)) mspPlan.unshift({ on: 1, move: inflight[0], pw: inflightPw[0], key: k1 });
    }
    // 押した瞬間のターン(対面の中の何ターン目)。交代前に投げたSP(inflight)は対面の頭より前＝0
    const mspPressOf = x => { const a = ans[x.key]; return a && a.p != null ? a.p : 0; };
    const lag = lagIn; lagIn = [0, 0];   // この対面だけに効く(交代した側の登場直後の待ち)
    const legCfg = s => {
      const P = ros[s][cur[s]], d = dec[s];
      const c = { ...P.base, fast: P.pol.fast, charged: (P.pol.charged || []).slice(), shields: shLeft[s],
        bluff: s === 1 ? (ai.bluff && !ai.proBluff) : false, timing: 'shots',
        shotPlan: d.shots.map(x => ({ mode: x.wait, move: x.mv, after: x.after, until: x.until, hold: x.hold, pw: x.pw })), shotRest: null,
        shieldPlan: d.shieldAt.slice(), shieldRest: false };
      if (rt && s === 0) {
        const vis = aiSee == null ? mspPlan : mspPlan.filter(x => mspPressOf(x) < aiSee);
        c.timing = 'plan'; c.plan = vis.map(x => ({ on: x.on, move: x.move, pw: x.pw })); delete c.shotPlan;
      }
      if (st[s][cur[s]].resume) c.resume = st[s][cur[s]].resume;
      if (lag[s]) c.stallStart = lag[s];
      return c;
    };
    const handled = new Set(), log = [];
    // 前の対面から持ち越した「押したまま起きなかった交代」(carryMsw): この対面の最初の切れ目で実行する。
    // 実際の答え(ans)にこの対面の msw があればそちらを優先し、持ち越しは捨てる
    const carried = carryMsw && !Object.keys(ans).some(k => k.indexOf(li + ':0:msw:') === 0) ? carryMsw : null;
    carryMsw = null;
    let res = null;
    let timeCut = 0;   // 制限時間に達するターン(この対面の中で)
    // 「⭐最適」ボタン用: この発を最適タイミング(mvId指定)にしたとき、あと何発
    // ノーマルアタックをはさんでから撃つことになるかを、1回だけシミュして数える(ラベルに出す)
    const optNOf = (p, mvId) => {
      if (p.kind !== 'sp') return null;
      const s = p.side, d = dec[s], len = d.shots.length, save = d.shots[p.seq];
      d.shots[p.seq] = { wait: 'opt', after: d.wait, mv: mvId || null };
      const cutA = [0, 1].filter(x => dec[x].swapTo != null).map(x => dec[x].swapAt);
      const r = PvpEngine.simulate(D, legCfg(0), legCfg(1),
        { ...SIMOPT, stopAt: cutA.length ? Math.min(...cutA) : 0 });
      if (save !== undefined) d.shots[p.seq] = save; else d.shots.length = len;
      let spCnt = 0, fasts = 0;
      for (const t of rbTurns(r)) for (const e of t.ev[s]) {
        if (e.full !== undefined) {
          if (spCnt === p.seq) return fasts;
          spCnt++;
        } else if (spCnt === p.seq && t.tn > p.tn) fasts++;
      }
      return null;
    };
    // わざごとの「最適まであと何発か」(じぶん側のSPだけ計算=探索を重くしない)
    const optNsOf = p => {
      if (p.kind !== 'sp' || p.side !== 0) return null;
      const m = {};
      (ctx.spList[0] || []).forEach(id => { m[id] = optNOf(p, id); });
      return m;
    };
    // 「交代受けを防ぐ」ボタン用(HARDだけ・2026-09-08タダシさん指示):
    // 交代受けが成立するのは**両者のノーマルアタックのターン数が同じで周期がそろっている**ときだけ。
    // **0.5秒わざどうしは実質防ぎようがない**ので2ターン以上のときだけ。
    // そのわざを最適タイミングで撃つと**あいての交代の切れ目に重なる**、かつ
    // **0.5秒(1ターン)何もせず待てば外れる**ときだけボタンを出す(必要のない場面では出さない)
    const holdNeedOf = (p, mvId) => {
      if (!ctx.swTo[1].length || !alignedAt(ctx, ctx.tl, p.tn)) return false;
      const f0 = D.moves[ctx.fast[0]], f1 = D.moves[ctx.fast[1]];
      const tn0 = f0 && f0.tn ? f0.tn : 1, tn1 = f1 && f1.tn ? f1.tn : 1;
      if (tn0 !== tn1 || tn0 < 2) return false;
      const d = dec[0], len = d.shots.length, save = d.shots[p.seq];
      const hitOf = plan => {
        d.shots[p.seq] = plan;
        const cutA = [0, 1].filter(x => dec[x].swapTo != null).map(x => dec[x].swapAt);
        const r = PvpEngine.simulate(D, legCfg(0), legCfg(1),
          { ...SIMOPT, stopAt: cutA.length ? Math.min(...cutA) : 0 });
        const tl = rbTurns(r);
        const t = tl.find(x => x.tn >= p.tn && x.ev[0].some(e => e.full !== undefined));
        return { tn: t ? t.tn : null, tl };
      };
      // ⚠ hold1 にも after(＋Nで待った発数)を渡す。渡さないと「＋2」のあとに交代受け防止を選んだとき、
      //   待ったぶんが捨てられて待つ前の位置で撃つ(⭐最適の after と同じ落とし穴・2026-09-10)
      const now = hitOf({ wait: 'opt', after: d.wait, mv: mvId || null });
      const held = hitOf({ wait: 'hold', hold: 1, after: d.wait, mv: mvId || null });
      if (save !== undefined) d.shots[p.seq] = save; else d.shots.length = len;
      // 受けられるのは「発動ターンの1つ前があいての切れ目」のとき(切れ目は実際の行で見る・cutAt)
      const cutBefore = h => h.tn != null && h.tn >= 2 && cutAt(h.tl.find(x => x.tn === h.tn - 1), 1);
      return cutBefore(now) && held.tn != null && !cutBefore(held);
    };
    const holdsOf = p => {
      if (p.kind !== 'sp' || p.side !== 0 || MK.ai !== 'hard') return null;
      const m = {};
      (ctx.spList[0] || []).forEach(id => { m[id] = holdNeedOf(p, id); });
      return m;
    };
    // 「撃たない」が正解の場面か(2026-08-20タダシさん指示):
    // この発から先SPを撃たなくても**ノーマルアタックだけで倒しきれて**、相手のSPアタックも
    // **飛んでこない**なら、撃つのはもったいない(ふつうはやらない)。ゲージは次の対面へ持ち越す。
    // じぶん側は「撃たない」ボタンの点灯(おすすめ表示)、あいて側はAIの判断にそのまま使う
    const finishNoSp = p => {
      if (p.kind !== 'sp') return false;
      const s = p.side, o = 1 - s, d = dec[s];
      const tail = d.shots.splice(p.seq);   // この発から先は撃たない、で回してみる
      const cutA = [0, 1].filter(x => dec[x].swapTo != null).map(x => dec[x].swapAt);
      // **相手は「この先もふつうに撃ってくる」前提で読む**(決め済みの発の続きは最適タイミングの自動)。
      // legCfgのままだと、まだ決断していない相手のSPがシミュに出てこず
      // 「相手のSPは飛んでこない」と誤判定する(実際に踏んだ: 開幕近くの満タン同士でもおすすめが点灯した)
      const cfgS = legCfg(s);
      const cfgO = { ...legCfg(o), shotRest: { mode: 'opt', move: null } };
      const r = PvpEngine.simulate(D, s === 0 ? cfgS : cfgO, s === 0 ? cfgO : cfgS,
        { ...SIMOPT, stopAt: cutA.length ? Math.min(...cutA) : 0 });
      d.shots.push(...tail);
      if (r.winner !== s) return false;
      for (const t of rbTurns(r)) {
        if (t.tn < p.tn) continue;
        if (t.ev[o].some(e => e.full !== undefined)) return false;   // 相手のSPが飛んでくる
      }
      return true;
    };
    ctx.finishNoSp = finishNoSp;   // あいてのAI(aiAnswer)からも同じ判断を使う
    // 交代受けの警戒(aiHoldCare)用: その答えで撃つと**SPが当たるのは何ターン目か**を1回だけシミュして数える
    const spHitTl = (p, a) => {
      const sd = p.side, d = dec[sd], len = d.shots.length, save = d.shots[p.seq], saveW = d.wait;
      if (a.a === 'opt' || a.a === 'auto') d.shots[p.seq] = { wait: 'opt', after: d.wait, mv: a.mv || null };
      else if (a.a === 'fire') d.shots[p.seq] = { wait: d.wait + (a.after || 0), mv: a.mv };
      else if (a.a === 'hold1') d.shots[p.seq] = { wait: 'hold', hold: 1, after: d.wait, mv: a.mv || null };
      else if (a.a === 'bluff') d.shots[p.seq] = { wait: 'en', until: a.until, mv: a.mv };
      else return { tn: null, tl: [] };
      const cutA = [0, 1].filter(x => dec[x].swapTo != null).map(x => dec[x].swapAt);
      const r = PvpEngine.simulate(D, legCfg(0), legCfg(1),
        { ...SIMOPT, stopAt: cutA.length ? Math.min(...cutA) : 0 });
      if (save !== undefined) d.shots[p.seq] = save; else d.shots.length = len;
      d.wait = saveW;
      const tl = rbTurns(r);
      let n = 0, out = null;
      for (const t of tl) {
        for (const e of t.ev[sd]) if (e.full !== undefined) { if (n === p.seq) out = t.tn; n++; }
        if (out != null) break;
      }
      return { tn: out, tl };
    };
    ctx.spHitTl = spHitTl;
    ctx.spHit = (p, a) => spHitTl(p, a).tn;
    // 決断を1つずつ解決する(1つ決めるたびに1ターン目から回し直す。1回のシミュは0.02ms未満)
    for (let guard = 0; guard < 90; guard++) {
      // ---- 交代先が、入ってきた1発でその場で倒れる対面(2026-09-22タダシさん確定) ----
      // 交代に使う1ターンのあいだに相手のノーマルアタックが入り、HPが尽きる。だれも行動しないので決断も無い。
      // 形はエンジンの結果と同じにして(両者が動けない1ターンを回して書き足す)、あとの流れ
      // (倒れた→次のポケモンを選ぶ・KOの表示・時計)はふつうの対面と同じ道を通す
      if (legSwapKo) {
        const k = legSwapKo, sd = k.side, od = 1 - sd;
        res = PvpEngine.simulate(D, { ...legCfg(0), stallStart: 1 }, { ...legCfg(1), stallStart: 1 }, { ...SIMOPT, stopAt: 1 });
        const row = res.rows[0], fo = res.final[od], fs = res.final[sd];
        const fmv = D.moves[ros[od][cur[od]].pol.fast];
        row.ev = [null, null];
        row.ev[od] = { move: k.mv, dmg: k.dmg, tn: fmv ? fmv.tn : 1 };
        row.stalled = [sd === 0, sd === 1];
        fs.hp = 0; fs.resume.hp = 0;
        fo.en = fo.resume.en = Math.min(100, (fo.en || 0) + k.eg);
        row.state = [0, 1].map(x => ({ hp: res.final[x].hp, en: res.final[x].en }));
        res.rows = [row]; res.turns = 1; res.winner = od; res.stopped = false;
        ctx.ck = tn => base + tn + GB_SP_TURNS * spTot + extraTot;
        ctx.tl = rbTurns(res);
        break;
      }
      const cutA = [0, 1].filter(s => dec[s].swapTo != null).map(s => dec[s].swapAt);
      if (timeCut) cutA.push(timeCut);
      const sopt = { ...SIMOPT, stopAt: cutA.length ? Math.min(...cutA) : 0 };
      res = PvpEngine.simulate(D, legCfg(0), legCfg(1), sopt);
      // 撃ったSPアタックぶんだけ実時間が進む。交代のクールタイムの判定にも使う
      const spc = gbSpc(res);
      ctx.ck = tn => base + tn + GB_SP_TURNS * (spTot + gbSpAt(spc, tn)) + extraTot;
      // ---- 制限時間(4分30秒)に達したらそこで打ち切る(2026-09-08タダシさん指示) ----
      // 時計はSPの演出と次のポケモン選びの時間も含むので、達するターンはシミュのたびに求め直す
      // ⚠ 毎回求め直す(決断が増えるとSPの演出ぶんで達するターンが**手前に動く**。最初の1回だけだと、
      //   古い位置より前にあいての交代が入って打ち切れず、制限時間を大きく超えてしまった・実際に踏んだ)
      {
        let tLim = 0;
        for (let tn = 1; tn <= res.turns; tn++) if (ctx.ck(tn) >= GB_ROUND_TURNS) { tLim = tn; break; }
        if (tLim !== timeCut) { timeCut = tLim; continue; }
      }
      ctx.tl = rbTurns(res);
      // ---- 遅いSP入力は通らない(2026-09-09タダシさん指摘・実戦の再現) ----
      // 押してから発動する切れ目の前に、あいてのSPアタックが解決してしまったら、実戦ではその入力は
      // 演出のあいだに消えて反映されない(押し直しが要る)。同じターンに間に合っていれば同時発動＝CMP順。
      // 従来は台本モードがそのまま「あいてのSPのあと」に発動させていた(ルナアーラのシャドーボールが
      // ゼルネアスのムーンフォースの後に勝手に発動した・タダシさん報告)
      if (rt && mspPlan.length) {
        const fm0 = D.moves[P0.pol.fast], tnMe0 = fm0 && fm0.tn ? fm0.tn : 1;
        const gone = mspPlan.filter(x => {
          if (x.on <= 1) return false;   // 交代前に投げ済みのぶんは対象外
          const a = ans[x.key], p0 = a && a.p != null ? Math.max(1, a.p) : Math.max(1, x.on - tnMe0);
          // 押した瞬間のターン(p0)は「その行まで見えている」ので対象外。その後〜発動の前(on-1)まで
          return ctx.tl.some(t => t.tn > p0 && t.tn < x.on && t.ev[1].some(e => e.full !== undefined));
        });
        if (gone.length) {
          for (const x of gone) {
            const a = ans[x.key], p0 = a && a.p != null ? Math.max(1, a.p) : Math.max(1, x.on - tnMe0);
            const st0 = ctx.tl.find(t => t.tn > p0 && t.tn < x.on && t.ev[1].some(e => e.full !== undefined)).tn;
            if (a) a.late = true;   // 押し直せるように印を残す(manualSp が見る)
            log.push({ side: 0, kind: 'msp', seq: x.on, w: 0, tn: st0, key: x.key, gt: base + st0,
              ans: { a: 'late', mv: x.move }, auto: false, late: true });
            mspPlan.splice(mspPlan.indexOf(x), 1);
          }
          continue;   // 台本が変わったので回し直す
        }
      }
      // 交代受け(aiPivotAt)の読み用: **ユーザーはこの先もふつうにSPを撃ってくる前提**で1回だけ回す。
      // res のほうは timing:'shots' で、まだ答えていない発が空プラン＝「撃たない」になるので、
      // そのまま読むと「SPは飛んでこない」と誤読する(finishNoSp と同じ落とし穴)
      // リアルタイムでまだ押していないなら「最適で撃ってくる」前提で読む(台本が空だと「撃ってこない」と誤読する)
      ctx.tlPred = rbTurns(PvpEngine.simulate(D,
        rt ? (mspPlan.length ? legCfg(0) : { ...legCfg(0), timing: 'optimal', plan: undefined })
           : { ...legCfg(0), shotRest: { mode: 'opt' } }, legCfg(1),
        { ...SIMOPT, stopAt: dec[0].swapTo != null ? dec[0].swapAt : 0 }));
      // ---- 交代受けの「読み」が外れたら、AIは押していない＝交代しない(2026-09-07) ----
      // 交代受けはボタンを**そのターンに押す**技なので、ユーザーがSPをずらしたら空振りになる。
      // 決めた時点の読み(pivotX)と、いまの読みが食い違ったら交代そのものを取り消す。
      // これがあるので、ユーザーの「交代受けを防ぐ」が本当に効く
      // ⚠ 取り消すのは**ユーザーが0.5秒待った(hold)とき**だけ(2026-09-08タダシさん指示)。
      //   ＋Nでノーマルアタックを足しただけなら、実戦では相手はその切れ目で交代ボタンを押しているので
      //   交代はそのまま起きる(押した交代は引っ込められない)。ユーザーのSPの選択は対面が切れて
      //   新しい対面で聞き直される＝「相手が交代してきたのを見て選び直す余地」になる。
      //   従来は＋1を選ぶだけで読みが外れて交代が消えていた(＝あいてが交代してこないように見えた)
      if (dec[1].pivotX != null) {
        const t2 = ctx.tlPred.find(t => t.tn >= dec[1].swapAt && t.ev[0].some(e => e.full !== undefined));
        // 決めた時点より**あとに増えた**hold だけを見る(決める前からあった hold は読みに織り込み済み・2026-09-10)
        const held = holdsIn(dec[0]) > (dec[1].pivotHolds || 0);
        if (held && (!t2 || t2.tn !== dec[1].pivotX)) {
          const lg = log.find(x => x.key === dec[1].pivotKey);
          if (lg) { lg.ans = { a: 'stay' }; lg.tn = lg.tn0 != null ? lg.tn0 : lg.tn; }
          dec[1].swapTo = null; dec[1].swapAt = 0; dec[1].pivotX = null; dec[1].pivotKey = null;
          continue;   // 前提が変わったのでもう一度回し直す
        }
      }
      const pts = gbPoints(ctx.tl, ctx, dec);
      // リアルタイム: こちらのSPと交代は質問しない(ボタンで押す)。答えも記録しない＝チップは msp/msw だけ
      if (rt) pts.forEach(x => { if (x.side === 0 && (x.kind === 'sp' || x.kind === 'swap')) handled.add(gbKey(li, x.side, x.kind, x.seq, x.w)); });
      // 手動交代(HUDの⇄ボタン・kind msw・2026-09-01): 記録があれば時系列の位置で反映する。
      // クールタイム・控えの生存・先の打ち切りを検証し、通らなければ黙って捨てる(前提が変わった古い記録)
      let mkey = Object.keys(ans).find(k => k.indexOf(li + ':0:msw:') === 0 && !handled.has(k));
      let ma = mkey ? ans[mkey] : null;
      if (!mkey && carried) {
        // 持ち越した交代: この対面の最初の切れ目(実際の行で見る)に置く。押した瞬間は対面の頭より前(p=0)
        const c0 = ctx.tl.find(t => cutAt(t, 0));
        if (c0) { mkey = gbKey(li, 0, 'msw', c0.tn, 0); ma = { a: 'toq', to: carried.to, p: 0 }; }
      }
      const mtn = mkey ? +mkey.split(':')[3] : -1;
      const p = pts.find(x => !handled.has(gbKey(li, x.side, x.kind, x.seq, x.w)));
      // 同じターンの質問より先に交代を反映する(交代したターンのSPの質問を出さないため)
      if (mkey && (!p || mtn <= p.tn)) {
        handled.add(mkey);
        if (ma && ma.a === 'toq' && ctx.swTo[0].includes(ma.to) && dec[0].swapTo == null
            && mtn >= 1 && mtn <= res.turns && ctx.ck(mtn) >= ctx.swOk[0]) {
          // ---- 遅い交代受けは通らない(2026-09-08タダシさん指示・実戦の再現) ----
          // 押してから実際に交代が起きる(切れ目の)ターンまでの間に、あいてのSPアタックが発動してしまったら、
          // 実戦ではその交代入力は反映されず、SPのあとはそのまま場に残ってノーマルアタックを打ち直す。
          // 従来は「SPを受けてから交代」になっていた(失敗した交代受けが、ただの交代として通っていた)
          const fm0 = D.moves[P0.pol.fast], tnMe0 = fm0 && fm0.tn ? fm0.tn : 1;
          // 押した瞬間のターン(p)は「その行まで見えている」ので対象外＝その後〜切れ目まで(msp の late と同じ窓)。
          // 対面をまたいで持ち越した交代(carry)は p=0 なので、この対面の頭からが対象
          const win0 = ma.p != null ? Math.max(0, ma.p) : Math.max(1, mtn - tnMe0 + 1);
          const late = ctx.tl.some(t => t.tn > win0 && t.tn <= mtn && t.ev[1].some(e => e.full !== undefined));
          if (late) {
            log.push({ side: 0, kind: 'msw', seq: mtn, w: 0, tn: mtn, key: mkey, gt: base + mtn,
              ans: { a: 'late', to: ma.to }, auto: false, late: true });
            continue;   // 交代は起きない(クールタイムも消費しない)
          }
          log.push({ side: 0, kind: 'msw', seq: mtn, w: 0, tn: mtn, key: mkey, gt: base + mtn, ans: ma, auto: false });
          dec[0].swapTo = ma.to; dec[0].swapAt = mtn; dec[0].mswP = win0;
        }
        continue;
      }
      if (!p) break;
      p.key = gbKey(li, p.side, p.kind, p.seq, p.w);
      p.gt = base + p.tn;
      // 交代を押したあと(押した瞬間〜実際に交代するターン)のじぶんのSPの質問は出さない(2026-09-08タダシさん指示)。
      // 実戦では交代を押したらSPは撃てない。従来は同じターンにSPの選択もできてしまい、
      // 交代受けを狙いながらSPも撃てる(ありえない)状態になっていた
      // 飛ばした質問の答えは記録からも消す(画面に出ないまま残ると、並びが変わったとき別のポケモンに当たる)
      if (p.side === 0 && p.kind === 'sp' && dec[0].mswP != null && p.tn >= dec[0].mswP) { handled.add(p.key); delete ans[p.key]; continue; }
      // あいてが「倒されそうなので逃げる」(w=2)と決めたあとの、同じターン以降のSPの質問は出さない(交代するので撃たない)
      if (p.side === 1 && p.kind === 'sp' && dec[1].escAt != null && p.tn >= dec[1].escAt) { handled.add(p.key); delete ans[p.key]; continue; }
      // 投げ済みのSP: 対面の頭の最初のSPは、交代前に投げたわざをそのまま即打ち(交代先を見て選び直さない)。
      // 投げている最中は交代もできない(あいての対面の頭の「交代する？」は残る)
      let forced = null;
      if (p.kind === 'sp' && p.seq === 0 && inflight[p.side]) forced = { a: 'fire', mv: inflight[p.side], pw: inflightPw[p.side] };
      else if (p.kind === 'swap' && p.seq === 0 && p.side === 1 && inflight[1]) forced = { a: 'stay' };
      // 古い答え・投げ済みが、いま場に出ているポケモンのわざ／出せる控えに合わなければ無かったことにする(ansFits)
      const chS = ((p.side ? P1 : P0).pol.charged) || [];
      if (forced && !ansFits(forced, chS, null)) forced = null;
      if (ans[p.key] && !ansFits(ans[p.key], chS, p.kind === 'swap' ? ctx.swTo[p.side] : null)) delete ans[p.key];
      let a = forced || ans[p.key];
      if (!a && p.side === 1) {
        // あいてAIの判断: その時点より前に押されたじぶんのSPだけを見せる(交代受けの読み tlPred も同じ範囲で作り直す)
        const savePred = ctx.tlPred;
        if (rt) {
          aiSee = p.tn;
          const vis = mspPlan.filter(x => mspPressOf(x) < aiSee);
          aiPlanSig = vis.map(x => x.on + ':' + x.move).join(',') || '-';
          ctx.tlPred = rbTurns(PvpEngine.simulate(D,
            vis.length ? legCfg(0) : { ...legCfg(0), timing: 'optimal', plan: undefined }, legCfg(1),
            { ...SIMOPT, stopAt: dec[0].swapTo != null ? dec[0].swapAt : 0 }));
        }
        try { a = aiAnswer(p, ctx); } finally { aiSee = null; aiPlanSig = ''; ctx.tlPred = savePred; }
      }
      if (!a && p.side !== 1) a = stepwise ? null : RB_AUTO[p.kind];
      if (!a) {
        pending = { ...p, optNs: optNsOf(p), noSp: p.side === 0 && finishNoSp(p),
          holds: holdsOf(p), ctx };
        pending.opts = gbChoices(pending, ctx);
        break;
      }
      handled.add(p.key);
      // 投げ済みSPで固定した「このまま」はチップに出さない(2026-09-08タダシさん指示・情報として意味が無い)
      if (!(forced && p.kind === 'swap')) log.push({ ...p, ans: a, auto: !ans[p.key], locked: !!forced });
      if (p.kind === 'swap') {
        if (a.a === 'stay') continue;
        // a.at = 交代受け(HARD)でタイミングを合わせたターン。無ければ従来どおり質問のターンで交代する。
        // **チップも実際に交代したターンへ動かす**(時系列の順番を崩さないため)
        const at = a.at != null ? Math.max(p.tn, Math.min(a.at, res.turns)) : p.tn;
        dec[p.side].swapTo = a.to;
        dec[p.side].swapAt = Math.max(1, at);
        if (a.at != null && a.x != null) { dec[p.side].pivotX = a.x; dec[p.side].pivotKey = p.key; dec[p.side].pivotHolds = holdsIn(dec[0]); }
        if (at !== p.tn) { log[log.length - 1].tn0 = p.tn; log[log.length - 1].tn = at; }
        if (p.w === 2) dec[p.side].escAt = dec[p.side].swapAt;
        continue;
      }
      rbApply(dec[p.side], p, a);   // sp / sh の反映はロケット団と同じ
    }
    res.final[0].name = P0.name;
    res.final[1].name = P1.name;
    // リアルタイムで押したSP: 実際に発動したターンにチップを置く(押しても撃てなかったぶんは出さない)
    if (rt && mspPlan.length) {
      const tlF = rbTurns(res); const used = new Set();
      for (const x of mspPlan) {
        const ft = tlF.find(t => t.tn >= x.on && !used.has(t.tn) && (t.ev[0] || []).some(e => e && e.full !== undefined));
        if (!ft) continue;
        used.add(ft.tn);
        log.push({ side: 0, kind: 'msp', seq: x.on, w: 0, tn: ft.tn, key: x.key, gt: base + ft.tn, ans: { a: 'fire', mv: x.move, pw: x.pw }, auto: false });   // pw=出来(チップの札)
      }
    }
    const down = [res.final[0].hp <= 0, res.final[1].hp <= 0];
    // 制限時間で打ち切られた対面(倒れてもいない・交代でもない)
    const timeUp = !!(timeCut && res.stopped && res.turns === timeCut && !down[0] && !down[1]);
    // 制限時間に達したターンに倒れた(倒したSPの演出のあいだに時計が切れた)ときもバトルはそこで終わり(2026-09-22ランダム検査で発見)。
    // 従来は「倒れた」が優先されて次の対面が始まり、制限時間を過ぎてから1ターン戦っていた。勝敗は残りの匹数→残りHPのふつうの時間切れと同じ
    const timeHit = !!(timeCut && res.turns >= timeCut);
    const swapped = [0, 1].map(s =>
      !!(res.stopped && !timeUp && dec[s].swapTo != null && dec[s].swapAt <= res.turns && !down[0] && !down[1]));
    // ---- 交代を押していたのに起きなかった(2026-09-10) ----
    // 切れ目の前に対面が終わった(倒した・倒された・タイムアップ)か、相手が先に交代して対面が切れた。
    // 従来はチップが「交代した！」のまま残っていた(幽霊のチップ)。
    // **ユーザーが押した交代は、相手が先に交代しただけなら次の対面へ持ち越す**(carryMsw)＝実戦では
    // 押した交代は取り消されず、次の切れ目で実行されるため。対面が終わった場合は流れる
    carryMsw = null;
    for (const s of [0, 1]) {
      if (dec[s].swapTo == null || swapped[s]) continue;
      const lg = log.find(x => x.side === s && (x.kind === 'msw' || x.kind === 'swap') && !x.late
        && x.ans && x.ans.to === dec[s].swapTo && x.tn === dec[s].swapAt);
      if (!lg) continue;
      const ended = down[0] || down[1] || timeUp;
      if (ended) lg.ans = { a: 'late', to: dec[s].swapTo, why: 'end' };
      else if (s === 0) {
        // 相手の交代で対面が先に切れた: ユーザーの押した交代は次の対面の最初の切れ目で実行する
        carryMsw = { to: dec[0].swapTo, key: lg.key };
        lg.ans = { a: 'late', to: dec[0].swapTo, why: 'carry' };
      } else { log.splice(log.indexOf(lg), 1); continue; }   // あいての交代は次の対面で改めて判断する(チップは出さない)
      lg.late = true; lg.tn = Math.min(lg.tn, res.turns); lg.gt = base + lg.tn;
    }
    // ---- 交代前に投げられたSPは、交代先にそのまま当たる(2026-09-08タダシさん指示) ----
    // 従来は対面が切れると新しい対面の頭でSPを選び直していたので、あいてが**交代先を見てから**
    // 効くわざを撃っているように見えた(交代受けの意味が薄れる)。切れ目の次のターンに着弾する
    // SPがあれば、その側の「投げ済み」として持ち越す(交代した側のSPは投げていないので対象外)
    inflight = [null, null]; inflightPw = [null, null];
    if (res.stopped && (swapped[0] || swapped[1])) {
      const S = res.turns;
      const t2 = rbTurns(PvpEngine.simulate(D, legCfg(0), legCfg(1), { ...SIMOPT, stopAt: S + 1 })).find(t => t.tn === S + 1);
      for (const s of [0, 1]) {
        if (swapped[s] || !t2) continue;
        const e = (t2.ev[s] || []).find(x => x && x.full !== undefined);
        if (!e) continue;
        const P = s ? P1 : P0;
        const id = (P.pol.charged || []).find(k => D.moves[k] && D.moves[k].n === e.move);
        if (id) {
          inflight[s] = id;
          // この対面で撃った数＝次の発の番号。その発の答えの出来(pw)を持ち越す
          const nFired = res.rows.filter(r => r.ev[s] && r.ev[s].full !== undefined).length;
          inflightPw[s] = (dec[s].shots[nFired] || {}).pw;
        }
      }
    }
    // optNs・noSpはじぶん側のSPだけ計算する(あいて側の編集ウィンドウでは表示に出ないだけ。
    // オートバトルの探索がgbPlayを何百回も呼ぶので、余計なシミュを増やさない)
    const points = log.map(p => {
      const q = { ...p, gt: base + p.tn, optNs: optNsOf(p),
        noSp: p.kind === 'sp' && p.side === 0 && finishNoSp(p), holds: holdsOf(p), ctx };
      q.opts = gbChoices(q, ctx);
      return q;
    });
    const rs0 = st[0][cur[0]].resume, rs1 = st[1][cur[1]].resume;
    legs.push({ res, base, myIdx: cur[0], foeIdx: cur[1], meName: P0.name, foeName: P1.name,
      swOk: swOk[0], fswOk: swOk[1],   // 交代解禁の通しターン(HUDの交代タイマー用・両側)
      meDown: down[0], foeDown: down[1],
      swapped0: swapped[0], swapped1: swapped[1],
      // あいての交代が**交代受けを狙ったもの**か(演出はこれを狙ったときだけ出す)
      pivot1: !!(swapped[1] && dec[1].pivotX != null),
      swapTo0: swapped[0] ? dec[0].swapTo : null, swapTo1: swapped[1] ? dec[1].swapTo : null,
      pol: P0.pol, foePol: P1.pol, li, points,
      leadPts: li === 0 ? leadPts : [null, null],
      leadFrom: li === 0 ? leadFrom : [null, null],
      leadHits: li === 0 ? leadHits : [null, null],
      swapHit: legSwapHit,   // 交代で交代先に入った打ちかけの1発(対面の頭に表示)
      extra: extraTot,   // この対面の頭までの「次のポケモン選び」の累計(ターン換算・時計に足す)
      timeUp: timeHit,   // この対面の最後で制限時間に達した(倒れたターンと同時のときも)
      hud: { hp0: rs0 ? Math.max(0, rs0.hp) : res.final[0].hpMax, en0: rs0 ? rs0.en : 0,
             b0: ((rs0 && rs0.buffs) || [0, 0]).slice(),
             hp1: rs1 ? Math.max(0, rs1.hp) : res.final[1].hpMax, en1: rs1 ? rs1.en : 0,
             b1: ((rs1 && rs1.buffs) || [0, 0]).slice(),
             g0: (rs0 && rs0.gulp) || null, g1: (rs1 && rs1.gulp) || null },
      pending: pending && pending.key.slice(0, pending.key.indexOf(':')) === String(li) ? pending : null });
    if (pending) break;
    base += res.turns;
    spTot += gbSpAt(gbSpc(res), res.turns);   // この対面で撃たれたSPアタックの数(両者ぶん)
    shLeft[0] = res.final[0].shields;
    shLeft[1] = res.final[1].shields;
    if (timeUp) {   // 制限時間: 残りHPだけ持ち越して終わり(倒れてもいない・交代もしない)
      [0, 1].forEach(s => { st[s][cur[s]].resume = res.final[s].resume; });
      timeUpAll = true;
      break;
    }
    [0, 1].forEach(s => {
      st[s][cur[s]].alive = !down[s];
      st[s][cur[s]].resume = down[s] ? null : res.final[s].resume;
    });
    if (timeHit) { timeUpAll = true; break; }   // 倒れたターンに制限時間に達した: 次のポケモンは出さずに終わり
    if (!down[0] && !down[1] && !swapped[0] && !swapped[1]) break;   // 上限ターンまで決着せず
    // 倒れた側は次を出す(じぶんは選べる・あいては順番どおり＝チップで変更できる)
    for (const s of [0, 1]) {
      if (!down[s]) continue;
      const rest = ros[s].map((p, k) => k).filter(k => st[s][k].alive);
      if (!rest.length) { cur[s] = -1; continue; }
      if (rest.length > 1) {
        const key = gbKey(li, s, 'next', 0, 0);
        const nctx = { ...ctx, swTo: s ? [ctx.swTo[0], rest] : [rest, ctx.swTo[1]] };
        if (ans[key] && !ansFits(ans[key], null, rest)) delete ans[key];   // 倒れた控えを指す古い答えは捨てる
        // 両方が同時に倒れたときは、AIはユーザーが次に何を出すか**分からない**ので読み合いにならない。
        // 完全な運まかせなので**2分の1のコイントス**にする(2026-08-18タダシさん指示)。
        // ただし決断を1つ選ぶたびに1ターン目から回し直す作りなので、**同じ場面なら必ず同じ結果**に
        // なる決め方(場面から作るハッシュ)にしないと、選び直すたびに勝手に変わってしまう。
        // **HARD(omni)は例外**: ユーザーの選択(この時点でcur[0]に入っている)を見てから、
        // それに合わせて出す(手の内おみとおしの難易度なのでコイントスにしない)
        const a = ans[key] || (stepwise && s === 0 ? null
          : (s === 1 ? ((down[0] && !ai.omni) ? { a: 'to', to: rest[gbCoin(key + rest.join(',')) % rest.length] }
                                : aiAnswer({ kind: 'next', side: 1 }, nctx))
                     : RB_AUTO.next));
        const pt = { kind: 'next', side: s, seq: 0, w: 0, key, tn: res.turns, gt: base, ctx: nctx,
          opts: gbChoices({ kind: 'next', side: s }, nctx), ans: a, auto: !ans[key] };
        if (!a) { pending = pt; legs[legs.length - 1].pending = pt; break; }
        if (s === 0) legs[legs.length - 1].nextPoint = pt;
        else legs[legs.length - 1].foeNextPoint = pt;
        cur[s] = a.a === 'to' && rest.includes(a.to) ? a.to : nextAlive(s, cur[s]);
        // 選ぶのにかかった時間(秒・答えに t で入る)は時計に足す＝交代のクールタイムと制限時間に効く
        if (s === 0 && a.t) extraTot += Math.round(Math.min(GB_NEXT_WAIT / 1000, Math.max(0, +a.t)) * 2);
      } else cur[s] = rest[0];
      newIn[s] = true;
      koIn[s] = true;   // 倒されて出し直した＝相手はこれを見てから交代を決める(1秒後)
      // 出し勝った初手の温存の合図(2026-08-30タダシさん指示): ユーザーは**交代できたのに**
      // 不利な対面から交代せず倒された(ABAで出し負けた形)＝「裏にこのポケモンが苦手な
      // もう1匹がいる」と知らせたのと同じ。いま出てきたポケモンの他にまだ控えがいる
      // (rest>=2＝隠れた1匹が残っている)ときだけ意味を持つ。
      // **交代の自由は対面の頭からあったことが条件**(legStartCk・2026-08-31修正):
      // 開幕交代のロックが対面の終わりぎわに切れただけでは「残る選択をした」ことにならない
      if (s === 0 && !down[1] && !swapped[0] && rest.length >= 2
          && swOk[0] <= legStartCk) keepLead = true;
    }
    if (pending) break;
    // 手動交代の実行(両方同時なら、お互いの打ちかけの1発は無しにする)
    chase = swapped[0] && !swapped[1];   // ユーザーだけが逃げた → AIは追っている側
    const both = swapped[0] && swapped[1];
    // ⚠ SPアタックの発動直後の交代は1ターンを消費しない(2026年からの仕様・2026-09-22タダシさん確定)。
    //   自分のSPでも相手のSPでも同じ。交代のターンにSPが解決していたら、交代先は次の対面の1ターン目から動ける
    //   (＝周期もずれない)。それ以外の交代は従来どおり1ターンかかる
    const spSwap = spAt(rbTurns(res).find(t => t.tn === res.turns));
    aligned = swapped[0] === swapped[1] || spSwap;   // 片方だけ交代した対面はズレる(両方・どちらもなし・SP直後ならそろう)
    // ⚠ 交代先に入る「打ちかけの1発」は、交代した瞬間に相手のノーマルアタックが**本当に途中だった**ときだけ(2026-09-10)。
    //   交代受けは切れ目がそろったときに起きるので、相手のノーマルアタックはちょうど当たり終わっている(打ちかけは無い)。
    //   それでも1発足していたため、交代先に「足した1発＋打ち直した1発」の2発が入ってから SP が出ていた(タダシさん報告)
    const rowS = rbTurns(res).find(t => t.tn === res.turns);
    for (const s of [0, 1]) {
      if (!swapped[s]) continue;
      // ⚠ SPが解決したターンは両者のノーマルアタックが仕切り直し(打ちかけは前倒しで完了ずみ)なので、打ちかけの1発は無い
      // ⚠ 相手が交代の1ターン(硬直)で何も打ち始めていないときも打ちかけは無い(2026-09-22ランダム検査で発見):
      //   相手が交代した直後の1ターン目にこちらも交代すると(実戦の「返し交代」)、相手はまだノーマルアタックを
      //   打ち始めていないのに1発を足し、交代先に余分なダメージとゲージが付いていた
      doSwap(s, dec[s].swapTo, base + GB_SP_TURNS * spTot + extraTot,
        !both && !spSwap && !cutAt(rowS, 1 - s) && !stalledAt(rowS, 1 - s));   // 交代解禁は時計で持つ
      if (!both && !spSwap) lagIn[s] = 1;   // 交代した側は次の対面の1ターン目に動けない(SP発動直後の交代だけは例外)
    }
  }
  const meLeft = st[0].filter(x => x.alive).length;
  const foeLeft = st[1].filter(x => x.alive).length;
  const hpSum = (side, ros2) => st[side].reduce((sum, x, i) => {
    if (!x.alive) return sum;
    const max = PvpEngine.buildStats(D, ros2[i].base).hp;
    return sum + (x.resume ? Math.max(0, x.resume.hp) / max : 1);
  }, 0);
  const hpLeft = hpSum(0, picks), foeHpLeft = hpSum(1, foes);
  // タイムアップの勝敗: 残りの匹数 → 残りHP(割合の合計)の順で比べる。同じなら引き分け
  let outcome, tieBy = null;
  if (pending) outcome = 'playing';
  else if (timeUpAll) {
    // ⚠ シールドの枚数は見ない(2026-09-22タダシさん確定のバトルルール。それまでは2番目に見ていた)
    const cmp = [[meLeft, foeLeft, 'count'], [hpLeft, foeHpLeft, 'hp']];
    outcome = 'draw';
    for (const [a, b, k] of cmp) { if (Math.abs(a - b) > 1e-9) { outcome = a > b ? 'win' : 'lose'; tieBy = k; break; } }
  } else outcome = foeLeft === 0 ? (meLeft > 0 ? 'win' : 'draw') : (meLeft === 0 ? 'lose' : 'timeout');
  return { legs, picks, foes, st, outcome, meLeft, foeLeft, pending, turns: base, hpLeft, foeHpLeft,
    timeUp: timeUpAll, tieBy,
    clock: base + GB_SP_TURNS * spTot + extraTot,   // 実時間(ターン換算)。SPの演出と次のポケモン選びの時間を含む
    myShLeft: shLeft[0], foeShLeft: shLeft[1], nMe: picks.length, nFoe: foes.length };
}

// ---- オートバトル(最善手の探索) ----
// ロケット団の rbFind と同じビームサーチ。あいての決断はAIが自動で答えるので、
// 探索が枝分かれさせるのは「じぶんの決断」だけになる(pendingはじぶん側でしか起きない)
function gbScore(bt) {
  const win = bt.outcome === 'win' ? 1 : 0;
  const killed = bt.nFoe - bt.foeLeft;
  return win * 1e7 + killed * 1e5 + bt.meLeft * 2000 + bt.hpLeft * 800 - (bt.clock != null ? bt.clock : bt.turns);
}
function gbFind(picks, foes) {
  const evalAns = ans => {
    const bt = gbPlay(picks, foes, ans, false);
    return { ans, bt, sc: gbScore(bt) };
  };
  let best = evalAns({});
  let beam = [best];
  for (let depth = 0; depth < 24; depth++) {
    const cand = [];
    for (const b of beam) {
      const step = gbPlay(picks, foes, b.ans, true);
      if (!step.pending) continue;
      for (const o of step.pending.opts) cand.push(evalAns({ ...b.ans, [step.pending.key]: { ...o } }));
    }
    if (!cand.length) break;
    cand.sort((x, y) => y.sc - x.sc);
    beam = cand.slice(0, 5);
    if (beam[0].sc > best.sc) best = beam[0];
  }
  return best;
}

// ---- GBL模擬戦の画面(runRkBuild/rbRenderの対人版。再生・HUD・決断ウィンドウの作りは同じ) ----
function runMockBuild() {
  const body = document.querySelector('#mock .gbbody');
  syncGbFoeSlots();   // リーグが変わるとあいての実数値・CPも変わるので毎回そろえる
  renderSd();         // 見せ合いルールの入力・選出パネル(OFFのときは切替タブをそろえるだけ)
  // 操作(選択式／リアルタイム)の点灯は**枠が空でも**そろえる(2026-09-08タダシさん報告「リアルタイムが押せない」:
  // 枠が空だと下の早期リターンで描き直しが終わり、押しても点灯が変わらなかった)。
  // リアルタイムはバトルが流れている中で押す形なので、「結果だけ見る」「オートバトル」「速さ」は使えない
  if (rtOn()) { RB.step = true; RB.goal = null; RBV.speed = 1; }
  document.querySelectorAll('#gbrt button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.v === '1') === !!MK.rt));
  updateUrl();
  clearInterval(RBV.timer); RBV.timer = null;
  let picks, foes, sig;
  // あいて1匹ぶんの計算用の形。わざオート(2026-08-20)なら枠の選択を無視して環境の定番構成で戦う
  const foeOf = f => {
    const mv = MK.foeAuto ? mockDefaultMoves(f.key, f.shadow) : f;
    return { m: f, base: ptBase(f),
      pol: { fast: mv.fast, charged: spOf(f.key, [mv.c1, mv.c2]) }, name: ptName(f) };
  };
  if (sdOn()) {
    // ---- 見せ合いルール: 6匹から選出した3匹どうしで戦う ----
    const ready = sdList('my').length >= 3 && sdList('foe').length >= 3;
    const fp = ready ? sdFoePickCached() : [];
    const mine = SD.pick.map(i => SD.my[i]).filter(Boolean);
    const ft = fp.map(i => SD.foe[i]).filter(Boolean);
    if (!ready || mine.length < 3 || !ft.length) {
      body.innerHTML = ready
        ? '<div class="mtnote">上の<b>選出</b>で、じぶんの3匹を選んでください</div>'
        : '<div class="mtnote">じぶんとあいての<b>6匹</b>を入れてから選出します</div>';
      RBV.sig = undefined; RBV.started = false;
      return;
    }
    picks = mine.map(m => ({ m, base: ptBase(m),
      pol: { fast: m.fast, charged: spOf(m.key, [m.c1, m.c2]) }, name: ptName(m) }));
    foes = ft.map(foeOf);
    sig = JSON.stringify(['sd', mine, ft, cap, cup && cup.slug, SIMOPT.buffMode,
      MK.ai, MK.leadSwap, MK.foeAuto, MK.rt]);
  } else {
    const mineIdx = [0, 1, 2].filter(i => PT[i]);
    const foesIdx = [0, 1, 2].filter(i => GBT[i]);
    if (!mineIdx.length || !foesIdx.length) {
      body.innerHTML = `<div class="mtnote">${!mineIdx.length ? '<b>じぶん</b>' : ''}${!mineIdx.length && !foesIdx.length ? 'と' : ''}` +
        `${!foesIdx.length ? '<b>あいて</b>' : ''}のポケモンを枠に入れてください（1匹ずつでもOK）</div>`;
      return;
    }
    picks = mineIdx.map(i => {
      const mv = gbmOf(i);
      return { m: PT[i], base: ptBase(PT[i]),
        pol: { fast: mv.fast, charged: spOf(PT[i].key, [mv.c1, mv.c2]) }, name: ptName(PT[i]) };
    });
    foes = foesIdx.map(i => foeOf(GBT[i]));
    // 入力(ポケモン・わざ・リーグ・AI等)が変わったら、前のバトルの選択と再生位置は仕切り直す
    sig = JSON.stringify(['mock', PT, GBT, [0, 1, 2].map(i => PT[i] && gbmOf(i)),
      cap, cup && cup.slug, SIMOPT.buffMode, MK.ai, MK.leadSwap, MK.foeAuto, MK.rt]);
  }
  if (RBV.sig !== sig) {
    if (RBV.sig !== undefined) { RB.ans = {}; RBUI.open = null; RB.found = null; }
    RBV.sig = sig; RBV.started = false; RBV.cur = 0; RBV.playing = true;
    // バトルが仕切り直しになったら乱数の種も引き直す(共有リンク由来の種は初回だけ守る)
    RB.rseed = RB.rseedLock ? RB.rseed : (Math.random() * 1e9) | 0;
    RB.rseedLock = false;
  }
  const bt = gbPlay(picks, foes, RB.ans, RB.step);
  gbRender(body, bt, picks, foes);
}

function gbRender(body, bt, picks, foes) {
  setProbTab(anyProbMove(picks.concat(foes).map(p => ({ fast: p.pol.fast, charged: p.pol.charged }))));
  RBUI.pts = {}; RBUI.order = [];
  // シールドの質問と同時に出す「交代受け成功！」(atStop が質問を出す直前に流す)
  let pivotWin = null;
  const regPt = p => { if (p) { RBUI.pts[p.key] = p; RBUI.order.push(p.key); } };
  bt.legs.forEach(leg => { (leg.leadPts || []).forEach(regPt); (leg.points || []).forEach(regPt); regPt(leg.nextPoint); regPt(leg.foeNextPoint); regPt(leg.pending); });

  // ---- タイムラインの項目(全ターン)と、ターンごとの状況(HUD用)を作る ----
  const items = [], frames = [], legEnd = [], rowHud = [];   // rowHud=行ごとの状態(同時発動でHPを片方ずつ減らすため)
  const hfPut = st => { if (!st) return null; rowHud.push(st); return rowHud.length - 1; };
  // 通しターンごとの「それまでに撃たれたSPアタックの数」。実時間はSPの演出ぶんだけ余分に進む
  // (GB_SP_TURNSの項)。経過時間の表示と交代のクールタイムの残りはこの時計で出す
  const spByGt = [], exByGt = [];
  let spSeen = 0, exSeen = 0;
  const at = (arr, gt) => arr.length ? arr[Math.max(0, Math.min(gt, arr.length - 1))] : 0;
  // 時計＝ターン＋SPの演出(10秒/発)＋次のポケモン選びの時間(対面ごとの累計 leg.extra)
  const ckOf = gt => gt + GB_SP_TURNS * at(spByGt, gt) + at(exByGt, gt);
  let alive0 = picks.length, alive1 = foes.length;
  // 見せ合い用: **場に出て名前が分かった匹**と**たおれた匹**をビットで持つ(3匹なので0〜7)。
  // 下のフレームの3匹の枠が、判明するたびに名前を出し、ひんしになったら暗くする
  let sn0 = 0, sn1 = 0, dd0 = 0, dd1 = 0;
  let sh0 = 2, sh1 = 2;
  const shMax0 = 2, shMax1 = 2;
  // わざオート中に**判明したあいてのSP**(2026-09-01タダシさん指示): 一度撃ったわざは正体が分かるので、
  // その時点から先のHUDのゲージ円は「？」ではなくタイプアイコンで出す。フレームごとに
  // 「その時点までに判明したわざ」の一覧(rv)を持つ=巻き戻せば未判明に戻り、
  // 決断待ちで隠れているSP(部分表示で切った行)は判明扱いにならない
  let rvArr = [];
  const evCell = (list, defKey) => list.map(e => {
    const b = e.buff ? buffTag(e.buff) : '';
    // 「こうかばつぐん／いまひとつ」の札は2026-09-10タダシさん指示で廃止(行がうるさくて見づらい)
    if (e.full !== undefined) return `<span class="ev sp">${mvChip(e.move, 13)}${spqTag(e.pw)}${
      e.shielded ? '' : `<b class="dmg">-${e.dmg}</b>`}${b}</span>${gulpCell(e)}`;
    return `<span class="ev">${mvChip(e.move, 12)}<b class="dmg">-${e.dmg}</b>${b}</span>`;
  }).join('');
  // 🛡ブロックのマークは**シールドを使った側**の列に出す(2026-08-20タダシさん指示)
  const shdCell = oppList => oppList.filter(e => e.shielded)
    .map(e => `<span class="ev shd" title="相手の${e.move}をシールドで防ぎました(ダメージ1)"><i class="blk">🛡ブロック</i></span>`).join('');
  // ミミッキュ: シールドを使わずにSPアタックを受けたとき、初回だけ ばけのかわ が身代わりになる(ダメージ1)。
  // 受けた側の列に出す(2026-09-04タダシさん指示「ばけのかわがはがれた！」)
  const dgCell = oppList => oppList.filter(e => e.disguised)
    .map(e => `<span class="ev shd dg" title="相手の${e.move}をばけのかわが身代わりになって受けました(ダメージ1・1回だけ)"><i class="blk">👻ばけのかわがはがれた！</i></span>`).join('');
  // 0.5秒(1ターン)何も打たずに待ったターン(2026-09-08タダシさん指示)。
  // 何も起きない行になって訳が分からなくなるので、**どちらが待ったのか**を必ず出す
  const waitCell = (r, sd) => r.idle && r.idle[sd]
    ? `<span class="ev wt" title="0.5秒（1ターン）何も打たずに待ちました。ノーマルアタックの周期が1ターンずれるので、あいては交代を差し込めません（交代受けを防ぐ動き）"><i class="blk"><b>${sd ? 'あいて' : 'じぶん'}</b> 1ターン待った</i></span>`
    : '';
  // チップには**どちらの判断か**を必ず書く(2026-08-19タダシさん報告で追加)。
  // 枠の色(金＝あいて)だけでは伝わらず、あいての「撃たない」を自分の判断だと誤解する
  // (実例: オコリザルが起点づくりでSPを温存した場面を、こちらのSP判断だと思われた)
  const chipBtn = p => `<button class="fchip${p.auto ? ' auto' : ''}${p.side ? ' foe' : ''}"
    data-k="${p.key}" title="${p.side ? 'あいての行動です。タップすると、この場面から選び直せます' : 'じぶんの行動です。タップすると、この場面からやり直せます'}"><i class="who">${p.side ? 'あいて' : 'じぶん'}</i>${chipIcon(p)}<b>${gbAnsLabel(p, p.ans)}</b></button>`;
  const chipItem = (p, gt) => ({ gt, html: `<div class="fc${p.side ? ' foe' : ''}">${chipBtn(p)}</div>` });
  // リアルタイム操作では**あいての判断のチップを出さない**(2026-09-10タダシさん指示・実戦に近づける)。
  // 実戦では相手の「もう1発打ってから撃とう」「シールドを使おう」という考えは見えず、
  // 起きたこと(SPの行・🛡ブロックの行・交代のVSカードと演出)だけが見える。選択式は従来どおり出す
  const hideFoeChips = rtOn();
  // 同じターンに両者の決断が並ぶときは1つのフレームに統合する(2026-08-31タダシさん指示・パッと見やすく):
  // SPどうしで発動も同じターンなら真ん中に「同時発動」の札 ／ シールドの答えは左右に並べる。
  // じぶん=左・あいて=右(タイムラインの列と同じ向き)
  const pairItem = (a, b, gt, mid) => ({ gt, html: `<div class="fc pair">${chipBtn(a)}${
    mid ? `<i class="pmid">${mid}</i>` : '<i class="pdiv"></i>'}${chipBtn(b)}</div>` });
  bt.legs.forEach(leg => {
    const i0 = items.length;   // この対面が押し込む要素の先頭(あとで li を付ける)
    const res = leg.res, base = leg.base;
    while (spByGt.length <= base) spByGt.push(spSeen);
    exSeen = leg.extra || 0;
    while (exByGt.length <= base) exByGt.push(exSeen);
    exByGt[base] = exSeen;
    const meta = {
      name0: leg.meName, name1: leg.foeName,
      cp0: res.final[0].cp, cp1: res.final[1].cp,
      max0: res.final[0].hpMax, max1: res.final[1].hpMax,
      sp0: (leg.pol.charged || []).map(id => ({ n: D.moves[id].n, e: D.moves[id].e })),
      sp1: (leg.foePol.charged || []).map(id => ({ n: D.moves[id].n, e: D.moves[id].e })),
      sp0id: (leg.pol.charged || []).slice(),   // リアルタイムのSPボタン用(わざID)
      // SPボタンの与ダメージ用(2026-09-15): 両者の実数値(能力変化はフレームの b0/b1 で毎回掛ける)
      att0: picks[leg.myIdx] && picks[leg.myIdx].base ? spAtt(picks[leg.myIdx].base) : null,
      def1: foes[leg.foeIdx] && foes[leg.foeIdx].base ? spDfn(foes[leg.foeIdx].base) : null,
      // メテノ: HPが半分を切ったあと(コア)の実数値。フレームのHPで使い分ける
      att0c: picks[leg.myIdx] && picks[leg.myIdx].base ? spAtt(picks[leg.myIdx].base, null, 0) : null,
      def1c: foes[leg.foeIdx] && foes[leg.foeIdx].base ? spDfn(foes[leg.foeIdx].base, null, 0) : null,
      fast1: leg.foePol.fast,   // 「あいてのSPまで あと◯発」を出すのに使う
      swOk: leg.swOk || 0, fswOk: leg.fswOk || 0,
    };
    let b0 = leg.hud.b0.slice(), b1 = leg.hud.b1.slice();
    let g0 = leg.hud.g0 || null, g1 = leg.hud.g1 || null;   // ウッウのフォルム(咥えているか)
    // 演出(FX): 対面の頭に「バトル開始のVS」または「くりだした／交代した」を付ける。
    // 開幕交代(どちらの側も)はVSに続けて交代の演出を出す
    sn0 |= 1 << leg.myIdx; sn1 |= 1 << leg.foeIdx;   // この対面で場に出た＝名前が分かった
    const pv = bt.legs[leg.li - 1] || null;
    // 開幕交代があった側は、VSカードには**交代する前の初手**を出す(タダシさん指示)
    const lf = leg.leadFrom || [];
    const vsMe = lf[0] || leg.meName, vsFoe = lf[1] || leg.foeName;
    // HUDの⇄ボタン(msw)で交代した対面は**リアルタイム**＝演出でタイムラインを止めない
    const pvMsw = !!(pv && (pv.points || []).some(x => x.kind === 'msw' && !x.late));
    const fxv = !pv ? [{ k: 'vs', me: vsMe, foe: vsFoe }]
      : [pv.meDown && { k: 'in', side: 0, name: leg.meName },
         pv.foeDown && { k: 'in', side: 1, name: leg.foeName },
         pv.swapped0 && { k: 'swap', side: 0, name: leg.meName, live: pvMsw || undefined },
         pv.swapped1 && { k: 'swap', side: 1, name: leg.foeName }].filter(Boolean);
    if (!pv) (leg.leadPts || []).forEach((pt, sd) => {
      if (pt && pt.ans && pt.ans.a === 'to')
        fxv.push({ k: 'swap', side: sd, name: sd ? leg.foeName : leg.meName });
    });
    // 交代で出てきた側には「交代」の札(2026-09-25タダシさん指示。「くりだした」と見分けがつかず紛らわしいため)
    const swTag = sd => (pv && (sd ? pv.swapped1 : pv.swapped0)) ? '<i class="swtag">交代</i>' : '';
    items.push({ gt: base, o: IT.vs, fx: fxv, html: `<div class="flg"><span class="me">${shMark(vsMe)}${tyIco(vsMe)}${swTag(0)}</span><em>VS</em><span class="foe"><b class="fnm">${shMark(vsFoe)}${tyIco(vsFoe)}</b>${swTag(1)}</span></div>` });
    // 開幕交代のチップは**VSカードの後ろ**(演出の順=VS→交代 と合わせる)
    (leg.leadPts || []).forEach(p => { if (p && !(hideFoeChips && p.side)) items.push({ ...chipItem(p, base), o: IT.lead }); });
    // 開幕交代で入った「相手の打ちかけの1発」。撃ったのは交代しなかった側なので、その側の列に出す
    (leg.leadHits || []).forEach(h => { if (h) {
      const cell = evCell([{ move: h.mv, dmg: h.dmg }]);
      items.push({ gt: base, o: IT.hit, html: `<div class="ft"><div class="c me">${h.side === 1 ? cell : ''}</div><i class="tn">${base}</i>
        <div class="c foe">${h.side === 0 ? cell : ''}</div></div>` });
    } });
    // 手動交代で交代先に入った「打ちかけの1発」も同じ形で対面の頭に出す(2026-08-20タダシさん報告。
    // 出さないと、対面の切れ目をまたいだノーマルアタックがタイムラインから消えたように見える)
    if (leg.swapHit) {
      const cell = evCell([{ move: leg.swapHit.mv, dmg: leg.swapHit.dmg }]);
      items.push({ gt: base, o: IT.hit, html: `<div class="ft"><div class="c me">${leg.swapHit.side === 1 ? cell : ''}</div><i class="tn">${base}</i>
        <div class="c foe">${leg.swapHit.side === 0 ? cell : ''}</div></div>` });
    }
    // ⚠ 対面の切れ目は**同じ通しターンを共有する**(base += res.turns)。ここで上書きすると
    //   「前の対面の最後のターン」の状態が消えるので、先に退避しておく
    //   (演出はその対面のものを出す＝SPのカットイン中に交代後のHUDが出ない・2026-09-07)
    if (leg.li > 0 && frames[base]) legEnd[leg.li - 1] = frames[base];
    let hpA = leg.hud.hp0, hpB = leg.hud.hp1;   // 行ごとに追うHP(ターン終わりの値とは別)
    frames[base] = { meta, li: leg.li, hp0: leg.hud.hp0, en0: leg.hud.en0, hp1: leg.hud.hp1, en1: leg.hud.en1,
      b0: b0.slice(), b1: b1.slice(), g0, g1, sh0, sh1, alive0, alive1, sn0, sn1, dd0, dd1, rv: rvArr };
    const ptAt = {};
    (leg.points || []).forEach(p => { if (hideFoeChips && p.side) return; (ptAt[p.tn] = ptAt[p.tn] || []).push(p); });
    // 側ごとのSPが実際に発動したターンの一覧(seq番目のSP→spTn[side][seq])。
    // 「同時発動」の判定(両者のSPが同じターンに解決)に使う
    const spTn = [[], []];
    rbTurns(res).forEach(t => { for (const i of [0, 1])
      if (t.ev[i].some(e => e.full !== undefined)) spTn[i].push(t.tn); });
    // 決断待ちより先は「まだ起きていない」ので描かない(ロケット団の模擬戦と同じ規則):
    //   sp・swap待ち: 質問ターンの出来事はすべて確定なので全部見せる
    //   sh待ち: 質問対象のあいてのSPから先を隠す
    const pend = leg.pending && leg.pending.kind !== 'next' ? leg.pending : null;
    // 交代受けが決まったか(2026-09-07タダシさん指示): 直前の対面を**手動交代**で終えた側は、
    // この対面の頭で相手のSPを控えで受けたら「交代受け成立」。pvSide = 決めた側(null=なし)
    // じぶん側は「交代したら受けた」という結果で出す(自分で狙って押すものなので)。
    // あいて側は**交代受けを狙った交代のときだけ**(ただ交代しただけで出すとうるさい)
    let pvSide = pv ? (pv.swapped0 ? 0 : pv.pivot1 ? 1 : null) : null;
    // ⚠ **シールドを選ぶのと同時に「交代受け成功！」を出す**(2026-09-07タダシさん指示)。
    //   質問が出ているあいだ、そのSPの行はまだタイムラインに出ないので、
    //   行に付ける演出のままだと**シールドを選んだあと**に出てしまい、決まった瞬間とズレる。
    //   ここで取り分けておいて、質問を出す直前(atStop)に流す
    if (pvSide != null && pend && pend.kind === 'sh' && pend.side === pvSide
        && pend.tn <= GB_PIVOT_SHOW && !RBV.pvDone.has(base + pend.tn)) {
      pivotWin = { gt: base + pend.tn,
        fx: { k: 'pivot', side: pvSide, name: pvSide ? leg.foeName : leg.meName } };
    }
    // ---- ノーマルアタックの打ち始めの点(2026-09-10タダシさん選択) ----
    // 2ターン以上のわざだけ。打ち始め＝その側の前の切れ目の次のターン(cutAt)。1ターンわざは印を出さない。
    // 見た目は gbl.css(fs0/fs1＝打ち始め・--flc0/--flc1＝色)。fl・fe(当たるまで・当たったターン)は線の案の名残で、今は使っていない
    const flOf = {};
    [0, 1].forEach(sd => {
      const fm = D.moves[(sd ? leg.foePol : leg.pol).fast];
      if (!fm || (fm.tn || 1) < 2) return;
      const ja = D.typeJa[MOVE_TYPE[fm.n]] || D.typeJa[fm.t] || '';
      const col = (window.typeColorOf && typeColorOf(ja)) ? typeColorOf(ja).mid : '#8b96c2';
      let last = 0;
      rbTurns(res).forEach(t => {
        const hit = (t.ev[sd] || []).some(e => e && e.full === undefined && e.dmg != null);
        if (hit) for (let k = last + 1; k <= t.tn; k++) {
          const o = flOf[k] || (flOf[k] = { c: [], v: [] });
          o.c.push('fl' + sd); if (k === last + 1) o.c.push('fs' + sd); if (k === t.tn) o.c.push('fe' + sd);
          o.v.push('--flc' + sd + ':' + col);
        }
        if (cutAt(t, sd)) last = t.tn;
      });
    });
    const flCls = tn => flOf[tn] ? ' ' + flOf[tn].c.join(' ') : '';
    const flSty = tn => flOf[tn] ? ` style="${flOf[tn].v.join(';')}"` : '';
    rbTurns(res).forEach(t => {
      if (pend && t.tn > pend.tn) return;
      const gt = base + t.tn;
      const partial = pend && pend.kind === 'sh' && t.tn === pend.tn;
      // 出来事は**処理された順**のまま1行ずつ描く(2026-08-20タダシさん指示)。
      // 同じターンにSPを撃ち合うと、CMP(攻撃実数値×能力変化の高い側が先)で解決の先後が決まる。
      // ターン単位に左右へまとめると、この順番と「どちらがブロックしたのか」が見えなくなる
      let subs = t.sub;
      if (partial) {
        // sh待ちはじぶん側だけで起きる＝質問対象のあいてのSPが入った行から先は「まだ起きていない」
        // (そのSPより後に解決される出来事は、シールドの答えしだいで変わりうるので隠す)
        const k = subs.findIndex(r => r.ev[1] && r.ev[1].full !== undefined);
        if (k >= 0) subs = subs.slice(0, k);
      }
      // ⚠ HPは**行ごと**に追う(2026-09-19タダシさん報告)。同じターンに両者のSPが解決したとき、
      //    ターン終わりの状態だけで塗ると**両方のHPバーが一度に減って**しまい、カットインの順番と食い違う
      const rowAt = new Map();
      for (const r of subs) {
        spSeen += mnRowN(r) * MN_FX_TURNS / GB_SP_TURNS;   // メテノの姿が変わる演出(2.5秒)
        for (let i = 0; i < 2; i++) {
          const e = r.ev[i];
          if (!e) continue;
          if (e.full !== undefined) {
            spSeen++;   // SPアタック1発ぶん、実時間が余分に進む
            // わざオート中: あいてが撃ったSPはこの時点で正体が判明する(HUDの？→タイプアイコン)
            if (i === 1 && MK.foeAuto) {
              const rk = leg.foeName + '|' + e.move;
              if (!rvArr.includes(rk)) rvArr = rvArr.concat(rk);
            }
          }
          if (e.shielded) { if (i === 0) sh1--; else sh0--; }
          if (e.buff) { const tgt = e.buff.target === 'opponent' ? 1 - i : i;
            if (tgt === 0) b0 = e.buff.to.slice(); else b1 = e.buff.to.slice(); }
          // ウッウ: 咥えた(撃った側)／吐き出した(受けた側が通常の姿に戻り、撃った側の能力が下がる)
          if (e.gulpOn) { if (i === 0) g0 = e.gulpOn; else g1 = e.gulpOn; }
          if (e.gulp) {
            if (i === 0) { g1 = null; b0 = e.gulp.buff.to.slice(); }
            else { g0 = null; b1 = e.gulp.buff.to.slice(); }
          }
          const dm = e.full !== undefined ? (e.shielded || e.disguised ? 1 : e.full) : (e.dmg || 0);   // ミミッキュのばけのかわも1だけ(2026-09-21)
          if (i === 0) hpB = Math.max(0, hpB - dm); else hpA = Math.max(0, hpA - dm);
          // ウッウの反撃のダメージは**撃った側**が受ける
          if (e.gulp && e.gulp.dmg) { if (i === 0) hpA = Math.max(0, hpA - e.gulp.dmg); else hpB = Math.max(0, hpB - e.gulp.dmg); }
        }
        rowAt.set(r, { li: leg.li, hp0: hpA, hp1: hpB, b0: b0.slice(), b1: b1.slice(), g0, g1, sh0, sh1, rv: rvArr });
      }
      // ⚠ 最後の行は**ターン終わりの確定値**にそろえる(細かなずれを次のターンへ持ち越さない)
      if (!partial && subs.length) {
        hpA = t.state[0].hp; hpB = t.state[1].hp;
        const lastSt = rowAt.get(subs[subs.length - 1]);
        if (lastSt) { lastSt.hp0 = hpA; lastSt.hp1 = hpB; }
      }
      while (spByGt.length <= gt) spByGt.push(spSeen);
      spByGt[gt] = spSeen;
      while (exByGt.length <= gt) exByGt.push(exSeen);
      exByGt[gt] = exSeen;
      if (!partial) {
        frames[gt] = { meta, li: leg.li, hp0: t.state[0].hp, en0: t.state[0].en, hp1: t.state[1].hp, en1: t.state[1].en,
          b0: b0.slice(), b1: b1.slice(), g0, g1, sh0, sh1, alive0, alive1, sn0, sn1, dd0, dd1, rv: rvArr };
      } else {
        const pf = frames[gt - 1] || frames[base];
        // 決断待ちのターンでも、**すでに解決した出来事(先に撃った側のSPなど)はHPに反映する**
        // (2026-08-31タダシさん指示・同時発動の時系列: 先に撃った側は、相手が食らったのか
        //  シールドで防いだのかを見てから自分のシールドを判断する。HUDのHPと残像もそのとおり動く)
        let hp0p = pf.hp0, hp1p = pf.hp1;
        for (const r of subs) for (let i = 0; i < 2; i++) {
          const e = r.ev[i]; if (!e) continue;
          const dm = e.full !== undefined ? (e.shielded || e.disguised ? 1 : e.full) : (e.dmg || 0);   // ミミッキュのばけのかわも1だけ(2026-09-21)
          if (i === 0) hp1p = Math.max(0, hp1p - dm); else hp0p = Math.max(0, hp0p - dm);
        }
        frames[gt] = { meta, li: leg.li, hp0: hp0p, en0: pf.en0, hp1: hp1p, en1: pf.en1,
          b0: b0.slice(), b1: b1.slice(), g0, g1, sh0, sh1, alive0, alive1, sn0, sn1, dd0, dd1, rv: rvArr };
      }
      let first = true;
      const kOf = x => x && (x.key || (x.m && x.m.key));
      const kFoe = kOf(foes[leg.foeIdx]), kMe = kOf(picks[leg.myIdx]);
      // 両者のSPが同じターンに解決した(同時発動・CMPで先後が決まる)ら、最初のSPの行の前に札を出す。
      // 決断待ちで片方の行を隠しているあいだは出さない(答えたあとに両方の行と一緒に出る)
      let simul = !partial && subs.some(r => r.ev[0] && r.ev[0].full !== undefined) && subs.some(r => r.ev[1] && r.ev[1].full !== undefined);
      for (const r of subs) {
        if (simul && ((r.ev[0] && r.ev[0].full !== undefined) || (r.ev[1] && r.ev[1].full !== undefined))) {
          items.push({ gt, html: `<div class="ft simul"><i class="tn">${first ? gt : ''}</i><i class="pmid">同時発動</i></div>` });
          first = false; simul = false;
        }
        const e0 = evCell(r.ev[0] ? [r.ev[0]] : [], kFoe) + shdCell(r.ev[1] ? [r.ev[1]] : []) + dgCell(r.ev[1] ? [r.ev[1]] : []) + waitCell(r, 0) + mnCell(r, 0);
        const e1 = evCell(r.ev[1] ? [r.ev[1]] : [], kMe) + shdCell(r.ev[0] ? [r.ev[0]] : []) + dgCell(r.ev[0] ? [r.ev[0]] : []) + waitCell(r, 1) + mnCell(r, 1);
        if (!e0 && !e1) continue;
        // 交代受けが決まった瞬間の演出。**SPのカットインより先に**出す(2026-09-08タダシさん指示)。
        // 順番は「交代受け成功！ → SPのカットイン → 着弾でHPが減る」。
        // 後ろに付けると「HPが減ってから成功！」になって、決まった瞬間と食い違って見えた
        let fxr = fxOfRow(r, [kMe, kFoe]);
        if (fxr && pvSide != null && t.tn <= GB_PIVOT_SHOW && !RBV.pvDone.has(gt)
            && fxr.some(x => x.k === 'sp' && x.side === 1 - pvSide && !x.shd)) {
          fxr = [{ k: 'pivot', side: pvSide, name: pvSide ? leg.foeName : leg.meName }].concat(fxr);
          pvSide = null;
        }
        items.push({ gt, hf: hfPut(rowAt.get(r)), fx: fxr, snd: sndOfRow(r), html: `<div class="ft${flCls(t.tn)}"${flSty(t.tn)}><div class="c me">${e0}</div><i class="tn">${first ? gt : ''}</i><div class="c foe">${e1}</div></div>` });
        first = false;
      }
      if (first) items.push({ gt, html: `<div class="ft q${flCls(t.tn)}"${flSty(t.tn)}><i class="tn">${gt}</i></div>` });
      // 両者の決断が同じターンに並んだらペアのフレームへ(shは解決順ソートで
      // あいてが先に来ることもあるので、左右はside基準でそろえる=じぶんが左)
      const firing = x => x.ans && x.ans.a !== 'hold' && x.ans.a !== 'wait';
      // sh待ちで隠しているあいてのSPの**結果**であるチップ(「交代が間に合わなかった」等)は、
      // そのSPの行より先に見えてしまうので出さない(答えたあとに行と一緒に出る・2026-09-10)
      // あいての🛡の答えも同じ(2026-09-10タダシさん指示: 答えたあとの「じぶん🛡─あいて🛡」の1枚の形で出す。
      // 答える前は「🛡ブロック」の行そのものが、あいてが使ったことを示している)
      const pl = (ptAt[t.tn] || []).filter(x => !(partial && (x.late || (x.side === 1 && x.kind === 'sh'))));
      for (let pi = 0; pi < pl.length; pi++) {
        const p = pl[pi], q = pl[pi + 1];
        if (q && p.kind === q.kind && p.side !== q.side) {
          const a0 = p.side ? q : p, b1 = p.side ? p : q;   // a0=じぶん(左)・b1=あいて(右)
          // ⚠ 「同時発動」の札はここ(決断のチップ)には付けない(2026-09-10タダシさん指摘)。
          //   チップは**決めたターン**に置くので、実際に撃つターンとずれると「26Tで同時発動なのに29Tでも」と読めた。
          //   札は下の行の描画で、**両者のSPが同じターンに解決した行**に出す
          if (p.kind === 'sh'
              || (p.kind === 'sp' && firing(a0) && firing(b1)
                  && spTn[0][a0.seq] != null && spTn[0][a0.seq] === spTn[1][b1.seq])) {
            items.push(pairItem(a0, b1, gt, ''));
            pi++;
            continue;
          }
        }
        items.push(chipItem(p, gt));
      }
    });
    const endGt = base + res.turns;
    if (!pend) {
      if (leg.foeDown) { alive1--; dd1 |= 1 << leg.foeIdx; items.push({ gt: endGt, fx: [{ k: 'ko', win: true, name: leg.foeName }],
        html: `<div class="fko win">💥 <b class="wh">あいて</b>の ${leg.foeName} をたおした！<i>⏱${rbSec(ckOf(endGt))}</i></div>` }); }
      if (leg.meDown) { alive0--; dd0 |= 1 << leg.myIdx; items.push({ gt: endGt, fx: [{ k: 'ko', name: leg.meName }],
        html: `<div class="fko lose">💀 <b class="wh">じぶん</b>の ${leg.meName} はたおれた</div>` }); }
      if (leg.meDown || leg.foeDown) {
        const f = frames[endGt] || frames[endGt - 1];
        if (f) frames[endGt] = { ...f, alive0, alive1, dd0, dd1 };
      }
    }
    if (leg.nextPoint) items.push(chipItem(leg.nextPoint, endGt));
    if (leg.foeNextPoint && !hideFoeChips) items.push(chipItem(leg.foeNextPoint, endGt));
    tagLeg(items, i0, leg.li);   // KO・次に出すチップも含めて「この対面のもの」にする
  });
  // 開幕交代の質問中はまだ対面が無いので、1匹目どうしの初期状態を出しておく
  if (!bt.legs.length && bt.pending && foes.length) {
    const sA = PvpEngine.buildStats(D, picks[0].base), sF = PvpEngine.buildStats(D, foes[0].base);
    items.push({ gt: 0, html: `<div class="flg"><span class="me">${shMark(picks[0].name)}${tyIco(picks[0].name)}</span><em>VS</em><span class="foe"><b class="fnm">${shMark(foes[0].name)}${tyIco(foes[0].name)}</b></span></div>` });
    frames[0] = { meta: { name0: picks[0].name, name1: foes[0].name, cp0: sA.cp, cp1: sF.cp, max0: sA.hp, max1: sF.hp,
      sp0: (picks[0].pol.charged || []).map(id => ({ n: D.moves[id].n, e: D.moves[id].e })),
      sp1: (foes[0].pol.charged || []).map(id => ({ n: D.moves[id].n, e: D.moves[id].e })) },
      hp0: sA.hp, en0: 0, hp1: sF.hp, en1: 0, b0: [0, 0], b1: [0, 0], sh0, sh1, alive0, alive1, rv: rvArr };
  }
  const stop = bt.pending ? bt.pending.gt : bt.turns;
  for (let g = 1; g <= stop; g++) if (!frames[g]) frames[g] = frames[g - 1];
  // 決着のまとめ(再生が最後まで来たら出る)
  if (!bt.pending) {
    const o = RK_OUTCOME[bt.outcome];
    // タイムアップ(4分30秒): 何で決まったかを添える(残りの匹数 → シールド → 残りHP)
    const tie = bt.timeUp ? `<span class="tup">⏱ タイムアップ${bt.tieBy === 'count' ? '・残りの匹数で' : bt.tieBy === 'shield' ? '・残りのシールドで' : bt.tieBy === 'hp' ? '・残りHPで' : '・すべて同じ＝'}${bt.outcome === 'win' ? '勝ち' : bt.outcome === 'lose' ? '負け' : '引き分け'}</span>` : '';
    if (bt.timeUp) items.push({ gt: stop, html: `<div class="fko tup">⏱ タイムアップ！ 4:30</div>` });
    items.push({ gt: stop, html: `<div class="rbfin">
      <div class="rkverdict ${o.cls}">${o.mark} ${o.txt}${tie}
        <small>じぶん ${bt.meLeft}/${bt.nMe} ／ あいて ${bt.foeLeft}/${bt.nFoe} ・ ⏱<b>${rbSec(bt.clock != null ? bt.clock : bt.turns)}</b>秒 ・ 🛡${bt.myShLeft}／${bt.foeShLeft}</small></div>
    </div>` });
  }

  // ---- 画面を組む ----
  { const pf = body.querySelector('.rbfeed'); if (pf) RBV.feedTop = pf.scrollTop; }   // 再描画の前に読み返し位置を控える
  // リアルタイムではオートバトル・結果だけ見るを使わないので、行ごと隠す(中身だけ隠すと空の小さな枠が残る・2026-09-16タダシさん指摘)
  body.innerHTML = `<div class="rbctlbar"${rtOn() ? ' style="display:none"' : ''}>
      <div class="rbctl">
        <div class="rbrow1 rbfind"${rtOn() ? ' style="display:none"' : ''}><span class="lbl">🔎 オートバトル</span>
          <button class="rbgo" data-g="best" aria-pressed="${RB.goal === 'best'}" title="勝ちと手持ちの残りがいちばん良くなる手順をさがします（押して選んでから ▶ バトルスタート！で開始）">最善</button>
          ${RB.step ? `<button class="rbclear" style="display:${RBV.started || rbAnsCount() ? '' : 'none'}" title="選んだ手を消して、もう一度はじめからバトルします">▶ バトルスタート！</button>`
            : (rbAnsCount() ? '<button class="rbclear" title="選んだ手をすべて消して、全部おまかせに戻します">選び直す</button>' : '')}
        </div>
        ${RB.found ? `<div class="rbfound">${RB.found}</div>` : ''}
      </div>
      ${rtOn() ? '' : `<button class="rbonly" aria-pressed="${!RB.step}" title="バトルを流さず、結果を一気に出します。もう一度押すとバトル表示に戻ります">結果だけ見る</button>`}
    </div>
    <div class="rbfeed">${sortTimeline(items).map(x => `<div class="fi future g${x.gt % 2}" data-gt="${x.gt}" data-li="${x.li == null ? '' : x.li}"${x.hf == null ? '' : ` data-hf="${x.hf}"`}${fxAttr(x.fx)}${sndAttr(x.snd)}>${x.html}</div>`).join('')}</div>
    <div class="rbdock">
      <button class="hfollow" type="button" title="いちばん新しい行まで戻り、以後また自動で追いかけます">⬇ 最新へ</button>
      <div class="rbwinbox"></div>
      <div class="rbhud">
        <div class="hs me"><div class="hn"><span class="nm"></span><b class="hpn"></b></div>
          <div class="hb"><em></em><i></i></div>
          <div class="hx"><span class="balls"></span><span class="shds"></span><span class="gqg"><span class="gqs"></span><b class="gqn" title="いまのゲージ量(100でまんたん)"></b></span><span class="bfs"></span></div>
          ${sdOn() ? '<div class="hteam" title="選んだ3匹。たおれた匹は暗くなります"></div>' : ''}
          <div class="hswap" title="次に交代できるまでの残り時間（一度交代すると45秒間は次の交代ができません）"></div>
        </div>
        <div class="hm"><b class="clk">0.0</b><i class="trn">0T</i>
          <div class="hctl">${RB.step && !rtOn() ? `<button class="hplay" title="一時停止／再生">⏸</button><button class="hspd" title="再生の速さ（×1→×2→×4）">×${RBV.speed}</button>` : ''}</div>
        </div>
        <div class="hs foe"><div class="hn"><b class="hpn"></b><span class="nm"></span></div>
          <div class="hb"><em></em><i></i></div>
          <div class="hx"><span class="balls"></span><span class="shds"></span><span class="gqg"><span class="gqs"></span><b class="gqn" title="いまのゲージ量(100でまんたん)"></b></span><span class="bfs"></span></div>
          ${sdOn() ? '<div class="hteam" title="あいての3匹。場に出て名前が分かった匹だけ出ます（たおれた匹は暗くなります）"></div>' : ''}
          <div class="hswap fswap" title="あいてが次に交代できるまでの残り時間"></div>
        </div>
      </div>
      ${RB.step ? `<div class="mswtip" title="あいてのゲージと、いちばん軽いSPアタックの消費から数えた発数です。あいてが撃てるようになったタイミングで交代すると、その一撃を交代先に受けさせられます（交代受け）"></div>
      ${rtOn() ? `<div class="hsprow" title="SPアタック。ゲージがたまると点灯します。押すと、いま打っているノーマルアタックが終わった切れ目で発動します（実戦と同じ）"></div>` : ''}
      <div class="hswaprow two">
        <button class="hmsw" data-slot="0" disabled></button>
        <button class="hmsw" data-slot="1" disabled></button>
      </div>
      <div class="hbtns">
        ${rtOn() ? '' : `<button class="hstep" title="1ターン（0.5秒）だけ進めます。⏸で止めて、相手のわざの周期を見ながら交代したいときに使います">⏭<b>コマ送り</b></button>
        <button class="hskip" title="次の決断の場面まで一気に飛ばします">⏩<b>決断まで</b></button>`}
        ${paceHtml()}
        <button class="hstop" title="選んだ手を消して、同じ編成でもう一度はじめから戦います">↺<b>やり直し</b></button>
        <button class="hfx" aria-pressed="${FX.on}" title="くりだし・SPアタック発動などの演出のON/OFF。演出のあいだ再生は止まりますが、バトルの結果には影響しません">🎬<b>演出</b></button>
        <button class="hsnd" aria-pressed="${sndOn()}" title="効果音のON/OFF。ノーマルアタックは「1ターン目に強い音・2ターン目以降に小さい音」で鳴るので、SPアタックまでの発数を耳で数えられます（バトルの結果には影響しません）">🔊<b>音</b></button>
        <button class="hend" title="バトルをやめて、ポケモンやわざを入れ替える画面に戻ります">✕<b>終了</b></button>
      </div>` : ''}
    </div>`;

  // ---- 再生とHUD(ロケット団の模擬戦と同じ作り) ----
  const feedEl = body.querySelector('.rbfeed');
  const els = [...feedEl.children];
  // ---- 自動スクロールの追従(2026-09-04タダシさん報告「途中で追従しなくなる」を根治) ----
  // 旧実装は「下端との距離」で読み返し中かを推定していたが、決断のたびに body を再描画すると
  // フィードの scrollTop が 0 に戻るので、そのたびに「読み返し中」と誤解して追従をやめていた。
  // いまは追従するかどうかを RBV.follow に**明示的に**持ち、変えるのはユーザーの操作だけ:
  //   ・ユーザーが上へスクロールした → follow=false ／ 下端まで戻した(または⬇最新へ) → follow=true
  //   ・こちらからの scrollTo は autoUntil の印を立て、その途中の scroll イベントでは判定しない
  //   ・再描画の直後(feedFresh)は、follow なら下端へ・そうでなければ控えておいた位置へ戻す
  //   見分け方は**向き**: こちらからのスクロールは必ず下へ(下端へ・控えた位置へ)しか動かないので、
  //   scrollTop が前より減ったら「ユーザーが上へ動かした」と断定できる(時間で推定しない)
  RBV.feedFresh = true;
  let lastTop = 0;   // このフィード要素で最後に見た scrollTop(再描画で要素が替わったら 0 から)
  const feedScroll = (top, smooth) => feedEl.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
  const followBtn = body.querySelector('.hfollow');
  const syncFollowBtn = () => { followBtn.classList.toggle('on', body.classList.contains('bfull') && RBV.follow === false); };
  feedEl.addEventListener('scroll', () => {
    const top = feedEl.scrollTop, gap = feedEl.scrollHeight - top - feedEl.clientHeight;
    if (gap < 24) { if (RBV.follow === false) { RBV.follow = true; syncFollowBtn(); } }   // 下端まで戻した＝追従を再開
    else if (top < lastTop - 2) { if (RBV.follow !== false) { RBV.follow = false; syncFollowBtn(); } }   // 上へ動かした＝読み返し
    lastTop = top; RBV.feedTop = top;   // 次の再描画で戻す位置
  }, { passive: true });
  followBtn.onclick = () => { RBV.follow = true; syncFollowBtn(); feedScroll(feedEl.scrollHeight, !document.hidden); };
  // バトル中の全画面ロック(2026-09-01タダシさん指示・2度目の調整):
  // スタート前は通常の流れ(大きな空白を作らない)。▶を押した瞬間に .bfull で
  // 「タイムライン＋下に固定のHUDだけ」の全画面に切り替え、決着したら解除する。
  // これでHUDはバトル中1pxも動かず、下のURLコピーや上の入力へもスクロールできない
  const dock = body.querySelector('.rbdock');
  const winbox = dock.querySelector('.rbwinbox');
  const hud = dock.querySelector('.rbhud');
  const sideRefs = side => {
    const el = hud.querySelector('.hs.' + side);
    return { team: el.querySelector('.hteam'), nm: el.querySelector('.nm'), cp: el.querySelector('.cp'), bar: el.querySelector('.hb i'),
      ghost: el.querySelector('.hb em'),
      hpn: el.querySelector('.hpn'),
      balls: el.querySelector('.balls'), shds: el.querySelector('.shds'),
      gqs: el.querySelector('.gqs'), gqn: el.querySelector('.gqn'), bfs: el.querySelector('.bfs') };
  };
  const R0 = sideRefs('me'), R1 = sideRefs('foe');
  const clk = hud.querySelector('.clk'), trn = hud.querySelector('.trn');
  const swapEl = hud.querySelector('.hs.me .hswap');
  const fswapEl = hud.querySelector('.hs.foe .hswap');
  // ⇄いつでも交代(rbhudの外＝独立した大きな行)。**控え2匹ぶんのボタン**を常時出し、
  // 押した瞬間に交代する(再生は止めない)＝実戦さながらに交代受けを狙う練習ができる
  const mswBtns = [...dock.querySelectorAll('.hmsw')];
  const spRow = dock.querySelector('.hsprow');   // リアルタイムのSPボタンの行(選択式では無い)
  // その通しターンで場に出ていない味方2匹(倒れているかどうかも返す)
  const benchAt = gt => {
    let li = bt.legs.findIndex(l => gt < l.base + l.res.turns);
    if (li < 0) li = bt.legs.length - 1;
    const leg = bt.legs[li];
    const dead = new Set();
    bt.legs.slice(0, li).forEach(l => { if (l.meDown) dead.add(l.myIdx); });
    return picks.map((_, k) => k).filter(k => !leg || k !== leg.myIdx)
      .map(k => ({ k, dead: dead.has(k) }));
  };
  const mswTip = dock.querySelector('.mswtip');   // 「あいてのSPまで あと◯発」
  let ptr = 0, lastEl = null, curLegKey = '';
  let hudFresh = true;   // 画面を作り直した直後は、HPバーをアニメさせずに置く(2026-09-07)
  function updateHud(gt, li, hf) {
    // バトル中の全画面ロック(2026-09-01): スタート中だけ.bfull。決着・スタート前は解除
    // ⚠ ロックを解いた瞬間、フィードは自前のスクロールを失って**ページの一番上**へ飛ぶ
    //   (2026-09-07タダシさん報告「勝利したとき勝手に一番上までスクロールする」)。
    //   解いた直後に、いちばん新しい行が見えるところまでページを送って位置を保つ
    const wasLock = body.classList.contains('bfull');
    body.classList.toggle('bfull', RB.step && RBV.started && !ended());
    gbNoZoom(body.classList.contains('bfull'));   // バトル中だけ拡大を止める(2026-09-24)
    if (wasLock && !body.classList.contains('bfull') && lastEl) {
      const el = lastEl;
      requestAnimationFrame(() => {
        const y = el.getBoundingClientRect().bottom + scrollY - (innerHeight - dock.offsetHeight - 10);
        if (y > 0) scrollTo({ top: y, behavior: 'auto' });
      });
    }
    // ⚠ スタート前はドックを画面下に貼り付けない(2026-09-06タダシさん報告)。
    //   sticky のままだと「▶ バトルスタート！」が、上にある
    //   「オートバトル」「結果だけ見る」の行に重なって見える
    body.classList.toggle('prestart', !RBV.started);
    // ⚠ 見せ合いは「相手が選んだ3匹は場に出るまで分からない」ルール(確定仕様)。
    //   スタート前はVSカードとHUDのあいての名前を伏せる(2026-09-07タダシさん指摘)
    const mask = sdOn() && !RBV.started;
    body.classList.toggle('sdmask', mask);
    let f = frames[Math.max(0, Math.min(gt, stop))];
    // ⚠ 演出は**その演出が属する対面**の状態で出す(2026-09-07タダシさん報告)。
    //   対面の切れ目は同じ通しターンを共有するので、これが無いと
    //   「前の対面の最後のSPのカットイン中に、もう交代後のポケモンがHUDに出る」ことになる
    if (li != null && f && f.li != null && li < f.li && legEnd[li]) f = legEnd[li];
    if (!f) return;
    // ⚠ 行ごとの状態があればそれを重ねる(2026-09-19タダシさん報告)。
    //   同じターンに両者のSPが解決したとき、ターン終わりの状態で塗ると**両方のHPバーが一度に減る**。
    //   カットインは1つずつ流れるので、HPも**その行までの分**だけ減らす＝演出とダメージの反映がそろう
    const rs = hf != null ? rowHud[hf] : null;
    if (rs && rs.li === f.li) f = { ...f, hp0: rs.hp0, hp1: rs.hp1, b0: rs.b0, b1: rs.b1, g0: rs.g0, g1: rs.g1, sh0: rs.sh0, sh1: rs.sh1, rv: rs.rv };
    RBV.hudLi = f.li;   // いま表示している対面。再描画の直後の塗りに使う(下の run() 参照)
    const legKey = f.meta.name0 + '|' + f.meta.name1 + (mask ? '|?' : '');
    if (legKey !== curLegKey) {
      curLegKey = legKey;
      [[R0, f.meta.name0, f.meta.cp0, f.meta.sp0, false], [R1, f.meta.name1, f.meta.cp1, f.meta.sp1, true]].forEach(([Rf, nm, cp, sps, isFoe]) => {
        Rf.nm.textContent = isFoe && mask ? '？？？' : nm.replace(/^シャドウ/, 'S');   // 下のフレームは幅が狭い(確定仕様の縮め方)
        Rf.nm.title = isFoe && mask ? 'バトルが始まると分かります（見せ合いルール）' : nm;
        // わざオート中は、あいてのゲージ円にわざ名・タイプを出さない(何が飛んでくるか分からない設定)。
        // ただし**一度撃って正体が判明したわざ**は、その時点から先はタイプアイコンで出す
        // (2026-09-01タダシさん指示。下のrv判定が毎フレーム切り替える。data-mvは判定用)
        const hide = isFoe && MK.foeAuto;
        Rf.gqs.innerHTML = sps.map(m => `<span class="gq" data-e="${m.e}" data-mv="${m.n}" data-hide="${hide ? 1 : 0}" title="${
          hide ? 'あいてのSPアタック(わざオート中はどれか分かりません)' : `${m.n}（ゲージ${m.e}）`}"><i>${
          hide ? '？' : typeIconHTML(D.typeJa[MOVE_TYPE[m.n]] || '', 13)}</i><b></b></span>`).join('');
      });
    }
    const fresh = hudFresh; hudFresh = false;   // このHUDへの最初の書き込みか
    // ⚠ 作り直した直後は**直前に見えていたHP**をそのまま置く(2026-09-07タダシさん報告)。
    //   これが無いと、作り直した瞬間はCSSの初期値(満タン)で描かれ、演出が終わってから
    //   実際の値へ動くので「HPが一瞬グレーになって、グイッと動く」ように見える。
    //   いまのターンの結果は、このあと演出に合わせて反映される
    const lk = f.meta.name0 + '|' + f.meta.name1;
    let hp0 = f.hp0, hp1 = f.hp1;
    // 🛡の枚数・ゲージ・能力変化も同じく「直前に見えていた値」を置く(2026-09-10タダシさん指示)。
    // HPだけ控えていると、決断に答えた瞬間に🛡とゲージだけが演出より先に変わって見えた
    let hen0 = f.en0, hen1 = f.en1, hsh0 = f.sh0, hsh1 = f.sh1, hb0 = f.b0, hb1 = f.b1;
    const SN = RBV.hpSnap;
    if (fresh && SN && SN.k === lk) {
      hp0 = SN.a; hp1 = SN.b;
      if (SN.e0 != null) { hen0 = SN.e0; hen1 = SN.e1; hsh0 = SN.s0; hsh1 = SN.s1; hb0 = SN.b0; hb1 = SN.b1; }
    }
    RBV.hpSnap = { k: lk, a: hp0, b: hp1, e0: hen0, e1: hen1, s0: hsh0, s1: hsh1, b0: hb0, b1: hb1 };
    const set = (Rf, hp, max, en, sh, shMax, alive, total, b, g) => {
      const pct = Math.max(0, Math.min(100, hp / max * 100));
      const w = hp > 0 ? Math.max(pct, 4) : 0;
      // 作り直した直後(fresh)は、バーも残像もアニメさせずにその値へ置く
      if (fresh) { Rf.bar.style.transition = 'none'; Rf.bar.style.width = w + '%'; void Rf.bar.offsetWidth; Rf.bar.style.transition = ''; }
      else Rf.bar.style.width = w + '%';
      hpGhost(Rf.ghost, w, fresh);   // 白い残像がゆっくり追いかけて「減った量」を見せる
      const cls = pct > 50 ? 'g' : pct > 20 ? 'y' : 'r';
      Rf.bar.className = cls;
      Rf.hpn.textContent = hp + '/' + max;
      if (Rf.gqn) Rf.gqn.textContent = Math.floor(en);   // ゲージ残量を数字で大きく(2026-08-20タダシさん指示)
      Rf.hpn.className = 'hpn ' + cls;
      Rf.balls.innerHTML = Array.from({ length: total }, (_, i) => `<i class="pb${i < alive ? '' : ' off'}"></i>`).join('');
      Rf.shds.innerHTML = Array.from({ length: shMax }, (_, i) => `<i class="shd${i < sh ? '' : ' off'}">🛡</i>`).join('');
      Rf.bfs.innerHTML = (g ? `<i class="bf gulp" title="${GULP_JA[g]}のすがた（相手のSPアタックを受けると吐き出します）">${GULP_MK[g]}${GULP_JA[g]}</i>` : '') +
        [0, 1].map(k => !b[k] ? '' :
        `<i class="bf ${b[k] > 0 ? 'up' : 'dn'}">${'攻防'[k]}${b[k] > 0 ? '⬆' : '⬇'}${Math.abs(b[k]) === 1 ? '' : Math.abs(b[k])}</i>`).join('');
      Rf.gqs.querySelectorAll('.gq').forEach(g => {
        const e = +g.dataset.e;
        const laps = Math.floor(en / e);
        const prog = (en - laps * e) / e * 100;
        const cur = cols[Math.min(laps, cols.length - 1)];
        const below = laps > 0 ? cols[Math.min(laps - 1, cols.length - 1)] : 'rgba(255,255,255,.09)';
        g.style.background = `conic-gradient(${cur} ${prog}%, ${below} 0)`;
        g.style.setProperty('--gqc', laps > 0 ? below : cur);
        g.classList.toggle('on', laps >= 1);
        g.querySelector('b').textContent = laps >= 1 ? laps : '';
      });
    };
    const GQC_ME = ['#43e0ff', '#ffd54a', '#ff6b81'], GQC_FOE = ['#ffd54a', '#ff6b81', '#b06cff'];
    let cols = GQC_ME;
    // 見せ合いの3匹の枠。**場に出て名前が分かった匹だけ**名前を出し、たおれた匹は暗くする
    // (2026-09-07タダシさん指示。じぶん側は最初から全部わかっているのでそのまま出す)
    const teamHtml = (list, seen, dead, mine) => list.map((m, i) => {
      const ok = mine || ((seen >> i) & 1), ko = (dead >> i) & 1;
      // 枠が狭いので括弧の中(フォルム名)は落とす。全部の名前は長押し・マウスで出る
      return `<span class="hpk${ok ? '' : ' unk'}${ko ? ' ko' : ''}"${ok ? ` title="${m.name}"` : ''}>${
        ok ? shMark(m.name.replace(/（.*）/, '')) : '？'}</span>`;
    }).join('');
    if (R0.team) R0.team.innerHTML = teamHtml(picks, f.sn0 || 0, f.dd0 || 0, true);
    // スタート前は初手も伏せる(VSカードと同じ＝場に出るまで分からない)
    if (R1.team) R1.team.innerHTML = teamHtml(foes, mask ? 0 : (f.sn1 || 0), f.dd1 || 0, false);
    set(R0, hp0, f.meta.max0, hen0, hsh0, shMax0, f.alive0, picks.length, hb0, f.g0);
    cols = GQC_FOE;
    set(R1, hp1, f.meta.max1, hen1, hsh1, shMax1, f.alive1, foes.length, hb1, f.g1);
    // わざオート: 撃って判明したあいてのSPは？→タイプアイコンに切り替える(2026-09-01タダシさん指示。
    // フレームのrv=その時点までに判明したわざ、なので巻き戻せば？に戻る)
    if (MK.foeAuto) R1.gqs.querySelectorAll('.gq[data-hide="1"]').forEach(g => {
      const mv = g.dataset.mv;
      const known = !!(f.rv && f.rv.indexOf(f.meta.name1 + '|' + mv) >= 0);
      if ((g.dataset.st === 'k') !== known) {
        g.dataset.st = known ? 'k' : 'q';
        g.querySelector('i').innerHTML = known ? typeIconHTML(D.typeJa[MOVE_TYPE[mv]] || '', 13) : '？';
        g.title = known ? `${mv}（ゲージ${g.dataset.e}）` : 'あいてのSPアタック(わざオート中はどれか分かりません)';
      }
    });
    // 実戦と同じく**残り時間**(4:30から減る)。SPの演出と次のポケモン選びの時間も減る
    clk.textContent = rbClock(GB_ROUND_TURNS - ckOf(gt));
    clk.classList.toggle('low', GB_ROUND_TURNS - ckOf(gt) <= 60);
    trn.textContent = gt + 'T';
    // ⇄いつでも交代は hctl(位置が動かない再生コントロールの並び)のボタンで受ける
    // (2026-09-01タダシさん指摘: HUDの左右は数字の更新で常に動くので押せない)。
    // じぶん側のここは従来どおり残り時間の表示だけ
    const swLeft = Math.max(0, (f.meta.swOk || 0) - ckOf(gt));
    // 交代ボタンに残り秒数を出す画面では、ボールの下の小さな秒数は出さない(同じことを2か所に出さない)
    swapEl.innerHTML = !mswBtns.length && swLeft > 0 ? `${SWAPMK}<b>${Math.ceil(swLeft / 2)}</b><small>秒</small>` : '';
    // ⚠ **あいてのSPまで あと◯発**（2026-09-07タダシさん報告「交代受けに引っかからない」で追加）。
    //   交代受けは**あいてが撃てるようになった瞬間に交代する**技なので、
    //   その目安が画面に無いと狙いようがない（⇄が2ボタンの即時交代になったとき、
    //   旧ウィンドウにあったこの案内が消えていた）。
    //   ゲージは**ノーマルアタックを数えれば人間にも分かる情報**なので、既存の線引きと同じ扱い
    if (mswTip) {
      const fm1 = D.moves[f.meta.fast1];
      const cost1 = (f.meta.sp1 || []).length ? Math.min(...f.meta.sp1.map(x => x.e)) : null;
      const show = RB.step && RBV.started && gt < stop && cost1 != null && fm1 && fm1.eg > 0 && f.alive1;
      if (!show) mswTip.textContent = '';
      else {
        const need = Math.max(0, Math.ceil((cost1 - (f.en1 || 0)) / fm1.eg));
        mswTip.innerHTML = need
          ? `あいてのSPまで <b>あと${fm1.n}${need}発</b>`
          : '<b class="rdy">あいてはいつでもSPを撃てる</b>';
      }
    }
    // ⇄交代は控え2匹ぶんのボタン。倒れている枠は暗くして押せなくする(2026-09-07タダシさん指示)
    // ---- リアルタイムのSPボタン(2026-09-08タダシさん指示) ----
    // 点灯＝いま打っているノーマルアタックの切れ目でゲージが足りる(実戦は打ち始めの時点で数えるのと同じ)。
    // 押すと manualSp が msp を記録し、その切れ目で発動する
    if (spRow) {
      if (spRow.dataset.li !== String(li)) {
        spRow.dataset.li = String(li);
        spRow.innerHTML = (f.meta.sp0id || []).map(id => {
          const m = D.moves[id]; if (!m) return '';
          const ja = D.typeJa[MOVE_TYPE[m.n]] || D.typeJa[m.t] || '';
          const c = (window.typeColorOf && typeColorOf(ja)) || { top: '#43e0ff', mid: '#2b9fd8', bot: '#1b6fb0' };
          return `<button class="hsp" data-mv="${id}" style="--tc:${c.mid};--tc2:${c.bot}" disabled title="${m.n}（ゲージ${m.e}）。赤い数字はいまのあいてへの与ダメージ（あいてがシールドで防ぐと1・金なら倒しきれる）">
            <span class="tico">${typeIconHTML(ja, 16)}</span><span class="nm"><b style="--nf:${m.n.length <= 5 ? '.8rem' : m.n.length === 6 ? '.72rem' : m.n.length === 7 ? '.62rem' : '.55rem'}">${m.n}</b><small class="cost">ゲージ ${m.e}</small></span><span class="gg" data-ja="${ja}" data-e="${m.e}"></span><small class="dmg"></small></button>`;
        }).join('');
        spRow.querySelectorAll('.hsp').forEach(b => { b.onclick = () => manualSp(b.dataset.mv); });
      }
      // 押せる条件は manualSp と同じ判定(spTarget)をそのまま使う(2026-09-10・食い違わせない)
      const live = RBV.started && !ended() && !(bt.pending && gt >= stop);
      // あいてのSPが来て「シールドを使うか」の窓が出ているあいだも、直前に点いていたSPボタンは押せる(予約・spQ)
      const shWin = spShWin(gt);
      const att0 = f.hp0 != null && f.hp0 * 2 < f.meta.max0 ? f.meta.att0c : f.meta.att0;
      const def1 = f.hp1 != null && f.hp1 * 2 < f.meta.max1 ? f.meta.def1c : f.meta.def1;
      // SPアタックが撃てるようになった合図（2026-09-21タダシさん指示・リアルタイムだけ）。
      // 点いた瞬間に1回だけ鳴らす。⚠ HUDは決断のたびに作り直されるので、点いているわざは RBV.rdyMem に覚える
      // （作り直しのたびに鳴り直さないように）。SP1本目＝低め・2本目＝高め
      // ⚠ 質問が出ているあいだ（live=false）は忘れない。忘れると答えた直後に、ゲージが変わっていないのに鳴り直す
      if (!RBV.started || ended() || !RBV.rdyMem || RBV.rdyMem.li !== li) RBV.rdyMem = { li, on: new Set() };
      spRow.querySelectorAll('.hsp').forEach((b, bi) => {
        const m = D.moves[b.dataset.mv];
        const ok = !!(m && (live ? spTarget(gt, m) : shWin && spShOk(gt, m)));
        b.disabled = !ok; b.classList.toggle('rdy', ok);
        if (ok && !RBV.rdyMem.on.has(b.dataset.mv)) {
          RBV.rdyMem.on.add(b.dataset.mv);
          const S = SND(); if (S && S.ready && RBV.playing) S.ready(bi);
        } else if (!ok && live) RBV.rdyMem.on.delete(b.dataset.mv);   // 撃ってゲージが減ったら、次にたまったときにまた鳴らす
        // ゲージアイコン(2026-09-24): 表示中のゲージ(hen0)で満ち具合を描く。変わったときだけ描き直す
        const gg = b.querySelector('.gg');
        if (gg && m) { const ek = String(Math.floor(hen0 || 0)); if (gg.dataset.en !== ek) { gg.dataset.en = ek; gg.innerHTML = spGaugeSvg(hen0 || 0, m.e, gg.dataset.ja); } }
        // 与ダメージ(2026-09-15テスター#23): いまの能力変化込み・あいての残りHP以上なら金(倒しきれる)
        const de = b.querySelector('.dmg');
        if (de && m && att0 && def1) {
          const dm = PvpEngine.damage(D, m, { ...att0, buffs: f.b0 || [0, 0] }, { ...def1, buffs: f.b1 || [0, 0] });
          const tx = `-${dm}`;
          if (de.textContent !== tx) de.textContent = tx;
          de.classList.toggle('ko', f.hp1 != null && dm >= f.hp1);
        }
      });
    }
    if (mswBtns.length) {
      const bench = benchAt(gt);
      // 質問の表示中は押せない(そちらの選択肢で選ぶ場面なので)
      const free = RB.step && RBV.started && swLeft <= 0 && gt < stop && !(bt.pending && gt >= stop);
      mswBtns.forEach((b, i2) => {
        const e = bench[i2];
        if (!e) { b.style.display = 'none'; b.disabled = true; return; }
        b.style.display = '';
        b.dataset.to = e.k;
        const nm = picks[e.k].name, sig = nm + (e.dead ? '!' : '');
        if (b.dataset.nm !== sig) {
          b.dataset.nm = sig;
          b.innerHTML = `<span class="swnm">${SWAPMK}<b>${shMark(nm)}</b>${tyIco(nm)}</span>${SWCD_HTML}`;
          b.title = e.dead ? `${nm} はたおれているので交代できません`
            : `${nm} にすぐ交代します（相手の打ちかけの1発は交代先に入ります・次の交代は45秒後）。` +
              `あいてのSPアタックが飛んでくるターンに合わせて押すと、その一撃を交代先に受けさせられます（交代受け）`;
        }
        const ok = free && !e.dead;
        b.disabled = !ok;
        b.classList.toggle('rdy', ok);
        b.classList.toggle('dead', !!e.dead);
        setSwapCool(b, RBV.started && swLeft > 0 && !e.dead, swLeft, GB_SWAP_CD);
      });
    }
    const fswLeft = Math.max(0, (f.meta.fswOk || 0) - ckOf(gt));
    fswapEl.innerHTML = fswLeft > 0 ? `<b>${Math.ceil(fswLeft / 2)}</b><small>秒</small>${SWAPMK}` : '';
  }
  // atMeter=true(⏩決断まで)は、じぶんのSPの威力が未確定(入力メーター待ち)の行の手前で止める(RBV.meterAt に控える・2026-09-25)
  const revealTo = (g, atMeter) => {
    const out = [];   // 今あらわれた要素(演出の判定に使う)
    while (ptr < els.length && +els[ptr].dataset.gt <= g) {
      if (atMeter && RB.step && spPendKey(els[ptr])) { RBV.meterAt = els[ptr]; break; }
      els[ptr].classList.remove('future'); els[ptr].classList.add('in');
      lastEl = els[ptr]; out.push(els[ptr]); ptr++;
    }
    return out;
  };
  // ⚠ 再生中は**演出のある行までで止める**(2026-09-07タダシさん指示)。
  //   ターンの行をまとめて出すと、SPのカットインを見ているあいだに
  //   「たおした」や「次のポケモン」の行までタイムラインに出てしまい、時系列が崩れて見える。
  //   演出を1つ見終わってから、その先の行を出す(advance が繰り返し呼ぶ)
  // じぶんのSPの行で、答えの威力(入力メーター)がまだ決まっていないものの答えの鍵(2026-09-23)
  // ⚠ 答えと行は**位置で**対応づける(2026-09-24・わざの名前だけで探すと、同じわざを続けて予約したときに
  //   別の行でメーターが出る／じぶんのSPの行が止まったままになる、が自動検査で見つかった):
  //   選択式の答え li:0:sp:seq ＝ その対面の seq 発目(0から)のじぶんのSP ／
  //   リアルタイムの入力 li:0:msp:on ＝ その対面の on ターン目以降で最初のじぶんのSP ／
  //   どちらも自分の対面に見つからなければ、交代の瞬間に投げたSP＝次の対面の頭(1〜2ターン目)の最初のじぶんのSP
  let spPendMap = null;
  // わざ名は「かっこ書き」を除いてくらべる（モルペコのオーラぐるまは、すがたで（でんき）⇄（あく）と表示名が変わる・自動検査で見つかった）
  const spNameKey = n => String(n || '').replace(/（[^）]*）|\([^)]*\)/g, '').trim();
  const spPendBuild = () => {
    const rows = [];   // じぶんのSPの行 { el, li, tn, idx, mv }
    const cnt = {};
    els.forEach(el => {
      const f = fxList(el).find(x => x && x.k === 'sp' && x.side === 0);
      if (!f) return;
      const li = +el.dataset.li, L = bt.legs[li];
      if (!L) return;
      const idx = cnt[li] || 0; cnt[li] = idx + 1;
      rows.push({ el, li, tn: +el.dataset.gt - L.base, idx, mv: spNameKey(f.mv) });
    });
    const map = new Map(), used = new Set();
    // ⚠ 間に合わなかった入力(late)は撃たれないので数えない。行のわざと答えのわざが同じときだけ結びつける
    // ⚠ メーターが済んだ入力(pw あり)も行を使う側に数える。同じ切れ目の入力が2つ重なって1発しか撃たれないとき、
    //   1つ目が済んだあとに2つ目が同じ行を拾って2回目のメーターを出していた(自動検査で見つかった)
    const keys = Object.keys(RB.ans).filter(k => { const a = RB.ans[k], ps = k.split(':');
        return a && !a.late && ps[1] === '0' && (ps[2] === 'sp' || ps[2] === 'msp') && (a.pwPend || a.pw != null) && SPQ_FIRE.has(a.a); })
      .map(k => { const ps = k.split(':'); const m = D.moves[RB.ans[k].mv];
        return { k, li: +ps[0], kind: ps[2], v: +ps[3], n: m ? spNameKey(m.n) : '' }; })
      .sort((a, b) => a.li - b.li || a.v - b.v);
    const take = (q, r) => { if (r) { used.add(r.el); map.set(r.el, q.k); q.done = true; } };
    // 0回目: 対面の終わりより後ろに予約した入力(交代の瞬間に投げたSP)＝次の対面の頭で**先に**撃たれる
    keys.forEach(q => {
      const L = bt.legs[q.li];
      if (q.kind === 'msp' && L && L.res && q.v > L.res.turns)
        take(q, rows.find(x => x.li === q.li + 1 && x.idx === 0 && x.tn <= 2 && x.mv === q.n && !used.has(x.el)));
    });
    // 1回目: 自分の対面の中で見つかるもの
    keys.forEach(q => {
      if (q.done) return;
      if (q.kind === 'sp') take(q, rows.find(x => x.li === q.li && x.idx === q.v && x.mv === q.n && !used.has(x.el)));
      else if (q.kind === 'msp') take(q, rows.find(x => x.li === q.li && x.tn >= q.v && x.mv === q.n && !used.has(x.el)));
    });
    // 2回目: 交代の瞬間に投げたSP＝次の対面の頭の最初のじぶんのSP(1回目で決まらなかったものだけ)
    keys.forEach(q => {
      if (!q.done) take(q, rows.find(x => x.li === q.li + 1 && x.idx === 0 && x.tn <= 2 && x.mv === q.n && !used.has(x.el)));
    });
    return map;
  };
  const spPendKey = el => {
    if (!spPendMap) spPendMap = spPendBuild();
    const k = spPendMap.get(el);
    return k && RB.ans[k] && RB.ans[k].pwPend ? k : null;   // 結びついた答えがまだ未確定のときだけ
  };
  // 再生がじぶんのSPの行に来た: 入力メーターで威力を決めてから計算し直し、その行から続ける。
  // ⚠ 決まった威力はその行より後ろしか変えない(まだ出していない)ので、時系列の守り(commitAns)は通さない
  const spMeterAt = el => {
    const key = spPendKey(el);
    if (!key) { if (RBV.playing && !RBV.timer) startTimer(); return; }
    stopTimer();
    // ⚠ 同じSPのメーターを2回出さない(2026-09-24・自動検査で見つかった)。リアルタイムで⇄交代と同時になると、
    //   再生の流れが2本動いて同じ行に来て、メーターが2つ続けて出ていた。開いているあいだは2本目を止めるだけ
    if (RBV.meterKey === key) return;
    RBV.meterKey = key;
    const a = RB.ans[key];
    const wait = Math.max(0, (RBV.spstUntil || 0) - performance.now());
    setTimeout(() => spqMeter(a.mv, pw => {
      RBV.meterKey = null;
      const x = RB.ans[key];
      if (x) { if (pw != null) x.pw = pw; delete x.pwPend; }
      RBV.keepFx = true; RBV.playing = true; RBUI.open = null;
      run();
    }, rtOn() ? () => {
      RBV.meterKey = null;
      // リアルタイムの ✕＝このSPを撃つのをやめる(従来の「押したあとにやめる」と同じ)
      delete RB.ans[key];
      RBV.keepFx = true; RBV.playing = true; RBUI.open = null;
      run();
    } : null, { ck: ckOf(+el.dataset.gt) }), wait);
  };
  const revealStep = g => {
    const out = [];
    while (ptr < els.length && +els[ptr].dataset.gt <= g) {
      const el = els[ptr];
      // じぶんのSPの行で威力が未確定なら、**行を出す前に止めて**入力メーターを出す(advance → spMeterAt)
      if (RB.step && spPendKey(el)) { RBV.meterAt = el; break; }
      el.classList.remove('future'); el.classList.add('in');
      lastEl = el; out.push(el); ptr++;
      sndRow(el, ptr - 1);   // 効果音（🔊がONのときだけ・演出のON/OFFとは別）
      if (el.dataset.fx && fxOk() && fxPending([el]).length) break;
    }
    return out;
  };
  const moreThisTurn = () => ptr < els.length && +els[ptr].dataset.gt <= RBV.cur;
  // HUDは**いま出したいちばん新しい行の対面(li)**に合わせる。対面の切れ目は同じ通しターンを
  // 共有するので、li を渡さないと「SPが当たった行を出しているのに、HUDだけ次の対面」になり、
  // **HPが減る演出が飛ぶ**(2026-09-07タダシさん報告)
  const curLi = () => fxLi(lastEl);
  // ⚠ HUDは**いま出ているいちばん新しい行まで**の状態で塗る(2026-09-19)。
  //   これを渡さないと、同じターンに両者のSPが解決したとき両方のHPが一度に減る
  const curHf = () => fxHf(lastEl);
  const autoScroll = () => {
    // 全画面ロック中はフィード自身がスクロールする(手で上へ読み返し中なら連れ戻さない)
    if (body.classList.contains('bfull')) {
      syncFollowBtn();
      if (RBV.follow === false) {
        // 読み返し中: 再描画で 0 に戻った直後だけ、控えておいた位置へ戻す(以後は触らない)
        if (RBV.feedFresh) { RBV.feedFresh = false; if (RBV.feedTop) feedEl.scrollTop = RBV.feedTop; }
        return;
      }
      // ⚠ 再描画の直後(fresh)は**即時**で下端へ戻す。smooth にすると
      //   「0に戻ってから下までゆっくり戻る」動きが見えて、決断のたびに画面が飛んで見える
      //   (2026-09-07タダシさん報告)
      const fresh = RBV.feedFresh;
      RBV.feedFresh = false;
      feedScroll(feedEl.scrollHeight, !fresh && RBV.speed === 1 && !document.hidden);   // 見えていないタブでは滑らかに動かせない(即時にする)
      return;
    }
    if (!lastEl) return;
    const fresh2 = RBV.feedFresh;
    RBV.feedFresh = false;
    const target = lastEl.getBoundingClientRect().bottom + scrollY - (innerHeight - dock.offsetHeight - 10);
    if (target > scrollY && target - scrollY < innerHeight * 1.5)
      scrollTo({ top: target, behavior: !fresh2 && RBV.speed === 1 ? 'smooth' : 'auto' });
  };
  const stopTimer = () => { clearInterval(RBV.timer); clearTimeout(RBV.timer); RBV.timer = null; };
  const ended = () => RBV.cur >= stop && !bt.pending;
  const setPlayBtn = () => {
    const b = hud.querySelector('.hplay');
    if (b) b.textContent = ended() ? '↻' : RBV.timer ? '⏸' : '▶';
  };
  function showWin(p, editing, det) {
    RBV.playing = !editing && RBV.playing;
    stopTimer(); setPlayBtn();
    clearInterval(RBV.cdTimer); RBV.cdTimer = null;
    const tOpen = performance.now();   // 次のポケモン選びにかかった時間を時計に足すため
    const withT = o => (p.kind === 'next' && !p.side && !editing)
      ? { ...o, t: Math.round(Math.min(GB_NEXT_WAIT / 1000, (performance.now() - tOpen) / 1000) * 10) / 10 } : { ...o };
    // det=trueで「…詳細」(＋1〜＋3の細かい待ち指定)を開く。閉じているあいだは det付きの選択肢を隠す
    const hasDet = p.opts.some(o => o.det);
    const btn = ({ o, i }) => `<button class="${o.cls || ''}${rbSameAns(p.ans, o) ? ' on' : ''}"
        data-k="${p.key}" data-i="${i}" title="${o.tip || ''}">${o.label}</button>`;
    // わざごとのフレーム(grp): 見出し=わざ名＋ゲージ、中に「最適」「即打ち」の2大ボタン
    // (2026-08-20タダシさん指示・最適が左)
    const groups = [];
    const rest = [];
    p.opts.forEach((o, i) => {
      if (o.grp) {
        let g = groups.find(x => x.grp === o.grp);
        if (!g) { g = { grp: o.grp, head: '', items: [] }; groups.push(g); }
        if (o.head) g.head = o.head;
        g.items.push({ o, i });
      } else rest.push({ o, i });
    });
    // end付き(ためてブラフ)は「…詳細」の右に置く(2026-08-30タダシさん指示)
    // SPが2本あるときは実際の戦闘画面と同じ横並び(2026-08-31タダシさん指示・左右どちらを撃つかの形)
    // シールドの質問は実際のゲーム画面を再現(2026-08-31タダシさん指示):
    // シールドの結晶＋残り枚数(タップ=使う)と、下の「あとで」(=受ける)に分ける
    const shWin = () => {
      const iUse = p.opts.findIndex(o => o.a === 'use'), iNo = p.opts.findIndex(o => o.a === 'no');
      const fr = frames[Math.max(0, (p.gt || 1) - 1)] || frames[p.gt] || {};
      const left = Math.max(1, (p.side ? fr.sh1 : fr.sh0) || 1);
      return `<div class="shwin">
        <button class="shuse" data-i="${iUse}" title="${p.opts[iUse].tip}">${shieldSvg()}<i class="shx">×${left}</i></button>
        <button class="shlater" data-i="${iNo}" title="${p.opts[iNo].tip}">あとで</button>
      </div>`;
    };
    const btns = (p.kind === 'sh' ? shWin()
      : (groups.length ? `<div class="mvrow">${groups.map(g =>
      `<div class="mvopt"><div class="mh">${g.head}</div><div class="mb">${g.items.map(btn).join('')}</div></div>`).join('')}</div>` : '')
      + rest.filter(x => !x.o.end && (det || !x.o.det)).map(btn).join('')
      + (hasDet && !det ? '<button class="hold wdet" title="ノーマルアタックを＋1〜＋3発はさむ細かい指定を出します">…詳細</button>' : '')
      + rest.filter(x => x.o.end).map(btn).join(''))
      + (editing && p.ans && !p.auto ? `<button class="hold" data-k="${p.key}" data-i="reset" title="この場面をおまかせに戻します">↺</button>` : '');
    winbox.innerHTML = `<div class="rbwin${p.side ? ' foe' : ''}">
      <div class="rwt">${gbAskTitle(p)}<span>${p.gt}T ⏱${rbSec(p.ck != null ? p.ck : p.gt)}</span>${editing ? '<button class="wx" title="閉じる">✕</button>' : ''}</div>
      <div class="rwb">${btns}</div></div>`;
    winbox.querySelectorAll('.rwb button').forEach(b => {
      if (b.classList.contains('wdet')) { b.onclick = () => showWin(p, editing, true); return; }
      b.onclick = () => {
        clearInterval(RBV.cdTimer); RBV.cdTimer = null;
        const o = b.dataset.i === 'reset' ? null : p.opts[+b.dataset.i];
        const commit = (pw, pend) => {
          const prevA = RB.ans[p.key];
          rbTrim(p.key);
          if (!o) delete RB.ans[p.key];
          else {
            RB.ans[p.key] = withT(o);
            if (pw != null) RB.ans[p.key].pw = pw;   // SPの出来(入力メーターで決めた威力の倍率)
            if (pend) RB.ans[p.key].pwPend = true;   // 威力はまだ未確定(再生がこのSPの行に来たらメーターを出す)
            // 交代の選び直しでは押した瞬間(p・遅い交代受けの判定に使う)を引き継ぐ(2026-09-10)
            if (p.kind === 'msw' && prevA && prevA.p != null && RB.ans[p.key].p == null) RB.ans[p.key].p = prevA.p;
          }
          RBUI.open = null; RBV.playing = true;
          RBV.hold = GB_ANS_HOLD;   // 答えた直後は少し間を置く(交代受けの構えを取る時間)
          run();
        };
        // じぶんのSPを撃つ答えは、先に入力メーター(SPの出来)を通してから記録する(2026-09-22タダシさん指示・カットインの前)
        // ⚠ 1手ずつ再生しているときは、メーターは**再生がそのSPの行に来たとき**に出す(2026-09-23タダシさん指示)。
        //   同時発動で相手が先攻なら、相手のSPの演出とダメージのあとにじぶんのメーター、が実戦の順番。
        //   答えは「威力は未確定(pwPend)」で記録し、計算は100%のまま進める(じぶんのSPより前の行は威力に左右されない)
        if (o && p.kind === 'sp' && !p.side && SPQ_FIRE.has(o.a)) {
          if (RB.step) { spStartFx(o.mv, () => {}); commit(null, true); return; }   // 押した瞬間に「SPが始まる」演出(2026-09-24)
          spStartFx(o.mv, () => spqMeter(o.mv, commit, null, { ck: p.ck != null ? p.ck : p.gt })); return;
        }
        commit(null);
      };
    });
    // ---- リアルタイム: シールドと次のポケモンは10秒の猶予(2026-09-08タダシさん指示) ----
    // 過ぎたら実戦と同じく「受ける」「順番どおり」になる
    if (rtOn() && !editing && (p.kind === 'sh' || p.kind === 'next')) {
      const cd = document.createElement('i'); cd.className = 'rwcd';
      const t0 = performance.now();
      const tt = winbox.querySelector('.rwt'); if (tt) tt.appendChild(cd);
      let rung = 0;   // 残り3秒の合図を鳴らした数（残り3・2・1秒で1回ずつ・最後だけ強め・2026-09-21タダシさん指示）
      const tickCd = () => {
        const left = Math.max(0, (p.kind === 'next' ? GB_NEXT_WAIT : GB_RT_WAIT) - (performance.now() - t0));
        cd.textContent = (left / 1000).toFixed(1);
        cd.classList.toggle('low', left <= 3000);
        while (rung < 3 && left > 0 && left <= 3000 - rung * 1000) {
          const S = SND(); if (S && S.tick) S.tick(rung === 2, rung);
          rung++;
        }
        if (left > 0) return;
        clearInterval(RBV.cdTimer); RBV.cdTimer = null;
        if (!onScreen() || bt.pending !== p) return;
        const i = p.opts.findIndex(o => o.a === (p.kind === 'sh' ? 'no' : 'order'));
        if (i < 0) return;
        rbTrim(p.key); RB.ans[p.key] = withT(p.opts[i]);   // 猶予いっぱい＝10秒ぶん時計が進む
        RBUI.open = null; RBV.playing = true; RBV.hold = GB_ANS_HOLD;
        run();
      };
      tickCd();
      RBV.cdTimer = setInterval(tickCd, 100);
    }
    const wx = winbox.querySelector('.wx');
    if (wx) wx.onclick = () => { RBUI.open = null; RBV.playing = true; run(); };
    // ウィンドウが出たぶんレイアウトが変わるので、**即時**で最新のターンに合わせる
    RBV.feedFresh = true;
    autoScroll();
  }
  function atStop() {
    stopTimer();
    if (bt.pending) {
      // ⚠ 交代受けが決まったときは、**シールドを選ぶ画面より先に**「交代受け成功！」を出す
      //   (2026-09-07タダシさん指示。答えたあとに出ると、決まった瞬間とズレて見える)
      if (pivotWin && !RBV.pvDone.has(pivotWin.gt) && fxOk() && bt.pending.gt === pivotWin.gt) {
        RBV.pvDone.add(pivotWin.gt);
        const p0 = bt.pending, fx0 = pivotWin.fx;
        setTimeout(() => {
          if (!onScreen()) return;
          const d = fxOne(fx0);
          setTimeout(() => { if (onScreen()) { fxClear(); showWin(p0, false); setPlayBtn(); } }, d + FX_POST);
        }, FX_PRE);
        setPlayBtn();
        return;
      }
      showWin(bt.pending, false);
    } else {
      RBV.playing = false;
      // 決着のバナー(2026-09-07タダシさん指示・締めくくりの演出)。1回のバトルで1度だけ
      if (RBV.endSnd !== RBV.sig) {
        RBV.endSnd = RBV.sig;
        const S = SND();
        if (S) setTimeout(() => { if (onScreen()) (bt.outcome === 'win' ? S.win() : S.lose()); }, 260);
      }
      // 決着パネル(2026-09-24): 演出(WIN/LOSE)が終わったら同じ場所に出す。演出が無い設定ならすぐ出す
      const panel = RB.step && RBV.started && RBV.endPanel !== RBV.sig;
      if (panel) RBV.endPanel = RBV.sig;
      const showPanel = () => { if (onScreen() && ended()) gbEndShow(bt.outcome, bt.timeUp, endActs); };
      if (fxOk() && RBV.endFx !== RBV.sig) {
        RBV.endFx = RBV.sig;
        setTimeout(() => {
          if (!onScreen()) return;
          const d = fxOne({ k: 'end', win: bt.outcome === 'win', outcome: bt.outcome, timeUp: bt.timeUp });
          if (panel) setTimeout(() => { if (onScreen() && ended()) { fxClear(); showPanel(); } }, d || 0);
        }, 260);
      } else if (panel) setTimeout(showPanel, 300);
    }
    setPlayBtn();
  }
  // 決着パネルのボタン(2026-09-24タダシさん指示)
  // 新しいバトルとして仕切り直す(✕終了と同じ片付け＋あいての癖の乱数を引き直す)
  const resetBattle = () => {
    stopTimer(); fxDrop(); gbEndHide();
    RB.ans = {}; RBUI.open = null; RBV.spQ = null; RBV.meterKey = null; RB.found = null;
    RB.rseed = (Math.random() * 1e9) | 0;
    RBV.started = false; RBV.playing = true; RBV.cur = 0;
    RBV.fxDone.clear(); RBV.pvDone.clear(); RBV.sndDone.clear();
    RBV.hpSnap = null; RBV.hudLi = null; RBV.endFx = null; RBV.endSnd = null; RBV.endPanel = null;
    body.classList.remove('bfull'); gbNoZoom(false);
  };
  const endActs = {
    // 再戦: 同じポケモン・同じ選出で、すぐに次のバトルを始める(▶ バトルスタート！を押したのと同じ)
    re: () => {
      resetBattle(); run();
      const b = body.querySelector('.rbstart');
      if (b) b.click();
    },
    // 入れ替えて再戦: 見せ合いは じぶんの選出からやり直し・あいては6匹からランダムに3匹。
    // ふつうの3対3は選出が無いので、じぶんの3匹の枠へ戻る(あいてはそのまま)
    sw: () => {
      resetBattle();
      if (sdOn()) { SD.pick = []; SD.edit = false; sdFoeRandom(); saveSd(); }
      run();
      const to = document.querySelector(sdOn() ? '#sdwrap .sdpick' : '#mk3');
      if (to) to.scrollIntoView({ block: 'start', behavior: 'smooth' });
    },
    // 終了: バトルを片付けて、GBLページの一番上へ(2026-09-24タダシさん指示・サイトのトップページではない)
    end: () => { resetBattle(); run(); scrollTo({ top: 0, behavior: 'smooth' }); },
  };
  // いまこの模擬戦の画面が出ているかどうか。display:none で隠れているだけだと
  // document.body.contains() は真のままなので、これを見ないとモードを切り替えたあとも
  // タイマーと演出の後始末(startTimer)が動き続け、**切り替えた先の画面の上に
  // カットインが全画面で流れ続ける**
  const onScreen = () => document.body.contains(feedEl) && (mode === 'mock');
  // そのターンの行を「演出で区切りながら」順に出す。演出を1つ見終わってから次の行へ進む
  // (停滞するのは見せる側だけで、バトルのターン・⏱には影響しない)
  function advance() {
    const rev = revealStep(RBV.cur);
    autoScroll();
    if (RBV.meterAt) {   // じぶんのSPの行の手前で止まった＝入力メーター(威力調整)
      const el = RBV.meterAt; RBV.meterAt = null;
      updateHud(RBV.cur, curLi(), curHf());
      spMeterAt(el);
      return;
    }
    const fxEls = fxConsume(rev);
    // ⚠ HUDの⇄ボタンで交代したときのカットインは**再生を止めない**(2026-09-07タダシさん指示)。
    //   実戦の交代はリアルタイムなので、演出は流しっぱなしで行も進め続ける
    if (fxEls.length && fxEls.every(fxLive)) {
      fxRun(fxEls, () => {});          // HUDは下の通常の流れで更新する(onHitは渡さない)
      updateHud(RBV.cur, curLi(), curHf());
      if (moreThisTurn()) { advance(); return; }
      if (RBV.cur >= stop) atStop();
      else if (RBV.playing && !RBV.timer) startTimer();
      return;
    }
    if (fxEls.length) {
      stopTimer();
      // HUD(HP・ゲージ・シールド)の更新は演出の後半に回す＝カットインのあとにHPが減って見える
      fxRun(fxEls, () => {
        if (!onScreen()) return;
        updateHud(RBV.cur, curLi(), curHf());
        if (moreThisTurn()) { advance(); return; }   // 同じターンの残りの行を続ける
        if (RBV.cur >= stop) atStop();
        else if (RBV.playing) startTimer();
        else setPlayBtn();
      }, el => updateHud(RBV.cur, fxLi(el), fxHf(el)));
      return;
    }
    updateHud(RBV.cur, curLi(), curHf());
    if (RBV.cur >= stop) atStop();
    // ⚠ 演出が無いまま行を出し切ったときは、タイマーが止まっていれば動かし直す
    //   (スタート直後・決断に答えた直後は advance から入るので、これが無いと再生が始まらない)
    else if (RBV.playing && !RBV.timer) startTimer();
  }
  function tick() {
    if (!onScreen()) { stopTimer(); return; }
    RBV.cur++;
    advance();
  }
  // ⚠ 決断に答えた直後は**少し間を置いてから**進める(2026-09-07タダシさん指示)。
  // すぐ動き出すと、あいてのSPに合わせて交代する(交代受け)構えが取れない。
  // 速さの設定(×2/×4)で割るので、急ぎたい人は従来どおり速く見られる
  const startTimer = () => {
    stopTimer(); if (!onScreen()) return;
    const wait = RBV.hold ? Math.round(RBV.hold / rbRate()) : 0;
    RBV.hold = 0;
    const go = () => { if (!onScreen()) return; RBV.timer = setInterval(tick, 500 / rbRate()); setPlayBtn(); };
    if (wait) { setPlayBtn(); RBV.timer = setTimeout(() => { RBV.timer = null; go(); }, wait); }
    else go();
  };

  // ---- 操作の配線 ----
  const only = body.querySelector('.rbonly');
  if (only) only.onclick = () => {
    RB.step = !RB.step;
    RBV.cur = RB.step ? 0 : 1e9; RBV.playing = true; RBUI.open = null;
    run();
  };
  const restart = () => {
    fxDrop();   // ⚠ 前の演出の静止表示・鳴りかけの音を降ろしてから作り直す(2026-09-19)
    RB.ans = {}; RBUI.open = null; RBV.spQ = null; RBV.meterKey = null; RB.found = null;
    if (mode === 'mock') RB.rseed = (Math.random() * 1e9) | 0;   // ⏹=新しいバトル: あいての癖も引き直す
    RBV.cur = 0; RBV.playing = true;
    if (RB.step) RBV.started = true;
    if (RB.step && RB.goal) { applyGoal(); return; }
    run();
  };
  const clr = body.querySelector('.rbclear');
  if (clr) clr.onclick = restart;
  body.querySelectorAll('.rbgo').forEach(b => b.onclick = () => {
    const g = b.dataset.g;
    RB.goal = RB.goal === g ? null : g;
    body.querySelectorAll('.rbgo').forEach(x => x.setAttribute('aria-pressed', x.dataset.g === RB.goal));
  });
  const applyGoal = () => {
    const r = gbFind(picks, foes);
    if (!r) { RB.found = '手順が見つかりませんでした。'; run(); return; }
    RB.ans = r.ans; RBUI.open = null;
    const o2 = RK_OUTCOME[r.bt.outcome];
    RB.found = `🔎 最善 → <b class="${o2.cls === 'win' ? 'ok' : 'ng'}">${o2.txt}</b>` +
      `　⏱<b>${rbSec(r.bt.clock != null ? r.bt.clock : r.bt.turns)}</b>秒　じぶん ${r.bt.meLeft}/${r.bt.nMe}`;
    RBV.cur = 0; RBV.playing = true; RBV.started = true;
    run();
  };
  feedEl.querySelectorAll('.fchip').forEach(b => b.onclick = () => {
    if (rtOn()) return;   // リアルタイムは実戦と同じく選び直しなし(やり直しだけ)
    const p = RBUI.pts[b.dataset.k];
    if (!p || p.locked) return;   // 投げ済みのSP(交代前に投げたわざ)は選び直せない
    RBUI.open = p.key; RBV.cur = p.gt;
    run();
  });
  const hplay = hud.querySelector('.hplay'), hspd = hud.querySelector('.hspd'), hskip = dock.querySelector('.hskip');
  const startBattle = () => {
    fxDrop();   // ⚠ 前の演出の静止表示が残っていると、VSより先に出てしまう(2026-09-19)
    RBV.started = true; RBV.playing = true;
    body.classList.add('bfull');   // ▶を押した瞬間に全画面ロックへ(2026-09-01タダシさん指示)
    // 見せ合いの伏せ字はスタートした瞬間に外す(VSの演出と同時に相手が分かる)。
    // HUDは対面が変わったときだけ書き替える作りなので、curLegKey を空にして描き直させる
    body.classList.remove('sdmask'); curLegKey = ''; updateHud(RBV.cur);
    // ⚠ スタート前に隠していた行(開幕交代のチップ・打ちかけの1発)は、
    //   一度に出さずに**まだ出していない状態へ戻す**(2026-09-07タダシさん指示)。
    //   VSの演出を見せたあと、advance() が「行 → 演出 → 行」の順で出し直す
    const hid = [...feedEl.querySelectorAll('.prehide')];
    if (hid.length) {
      hid.forEach(e => { e.classList.add('future'); e.classList.remove('prehide', 'in'); });
      const i0 = els.indexOf(hid[0]);
      if (i0 >= 0) ptr = i0;
    }
    if (RB.goal) { applyGoal(); return; }
    winbox.innerHTML = '';
    if (clr) clr.style.display = '';
    // スタートの瞬間に、すでに見えている開幕(VSカード)の演出を見せてから続きを出す
    RBV.fxDone.clear(); RBV.pvDone.clear();
    const fx0 = fxConsume(els.slice(0, ptr));
    const go = () => {
      if (!document.body.contains(feedEl)) return;
      advance();   // 開幕交代などの残りの行を、演出で区切りながら出す(出し切ったら再生へ)
    };
    if (fx0.length) fxRun(fx0, go, el => updateHud(RBV.cur, fxLi(el), fxHf(el))); else go();
  };
  if (hplay) hplay.onclick = () => {
    if (!RBV.started) { startBattle(); return; }
    if (ended()) { RBV.cur = 0; RBV.playing = true; run(); return; }
    if (RBV.cur >= stop) return;
    if (RBV.timer) { RBV.playing = false; stopTimer(); } else { RBV.playing = true; startTimer(); }
    setPlayBtn();
  };
  if (hspd) hspd.onclick = () => {
    RBV.speed = RBV.speed === 1 ? 2 : RBV.speed === 2 ? 4 : 1;
    hspd.textContent = '×' + RBV.speed;
    if (RBV.timer) startTimer();
  };
  bindPace(dock, startTimer);
  if (hskip) hskip.onclick = () => {
    RBV.started = true;
    // ⏩で飛ばした演出は再生済み扱いにする(あとでまとめて再生されないように)
    // ⚠ じぶんのSPの威力が未確定(入力メーター待ち)の行の手前で止めてメーターを出す(2026-09-25・点検で発見)。
    //   前は⏩がメーターを通らずに100%で撃っていた(押すだけでEXCELLENT扱いになる穴)
    revealTo(stop, true).forEach(e => { if (e.dataset.fx) fxList(e).forEach(f => RBV.fxDone.add(fxKey1(e, f))); });
    if (RBV.meterAt) {
      const el = RBV.meterAt; RBV.meterAt = null;
      RBV.cur = Math.min(stop, +el.dataset.gt);
      updateHud(RBV.cur, curLi(), curHf()); autoScroll();
      spMeterAt(el);
      return;
    }
    RBV.cur = stop; updateHud(stop); autoScroll();
    // ⚠ 決着に達したら、⏸で止めていた(タイマーが無い)ときも決着の演出・音・決着パネルを出す(2026-09-25・点検で発見)。
    //   前は RBV.timer が無いと atStop を呼ばず、タイムラインが最後まで出るだけでWIN/LOSEもパネルも出なかった。
    //   演出が流れている最中なら、その演出の列の最後に回す(順番を崩さない)
    if (RBV.timer || bt.pending) atStop();
    else if (ended()) fxIdle(() => { if (onScreen()) atStop(); });
    else { RBV.playing = false; setPlayBtn(); }
  };
  const hstop = dock.querySelector('.hstop');
  if (hstop) hstop.onclick = restart;
  const hsnd = dock.querySelector('.hsnd');
  if (hsnd) hsnd.onclick = () => {
    // ⚠ 音は**押した瞬間**に用意する（ブラウザは操作のない再生を止めるため）
    const on = window.GonaviSound ? window.GonaviSound.toggle() : false;
    hsnd.setAttribute('aria-pressed', on);
  };
  const hfx = dock.querySelector('.hfx');
  if (hfx) hfx.onclick = () => {
    FX.on = !FX.on; fxSave();
    hfx.setAttribute('aria-pressed', FX.on);
  };
  // ✕ 終了(2026-09-02タダシさん指示): 途中でやめてポケモンやわざを入れ替えたいとき、
  // どこで終われるのか分からなかった、という指摘への答え。全画面ロックを解いて入力画面へ戻す
  // (選んだ手は消さない。編成を変えればバトルの署名が変わって自動で仕切り直しになる)
  const hend = dock.querySelector('.hend');
  if (hend) hend.onclick = () => {
    stopTimer();
    // ⚠⚠ 選んだ手も消す(2026-09-20タダシさん報告)。旧実装は「選んだ手は消さない」仕様だったが、
    //   ✕終了で入力画面に戻ってからもう一度スタートすると、**交代もしていないのに前回の交代が
    //   自動で再現される**＝「勝手に交代する」と見えていた。終了はバトルをやめる操作なので手も捨てる。
    // ⚠ ここで演出の再生済み記録も消す。run() はスタート前(!RBV.started)だと途中で return するので、
    //   その先にあるクリア処理まで届かない
    RB.ans = {}; RBUI.open = null; RBV.spQ = null; RBV.meterKey = null;
    fxDrop();
    RBV.started = false; RBV.playing = false; RBV.cur = 0;
    RBV.fxDone.clear(); RBV.pvDone.clear(); RBV.sndDone.clear();
    RBV.hpSnap = null; RBV.hudLi = null; RBV.endFx = null; RBV.endSnd = null; RBV.endPanel = null; gbEndHide();
    body.classList.remove('bfull');
    run();
  };
  // ⏭ 1ターン送り(2026-09-01タダシさん指示): ⏸で止めて、相手のわざの周期(CCT)を見ながら
  // 狙ったターンに正確に止めるためのコマ送り。送った先が決断の場面なら質問が出る
  const hstep = dock.querySelector('.hstep');
  if (hstep) hstep.onclick = () => {
    if (!RBV.started || ended()) return;
    stopTimer(); RBV.playing = false;
    if (RBV.cur < stop) tick();
    setPlayBtn();
  };
  // ---- ⇄交代=控え2匹ぶんのボタン(2026-09-07タダシさん指示・実戦の交代ボタンの再現) ----
  // **押した瞬間にそのポケモンへ交代し、再生は止めない**。ウィンドウを挟むと
  // 「いま押す」という一瞬の判断ができず、交代受けの練習にならないため。
  // 答えは msw として記録されるので、タイムラインのチップから選び直し・↺で取り消しできる
  const manualSwap = (to, btn) => {
    if (!RB.step || !RBV.started || ended()) return;
    const gt = RBV.cur;
    if (bt.pending && gt >= stop) return;   // 質問の表示中はそちらの選択肢で選ぶ
    let li = bt.legs.findIndex(l => gt < l.base + l.res.turns);
    if (li < 0) li = bt.legs.length - 1;
    const leg = bt.legs[li]; if (!leg || to == null || to === leg.myIdx) return;
    // ---- 開幕交代(2026-09-14テスター#12・タダシさん指示) ----
    // 開始直後(まだ何も起きていない1ターン目まで)に押したら、ノーマルアタックの切れ目を待たず
    // **0秒の開幕交代**として記録する(初手のノーマルアタックは1発も出ない)。あいての打ちかけの1発が
    // 交代先に入る・45秒のクールタイムは、あいての開幕交代と同じ仕組み(gbPlay の lead)。
    // すでに表示した行が変わる(1ターン目に初手が攻撃を受けている等)なら、ふつうの交代に回す
    if (li === 0 && gt <= 1) {
      const lkey = gbKey(0, 0, 'lead', 0, 0);
      const ok0 = commitAns(() => {
        Object.keys(RB.ans).forEach(k2 => { if (k2.indexOf('0:1:lead:') !== 0) delete RB.ans[k2]; });
        RB.ans[lkey] = { a: 'to', to };
      });
      if (ok0) { swapPressFx(btn); RBUI.open = null; RBV.keepFx = true; run(); return; }
    }
    // ---- 先行入力(2026-09-07タダシさん指示) ----
    // 交代ボタンは**いつ押してもよい**が、実際に交代が起きるのは
    // **自分のノーマルアタックが終わったあと**。3ターンわざの1ターン目に押したら4ターン目に交代する。
    // 対面はノーマルアタックの打ち始めから始まる(cdは引き継がない)ので、切れ目は そのターン数の倍数。
    // ここは「切れ目のターンまで進めてから交代する」＝swapAt を次の切れ目に丸める
    // ⚠ 切れ目は「ターン数の倍数」ではなく**タイムラインの実際の行**で見る(cutAt・2026-09-10)。
    //   SPを撃つと周期がそこで仕切り直しになるので、倍数で丸めると1ターンずれる場面がある
    const tl0 = leg._tl || (leg._tl = rbTurns(leg.res));
    const pressed = Math.max(1, gt - leg.base);
    // SPが解決したターンは、撃っていない側のノーマルアタックも仕切り直しになる＝そこも切れ目(あいてのSPの直後にすぐ交代できる)
    const cutRow = tl0.find(t => t.tn >= pressed && (cutAt(t, 0) || spAt(t)));
    if (!cutRow) return;   // この対面のうちに入力が通らない(押しても間に合わない)
    const tn = cutRow.tn;
    const key = gbKey(li, 0, 'msw', tn, 0);
    const ok = commitAns(() => {
      // 前提が変わるので、この場面より後ろの答えと同じ対面の古い手動交代は消す
      Object.keys(RB.ans).forEach(k2 => {
        const pt2 = RBUI.pts[k2];
        if ((pt2 && pt2.gt > gt) || (!pt2 && +k2.split(':')[0] > li) || k2.indexOf(li + ':0:msw:') === 0)
          delete RB.ans[k2];
      });
      // p=押した瞬間のターン(遅い交代受けの判定に使う。共有URLには載らないので無ければ切れ目から逆算する)
      RB.ans[key] = { a: 'toq', to, p: pressed };
    });
    if (!ok) return;
    swapPressFx(btn);   // 押した瞬間の演出と音(2026-09-25・受け付けた交代だけ)
    RBUI.open = null;
    RBV.keepFx = true;   // 途中の操作なので、0ターン目でも演出はやり直さない
    run();               // 再生の状態(RBV.playing)はそのまま＝止めずに続く
  };
  mswBtns.forEach(b => { b.onclick = () => manualSwap(+b.dataset.to, b); });
  // ---- リアルタイムのSP(2026-09-08タダシさん指示) ----
  // 押した瞬間からのSPの発動位置: いま打っているノーマルアタックの着弾ターン E と、その時点のゲージ。
  // 実戦はノーマルアタックの打ち始めでゲージを数えるので、2ターンわざの1ターン目に押しても通る。
  // 発動はその切れ目(E+1)＝エンジンの台本モード(plan)の on に渡す
  // 交代を押してから実際に交代する切れ目までの間か(そのあいだSPは撃てない)
  function mswPending(li, gt) {
    const leg = bt.legs[li]; if (!leg) return false;
    const pressed = Math.max(1, gt - leg.base);
    return Object.keys(RB.ans).some(k => k.indexOf(li + ':0:msw:') === 0 && +k.split(':')[3] >= pressed);
  }
  function spReadyAt(li, gt) {
    const leg = bt.legs[li]; if (!leg) return null;
    const tl = leg._tl || (leg._tl = rbTurns(leg.res));
    const pressed = Math.max(1, gt - leg.base);
    const row = tl.find(t => t.tn >= pressed && (t.ev[0] || []).some(e => e && e.full === undefined && e.dmg != null));
    if (!row) return null;
    return { E: row.tn, en: row.state[0].en };
  }
  // 押した瞬間(表示中のターン gt)のSPが、どの対面の何ターン目に撃たれるか。撃てないなら null。
  // ⚠ **あいてが交代した直後の頭のターン**(前の対面の最後と同じ通しターン)に押したSPは、
  //   **新しい対面の1ターン目**に撃つ(2026-09-10タダシさん報告)。交代受けの演出を見ながら押したSPが、
  //   新しい対面でノーマルアタックを1周打ち直してからの発動(＝2発入ってからSP)になっていた。
  //   交代の瞬間はじぶんのノーマルアタックの切れ目なので、実戦でもそのまま次のターンに撃てる
  // why を渡すと、撃てない理由を積む(確認用。画面の動きは変えない)
  function spTarget(gt, m, why) {
    const no = r => { if (why) why.push(r); return null; };
    let li = bt.legs.findIndex(l => gt < l.base + l.res.turns);
    if (li < 0) li = bt.legs.length - 1;
    const leg = bt.legs[li];
    if (!leg || !m) return no('対面なし');
    if (!(leg.pol.charged || []).some(id => D.moves[id] === m)) return no('このポケモンのわざではない');
    if (mswPending(li, gt)) return no('交代を押したあと');   // 交代を押したあと(切れ目まで)はSPを撃てない(実戦と同じ)
    // ---- 押せるタイミング(2026-09-25タダシさん指示「すべてのターンのわざで、押した瞬間に先行入力できるように」) ----
    // 表示中のターン gt の次のターン(pr+1)が「いま進んでいるターン」。実戦はノーマルアタックの**打ち始め**でゲージが増えるので、
    // **ゲージを満たすノーマルアタックを打ち始めた瞬間から**SPボタンを受け付ける(何ターンのわざでも同じ)。
    // 押したSPはその1発が当たった直後に撃つ＝先行入力。ノーマルアタックを余分に打たない。
    // ⚠ 旧(2026-09-10): 当たるターンの途中(表示中が E-1)からしか押せず、2ターン以上のわざでは受付が遅れていた
    //   (1ターンわざは打ち始め・2ターンわざは0.5秒後・3ターンわざは1.0秒後)。実戦と違い、入力が遅れる原因になっていた
    const tl = leg._tl || (leg._tl = rbTurns(leg.res));
    const fm = D.moves[leg.pol.fast], tnMe = fm && fm.tn ? fm.tn : 1;
    const pr = gt - leg.base;                    // 0＝対面の頭
    const rowNow = pr >= 1 ? tl.find(t => t.tn === pr) : null;
    const enNow = rowNow ? rowNow.state[0].en : (leg.hud ? leg.hud.en0 : 0);   // いまのゲージ
    const bound = pr <= 0 || cutAt(rowNow, 0);   // いまちょうど切れ目(当たった・SPを撃った・待った・対面の頭)
    const next = tl.find(t => t.tn >= pr + 1 && (t.ev[0] || []).some(e => e && e.full === undefined && e.dmg != null));
    let on;
    if (enNow >= m.e) {
      // もうゲージが足りている: いつでも押せる。切れ目にいれば次のターンに、打っている途中ならその1発が当たった直後に撃つ
      if (bound) on = pr + 1;
      else if (next) on = next.tn + 1;
      else return no('この対面のうちに切れ目が来ない');
    } else {
      // この1発でゲージが足りる: その1発を打ち始めていれば(いま進んでいるターン pr+1 が打ち始め以降なら)押せる
      if (!next) return no('この対面のうちに切れ目が来ない');
      if (why) why.push('next=' + next.tn + '/' + next.state[0].en + ' now=' + enNow + ' tn=' + tnMe);   // 確認用(spProbe)
      if (next.state[0].en < m.e) return no('ゲージ不足(' + next.state[0].en + '<' + m.e + ')');
      if (next.tn - pr > tnMe) return no('まだ早い(その1発を打ち始めるのは' + (next.tn - tnMe + 1 - pr) + 'ターン先)');
      on = next.tn + 1;
    }
    // 切れ目の次のターンが対面の外(＝あいてがそこで交代受けをした)でも受ける: 投げ済みとして交代先に当たる
    if (on > leg.res.turns + 1) return no('撃つ前に対面が終わる');
    return { li, on, p: Math.max(0, pr) };
  }
  // ---- シールドの窓が出ているあいだのSP入力 ----
  // あいてのSPが来て「シールドを使うか」の窓が出ているあいだに押したSPは「間に合わなかった入力」(2026-09-25タダシさん確定のバトルルール:
  // 入力が遅れてあいてのSPが入ったら反映されず、あいてのSPのあとはノーマルアタックの撃ち合いに戻る＝撃つなら押し直す)。
  // ⚠ 2026-09-24の「予約(RBV.spQ)してあいてのSPのあとに撃つ」は実戦と違ったので廃止。ボタンは押せるが、manualSp が late として記録するだけ
  function spShWin(gt) {
    const p = bt.pending;
    return !!(rtOn() && RBV.started && !ended() && p && gt >= stop && p.kind === 'sh' && p.side === 0);
  }
  // 窓のあいだ押せるのは、窓が出る直前に点いていたボタン(先の行はまだ計算されていないので、1つ手前で見る)
  function spShOk(gt, m) { return !!(spTarget(gt, m) || spTarget(gt - 1, m)); }
  // 確認用の口(開発者向け・画面の動きは変えない): RBV.spProbe(通しターン, わざID) → 'ok' か撃てない理由
  RBV.spProbe = (gt, id) => { const w = []; const r = spTarget(gt, D.moves[id], w); return (r ? 'ok:' + r.on + ' ' : '') + (w.join(',') || (r ? '' : '不明')); };
  // ---- 時系列の守り(2026-09-10タダシさん指示「時系列の乱れだけは絶対になくして」) ----
  // リアルタイムの入力(SP・交代)は「押した瞬間から先」だけを変えるはず。**すでに表示した行が1つでも変わるなら、
  // その入力は受け付けない**(元の答えに戻す)。計算は押した瞬間に同期で終わるので、そのあいだタイムラインは進まない
  // ⚠ 比べるのは**画面に出ているターン(通しターンが表示中以下)の出来事だけ**。
  //   先の対面の数や名前を比べると、押したSPで先の展開が変わった(その先であいてを倒して対面が増えた等)だけで
  //   「過去が変わった」と誤判定して、**正しい入力の半分以上を断っていた**(2026-09-10タダシさん報告「SPが打てなくなる」。
  //   6戦の総当たりで 受け付け25回・誤って断った30回)。行の無い対面は何も足さない
  const pastSig = (b, cur) => {
    const out = [];
    b.legs.forEach(l => rbTurns(l.res).forEach(t => {
      const gt = l.base + t.tn;
      if (gt > cur) return;
      out.push(gt + '|' + l.meName + '|' + l.foeName + '|'
        + JSON.stringify(t.ev.map(a => (a || []).map(e => e && [e.move, e.dmg, e.full, e.shielded]))));
    }));
    return out.join(';');
  };
  function commitAns(apply) {
    const saved = JSON.parse(JSON.stringify(RB.ans));
    const before = pastSig(bt, RBV.cur);
    apply();
    let ok;
    try { ok = pastSig(gbPlay(picks, foes, RB.ans, RB.step), RBV.cur) === before; } catch (e) { ok = false; }
    if (!ok) {
      let diff = '';
      try {
        const a1 = before.split(';'), b1 = pastSig(gbPlay(picks, foes, RB.ans, RB.step), RBV.cur).split(';');
        const k = a1.findIndex((x, i) => x !== b1[i]);
        diff = ' / 最初に変わった行: ' + (a1[k] || '(なし)') + ' → ' + (b1[k] || '(なし)');
      } catch (e) {}
      RB.ans = saved;
      console.warn('[模擬戦] この入力ですでに表示した行が変わるため、受け付けませんでした' + diff);
    }
    return ok;
  }
  // q＝シールドの窓のあいだに予約した入力(演出は押したときに出し済み・gt は窓が出た時点)
  const manualSp = (mv, q) => {
    if (!rtOn() || !RBV.started || ended()) return;
    const gt = q ? q.gt : RBV.cur;
    if (bt.pending && gt >= stop) {
      // シールドの窓のあいだ(あいてのSPがもう入っている)の入力は**間に合わなかった入力**として記録する(2026-09-25タダシさん指示)。
      // 実戦では、あいてのSPが入ったあとの入力は反映されず、SPのあとはノーマルアタックの撃ち合いに戻る(撃つなら押し直す)。
      // ⚠ 旧実装(2026-09-24)は予約してあいてのSPのあとに勝手に撃っていたが、実戦と違うので廃止。演出も出さない。
      //   押した瞬間(p)を「あいてのSPの行の1つ手前」にして記録すると、gbPlay の「遅いSP入力は通らない」がそのまま
      //   late にして、チップ「SPの入力が間に合わなかった」を出す(押し直せる)。画面は作り直さない(シールドの猶予が戻るため)
      const m0 = D.moves[mv];
      if (spShWin(gt) && m0) {
        const t = spTarget(gt, m0) || spTarget(gt - 1, m0);
        if (!t) return;
        const key = gbKey(t.li, 0, 'msp', t.on, 0);
        if (RB.ans[key]) return;
        commitAns(() => { RB.ans[key] = { a: 'fire', mv, p: Math.max(0, t.p - 1) }; });
      }
      return;
    }
    const m = D.moves[mv];
    const t = spTarget(gt, m);
    if (!t) return;
    const li = t.li;
    let on = t.on;
    let key = gbKey(li, 0, 'msp', on, 0);
    // ⚠ 連打で2発目を撃てるようにする(2026-09-13 テスター報告「技を連続で打てない場合がある」)。
    //   1発目がまだ撃たれる前(SPの演出の前半を含む)に押された2発目は、従来「同じ切れ目への入力」として黙って捨てていた。
    //   その切れ目にもう撃つSPが入っているなら、**そのSPを撃った次のターンに撃つ2発目**として入れる。
    //   1発目のあとのゲージが足りない・対面が終わるときは受け付けない
    const tlS = bt.legs[li]._tl || (bt.legs[li]._tl = rbTurns(bt.legs[li].res));
    for (let g = 0; RB.ans[key] && !RB.ans[key].late && g < 6; g++) {
      const fr = tlS.find(r => r.tn !== '-' && r.tn >= on && (r.ev[0] || []).some(e => e && e.full !== undefined));
      if (!fr || fr.state[0].hp <= 0 || fr.state[1].hp <= 0 || fr.state[0].en < m.e
          || fr.tn + 1 > bt.legs[li].res.turns) return;
      on = fr.tn + 1;
      key = gbKey(li, 0, 'msp', on, 0);
    }
    if (RB.ans[key] && !RB.ans[key].late) return;   // 同じ切れ目に何度押しても1発(間に合わなかった入力は押し直せる)
    const chained = on !== t.on;   // 2発目として後ろにつないだ
    // もう「間に合わなかった」と分かっている入力の押し直し(同じターンに押した)なら、計算し直しも再生のやり直しもしない。
    // ⚠ 撃てない場面でボタンを連打すると、押すたびに作り直し＝再生のタイマーが最初からになり、
    //   連打のあいだ再生が止まっていた(2026-09-24・自動検査で見つかった)
    const wasLate = !!(RB.ans[key] && RB.ans[key].late && RB.ans[key].p === t.p);
    const go = pw => {
      const ok = commitAns(() => {
        // この場面より後ろの答えは消す(前提が変わるため)。
        // ⚠ ただし2発目として後ろにつないだときは、同じ対面でそれより前に入っているSPの予約(1発目)は消さない
        //   (消すと「2発目を入れたつもりが、1発目を2発目で置き換える」ことになる・実際に踏んだ)
        Object.keys(RB.ans).forEach(k2 => {
          if (chained && k2.indexOf(li + ':0:msp:') === 0 && +k2.split(':')[3] < on) return;
          const pt2 = RBUI.pts[k2];
          if ((pt2 && pt2.gt > gt) || (!pt2 && +k2.split(':')[0] > li)
              || (!pt2 && k2.indexOf(li + ':0:msp:') === 0 && +k2.split(':')[3] > on)) delete RB.ans[k2];
        });
        RB.ans[key] = pw == null ? { a: 'fire', mv, p: t.p, pwPend: true } : { a: 'fire', mv, p: t.p, pw };
      });
      if (!ok) { if (RBV.playing && !RBV.timer) startTimer(); return; }
      if (wasLate && RB.ans[key] && RB.ans[key].late) { if (RBV.playing && !RBV.timer) startTimer(); return; }
      // 押した瞬間に「SPが始まる」演出(2026-09-24タダシさん指示・受け付けた入力だけ)。
      // 同時発動で相手が先攻でも演出はここで先に出し、再生は止めない(相手のSP → じぶんのメーター の順に続く)
      // ⚠ 相手のSPが先に来ることがもう決まっていて「間に合わなかった」入力(late)になったときは出さない
      //   (撃たれないのに演出だけが出る＝押すたびに何度も出ていた・自動検査で見つかった)
      if (!q && pw == null && !(RB.ans[key] && RB.ans[key].late)) spStartFx(mv, () => {});
      RBUI.open = null;
      RBV.keepFx = true;
      run();
    };
    // 入力メーター(SPの出来)は**再生がそのSPの行に来たとき**に出す(2026-09-23タダシさん指示・spMeterAt)。
    // 押した瞬間は「威力は未確定」で記録する(同時発動で相手が先攻なら、相手のSPの演出とダメージが先)
    go(null);
  };
  // ---- 初期表示(再生の途中状態を引き継ぐ) ----
  RBV.cur = Math.max(0, Math.min(RBV.cur, stop));
  if (!RB.step) RBV.cur = stop;
  if (RB.step && !RBV.started) {
    RBV.cur = 0;
    // ⚠ 0ターン目には**開幕交代のチップ**と、その**打ちかけの1発**も入っている。
    //   そのまま出すと「押す前にもう交代して攻撃している」画面になる(2026-09-02タダシさん報告)。
    //   ptrは順番にしか進められないので、いったん出してからVSカード以外を隠す
    //   (スタート時に .prehide を外せば、正しい順番で出てくる)
    revealTo(0).forEach(e => {
      if (!(e.dataset.fx || '').includes('"k":"vs"')) e.classList.add('prehide');
    });
    updateHud(0);
    winbox.innerHTML = '<button class="rbstart">▶ バトルスタート！</button>';
    winbox.querySelector('.rbstart').onclick = startBattle;
    setPlayBtn();
    return;
  }
  // ⚠ 0ターン目でも「途中の操作」なら演出をやり直さない(2026-09-07タダシさん報告)。
  //   開幕直後に⇄で交代すると RBV.cur が 0 のままなので、ここで演出を未再生に戻すと
  //   VSカードからの再生し直しになり「最初からやり直し」に見えていた
  // ⚠ 最初からの再生では、流れている途中・待っている演出も降ろす(fxDrop・2026-12-11の点検で発見)。
  //   演出の途中で巻き戻しで0ターン目まで戻すと、VSの演出が前の演出の列の後ろに並び、数ターン遅れて出ていた
  // ⚠ 0ターン目のチップへの巻き戻し(見返し)は「最初からの再生」ではない＝出した演出の記録は消さない(演出は流さず一度に出すので、消すとVSが未再生のまま残る)
  if (RBV.cur === 0 && !RBV.keepFx && !(RBUI.open && RBUI.pts[RBUI.open])) { fxDrop(); RBV.fxDone.clear(); RBV.pvDone.clear(); RBV.sndDone.clear(); RBV.hpSnap = null; RBV.hudLi = null; RBV.endFx = null; RBV.endSnd = null; RBV.endPanel = null; gbEndHide(); }   // 最初からの再生(スタート・↻)だけ
  RBV.keepFx = false;
  // ⚠ 1手ずつの再生中は advance() に任せる＝**行 → 演出 → 行**の順で出す(2026-09-07タダシさん指示)。
  //   ここで revealTo すると、決断に答えた瞬間に「SP・たおした・次のポケモン」の行が
  //   まとめて出てしまい、そのあとに演出が流れて時系列が崩れる。
  //   巻き戻し(チップをタップ)と「結果だけ見る」は、過去の再現なので一度に出してよい
  const stepping = RB.step && !(RBUI.open && RBUI.pts[RBUI.open]);
  const rev0 = stepping ? [] : revealTo(RBV.cur);
  // ⚠ **行を出す前に autoScroll を呼ばない**(2026-09-07タダシさん報告・再発防止)。
  //   ここで呼ぶと「再描画の直後」の印(RBV.feedFresh)を、まだ行が1つも出ていない状態で
  //   使い切ってしまい、そのあと advance() が出した行への追従が smooth になる。
  //   scrollTop は再描画で 0 に戻っているので、**上へ飛んでから下へ流れる**動きに見える。
  //   段階的に出すとき(stepping)は advance() の中の autoScroll に任せる
  if (!stepping) autoScroll();
  // ⚠ HUDの更新は「隠れていた演出」のあとに回す（決断に答えた直後にHPだけ先に減ると、
  //    そのあとに流れるカットインと順番が逆になる・2026-09-07タダシさん報告）
  const upd = el => updateHud(RBV.cur, el ? fxLi(el) : curLi());
  // 巻き戻し(チップをタップ)は、そのチップの決断が属する対面でHUDを塗る(2026-09-10)。
  // 対面の切れ目のチップ(次に出す・交代)では、いちばん新しい行が次の対面のVSカードになっていて
  // HUDだけ次のポケモンに進んでいた
  const openLi = () => { const q = RBUI.pts[RBUI.open]; return q && q.ctx && q.ctx.li != null ? q.ctx.li : curLi(); };
  if (RBUI.open && RBUI.pts[RBUI.open]) { updateHud(RBV.cur, openLi()); showWin(RBUI.pts[RBUI.open], true); }
  else if (stepping) {
    // ⚠ 作り直したHUDは**すぐ塗る**(空のままだとCSSの初期値=HPバー100%が見えてしまう)。
    //   HPだけは「直前に見えていた値」を置くので、満タンに戻ったようには見えない(updateHud の中)
    // ⚠ 塗る対面は**直前に表示していた対面**(RBV.hudLi)にする(2026-09-09タダシさん報告)。
    //   交代受けのように対面の切れ目が同じ通しターンのとき、frames[cur] はもう次の対面
    //   (交代後のポケモン・満タン)に書き替わっているので、そのまま塗ると
    //   「あいてのSPが飛んできた瞬間に、交代後のポケモンのHPが一瞬出る」。
    //   このあと advance() が演出の着弾に合わせて正しい順で更新する
    updateHud(RBV.cur, RBV.hudLi);
    advance();   // 行と演出を順に出し、出し切ったら atStop / startTimer
  }
  else { upd(); if (RBV.cur >= stop) atStop(); }
  setPlayBtn();
}

const mvName2 = id => D.moves[id] ? D.moves[id].n : id;

const RK_OUTCOME = {
  win:  { cls: 'win',  txt: '勝利', mark: '🏆' },
  lose: { cls: 'lose', txt: '敗北', mark: '💥' },
  draw: { cls: 'lose', txt: '相打ち', mark: '🤝' },
  timeout: { cls: 'lose', txt: '決着つかず', mark: '⏱' },
};
// ---- ★登録リスト(端末内保存・両側の欄から呼び出せる) ----
// ★登録リストは「じぶん用」と「あいて用」の2つ(2026-09-14テスター#10・タダシさん指示)。
// じぶん=gbl_mypoke(従来の保存先。それまでの登録は全部こちらに残る)／あいて=gbl_foepoke。
// 側の指定: 省略・0・'my'=じぶん ／ 1・'foe'=あいて。ロケット団・対戦記録・ブレイクポイントはじぶん用だけを使う
const MYPK_KEY = 'gbl_mypoke', FOEPK_KEY = 'gbl_foepoke';
const pkStoreKey = side => (side === 1 || side === 'foe') ? FOEPK_KEY : MYPK_KEY;
// ⚠ **一覧(配列)で、中身がポケモンの形のものだけ通す**(2026-09-12タダシさん報告「GBLのボタンが全部押せない」)。
// 以前は「JSON として読めれば何でも返す」だったので、保存データが文字列・オブジェクトになっていると
// 起動の終わり(renderMyPk)で list.map が例外になり、以後どのボタンを押しても同じ描画で落ちて何も起きなくなった
const loadMyPk = side => {
  try {
    const v = JSON.parse(localStorage.getItem(pkStoreKey(side)));
    return Array.isArray(v) ? v.filter(m => m && typeof m === 'object' && typeof m.key === 'string') : [];
  } catch (e) { return []; }
};
const saveMyPkList = (list, side) => { try { localStorage.setItem(pkStoreKey(side), JSON.stringify(list.slice(0, 30))); } catch (e) {} };
function renderMyPk() {
  sideEl.forEach((el, i) => {
    const list = loadMyPk(i);
    const box = el.querySelector('.mypklist');
    if (!list.length) {
      box.innerHTML = `<div class="mypkempty">まだ登録がありません。${i ? 'あいて' : 'じぶん'}のポケモンを選んで「★登録」を押すとここに追加されます</div>`;
      return;
    }
    box.innerHTML = list.map((m, k) => {
      const p = D.pokemon[m.key];
      if (!p || !rkFoeOk(i, m.key)) return '';   // あいて側はメガ・ゲンシを出さない
      const iv = m.ivMode === 'manual' && Array.isArray(m.mIvs) ? `<i>${m.mIvs.join('/')} PL${m.mLevel}</i>` : '<i>理想個体値</i>';
      return `<div class="mypkrow" data-k="${k}"><span>${m.shadow ? SHADOWMK : ''}${p.n}${iv}</span><b class="del" data-del="${k}">×</b></div>`;
    }).join('');
    box.querySelectorAll('.mypkrow').forEach(row => row.onclick = e => {
      if (e.target.dataset.del !== undefined) {   // ×で削除
        const l = loadMyPk(i); l.splice(+e.target.dataset.del, 1); saveMyPkList(l, i); renderMyPk();
        return;
      }
      applyMyPk(i, loadMyPk(i)[+row.dataset.k]);
      box.style.display = 'none';   // 選んだら一覧を閉じる
      el.querySelector('.mypktab').setAttribute('aria-pressed', 'false');
    });
  });
}
function applyMyPk(i, m, skipRun) {
  if (!m || !D.pokemon[m.key]) return;
  S[i].key = m.key;
  S[i].fast = m.fast || null; S[i].c1 = m.c1 || null; S[i].c2 = m.c2 || null;
  S[i].mvDef = false;
  resetPin(i);   // 前のポケモンで確定したわざを持ち越さない
  resetSpPlan(i);   // 発ごとのSP設定は「おまかせ」に戻す(前のポケモンの指定を残さない)
  // ★登録のPL53(ロケット団戦で登録したメガ)はGBLのリーグ戦ではPL51までで戦うので、入力欄の数字も戦うPLにそろえる(2026-10-31の点検)
  S[i].ivMode = m.ivMode || 'auto'; S[i].mIvs = m.mIvs || null; S[i].mLevel = m.mLevel ? plOfBattle(m.mLevel) : null;
  S[i].shadow = !!m.shadow;
  applyDefaultMoves(i);   // ★登録にわざが無ければ既定を入れる
  S[i].maxLv = m.maxLv || 51;
  S[i].megaLv = megaLvOf(m);
  syncSmax(i);
  const el = sideEl[i];
  el.querySelector('.shadowtab').setAttribute('aria-pressed', S[i].shadow);
  el.querySelector('input').value = (S[i].shadow ? 'シャドウ' : '') + D.pokemon[m.key].n;
  el.querySelectorAll('.ivmode button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === S[i].ivMode));
  el.querySelector('.custIv').style.display = S[i].ivMode === 'manual' ? 'block' : 'none';
  if (S[i].mIvs) {
    el.querySelector('.ivA').value = S[i].mIvs[0]; el.querySelector('.ivD').value = S[i].mIvs[1];
    el.querySelector('.ivH').value = S[i].mIvs[2]; el.querySelector('.ivL').value = S[i].mLevel;
  }
  if (mode === 'rocket' && i === 1) syncRocket();   // あいて側はシャドウ固定などの表示に戻す
  if (!skipRun) run();   // 続けて別の設定も変える場合は呼び出し側でまとめて実行する
}

// スーパーマックスレベルのタブ表示(メガのみ)と選択状態を同期
function syncSmax(i) {
  const el = sideEl[i];
  el.querySelector('.smaxwrap').style.display = (!plusOn() && S[i].key && isMega(S[i].key)) ? 'block' : 'none';
  el.querySelectorAll('.smax button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.lv === S[i].maxLv));
  // メガLv(＋わざの威力倍率)は、＋わざを持つメガのときだけ出す
  const mw = el.querySelector('.mlvwrap');
  mw.style.display = hasPlus(S[i].key) ? 'block' : 'none';
  mw.querySelectorAll('.mlvseg button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.lv === megaLvOf(S[i])));
  // ﾏﾆｭｱﾙ個体値のPL欄の上限も合わせる。max="51" のままだと、メガLv4(52/53)やCPブースト(55)を
  // 選んでもスピナー(↑)で52以上に上げられない(手で打てばクランプは通る)
  const lv = el.querySelector('.ivL');
  if (lv) lv.setAttribute('max', String(plTop(S[i].maxLv) || 51));
}

// 発ごとのSP設定を初期状態(全部おまかせ)へ戻す。ポケモンを切り替えたときに古い指定を残さない
function resetSpPlan(i) {
  const m = spModeOf(i);
  S[i].spMode = [m, m, m, m, m]; S[i].spModeRest = m;
  S[i].spMv = ['auto', 'auto', 'auto', 'auto', 'auto']; S[i].spMvRest = 'auto';
}

// 既定のわざ(2026-09-14テスター#13・タダシさん指示): ポケモンを入れた時点で、**環境の確定値(載っていなければ効率順のわざ)**を
// わざ欄に入れておく。以前は「わざを選ぶまで結果を出さない」で空欄のままだった(1つずつ選ぶのが手間)。
// 入れた既定は S[i].mvDef=true の印を持ち、リーグ・シャドウを替えたら選び直す。手でわざを選んだら印を消す(以後は手動)。
// ⚠ あいてが「わざ全通り」で評価される画面(対策さがし・ロケット団のあいて)には入れない(入れると全通りの前提が崩れる)
const defOff = i => i === 1 && (mode === 'counter' || mode === 'rocket');
function applyDefaultMoves(i, force) {
  const s = S[i];
  if (!s.key || defOff(i)) return;
  if (!force && (s.fast || s.c1 || s.c2)) return;
  const d = mockDefaultMoves(s.key, s.shadow);
  s.fast = d.fast || null; s.c1 = d.c1 || null; s.c2 = d.c2 || null;
  s.mvDef = true;
  resetPin(i); resetSpPlan(i);
}
function pick(i, key) {
  S[i].key = key;
  S[i].fast = S[i].c1 = S[i].c2 = null;   // いったん空にしてから既定を入れる
  S[i].mvDef = false;
  resetPin(i);   // 前のポケモンで確定したわざを持ち越さない
  resetSpPlan(i);
  S[i].shadow = false;
  sideEl[i].querySelector('.shadowtab').setAttribute('aria-pressed', false);
  S[i].maxLv = 51; S[i].megaLv = MEGA_LV_DEF; syncSmax(i);
  S[i].ivMode = 'auto'; S[i].mIvs = null; S[i].mLevel = null;   // 個体値も理想に戻す
  sideEl[i].querySelectorAll('.ivmode button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === 'auto'));
  sideEl[i].querySelector('.custIv').style.display = 'none';
  if (mode === 'rocket' && i === 1) syncRocket();   // ロケット団のポケモンはシャドウ固定
  applyDefaultMoves(i);
  run();
}

// ---- 実行 ----
const parseNums = v => (v || '').split(/[^0-9]+/).filter(Boolean).map(Number);
// 連戦の引き継ぎ設定(開始HP%・開始ゲージ)を計算用の設定に足す
const carryOf = i => S[i].carry ? { startHpPct: S[i].cHp, startEn: S[i].cEn } : {};
// 発ごとのSP設定(何発目をどのタイミング・どのわざで撃つか)を計算用の設定に変換する
// move=null は「自動」＝その時点で威力効率が高いほうをエンジンが選ぶ
function shotsCfg(i, m1, m2) { return shotsCfgOf(S[i], m1, m2); }
// st=パネルの状態(S[i] と同じ形)。画面のパネルでも、出口(GonaviGbl)が作る既定の状態でも同じ計算を通す
function shotsCfgOf(st, m1, m2) {
  const pick = v => v === '2' ? m2 : v === '1' ? m1 : null;
  return { timing: 'shots',
    shotPlan: st.spMode.map((mode, k) => ({ mode, move: pick(st.spMv[k]) })),
    shotRest: { mode: st.spModeRest, move: pick(st.spMvRest) } };
}
// 一覧系で使う「自分側の1構成」を作る(SP2指定・発ごとの設定を1対1シミュと同じ扱いにする)
function listSideCfg(i, base, pol, sh, timing) { return listSideCfgOf(S[i], base, pol, sh, timing); }
function listSideCfgOf(st, base, pol, sh, timing) {
  // 一覧系のブラフは共通の「ブラフ」枠で両者まとめて決める(片側だけ違うと見かたが分かりにくい)
  const c = { ...base, ...pol, timing, shields: sh, bluff: metaBluff };
  if (st.timing === 'plan' || st.c2) {
    const m1 = st.c1 || (pol.charged ? pol.charged[0] : pol.throw), m2 = st.c2 || m1;
    c.charged = [m1, st.c2].filter(Boolean);
    delete c.throw;
    Object.assign(c, shotsCfgOf(st, m1, m2));
  }
  return c;
}
// 1対1シミュの結果・タイムライン・共有ボタンを引っ込める。
// hint=true のときは「わざを選ぶと結果が出る」ことだけ短く伝える
function hideDuelResult(hint) {
  const rEl = document.getElementById('result');
  rEl.innerHTML = hint ? '<div class="mtnote">わざを選ぶと結果が出ます</div>' : '';
  rEl.style.display = hint ? 'block' : 'none';
  document.getElementById('tl').style.display = 'none';
  document.getElementById('share').style.display = 'none';
}
function run() {
  // 一覧系は多数のポケモンを回すので、確率わざの切り替えは常に出す。
  // 対面を1つに決めて計算する画面だけ、そのわざを使っているときに絞る(下で上書きする)
  setProbTab(true);
  if (mode !== 'mock') gbEndHide();   // 模擬戦の決着パネルは、ほかの画面へ移ったら消す
  if (mode === 'multi') { runMulti(); return; }
  if (mode === 'counter') { runCounter(); return; }
  if (mode === 'party') { runParty(); return; }
  if (mode === 'blog') { setProbTab(false); runBlog(); return; }   // 対戦記録(自分の土俵の環境分析)
  if (mode === 'mock') { runMockBuild(); return; }   // GBL模擬戦(3匹×3匹の対人戦)
  // ロケット団戦の1対1は、まず「誰で攻撃すればいいか」のランキングを出す
  if (mode === 'rocket' && RK.play === '1v1' && RKR.view !== 'sim') { setProbTab(false); runRkRank(); return; }
  if (mode === 'rocket' && RK.team) { runRkBuild(); return; }   // 模擬戦(3匹の通し)
  const rk = mode === 'rocket';       // ロケット団戦: 相手はNPC、CP制限なし
  if (!S[0].key || !S[1].key) { hideDuelResult(); return; }
  const capX = rk ? 0 : cap;
  // 手動交代の直後は自分も1ターン(0.5秒)動けない
  const myStall = rk ? RK_ENTER[RK.enter].me : 0;
  const base = S.map((s, i) => {
    const c = carryOf(i);
    if (s.ivMode === 'manual' && s.mIvs) return { key: s.key, ivs: s.mIvs.slice(), level: plOfBattle(s.mLevel), shadow: s.shadow, cap: capX, megaLv: megaLvOf(s), spq: s.spq || 1, ...c };
    const r1 = rank1(s.key, capX, 0, s.maxLv, s.shadow);
    return { key: s.key, ivs: r1.ivs, level: r1.level, shadow: s.shadow, cap: capX, megaLv: megaLvOf(s), spq: s.spq || 1, ideal: true, ...c };
  });
  if (myStall) base[0].stallStart = myStall;
  // マニュアル個体値のCPと実数値を表示し、リーグ上限超えは警告する(計算は続行)。
  // 実数値はブレイクポイントの数字と同じ基準(シャドウ補正込み)なので、設定の調整に使える
  S.forEach((s, i) => {
    const note = sideEl[i].querySelector('.ivnote');
    if (s.ivMode === 'manual' && s.mIvs) {
      const st = PvpEngine.buildStats(D, base[i]);
      const f1 = v => (Math.round(v * 10) / 10).toFixed(1);
      note.innerHTML = `この設定のCP: <b>${st.cp}</b>` + (capX ? overCapTag(base[i]) : '') +
        `<div class="ivstats">攻 <b>${f1(st.atk)}</b>・防 <b>${f1(st.def)}</b>・HP <b>${st.hp}</b></div>`;
    } else if (overCapCp(base[i])) {
      // 理想個体(自動)でも、そのリーグに収まる個体が存在しないポケモンは上限を超える。
      // 黙って強い数字を出すと誤案内になるので、CPと理由を必ず添える
      const st = PvpEngine.buildStats(D, base[i]);
      note.innerHTML = `理想個体値のCP: <b>${st.cp}</b> <span class="over">⚠リーグ上限超え</span>` +
        `<div class="ivstats">このリーグのCP制限に収まる個体が存在しません（最低個体値・最低PLの制約のため）</div>`;
    } else if (capX && overCapTag(base[i])) {
      note.innerHTML = `理想個体値のCP: <b>${PvpEngine.buildStats(D, base[i]).cp}</b>` + overCapTag(base[i]);
    } else note.textContent = '';
    // CP上限のないリーグ(マスター・ロケット団戦)では入手別の1位個体は意味がないので隠す
    const noCap = !capX;
    const el2 = sideEl[i];
    [el2.querySelector('.ivpresetttl'), el2.querySelector('.ivpresets')].forEach(n => {
      if (n) n.style.display = noCap ? 'none' : '';
    });
    // 交換できないポケモンは下限10未満の入手方法(大親友交換・シャドウレイド)を出さない
    const fl = ivFloorOf(s.key, s.shadow);
    el2.querySelectorAll('.ivpresets button').forEach(b => { b.style.display = +b.dataset.f < fl ? 'none' : ''; });
  });
  // 1対1シミュは「自分で選んだ構成の結果を見る」画面なので、
  // わざを選ぶまでは結果を出さない(わざ欄だけ先に用意して選べるようにする)
  fillMoves(0, { ...base[0], fast: S[0].fast, throw: S[0].c1 });
  fillMoves(1, rk
    ? rkCfg({ ...base[1], fast: S[1].fast || rkPool(S[1].key).fasts[0], charged: [], throw: S[1].c1 })
    : { ...base[1], fast: S[1].fast, throw: S[1].c1 });
  // SPアタックは「撃たない」ときは選ばなくても結果を出せる。
  // ロケット団戦のあいては「わざ全通りの最悪ケース」仕様なので選ばせない(じぶんだけ見る)
  const needMv = i => !S[i].fast ||
    (S[i].timing !== 'never' && !S[i].c1 && movePool(S[i].key).chargeds.length);
  // 能力変化わざの設定は、そういうわざを実際に選んでいるときだけ出す
  const selCfg = i => ({ fast: S[i].fast, throw: S[i].c1, charged: [S[i].c1, S[i].c2].filter(Boolean) });
  setProbTab(anyProbMove([selCfg(0), selCfg(1)]));
  // 溜め打ちタブ: 確定で自分の能力が下がるSPアタックを選んでいる側にだけ出す(GBL専用・2026-08-18)。
  // 対象わざを外したら隠し、選ばれたままなら「最適」へ戻す(隠れた設定が裏で効かないように)
  const selfDebuf = id => { const m = id && D.moves[id];
    return !!(m && m.bf && m.bt !== 'opponent' && (m.bc == null || m.bc >= 1) && (m.bf[0] < 0 || m.bf[1] < 0)); };
  [0, 1].forEach(i => {
    const ok = !rk && [S[i].c1, S[i].c2].some(selfDebuf);
    const b = sideEl[i].querySelector('.timing button[data-v="stock"]');
    if (b) b.style.display = ok ? '' : 'none';
    if (!ok && S[i].timing === 'stock') {
      S[i].timing = 'optimal';
      sideEl[i].querySelectorAll('.timing button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === 'optimal'));
    }
  });
  if (needMv(0) || (!rk && needMv(1))) { hideDuelResult(true); return; }
  // わざの自動最適化(ﾏﾆｭｱﾙタイミング側は「最適」扱いでわざだけ決める)
  // わざの最適化も実際のシールド枚数で行う(一覧のマスをタップしたときに結果が一致する)
  // ロケット団戦では相手のシールドは種別で決まる(したっぱ0枚・リーダー/サカキ2枚)
  const curSh = i => rk && i === 1 ? rkShields() : (S[i].shieldMode === 'plan' ? 2 : S[i].shields);
  // わざの候補(policies)側でSP1/SP2の組を決めるので、ここではポケモン・シールド・タイミングだけ渡す
  const optCfg = (i, sh) => {
    const c = { ...base[i], shields: sh, bluff: S[i].bluff,
      timing: ['plan', 'never', 'stock'].includes(S[i].timing) ? 'optimal' : S[i].timing,
      ...polOpts(i) };
    // 「撃たない」ときは、わざの選び方もSPを撃たない前提にそろえる(表示と結果を食い違わせない)
    if (S[i].timing === 'never') { c.timing = 'shots'; c.shotPlan = []; c.shotRest = null; }
    return rk && i === 1 ? rkCfg(c) : c;
  };
  // ロケット団戦はあいてのわざがランダムなので「最悪ケース基準」で選ぶ(rkOptimize)
  const opt2 = (a, b) => rk ? rkOptimize(optCfg(0, a), optCfg(1, b)) : optimize(optCfg(0, a), optCfg(1, b));
  const plan = opt2(curSh(0), curSh(1));
  // 自動選出のわざはここで確定して控える(pin)。以後は手動で変えるか、
  // ポケモン・リーグを替えるまで同じ構成を使い続ける(設定をいじるたびに勝手に変わらないように)。
  // ロケット団のあいては「わざ全通りの最悪ケース」を見る仕様なので固定しない
  const pinMoves = (i, pol) => {
    if (!S[i].fast && pol.fast) S[i].pin.fast = pol.fast;
    if (!S[i].c1) S[i].pin.c1 = pol.throw || (pol.charged && pol.charged[0]) || null;
  };
  pinMoves(0, plan.left);
  if (!rk) pinMoves(1, plan.right);
  // pol=採用するわざ構成 / sh=シールド枚数 / usePlan=マニュアル指定(何発目で使うか)を反映するか
  const fin = (i, pol, sh, usePlan) => {
    const c = { ...base[i], ...pol, bluff: S[i].bluff };
    if (S[i].fast) c.fast = S[i].fast;
    if (S[i].c1) c.throw = S[i].c1;
    if (usePlan && S[i].shieldMode === 'plan') {
      c.shields = 2;
      c.shieldPlan = S[i].shieldSlots.map((on, k) => on ? k + 1 : 0).filter(Boolean);
      c.shieldRest = S[i].shieldRest;
    } else c.shields = sh;
    // SP1は「選んだわざ > 候補として選ばれたわざ」の順で決まる(SP2指定時はpol.chargedの1本目が候補)
    const m1 = S[i].c1 || (pol.charged ? pol.charged[0] : c.throw), m2 = S[i].c2 || m1;
    c.charged = [m1, S[i].c2].filter(Boolean);
    c.throw = m1;   // 画面のSPアタック欄にも実際に使うわざを表示する
    // 発ごとの設定: 各発のタイミング(最適/最短/+N発)とわざ(自動/1/2)を指定。
    // 溜め打ちはエンジン側が撃つ発とタイミングを決めるので、SP2本選択時でも発ごとの設定へ変換しない
    if (S[i].timing === 'never') { c.timing = 'shots'; c.shotPlan = []; c.shotRest = null; }
    else if (S[i].timing !== 'stock' && (S[i].timing === 'plan' || S[i].c2)) Object.assign(c, shotsCfg(i, m1, m2));
    else c.timing = S[i].timing;
    return rk && i === 1 ? rkCfg(c) : c;
  };
  const L = fin(0, plan.left, curSh(0), true), R = fin(1, plan.right, curSh(1), true);
  const res = PvpEngine.simulate(D, L, R, SIMOPT);
  // シャドウ個体は結果・タイムラインの名前にも反映する
  // シャドウ個体は結果・タイムラインの名前にも反映する(ロケット団のポケモンは常にシャドウ)
  [L, R].forEach((c, i) => { if (c.shadow || c.statMult) res.final[i].name = 'シャドウ' + res.final[i].name; });
  // シールド枚数別の勝敗(3×3): 各マスでわざ構成も選び直す(マスをタップした結果と一致させるため)
  // ロケット団戦は相手のシールドが固定なので、自分のシールド枚数(0/1/2)だけを並べる
  const bList = rk ? [curSh(1)] : [0, 1, 2];
  const matrix = [];
  for (let a = 0; a <= 2; a++) {
    const row = [];
    for (const b of bList) {
      const p = a === curSh(0) && b === curSh(1) ? plan : opt2(a, b);
      const r = PvpEngine.simulate(D, fin(0, p.left, a, false), fin(1, p.right, b, false), SIMOPT);
      const w = r.winner;
      row.push({ w, pct: noWin(w) ? 0 : Math.round(r.final[w].hp / r.final[w].hpMax * 100) });
    }
    matrix.push(row);
  }
  render(res, L, R, matrix);
}

// あいてが打ってくるわざの全通り。picked=true なら画面で指定されたわざだけに絞る
function rkFoeCombos(cfgR, picked) {
  let { fasts, chargeds } = rkPool(cfgR.key);
  if (picked && S[1].fast && fasts.includes(S[1].fast)) fasts = [S[1].fast];
  if (picked && S[1].c1 && chargeds.includes(S[1].c1)) chargeds = [S[1].c1];
  const spList = chargeds.length ? chargeds : [null];
  const out = [];
  for (const f of fasts) for (const sp of spList) out.push({ fast: f, throw: sp });
  return out;
}
// ロケット団戦のわざ最適化(最悪ケース基準)
// あいてのわざはランダムなので「お互いが最善を尽くす」前提は合わない。
// 自分のわざはバトル中に変えられないので、あいての全通りに対して
//   ①勝てる通りが多い ②その中で最悪ケースがマシ
// の順でいちばん強い構成を選び、表示は「その構成にとっていちばんキツいわざ」で出す。
// こうすると主結果・シールド枚数別の勝敗・わざ全通り表の数字が食い違わない。
function rkOptimize(cfgL, cfgR) {
  const PL = policies(cfgL.key, cfgL);
  const all = rkFoeCombos(cfgR, false);      // 自分のわざ選びは常に全通りで評価する
  const shown = rkFoeCombos(cfgR, true);     // 画面でわざを指定していれば、表示はその中の最悪ケース
  const foeCfg = c => ({ ...cfgR, fast: c.fast, charged: c.throw ? [c.throw] : [], throw: c.throw });
  let best = null;
  for (const pol of PL) {
    const L = { ...cfgL, ...pol, timing: cfgL.timing || 'optimal' };
    let wins = 0, worst = null;
    for (const c of all) {
      const r = PvpEngine.simulate(D, L, foeCfg(c), SIMOPT);
      if (r.winner === 0) wins++;
      const sc = rkWorstScore(r);   // 勝つ場合は「遅いほどキツい」も込みで最悪を見る
      if (worst === null || sc < worst) worst = sc;
    }
    if (!best || wins > best.wins || (wins === best.wins && worst > best.worst)) best = { wins, worst, pol, L };
  }
  // 選んだ構成にとって、いちばんキツいわざを主結果として出す(最悪ケース基準)
  let show = shown[0], showSc = null;
  for (const c of shown) {
    const sc = rkWorstScore(PvpEngine.simulate(D, best.L, foeCfg(c), SIMOPT));
    if (showSc === null || sc < showSc) { showSc = sc; show = c; }
  }
  return { left: best.pol, right: show, wins: best.wins, n: all.length };
}

// ---- あいてのわざ全通り(ロケット団戦) ----
// ロケット団のあいては、おぼえるわざの中からランダムに打ってくるので決め打ちできない。
// そこで全通り試して「どのわざで来ても勝てるか」を出す。
// 自分のわざはバトル中に変えられないので L は固定したまま、あいてのわざだけ差し替える。
function rkAllMoves(L, R) {
  const { fasts, chargeds } = rkPool(R.key);
  const spList = chargeds.length ? chargeds : [null];   // SPを覚えないポケモンはノーマルだけ
  const rows = [];
  for (const f of fasts) for (const sp of spList) {
    const r = PvpEngine.simulate(D, L, { ...R, fast: f, charged: sp ? [sp] : [], throw: sp }, SIMOPT);
    const me = r.final[0], foe = r.final[1];
    rows.push({ fast: f, sp, win: r.winner === 0, draw: r.winner === 'draw', turns: rkClock(r),
      pct: Math.round(me.hp / me.hpMax * 100), foePct: Math.round(foe.hp / foe.hpMax * 100),
      score: rkWorstScore(r),   // 自分から見た良さ。低いほどキツい
      cur: f === R.fast && sp === (R.throw || null) });
  }
  // キツい順に並べる。先頭がいちばん危ないわざ
  // (勝つ場合は決着が遅いほど・残りが少ないほど、負ける場合は相手を削れていないほどキツい)
  rows.sort((a, b) => a.score - b.score);
  return { rows, wins: rows.filter(r => r.win).length };
}
// あいてのわざ全通りの表(タップでそのわざに切り替えてタイムラインを確認できる)
function rkMovesHtml(all) {
  const sec = t => (t / 2).toFixed(1);
  const n = all.rows.length, w = all.wins;
  const worst = all.rows[0];
  const head = w === n ? `<b class="ok">◯ どのわざでも勝ち</b>　<small>${n}通り</small>`
    : w === 0 ? `<b class="ng">✕ どのわざでも負け</b>　<small>${n}通り</small>`
    : `<b class="ng">△ わざ次第</b>　<small>${n}通り中 ${w}通りで勝ち</small>
       <span class="rkdanger">危険: ${mvChip(D.moves[worst.fast].n)}${worst.sp ? mvChip(D.moves[worst.sp].n) : ''}</span>`;
  const rowHtml = r => `<tr class="${r.cur ? 'cur' : ''}" data-f="${r.fast}" data-c="${r.sp || ''}">
    <td>${mvChip(D.moves[r.fast].n)}${r.sp ? '<span class="rkmvsp">' + mvChip(D.moves[r.sp].n) + '</span>' : ''}</td>
    <td class="${r.win ? 'w' : 'l'}"><b>${r.draw ? '△' : r.win ? '◯' : '✕'}</b></td>
    <td>${sec(r.turns)}</td>
    <td>${r.win ? `${r.pct}%` : `<span class="foepct">${r.foePct}%</span>`}</td></tr>`;
  return `<div class="rkmoves">
    <div class="mvhead">🎲 あいてのわざ全通り<small>キツい順</small></div>
    <div class="rkmvsum">${head}</div>
    <table><tr><th style="text-align:left">わざ</th><th>勝敗</th><th>⏱</th><th>残り</th></tr>
      ${all.rows.map(rowHtml).join('')}</table>
  </div>`;
}

function fillMoves(i, cfg) {
  // ロケット団のあいては、おぼえるわざ(特別なわざを除く)しか打ってこないので候補を絞る
  const rkFoe = !!cfg.statMult;
  const el = sideEl[i], { fasts, chargeds } = poolOf(cfg);
  const p = D.pokemon[cfg.key];
  el.querySelector('.pkview').style.display = 'block';
  // 表示はシャドウマーク(入力欄以外は名前の左にマークを付ける・2026-08-13タダシさん指示)
  el.querySelector('.nm').innerHTML = (cfg.shadow ? SHADOWMK : '') + p.n;
  el.querySelector('.ticons').innerHTML = typeIcons(p, 18);
  el.querySelector('.ticons').className = 'ticons tpair';
  const st = PvpEngine.buildStats(D, cfg);
  // SCP: 攻撃×防御×耐久を総合したPvP向け評価値(ロケット団のポケモンは基準が違うので出さない)
  el.querySelector('.scp').textContent = cfg.statMult ? '' : 'SCP ' + Math.floor(Math.pow(st.atk * st.def * st.hp, 2 / 3) / 10);
  // ロケット団のポケモンは個体値・PLでなく倍率でステータスが決まるので、実数値をそのまま出す
  // (シャドウ補正をかける前の値＝ゲームやシミュレーターの表示に合わせる)
  el.querySelector('.ivline').textContent = cfg.statMult
    ? `CP${st.cp}／攻${st.baseAtk.toFixed(2)}・防${st.baseDef.toFixed(2)}・HP${st.hp}`
    : `CP${st.cp} / 個体値${cfg.ivs.join('/')} / PL${st.plUsed}`;
  // タイプが同名でかぶるわざ(ウェザーボール等)は、読み込み時に名前へタイプを入れてある
  const opt = (m, sel) => {
    const mv = D.moves[m];
    return `<option value="${m}"${m === sel ? ' selected' : ''}>${mv ? mv.n : ''}</option>`;
  };
  // おぼえないわざも含めて選択可能にする(検証・お試し用)
  // 同名・同タイプの別ID(カメックス専用版など)とタイプ不定のめざめるパワーは除外
  const otherF = otherMoves(true, fasts);
  const otherC = otherMoves(false, chargeds);
  // ロケット団のあいては打ってこないわざを選べても意味がないので「その他のわざ」を出さない
  const grouped = (own, others, sel, isFast) => rkFoe
    ? own.map(m => opt(m, sel)).join('')
    : `<optgroup label="おぼえるわざ">${own.map(m => opt(m, sel)).join('')}</optgroup>` +
      `<optgroup label="その他のわざ（本来おぼえない）">${others.map(m => opt(m, sel)).join('')}</optgroup>` +
      customOpts(isFast, sel);
  // わざ欄は「選ぶ前は欄の中に薄くわざの種類を出し、選んだらわざ名に変わる」方式。
  // 自分で選んでいないあいだ(＝自動でいちばん良い構成を使う)は見出しを兼ねたプレースホルダーにする
  const ph = (sel, key, label, own, others, cur, isFast) => {
    const un = !S[i][key];   // 未選択＝自動。どのわざにも selected を付けず、見出しを選んだ状態にする
    sel.innerHTML = `<option value=""${un ? ' selected' : ''}>${label}</option>` + grouped(own, others, un ? null : cur, isFast);
    sel.classList.toggle('ph', un);
  };
  ph(el.querySelector('.selFast'), 'fast', 'ノーマルアタック', fasts, otherF, cfg.fast, true);
  ph(el.querySelector('.selC1'), 'c1', 'SPアタック', chargeds, otherC, cfg.throw, false);
  ph(el.querySelector('.selC2'), 'c2', 'SPアタック2', chargeds, otherC, S[i].c2, false);
  el.querySelector('.c2clear').style.display = S[i].c2 ? '' : 'none';
  // メガの＋わざ(3本目・自動)。ロケット団のあいて(NPC)とロケット団戦では出さない(plusNoteHtml が判定)
  const pbox = el.querySelector('.plusbox');
  if (pbox) pbox.innerHTML = rkFoe ? '' : plusNoteHtml(cfg.key);
  // ブラフ設定はSPアタックを2本持たせたときだけ意味があるので、そのときだけ出す。
  // 一覧系(環境一覧・カウンター検索・パーティ診断)は共通の「ブラフ」枠で両者まとめて決めるので出さない
  el.querySelector('.bluffwrap').style.display =
    S[i].c2 && !['multi', 'counter', 'party'].includes(mode) ? 'block' : 'none';
  el.querySelectorAll('.bluff button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.v === '1') === !!S[i].bluff));
  // 発ごとのSP設定窓: ﾏﾆｭｱﾙ時またはSPアタック2選択時に表示(カウンター検索は手順を指定しないので出さない)。
  // 溜め打ちは撃つ発をエンジンが決めるので窓を出さない
  // 「発ごとのSP設定」はSPアタックが決まってから出す。決まる前に出すと中身が空のまま開き、
  // buildSpConfig が D.moves[null] を引いて落ちる(以後 run() が毎回失敗して画面が反応しなくなる)
  const spMv1 = S[i].c1 || cfg.throw;
  const showSp = !!spMv1 && !['never', 'stock'].includes(S[i].timing)
    && (S[i].timing === 'plan' || !!S[i].c2) && mode !== 'counter';
  const spEl = el.querySelector('.custSp');
  spEl.style.display = showSp ? 'block' : 'none';
  // SPアタック2を選んだだけのときは折りたたむ(出っぱなしだと縦に長くて目のノイズになる)。
  // タイミング「ﾏﾆｭｱﾙ」は手順を指定する画面なので常に開く
  const open = S[i].timing === 'plan' || S[i].spOpen;
  spEl.classList.toggle('fold', !open);
  spEl.querySelector('.popttl').setAttribute('aria-expanded', open);
  if (showSp) buildSpConfig(i, spMv1, S[i].c2);
}

// 「発ごとのSP設定」小窓(タイミングとわざを1行で選ぶ)
function buildSpConfig(i, m1, m2) {
  const el = sideEl[i];
  el.querySelector('.custSp .legend').innerHTML = m2
    ? `1 = ${mvChip(D.moves[m1].n)}　2 = ${mvChip(D.moves[m2].n)}<br><span class="autonote">自 = 自動（その時点で威力効率が高いほうを撃つ）</span>`
    : `SP: ${mvChip(D.moves[m1].n)}`;
  const optHtml = sel =>
    `<option value="opt"${sel === 'opt' ? ' selected' : ''}>最適</option>` +
    `<option value="min"${sel === 'min' ? ' selected' : ''}>最短</option>` +
    `<option value="sync"${sel === 'sync' ? ' selected' : ''}>同時</option>` +
    [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n =>
      `<option value="${n}"${sel === n ? ' selected' : ''}>＋${n}発</option>`).join('');
  const labels = ['1発目', '2発目', '3発目', '4発目', '5発目', '6発目〜'];
  el.querySelector('.sprows').innerHTML = labels.map((lbl, k) => {
    const mode = k < 5 ? S[i].spMode[k] : S[i].spModeRest;
    const mv = k < 5 ? S[i].spMv[k] : S[i].spMvRest;
    return `<div class="sprow"><span class="lbl">${lbl}</span>
      <select class="tsel" data-k="${k}">${optHtml(mode)}</select>
      ${m2 ? `<button data-k="${k}" data-v="auto" aria-pressed="${mv === 'auto'}" title="威力効率が高いほうを自動で選ぶ">自</button>
      <button data-k="${k}" data-v="1" aria-pressed="${mv === '1'}">1</button>
      <button data-k="${k}" data-v="2" aria-pressed="${mv === '2'}">2</button>` : ''}
    </div>`;
  }).join('');
  el.querySelectorAll('.custSp .tsel').forEach(sel => sel.onchange = () => {
    const k = +sel.dataset.k;
    const v = ['opt', 'min', 'sync'].includes(sel.value) ? sel.value : +sel.value;
    if (k < 5) S[i].spMode[k] = v; else S[i].spModeRest = v;
    // 発ごとに触ったらタイミングは「ﾏﾆｭｱﾙ」表示にする
    if (S[i].timing !== 'plan') {
      S[i].timing = 'plan';
      el.querySelectorAll('.timing button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === 'plan'));
    }
    run();
  });
  el.querySelectorAll('.custSp .sprows button').forEach(b => b.onclick = () => {
    const k = +b.dataset.k;
    if (k < 5) S[i].spMv[k] = b.dataset.v; else S[i].spMvRest = b.dataset.v;
    run();
  });
}

function render(res, L, R, matrix) {
  // 確率で能力が上下するわざを使っている対面のときだけ、扱いの切り替えを出す
  setProbTab(anyProbMove([L, R]));
  fillMoves(0, L); fillMoves(1, R);
  const rEl = document.getElementById('result');
  rEl.style.display = 'block';
  // 決着なし(winner===null)は540ターン(270秒)たっても両者倒れなかった対面。
  // 相打ち(draw)とは別物なので言葉で分ける
  const badge = i => res.winner === 'draw' ? '<span class="badge draw">DRAW</span>'
    : res.winner == null ? '<span class="badge draw">決着つかず</span>'
    : res.winner === i ? '<span class="badge win">WIN</span>' : '<span class="badge lose">LOSE</span>';
  const fighter = (i, cfg) => {
    const f = res.final[i];
    const pct = Math.round(f.hp / f.hpMax * 100);
    // ゲージ(0〜100)はメーターで、シールドは🛡️で残数を見せる(使った分は薄く表示)
    const enPct = Math.min(100, f.en);
    const shInit = cfg.shieldPlan ? 2 : cfg.shields;
    // シールドを持たない側(したっぱなど0枚設定)は、シールドの行そのものを出さない
    const shHtml = shInit === 0 ? ''
      : `<div class="subline shline">${Array.from({ length: shInit },
          (_, k) => `<span class="sh${k < f.shields ? '' : ' usedsh'}">🛡️</span>`).join('')}</div>`;
    // 連戦設定を使っているときは開始状態を明示する
    const carryTxt = cfg.startHpPct != null || cfg.startEn
      ? `<div class="carrytag">連戦 HP${cfg.startHpPct != null ? cfg.startHpPct : 100}%・ゲージ${cfg.startEn || 0}</div>` : '';
    return `<div class="fighter">
      <div class="top">${badge(i)}<span class="nm"><em class="sidetag">${i ? 'あいて' : 'じぶん'}</em>${shMark(f.name)}</span></div>
      ${carryTxt}
      <div class="hpbar"><i class="${pct <= 25 ? 'low' : ''}" style="width:${pct}%"></i></div>
      <div class="subline">HP ${f.hp}/${f.hpMax}（${pct}%）</div>
      <div class="enbar"><i style="width:${enPct}%"></i></div>
      <div class="subline">ゲージ <b>${f.en}</b></div>
      ${shHtml}
    </div>`;
  };
  // 技ごとの集計
  const mvRows = i => {
    const cfg = i === 0 ? L : R;
    const s = res.final[i];
    const uses = {};
    res.rows.forEach(row => {
      const e = row.ev[i];
      if (!e) return;
      uses[e.move] = uses[e.move] || { n: 0, dmg: e.dmg, sh: 0 };
      uses[e.move].n++;
      uses[e.move].dmg = Math.max(uses[e.move].dmg, e.full || e.dmg);
      if (e.shielded) uses[e.move].sh++;
    });
    return Object.entries(uses).map(([n, u]) =>
      `<div class="mvrow">${mvChip(n)}<span class="num">威力${u.dmg}・${u.n}回${u.sh ? `（<span class="shield">🛡×${u.sh}</span>）` : ''}</span></div>`).join('');
  };
  // シールド枚数別の勝敗表(マスをタップでその設定に切替)。
  // ロケット団戦は相手のシールドが種別で決まっているので、自分の枚数だけの1列にする
  const rkMode = mode === 'rocket';
  const curA = S[0].shieldMode ? -1 : S[0].shields, curB = rkMode ? 0 : (S[1].shieldMode ? -1 : S[1].shields);
  const mtxCell = (a, b) => {
    const c = matrix[a][b];
    const cls = noWin(c.w) ? 'd' : c.w === 0 ? 'w' : 'l';
    const txt = noWin(c.w) ? '分' : c.w === 0 ? '勝ち' : '負け';
    return `<td class="${cls}${a === curA && b === curB ? ' cur' : ''}" data-a="${a}" data-b="${b}">
      <b>${txt}</b><small>${c.w === 'draw' ? '両者0' : c.w == null ? '決着なし' : '残HP' + c.pct + '%'}</small></td>`;
  };
  const mtxHtml = rkMode ? `<div class="shmtx">
    <div class="mvhead">🛡 自分のシールド別<small class="tapnote">タップで切替</small></div>
    <table>
      <tr><th class="corner">自分のシールド</th><th>勝敗</th></tr>
      ${[0, 1, 2].map(a => `<tr><th>🛡${a}</th>${mtxCell(a, 0)}</tr>`).join('')}
    </table></div>` : `<div class="shmtx">
    <div class="mvhead">🛡 シールド枚数別<small><span class="tapnote">タップで切替・</span>残HPは勝った側</small></div>
    <div class="mtxg">
    <div class="mtxt"><b>あいて</b><span>${escH(res.final[1].name)}のシールド</span><i>→</i></div>
    <div class="mtxl"><b>じぶん</b><span>${escH(res.final[0].name)}のシールド</span><i>↓</i></div>
    <table>
      <tr><th class="corner">自分＼相手</th><th>🛡0</th><th>🛡1</th><th>🛡2</th></tr>
      ${[0, 1, 2].map(a => `<tr><th>🛡${a}</th>${[0, 1, 2].map(b => mtxCell(a, b)).join('')}</tr>`).join('')}
    </table></div></div>`;
  // 「同時」を使っているときは、撃ち合いになったらどちらが先に当たるか(CMP)を出す
  let cmpHtml = '';
  if (S[0].timing === 'sync' || S[1].timing === 'sync') {
    // 比べるのは素の攻撃実数値(シャドウの1.2倍と能力変化は入れない・エンジンの CMP と同じ・2026-09-22タダシさん確定)
    const at = [L, R].map(c => mnForm(c, PvpEngine.buildStats(D, c), c.startHpPct != null ? c.startHpPct / 100 * PvpEngine.buildStats(D, c).hp : null).atk / (c.shadow ? D.settings.shadowAtkMult : 1));
    const fst = at[0] >= at[1] ? 0 : 1;   // 攻撃の実数値が高いほうが先に当たる
    const fmt1 = v => (Math.round(v * 10) / 10).toFixed(1);
    cmpHtml = at[0] === at[1]
      ? `<div class="cmpnote">同じターンに撃ち合ったときの先後は、攻撃実数値が同じ（${fmt1(at[0])}）なので<b>ランダム</b>です（この画面では左を先にしています）</div>`
      : `<div class="cmpnote">同じターンに撃ち合ったときは <b>${res.final[fst].name}</b> のSPアタックが先に当たります
      （攻撃実数値 ${fmt1(at[fst])} ＞ ${fmt1(at[1 - fst])}。シャドウの補正と能力変化は先後に関係しません）</div>`;
  }
  // メテノ(2026-12-10): りゅうせいで始まり、HPが半分を切るとコアになる。先後もコアになると入れ替わることがある
  [L, R].forEach((c, i) => {
    if (c.key !== 'minior_core' || c.statMult || (c.startHpPct != null && c.startHpPct < 50)) return;
    const turned = res.rows.some(r => r.mnTo && r.mnTo[i]);
    cmpHtml += `<div class="cmpnote">☄ ${res.final[i].name}は<b>りゅうせいのすがた</b>で戦い始め、HPが半分を切ると<b>コアのすがた</b>に変わります${turned ? '（このバトルでは途中でコアになりました）' : ''}。HPはコアのままです</div>`;
  });
  // ロケット団戦は「いかに早く倒せるか」が大事なので、決着までの時間を必ず出す。
  // あいてのわざはランダムなので、全通り試した結果も添える
  let rkHtml = '';
  if (rkMode) {
    rkHtml = `<div class="rktime">⏱ <b>${(rkClock(res) / 2).toFixed(1)}</b>秒</div>` + rkMovesHtml(rkAllMoves(L, R));
  }
  // 技一覧もHPバー等と同じ左右2列に揃える(中央のVSは列幅合わせ用の不可視スペーサー)
  rEl.innerHTML = `
    <div class="vs">${fighter(0, L)}<div class="vsmark">VS</div>${fighter(1, R)}</div>
    ${cmpHtml}
    ${rkHtml}
    ${mtxHtml}
    <div class="mvcols">
      <div class="mvside"><div class="mvhead">${res.final[0].name}の技</div>${mvRows(0)}</div>
      <div class="vsmark" style="visibility:hidden">VS</div>
      <div class="mvside"><div class="mvhead">${res.final[1].name}の技</div>${mvRows(1)}</div>
    </div>
    <a class="bplink" data-snap-skip href="${bpUrl(L, R)}">🎯 ブレイクポイント<small>この個体でダメージが変わる境目をチェック</small><b>↗</b></a>`;
  // 3×3表のマスをタップ→両者のシールド枚数をその組み合わせに変更
  rEl.querySelectorAll('.shmtx td[data-a]').forEach(td => td.onclick = () => {
    [+td.dataset.a, +td.dataset.b].forEach((v, i) => {
      if (rkMode && i === 1) return;   // ロケット団戦は相手のシールドが種別で決まっている
      S[i].shieldMode = null; S[i].shields = v;
      sideEl[i].querySelectorAll('.shields button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.v === v));
      sideEl[i].querySelector('.custShield').style.display = 'none';
    });
    run();
  });
  // わざ全通りの行をタップ→あいてのわざをそれに切り替える(タイムラインでどう負けるか確認できる)
  rEl.querySelectorAll('.rkmoves tr[data-f]').forEach(tr => tr.onclick = () => {
    S[1].fast = tr.dataset.f;
    S[1].c1 = tr.dataset.c || null;
    run();
  });
  lastRes = res;
  renderTimeline();
  document.getElementById('share').style.display = 'flex';
  updateUrl();
}

// 現在の設定を共有URLへ反映(1対1・環境一覧の両モードで使用)
function updateUrl() {
  // ロケット団対策ページはCP制限なし・モード固定なので lg / md はURLに書かない
  const qp = PAGE_ROCKET ? {} : { lg: cap };
  if (S[0].key) qp.l = S[0].key;
  if (S[1].key) qp.r = S[1].key;
  // シールドは「ﾏﾆｭｱﾙ(何発目のSPアタックを防ぐか)」もそのまま載せる(2026-09-05)。
  // 落とすと**送り主と受け手で結果が変わる**(実測: 残HP46 → 開いた側は64)。
  // 形式は p+5枠の0/1(+末尾r=6発目以降も防ぐ)。数字だけの古いリンクは今までどおり読める
  const shStr = i => S[i].shieldMode === 'plan'
    ? 'p' + S[i].shieldSlots.map(b => b ? 1 : 0).join('') + (S[i].shieldRest ? 'r' : '')
    : String(S[i].shields);
  qp.sl = shStr(0);
  qp.sr = shStr(1);
  qp.tl = S[0].timing;   // 'plan'(ﾏﾆｭｱﾙ)もそのまま書く
  qp.tr = S[1].timing;
  // 発ごとのSP設定(ﾏﾆｭｱﾙのときだけ)。「1〜5発目＋6発目以降のモード」~「撃つわざ」
  const spStr = i => S[i].spMode.concat([S[i].spModeRest]).join('-') + '~'
    + S[i].spMv.concat([S[i].spMvRest]).join('-');
  if (S[0].timing === 'plan') qp.spl = spStr(0);
  if (S[1].timing === 'plan') qp.spr = spStr(1);
  // マニュアル個体値は「攻.防.HP.PL」形式でURLに含める
  S.forEach((s, i) => {
    if (s.ivMode === 'manual' && s.mIvs) qp[i ? 'ir' : 'il'] = s.mIvs.join('.') + '.' + s.mLevel;
    if (s.shadow) qp[i ? 'shr' : 'shl'] = 1;
    if (s.maxLv !== 51) qp[i ? 'mlr' : 'mll'] = s.maxLv;
    if (hasPlus(s.key) && megaLvOf(s) !== MEGA_LV_DEF) qp[i ? 'mgr' : 'mgl'] = s.megaLv;   // メガLv(＋わざの威力倍率・既定4)
    if ((s.spq || 1) !== 1) qp[i ? 'sqr' : 'sql'] = s.spq;   // SPの出来(威力の倍率・既定1=EXCELLENT)
    if (s.carry) qp[i ? 'cyr' : 'cyl'] = s.cHp + '.' + s.cEn;   // 連戦(開始HP%.開始ゲージ)
    if (s.bluff) qp[i ? 'bfr' : 'bfl'] = 1;   // ブラフする設定(既定はしない)
    // わざ構成(ノーマル~SP1~SP2)。手動選択は「!」付き、自動選出の確定値はそのまま書く。
    // これが無いと、共有リンクを開いた人の側で自動選出をやり直すことになり、
    // 送り主が確定させた構成と食い違うことがある
    if (s.key) {
      const f = s.fast ? '!' + s.fast : (s.pin.fast || '');
      const c = s.c1 ? '!' + s.c1 : (s.pin.c1 || '');
      if (f || c || s.c2) qp[i ? 'mvr' : 'mvl'] = [f, c, s.c2 || ''].join('~');
    }
  });
  if (cup) qp.cup = cup.slug;
  if (mode !== 'duel' && !PAGE_ROCKET && !PAGE_BLOG) qp.md = mode;   // モード固定ページはmdを書かない
  if (mode === 'mock') {   // GBL模擬戦の設定(じぶんのパーティは端末内保存なのでURLには入れない)
    if (MK.ai !== 'normal') qp.gai = MK.ai;   // 既定(NORMAL)以外のときだけ書く
    if (MK.foeAuto) qp.gfa = 1;    // あいてのわざオート(何が飛んでくるか分からない)
    if (!RB.step) qp.rbs = 0;      // 見かた(結果だけ)。ロケット団の模擬戦と同じパラメータ
    // あいてのポケモンはURLに書く(じぶんのパーティは端末内保存なので入れない・見せ合いも同じ流儀)
    const enc = a => a.filter(Boolean).map(m =>
      [m.key, m.shadow ? 1 : '', m.fast || '', m.c1 || '', m.c2 || ''].join('~')).join(',');
    if (SD.on) {   // 見せ合いルール: あいての6匹
      qp.sd = 1;
      const t6 = enc(SD.foe);
      if (t6) qp.sdf = t6;
    } else {
      const t = enc(GBT);
      if (t) qp.gt = t;
    }
    // 決断で選んだ内容(rb=)は普段のURLには書かない(リロードで復元されて場面が素通りするため)。
    // 共有はコピーボタンを押した時だけ付ける(ロケット団の模擬戦と同じ扱い)
  }
  if (mode === 'counter' && cnTop !== 50) qp.cn = cnTop;   // 対策さがしで探す範囲(既定50・100/all)
  if (metaBluff && ['multi', 'counter', 'party'].includes(mode)) qp.bf = 1;   // 環境リスト側のブラフ(既定はしない)
  if (SIMOPT.buffMode !== 'none') qp.pb = SIMOPT.buffMode;   // 確率わざの扱い
  if (mode === 'rocket') {   // ロケット団戦の設定
    qp.rk = RK.kind; qp.rs = RK.stall; qp.re = RK.enter;
    const w = rkWho();   // リーダー・サカキの手持ち(だれと・何匹目に誰を選んでいるか)
    if (w) { qp.rw = w.id; qp.rl = rkSel(w).join(''); }
    if (RK.team) {   // 模擬戦(自分のパーティは端末内に保存しているのでURLには入れない)
      qp.rt = 1;
      if (RK.leadSwap) qp.rls = 1;   // 開幕交代
      if (!RB.step) qp.rbs = 0;   // 見かた(結果だけ)
      // 決断で選んだ内容(rb=)は普段のURLには書かない。書くとリロードで復元されて
      // 「答えた場面が聞かれずに素通りする」ため。共有はコピーボタンを押した時だけ付ける
      const t = [0, 1, 2].filter(i => RKT[i]).map(i => [RKT[i].key, RKT[i].fast || '', RKT[i].c1 || ''].join('~'));
      if (t.length) qp.rp = t.join(',');
    }
  }
  history.replaceState(null, '', '?' + new URLSearchParams(qp).toString());
}

// ---- タイムライン(ダイジェスト/全ターン切替) ----
let lastRes = null, tlMode = 'all';
// タイムラインの表を作る(1対1シミュで使う)
function timelineTable(res, tlMode) {
  // HPの残り割合で色分け: 緑(50%以上)・黄(20〜50%未満)・赤(20%未満)
  const hpCls = (i, hp) => {
    const pct = hp / res.final[i].hpMax;
    return hp === 0 || pct < 0.2 ? 'hpr' : pct < 0.5 ? 'hpy' : 'hpg';
  };
  // 能力変化はデータから向きを判定し、太い矢印(⬆⬇)で表示
  // 1段階ちょうど以外(2段階や「期待値」設定の端数)は矢印のうしろに段階数を添える
  const stg = d => {
    const a = Math.abs(d);
    return a === 1 ? '' : String(Math.round(a * 100) / 100);
  };
  const buffTxt = e => {
    if (!e.buff) return '';
    const dA = e.buff.to[0] - e.buff.from[0], dD = e.buff.to[1] - e.buff.from[1];
    const pre = e.buff.target === 'opponent' ? '相手' : '';
    let t = '';
    if (dA) t += pre + '攻' + (dA > 0 ? '⬆' : '⬇') + stg(dA);
    if (dD) t += (t ? ' ' : '') + pre + '防' + (dD > 0 ? '⬆' : '⬇') + stg(dD);
    return t ? ` <span class="${dA + dD >= 0 ? 'buffup' : 'buffdown'}">${t}</span>` : '';
  };
  // CCT等でゲージが足りているのに余分に打ったノーマルアタックへ(+n)を付与
  res.rows.forEach(row => { row._extra = [null, null]; });
  for (let i = 0; i < 2; i++) {
    let extra = 0;
    for (let idx = 0; idx < res.rows.length; idx++) {
      const e = res.rows[idx].ev[i];
      if (!e) continue;
      if (e.full !== undefined) { extra = 0; continue; }   // SPアタックでリセット
      const prevEn = idx > 0 ? res.rows[idx - 1].state[i].en : 0;
      let cost = null;
      for (let j = idx + 1; j < res.rows.length; j++) {
        const ev2 = res.rows[j].ev[i];
        if (ev2 && ev2.full !== undefined) { cost = MOVE_COST[ev2.move] || null; break; }
      }
      if (cost != null && prevEn >= cost) { extra++; res.rows[idx]._extra[i] = '+' + extra; }
      else extra = 0;
    }
  }
  // わざの発動は1発ずつ枠(フレーム)に入れて見分けやすくする
  const cellEv = (row, i) => {
    const e = row.ev[i], opp = row.ev[1 - i];
    let h = '';
    // ロケット団戦の硬直(この側は動けないターン)
    if (!e && row.stalled && row.stalled[i]) h = '<span class="evbox stallbox">硬直</span>';
    if (e) {
      let t = mvChip(e.move);
      if (e.shielded) t += ' -1';
      else if (e.full) t += ` <b>-${e.dmg}</b>`;
      else t += ` -${e.dmg}`;
      if (row._extra && row._extra[i]) t += ` <span class="extra">(${row._extra[i]})</span>`;
      t += buffTxt(e);
      h = `<span class="evbox">${t}</span>`;
      // ウッウ: 獲物を咥えた／吐き出した(吐き出しの能力ダウンは撃った側が受ける)
      if (e.gulpOn) h += ` <span class="evbox gulp">${GULP_MK[e.gulpOn]}${GULP_JA[e.gulpOn]}のすがた</span>`;
      if (e.gulp) h += ` <span class="evbox gulp">${GULP_MK[e.gulp.form]}${GULP_JA[e.gulp.form]}：反撃${
        e.gulp.dmg ? ` <b>-${e.gulp.dmg}</b>` : ''}${buffTxt({ buff: { ...e.gulp.buff, target: 'self' } })}</span>`;
    }
    // シールドは「使った側」に表示する
    if (opp && opp.shielded) h += (h ? ' ' : '') + '<span class="evbox shield">🛡シールド</span>';
    // ミミッキュのばけのかわ発動も「防いだ側」に表示する
    if (opp && opp.disguised) h += (h ? ' ' : '') + '<span class="evbox shield">👻ばけのかわ 防⬇</span>';
    return h;
  };
  // SPアタックを打った行のENはピンクで「ゲージを消費した」ことを示す
  const enCls = (row, i) => (row.ev[i] && row.ev[i].full !== undefined) ? ' class="ensp"' : '';
  // SPアタックが番号行に入る場合(番号行が空くケース)もハイライトする
  const spRow = row => row.tn === '-' ||
    (row.ev[0] && row.ev[0].full !== undefined) || (row.ev[1] && row.ev[1].full !== undefined);
  const rowHtml = (row, prev) => {
    // 全ターン表示では、前の行と同じ数字は省略して変化だけを見せる
    const num = (v, pv) => (prev && v === pv) ? '' : v;
    const p = prev ? prev.state : null;
    return `<tr${spRow(row) ? ' class="charged"' : ''}>
      <td class="ev">${cellEv(row, 0)}</td>
      <td class="${hpCls(0, row.state[0].hp)}${row.state[0].hp === 0 ? ' ko' : ''}">${num(row.state[0].hp, p && p[0].hp)}</td><td${enCls(row, 0)}>${num(row.state[0].en, p && p[0].en)}</td>
      <td class="tn">${row.tn}</td>
      <td${enCls(row, 1)}>${num(row.state[1].en, p && p[1].en)}</td><td class="${hpCls(1, row.state[1].hp)}${row.state[1].hp === 0 ? ' ko' : ''}">${num(row.state[1].hp, p && p[1].hp)}</td>
      <td class="ev r">${cellEv(row, 1)}</td>
    </tr>`;
  };
  // ダイジェスト: ゲージ技・シールド・バフ・決着の行だけを残し、間は1行にたたむ
  const isKey = (row, idx) => row.tn === '-' || idx === res.rows.length - 1 ||
    (row.ev[0] && (row.ev[0].full || row.ev[0].buff)) || (row.ev[1] && (row.ev[1].full || row.ev[1].buff));
  let body = '';
  if (tlMode === 'digest') {
    let hidden = [];
    const flush = () => {
      if (!hidden.length) return;
      const a = hidden[0].tn, b = hidden[hidden.length - 1].tn;
      // ロケット団戦: たたんだ中に相手の硬直が含まれていたらターン数を添える
      const st = hidden.filter(r => r.stalled && r.stalled[1]).length;
      body += `<tr class="gap"><td colspan="7">… ノーマルアタックの応酬 ${hidden.length}ターン（TN${a}${a === b ? '' : '〜' + b}）` +
        `${st ? `<span class="stallbox">うち あいての硬直 ${st}ターン</span>` : ''}…</td></tr>`;
      hidden = [];
    };
    res.rows.forEach((row, idx) => {
      if (isKey(row, idx)) { flush(); body += rowHtml(row); }
      else hidden.push(row);
    });
    flush();
  } else {
    // 全ターン: わざ1発を「所要ターン分の高さの枠」で表示(あわ=3ターンなら3行分の枠)
    const n = res.rows.length;
    const blocks = [[], []];
    for (let i = 0; i < 2; i++) {
      let start = 0, turnStart = 0;
      res.rows.forEach((row, idx) => {
        if (row.tn !== '-') turnStart = idx;   // この行が属するターンの先頭行
        if (!row.ev[i]) return;
        // SPアタックの枠は「発動したターンの先頭行〜そのターンの最終行(次の番号行の直前)」。
        // それより前の待ちは行ごとの空セルにして罫線を通常どおり区切る
        const isSp = row.ev[i].full !== undefined;
        // ノーマルアタックは番号ターンでしか開始できない。直前に相手のSP解決行(tn='-')があると
        // 枠がその行から始まって「SPと同じタイミングで打ち始めた」ように見えてしまうので、
        // 先頭の'-'行は待ちセルに逃がす(例: 2ターンわざがT10に発生→相手SP解決('-')→次の1発の開始はT11から。
        // 差し込みで'-'行に完了したわざは、開始した番号ターンから枠が始まる=このスキップで正しい位置になる)
        let s;
        if (isSp) s = Math.max(start, turnStart);
        else { s = start; while (s < idx && res.rows[s].tn === '-') s++; }
        for (let k = start; k < s; k++) blocks[i].push({ start: k, end: k, ev: null, idle: true });
        let e = idx;
        if (isSp) while (e + 1 < n && res.rows[e + 1].tn === '-') e++;
        blocks[i].push({ start: s, end: e, evRow: idx, ev: row.ev[i] });
        start = e + 1;
      });
      if (start < n) {   // 打ちかけで終了した分(こちらも先頭の'-'行は待ちセルへ)
        let s = start;
        while (s < n && res.rows[s].tn === '-') s++;
        for (let k = start; k < s; k++) blocks[i].push({ start: k, end: k, ev: null, idle: true });
        if (s < n) blocks[i].push({ start: s, end: n - 1, ev: null });
      }
    }
    const shieldRows = [[], []];   // その側がシールドを使った行
    const disguiseRows = [[], []];   // その側のばけのかわが発動した行
    const mnRows = [[], []];   // その側のメテノがコアになった行(ターンの終わり)
    res.rows.forEach((row, idx) => {
      for (let i = 0; i < 2; i++) {
        if (row.ev[i] && row.ev[i].shielded) shieldRows[1 - i].push(idx);
        if (row.ev[i] && row.ev[i].disguised) disguiseRows[1 - i].push(idx);
        if (row.mnTo && row.mnTo[i]) mnRows[i].push(idx);
      }
    });
    const blockTd = (i, idx) => {
      const b = blocks[i].find(x => x.start === idx);
      if (!b) return '';
      const shs = shieldRows[i].filter(r => r >= b.start && r <= b.end);
      const dgs = disguiseRows[i].filter(r => r >= b.start && r <= b.end);
      const mns = mnRows[i].filter(r => r >= b.start && r <= b.end);
      let moveHtml = '';
      if (b.ev) {
        moveHtml = mvChip(b.ev.move);
        if (b.ev.shielded) moveHtml += ' -1';
        else if (b.ev.full) moveHtml += ` <b>-${b.ev.dmg}</b>`;
        else moveHtml += ` -${b.ev.dmg}`;
        const ex = res.rows[b.evRow]._extra && res.rows[b.evRow]._extra[i];
        if (ex) moveHtml += ` <span class="extra">(${ex})</span>`;
        moveHtml += buffTxt(b.ev);
        // ウッウ: 獲物を咥えた／吐き出した(吐き出しの能力ダウンは撃った側が受けるので「相手」は付けない)
        if (b.ev.gulpOn) moveHtml += ` <span class="gulpbox">${GULP_MK[b.ev.gulpOn]}${GULP_JA[b.ev.gulpOn]}のすがた</span>`;
        if (b.ev.gulp) moveHtml += ` <span class="gulpbox">${GULP_MK[b.ev.gulp.form]}${GULP_JA[b.ev.gulp.form]}を吐き出し${
          b.ev.gulp.dmg ? ` <b>-${b.ev.gulp.dmg}</b>` : ''}${buffTxt({ buff: { ...b.ev.gulp.buff, target: 'self' } })}</span>`;
      }
      // ロケット団戦の硬直(この側が動けないターン)は、わざの入っていない枠に「硬直」と出す
      let stn = 0;
      for (let k = b.start; k <= b.end; k++) if (res.rows[k].stalled && res.rows[k].stalled[i]) stn++;
      const stallHtml = stn ? `<span class="stallbox">硬直${stn === b.end - b.start + 1 ? '' : stn}</span>` : '';
      if (!b.ev) moveHtml = stn === b.end - b.start + 1 ? stallHtml : (b.idle ? stallHtml : '…' + stallHtml);
      else if (stn) moveHtml = stallHtml + '<br>' + moveHtml;   // 硬直が明けてから出したわざ
      // 待ちの空セルは枠なし・通常の罫線で1行ずつ区切る(シールド類は防いだSPと同じ段に出る)
      if (b.idle) return `<td class="ev ${i ? 'r' : 'l'}">${shs.length ? '<span class="shield">🛡シールド</span>' : ''}${dgs.length ? '<span class="shield">👻ばけのかわ 防⬇</span>' : ''}${moveHtml}${mns.length ? ' ' + MN_CHIP : ''}</td>`;
      // 時系列順に上から並べる: シールド類は防いだSPアタックの段、わざ名はダメージ発生の段
      const er = b.evRow != null ? b.evRow : b.end;
      const items = shs.map(r => ({ row: r, h: '<span class="shield">🛡シールド</span>' }));
      dgs.forEach(r => items.push({ row: r, h: '<span class="shield">👻ばけのかわ 防⬇</span>' }));
      items.push({ row: er + 0.5, h: moveHtml });
      mns.forEach(r => items.push({ row: r + 0.7, h: ' ' + MN_CHIP }));
      items.sort((a, b2) => a.row - b2.row);
      const inner = items.map(x => x.h).join('');
      // わざ名は発動行の位置(枠の上端/下端)へ寄せる(シールド併記時は行順の積み上げで表現)
      let align = '';
      if (!shs.length && !dgs.length && b.end > b.start) {
        if (er === b.start) align = ' vtop';
        else if (er === b.end) align = ' vbottom';
      }
      const cls = 'mvblock ' + (i ? 'r' : 'l')
        + (b.ev && b.ev.full !== undefined ? ' spblock' : '')
        + (b.ev ? '' : ' pendingblock')
        + align;
      return `<td class="${cls}" rowspan="${b.end - b.start + 1}">${inner}</td>`;
    };
    body = res.rows.map((row, idx) => {
      const prev = res.rows[idx - 1];
      const num = (v, pv) => (prev && v === pv) ? '' : v;
      const p = prev ? prev.state : null;
      return `<tr${spRow(row) ? ' class="charged"' : ''}>
        ${blockTd(0, idx)}
        <td class="${hpCls(0, row.state[0].hp)}${row.state[0].hp === 0 ? ' ko' : ''}">${num(row.state[0].hp, p && p[0].hp)}</td><td${enCls(row, 0)}>${num(row.state[0].en, p && p[0].en)}</td>
        <td class="tn">${row.tn}</td>
        <td${enCls(row, 1)}>${num(row.state[1].en, p && p[1].en)}</td><td class="${hpCls(1, row.state[1].hp)}${row.state[1].hp === 0 ? ' ko' : ''}">${num(row.state[1].hp, p && p[1].hp)}</td>
        ${blockTd(1, idx)}
      </tr>`;
    }).join('');
  }
  return `<div style="overflow-x:auto"><table class="tltbl">
    <tr><th style="text-align:left">${res.final[0].name}</th><th>HP</th><th>EN</th><th>TN</th><th>EN</th><th>HP</th><th style="text-align:right">${res.final[1].name}</th></tr>
    ${body}
  </table></div>`;
}
function renderTimeline() {
  const res = lastRes;
  if (!res) return;
  const tl = document.getElementById('tl');
  tl.style.display = 'block';
  tl.innerHTML = `<div class="tlhead"><h3>タイムライン<small>0.5秒=1ターン</small></h3>
    <div class="tlmode">
      <button aria-pressed="${tlMode === 'all'}" data-m="all">全ターン</button>
      <button aria-pressed="${tlMode === 'digest'}" data-m="digest">山場のみ</button>
    </div></div>` + timelineTable(res, tlMode);
  tl.querySelectorAll('.tlmode button').forEach(b => b.onclick = () => { tlMode = b.dataset.m; renderTimeline(); });
}

// オフラインでも起動できるようにService Workerを登録する
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}

document.getElementById('copyUrl').onclick = async () => {
  // 模擬戦は「選んだ手」も含めて共有する。リンクを開いた人にはその手順が再現される
  let url = location.href;
  if ((mode === 'rocket' && RK.team) || mode === 'mock') {
    const u = new URL(location.href);
    const ansStr = rbAnsToStr();
    if (ansStr) u.searchParams.set('rb', ansStr);
    // GBL模擬戦はバトルの乱数の種(あいてのブラフ率の癖)も載せる=開いた人にも同じ癖が再現される
    if (mode === 'mock') u.searchParams.set('rsd', RB.rseed);
    if (ansStr || mode === 'mock') url = u.toString();
  }
  // ⚠ クリップボードは**使えないことがある**(権限が無い・安全な接続でない・端末の設定)。
  // そのまま await すると例外で止まり、**ボタンを押しても何も起きない**ように見えるので、
  // 古い方式で入れ直し、それも駄目ならURLを画面に出して手でコピーできるようにする
  const btn = document.getElementById('copyUrl');
  const back = () => setTimeout(() => { btn.textContent = '結果のURLをコピー'; }, 1500);
  let ok = false;
  try { await navigator.clipboard.writeText(url); ok = true; } catch (e) {}
  if (!ok) try {
    const ta = document.createElement('textarea');
    ta.value = url; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';
    document.body.appendChild(ta);
    ta.select(); ta.setSelectionRange(0, url.length);
    ok = document.execCommand('copy');
    document.body.removeChild(ta);
  } catch (e) {}
  const box = document.getElementById('copyfall');
  if (ok) { if (box) box.style.display = 'none'; btn.textContent = 'コピーしました ✅'; back(); return; }
  btn.textContent = 'コピーできませんでした';
  back();
  if (box) {   // 下にURLを出して、長押し・ドラッグで手でコピーできるようにする
    box.style.display = 'block';
    box.innerHTML = '<div class="cfnote">自動コピーができませんでした。下のURLを選んでコピーしてください</div>' +
      '<input class="cfurl" type="text" readonly>';
    const inp = box.querySelector('.cfurl');
    inp.value = url;
    inp.onclick = () => { inp.select(); inp.setSelectionRange(0, url.length); };
    inp.focus(); inp.select();
  }
};

// ---- URLパラメータからの復元 ----
// ---- かんたん案内(初心者向けの入り口・2026-08-26) ----
// 質問に答えると、目的に合ったモードへ設定済みの状態で移動する「案内係」。
// 計算と画面は既存モードをそのまま使う(答えの二重管理をしない)。
// 開くのは常設の🔰ボタンだけ(2026-09-12から初回訪問でも自動では開かない)
const EASY_KEY = PAGE_ROCKET ? 'rkt_easy_seen' : 'gbl_easy_seen';
const easySeen = () => { try { return localStorage.getItem(EASY_KEY) === '1'; } catch (e) { return true; } };
const easyMark = () => { try { localStorage.setItem(EASY_KEY, '1'); } catch (e) {} };
const EASY = { step: null, who: null, act: null };

// GBLの目的4つ。search=検索ステップの質問文(選んだキーを go に渡す) / note=移動前に出す一言
const EASY_GBL = [
  { ic: '🆚', t: 'この相手に勝ちたい', d: '相手の名前を入れると、勝てるポケモンが強い順に出ます',
    search: 'あいてのポケモンの名前は？',
    go(key) { easyMode('counter'); pick(1, key); sideEl[1].querySelector('input').value = D.pokemon[key].n; tourStart('counter'); } },
  { ic: '🔍', t: '自分のポケモンで誰に勝てるか知りたい', d: '名前を入れると、環境上位50匹との勝ち負けが一覧で出ます',
    search: 'じぶんのポケモンの名前は？',
    go(key) { easyMode('multi'); pick(0, key); sideEl[0].querySelector('input').value = D.pokemon[key].n; tourStart('multi'); } },
  { ic: '🩺', t: 'パーティの弱点を調べたい', d: '3匹を入れると、3匹とも勝てない相手(穴)が分かります',
    note: 'パーティ診断を開きます。3つの枠にじぶんのポケモンを入れると、環境上位50匹への勝ち負けと、3匹とも勝てない相手(穴)が出ます。',
    go() { easyMode('party'); tourStart('party'); } },
  { ic: '▶', t: '実戦の練習がしたい', d: '3対3の対人戦を、SPアタック・シールド・交代を選びながら戦えます',
    note: '模擬戦を開きます。じぶん3匹とあいて3匹を入れて「▶ バトルスタート！」を押すと、決断の場面ごとに自分で選びながら戦えます。',
    // 見せ合いルール(6匹→3匹選出)が残っていると、案内文の「3匹ずつ入れて」と画面が食い違うので
    // 必ず「ふつう」に戻してから開く(見せ合いは慣れてから自分で選ぶもの・2026-09-05)
    go() { SD.on = false; saveSd(); easyMode('mock'); tourStart('mock'); } },
];
// ロケット団: 誰と戦うか → どうするか、の2段。適用は最後にまとめて行う
// (モードを先に切り替えてから手持ちを呼び出すと、rkPutAll がそのモードに合わせて枠を埋める)
const EASY_RK_WHO = [
  { v: 'grunt', ic: '😈', t: 'したっぱ', d: 'ムサシ・コジロウもこちら。あいてのポケモンはこの後で入れます' },
  { v: 'leader', w: 'sierra', ic: '👑', t: 'シエラ', d: 'リーダー。手持ちが自動で入ります' },
  { v: 'leader', w: 'cliff', ic: '👑', t: 'クリフ', d: 'リーダー。手持ちが自動で入ります' },
  { v: 'leader', w: 'arlo', ic: '👑', t: 'アルロ', d: 'リーダー。手持ちが自動で入ります' },
  { v: 'boss', ic: '💀', t: 'サカキ', d: 'ボス。手持ちが自動で入ります' },
];
const EASY_RK_ACT = [
  { v: 'rank', ic: '🗡', t: '誰で攻撃すればいいか見る', d: '勝てるポケモンが火力の高い順に出ます' },
  { v: 'team', ic: '▶', t: '3匹の通しをためす(模擬戦)', d: '手持ち3匹で最後まで戦えるかを試せます' },
];

function easyMode(m) {
  const b = document.querySelector(`#modes button[data-m="${m}"]`);
  if (b) b.click();
  window.scrollTo({ top: 0 });
}
function easyClose() {
  easyMark();
  const ov = document.getElementById('easyov');
  if (ov) ov.remove();
}
// ロケット団: 選んだ「誰と」を画面に適用する(既存ボタンのクリックで=処理を二重に持たない)
function easyRkApply() {
  const w = EASY_RK_WHO[EASY.who];
  const kb = document.querySelector(`#rkkind button[data-v="${w.v}"]`);
  if (kb) kb.click();
  if (w.w) { const wb = document.querySelector(`#rkwho button[data-w="${w.w}"]`); if (wb) wb.click(); }
  window.scrollTo({ top: 0 });
}
function easyOpen() {
  easyClose();   // 二重に開かない(開き直し)
  EASY.step = PAGE_ROCKET ? 'who' : 'goal'; EASY.who = null; EASY.act = null;
  const ov = document.createElement('div');
  ov.id = 'easyov'; ov.className = 'easyov';
  ov.innerHTML = '<div class="easywin" role="dialog"></div>';
  document.body.appendChild(ov);
  ov.addEventListener('click', e => { if (e.target === ov) easyClose(); });
  easyRender();
}
function easyRender() {
  const win = document.querySelector('#easyov .easywin');
  if (!win) return;
  const card = (o, i) => `<button class="easycard" data-i="${i}"><span class="ic">${o.ic}</span><span class="tx"><b>${o.t}</b><small>${o.d}</small></span></button>`;
  const head = `<div class="easyhd"><span>🔰</span><b>かんたん案内</b><button class="easyx" title="閉じる">✕</button></div>`;
  let body = '', q = '';
  if (EASY.step === 'goal') { q = '何をしたいですか？'; body = `<div class="easycards">${EASY_GBL.map(card).join('')}</div>`; }
  if (EASY.step === 'search') {
    const g = EASY_GBL[EASY.goal];
    q = g.search;
    body = `<div class="sugg"><input type="text" placeholder="ポケモン名(例: マリルリ)" autocomplete="off"><div class="sugg-list"></div></div>
      <button class="easyback">← もどる</button>`;
  }
  if (EASY.step === 'note') {
    const g = EASY_GBL[EASY.goal];
    body = `<div class="easynote">${g.note}</div><button class="easygo">開く</button><button class="easyback">← もどる</button>`;
  }
  if (EASY.step === 'who') { q = '誰と戦いますか？'; body = `<div class="easycards">${EASY_RK_WHO.map(card).join('')}</div>`; }
  if (EASY.step === 'act') { q = 'どうしますか？'; body = `<div class="easycards">${EASY_RK_ACT.map(card).join('')}</div><button class="easyback">← もどる</button>`; }
  if (EASY.step === 'gfoe') {
    q = 'あいてのポケモンの名前は？(画面に出ている名前)';
    body = `<div class="sugg"><input type="text" placeholder="ポケモン名" autocomplete="off"><div class="sugg-list"></div></div>
      <button class="easyback">← もどる</button>`;
  }
  if (EASY.step === 'rknote') {
    const grunt = EASY_RK_WHO[EASY.who].v === 'grunt';
    body = `<div class="easynote">模擬戦を開きます。じぶんの3枠に手持ちのポケモンを入れて${grunt ? '、あいての3枠に画面に出ているポケモンを入れて' : ''}「▶ バトルスタート！」を押すと、決断の場面ごとに自分で選びながら戦えます。</div>
      <button class="easygo">開く</button><button class="easyback">← もどる</button>`;
  }
  win.innerHTML = head + (q ? `<div class="easyq">${q}</div>` : '') + body;
  win.querySelector('.easyx').onclick = easyClose;
  const back = win.querySelector('.easyback');
  if (back) back.onclick = () => {
    EASY.step = PAGE_ROCKET ? (EASY.step === 'act' ? 'who' : 'act') : 'goal';
    easyRender();
  };
  // 選択肢カード
  win.querySelectorAll('.easycard').forEach(b => b.onclick = () => {
    const i = +b.dataset.i;
    if (EASY.step === 'goal') {
      EASY.goal = i;
      const g = EASY_GBL[i];
      if (g.search) { EASY.step = 'search'; easyRender(); easyFocus(); }
      else { EASY.step = 'note'; easyRender(); }
      return;
    }
    if (EASY.step === 'who') { EASY.who = i; EASY.step = 'act'; easyRender(); return; }
    if (EASY.step === 'act') {
      EASY.act = EASY_RK_ACT[i].v;
      if (EASY.act === 'rank') {
        const mb = document.querySelector('#rkmode button[data-v="0"]');
        if (mb) mb.click();
        easyRkApply();
        if (EASY_RK_WHO[EASY.who].v === 'grunt') { EASY.step = 'gfoe'; easyRender(); easyFocus(); }
        else { easyClose(); tourStart('rkrank'); }
      } else {
        EASY.step = 'rknote'; easyRender();
      }
    }
  });
  // 「開く」(説明を読んでから移動するステップ)
  const go = win.querySelector('.easygo');
  if (go) go.onclick = () => {
    if (EASY.step === 'note') EASY_GBL[EASY.goal].go();
    else {   // rknote: 模擬戦へ切り替えてから手持ちを適用する
      const mb = document.querySelector('#rkmode button[data-v="1"]');
      if (mb) mb.click();
      easyRkApply();
      easyClose(); tourStart('rkteam'); return;
    }
    easyClose();
  };
  // 検索ステップ(GBLのあいて/じぶん・ロケット団のしたっぱのあいて)
  const inp = win.querySelector('.sugg input'), list = win.querySelector('.sugg-list');
  if (inp) {
    const filt = EASY.step === 'gfoe' ? (k => rkFoeOk(1, k)) : null;
    inp.addEventListener('compositionend', () => {
      const v = toKata(inp.value);
      if (v !== inp.value) inp.value = v;
      inp.dispatchEvent(new Event('input'));
    });
    inp.addEventListener('input', e => {
      if (!e.isComposing) {
        const v = toKata(inp.value);
        if (v !== inp.value) inp.value = v;
      }
      const qq = toKata(inp.value.trim());
      if (!qq) { list.style.display = 'none'; return; }
      const hits = searchPk(qq, filt);
      if (!hits.length) { list.style.display = 'none'; return; }
      list.innerHTML = hits.map(k => suggRow(k, ngOf(k))).join('');
      list.style.display = 'block';
      list.querySelectorAll('div[data-k]').forEach(d => d.onclick = () => {
        const key = d.dataset.k;
        if (EASY.step === 'gfoe') { pick(1, key); sideEl[1].querySelector('input').value = D.pokemon[key].n; easyClose(); tourStart('rkrank'); return; }
        EASY_GBL[EASY.goal].go(key);
        easyClose();
      });
    });
  }
}
function easyFocus() {
  const inp = document.querySelector('#easyov .sugg input');
  if (inp) inp.focus();
}

// ---- ふきだしツアー(かんたん案内の続き・2026-08-26タダシさん指示) ----
// 案内で移動した先で放置しないための「次に何を見るか」の目線誘導。
// 対象を水色に光らせて、そばにふきだしを1つずつ出す。✕でいつでも抜けられる。
// 対象が無い/隠れているステップは自動で飛ばす(一覧の表は40ms区切りの非同期描画なのでリトライで待つ)
const TOUR = { steps: null, i: 0, retry: 0 };
// 最後は必ず📖説明モードへの誘導(案内が終わったあとも自力で調べられる出口)
const TOUR_LAST = { sel: '#themesw .explainsw',
  tx: 'わからない言葉や数字が出てきたら、この📖をONにして<b>長押し</b>すると説明が出ます' };
const TOUR_DEFS = {
  // 対策さがし: リーグ → あいて → 範囲 → 表の見方 → 絞り込み → 行タップ
  counter: [
    { sel: '#leagues',
      tx: 'まず<b>リーグ</b>を選びます。ここを変えると、探す候補も相手の強さも、そのリーグの前提で計算し直します' },
    { sel: '#sideR .sugg, #sideR',
      tx: '<b>あいて</b>はここで変えられます。名前を打つと候補が出るので、調べたい相手を選び直せます' },
    { sel: '#counter .mtrange, #counter',
      tx: '探す<b>範囲</b>です。はじめは環境上位50匹から。<b>「全ポケモン」</b>にすると、あまり使われていないポケモンからも対策が見つかります' },
    { sel: '#counter .mttbl, #counter',
      tx: 'ここに<b>勝てるポケモンが強い順</b>に並びます。<b>🛡0-0／1-1／2-2</b>は、おたがいのシールドの枚数ごとの勝ち負けです（3つとも勝てるなら安心して出せます）' },
    { sel: '#counter .mtfilter, #counter .mtctl, #counter',
      tx: '<b>表示</b>で「<b>勝ちあり</b>」（🛡0-0／1-1／2-2のどれかで勝てる）や「<b>全勝</b>」（3通りとも勝てる）だけに絞れます。<b>並び</b>も変えられるので、手持ちにいるポケモンを探すときにも便利です' },
    { sel: '#counter .mttbl, #counter',
      tx: '行を<b>タップ</b>すると、その対面がターンごとにどう進むかが開きます。使うポケモンを決めたら、そのまま1対1シミュで詰められます' },
  ],
  // 環境一覧: リーグ → わざ → SP2本目 → 個体値 → 表 → 環境勝率 → マスをタップ
  multi: [
    { sel: '#leagues',
      tx: 'まず<b>リーグ</b>を選びます。ここを変えると、あいての顔ぶれ（環境上位50匹）も入れかわります' },
    { sel: '#sideL .selFast, #sideL',
      tx: '次にじぶんの<b>ノーマルアタック</b>と<b>SPアタック</b>を選びます。<b>選ぶまで結果は出ません</b>（実際に使う構成のまま計算するためです）' },
    { sel: '#sideL .c2row, #sideL',
      tx: 'わざ開放でSPアタックを2本持っているなら、<b>2本目</b>もここで選べます。相手に合わせて撃ち分けるので、勝てる相手が増えることがあります' },
    { sel: '#sideL .ivmode, #sideL',
      tx: 'はじめは<b>理想の個体値</b>で計算します。手持ちの個体で見たいときは<b>ﾏﾆｭｱﾙ</b>にして、個体値とPLを入れます' },
    { sel: '#multi .mttbl, #multi',
      tx: 'ここに<b>環境上位50匹</b>（よく使われている順）との勝ち負けが出ます。<b>🛡0-0／1-1／2-2</b>は、おたがいのシールドの枚数ごとの結果です' },
    { sel: '#multi .mtscore, #multi',
      tx: '<b>環境勝率</b>＝この50匹に勝てる割合です（よく当たる相手ほど重く数えます）。<b>50%で環境と互角</b>。文字色が 水色→黄→赤→<b>金</b>と変わるほど活躍できます' },
    { sel: '#multi .mttbl, #multi',
      tx: 'マスを<b>タップ</b>すると、その対面がターンごとにどう進むかが開きます。一覧の勝敗と<b>かならず同じ結果</b>になります' },
  ],
  // パーティ診断: リーグ → 3枠 → わざ → シールド → 3枚のパネル → 入れ替え候補 → 表
  party: [
    { sel: '#leagues',
      tx: 'まず<b>リーグ</b>を選びます。ここを変えると、あいての顔ぶれ（環境上位50匹）も入れかわります' },
    { sel: '#party .pslots',
      tx: 'この<b>3つの枠</b>にパーティを入れると、下に診断の結果が出ます。★からは登録した個体も呼べます' },
    { sel: '#party .ptauto',
      tx: 'わざは自分で選べます。<b>「オート」</b>にすると、実戦の定番構成を自動でセットします' },
    { sel: '#party .ptsh, #party .pctl',
      tx: '<b>シールドの枚数</b>を切り替えると、その前提での勝ち負けに変わります。ボタンの「穴◯」は、<b>3匹とも勝てない相手</b>の数です' },
    { sel: '#party .ptcards, #party .pbody',
      tx: '結果は<b>3枚のパネル</b>（🎯穴チェック・📋診断・⚔️得意な場面）です。<b>バッジをタップすると開きます</b>' },
    { sel: '#ptswap, #party .pbody',
      tx: '<b>🔧 入れ替え候補</b>を押すと、どの枠をどれに替えるといちばん良くなるかが出ます。<b>候補が出なくなるまで繰り返す</b>のがおすすめの使い方です' },
    { sel: '#party .mttbl, #party .pbody',
      tx: '表は相手1匹＝1行です。<b>マスをタップ</b>すると、その対面の詳しい流れが開きます' },
  ],
  // GBL模擬戦: 3枠 → あいてのわざ → 難易度 → スタート → バトル中 → あとから選び直す
  mock: [
    { sel: '#mock .rkteams',
      tx: '<b>じぶん3匹</b>と<b>あいて3匹</b>を入れます。じぶんの枠はパーティ診断と共通なので、診断したパーティをそのまま試せます' },
    { sel: '#mock .gfrand, #mock .gfhead',
      tx: 'あいてを選ぶのが手間なときは<b>🎲 おまかせ3匹</b>。環境上位から<b>たがいの穴を埋め合う3匹</b>を自動で組むので、強い相手と練習できて<b>編成の参考にもなります</b>。押すたびに顔ぶれが変わります' },
    { sel: '#mock .gfauto, #mock .gfhead',
      tx: 'あいてのわざを<b>「オート」</b>にすると、わざ欄が隠れて環境の定番構成で戦います。<b>何が飛んでくるか分からない実戦に近い練習</b>ができます' },
    { sel: '#mock .sdrulebar, #sdrule',
      tx: '<b>見せ合い</b>にすると、おたがい<b>6匹を見せ合ってから3匹と並び順を選ぶ</b>大会の形式になります。見えるのは<b>ポケモンの種類だけ</b>（わざは見えません）で、<b>相手が選んだ3匹は場に出てくるまで分かりません</b>' },
    { sel: '#sdwrap .sdpick',
      tx: 'あいての6匹を見て、じぶんの6匹から<b>3匹を押した順に選びます</b>（押した順が並び順）。あいても同時に選びますが、<b>どの3匹を選んだかはバトルが始まるまで分かりません</b>' },
    { sel: '#sdwrap .sdsug, #sdwrap .sdpick',
      tx: '迷ったら<b>🔧 こんな選び方もあります</b>。あいての6匹への相性で候補を出します。<b>正解ではありません</b>ので、好みで選んでください。押すとその3匹が並び順ごと入ります' },
    { sel: '#mock .gbaibar',
      tx: '<b>難易度に応じてあいての強さが変わります</b>。<b>EASY</b>＝やさしい入門向け／<b>NORMAL</b>＝実戦の基本戦術で戦う標準／<b>HARD</b>＝こちらの手の内を知り尽くした最強。希望の難易度に設定して挑戦してください。<b>見せ合いルールでは選出の賢さも変わります</b>（EASY＝上から3匹／NORMAL＝あなたの6匹を見て穴の少ない3匹／HARD＝あなたが選んだ3匹に強い3匹）' },
    { sel: '#mock .rbstart, #mock .gbbody, #mock',
      tx: 'そろったら<b>▶ バトルスタート！</b>。1ターン＝0.5秒で流れ、<b>SPアタック・シールド・交代の決断の場面で止まって選択肢が出ます</b>' },
    { sel: '#mock .gbbody, #mock',
      tx: 'バトル中は画面のいちばん下に<b>HP・SPゲージ・シールド・残り手持ち</b>がいつも見えています。<b>⏸</b>で止めて<b>⏭ コマ送り</b>で1ターンずつ進めたり、<b>⇄交代</b>もここからできます。途中でやめたいときは<b>✕ 終了</b>です' },
    { sel: '#mock .gbbody, #mock',
      tx: '決めた場面は<b>チップ</b>で残るので、タップすればそこから選び直せます。<b>🔎 オートバトル「最善」</b>を選んでから始めると、手本の手順を見られます' },
  ],
  // ロケット団 1対1(対策ランキング): あいて → 表 → 安定 → 絞り込み → 自分の個体 → 行タップ
  rkrank: [
    { sel: '#rkkind',
      tx: 'あいての種類です。<b>リーダー・サカキは手持ちが自動で入ります</b>。したっぱは下に出るタイプを押すと手持ちが入ります（「あいて」の欄に自分で入れることもできます）' },
    { sel: '#rkrank .rkrbody, #rkrank',
      tx: 'ここに<b>ノーマルアタックの火力が高い順</b>で対策が出ます。ロケット団戦は<b>いかに速く倒すか</b>がいちばん大事なので、SPアタックを撃たずに攻撃し切れるポケモンが上に来ます' },
    { sel: '#rkviewbtns',
      tx: '<b>「高火力＋安定」</b>にすると、あいてがどのわざを打ってきても先に倒されないポケモンだけに絞れます。⚠️が付いた行は、わざ次第で負ける組み合わせです' },
    { sel: '#rkfilt',
      tx: '<b>シャドウ</b>や<b>メガ・ゲンシ</b>を一覧に入れるかを切り替えられます' },
    { sel: '#rkmytab',
      tx: 'CPと個体値を入れると、<b>自分の個体の順位</b>が分かります。登録しておけば次からは1タップで呼べます' },
    { sel: '#rkrank .rkrbody, #rkrank',
      tx: '行を<b>タップ</b>すると、そのポケモンでの<b>シミュレート</b>に切り替わって、決着までの時間まで見られます' },
  ],
  // ロケット団 模擬戦: あいて → 3枠 → おすすめ → スタート → オートバトル
  rkteam: [
    { sel: '#rkkind',
      tx: 'あいての種類です。<b>リーダー・サカキは手持ち3匹が自動で入ります</b>' },
    { sel: '#rkteam .rkteams',
      tx: '<b>じぶんの3枠</b>に手持ちを入れます。上から順に出て、倒れたら次が出ます（シールドは3匹で2枚を分け合います）' },
    { sel: '#rksuggbar',
      tx: '<b>おすすめ</b>を押してから枠の入力欄をタップすると、<b>同じ順番のあいてに強いポケモンのトップ5</b>が出ます。誰を入れるか迷ったらここからどうぞ' },
    { sel: '#rkteam .rbstart, #rkteam .rkbody, #rkteam',
      tx: 'そろったら<b>▶ バトルスタート！</b>。<b>決断の場面で止まる</b>ので、選びながら最後まで戦えます' },
    { sel: '#rkteam .rkbody, #rkteam',
      tx: '<b>🔎 オートバトル（最速／安定）</b>を選んでから始めると、手本の手順を見られます。決めた場面のチップをタップすれば、そこから選び直せます' },
  ],
};
function tourEnd() {
  TOUR.steps = null;
  document.querySelectorAll('.gtip').forEach(e => e.remove());
  document.querySelectorAll('.gtip-hi').forEach(e => e.classList.remove('gtip-hi'));
}
function tourStart(name) {
  tourEnd();
  TOUR.steps = (TOUR_DEFS[name] || []).concat([TOUR_LAST]);
  TOUR.i = 0; TOUR.retry = 8;
  setTimeout(tourShow, 250);   // 移動先の描画(非同期)を少し待つ
}
function tourShow() {
  document.querySelectorAll('.gtip').forEach(e => e.remove());
  document.querySelectorAll('.gtip-hi').forEach(e => e.classList.remove('gtip-hi'));
  const st = TOUR.steps;
  if (!st || TOUR.i >= st.length) { tourEnd(); return; }
  const cur = st[TOUR.i];
  // セレクタは前から順に試す(例: 表があれば表・まだ無ければ入れ物)。
  // querySelector にカンマ区切りをそのまま渡すと文書の順で拾ってしまい、優先順位が効かない
  const el = cur.sel.split(',').map(x => document.querySelector(x.trim()))
    .find(e => e && e.offsetParent !== null);
  if (!el) {
    // まだ描画されていない可能性 → 少し待って再挑戦。それでも無ければこのステップは飛ばす
    if (--TOUR.retry > 0) { setTimeout(tourShow, 300); return; }
    TOUR.i++; TOUR.retry = 3; tourShow(); return;
  }
  TOUR.retry = 3;
  el.classList.add('gtip-hi');
  // 背の高い対象(表など)は中央合わせだと上端＝ふきだしの位置が画面外に出るので、上端を見える位置へ
  const tall = el.getBoundingClientRect().height > 260;
  el.scrollIntoView({ block: tall ? 'start' : 'center' });
  if (tall) window.scrollBy(0, -70);
  const r = el.getBoundingClientRect();
  const tip = document.createElement('div');
  const last = TOUR.i === st.length - 1;
  tip.className = 'gtip';
  tip.innerHTML = `<div class="tx">${cur.tx}</div>
    <div class="nav"><span class="n">${TOUR.i + 1}/${st.length}</span>
    ${TOUR.i ? '<button class="tprev" title="ひとつ前にもどる">◂ もどる</button>' : ''}
    <button class="tnext">${last ? 'おわり' : '次へ ▸'}</button>
    <button class="tskip" title="案内をとじる">✕</button></div>`;
  document.body.appendChild(tip);
  const w = Math.min(300, innerWidth - 28);
  tip.style.width = w + 'px';
  const left = Math.max(14, Math.min(innerWidth - w - 14, r.left + r.width / 2 - w / 2));
  // 背の高い対象は上端の少し下にふきだしを重ねる(下端はスクロールしないと見えないため)。矢印は消す
  tip.style.left = left + 'px';
  tip.style.top = ((tall ? r.top + 46 : r.bottom + 10) + scrollY) + 'px';
  if (tall) tip.classList.add('noarrow');
  else tip.style.setProperty('--ax', Math.max(14, Math.min(w - 28, r.left + r.width / 2 - left - 7)) + 'px');
  tip.querySelector('.tnext').onclick = () => { TOUR.i++; tourShow(); };
  const pv = tip.querySelector('.tprev');
  if (pv) pv.onclick = () => { TOUR.i--; TOUR.retry = 8; tourShow(); };
  tip.querySelector('.tskip').onclick = tourEnd;
}
// 画面の向き・幅が変わったら位置を測り直す。モードを自分で切り替えたら案内は役目を終える
window.addEventListener('resize', () => { if (TOUR.steps) tourShow(); });
document.addEventListener('click', e => {
  if (TOUR.steps && e.target.closest('#modes, #rkmode, #rkkind')) tourEnd();
}, true);

// ⚠ **起動の途中で1か所でも例外が出ると、その後の部品(ボタンの受け付け・描画)が全部止まり、
// 「画面は出ているのに全部のボタンが押せない」になる**(2026-09-12タダシさん報告で実際に起きた・原因は壊れた★登録リスト)。
// 起動の各段を bootStep で包み、どこかで失敗してもほかの段は続ける。失敗は画面の上に小さな帯で出す(原因をすぐ追えるように)。
// **新しく起動時の処理を足すときも、必ずどれかの bootStep の中に入れる**
function bootErr(name, e) {
  try { console.error('GBL起動: ' + name + ' で失敗', e); } catch (x) {}
  try {
    let bar = document.getElementById('booterr');
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'booterr';
      bar.style.cssText = 'margin:8px 0;padding:8px 12px;border:1px solid #ff6b6b;border-radius:10px;' +
        'background:rgba(255,80,80,.12);color:inherit;font-size:.78rem;line-height:1.6';
      (document.getElementById('app') || document.body).prepend(bar);
    }
    bar.textContent = '⚠ 一部の読み込みに失敗しました（' + name + '：' + ((e && e.message) || e) + '）。ほかの機能はそのまま使えます。';
  } catch (x) {}
}
const bootStep = (name, fn) => { try { fn(); } catch (e) { bootErr(name, e); } };

(function init() {
  bootStep('保存データの点検', () => {
  dropUnknownPk();      // データから消えたポケモンを指したまま残っていたら落とす
  dropUnknownMoves();   // 端末に無いわざを指したまま残っていたら落とす
  });
  const q = new URLSearchParams(location.search);
  bootStep('共有リンクの復元', () => {
  if (q.get('lg')) {
    cap = +q.get('lg');
    document.querySelectorAll('.lgbtn').forEach(b => b.setAttribute('aria-pressed', +b.dataset.cap === cap));
  }
  ['l', 'r'].forEach((k, i) => {
    const v = q.get(k);
    if (v && D.pokemon[v]) {
      S[i].key = v;
      sideEl[i].querySelector('input').value = D.pokemon[v].n;
      syncSmax(i);   // メガならスーパーマックスタブを表示
    }
  });
  ['sl', 'sr'].forEach((k, i) => {
    const v = q.get(k);
    if (v == null) return;
    const m = /^p([01]{5})(r?)$/.exec(v);
    if (m) {   // ﾏﾆｭｱﾙ(何発目のSPアタックを防ぐか)
      S[i].shieldMode = 'plan'; S[i].shields = 2;
      S[i].shieldSlots = [0, 1, 2, 3, 4].map(j => m[1][j] === '1');
      S[i].shieldRest = m[2] === 'r';
    } else { S[i].shieldMode = null; S[i].shields = Math.max(0, Math.min(2, +v || 0)); }
  });
  ['tl', 'tr'].forEach((k, i) => { if (['optimal', 'asap', 'sync', 'plan', 'never', 'stock'].includes(q.get(k))) {
    timingFromUrl = true;
    S[i].timing = q.get(k);
    resetSpPlan(i);   // 発ごとのSP設定も復元したタイミングに揃える(SPアタック2を選んだときの表示用)
  }});
  // 発ごとのSP設定(ﾏﾆｭｱﾙのときだけ書かれる)。**タイミングの復元より後**に読む
  // (resetSpPlan が全部そろえてしまうため)
  ['spl', 'spr'].forEach((k, i) => {
    const v = q.get(k);
    if (!v) return;
    const [ms, mvs] = v.split('~');
    const mode = x => ['opt', 'min', 'sync'].includes(x) ? x : (+x >= 1 && +x <= 9 ? +x : null);
    const move = x => ['auto', '1', '2'].includes(x) ? x : null;
    (ms || '').split('-').forEach((x, j) => {
      const t = mode(x);
      if (t == null) return;
      if (j < 5) S[i].spMode[j] = t; else if (j === 5) S[i].spModeRest = t;
    });
    (mvs || '').split('-').forEach((x, j) => {
      const t = move(x);
      if (!t) return;
      if (j < 5) S[i].spMv[j] = t; else if (j === 5) S[i].spMvRest = t;
    });
  });
  [0, 1].forEach(i => syncSideCtl(i));   // ボタンの点灯・小窓の開閉をまとめてそろえる
  if (q.get('cn') === '100') cnTop = 100;   // 対策さがしで探す範囲
  else if (q.get('cn') === 'all') cnTop = 'all';
  if (q.get('bf') === '1') { metaBluff = true; syncBluffNote(); }   // 環境リスト側のブラフ
  if (q.get('cup')) selectCup(q.get('cup'));   // 特殊カップの復元
  ['shl', 'shr'].forEach((k, i) => {   // シャドウ指定の復元
    if (q.get(k) && S[i].key) {
      S[i].shadow = true;
      sideEl[i].querySelector('.shadowtab').setAttribute('aria-pressed', true);
      sideEl[i].querySelector('input').value = 'シャドウ' + D.pokemon[S[i].key].n;
    }
  });
  ['mll', 'mlr'].forEach((k, i) => {   // スーパーマックスレベルの復元
    const v = +q.get(k);
    if ((v === 52 || v === 53) && S[i].key) { S[i].maxLv = v; syncSmax(i); }
  });
  ['mgl', 'mgr'].forEach((k, i) => {   // メガLv(＋わざの威力倍率)の復元
    const v = +q.get(k);
    if (MEGA_MULT[v] && S[i].key) { S[i].megaLv = v; syncSmax(i); }
  });
  ['sql', 'sqr'].forEach((k, i) => {   // SPの出来(威力の倍率)の復元
    const v = +q.get(k);
    if (SPQ_TIERS.some(t => Math.abs(t.pw - v) < 1e-6)) { S[i].spq = v; syncSideCtl(i); }
  });
  ['il', 'ir'].forEach((k, i) => {   // マニュアル個体値(攻.防.HP.PL)の復元
    const v = q.get(k); if (!v) return;
    const p = v.split('.').map(Number);
    if (p.length < 4 || p.some(n => isNaN(n))) return;
    S[i].ivMode = 'manual';
    S[i].mIvs = [p[0], p[1], p[2]];
    S[i].mLevel = plOfBattle(p.length > 4 ? p[3] + p[4] / 10 : p[3]);   // PL45.5は「45.5」の2要素に割れて届く。古いリンクのPL52以上はGBLでは51に
    const el = sideEl[i];
    el.querySelectorAll('.ivmode button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === 'manual'));
    el.querySelector('.custIv').style.display = 'block';
    el.querySelector('.ivA').value = p[0]; el.querySelector('.ivD').value = p[1];
    el.querySelector('.ivH').value = p[2]; el.querySelector('.ivL').value = S[i].mLevel;
  });
  ['mvl', 'mvr'].forEach((k, i) => {   // わざ構成の復元(「!」付き=手動選択 / なし=自動選出の確定値)
    const v = q.get(k); if (!v || !S[i].key) return;
    const [f, c, c2] = v.split('~');
    const put = (val, fld) => {
      if (!val) return;
      const man = val[0] === '!';
      const id = man ? val.slice(1) : val;
      if (!D.moves[id]) return;
      if (man) S[i][fld] = id; else S[i].pin[fld] = id;
    };
    put(f, 'fast'); put(c, 'c1');
    if (c2 && D.moves[c2]) S[i].c2 = c2;
  });
  // 共有リンクにわざが無い側は既定のわざを入れる(mvDef)。対策さがし・ロケット団のあいては applyMode で外す
  [0, 1].forEach(i => { if (S[i].key && !S[i].fast && !S[i].c1 && !S[i].c2 && !S[i].pin.fast && !S[i].pin.c1) applyDefaultMoves(i, true); });
  ['bfl', 'bfr'].forEach((k, i) => {   // ブラフ設定の復元(既定は「しない」。旧リンクの bfl=0 は既定と同じ)
    if (q.get(k) === '1') {
      S[i].bluff = true;
      sideEl[i].querySelectorAll('.bluff button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === '1'));
    }
  });
  ['cyl', 'cyr'].forEach((k, i) => {   // 連戦(開始HP%.開始ゲージ)の復元
    const v = q.get(k); if (!v) return;
    const p = v.split('.').map(Number);
    if (p.some(n => isNaN(n))) return;
    S[i].carry = true;
    S[i].cHp = Math.min(100, Math.max(1, p[0] || 100));
    S[i].cEn = Math.min(100, Math.max(0, p[1] || 0));
    const el = sideEl[i];
    el.querySelectorAll('.carry button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === 'on'));
    el.querySelector('.custCarry').style.display = 'block';
    el.querySelector('.cHp').value = S[i].cHp;
    el.querySelector('.cEn').value = S[i].cEn;
    el.querySelectorAll('.cpre button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.hp === S[i].cHp));
  });
  if (['avg', 'always'].includes(q.get('pb'))) {   // 確率で能力が上下するわざの扱いの復元
    SIMOPT.buffMode = q.get('pb');
    document.querySelectorAll('#prob button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === SIMOPT.buffMode));
    syncProbNote();
  }
  if (['grunt', 'leader', 'boss'].includes(q.get('rk'))) RK.kind = q.get('rk');   // ロケット団戦の設定の復元
  if (q.get('rs') != null && !isNaN(+q.get('rs'))) RK.stall = Math.max(0, Math.min(16, +q.get('rs')));
  if (RK_ENTER[q.get('re')]) RK.enter = q.get('re');
  // 模擬戦の復元(rt=2 は「3匹連戦」と別画面だったころの古いリンク。同じ画面に読み替える)
  if (q.get('rt') === '1' || q.get('rt') === '2') setPlay('build');
  if (q.get('rbs') === '0') RB.step = false;   // 見かた(結果だけ)の復元(rbs=1は旧リンク・既定と同じ)
  if (q.get('rls') === '1') RK.leadSwap = true;   // 開幕交代の復元
  if (q.get('rb')) rbAnsFromStr(q.get('rb'));   // 決断で選んだ内容の復元
  // バトルの乱数の種(あいてのブラフ率の癖)の復元。最初のバトルだけ守る(仕切り直したら引き直す)
  if (q.get('rsd') != null && !isNaN(+q.get('rsd'))) { RB.rseed = +q.get('rsd'); RB.rseedLock = true; }
  if (q.get('rw') && rkWhoList().some(w => w.id === q.get('rw'))) {   // 手持ち(だれと・選んだ並び)の復元
    RK.who = q.get('rw');
    const w = rkWho(), sel = (q.get('rl') || '').split('').map(Number);
    if (w) RK.sel[w.id] = w.slots.map((c, s) => (sel[s] >= 0 && sel[s] < c.length ? sel[s] : 0));
  }
  if (q.get('rp')) q.get('rp').split(',').slice(0, 3).forEach((s, i) => {
    const [key, fast, c1] = s.split('~');
    if (D.pokemon[key]) RKT[i] = { key, fast: fast || null, c1: c1 || null };
  });
  // GBL模擬戦の復元(あいての3枠・あいて難易度・開幕交代)。
  // 旧リンクの gai=basic〜pro は難易度へ読み替える(GB_AI_OLD)
  if (q.get('gai')) {
    const gv = GB_AI_OLD[q.get('gai')] || q.get('gai');
    if (GB_AI[gv]) MK.ai = gv;
  }
  if (q.get('gfa') === '1') MK.foeAuto = true;
  // あいての枠の復元(3枠の gt= と、見せ合いの sdf= は同じ形式)
  const decFoe = (str, n) => (str || '').split(',').slice(0, n).map(t => {
    const [key, sh, fast, c1, c2] = t.split('~');
    if (!D.pokemon[key]) return null;
    const d = mockDefaultMoves(key, sh === '1');   // 欠けたわざは既定(確定値/効率)で埋める
    return { key, shadow: sh === '1', ivMode: 'auto', maxLv: 51,
      fast: D.moves[fast] ? fast : d.fast, c1: D.moves[c1] ? c1 : d.c1,
      c2: D.moves[c2] ? c2 : (c2 === '' ? '' : d.c2) };
  });
  if (q.get('gt')) decFoe(q.get('gt'), 3).forEach((m, i) => { if (m) GBT[i] = m; });
  if (q.get('sd') === '1') SD.on = true;
  if (q.get('sdf')) {
    const a = decFoe(q.get('sdf'), 6);
    for (let i = 0; i < 6; i++) SD.foe[i] = a[i] || null;
    SD.foeSig = null;
    saveSd();
  }
  });
  bootStep('モード', () => {
  if (PAGE_ROCKET || PAGE_BLOG) {   // モード固定ページ(md= は見ない)
    applyMode();
  } else if (['multi', 'counter', 'party', 'mock'].includes(q.get('md'))) {   // モードの復元(md=rocket/blog は別ページへ転送済み)
    mode = q.get('md');
    document.querySelectorAll('#modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === mode));
    applyMode();
  }
  });
  // ---- 画面の下に浮かぶ「▶ バトルスタート！」(2026-09-25タダシさん選択・案B) ----
  // パーティを入れ終えても、本物のスタートボタンまで画面約2枚ぶん下へスクロールが要ったため。
  // じぶんとあいての枠がそろい(見せ合いは3匹の選出まで済み)、本物のボタンが画面の外にあるときだけ出す。
  // 押すと本物のボタンを押したのと同じ。画面は勝手に動かさない。入力中(キーボードが出ている)・バトル中は出さない
  bootStep('浮かぶスタートボタン', () => {
    const dock = document.createElement('button');
    dock.type = 'button'; dock.className = 'startdock'; dock.hidden = true;
    dock.innerHTML = '▶ バトルスタート！';
    dock.title = '下にある「バトルスタート！」と同じです（押すとそのまま始まります）';
    document.body.appendChild(dock);
    const realBtn = () => [...document.querySelectorAll('.rbstart')].find(b => b.offsetParent && !b.closest('.bfull'));
    const full = () => SD.on && mode === 'mock' ? true
      : PAGE_ROCKET || mode === 'rocket' ? PT.every(Boolean) && RKT.every(Boolean)
      : PT.every(Boolean) && GBT.every(Boolean);
    let raf = 0;
    const sync = () => {
      raf = 0;
      const b = realBtn(), ae = document.activeElement;
      const typing = ae && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName);
      let show = false;
      if (b && !typing && !document.querySelector('.bfull') && full()) {
        const r = b.getBoundingClientRect();
        show = r.top > innerHeight - 10 || r.bottom < 0;   // 本物のボタンが見えているあいだは出さない
      }
      if (dock.hidden === show) dock.hidden = !show;
    };
    const later = () => { if (!raf) raf = setTimeout(sync, 60); };   // まとめて1回(バトル中の大量の書き換えでも軽い)
    dock.onclick = () => { const b = realBtn(); dock.hidden = true; if (b) b.click(); };
    addEventListener('scroll', later, { passive: true });
    addEventListener('resize', later);
    document.addEventListener('focusin', later);
    document.addEventListener('focusout', () => setTimeout(later, 60));
    new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
    later();
  });
  bootStep('パーティの枠', () => {
  buildPartySlots(document.querySelector('#party .pslots'), 'pt');
  buildPartySlots(document.querySelector('#rkteam .myslots'), 'rbm');   // 模擬戦でも同じ3枠(PT)を使う
  });
  // 対戦記録(mode 'blog'): 入力の3枠と勝敗・記録ボタン・表示タブ
  bootStep('対戦記録', () => {
  buildBlogSlots();
  buildPartySlots(document.querySelector('#blog .blmyslots'));   // じぶんのパーティ(PTを共有・わざ欄なし)
  const myEdit = document.querySelector('#blog .blmyedit');
  if (myEdit) myEdit.onclick = () => {
    const sl = document.querySelector('#blog .blmyslots');
    sl.hidden = !sl.hidden;
    myEdit.setAttribute('aria-expanded', !sl.hidden);
    myEdit.textContent = sl.hidden ? '変更' : '閉じる';
  };
  const myRecent = document.querySelector('#blog .blmyrecent');
  if (myRecent) myRecent.onclick = () => {
    const rb = document.querySelector('#blog .blrecent');
    rb.hidden = !rb.hidden;
    myRecent.setAttribute('aria-expanded', !rb.hidden);
  };
  document.querySelectorAll('#blog .blres button').forEach(b => b.onclick = () => {
    BLE.win = BLE.win === b.dataset.v ? null : b.dataset.v;
    document.querySelectorAll('#blog .blres button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === BLE.win));
  });
  const blAdd = document.querySelector('#blog .bladd');
  if (blAdd) blAdd.onclick = blAddRecord;
  document.querySelectorAll('#blog .blvtabs button').forEach(b => b.onclick = () => { BLV.view = b.dataset.v; BLV.resetArm = false; runBlog(); });
  document.querySelectorAll('#blog .blperiod button').forEach(b => b.onclick = () => { BLV.period = b.dataset.v; BLV.resetArm = false; runBlog(); });
  });
  // パーティ診断の「わざ｜オート」。手動へ切り替えるときは、いま出ている構成を枠に書き込んでから編集させる
  bootStep('パーティ診断', () => {
  const paBtn = document.querySelector('#party .ptauto');
  if (paBtn) paBtn.onclick = () => {
    // 空いている欄だけオートの選出で埋める(★登録リストの個体や、前に自分で選んだわざは上書きしない)
    if (ptAuto) [0, 1, 2].forEach(i => {
      if (!PT[i]) return;
      const v = ptMvOf(i);
      PT[i].fast = PT[i].fast || v.fast; PT[i].c1 = PT[i].c1 || v.c1; PT[i].c2 = PT[i].c2 || v.c2 || '';
    });
    ptAuto = !ptAuto;
    savePt(); savePtAuto(); syncPtAuto();
    [0, 1, 2].forEach(i => syncPartySlot(i));
    run();
  };
  syncPtAuto();
  });
  bootStep('模擬戦の枠', () => {
  buildFoeSlots();
  // GBL模擬戦: じぶん3枠(PT共有・わざはGBM)とあいて3枠(GBT)・あいて難易度タブ
  buildPartySlots(document.querySelector('#mock .myslots'), 'gbm');
  buildGbFoeSlots();
  const aiBox = document.getElementById('gbai');
  if (aiBox) {
    aiBox.innerHTML = Object.keys(GB_AI).map(k =>
      `<button data-v="${k}" aria-pressed="${MK.ai === k}" title="${GB_AI[k].tip}"><b>${GB_AI[k].label}</b><small>${GB_AI[k].jp}</small></button>`).join('');
    aiBox.querySelectorAll('button').forEach(b => b.onclick = () => {
      MK.ai = b.dataset.v; saveMkAi();
      aiBox.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === MK.ai));
      run();   // バトルの署名が変わるので、スタート待ちから仕切り直しになる
    });
  }
  // あいてのわざ「えらぶ｜オート」(2026-08-20)。オート=欄を隠して環境の定番構成で戦う
  // (ボタンは3枠側と見せ合い側の2か所にあるが、設定は共通なのでどちらを押しても同じ)
  document.querySelectorAll('#mock .gfauto').forEach(b => b.onclick = () => {
    MK.foeAuto = !MK.foeAuto; saveMkFoeAuto(); syncGbFoeSlots(); run();
  });
  // あいての3匹を環境から自動で組む(2026-09-02)
  const gfRand = document.querySelector('#mock .gfrand');
  if (gfRand) gfRand.onclick = gbAutoFill;
  });
  // ---- 見せ合いルール(2026-09-05): ルールの切替・6枠・おまかせ6匹 ----
  bootStep('見せ合い', () => {
  buildSdSlots('my'); buildSdSlots('foe');
  document.querySelectorAll('#sdrule button').forEach(b => b.onclick = () => {
    SD.on = b.dataset.v === '1';
    SD.foeSig = null; saveSd();
    run();   // バトルの署名が変わるので、スタート待ちから仕切り直しになる
  });
  document.querySelectorAll('#gbrt button').forEach(b => b.onclick = () => {
    MK.rt = b.dataset.v === '1'; saveMkRt();
    run();   // 署名が変わるので仕切り直し(リアルタイムは常に流れるバトル表示)
  });
  const sdEnt = document.querySelector('#sdwrap .sdentry');
  if (sdEnt) sdEnt.addEventListener('toggle', () => {
    if (SD.edit !== sdEnt.open) { SD.edit = sdEnt.open; saveSd(); }
  });
  const sdRand = document.querySelector('#sdwrap .sdrand');
  if (sdRand) sdRand.onclick = () => sdAutoFill('foe');
  const sdRandMy = document.querySelector('#sdwrap .sdrandmy');
  if (sdRandMy) sdRandMy.onclick = () => sdAutoFill('my');
  });
  bootStep('ほかのボタン', () => {
  // 模擬戦のおすすめタブ(高火力/高火力＋安定)。同じタブをもう一度押すとオフ
  document.querySelectorAll('#rksuggbar button[data-m]').forEach(b => b.onclick = () => {
    RKS.mode = RKS.mode === b.dataset.m ? null : b.dataset.m;
    document.querySelectorAll('#rksuggbar button[data-m]').forEach(x =>
      x.setAttribute('aria-pressed', x.dataset.m === RKS.mode));
  });
  // 模擬戦の「⚙ 詳細」パネルの開閉
  const dTab = document.getElementById('rkdetailtab');
  if (dTab) dTab.onclick = () => { RKD.open = !RKD.open; renderRkDetail(); };
  // 一覧系3モードの「⚙ 詳細」パネルの開閉
  const mTab = document.getElementById('mdettab');
  if (mTab) mTab.onclick = () => { MDET.open = !MDET.open; syncMdet(); };
  document.querySelectorAll('#party .ptsh button').forEach(b => b.onclick = () => {
    document.querySelectorAll('#party .ptsh button').forEach(x => x.setAttribute('aria-pressed', x === b));
    ptShield = +b.dataset.v;
    run();
  });
  });
  bootStep('★登録リスト', renderMyPk);
  bootStep('計算と表示', run);
  // かんたん案内: 常設の🔰ボタンで開く。初回訪問でも自動では開かない
  // (開いた瞬間に本文を覆う小窓はスマホ検索の順位を下げうるため・2026-09-12タダシさん指示)
  bootStep('かんたん案内', () => {
  document.getElementById('easybtn').onclick = easyOpen;
  });
})();
