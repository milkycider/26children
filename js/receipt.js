/* ===== 戦闘レシート =====
   戦闘ごとに、ラウンドの処理(1行動 = 1カウント)を全部書き出したもの。DB接続中は全員で同じものを見て書き込める
   (戦闘の削除だけは管理者)。画面の部品は #rcp(ページ本体)と #rcp-modals(入力・読み込みなどの窓)に作る */
(function(){
const ROOT_HTML = "\n\n  <div class=\"rx-card\">\n    <div class=\"row\">\n      <select id=\"bsel\" class=\"bsel\" aria-label=\"レシートを選ぶ\"></select>\n      <span class=\"bmv\"><button class=\"rx-btn rx-sm\" id=\"b-mvu\" title=\"このレシートを1つ前へ\">◀</button><button class=\"rx-btn rx-sm\" id=\"b-mvd\" title=\"このレシートを1つ後ろへ\">▶</button></span>\n      <button class=\"rx-btn rx-sm\" id=\"b-new\">＋ 新しいレシート</button>\n      <button class=\"rx-btn rx-sm\" id=\"b-ren\">名前を変える</button>\n      <span class=\"vw\" role=\"group\" aria-label=\"表示の切り替え\"><button type=\"button\" data-vw=\"list\" class=\"on\">表</button><button type=\"button\" data-vw=\"play\">▶ 再生</button></span>\n      <span class=\"sp\"></span>\n      <span class=\"tmore\" id=\"tmore\"><button type=\"button\" class=\"rx-btn rx-sm tmore-b\" id=\"b-more\" aria-expanded=\"false\" aria-haspopup=\"true\">メニュー ▾</button><span class=\"tmore-in\">\n      <button class=\"rx-btn rx-sm\" id=\"b-foe\">敵・NPC</button>\n      <button class=\"rx-btn rx-sm\" id=\"b-stg\">ステージ</button>\n      <button class=\"rx-btn rx-sm\" id=\"b-sv\">開始時の値</button>\n      <button class=\"rx-btn rx-sm\" id=\"b-rpl\">表記の一括置換</button>\n      <button class=\"rx-btn rx-sm\" id=\"b-face\">顔の位置</button>\n      <button class=\"rx-btn rx-sm\" id=\"b-imp\">読み込み</button>\n      <button class=\"rx-btn rx-sm\" id=\"b-exp\">書き出し</button>\n      <button class=\"rx-btn rx-sm danger\" id=\"b-del\">このレシートを削除</button>\n      </span></span>\n    </div>\n    <div class=\"rx-tabs\" id=\"tabs\"></div>\n    <div class=\"stg-pan\" id=\"stg-pan\" hidden></div>\n    <div class=\"flt\" id=\"flt\">\n      <select id=\"f-who\" aria-label=\"行動した人で絞り込み\"></select>\n      <button class=\"rx-chip\" data-fr=\"C\" aria-pressed=\"false\">C のみ</button>\n      <button class=\"rx-chip\" data-fr=\"F\" aria-pressed=\"false\">F のみ</button>\n      <button class=\"rx-chip\" id=\"f-sub\" aria-pressed=\"true\">割り込みも表示</button>\n      <button class=\"rx-chip\" id=\"f-face\" aria-pressed=\"true\">顔を表示</button>\n      <button class=\"rx-chip\" id=\"f-chk\" aria-pressed=\"false\">要確認だけ</button>\n      <input type=\"text\" id=\"f-q\" placeholder=\"行動・対象・備考を検索\" style=\"min-width:180px\">\n      <span class=\"sp\"></span>\n      <span class=\"sum\" id=\"sum\"></span>\n    </div>\n  </div>\n\n  <div class=\"tw rdrag\"><table id=\"rtb\">\n    <thead><tr><th>#</th><th class=\"dex\">DEX</th><th>行動者</th><th class=\"mv\">移動</th><th>MP</th><th>行動</th><th>出目</th><th>成否</th><th>対象</th><th>結果・備考</th></tr></thead>\n    <tbody id=\"tb\"></tbody>\n  </table></div>\n  <div class=\"pl\" id=\"pl\" hidden>\n    <div class=\"pl-stage\" id=\"pl-stage\"><div class=\"pl-vp\" id=\"pl-vp\"><svg id=\"pl-svg\" preserveAspectRatio=\"xMidYMid meet\"></svg></div><div class=\"pl-board\" id=\"pl-board\" hidden></div><div class=\"pl-spl\" id=\"pl-spl\" hidden></div><div class=\"pl-rules\" id=\"pl-rules\" hidden></div><div class=\"pl-end\" id=\"pl-end\" hidden title=\"押すと閉じます\"></div><div class=\"pl-banner\" id=\"pl-banner\" hidden></div></div>\n    <div class=\"pl-cap\" id=\"pl-cap\"></div>\n    <div class=\"pl-ctl\">\n      <button type=\"button\" class=\"pbtn\" id=\"pl-first\" title=\"このラウンドの最初へ\">⏮</button>\n      <button type=\"button\" class=\"pbtn\" id=\"pl-prev\" title=\"1カウント戻る(←)\">◀</button>\n      <button type=\"button\" class=\"pbtn main\" id=\"pl-play\" title=\"再生・一時停止(スペース)\">▶</button>\n      <button type=\"button\" class=\"pbtn\" id=\"pl-next\" title=\"1カウント進む(→)\">▶▶</button>\n      <input type=\"range\" id=\"pl-bar\" min=\"0\" max=\"0\" value=\"0\" aria-label=\"再生位置\">\n      <span class=\"pl-pos\" id=\"pl-pos\"></span>\n      <select id=\"pl-spd\" aria-label=\"速さ\"><option value=\"4500\">ゆっくり</option><option value=\"2600\" selected>ふつう</option><option value=\"1600\">はやい</option></select>\n      <select id=\"pl-mz\" aria-label=\"マップの大きさ\"><option value=\"\">マップ: 画面に合わせる</option><option value=\"w\">マップ: 横幅いっぱい</option></select>\n      <select id=\"pl-zm\" aria-label=\"マップの拡大\" title=\"拡大したマップは、ドラッグで動かせます\"><option value=\"1\">拡大: なし</option><option value=\"1.5\">拡大: 150%</option><option value=\"2\">拡大: 200%</option><option value=\"3\">拡大: 300%</option></select>\n      <label class=\"pl-opt\" title=\"拡大しているとき、そのカウントで動いた人と対象が見える位置まで、マップが自動でついていきます(ドラッグで動かすと止まります)\"><input type=\"checkbox\" id=\"pl-follow\"> 追いかける</label>\n      <label class=\"pl-opt\" title=\"Ctrl(Mac は ⌘)+ホイール、スマホは2本指で拡大・縮小します\"><input type=\"checkbox\" id=\"pl-pinch\"> ホイール・ピンチで拡大</label>\n      <select id=\"pl-bg\" aria-label=\"背景\"><option value=\"\">背景: 自動</option><option value=\"ship\">背景: 空と甲板</option><option value=\"sea\">背景: 海中の甲板</option><option value=\"village\">背景: 島の村</option><option value=\"field\">背景: 草原</option><option value=\"cave\">背景: 洞窟</option><option value=\"storm\">背景: 嵐の海の甲板</option></select>\n      <label class=\"pl-opt\"><input type=\"checkbox\" id=\"pl-swap\"> 縦横を入れ替え</label>\n      <button type=\"button\" class=\"rx-btn rx-sm\" id=\"pl-rbtn\" title=\"このレシートのルール・メモ(再生している時点で開示されているところまで)\">ルール</button>\n    </div>\n  </div>\n  <div class=\"row\" style=\"margin-top:10px\" id=\"addbar\">\n    <button class=\"rx-btn pri\" id=\"b-add\">＋ カウントを記録</button>\n    <button class=\"rx-btn\" id=\"b-ini\">イニシアチブ順で枠を作る</button>\n    <span class=\"hint\">1行動 = 1カウント。枠を作ったラウンドは、空いた枠から順に入力できます。行を押すと直せます。</span>\n  </div>\n";
const MODAL_HTML = "<!-- 1カウントの入力 -->\n<div class=\"ed\" id=\"ed\" hidden><form id=\"edf\" autocomplete=\"off\">\n  <h2 id=\"ed-t\">カウントを記録</h2>\n  <div class=\"g\">\n    <label class=\"c3\">行動者\n      <select id=\"e-who\"></select>\n    </label>\n    <label class=\"c3\" id=\"e-namew\">名前(敵・NPC・イベントなど)\n      <input type=\"text\" id=\"e-name\" list=\"dl-names\" placeholder=\"例: 船員A1 / 砲台2 / イベント\">\n    </label>\n    <label class=\"c2 bt-only\">DEX<input type=\"text\" id=\"e-dex\" inputmode=\"decimal\" placeholder=\"例: 14.31 / ?\"></label>\n    <label class=\"c2 bt-only\">移動 前<input type=\"text\" id=\"e-from\" placeholder=\"例: K12\"></label>\n    <label class=\"c2 bt-only\">移動 後<input type=\"text\" id=\"e-to\" placeholder=\"動かないなら空\"></label>\n    <label class=\"c4 ex-only\">場所<input type=\"text\" id=\"e-loc\" list=\"dl-locs\" placeholder=\"例: 図書館 / 船着き場(同じシーンで分かれているとき)\"></label>\n    <label class=\"c2\">MP消費<input type=\"number\" id=\"e-mp\" min=\"0\" max=\"99\" inputmode=\"numeric\"></label>\n    <div class=\"c4 tgtw\"><label for=\"e-act\" class=\"hint\">行動</label>\n      <div class=\"tgt-in\"><input type=\"text\" id=\"e-act\" placeholder=\"例: HO：攻撃バフ / 投擲(押すと選べます)\" autocomplete=\"off\"><button type=\"button\" class=\"tgt-tg\" id=\"act-tg\" aria-label=\"行動を選ぶ\" aria-expanded=\"false\">▼</button></div>\n      <div class=\"tgt-pn\" id=\"act-pn\" hidden>\n        <div class=\"tgt-h\" id=\"act-h0\"></div><div class=\"tgt-ch\" id=\"act-ab\"></div>\n        <div class=\"tgt-h\" id=\"act-h1\">この人がよく使う行動</div><div class=\"tgt-ch\" id=\"act-me\"></div>\n        <div class=\"tgt-h\">共通の行動</div><div class=\"tgt-ch\" id=\"act-all\"></div>\n        <div class=\"hint\" style=\"margin-top:6px\">ここにない行動は、そのまま入力してください</div>\n      </div>\n      <span class=\"ab-line\" id=\"ab-line\"></span>\n      <div class=\"sanc\" id=\"e-sancw\" hidden><span class=\"hint\">SANcの値</span> 成功時 <input type=\"text\" id=\"e-sanc0\" placeholder=\"0\" autocomplete=\"off\"> / 失敗時 <input type=\"text\" id=\"e-sanc1\" placeholder=\"1d3\" autocomplete=\"off\"></div></div>\n    <label class=\"c2\">出目<input type=\"number\" id=\"e-roll\" min=\"1\" max=\"100\" inputmode=\"numeric\" placeholder=\"1〜100\"></label>\n    <div class=\"c4\"><div class=\"hint\" style=\"margin-bottom:3px\">成否</div>\n      <div class=\"rbs\" id=\"e-res\">\n        <button type=\"button\" class=\"o\" data-r=\"o\">〇</button><button type=\"button\" class=\"x\" data-r=\"x\">✕</button><button type=\"button\" class=\"C\" data-r=\"C\">C</button><button type=\"button\" class=\"F\" data-r=\"F\">F</button><button type=\"button\" class=\"n\" data-r=\"\">なし</button>\n      </div><div class=\"cvs\" id=\"e-cv\" hidden><span class=\"hint\">出目の変更:</span><button type=\"button\" data-cv=\"\">なし</button><button type=\"button\" data-cv=\"O\">Ominous</button><button type=\"button\" data-cv=\"S\">Stardust</button><span id=\"e-cvto\" hidden><span class=\"hint\">→ 変更後</span><button type=\"button\" data-cvto=\"o\">成功</button><button type=\"button\" data-cvto=\"C\">C</button><button type=\"button\" data-cvto=\"x\">失敗のまま</button><button type=\"button\" data-cvto=\"F\">F</button></span></div><div class=\"cvs\" id=\"e-kjw\" hidden><span class=\"hint\">机上の空論 幸運/4:</span><button type=\"button\" data-kj=\"o\">成功(2倍)</button><button type=\"button\" data-kj=\"x\">失敗</button><button type=\"button\" data-kj=\"F\">F(解除)</button><button type=\"button\" data-kj=\"?\">記録なし</button></div><div class=\"hint\" id=\"res-hint\"></div></div>\n    <div class=\"c6 tgtw\"><label for=\"e-tgt\" class=\"hint\">対象</label>\n      <div class=\"tgt-in\"><input type=\"text\" id=\"e-tgt\" placeholder=\"例: VI、船員A5(探索者は頭文字。名前で書いても頭文字になります)\" autocomplete=\"off\"><button type=\"button\" class=\"tgt-tg\" id=\"tgt-tg\" aria-label=\"対象を選ぶ\" aria-expanded=\"false\">▼</button></div>\n      <div class=\"tgt-pn\" id=\"tgt-pn\" hidden>\n        <input type=\"text\" id=\"tgt-q\" placeholder=\"名前で絞り込み\">\n        <div class=\"tgt-h\">探索者(頭文字)  …「→」で「I→O」のようにつなげられます <button type=\"button\" class=\"tgt-allb\" id=\"tgt-all\" data-tgt=\"全員\">全員</button></div><div class=\"tgt-ch ini\" id=\"tgt-ho\"></div>\n        <div class=\"tgt-h\" hidden>探索者(名前)</div><div class=\"tgt-ch\" id=\"tgt-pc\" hidden></div>\n        <div class=\"tgt-h\">敵・NPC(このレシートの一覧)</div><div class=\"tgt-ch\" id=\"tgt-en\"></div>\n        <div class=\"hint\">押すと「、」区切りで足されます。もう一度押すと外れます。ここにない名前は、上の欄に直接書けます。</div>\n      </div></div>\n    <div class=\"c6 fxw\"><div class=\"fx-h\">結果 <span class=\"hint\">… 再生の計算は、ここに入れたものだけを使います</span></div>\n      <div id=\"fx-list\"></div>\n      <div class=\"fx-add\" id=\"fx-add\"><button type=\"button\" class=\"rx-btn rx-sm\" data-fxq=\"dodge\">＋回避</button><button type=\"button\" class=\"rx-btn rx-sm\" data-fxq=\"dmg\">＋ダメージ</button><button type=\"button\" class=\"rx-btn rx-sm\" data-fxq=\"chk\">＋判定</button><button type=\"button\" class=\"rx-btn rx-sm\" data-fxq=\"pow\">＋POW対抗</button><button type=\"button\" class=\"rx-btn rx-sm\" data-fxq=\"sanD\">＋SAN減少</button><button type=\"button\" class=\"rx-btn rx-sm\" data-fxq=\"sanU\">＋SAN回復</button><button type=\"button\" class=\"rx-btn rx-sm\" data-fxq=\"hpU\">＋HP回復</button><button type=\"button\" class=\"rx-btn rx-sm\" data-fxq=\"mpU\">＋MP回復</button><button type=\"button\" class=\"rx-btn rx-sm\" data-fxq=\"armU\">＋装甲付与</button><button type=\"button\" class=\"rx-btn rx-sm\" data-fxq=\"down\">＋戦闘不能</button><button type=\"button\" class=\"rx-btn rx-sm\" data-fxq=\"st\">＋状態</button><button type=\"button\" class=\"rx-btn rx-sm\" data-fxq=\"etc\">＋そのほか</button><button type=\"button\" class=\"rx-btn rx-sm ab\" id=\"fx-autob\" title=\"行動・対象・MP消費から、能力で決まる結果を入れ直します\">結果を自動で入れ直す</button></div>\n      <div class=\"fx-prev\" id=\"fx-prev\"></div></div>\n    <label class=\"c6\">備考<textarea id=\"e-note\" rows=\"2\" placeholder=\"システムで扱えないことのメモ(ダメージ・回避・SANなどは上の「結果」へ)\"></textarea></label>\n    <div class=\"c6 chkw\"><label class=\"chk\"><input type=\"checkbox\" id=\"e-chk\"> 要確認(あとで調べる)</label><input type=\"text\" id=\"e-chkm\" placeholder=\"何を確認するか(例: ダメージの数が分からない)\" autocomplete=\"off\"></div>\n    <label class=\"chk c6\"><input type=\"checkbox\" id=\"e-sub\"> 割り込み・追加行動(前の行動にぶら下げて表示) <span class=\"chk2\">深さ <select id=\"e-subd\"><option value=\"1\">1段</option><option value=\"2\">2段(割り込みへの割り込み)</option><option value=\"3\">3段</option></select></span></label>\n  </div>\n  <div class=\"edact\">\n    <button type=\"submit\" class=\"rx-btn pri\" id=\"e-save\">保存して次へ</button>\n    <button type=\"button\" class=\"rx-btn\" id=\"e-save1\">保存して閉じる</button>\n    <button type=\"button\" class=\"rx-btn\" id=\"e-cancel\">やめる</button>\n    <span class=\"sp\"></span>\n    <button type=\"button\" class=\"rx-btn rx-sm\" id=\"e-up\" title=\"1つ上へ\">↑</button>\n    <button type=\"button\" class=\"rx-btn rx-sm\" id=\"e-down\" title=\"1つ下へ\">↓</button>\n    <button type=\"button\" class=\"rx-btn rx-sm\" id=\"e-ins\" title=\"この行の上に新しいカウントを入れる\">上に挿入</button>\n    <button type=\"button\" class=\"rx-btn rx-sm\" id=\"e-insub\" title=\"この行のすぐ下に、割り込み・追加行動を入れる\">下に割り込み</button>\n    <button type=\"button\" class=\"rx-btn rx-sm danger\" id=\"e-del\">削除</button>\n  </div>\n</form></div>\n\n<!-- 読み込み -->\n<div class=\"ed\" id=\"imp\" hidden><form id=\"impf\" class=\"imp\">\n  <h2>読み込み</h2>\n  <p class=\"hint\">書き出したファイル(.json)を選ぶか、スプレッドシートのレシートを「◆1R」の行から最後まで選んでコピーし、下に貼り付けてください。</p>\n  <div class=\"row\"><input type=\"file\" id=\"imp-file\" accept=\".json,application/json\"></div>\n  <textarea id=\"imp-text\" placeholder=\"ここに貼り付け\"></textarea>\n  <div class=\"row\" style=\"margin-top:8px\"><label class=\"hint\">貼り付けたレシートの名前 <input type=\"text\" id=\"imp-title\" placeholder=\"例: レシート④(○○)\"></label></div>\n  <div class=\"edact\"><button type=\"submit\" class=\"rx-btn pri\">読み込む</button><button type=\"button\" class=\"rx-btn\" id=\"imp-cancel\">やめる</button><span class=\"hint\" id=\"imp-msg\"></span></div>\n</form></div>\n\n<!-- 能力の説明 -->\n<div class=\"ed\" id=\"ab\" hidden><form onsubmit=\"return false\"><div id=\"ab-body\"></div><div class=\"edact\"><button type=\"button\" class=\"rx-btn pri\" id=\"ab-close\">閉じる</button></div></form></div>\n\n<!-- 顔の位置の調整 -->\n<div class=\"ed\" id=\"fc\" hidden><form id=\"fcf\" onsubmit=\"return false\">\n  <h2>顔の位置</h2>\n  <p class=\"hint\">立ち絵の<b>目と目の間</b>あたりを押してください。「顔の大きさ」は、立ち絵の幅に対する顔の幅です(大きくすると、背景の顔が小さく映ります)。直した値はこの端末に保存されます。</p>\n  <div class=\"row\"><select id=\"fc-ho\"></select><label class=\"hint\">顔の大きさ <input type=\"range\" id=\"fc-w\" min=\"0.06\" max=\"0.8\" step=\"0.01\"></label><span class=\"hint\" id=\"fc-v\"></span></div>\n  <div class=\"fc-wrap\"><div class=\"fc-pic\" id=\"fc-pic\"><img id=\"fc-img\" alt=\"\" referrerpolicy=\"no-referrer\"><span class=\"fc-x\" id=\"fc-x\"></span></div>\n    <div class=\"tw\" style=\"margin:0; max-height:none\"><table><tbody id=\"fc-prev\"></tbody></table></div></div>\n  <div class=\"edact\"><button type=\"button\" class=\"rx-btn pri\" id=\"fc-close\">閉じる</button><button type=\"button\" class=\"rx-btn\" id=\"fc-reset\">このHOを元に戻す</button><span class=\"sp\"></span><button type=\"button\" class=\"rx-btn rx-sm\" id=\"fc-copy\">全員の値をコピー</button></div>\n</form></div>\n\n<!-- 新しいレシート -->\n<div class=\"ed\" id=\"nb\" hidden><form id=\"nbf\" autocomplete=\"off\">\n  <h2>新しいレシート</h2>\n  <div class=\"g\">\n    <label class=\"c6\">名前<input type=\"text\" id=\"nb-t\" maxlength=\"60\"></label>\n    <div class=\"c6\"><div class=\"hint\" style=\"margin-bottom:3px\">種類</div><div class=\"rbs nbk\" id=\"nb-k\"><button type=\"button\" data-nbk=\"\">戦闘(ラウンド・DEX順・マス目)</button><button type=\"button\" data-nbk=\"ex\">探索(シーン・場所)</button></div></div>\n    <label class=\"c6\">入れる場所<select id=\"nb-at\"></select></label>\n  </div>\n  <p class=\"hint\">HP・MP・SANなどは、ひとつ前のレシートの終わりから続きます(「開始時の値」で直せます)。探索のレシートには、幕間・本編の回復やSANcなども入れられます。</p>\n  <div class=\"edact\"><button type=\"submit\" class=\"rx-btn pri\">作る</button><button type=\"button\" class=\"rx-btn\" id=\"nb-cancel\">やめる</button></div>\n</form></div>\n\n<!-- イニシアチブ順で枠を作る -->\n<div class=\"ed\" id=\"ini\" hidden><form id=\"inif\" autocomplete=\"off\">\n  <h2 id=\"ini-t\">イニシアチブ順で枠を作る</h2>\n  <p class=\"hint\">参加する人に印をつけて DEX を入れると、DEX の大きい順に空の枠を作ります。DEX は前のレシートで最後に使った値、なければデータ一覧の INI が入っています(違うときだけ直してください)。「移動 前」には、開始時の値の位置か、前のラウンドの最後の位置が入ります。</p>\n  <div class=\"row\" style=\"gap:6px; margin-bottom:6px\"><button type=\"button\" class=\"rx-btn rx-sm\" id=\"ini-every\">全部選ぶ</button><button type=\"button\" class=\"rx-btn rx-sm\" id=\"ini-all\">探索者を全員選ぶ</button><button type=\"button\" class=\"rx-btn rx-sm\" id=\"ini-foes\">敵・NPCを全員選ぶ</button><button type=\"button\" class=\"rx-btn rx-sm\" id=\"ini-none\">全部外す</button><span class=\"hint\" id=\"ini-n\"></span></div>\n  <div class=\"tw sv-tw\"><table class=\"sv-tb ini-tb\"><thead><tr><th></th><th>行動者</th><th>DEX</th><th>移動 前</th></tr></thead><tbody id=\"ini-body\"></tbody></table></div>\n  <div class=\"edact\"><button type=\"submit\" class=\"rx-btn pri\">枠を作る</button><button type=\"button\" class=\"rx-btn\" id=\"ini-cancel\">やめる</button><span class=\"sp\"></span><span class=\"hint\">敵・NPCは「敵・NPC」の一覧にいる人が出ます</span></div>\n</form></div>\n\n<!-- 新しいラウンド -->\n<div class=\"ed\" id=\"nr\" hidden><form id=\"nrf\">\n  <h2 id=\"nr-t\">新しいラウンド</h2>\n  <p class=\"hint\">前のラウンドの順番(DEX順の通常行動)で、空の枠を先に作っておけます。移動の「前」には、前のラウンドの位置が入ります。</p>\n  <div class=\"edact\"><button type=\"button\" class=\"rx-btn pri\" id=\"nr-copy\">前のラウンドの順番で枠を作る</button><button type=\"button\" class=\"rx-btn\" id=\"nr-empty\">空のまま始める</button><button type=\"button\" class=\"rx-btn\" id=\"nr-cancel\">やめる</button></div>\n</form></div>\n\n<datalist id=\"dl-names\"></datalist><datalist id=\"dl-skills\"><option value=\"幸運\"><option value=\"アイデア\"><option value=\"知識\"><option value=\"目星\"><option value=\"聞き耳\"><option value=\"図書館\"><option value=\"回避\"><option value=\"DEX×5\"><option value=\"CON×5\"><option value=\"STR×5\"><option value=\"POW×5\"><option value=\"水泳\"><option value=\"跳躍\"><option value=\"登攀\"><option value=\"応急手当\"><option value=\"医学\"><option value=\"精神分析\"><option value=\"心理学\"><option value=\"オカルト\"><option value=\"クトゥルフ神話\"></datalist><datalist id=\"dl-locs\"></datalist><datalist id=\"dl-dodge\"><option value=\"回避\"><option value=\"水泳\"><option value=\"回避/2\"></datalist>\n\n<!-- 敵・NPCの一覧 -->\n<!-- ステージ: 盤面・ギミック・ルール・メモ -->\n<div class=\"ed\" id=\"stg\" hidden><form id=\"stg-f\" autocomplete=\"off\" onsubmit=\"return false\">\n  <h2>ステージ ― <span id=\"stg-t\"></span></h2>\n  <div class=\"stg-tabs\"><button type=\"button\" data-stab=\"board\" class=\"on\">盤面</button><button type=\"button\" data-stab=\"gim\">ギミック</button><button type=\"button\" data-stab=\"notes\">ルール・メモ</button></div>\n  <div class=\"stg-copy\" id=\"stg-copy\"></div>\n  <div class=\"stg-pane\" id=\"stg-board\">\n    <div class=\"stg-size\">盤の大きさ: 列 <input type=\"number\" id=\"stg-c0\" min=\"1\" max=\"60\"> 〜 <input type=\"number\" id=\"stg-c1\" min=\"1\" max=\"60\"> ／ 行 <input type=\"text\" id=\"stg-r0\" maxlength=\"1\"> 〜 <input type=\"text\" id=\"stg-r1\" maxlength=\"1\"> <button type=\"button\" class=\"rx-btn rx-sm\" id=\"stg-size\">この大きさにする</button></div>\n    <div class=\"stg-pal\" id=\"stg-pal\"></div>\n    <div class=\"stg-lines\" id=\"stg-lines\"></div>\n    <p class=\"hint\">塗る種類を選んで、マス目をドラッグして塗ります。「消す」で塗った色を外せます(外のマス=行けない場所)。</p>\n    <div class=\"stg-gw\"><div class=\"stg-grid\" id=\"stg-grid\"></div></div>\n    <div class=\"stg-kadd\">種類を足す: <input type=\"text\" id=\"stg-kn\" placeholder=\"名前(例: 毒沼)\" maxlength=\"12\"> <input type=\"color\" id=\"stg-kc\" value=\"#b48ce0\"> <button type=\"button\" class=\"rx-btn rx-sm\" id=\"stg-kaddb\">足す</button></div>\n  </div>\n  <div class=\"stg-pane\" id=\"stg-gim\" hidden>\n    <p class=\"hint\">砲台など、マスに置く物です。名前を入れておくと、行の対象にも選べます。位置は「F21」「C19-E21」の形です。</p>\n    <div class=\"fo-add\"><input type=\"text\" id=\"stg-gn\" placeholder=\"まとめて足す: 砲台1-2 / 舵\"><button type=\"button\" class=\"rx-btn\" id=\"stg-gaddb\">足す</button></div>\n    <div class=\"tw fo-tw\"><table class=\"fo-tb\"><thead><tr><th>名前</th><th>位置</th><th>追記</th><th></th></tr></thead><tbody id=\"stg-gbody\"></tbody></table></div>\n  </div>\n  <div class=\"stg-pane\" id=\"stg-notes\" hidden>\n    <p class=\"hint\">戦闘のルールや状況を、見出しごとに書いておけます。まだ分からない所は <b>[[【？？？】|開示されたあとの文]]</b> のように書くと、表では左側、開示されたら右側が出ます。開示は、行の結果の「条件の開示」で記録します。</p>\n    <div id=\"stg-nlist\"></div>\n    <button type=\"button\" class=\"rx-btn\" id=\"stg-nadd\">＋ ルール・メモを足す</button>\n  </div>\n  <div class=\"edact\"><button type=\"button\" class=\"rx-btn pri\" id=\"stg-close\">閉じる</button></div>\n</form></div>\n\n<div class=\"ed\" id=\"fo\" hidden><form id=\"fo-f\" autocomplete=\"off\" onsubmit=\"return false\">\n  <h2>敵・NPC ― <span id=\"fo-t\"></span></h2>\n  <p class=\"hint\">このレシートに出てくる敵・NPCです。DEX(INI)と開始位置を入れておくと、「イニシアチブ順で枠を作る」・入力の初期値・再生の最初の位置に使います。入力画面の行動者・対象・結果で、ここから選べます。<b>名前を直すと、このレシートの行すべてに反映</b>されます(ほかと同じ名前にすると1つにまとまります)。行に新しい名前が出てきたら、自動でここに足されます。</p>\n  <div class=\"fo-add\"><input type=\"text\" id=\"fo-new\" placeholder=\"まとめて足す: 船員A1-5 / 砲台1、砲台2 / 船長\"><button type=\"button\" class=\"rx-btn\" id=\"fo-addb\">足す</button><button type=\"button\" class=\"rx-btn rx-sm\" id=\"fo-ord\" title=\"並び順を切り替える(DEX順は一覧の DEX、なければ行で使った DEX の大きい順。DEX がない人は最後)\">登録順</button></div>\n  <div class=\"tw fo-tw\"><table class=\"fo-tb\"><thead><tr><th>名前</th><th>DEX(INI)</th><th>開始位置</th><th>追記</th><th>使っている行</th><th>このレシートの最後</th><th></th></tr></thead><tbody id=\"fo-body\"></tbody></table></div>\n  <div class=\"edact\"><button type=\"button\" class=\"rx-btn pri\" id=\"fo-close\">閉じる</button><span class=\"sp\"></span><button type=\"button\" class=\"rx-btn rx-sm\" id=\"fo-sort\">名前順に並べる</button></div>\n</form></div>\n\n\n<!-- 開始時の値 -->\n<div class=\"ed\" id=\"sv\" hidden><form id=\"sv-f\" autocomplete=\"off\">\n  <h2 id=\"sv-t\">開始時の値</h2>\n  <p class=\"hint\">このレシートの始まりの HP・MP・SAN・装甲です。<b>空欄は、ひとつ前のレシートの終わりの値</b>(最初のレシートは満タン。薄い数字がその値)。分かる人の分だけ入れれば大丈夫です。位置(例: K12)は戦闘のマス目での始まりの場所で、再生のコマと、入力の「移動 前」に使います。<span id=\"sv-at\"></span></p>\n  <div class=\"tw sv-tw\"><table class=\"sv-tb\"><thead><tr><th>探索者</th><th>HP</th><th>MP</th><th>SAN</th><th>装甲</th><th>〇</th><th>ストック</th><th class=\"sv-pos\">位置</th></tr></thead><tbody id=\"sv-body\"></tbody></table></div>\n  <div class=\"edact\"><button type=\"submit\" class=\"rx-btn pri\">保存</button><button type=\"button\" class=\"rx-btn\" id=\"sv-cancel\">やめる</button><span class=\"sp\"></span>\n    <button type=\"button\" class=\"rx-btn rx-sm\" id=\"sv-live\">データ一覧の今の値で埋める</button><button type=\"button\" class=\"rx-btn rx-sm\" id=\"sv-clr\">全部空欄にする</button><span class=\"sv-out\" id=\"sv-out\" hidden><button type=\"button\" class=\"rx-btn rx-sm\" id=\"sv-to-live\" title=\"この表の値(空欄は薄い数字)を、データ一覧の今の値に書き込みます\">この値をデータ一覧へ</button><button type=\"button\" class=\"rx-btn rx-sm\" id=\"sv-end-live\" title=\"このレシートを最後まで計算した値を、データ一覧の今の値に書き込みます\">終わりの値をデータ一覧へ</button></span><button type=\"button\" class=\"rx-btn rx-sm\" id=\"sv-ord\" title=\"並び順を切り替える(DEX順は前に使った DEX、なければデータ一覧の INI の大きい順)\">HO順</button></div>\n</form></div>\n\n\n\n<!-- 表記の一括置換 -->\n<div class=\"ed\" id=\"rpl\" hidden><form id=\"rplf\" autocomplete=\"off\">\n  <h2>表記の一括置換</h2>\n  <p class=\"hint\">書き間違いや呼び方のゆれ(例: 村人 → 村民)を、まとめて置き換えます。文字の一部が同じものも置き換わります。</p>\n  <div class=\"g\">\n    <label class=\"c3\">置き換える前<input type=\"text\" id=\"rpl-a\" placeholder=\"例: 村人\"></label>\n    <label class=\"c3\">置き換えた後<input type=\"text\" id=\"rpl-b\" placeholder=\"例: 村民\"></label>\n    <div class=\"c6\"><div class=\"hint\" style=\"margin-bottom:3px\">置き換える場所</div><div class=\"rpl-ck\">\n      <label class=\"chk\"><input type=\"checkbox\" data-rplf=\"name\" checked> 行動者の名前(敵・NPC)</label>\n      <label class=\"chk\"><input type=\"checkbox\" data-rplf=\"act\" checked> 行動</label>\n      <label class=\"chk\"><input type=\"checkbox\" data-rplf=\"tgt\" checked> 対象</label>\n      <label class=\"chk\"><input type=\"checkbox\" data-rplf=\"note\" checked> 備考</label></div></div>\n    <div class=\"c6\"><div class=\"hint\" style=\"margin-bottom:3px\">範囲</div><div class=\"rpl-ck\">\n      <label class=\"chk\"><input type=\"radio\" name=\"rpl-s\" value=\"cur\" checked> このレシートだけ</label>\n      <label class=\"chk\"><input type=\"radio\" name=\"rpl-s\" value=\"all\"> すべてのレシート</label></div></div>\n  </div>\n  <p class=\"rpl-n\" id=\"rpl-n\"></p>\n  <div class=\"edact\"><button type=\"submit\" class=\"rx-btn pri\" id=\"rpl-go\" disabled>置き換える</button><button type=\"button\" class=\"rx-btn\" id=\"rpl-cancel\">やめる</button></div>\n</form></div>\n";
{ const s = document.createElement("section"); s.id = "rcp"; s.hidden = true; s.innerHTML = ROOT_HTML; document.getElementById("main").after(s);
  const m = document.createElement("div"); m.id = "rcp-modals"; m.innerHTML = MODAL_HTML; document.body.appendChild(m); }

let ROLLADJ = new Map(), BON = new Map();   /* 表の札で使う(出目の変更・ダメージの補正)。読み込みですぐ描くので、いちばん上に置く */
/* 外側を押すと閉じる画面の誤動作よけ: 中(入力欄など)で押し始めて外で離した(文字を選択した)ときは、
   外側のクリックとして扱わない */
(() => {
  let downT = null;
  const isBackdrop = el => el && el.nodeType === 1 && (el.id === "overlay" || el.id === "info-ov" || el.id === "lb" || el.classList.contains("ed"));
  const inField = el => el && el.closest && el.closest("input, textarea, select, [contenteditable]");
  window.addEventListener("pointerdown", e => { downT = e.target; }, true);
  window.addEventListener("click", e => {
    const t = e.target, d = downT; downT = null;
    if(!d || d === t) return;
    if(isBackdrop(t) || inField(d) && !inField(t)){ e.stopImmediatePropagation(); e.stopPropagation(); }
  }, true);
})();

/* ===== HO(ポータルの data.js から必要な所だけ) ===== */
const HO = [{"ho":1,"en":"Actor","pc":"Albert","hex":"#ea5550"},{"ho":2,"en":"Bash","pc":"Bacchus","hex":"#222222"},{"ho":3,"en":"Crescendo","pc":"Charlotte","hex":"#ffedab"},{"ho":4,"en":"Dedicate","pc":"Diamond","hex":"#FF6438"},{"ho":5,"en":"Eye","pc":"Effy","hex":"#b97583"},{"ho":6,"en":"Fool","pc":"Felici","hex":"#ffce94"},{"ho":7,"en":"Gravity","pc":"Greg","hex":"#162052"},{"ho":8,"en":"Hero","pc":"Harold","hex":"#dc143c"},{"ho":9,"en":"Invictus","pc":"Ira","hex":"#1766AB"},{"ho":10,"en":"Joker","pc":"Jade","hex":"#8DE5B4"},{"ho":11,"en":"Knife","pc":"Kay","hex":"#6a5acd"},{"ho":12,"en":"Love","pc":"Lucette","hex":"#c70067"},{"ho":13,"en":"Mad","pc":"Merlin","hex":"#426AB3"},{"ho":14,"en":"Null","pc":"Noreen","hex":"#ee82ee"},{"ho":15,"en":"Ominous","pc":"O'Bannon","hex":"#af6ef1"},{"ho":16,"en":"Period","pc":"Peridot","hex":"#A9C52A"},{"ho":17,"en":"Quit","pc":"Quince","hex":"#6b2b59"},{"ho":18,"en":"Rally","pc":"Reef","hex":"#D8E7F3"},{"ho":19,"en":"Stardust","pc":"Stella","hex":"#FCF16E"},{"ho":20,"en":"Treasure","pc":"Tiffany","hex":"#81CAC4"},{"ho":21,"en":"Unbalance","pc":"Unim","hex":"#8AC75A"},{"ho":22,"en":"Vortex","pc":"Vivian","hex":"#26a69a"},{"ho":23,"en":"Wyrm","pc":"Wawa","hex":"#b57a6e"},{"ho":24,"en":"Xerography","pc":"Xenon","hex":"#387d39"},{"ho":25,"en":"Yoke","pc":"Yunon","hex":"#f38181"},{"ho":26,"en":"Zombi","pc":"Zimelia","hex":"#ff00ff"}];
const hoOf = n => HO.find(h => h.ho === n);
/* HOの能力(公開HO)。本番ではポータルの data.js か content.js に持たせる */
const ABIL = {"1": {"title": "Actor/アクター　俳優", "skill": "《芸術(演劇)》", "turn": "無し", "range": "自分", "pre": "", "text": "SANc後、成否問わず《芸術(演劇)》に成功することで自身のSAN減少値を半減(切り捨て)する。最低値は1。\n上記《芸術(演劇)》を使用した戦闘直前/戦闘中且つ、消費SANが1～4の場合のみ、消費SANと同数を〇として獲得する。\n※〇については「◇決定的成功/致命的失敗(攻撃/回避以外)」を参照。"}, "2": {"title": "Bash/バッシュ　大騒ぎ", "skill": "《他の言語(動物言語)》", "turn": "有り/動物を呼ぶor攻撃するorダメージ軽減のいずれか。", "range": "5マス", "pre": "特徴表固定：動物に嫌われる以外の中から選択", "text": "《他の言語(動物言語)》に成功することで周囲にいる動物を1d10匹引き寄せることが出来る。\n次Rからは、上記同様動物を呼ぶか、攻撃を行うか、ダメージ軽減のいずれかを選択することができる。\n攻撃の場合は5マス以内の敵へn(動物の数)*1のダメージ値を与える。\nダメージ軽減の場合は、5マス以内にいる探索者の誰かが《回避》に失敗した際、《他の言語(動物言語)》を振ることでn(動物の数)*1の軽減を行うことができる。軽減は任意の数を選択できるが、その分の動物はその場から去ってしまう。軽減の場合、R中の回数制限はないが軽減を選択したRでは他の行動ができない。\n特徴表動物に嫌われるの探索者を庇う場合は《他の言語(動物言語)/2》となる。\n戦闘が終わると動物の数はリセットされる。"}, "3": {"title": "Crescendo/クレッシェンド　次第に強く", "skill": "《芸術(歌唱)》", "turn": "有り", "range": "無制限", "pre": "", "text": "《芸術(歌唱)》に成功することで1d3消費MPの人数分、対象の現在HPもしくは現在MPを2倍にする。上限は超えない。\nHPかMPかは対象を決めた後に共通のものとして選択する。\n例：消費MP2でHOA(HP5/HP上限11)とHOB(HP13/HP上限14)を選択。HPを選択した場合HOAがHP10、HOBはHP14まで回復。"}, "4": {"title": "Dedicate/デディケート　献身する", "skill": "《ナビゲート》", "turn": "無し", "range": "無制限", "pre": "", "text": "《庇う》の範囲の制限が無くなり、《庇う》を《ナビゲート》で代替判定することができ、MP消費1d3と同数分のダメージ軽減を行う。\n能力を使用し《庇う》に成功した場合、庇った探索者の隣に移動する。気絶またはHP0になっていなければ、《反撃》が可能。\n※元から隣にいる探索者を通常の《庇う》で助けた場合、能力ではないため1d3のMPを消費しなくて良いが《反撃》は行えない。"}, "5": {"title": "Eye/アイ　目", "skill": "《目星》", "turn": "有り", "range": "無制限", "pre": "特徴表固定：眼鏡をかけている", "text": "《目星》に成功することで、MP消費1d3と同じ数の対象のステータスを開示。また、開示された敵は決定的成功を出しても通常成功の扱いとなる。"}, "6": {"title": "Fool/フール　愚か者", "skill": "《心理学》", "turn": "有り", "range": "無制限", "pre": "", "text": "《心理学》に成功することでMP消費1d3と同数の味方に《机上の空論》を付与。\n\n・《机上の空論》\n付与された探索者が敵を攻撃した際、付与された探索者が追加で《幸運/4》に成功することでダメージを2倍にする。\nこの《幸運/4》で致命的失敗を出した際もしくは、一度効果が発動した際に該当探索者に付与された《机上の空論》は解除される。\n解除されるまでシナリオ中は永続。"}, "7": {"title": "Gravity/グラビティ　重力", "skill": "《物理学》", "turn": "有り", "range": "無制限", "pre": "", "text": "《物理学》に成功することで、MP消費1d3と同じ数の対象の1R移動不可。\nもしくは、MP消費1d3と同じ数の味方の1R中の移動範囲を1マス拡張+斜め移動を可能にする。"}, "8": {"title": "Hero/ヒーロー　英雄", "skill": "《肉体戦闘技能》", "turn": "無し", "range": "タッチ", "pre": "", "text": "《肉体戦闘技能》によるダメージを出した際に、MP消費1d3*2のダメージ追加。(対象よりSIZが大きい場合は1d3*3のダメージ追加になる。)\n更に《肉体戦闘技能》を《応急手当》もしくは《医学》として扱える。\n※《応急手当》もしくは《医学》を所持している場合《肉体戦闘技能》との組み合わせロールで、《医学》《応急手当》組み合わせロールと同じ扱いとして回復値を算出することができる。"}, "9": {"title": "Invictus/インヴィクタス　負けざる者", "skill": "《医学》", "turn": "無し", "range": "自分", "pre": "", "text": "自身がショックロールもしくは自動気絶範囲、HP0以下になった場合、《医学》を判定できる。\n《医学》に成功した場合、即座にHPが1回復し気絶を免れる。HPが0以下の場合はHP1の状態で気絶を回避する。\n自身以外の探索者がショックロールに失敗した場合や自動気絶、MP0気絶に入った場合も気絶回避処理を行える。(HP回復は無い)\nこの能力はMPコストを支払い続けることで成功するまで振り直しが可能。"}, "10": {"title": "Joker/ジョーカー　切り札", "skill": "《芸術(イカサマ)》", "turn": "有り", "range": "自分", "pre": "", "text": "自身以外のHOのランダムの効果を得る。初回は得たターンから使用可能。各HOで必要な技能は全て70％で戦闘中に使用でき、コストはMP-1d2となる。\n2R目以降は他にも追加で取得するか、取得した効果の内からどれを使用するか(もしくは通常攻撃や回復など)の選択になる。\nまたターン消費のないのものは同戦闘中、使用するという宣言が無くとも発動したままとなり条件を満たした場合に別枠で使用できる。\n取得した能力はシナリオ中永続。"}, "11": {"title": "Knife/ナイフ　刃物", "skill": "《ナイフ》", "turn": "無し", "range": "タッチ", "pre": "", "text": "能力使用宣言後、《ナイフ》による攻撃を成功させた際に対象の装甲を破壊する。装甲の数値から超過分はそのままダメージとして入る。\n装甲が無い場合はMP消費1d3と同じ数のダメージ追加。"}, "12": {"title": "Love/ラヴ　愛", "skill": "《芸術(ダンス)》", "turn": "有り", "range": "無制限", "pre": "", "text": "MP消費1d3と同じ人数のSANを1d5回復。不定の上限は超えない。\n発狂者が1以上回復した場合、直ちに発狂を解除とする。"}, "13": {"title": "Mad/マッド　気が狂った", "skill": "《オカルト》", "turn": "無し", "range": "自分", "pre": "", "text": "最大SAN減少が5以上のSANc時のみ、《オカルト》に成功することで固定で5減らすことが出来る。\n発狂《アイデア》にて失敗した場合、《オカルト》に成功することでSANを追加で1消費し発狂状態へ変更可能。\n発狂中SANc以外の全ての技能判定に-20%ではなく+20%の補正が掛かる。"}, "14": {"title": "Null/ヌル　何もない", "skill": "《夢見》※初期値POW*1", "turn": "有り", "range": "無制限", "pre": "", "text": "《夢見》に成功することで、MP消費1d3と同数の敵の装甲を永続的に無効にする。"}, "15": {"title": "Ominous/オミナス　不吉な", "skill": "《隠す》", "turn": "無し", "range": "無制限", "pre": "", "text": "誰かがSANc以外のダイス判定を80以上の出目で失敗した場合に任意で発動可能。\n直ちに《隠す》を判定し成功した場合、次回から80以上の出目で失敗したMP消費人数分の出目を強制的に成功へと変化させる。致命的失敗にも適応される。\n但し対象のSANが1d3減少する。\n効果が続いている間、この能力は重複しない。"}, "16": {"title": "Period/ピリオド　終止符", "skill": "《歴史》", "turn": "有り", "range": "無制限", "pre": "", "text": "《歴史》に成功することで戦闘終了条件もしくは特殊条件を1つ開示。\n全て開示以降はランダムの敵1体に範囲無制限の10ダメージ。"}, "17": {"title": "Quit/クィット　中止する", "skill": "《言いくるめ》", "turn": "無し", "range": "無制限", "pre": "", "text": "1Rに1回のみ使用可能。\n《言いくるめ》に成功することで、対象1名の1つの行動阻害が可能。\n決定的成功を阻害する場合は2回連続で《言いくるめ》に成功する必要がある。この場合、1回目に成功していても2回目が成功していなければ決定的成功のままの扱いで処理を進める。"}, "18": {"title": "Rally/ラリー　集会", "skill": "《隠れる》", "turn": "有り", "range": "タッチ", "pre": "", "text": "《隠れる》に成功することで消費MP1d3と同じ数のタッチ範囲にいる味方もしくは自身に消費装甲を3点ずつ付与。上限は1人6点まで。削れない限りシナリオ中は永続。"}, "19": {"title": "Stardust/スターダスト　星屑", "skill": "《天文学》", "turn": "有り", "range": "無制限", "pre": "", "text": "対象がSANc以外のダイスを振った後に即時発動が可能。\n《天文学》に成功することでMP-1d3*5の数値分対象の出目を下げることが出来る。R中の回数に制限はなく、1人につき重複してかけることも可能。\n但し先に消費MPを決めておくこと、消費MPが残りMPを上回った場合は失敗としその分のMPは減らさず次の探索者のターンとなる。\n1回でもこの能力を発動していた場合は自身のターンは無くなり、先に自身が行動していた場合はそのR中この能力は使えなくなる。このHOのみ常時ディレイが可能である。マス移動は初回能力発動時に処理する。\n例：MP-2d3消費に変更→結果が5の場合、5*5＝「25」出目を低くさせる。100を出していても75％までの技能なら成功へ変更できる。"}, "20": {"title": "Treasure/トレジャー　宝物", "skill": "《信用》", "turn": "有り", "range": "最前線マスのみ", "pre": "", "text": "《信用》に成功することで最前線マス(初期地点から一番離れている場所)にいる自身含む味方に《宝物》を付与。人数はMP消費1d3と同数だが、最前線にいる人数に関わらずMP消費は一律1d3固定。\n\n・《宝物》\n付与された探索者が《攻撃技能》を50以下の出目で成功した際に発動する。\n算出ダメージに+2。\n重ね掛けは不可でシナリオ中は永続する。"}, "21": {"title": "Unbalance/アンバランス　不安定な", "skill": "《生物学》", "turn": "有り", "range": "無制限", "pre": "", "text": "《生物学》に成功することで、MP消費1d3*2を任意3名の味方へそれぞれMP回復。\n例：MP-1d3の結果が2だった場合、3名を選択し全員4ずつ回復する。\n\n但し追加で《幸運》を判定し、失敗した場合は上記の効果も得られるが同時に自身のSANが同じ数減少する。"}, "22": {"title": "Vortex/ヴォルテックス　旋風", "skill": "《旋風》", "turn": "有り", "range": "10マス", "pre": "※戦闘技能　初期値5％", "text": "《旋風》に成功することで、10マス以内にいる敵の中からMP消費1d3と同じ数の対象へ1d10ダメージ。\n装甲により全ての敵に1点も与えられなかった場合は、そのターンで攻撃を与えた相手の装甲を永続で1点破壊する。《回避》で避けられた場合は上記の効果は得られない。\n例：①3体命中→算出ダメージが1点の場合　2体回避成功し1体が装甲で受けたダメージが0になると回避に失敗した1体のみ装甲が1点破壊される。\n　　②3体命中→算出ダメージが1点の場合　1体回避成功し2体が回避失敗。片方が装甲で0ダメージになったが、もう片方が1点のダメージを受けた際には、装甲破壊処理は発生しない。"}, "23": {"title": "Wyrm/ウィルム　龍", "skill": "《逆鱗》", "turn": "無し", "range": "無制限", "pre": "※戦闘技能　初期値5％", "text": "自身がダメージを受けた際に発動できる。気絶やHP0の場合でも発動可能。\n直ちに《逆鱗》を判定し成功することで、自身が受けたダメージ+MP消費1d3*2と同じ数を攻撃してきた対象に与える。\n装甲でダメージが減少した分も込みで反射する。《逆鱗》の後、気絶やHP0でないのなら追加で《反撃》を行える。"}, "24": {"title": "Xerography/ゼログラフィー　複写技術", "skill": "《変装》", "turn": "有り", "range": "無制限", "pre": "", "text": "味方1名の任意の技能値もしくはステータス系(HPorMP)、装甲の内どれか1つを別の味方対象1名に複製する。\nステータス系(HPorMP)を選んだ場合、現在値と上限がそれぞれ変更される。シナリオ中は永続する。\n例：MPを選択　A(現在値10/最大値18)を複製した場合は、B(現在値11/最大値12)→(現在値10/最大値18)となる。"}, "25": {"title": "Yoke/ヨーク　束縛", "skill": "《錯糸(さくし)》", "turn": "有り", "range": "無制限", "pre": "※戦闘技能　初期値5％", "text": "《錯糸》に成功することでMP消費1d3と同じ数の対象の《回避含む戦闘技能》を-10%。\n重ね掛けは2回まで可能(最大-20%のデバフ)で、戦闘中効果が永続する。\n但しMP消費で1を引いた場合のみ一度で-20%のデバフをかけることができる。"}, "26": {"title": "Zombi/ゾンビ　死者蘇生", "skill": "《噛みつき》", "turn": "有り", "range": "タッチ", "pre": "※戦闘技能　初期値25％　ダメージ1d8+DB", "text": "戦闘1R中、《DEX*5》に成功した後《噛みつき》に成功することで《疑似ゾンビ》を付与。この能力で与えるダメージは1d3。\n\n・《疑似ゾンビ》\n付与された対象のHPが0以下になったタイミングで即座に一度だけ蘇生する。\n同じ探索者に重複は不可。2R目以降別の探索者に噛んでいき疑似ゾンビを増やすことが可能。\n付与された探索者は《肉体戦闘技能》及び《近接戦闘技能》で与えるダメージに+1が入る。\nシナリオ中永続だが、探索シーンなどでは指定されたタイミングでしか噛めない。"}};
const abilTip = ho => { const a = ABIL[ho]; return a ? `${a.title}\n推奨技能: ${a.skill} ／ ターン消費: ${a.turn} ／ 範囲: ${a.range}\n\n${a.text}` : ""; };
function openAbil(ho){
  const a = ABIL[ho], h = hoOf(+ho); if(!a) return;
  document.getElementById("ab-body").innerHTML = `<h2 style="--c:${h.hex}" class="ab-t">HO${ho} ${esc(a.title)}</h2>
    <div class="ab-m"><span>推奨技能 <b>${esc(a.skill)}</b></span><span>ターン消費 <b>${esc(a.turn)}</b></span><span>範囲 <b>${esc(a.range)}</b></span></div>
    ${a.pre ? `<p class="hint" style="white-space:pre-wrap">${esc(a.pre)}</p>` : ""}<p class="ab-x">${esc(a.text)}</p>
    <p class="hint">全HO共通: 能力を使うときはコストとしてMP-1d3を支払う(技能に失敗しても支払う)。</p>`;
  document.getElementById("ab").hidden = false;
}
/* 立ち絵と顔の位置: f = [顔の中心の横%, 縦%, 顔の幅(画像の幅に対する割合)]。本番では data.js の立ち絵の設定に持たせる */
const FACE = {"1": {"u": "https://h.turbo.ccfolia-cdn.net/users/A0twnaw0g1XBMw98tuuB8iw3oov1/files/ab2ccef25faee35e91c63fe596e7ffdf36759ffc35f10741ea8c26ac8d39f380?t=1792909593421", "f": [47, 40, 0.35]}, "2": {"u": "https://h.turbo.ccfolia-cdn.net/users/8bN61K4scHU3fcd6CjlkXIAtUif1/files/ddf3e893d384c5e31cb59cf0658a54441c707d492953c919eafe16e233f370e6?t=1793114435787", "f": [42, 37, 0.35]}, "3": {"u": "https://h.turbo.ccfolia-cdn.net/users/ylhvK441icQhzaH043oNGYjeVaz2/files/3881c199052d5aeeae82eba549dabe2c8566d83abe1d469caaa29016c86d7c47?t=1793496307038", "f": [38, 40, 0.3]}, "4": {"u": "https://www.23lv.cfbx.jp/roado-up/img/202612/a9391f880cf7ad2677138cb9.webp", "f": [55, 11.5, 0.12]}, "5": {"u": "https://www.23lv.cfbx.jp/roado-up/img/202612/f1bc521bb2f9bce6a619c63d.webp", "f": [54, 54, 0.35]}, "6": {"u": "https://www.23lv.cfbx.jp/roado-up/img/202612/cb686004f73631d777b570fc.webp", "f": [47, 13.4, 0.22]}, "7": {"u": "https://h.turbo.ccfolia-cdn.net/users/a3KkC5k3ZEXngLOoAAxK4gJi8Kv2/files/4c32ab434f9bc4fba777a39c95e572f41a623453bbe30f50d3b3587d04b86501?t=1793494011369", "f": [43, 37, 0.4]}, "8": {"u": "https://www.23lv.cfbx.jp/roado-up/img/202612/3964821fd3b2f30b5f440986.webp", "f": [50, 45, 0.6]}, "9": {"u": "https://h.turbo.ccfolia-cdn.net/users/vpMB0tN9VMSCXJumeqKhyQLV9D83/files/97c9d3ccf3259aa1fcc0531b8da35e78209051cb80baa273154e028079d44a64?t=1793548268093", "f": [60, 13.5, 0.22]}, "10": {"u": "https://h.turbo.ccfolia-cdn.net/users/1ILkVlVG8aT1jss6FNBPqrRBFxa2/files/c9483f0661f4fa2dfe8977d2f9528b571bfb8a0f73851f2e51ced972f6bd13ad?t=1793472163229", "f": [32, 38, 0.35]}, "11": {"u": "https://www.23lv.cfbx.jp/roado-up/img/202612/83c43f7484f3d5657f2a09ca.webp", "f": [50, 45, 0.6]}, "12": {"u": "https://www.23lv.cfbx.jp/roado-up/img/202612/6584ff2408a43436e7a51ee2.webp", "f": [50, 45, 0.6]}, "13": {"u": "https://www.23lv.cfbx.jp/roado-up/img/202612/1e5310c73c20157a5ce0cdac.webp", "f": [50, 45, 0.6]}, "14": {"u": "https://h.turbo.ccfolia-cdn.net/users/GFtC9QilaLcMV5nffWeJgGUAr8N2/files/9a883c1adde255852b6e83500a07bc65ac1624e7d3c79114e482314b35101726?t=1793464537191", "f": [39, 37, 0.32]}, "15": {"u": "https://h.turbo.ccfolia-cdn.net/users/SVIDpHEbVJT2vPtEwJVNE5MYsTC3/files/b2f0a7407ba498c161d144213615a8c9c9513743ffdfd6387eede94267b3eeba?t=1790084306355", "f": [35, 11.5, 0.17]}, "16": {"u": "https://www.23lv.cfbx.jp/roado-up/img/202612/298734ff1798d17f89daaab9.webp", "f": [37, 8.5, 0.17]}, "17": {"u": "https://h.turbo.ccfolia-cdn.net/users/SSPkIEvJHEYpXQ2t0KjnrvRkcvm1/files/d62a2dd5a788a57fa4a6ca0ada5c0ae4c553260c3819ccc0ffb4e4339e3bed44?t=1793004415477", "f": [63, 14, 0.17]}, "18": {"u": "https://h.turbo.ccfolia-cdn.net/users/ZHlNhXYwtjbOdHn5dYCltLehcJt1/files/740494a9848be513dbb023daeb072f5e2fc6f27e2b3620cd20a296ad3538cfa7?t=1792945126827", "f": [43, 13.6, 0.25]}, "19": {"u": "https://www.23lv.cfbx.jp/roado-up/img/202612/6b69abe3382f9bac1dcc1fcc.webp", "f": [50, 45, 0.6]}, "20": {"u": "https://h.turbo.ccfolia-cdn.net/users/SCmPzbYIdsRdK88sWN3ZGY90jNH3/files/0a9524179d14942cff501b6a558a45a6ebc2377fdabcf2c328daf2702349cd58?t=1793453778737", "f": [39, 37, 0.4]}, "21": {"u": "https://h.turbo.ccfolia-cdn.net/users/y9ujUNkgQkOo97SEqVZq5B2P2C82/files/15f398eb76628319dba9c7cb6e57a879266ac8e3ee70acf0d2d66da403a04bbc?t=1793494643404", "f": [60, 18, 0.22]}, "22": {"u": "https://www.23lv.cfbx.jp/roado-up/img/202612/7c5a5a5119374286664274a9.webp", "f": [50, 45, 0.6]}, "23": {"u": "https://h.turbo.ccfolia-cdn.net/users/SSPkIEvJHEYpXQ2t0KjnrvRkcvm1/files/125967188f603fc8991551a51f13c16c70d3b9fb1a4a1d67177c4a7a6e6af6df?t=1792998488025", "f": [51, 14.8, 0.17]}, "24": {"u": "https://h.turbo.ccfolia-cdn.net/users/EN6FyRUYoOWXmHeVDNepBoZflBP2/files/144a79339ee1844090b3c25c55fb3db01e23aabfacc5417ae8cc522685bb67d7?t=1792900733960", "f": [57, 14, 0.15]}, "25": {"u": "https://h.turbo.ccfolia-cdn.net/users/nSQCdNYcdIN7qKeV598DSkb3F0O2/files/6d34c7adb69c99c2a5632196027af8e5a9929223865436527ea952878ba0e193?t=1793454040812", "f": [42, 33.5, 0.17]}, "26": {"u": "https://h.turbo.ccfolia-cdn.net/users/2JFJBlBqHRPoy9AVCJIHGjuHu983/files/b8ddd0139e5cfae3b20f4beda5a4b8f370b9d7c01d4de8ef36076cd53a8f6e25?t=1793493599065", "f": [69, 23.5, 0.25]}};
const FACE_W = 96;                                            // 背景に出す顔の幅(px)
const FACE_DEF = JSON.parse(JSON.stringify(FACE));           // 元の値(「元に戻す」用)
const FACE_KEY = "roado-receipt-face-v1";                     // 「顔の位置」で直した値(この端末だけ)
try { const o = JSON.parse(localStorage.getItem(FACE_KEY) || "{}"); Object.entries(o).forEach(([k, f]) => { if(FACE[k] && Array.isArray(f) && f.length === 3) FACE[k].f = f; }); } catch(e){}
function faceHtml(ho){
  const p = FACE[ho]; if(!p || !p.u || !ui.face) return "";
  const [fx, fy, fw] = p.f, w = Math.round(FACE_W / fw);
  return `<span class="face" aria-hidden="true"><img src="${esc(p.u)}" alt="" loading="lazy" referrerpolicy="no-referrer" style="width:${w}px; transform:translate(-${fx}%, -${fy}%)" onerror="this.parentNode.remove()"></span>`;
}
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));

/* ===== データ =====
   戦闘 = { id, title, rounds:[ { n, entries:[ カウント ] } ] }
   カウント = { dex(数字 / "?" / なし), ho(PCならHO番号), name(敵・NPCなどの名前), from, to, mp, act, roll, res("o"|"x"|"C"|"F"), tgt, note, sub(割り込み) } */
const KEY = "roado-receipt-test-v1";
let db = { battles:[] }, cur = null, rnd = 0;              // cur = 表示中の戦闘ID / rnd = 表示中のラウンド番号(0 = すべて)
const ui = { who:"", res:"", sub:true, q:"", face:true };
/* ===== 行動の表記ルール =====
   ACT_HO: 各HOの能力の行動(候補の上に出す)。ALIAS_HO / ALIAS: 表記ゆれの直し方(読み込み・保存のときに自動で直す)
   ここにない行動は、そのまま手入力で残る */
const ACT_HO = {"1": ["HO：SAN軽減"], "2": ["HO：動物召喚", "HO：動物攻撃", "HO：ダメージ軽減"], "3": ["HO：MP回復", "HO：HP回復"], "4": ["HO：かばう"], "5": ["HO：ステータス開示"], "6": ["HO：攻撃バフ"], "7": ["HO：移動バフ", "HO：移動阻害"], "8": ["HO：攻撃(MAキック)", "HO：攻撃(キック)", "HO：攻撃", "HO：回復"], "9": ["HO：気絶回避"], "10": ["HO：能力収集"], "11": ["HO：攻撃(ナイフ)"], "12": ["HO：SAN回復"], "13": ["HO：SAN固定", "HO：発狂変更"], "14": ["HO：装甲剥がし"], "15": ["HO：保険起動", "HO：保険適用"], "16": ["HO：終了条件開示", "HO：特殊条件開示", "HO：ランダム攻撃"], "17": ["HO：行動阻害"], "18": ["HO：装甲付与"], "19": ["HO：出目減少"], "20": ["HO：攻撃バフ"], "21": ["HO：MP回復"], "22": ["HO：旋風"], "23": ["HO：逆鱗"], "24": ["HO：技能コピー", "HO：HPコピー", "HO：MPコピー", "HO：装甲コピー"], "25": ["HO：技能デバフ"], "26": ["HO：ゾンビ"]};
const ALIAS_HO = {"2": {"HO：攻撃": "HO：動物攻撃"}, "4": {"HO：庇う": "HO：かばう", "HO：かばう(ナビ)": "HO：かばう"}, "5": {"HO：ステ開示": "HO：ステータス開示"}, "8": {"HO：キックMA": "HO：攻撃(MAキック)", "HO：MAキック": "HO：攻撃(MAキック)", "HO：キック": "HO：攻撃(キック)"}, "10": {"HO：範囲攻撃": "HO：V"}, "11": {"HO：装甲剥がし＋攻撃": "HO：攻撃(ナイフ)", "HO：バフ攻撃": "HO：攻撃(ナイフ)", "HO：ナイフ": "HO：攻撃(ナイフ)", "HO：攻撃バフ": "HO：攻撃(ナイフ)", "HO：攻撃": "HO：攻撃(ナイフ)"}, "16": {"HO：攻撃": "HO：ランダム攻撃"}, "17": {"HO：判定阻害": "HO：行動阻害"}, "19": {"HO": "HO：出目減少"}, "18": {"HO：装甲": "HO：装甲付与", "HO：装甲バフ": "HO：装甲付与"}, "20": {"HO：バフ": "HO：攻撃バフ"}, "21": {"HO：回復": "HO：MP回復"}, "22": {"HO：範囲攻撃": "HO：旋風"}, "23": {"HO：カウンター": "HO：逆鱗"}};
const ACT_COMMON = ["移動", "全力移動", "ディレイ", "回避", "かばう", "SANc", "反撃", "応急手当", "精神分析", "宝探し(目星)", "船舶補助(ナビ)", "船舶補助(重機械)", "ディレイ(船舶)", "投擲", "弓", "杖", "キック", "POW対抗", "イベント", "戦闘終了"];
const ALIAS = {"宝探し": "宝探し(目星)", "庇う": "かばう", "キックMA": "MAキック", "うごかない！": "動かない", "DEX移動": "移動DEX"};
/* e: その行(対象・備考を見て決めるものがある) */
function normAct(act, ho, e = {}){
  let a = String(act || "").trim();
  if(!a) return a;
  a = a.replace(/^HO\s*[:：]\s*/, "HO：").replace(/\s*\+\s*/g, "＋");   // 「HO:」→「HO：」、「+」→「＋」
  if(ho && ALIAS_HO[ho] && ALIAS_HO[ho][a]) a = ALIAS_HO[ho][a];
  if(ALIAS[a]) a = ALIAS[a];
  if(/^(?:SAN\s*[cC]|SAN\s*チェック|正気度ロール|正気度チェック)$/i.test(a)) a = "SANc";   /* SANチェックは、シナリオの表記「SANc」に */
  /* HO15「HO」: MPを使っていれば保険起動(使った分がストック)、使っていなければ保険適用 */
  if(ho === 15 && a === "HO") a = e.mp ? "HO：保険起動" : "HO：保険適用";
  /* 「HO」だけの記録: 能力の行動が1つだけのHOは、その表記に(手入力で省いていたもの) */
  if(a === "HO" && ho && ho !== 10 && (ACT_HO[ho] || []).length === 1) a = ACT_HO[ho][0];
  /* HO7「HO：移動」「HO」: 対象が探索者だけなら移動バフ、敵がいれば移動阻害 */
  if(ho === 7 && (a === "HO：移動" || a === "HO") && e.tgt){
    const toks = e.tgt.split(/[、,，]/).map(x => x.trim()).filter(Boolean);
    const pc = t => /^[A-Z]+$/.test(t) || HO.some(h => h.pc.toLowerCase() === t.toLowerCase());
    a = toks.every(pc) ? "HO：移動バフ" : "HO：移動阻害";
  }
  /* HO24「HO：コピー」: 備考に何をコピーしたか書いてあればそれに */
  if(ho === 24 && a === "HO：コピー" && e.note){
    const m = e.note.match(/(MP|HP|技能|装甲)\s*コピー/i); if(m) a = "HO：" + m[1].toUpperCase() + "コピー";
  }
  return a;
}
/* 「Oで成功」「Ominousで成功」と書いてある行のすぐ下に、HO15の「保険適用」を割り込みで入れる(もう入っていれば何もしない) */
const O_HIT = /(?:Ominous|(?:^|[^A-Za-z])O)で成功/;
/* ===== かばう =====
   レシートの正しい形: 庇った人の行を1つ作る(割り込み)。行動「かばう」(HO4は「HO：かばう」)、対象 = 庇われた人、
   成否 = かばうの判定、備考「ダメージ：N」= 庇った人が受けたダメージ。攻撃した人の行には、ダメージを書かない(庇うのに失敗したときは今まで通り)。
   古い書き方(攻撃の行の備考に「砲台サポート2が庇う」「サポート2かばう成功→ダメージ7」)は、読み込み時にこの形へ直す */
const isKabau = a => /^(HO：)?かばう/.test(a || "");
const KB_RE = /(?:^|[\s　])([^\s　→]+?)が?(?:庇う|かばう)(成功|失敗)?(?:\s*→\s*ダメージ\s*[：:]?\s*(\d+)\s*点?)?([^]*)$/;
function migKabau(bs = db.battles){
  let n = 0;
  bs.forEach(b => {
    const names = new Set(); b.rounds.forEach(r => r.entries.forEach(e => { if(e.name) names.add(e.name); }));
    const who = w => { const h = hoByName(w) || (/^[A-Z]$/.test(w) && hoByInit(w)); if(h) return { ho:h.ho }; if(names.has(w)) return { name:w }; const m = [...names].filter(x => x.endsWith(w)); return m.length === 1 ? { name:m[0] } : null; };
    b.rounds.forEach(r => {
      for(let i = 0; i < r.entries.length; i++){
        const e = r.entries[i]; if(isKabau(e.act) || !e.note) continue;
        const m = KB_RE.exec(e.note); if(!m) continue;
        const pr = who(m[1]); if(!pr) continue;                // 誰が庇ったか分からないもの(「庇う失敗」だけ等)はそのまま
        const ok = m[2] !== "失敗";
        let note = e.note.slice(0, m.index).trim(), dmg = m[3] ? +m[3] : null;
        if(ok && dmg === null){                                  // 「2点」「ダメージ：7点」は庇った人が受けた分
          const d = /(?:ダメージ\s*[：:]?\s*(\d+)\s*点?|(?:^|[\s　])(\d+)\s*点)/.exec(note);
          if(d){ dmg = +(d[1] || d[2]); note = (note.slice(0, d.index) + " " + note.slice(d.index + d[0].length)).replace(/[\s　]+/g, " ").trim(); }
        }
        const x = { ...pr, act:pr.ho === 4 ? "HO：かばう" : "かばう", res:ok ? "o" : "x", sub:true };
        const tg = e.tgt && tgtSplit(e.tgt)[0]; if(tg) x.tgt = tg;
        const rest = [dmg !== null ? `ダメージ：${dmg}` : "", (m[4] || "").trim()].filter(Boolean).join(" ");
        if(rest) x.note = rest;
        if(note) e.note = note; else delete e.note;
        let j = i + 1; while(j < r.entries.length && r.entries[j].sub) j++;   // 攻撃の行にぶら下がる割り込みの後ろへ
        r.entries.splice(j, 0, x); n++;
      }
      /* 対象が空の「かばう」(割り込み): 直前の行動(割り込みでない行)の対象を庇ったもの。
         成功していれば、その行の「ダメージ：N点」は庇った人が受けた分なので、かばうの行へ移す */
      r.entries.forEach((e, i) => {
        if(!isKabau(e.act) || e.tgt || !e.sub) return;
        let j = i - 1; while(j >= 0 && r.entries[j].sub) j--;
        const pe = r.entries[j]; if(!pe || !pe.tgt) return;
        e.tgt = tgtSplit(pe.tgt)[0]; n++;
        if(!(e.res === "o" || e.res === "C") || /ダメージ/.test(e.note || "") || !pe.note) return;
        const d = /(?:ダメージ\s*[：:]?\s*(\d+)\s*点?|(?:^|[\s　])(\d+)\s*点)/.exec(pe.note); if(!d) return;
        e.note = [`ダメージ：${d[1] || d[2]}`, e.note || ""].filter(Boolean).join(" ");
        const rest = (pe.note.slice(0, d.index) + " " + pe.note.slice(d.index + d[0].length)).replace(/[\s　]+/g, " ").trim();
        if(rest) pe.note = rest; else delete pe.note;
      });
    });
  });
  return n + dataFix(bs);
}
/* レシート個別の直し(しのぶさん確認済み)。何度かけても同じ結果になるように書く */
const DATA_FIX = [
  /* ①1R HO23「弓」の「庇う失敗」は、砲台サポート1が庇おうとして失敗したもの */
  { b:/海賊船/, r:1, m:e => e.ho === 23 && e.act === "弓" && /庇う失敗/.test(e.note || ""),
    f:(r, i, e) => { e.note = e.note.replace(/[\s　]*庇う失敗/, "").trim(); if(!e.note) delete e.note; let j = i + 1; while(j < r.entries.length && r.entries[j].sub) j++; r.entries.splice(j, 0, { name:"砲台サポート1", act:"かばう", res:"x", sub:true, tgt:"砲台1" }); } },
  /* ①の砲台サポート1は J5(砲台1と重なっていた)ではなく J6 */
  { b:/海賊船/, m:e => e.name === "砲台サポート1" && (e.from === "J5" || e.to === "J5"),
    f:(r, i, e) => { if(e.from === "J5") e.from = "J6"; if(e.to === "J5") e.to = "J6"; } },
  /* DEX(INI)の書き間違い: HO4 は 5.9、HO21 は 15.66(データ一覧のとおり) */
  { b:/./, m:e => e.ho === 4 && e.dex === 5.09, f:(r, i, e) => { e.dex = 5.9; } },
  { b:/./, m:e => e.ho === 21 && e.dex === 14.66, f:(r, i, e) => { e.dex = 15.66; } },
];
function dataFix(bs){
  let n = 0;
  bs.forEach(b => DATA_FIX.forEach(fx => {
    if(!fx.b.test(b.title || "")) return;
    b.rounds.forEach(r => { if(fx.r && r.n !== fx.r) return; for(let i = 0; i < r.entries.length; i++){ const e = r.entries[i]; if(fx.m(e)){ fx.f(r, i, e); n++; } } });
  }));
  return n;
}

/* ===== 敵・NPCの名前: 半角カナなどの表記ゆれをそろえる(ﾉｵﾘ1 → ノオリ1) ===== */
function migNames(bs){
  let n = 0;
  bs.forEach(b => b.rounds.forEach(r => r.entries.forEach(e => {
    if(!e.ho && e.name){ const v = e.name.normalize("NFKC").trim(); if(v !== e.name){ e.name = v; n++; } }
    (e.fx || []).forEach(f => { ["w", "f"].forEach(p => { if(f[p] && !/^[A-Z]$/.test(f[p])){ const v = f[p].normalize("NFKC").trim(); if(v !== f[p]){ f[p] = v; n++; } } }); });
    if(e.fx && e.fx.length){
      const ts = tgtSplit(e.tgt || "").filter(t => !isHoTok(t)), out = [];
      e.fx.forEach(f => {
        const w = f.w || "";
        if(/^[A-Z](?:\s*[A-Z])+$/.test(w)){ [...w.replace(/\s+/g, "")].forEach(c => out.push({ ...f, w:c })); n++; return; }   // 「E Z O」→ 1人ずつ
        if(w && !/^[A-Z]$/.test(w) && !ts.includes(w)){
          const m = ts.filter(t => t.endsWith(w) && /\D$/.test(t.slice(0, -w.length))), j = e.fx.filter(g => g.k === f.k).indexOf(f);
          if(m.length === 1){ f.w = m[0]; n++; } else if(m.length > 1 && ts[j] && m.includes(ts[j])){ f.w = ts[j]; n++; }   // 「2」→ ノオリ2(並び順で)
        }
        out.push(f);
      });
      e.fx = out;
    }
  })));
  return n;
}
/* 省略した名前(「C6」「サポート2」)を、この戦闘で行動している敵の名前(「村民C6」「砲台サポート2」)に。1人に決まるときだけ */
function migShort(bs){
  let n = 0;
  bs.forEach(b => {
    const names = new Set(); b.rounds.forEach(r => r.entries.forEach(e => { if(!e.ho && e.name) names.add(e.name); }));
    const full = w => { if(!w || names.has(w) || /^[A-Z]+$/.test(w) || hoByName(w)) return w; const m = [...names].filter(x => x !== w && x.endsWith(w) && /\D$/.test(x.slice(0, -w.length)) && /\d$/.test(w)); return m.length === 1 ? m[0] : w; };
    b.rounds.forEach(r => r.entries.forEach(e => {
      if(e.tgt){ const v = tgtSplit(e.tgt).map(t => isHoTok(t) ? t : full(t)).join("、"); if(v !== e.tgt){ e.tgt = v; n++; } }
      (e.fx || []).forEach(f => { const v = full(f.w); if(v !== f.w){ f.w = v; n++; } });
    }));
  });
  return n;
}
/* 同じ行で、同じ人の「回避失敗」と「ダメージ」が別々なら、回避失敗の行にまとめる */
function migDodge(bs){
  let n = 0;
  bs.forEach(b => b.rounds.forEach(r => r.entries.forEach(e => {
    const fx = e.fx || [];
    fx.forEach(f => { if(f.k !== "dodge" || f.v || f.d !== undefined) return; const j = fx.findIndex(g => g.k === "dmg" && g.w === f.w && g.v !== undefined); if(j < 0) return; f.d = fx[j].v; fx.splice(j, 1); n++; });
  })));
  return n;
}
function migZombie(bs){
  let n = 0;
  bs.forEach(b => b.rounds.forEach(r => r.entries.forEach(e => {
    (e.fx || []).forEach(f => { if(f.k === "buff" && f.s === "疑似ゾンビ"){ f.k = "st"; f.s = "疑似ゾンビ付与"; n++; } });
    if(e.ho !== 26 || !/^HO：ゾンビ/.test(e.act || "") || e.pre) return;
    const m = /DEX\s*(\d+)?\s*(C|成功|失敗|F)/.exec(e.note || "");
    if(m){                                                      // 備考「DEX36成功」「DEXC」= 前の判定。出目は噛みつき
      const res = { C:"C", F:"F", 成功:"o", 失敗:"x" }[m[2]];
      e.pre = { s:"DEX×5", ...(m[1] ? { roll:+m[1] } : {}), res };
      if(e.cv && !e.res0 && res === "x"){ e.pre.res0 = "x"; e.pre.res = "o"; e.pre.cv = e.cv; delete e.cv; }   // DEX を Stardust で成功にしたもの
      const v = e.note.replace(m[0], " ").replace(/[\s　]{2,}/g, " ").trim(); if(v) e.note = v; else delete e.note;
    } else if(e.res === "x" || e.res === "F"){                   // 備考なしの失敗 = DEX×5 で失敗(噛みつきまで行っていない)
      e.pre = { s:"DEX×5", ...(e.roll !== undefined ? { roll:e.roll } : {}), res:e.res };
      if(e.cv){ e.pre.cv = e.cv; if(e.res0){ e.pre.res0 = e.res0; } delete e.cv; delete e.res0; }
      delete e.roll; delete e.res;
    } else return;
    n++;
  })));
  return n;
}

/* ===== 割り込みの深さと、2段階の判定 =====
   e.sub: true(=1段) / 2(割り込みへの割り込み)。
   出目のない行の下に、同じ人の判定の行(割り込み)があれば、その行は「親」。親の結果は、判定がすべて成功したときだけ効く
   (HO26 ゾンビ: 親「HO：ゾンビ」の下に「DEX×5」「噛みつき」。どちらが先でもよい) */
const lv = e => e && e.sub ? (e.sub === true ? 1 : +e.sub || 1) : 0;
/* ツリーの親: すぐ上の、1段浅い行 */
function treeParent(es, i){ const L = lv(es[i]); if(!L) return -1; for(let j = i - 1; j >= 0; j--) if(lv(es[j]) < L) return j; return -1; }
const dmgTo = (e, w) => (e.fx || []).some(f => fxKey(f.w) === w && (f.k === "dmg" || f.k === "dodge" && f.v === 0));
/* ダメージ軽減(かばわれた人): 親の行 → { 人: 引く数 }。親の行のダメージを計算するときに引く */
function redMap(b){
  const m = new Map(); m.miss = new Set();
  b.rounds.forEach(r => r.entries.forEach((e, i) => (e.fx || []).forEach(f => {
    if(f.k !== "red" || !hasV(f.v) || !okRes(e)) return;
    const p = treeParent(r.entries, i); if(p < 0 || !tgtToksW(f, e).some(w => dmgTo(r.entries[p], w))){ m.miss.add(e); return; }
    const P = r.entries[p], o = m.get(P) || {}; tgtToksW(f, e).forEach(w => { o[w] = (o[w] || 0) + +f.v; }); m.set(P, o);
  })));
  return m;
}
const tgtToksW = (f, e) => f.w === TG_ALL ? tgtToks(e.tgt).map(fxKey) : f.w === ALL ? HO.map(h => "ho" + h.ho) : [fxKey(f.w)];
const TWO_STEP = [{ ho:26, re:/^HO：ゾンビ/, checks:["DEX×5", "噛みつき"] }];
const PARENT_OK = new WeakMap(), PARENT_LAST = new WeakMap();
const hasRoll = e => e.roll !== undefined || !!e.res;
function treeKids(es, i){                                     // i の行のすぐ下の、1段深い行
  const L = lv(es[i]), out = [];
  for(let j = i + 1; j < es.length && lv(es[j]) > L; j++) if(lv(es[j]) === L + 1) out.push(es[j]);
  return out;
}
function annotateTree(b){
  (b.rounds || []).forEach(r => r.entries.forEach((e, i) => {
    PARENT_OK.delete(e); PARENT_LAST.delete(e);
  }));
  (b.rounds || []).forEach(r => r.entries.forEach((e, i) => {
    if(hasRoll(e)) return;
    const kids = treeKids(r.entries, i).filter(x => whoKey(x) === whoKey(e) && hasRoll(x)); if(!kids.length) return;
    PARENT_OK.set(e, kids.every(x => x.res === "o" || x.res === "C"));
    let j = i + 1; while(j < r.entries.length && lv(r.entries[j]) > lv(e)) j++;
    PARENT_LAST.set(r.entries[j - 1], e);                       // 親の結果は、いちばん下の割り込みのあとに効かせる
  }));
}
/* 前の形(e.pre: 前の判定)を、割り込みの判定の行に */
function migPre(bs){
  let n = 0;
  bs.forEach(b => b.rounds.forEach(r => {
    for(let i = 0; i < r.entries.length; i++){
      const e = r.entries[i]; if(!e.pre) continue;
      const who = e.ho ? { ho:e.ho } : { name:e.name }, L = lv(e) + 1, p = e.pre, sb = L === 1 ? true : Math.min(L, 2);
      const kids = [{ ...who, act:p.s || "DEX×5", sub:sb, ...(p.roll !== undefined ? { roll:p.roll } : {}), ...(p.res ? { res:p.res } : {}), ...(p.res0 ? { res0:p.res0 } : {}), ...(p.cv ? { cv:p.cv } : {}), fx:[] }];
      if(e.roll !== undefined || e.res) kids.push({ ...who, act:"噛みつき", sub:sb, ...(e.roll !== undefined ? { roll:e.roll } : {}), ...(e.res ? { res:e.res } : {}), ...(e.res0 ? { res0:e.res0 } : {}), ...(e.cv ? { cv:e.cv } : {}), fx:[] });
      delete e.pre; delete e.roll; delete e.res; delete e.res0; delete e.cv;
      /* もとの行にぶら下がっていた O・S の行は、その判定の下(1段深く)へ */
      let j = i + 1; const tail = []; while(j < r.entries.length && lv(r.entries[j]) > lv(e)){ tail.push(r.entries[j]); j++; }
      const out = [], used = new Set();
      const put = (k, d) => {                                   // O・S の行は、変えた行の1段下に(その行にもさらに O・S があれば、さらに下へ)
        out.push(k);
        [["S", t => t.ho === 19 && /出目減少/.test(t.act || "")], ["O", t => t.ho === 15 && /保険適用/.test(t.act || "")]].forEach(([c, m]) => {
          if(k.cv !== c) return; const t = tail.find(x => !used.has(x) && m(x)); if(!t) return; used.add(t); t.sub = d + 1; put(t, d + 1);
        });
      };
      kids.forEach(k => put(k, L));
      tail.forEach(t => { if(!used.has(t)) out.push(t); });
      r.entries.splice(i + 1, tail.length, ...out); n++;
    }
  }));
  return n;
}
/* POW対抗の前の形(失敗の効果を同じ行に e・d で持っていた) → 「いつ: 失敗したら」の別の行 */
function migPow(bs){
  let n = 0;
  bs.forEach(b => b.rounds.forEach(r => r.entries.forEach(e => {
    const fx = e.fx || []; for(let j = fx.length - 1; j >= 0; j--){ const f = fx[j]; if(f.k !== "pow" || !("e" in f)) continue;
      const ef = f.e, add = ef && ef !== "none" && (hasV(f.d) || f.u) ? { w:f.w, k:ef === "hp" ? "hpD" : ef === "mp" ? "mpD" : "sanD", ...(hasV(f.d) ? { v:+f.d } : {}), ...(f.u ? { u:1 } : {}), ...(f.i !== undefined ? { i:f.i } : {}), c:"pow0" } : null;
      ["e", "d", "u", "i"].forEach(x => delete f[x]); if(add) fx.splice(j + 1, 0, add); n++; }
  })));
  return n;
}
function migAnimal(bs){
  let n = 0;
  bs.forEach(b => b.rounds.forEach(r => r.entries.forEach(e => {
    if(e.ho !== 2 || !/動物召喚/.test(e.act || "") || !okRes(e)) return;
    e.fx = e.fx || []; if(e.fx.some(f => f.k === "stk")) return;
    const m = /(?:動物召喚\s*)?(\d+)\s*匹(?:召喚)?|動物\s*\+\s*(\d+)/.exec(e.note || "");
    e.fx.unshift({ w:"B", k:"stk", ...(m ? { v:+(m[1] || m[2]) } : {}) }); n++;
    if(m){ e.note = (e.note.slice(0, m.index) + e.note.slice(m.index + m[0].length)).replace(/\s+/g, " ").trim(); if(!e.note) delete e.note; }
  })));
  return n;
}
function migCover(bs){
  let n = 0;
  bs.forEach(b => b.rounds.forEach(r => r.entries.forEach((e, i) => {
    if(!isKabau(e.act || "") || !okRes(e) || !e.sub) return;
    const fx = e.fx || []; if(fx.some(f => f.k === "red")) return;
    const pt = tgtToks(e.tgt)[0], me = fxTok(whoKey(e)), kd = fx.find(f => f.k === "dmg" && f.w === me && hasV(f.v)); if(!pt || !kd) return;
    const p = treeParent(r.entries, i); if(p < 0) return;
    const P = r.entries[p], pf = (P.fx || []).find(f => f.w === pt && (f.k === "dmg" || f.k === "dodge" && f.v === 0)); if(!pf) return;
    const key = pf.k === "dmg" ? "v" : "d";
    if(!hasV(pf[key])){ pf[key] = +kd.v; delete pf.u; }                         /* 元の行のダメージが空なら、かばった人が受けた数 */
    fx.push({ w:pt, k:"red", v:Math.min(+kd.v, +pf[key]) }); e.fx = fx; n++;
  })));
  return n;
}
/* HO24 の技能コピー(成功)で、結果がまだない行に「技能コピー」を足す(技能名は手で) */
function migSkillCopy(bs){
  let n = 0;
  bs.forEach(b => b.rounds.forEach(r => r.entries.forEach(e => {
    if(e.ho !== 24 || !/技能コピー/.test(e.act || "") || !okRes(e) || (e.fx || []).some(f => f.k === "copy")) return;
    const m = /^([A-Z])→([A-Z])$/.exec((e.tgt || "").trim()); if(!m) return;
    const sk = /《?([^\s《》→]+?)》?\s*(?:→|を)/.exec(e.note || "");
    (e.fx = e.fx || []).push({ w:m[2], k:"copy", s:"skill", f:m[1], ...(sk ? { sk:sk[1] } : {}) }); n++;
  })));
  return n;
}
function migStock(bs){
  let n = 0;
  bs.forEach(b => b.rounds.forEach(r => r.entries.forEach(e => {
    if(e.ho !== 15 || !e.fx || e.fx.some(f => f.k === "stk")) return;
    if(/保険起動/.test(e.act || "") && okRes(e) && e.mp){ if(e.fx.some(f => f.k === "set" && f.s === "stk")) return; e.fx.unshift({ w:"O", k:"set", s:"stk", v:e.mp }); n++; }
    else if(/保険適用/.test(e.act || "")){ e.fx.unshift({ w:"O", k:"stk", v:-1 }); n++; }
  })));
  return n;
}
/* ===== HO10 Joker の能力収集: 「Bash取得」「Vivian(旋風)ゲット」→ 行動「HO：能力収集」、対象 = 取った能力のHO(頭文字) ===== */
const JK_RE = /(?:能力使用)?[（(]?\s*([A-Za-z]+)\s*(?:[（(][^）)]*[）)])?\s*(?:ゲット|取得|獲得)\s*[）)]?/;
function migJoker(bs){
  let n = 0;
  bs.forEach(b => b.rounds.forEach(r => r.entries.forEach(e => {
    if(e.act === "SANc" && !e.sanc && e.note){ const m = /(?:^|[\s　])(\d+|\d*d\d+)\s*\/\s*(\d*d\d+(?:[+]\d+)?|\d+)(?=$|[\s　])/i.exec(e.note.normalize("NFKC")); if(m){ e.sanc = `${m[1]}/${m[2]}`.replace(/D/g, "d"); const v = e.note.normalize("NFKC").replace(m[0], " ").trim(); if(v) e.note = v; else delete e.note; n++; } }
    if(e.ho !== 10 || (e.act && e.act !== "HO" && e.act !== "HO：能力収集")) return;
    if(e.act === "HO：能力収集" && !e.tgt && /^[A-Z]$/.test((e.note || "").trim()) && hoByInit(e.note.trim())){ e.tgt = e.note.trim(); delete e.note; n++; return; }
    const src = [e.tgt || "", e.note || ""].find(x => JK_RE.test(x)); if(!src) return;
    const h = hoByName(JK_RE.exec(src)[1]); if(!h) return;
    e.act = "HO：能力収集"; e.tgt = h.en[0];
    if(e.note){ const v = e.note.replace(JK_RE, " ").replace(/[\/\s　]+$/, "").replace(/^[\/\s　]+/, "").replace(/[\s　]{2,}/g, " ").trim(); if(v) e.note = v; else delete e.note; }
    n++;
  })));
  return n;
}
/* ===== 敵・NPCの一覧(戦闘ごと): b.foes = [{ n:"船員A1" }] =====
   入力画面の行動者・対象・結果で選べる。行に新しい名前が出てきたら自動で足す(消すのは一覧の画面から) */
const foeNames = b => (b.foes || []).map(f => f.n);
const FOE_SKIP = /獲得|取得|ゲット|^[?？]$|^全員$|^イベント$/;
function foeSync(b){
  const have = new Set(foeNames(b)), add = [];
  (stgOf(b).gim || []).forEach(g => have.add(g.n));                  /* ギミック(砲台など)は敵・NPCではない */
  const see = x => { const v = (x || "").trim(); if(!v || have.has(v) || hoByName(v) || /^[A-Z]+(\(\d+\))?$/.test(v) || /→/.test(v) || FOE_SKIP.test(v)) return; have.add(v); add.push({ n:v }); };
  b.rounds.forEach(r => r.entries.forEach(e => { if(!e.ho) see(e.name); tgtSplit(e.tgt || "").forEach(see); (e.fx || []).forEach(f => { see(f.w); see(f.f); }); }));
  if(add.length) b.foes = [...(b.foes || []), ...add];
  return add.length;
}
function foeUses(b, nm){ let c = 0; b.rounds.forEach(r => r.entries.forEach(e => { if(e.name === nm || tgtSplit(e.tgt || "").includes(nm) || (e.fx || []).some(f => f.w === nm || f.f === nm)) c++; })); return c; }
/* 名前を直す(この戦闘の行すべて)。同じ名前にすると1つにまとまる */
function foeRename(b, old, nw){
  b.rounds.forEach(r => r.entries.forEach(e => {
    if(!e.ho && e.name === old) e.name = nw;
    if(e.tgt){ const ts = tgtSplit(e.tgt); if(ts.includes(old)) e.tgt = [...new Set(ts.map(t => t === old ? nw : t))].join("、"); }
    (e.fx || []).forEach(f => { if(f.w === old) f.w = nw; if(f.f === old) f.f = nw; });
  }));
  const fs = b.foes || [], i = fs.findIndex(f => f.n === old);
  if(fs.some(f => f.n === nw)){ if(i >= 0) fs.splice(i, 1); } else if(i >= 0) fs[i].n = nw; else fs.push({ n:nw });
  b.foes = fs;
}
const foeClean = f => ({ n:String(f.n), ...(hasV(f.dex) && Math.abs(+f.dex) < 1000 ? { dex:+f.dex } : {}), ...(posClean(f.pos) ? { pos:posClean(f.pos) } : {}), ...(f.memo ? { memo:String(f.memo).slice(0, 60) } : {}) });
/* 「船員A1-5」「船員A1〜A5」→ 船員A1, 船員A2, … */
function foeExpand(t){
  return t.split(/[、,，\n]+/).map(x => x.normalize("NFKC").trim()).filter(Boolean).flatMap(x => {
    const m = /^(.*?)(\d+)\s*[-~〜～]\s*\D*?(\d+)$/.exec(x); if(!m) return [x];
    const a = +m[2], z = +m[3]; if(z < a || z - a > 50) return [x];
    return Array.from({ length:z - a + 1 }, (_, i) => m[1] + (a + i));
  });
}
function addHoken(bs = db.battles){
  let n = 0;
  bs.forEach(b => b.rounds.forEach(r => {
    for(let i = 0; i < r.entries.length; i++){
      const e = r.entries[i]; if(!O_HIT.test(e.note || "")) continue;
      let j = i + 1; while(j < r.entries.length && r.entries[j].sub && !(r.entries[j].ho === 15 && r.entries[j].act === "HO：保険適用")) j++;
      if(j < r.entries.length && r.entries[j].ho === 15 && r.entries[j].act === "HO：保険適用") continue;   // もうある
      /* 誰の判定を成功にしたか: 探索者の行ならその人、敵の行なら対象(回避した人) */
      const who = e.ho ? (HO.find(h => h.ho === e.ho) || {}).pc : (e.tgt || "");
      const san = (e.note.match(/([A-Z]の)?SAN\s*-\s*\d+/) || [""])[0];
      const x = { ho:15, act:"HO：保険適用", sub:true }; if(who) x.tgt = who; if(san) x.note = san;
      r.entries.splice(i + 1, 0, x); i++; n++;
    }
  }));
  return n;
}
function normAll(bs = db.battles, hoken = true){ simClear(); let n = 0; bs.forEach(b => b.rounds.forEach(r => r.entries.forEach(e => { if(e.tgt){ const t = normTgt(e.tgt); if(t !== e.tgt){ e.tgt = t; n++; } } if(!e.act) return; const v = normAct(e.act, e.ho, e); if(v !== e.act){ e.act = v; n++; } }))); return n + migNames(bs) + migShort(bs) + migJoker(bs) + migKabau(bs) + (hoken ? addHoken(bs) : 0) + migFx(bs) + migKinds(bs) + migZombie(bs) + migPre(bs) + migDodge(bs) + migStock(bs) + migBuff(bs) + migRaw(bs) + migPow(bs) + migAnimal(bs) + migCover(bs) + migSkillCopy(bs) + bs.reduce((a, b) => a + foeSync(b), 0); }

/* ===================================================================
   結果(fx): 行動の結果を「誰に × 何が × いくつ」で記録する。再生の計算はここだけを見る。
   e.fx = [{ w:"K"(探索者は頭文字)|"砲台2"(敵・NPCは名前), k:種類, v:数値, s:補足, f:コピー元 }]
   e.cv = "O" | "S"  … 失敗・ファンブルを Ominous / Stardust で成功にした行
   備考(e.note)は、システムで扱えないことのメモだけ
   =================================================================== */
const FX_KINDS = [
  { k:"dodge", n:"回避",           t:"dodge", d:"失敗ならダメージも入れられます(受けた時の数字。軽減 → 装甲 → HP の順に自動で引きます)" },
  { k:"red",   n:"ダメージ軽減",   t:"pos",   d:"かばう・HO2 の動物などで、かばわれた人に。ぶら下がっている元の行(ツリーの親)の、その人へのダメージから引きます" },
  { k:"dmg",   n:"ダメージ",       t:"num",   d:"受けた時の数字(軽減前)。軽減 → 装甲 → HP の順に自動で引きます" },
  { k:"chk",   n:"判定",           t:"chk",   d:"技能名・出目・成否。判定の結果で起きることは、別の行で入れて「いつ」を選びます(「＋失敗したときの結果」)" },
  { k:"pow",   n:"POW対抗",        t:"pow",   d:"対抗の結果で起きることは、別の行で入れて「いつ」を選びます(「＋失敗したときの結果」)" },
  { k:"sanc",  n:"SANc",           t:"sanc",  d:"成否と減少。「SANcの値」が数字なら減少は自動で入ります" },
  { k:"sanD",  n:"SAN減少",        t:"pos" },
  { k:"sanU",  n:"SAN回復",        t:"pos" },
  { k:"hpU",   n:"HP回復",         t:"pos" },
  { k:"hpD",   n:"HP減少(装甲なし)", t:"pos", d:"装甲を通さずに直接HPが減るもの" },
  { k:"mpD",   n:"MP減少",         t:"pos",   d:"行動のMP消費は「MP消費」の欄へ。それ以外で減ったとき" },
  { k:"mpU",   n:"MP回復",         t:"pos" },
  { k:"armU",  n:"装甲付与",       t:"pos",   d:"1人6まで" },
  { k:"armD",  n:"装甲減少",       t:"pos" },
  { k:"shock", n:"ショックロール", t:"ok",    d:"1回で最大HPの半分以上のダメージを受けたとき。失敗で気絶" },
  { k:"luck",  n:"幸運",           t:"ok",    d:"HO21: 失敗なら、回復した数と同じだけ自分のSANが減ります(自動)" },
  { k:"roll",  n:"出目を下げる",   t:"pos",   d:"HO19 Stardust。下げた数(MP-1d3×5)。元の行の出目が書き換わります" },
  { k:"half",  n:"SAN減少を半減",  t:"none",  d:"HO1 Actor。直前のSAN減少を半分(切り捨て・最低1)に。1〜4なら同じ数の〇も自動" },
  { k:"fix5",  n:"SAN減少を5に",   t:"none",  d:"HO13 Mad。直前のSAN減少を5にします" },
  { k:"rev",   n:"逆鱗の反射",     t:"none",  d:"HO23 Wyrm。直前に受けたダメージ+消費MP×2を、この相手に(自動)" },
  { k:"dbl",   n:"今の値を2倍",    t:"stat",  d:"HO3 Crescendo。上限は超えません" },
  { k:"copy",  n:"コピー",         t:"copy",  d:"HO24 Xerography。HP・MPは今の値と最大値をまとめて写します" },
  { k:"set",   n:"値をそろえる",   t:"set",   d:"ずれの補正などに。その値に書き換えます" },
  { k:"st",    n:"状態",           t:"st" },
  { k:"stk",   n:"ストック増減",   t:"snum",  d:"HO15 保険のストック(保険起動で消費MPに、保険適用で-1)。HO2 動物の数(召喚で+呼んだ数、ダメージ軽減で-使った数。戦闘が終わると0)" },
  { k:"maru",  n:"〇",             t:"snum" },
  { k:"buff",  n:"バフ・デバフ",   t:"text" },
  { k:"open",  n:"条件の開示",     t:"open",   d:"ステージのルール・メモの [[表|裏]] のうち、開示されたものを選びます(再生では、この行から裏の文が出ます)" },
  { k:"end",   n:"戦闘の終わり方", t:"end",   d:"行動「戦闘終了」の行に。再生の最後に終わり方と全員の値を出します" },
];
const END_S = ["勝利", "条件達成", "撤退", "敗北", "その他"];
/* 結果の行の「いつ」: POW対抗の成否しだいで起きること(同じ人の POW対抗の行を見る) */
const FX_WHEN = { pow0:"判定・POW対抗に失敗したら", pow1:"判定・POW対抗に成功したら" };   /* 同じ人の「判定」か「POW対抗」の行を見る */
const isCheck = g => g.k === "pow" || g.k === "chk";
const FX_ST = ["気絶", "気絶回復", "気絶回避", "戦闘不能", "死亡", "蘇生", "発狂", "発狂解除", "疑似ゾンビ付与", "宝物付与", "宝物解除", "机上の空論付与", "机上の空論解除", "技能-10%", "技能-20%", "技能デバフ解除"];
const FX_SET = { hp:"HP", hpMax:"最大HP", mp:"MP", mpMax:"最大MP", san:"SAN", arm:"装甲", stk:"ストック" };
const FX_POS = { sanD:["san", -1, "SAN-"], sanU:["san", 1, "SAN+"], hpU:["hp", 1, "HP+"], hpD:["hp", -1, "HP-"], mpD:["mp", -1, "MP-"], mpU:["mp", 1, "MP+"] };
const fxKind = k => FX_KINDS.find(x => x.k === k) || { n:k, t:"text" };
const TG_ALL = "@";                                           // 誰に「対象全員」(対象の欄の全員。中では1人ずつに同じ数を)
/* 誰(頭文字・名前) → 盤面のキー */
function fxKey(w){ if(!w) return ""; const h = /^[A-Z]$/.test(w) && hoByInit(w); return h ? "ho" + h.ho : "n:" + w; }
function fxTok(key){ if(!key) return ""; if(key.startsWith("ho")){ const h = HO.find(x => x.ho === +key.slice(2)); return h ? h.en[0] : ""; } return key.slice(2); }
function fxWho(w){ if(w === ALL) return "全員"; if(w === TG_ALL) return "対象全員"; const h = /^[A-Z]$/.test(w || "") && hoByInit(w); return h ? h.pc : (w || "?"); }
const hasV = v => v !== undefined && v !== null && v !== "" && !isNaN(v);
/* 1つの結果を短い文字に(表・再生用) */
function fxText(f, withWho = true){ const t = fxText0(f, withWho); return f.c ? `${t}(${f.c === "pow0" ? "失敗" : "成功"}なら)` : t; }
function fxText0(f, withWho = true){
  const sg = v => (v > 0 ? "+" : "") + v, who = withWho ? fxWho(f.w) + " " : "", q = hasV(f.v) ? f.v : f.u ? "(不明)" : "?", idea = f.i === 1 ? "→発狂" : f.i === 0 ? "(発狂なし)" : "";
  switch(f.k){
    case "dmg":   return `${who}ダメージ${q}`;
    case "red":   return `${who}ダメージ軽減${q}`;
    case "dodge": return `${who}${f.s && f.s !== "回避" ? f.s + "で" : ""}回避${f.v ? "成功" : "失敗"}${!f.v && hasV(f.d) ? "→ダメージ" + f.d : ""}`;
    case "chk":   return `${who}${f.s ? "《" + f.s + "》" : "判定"}${hasV(f.r) ? " " + f.r : ""} ${f.v === 1 ? (f.x === "C" ? "C(成功)" : "成功") : f.v === 0 ? (f.x === "F" ? "F(失敗)" : "失敗") : "?"}`;
    case "pow":   return `${who}POW対抗${f.v === 1 ? "成功" : f.v === 0 ? "失敗" : "?"}`;
    case "sanc":  return `${who}SANc${f.v === 1 ? "成功" : f.v === 0 ? "失敗" : "?"}${hasV(f.d) ? " -" + f.d : ""}${idea}`;
    case "shock": return `${who}ショック${f.v ? "成功" : "失敗"}`;
    case "luck":  return `${who}幸運${f.v ? "成功" : "失敗"}`;
    case "sanD": case "sanU": case "hpU": case "hpD": case "mpD": case "mpU": return `${who}${FX_POS[f.k][2]}${q}${f.k === "sanD" ? idea : ""}`;
    case "armU":  return `${who}装甲+${q}`;
    case "armD":  return `${who}装甲-${q}`;
    case "roll":  return `${who}出目-${q}`;
    case "half":  return `${who}SAN減少を半減`;
    case "fix5":  return `${who}SAN減少を5に`;
    case "rev":   return `${who}へ逆鱗の反射`;
    case "maru":  return `${who}〇${hasV(f.v) ? sg(f.v) : "±?"}`;
    case "stk":   return `${who}${f.w === "B" ? "動物" : "ストック"}${hasV(f.v) ? sg(f.v) : "±?"}`;
    case "dbl":   return `${who}${(f.s || "hp").toUpperCase()}×2`;
    case "copy":  return f.s === "skill" ? `${fxWho(f.f)}→${fxWho(f.w)} 技能「${f.sk || "?"}」${hasV(f.v) ? f.v : ""}コピー` : `${fxWho(f.f)}→${fxWho(f.w)} ${FX_SET[f.s] || f.s}コピー`;
    case "set":   return `${who}${FX_SET[f.s] || f.s}=${q}`;
    case "st": case "buff": return `${who}${f.s || "?"}`;
    case "end":   return `戦闘終了: ${f.s || "?"}`;
    case "open": { const sg = stgSegs(B()).find(x => x.id === f.s); return `条件の開示: ${sg ? `${sg.note.t || "(見出しなし)"} ${sg.front}→${sg.back}` : "?"}`; }
    case "hp": case "mp": case "san": return `${who}${f.k.toUpperCase()}${hasV(f.v) ? sg(f.v) : "±?"}`;
  }
  return who + f.k;
}
const fxMissing = f => f.k === "open" ? !f.s : !f.u && ["red", "dmg", "sanD", "sanU", "hpU", "hpD", "mpD", "mpU", "armU", "armD", "roll", "maru", "stk", "set"].includes(f.k) && !hasV(f.v) || f.k === "copy" && (!f.f || f.s === "skill" && !f.sk) || (f.k === "st" || f.k === "buff") && !f.s;
function okRes(e){ if(PARENT_OK.has(e)) return PARENT_OK.get(e); if(e.pre && e.pre.res && !(e.pre.res === "o" || e.pre.res === "C")) return false; return e.res === "o" || e.res === "C" || !e.res && e.roll === undefined; }

/* ===== 攻撃の種類(武器で決まる): touch = 肉体・近接(タッチ) / range = 投擲・弓など(遠距離) / other = 砲など ===== */
const WPN_OTHER = /砲|旋風|^HO：V$|魅惑|カウンター$/;
const WPN_RANGE = /投擲|投げ|弓|クロスボウ|拳銃|ライフル|銃|スリング|射撃/;
const WPN_TOUCH = /キック|パンチ|頭突き|組み|MA|ナイフ|ソード|杖|かぎ爪|爪|レイピア|刀|カットラス|斬|殴|突|噛み|スレハン|ハンマー|接触|銛|剣|斧|槍|拳|肉体|ゾンビ/;
const ATK_NAME = { touch:"タッチ", range:"遠距離", other:"その他" };
function atkType(act, ho){
  let a = String(act || "").replace(/^(?:反撃|カウンター)\s*[：:]\s*/, "");
  const m = /^HO：攻撃[（(](.+)[）)]$/.exec(a); if(m) a = m[1];
  if(/^HO：(?:動物攻撃|ランダム攻撃|逆鱗|出目減少)/.test(a)) return "";   // 攻撃技能の判定ではないもの
  if(ho === 8 && a === "HO：攻撃") return "touch";                         // HO8: 肉体戦闘技能
  if(WPN_OTHER.test(a)) return "other";
  if(WPN_RANGE.test(a)) return "range";
  if(WPN_TOUCH.test(a)) return "touch";
  return ATK_RE.test(a) || /^HO：攻撃/.test(a) ? "other" : "";
}
/* ダメージの補正: 素の値を入れると、行動した人の状態で足す。宝物(出目50以下で成功 +2)・疑似ゾンビ(タッチ +1)・机上の空論(幸運/4 成功で2倍) */
function atkBonus(S, e, k){
  const a = S.v[k]; if(!a || isKabau(e.act || "")) return null;
  const t = atkType(e.act, e.ho); if(!t || !okRes(e)) return null;
  const src = e._src || e, roll = S.radj && S.radj.has(src) ? S.radj.get(src) : e.roll, r = { add:0, mul:1, src:[], t };
  if(a.tr && roll !== undefined && roll <= 50){ r.add += 2; r.src.push("宝物+2"); }
  if(a.zb && t === "touch"){ r.add += 1; r.src.push("疑似ゾンビ+1"); }
  if(a.kj){ r.kj = true; if(e.kj === "o"){ r.mul = 2; r.src.push("机上の空論×2"); } }
  return r;
}
const bonusCalc = (B, n, foe) => B ? n * (foe ? B.mul : 1) + B.add : n;     // 2倍してから足す(①〜③の記録に合わせた順番)

/* ===== 計算(シミュレーション) =====
   探索者: hp・mp・san・装甲・最大HP/MP・気絶(ko)・死亡・疑似ゾンビ など。敵・NPCは状態だけ数える
   通常のCoCと同じ: 1回で最大HPの半分以上 → ショックロール(失敗で気絶)、HP2以下で自動気絶、HP0以下で死亡、MP0で気絶(1以上で回復) */
/* 開始の値: 「開始時の値」に入れた分 > ひとつ前のレシートの終わり > 満タン(最初のレシート)。
   引き継ぐもの: HP・MP・SAN・装甲・ストック・最大値・気絶・発狂・死亡・宝物・机上の空論・疑似ゾンビ。戦闘不能と敵のデバフは引き継がない */
let SIM_END = new WeakMap();
const simClear = () => { SIM_END = new WeakMap(); };
function simEnd(b){
  if(SIM_END.has(b)) return SIM_END.get(b);
  SIM_END.set(b, null);                                         // 自分自身を待たないように
  const S = simNew(b); b.rounds.forEach(r => r.entries.forEach(e => { if(!isBlank(e)) simStep(S, e, whoKey(e)); }));
  const out = simCopy(S); if(!isEx(b) && out.v.ho2) out.v.ho2.stk = 0;   /* HO2 の動物は、戦闘が終わるといなくなる */
  SIM_END.set(b, out); return out;
}
function simPrev(b){ if(typeof db === "undefined" || !b) return null; const i = db.battles.indexOf(b); return i > 0 ? simEnd(db.battles[i - 1]) : null; }
function simNew(b){
  annotateTree(b);
  const v = {}, P = simPrev(b);
  HO.forEach(h => { const key = "ho" + h.ho, s = b && b.start && b.start.v && b.start.v[h.ho] || {}, st = STATS[h.ho] || {}, p = P && P.v[key];
    const a = p ? { ...p, down:false, noKo:false, unk:{ ...(p.unk || {}) } }
      : { hp:svMax(h.ho, "hp") ?? st.hp, mp:svMax(h.ho, "mp") ?? st.mp, san:svMax(h.ho, "san") ?? st.san, arm:0, maru:0, stk:0, hpMax:svMax(h.ho, "hp") ?? st.hp, mpMax:svMax(h.ho, "mp") ?? st.mp, ko:"", dead:false, down:false, zb:0, mad:false, noKo:false, tr:0, kj:0, unk:{} };
    SV_K.forEach(k => { if(s[k] !== undefined && s[k] !== null){ a[k] = s[k]; delete a.unk[k]; } });
    v[key] = a; });
  return { v, en:{}, lastLoss:{}, lastDmg:{}, radj:rollAdj(b), bon:new Map(), red:redMap(b) };
}
const simCopy = S => { const { radj, bon, red, ...x } = S; return JSON.parse(JSON.stringify(x)); };
/* 対象の欄 → 1人ずつ(頭文字・名前。「全員」は探索者全員) */
function tgtToks(tgt){
  const out = [];
  tgtSplit(tgt || "").forEach(t => { if(t === ALL){ HO.forEach(h => out.push(h.en[0])); return; } if(isHoTok(t)) t.replace(/\(\d+\)$/, "").split("→").forEach(g => [...g].forEach(c => out.push(c))); else out.push(t); });
  return [...new Set(out)];
}
/* SANcの値「0/1d3」から、成功・失敗の固定の減少(ダイスなら null) */
function sancFixed(e, ok){ const p = (e.sanc || "").split("/")[ok ? 0 : 1]; return /^\d+$/.test(p || "") ? +p : null; }
/* まとめた行(全員・対象全員)を1人ずつに。同じ種類の個別の行がある人は、個別を優先 */
function fxExpand(e){
  const fx = e.fx || [], out = [];
  fx.forEach(f => {
    if(f.k === "end" || f.w !== ALL && f.w !== TG_ALL){ out.push(f); return; }
    const ws = f.w === ALL ? HO.map(h => h.en[0]) : tgtToks(e.tgt);
    ws.forEach(w => { if(!fx.some(g => g.w === w && g.k === f.k && (g.c || "") === (f.c || ""))) out.push({ ...f, w }); });
  });
  return out;
}
function simStep(S, e, k){
  const ev = [], add = (who, t, c) => ev.push({ who, t, c });
  const A = key => S.v[key], E = key => S.en[key] || (S.en[key] = { ko:"", down:false, dead:false });
  const me = A(k), act = e.act || "";
  if(me && e.mp) me.mp -= e.mp;                                         // MP消費
  if(isKabau(act) && okRes(e)) add(k, "かばう!", "buff");
  if(/能力収集/.test(act) && okRes(e)) tgtToks(e.tgt).forEach(c => { const h = /^[A-Z]$/.test(c) && hoByInit(c); if(h) add(k, `${h.en}を取得`, "buff"); });
  /* O'Bannon のストック: 保険起動のMP = ストック数、保険適用ごとに1つ使う */

  const isParent = PARENT_OK.has(e) && !e._fxOnly;
  const fxs = isParent ? [] : fxExpand(e);                           // 親の行の結果は、判定の割り込みのあとで
  const AB = isParent ? null : atkBonus(S, e, k);                    // 攻撃の補正(宝物・疑似ゾンビ・机上の空論)
  if(AB && S.bon) S.bon.set(e._src || e, AB);
  const isFoe = w => !/^ho\d+$/.test(w);
  const boost = (w, n) => { if(!AB || w === k) return n; const to = bonusCalc(AB, n, isFoe(w)); if(to !== n) add(w, `${n}${AB.mul > 1 && isFoe(w) ? "×2" : ""}${AB.add ? "+" + AB.add : ""} → ${to}`, "calc"); return to; };
  const RED = S.red && S.red.get(e._src || e), redUsed = {};
  const cover = (w, n) => { const r = RED && RED[w]; if(!r || redUsed[w]) return n; redUsed[w] = 1; const c = Math.min(r, n); if(c) add(w, `かばわれて -${c}`, "arm"); return n - c; };
  const unk = (w, a, st) => { if(a){ a.unk = a.unk || {}; a.unk[st] = 1; } add(w, `${st.toUpperCase()}不明`, "warn"); };
  if(e.ho === 2 && me && /動物攻撃|ダメージ軽減/.test(act) && okRes(e) && !(me.stk > 0)) add(k, "動物がいない?", "ask");
  if(e.ho === 2 && me && /動物攻撃/.test(act) && okRes(e) && me.stk > 0) add(k, `動物 ${me.stk}匹`, "buff");
  if(isFoe(k) && S.en[k] && S.en[k].yk && (e.roll !== undefined || e.res)) add(k, `技能-${S.en[k].yk}%中`, "buff");
  const shock = {}; fxs.forEach(f => { if(f.k === "shock") shock[fxKey(f.w)] = !!f.v; });
  /* ダメージ: 軽減(HO4のかばう)→ 装甲 → HP。1回で最大HPの半分以上ならショックロール */
  const dmg = (w, a, n) => {
    S.lastDmg[w] = n;
    if(!a){ add(w, "HP-" + n, "dmg"); return; }
    let d = n;
    const red = isKabau(act) && e.ho === 4 && w === k && e.mp ? Math.min(d, e.mp) : 0; d -= red;
    const ab = Math.min(a.arm, d); a.arm -= ab; d -= ab;
    a.hp -= d; a.noKo = false;
    if(red) add(w, "軽減" + red, "arm"); if(ab) add(w, "装甲-" + ab, "arm"); if(d || !ab) add(w, "HP-" + d, "dmg");
    if(d > 0 && d * 2 >= a.hpMax){
      if(shock[w] === false){ if(!a.ko) a.ko = "shock"; add(w, "ショック失敗", "ko"); }
      else if(shock[w] === undefined) add(w, "ショック?", "warn");
    }
  };
  /* SAN減少(アイデアの結果つき)。5以上でアイデア未入力なら「発狂?」 */
  const sanLoss = (w, a, n, idea) => {
    if(!a){ add(w, "SAN-" + n, "san"); return; }
    a.san -= n; S.lastLoss[w] = n; add(w, "SAN-" + n, "san");
    if(n >= 5){ if(idea === 1){ a.mad = true; add(w, "発狂", "san"); } else if(idea === undefined && !fxs.some(g => g.k === "st" && /発狂/.test(g.s || "") && fxKey(g.w) === w)) add(w, "発狂?(アイデア)", "ask"); }
  };
  fxs.forEach(f => {
    const w = fxKey(f.w), a = A(w), n = +f.v || 0;
    if(f.c){                                                          /* 「いつ」: 同じ人の 判定・POW対抗の成否しだい */
      const pw = fxs.find(g => isCheck(g) && fxKey(g.w) === w);
      if(!pw){ add(w, "判定の行がない?", "warn"); return; }
      if(pw.v !== (f.c === "pow1" ? 1 : 0)) return;
    }
    if(fxMissing(f)){ add(w, fxText(f, false), "warn"); return; }
    switch(f.k){
      case "dmg": if(f.u){ unk(w, a, "hp"); break; } dmg(w, a, cover(w, boost(w, n))); break;
      case "red": {                                                    // ダメージ軽減: 親の行で引いてある。親にその人へのダメージがなければ確認
        if(!okRes(e)) break;
        if(S.red && S.red.miss && S.red.miss.has(e._src || e)){ add(w, "元の行にこの人へのダメージがない?", "warn"); break; }
        add(w, `ダメージ軽減 ${n}`, "arm"); break;
      }
      case "dodge":                                                    // 回避(水泳などの技能でも)。失敗ならダメージも
        if(f.v !== 0 && f.v !== 1){ add(w, "回避の成否?", "warn"); break; }
        add(w, f.v ? "回避!" : `${f.s && f.s !== "回避" ? f.s + " " : ""}回避失敗`, f.v ? "miss" : "dmgs");
        if(isFoe(w) && S.en[w] && S.en[w].yk) add(w, `技能-${S.en[w].yk}%中`, "buff");
        if(!f.v){ if(hasV(f.d)) dmg(w, a, cover(w, boost(w, +f.d))); else if(f.u) unk(w, a, "hp"); else add(w, "ダメージ?", "ask"); }
        break;
      case "sanc": {                                                   // SANc: 成否 → 減少(SANcの値が数字なら自動)
        if(f.v !== 0 && f.v !== 1){ add(w, "SANcの成否?", "warn"); break; }
        add(w, f.v ? "SANc成功" : "SANc失敗", f.v ? "buff" : "dmgs");
        const d = hasV(f.d) ? +f.d : sancFixed(e, f.v);
        if(d === null){ add(w, "SAN減少?", "warn"); break; }
        if(d > 0) sanLoss(w, a, d, f.i); else S.lastLoss[w] = 0;
        break;
      }
      case "sanD": if(f.u){ unk(w, a, "san"); break; } sanLoss(w, a, n, f.i); break;
      case "chk":                                                      // 判定: 技能名・出目・成否。起きることは「いつ」つきの別の行
        if(f.v !== 0 && f.v !== 1){ add(w, "判定の成否?", "warn"); break; }
        add(w, `${f.s || "判定"} ${f.v ? (f.x === "C" ? "クリティカル" : "成功") : (f.x === "F" ? "ファンブル" : "失敗")}`, f.v ? "buff" : "dmgs"); break;
      case "pow": {                                                    // POW対抗: 成否だけ。起きることは「いつ」つきの別の行
        if(f.v !== 0 && f.v !== 1){ add(w, "POW対抗の成否?", "warn"); break; }
        add(w, f.v ? "POW対抗 成功" : "POW対抗 失敗", f.v ? "buff" : "dmgs");
        break;
      }
      case "sanU": case "hpU": case "hpD": case "mpD": case "mpU": {
        const [st, sg, lab] = FX_POS[f.k];
        if(f.u){ unk(w, a, st); break; }
        if(a){ a[st] = Math.min(st === "san" ? 99 : a[st + "Max"], a[st] + sg * n); if(f.k === "hpD") a.noKo = false; }
        add(w, lab + n, st === "san" ? "san" : sg < 0 ? "dmg" : st === "mp" ? "mp" : "heal");
        if(f.k === "sanU" && a && a.mad && n >= 1){ a.mad = false; add(w, "発狂解除", "heal"); }   // HO12: 1以上回復で発狂解除
        break;
      }
      case "armU": if(a) a.arm = Math.max(a.arm, Math.min(6, a.arm + n)); add(w, "装甲+" + n, "arm"); break;
      case "armD": if(a) a.arm = Math.max(0, a.arm - n); add(w, "装甲-" + n, "arm"); break;
      case "luck":
        if(f.v){ add(w, "幸運成功", "buff"); break; }
        { const loss = (e.mp || 0) * 2; add(w, "幸運失敗", "dmgs"); if(loss) sanLoss(w, a, loss, undefined); }
        break;
      case "roll": add(w, "出目-" + n, "buff"); break;
      case "half": {                                                   // HO1: 直前のSAN減少を半減(最低1)、1〜4なら〇
        const L = S.lastLoss[w]; if(!a || !L){ add(w, "半減するSAN減少がない?", "warn"); break; }
        const to = Math.max(1, Math.floor(L / 2)), back = L - to;
        if(back){ a.san += back; add(w, "SAN+" + back, "heal"); } S.lastLoss[w] = to;
        if(to >= 1 && to <= 4){ a.maru = (a.maru || 0) + to; add(w, "〇+" + to, "maru"); }
        break;
      }
      case "fix5": {                                                   // HO13: 直前のSAN減少を5に
        const L = S.lastLoss[w]; if(!a || !L){ add(w, "SAN減少がない?", "warn"); break; }
        if(L > 5){ a.san += L - 5; add(w, "SAN+" + (L - 5), "heal"); } S.lastLoss[w] = Math.min(L, 5);
        break;
      }
      case "rev": {                                                    // HO23: 受けたダメージ+消費MP×2 を反射
        const got = S.lastDmg[k]; if(!got){ add(w, "反射するダメージがない?", "warn"); break; }
        dmg(w, a, got + (e.mp || 0) * 2); break;
      }
      case "dbl": {
        if(!a) break; const s = f.s === "mp" ? "mp" : "hp", to = Math.min(a[s + "Max"], Math.max(a[s], a[s] * 2)), d = to - a[s];
        a[s] = to; add(w, `${s.toUpperCase()}+${d}`, s === "mp" ? "mp" : "heal"); break;
      }
      case "copy": {
        const src = A(fxKey(f.f)); if(!a || !src) break;
        if(f.s === "skill"){ add(w, `技能「${f.sk || "?"}」${hasV(f.v) ? f.v : ""}コピー`, "buff"); break; }   /* 技能値は計算では持たない(記録だけ) */
        if(f.s === "arm") a.arm = src.arm; else if(f.s === "mp"){ a.mp = src.mp; a.mpMax = src.mpMax; } else { a.hp = src.hp; a.hpMax = src.hpMax; }
        add(w, (FX_SET[f.s] || "HP") + "コピー", "buff"); break;
      }
      case "set":
        if(a && a.unk) delete a.unk[f.s];
        if(f.s === "stk" && a && a.stk > 0 && e.ho === 15 && /保険起動/.test(act)) add(w, `ストックが${a.stk}残っているのに起動?`, "ask");
        if(a && f.s in a) a[f.s] = n; add(w, `${FX_SET[f.s] || f.s}=${n}`, "buff"); break;
      case "shock":
        if(!fxs.some(g => (g.k === "dmg" || g.k === "dodge" && !g.v && hasV(g.d)) && fxKey(g.w) === w) && a && !f.v && !a.ko){ a.ko = "shock"; add(w, "ショック失敗", "ko"); }
        else if(f.v) add(w, "ショック成功", "buff");
        break;
      case "st": {
        const t = a || E(w), s = f.s;
        if(s === "気絶"){ t.ko = t.ko || "manual"; add(w, "気絶", "ko"); }
        else if(s === "気絶回復"){ t.ko = ""; add(w, "気絶回復", "heal"); }
        else if(s === "気絶回避"){ t.ko = ""; if(a){ a.noKo = true; if(a.hp <= 0 || a.dead){ a.hp = 1; a.dead = false; } else if(w === k && e.ho === 9) a.hp = Math.min(a.hpMax, a.hp + 1); } add(w, "気絶回避!", "heal"); }
        else if(s === "戦闘不能"){ t.down = true; add(w, "戦闘不能", "ko"); }
        else if(s === "死亡"){ t.dead = true; add(w, "死亡", "ko"); }
        else if(s === "蘇生"){ t.dead = false; t.down = false; t.ko = ""; if(a) a.hp = hasV(f.v) ? +f.v : a.hpMax; add(w, "蘇生!", "heal"); }
        else if(s === "発狂"){ t.mad = true; add(w, "発狂", "san"); }
        else if(s === "発狂解除"){ t.mad = false; add(w, "発狂解除", "heal"); }
        else if(s === "疑似ゾンビ付与"){ if(a && !a.zb) a.zb = 1; add(w, "疑似ゾンビ", "buff"); }
        else if(s === "宝物付与"){ if(a){ if(a.tr) add(w, "宝物(重ね掛けなし)", "buff"); else { a.tr = 1; add(w, "宝物", "buff"); } } else add(w, "宝物", "buff"); }
        else if(s === "宝物解除"){ if(a) a.tr = 0; add(w, "宝物 解除", "buff"); }
        else if(s === "机上の空論付与"){ if(a) a.kj = 1; add(w, "机上の空論", "buff"); }
        else if(s === "机上の空論解除"){ if(a) a.kj = 0; add(w, "机上の空論 解除", "buff"); }
        else if(s === "技能-10%" || s === "技能-20%"){ const t2 = a || E(w); t2.yk = Math.min(20, (t2.yk || 0) + (s === "技能-20%" ? 20 : 10)); add(w, `技能-${t2.yk}%`, "buff"); }
        else if(s === "技能デバフ解除"){ (a || E(w)).yk = 0; add(w, "技能デバフ 解除", "buff"); }
        else add(w, s, "buff");
        break;
      }
      case "maru": if(a) a.maru = (a.maru || 0) + n; add(w, "〇" + (n > 0 ? "+" : "") + n + (a ? ` → ${a.maru}` : ""), "maru"); break;
      case "stk":                                                     // ストック(HO15 保険・HO2 動物)
        if(a){ if(a.stk + n < 0) add(w, w === "ho2" ? "動物が足りない?" : "ストックなし?", "warn"); a.stk = Math.max(0, a.stk + n); add(w, `${w === "ho2" ? "動物" : "ストック"}${n > 0 ? "+" : ""}${n} → ${a.stk}`, "buff"); }
        break;
      case "buff": add(w, f.s, "buff"); break;
      case "open": { const sg = stgSegs(B()).find(x => x.id === f.s); add(k, sg ? `開示: ${sg.back}` : "開示?", sg ? "buff" : "warn"); break; }
      case "end": S.end = f.s || "その他"; add(k, `戦闘終了 ― ${S.end}`, "end"); break;
      /* 前の形(符号つきの増減) */
      case "hp": case "mp": case "san":
        if(a) a[f.k] = Math.min(f.k === "san" ? 99 : a[f.k + "Max"], a[f.k] + n);
        add(w, f.k.toUpperCase() + (n > 0 ? "+" : "") + n, f.k === "san" ? "san" : n < 0 ? "dmg" : "heal"); break;
      case "arm": if(a) a.arm = n > 0 ? Math.max(a.arm, Math.min(6, a.arm + n)) : Math.max(0, a.arm + n); add(w, "装甲" + (n > 0 ? "+" : "") + n, "arm"); break;
    }
  });
  if(AB && AB.kj && me){
    const hitFoe = fxs.some(f => isFoe(fxKey(f.w)) && fxKey(f.w) !== k && (f.k === "dmg" || f.k === "dodge"));
    if(e.kj === "o"){ me.kj = 0; add(k, "机上の空論 発動(2倍)", "buff"); }
    else if(e.kj === "F"){ me.kj = 0; add(k, "机上の空論 F(解除)", "dmgs"); }
    else if(e.kj === "x") add(k, "机上の空論 失敗", "dmgs");
    else if(e.kj === "?") add(k, "机上の空論(記録なし)", "buff");
    else if(hitFoe) add(k, "机上の空論の幸運/4?", "ask");
  }
  /* この行が「親の行」の最後の割り込みなら、ここで親の結果を効かせる(判定に失敗していたら不発) */
  if(PARENT_LAST.has(e) && !e._fxOnly){
    const P = PARENT_LAST.get(e);
    if(PARENT_OK.get(P)) ev.push(...simStep(S, { ...P, mp:0, _fxOnly:true, _src:P }, whoKey(P)));
    else add(whoKey(P), `${(P.act || "").replace(/^HO：/, "")} 不発`, "dmgs");
  }
  /* HP0以下・気絶・MP0 の自動判定 */
  Object.entries(S.v).forEach(([key, a]) => {
    if(a.hp <= 0 && !a.dead){
      if(a.zb === 1){ a.zb = 2; a.hp = a.hpMax; a.ko = ""; add(key, "蘇生!(疑似ゾンビ)", "heal"); }
      else { a.dead = true; add(key, "HP0 死亡", "ko"); }
    }
    if(!a.dead && a.hp <= 2 && a.hp > 0 && !a.ko && !a.noKo){ a.ko = "hp"; add(key, "気絶(HP2以下)", "ko"); }
    if(!a.dead && a.mp <= 0 && !a.ko){ a.ko = "mp"; add(key, "気絶(MP0)", "ko"); }
    if(a.ko === "mp" && a.mp >= 1){ a.ko = ""; add(key, "気絶回復", "heal"); }
  });
  return ev;
}
/* 状態の札 */
function simTag(t){ if(!t) return ""; return t.dead ? "死亡" : t.down ? "戦闘不能" : t.ko ? (t.ko === "mp" ? "気絶(MP0)" : "気絶") : t.mad ? "発狂" : ""; }

/* ===== 対象・行動から、結果の行を自動で入れる(結果が空のとき) =====
   対象が複数なら「対象全員」、全員なら「探索者全員」の1行(あとで「1人ずつに分ける」) */
const ATK_RE = /攻撃|弓|杖|ソード|キック|投擲|ナイフ|銛|かぎ爪|爪|クロスボウ|噛み|旋風|^HO：V$|レイピア|反撃|カウンター|魅惑|ライフル|拳銃|斬|殴|突/;
function fxAuto(e, ctx = {}){
  const out = [], act = e.act || "", ok = okRes(e), toks = tgtToks(e.tgt), raw = tgtSplit(e.tgt || "");
  const me = e.ho ? (HO.find(h => h.ho === e.ho) || {}).en?.[0] : e.name;
  const grp = raw.length === 1 && raw[0] === ALL ? ALL : toks.length > 1 ? TG_ALL : toks[0];
  const each = fn => toks.forEach(fn);
  if(act === "戦闘終了") return [{ w:ALL, k:"end", s:"勝利" }];
  if(act === "POW対抗"){ const ws = e.ho ? [me] : toks; return ws.filter(Boolean).map(w => ({ w, k:"pow", ...(e.ho && (e.res === "o" || e.res === "C") ? { v:1 } : e.ho && (e.res === "x" || e.res === "F") ? { v:0 } : {}) })); }   /* 探索者が振ったら本人、敵がしかけたら対象 */
  if(!ok && !isKabau(act) && act !== "SANc") return out;
  if(e.ho === 3 && /HP回復|MP回復/.test(act)) { if(grp) out.push({ w:grp, k:"dbl", s:/MP/.test(act) ? "mp" : "hp" }); }
  else if(e.ho === 21 && /MP回復/.test(act)){ if(grp) out.push({ w:grp, k:"mpU", ...(e.mp ? { v:e.mp * 2 } : {}) }); out.push({ w:me, k:"luck", v:1 }); }
  else if(/装甲付与/.test(act)) { if(grp) out.push({ w:grp, k:"armU", v:3 }); }
  else if(/HPコピー|MPコピー|装甲コピー|技能コピー/.test(act)){ const m = /^([A-Z])→([A-Z])$/.exec((e.tgt || "").trim()); if(m) out.push({ w:m[2], k:"copy", s:/技能/.test(act) ? "skill" : /MP/.test(act) ? "mp" : /装甲/.test(act) ? "arm" : "hp", f:m[1] }); }
  else if(e.ho === 26 && /ゾンビ/.test(act)) each(w => { out.push({ w, k:"st", s:"疑似ゾンビ付与" }); out.push({ w, k:"dmg" }); });   /* DEX×5 と噛みつきの両方に成功したとき */
  else if(e.ho === 9 && /気絶回避/.test(act)) (toks.length ? toks : [me]).forEach(w => out.push({ w, k:"st", s:"気絶回避" }));
  else if(e.ho === 2 && /動物召喚/.test(act)) out.push({ w:me, k:"stk" });                       /* 呼んだ数(1d10)を入れる。今いる数に足す */
  else if(e.ho === 2 && /ダメージ軽減/.test(act)){ out.push({ w:me, k:"stk" }); if(toks[0]) out.push({ w:toks[0], k:"red" }); }   /* 使った動物の数: ストックに「-3」、守った人の軽減に「3」 */
  else if(e.ho === 2 && /動物攻撃/.test(act)) { if(grp) out.push({ w:grp, k:"dodge", ...(ctx.stk2 > 0 ? { d:ctx.stk2 } : {}) }); }   /* ダメージ = 動物の数×1 */
  else if(e.ho === 15 && /保険適用/.test(act)){ out.push({ w:me, k:"stk", v:-1 }); each(w => out.push({ w, k:"sanD" })); }
  else if(e.ho === 15 && /保険起動/.test(act)) out.push({ w:me, k:"set", s:"stk", ...(e.mp ? { v:e.mp } : {}) });   /* 保険起動: ストック = 消費MP(重ねがけはしない) */
  else if(e.ho === 12 && /SAN回復|発狂解除/.test(act)) { if(grp) out.push({ w:grp, k:"sanU" }); }
  else if(e.ho === 20 && /攻撃バフ|宝物/.test(act)) each(w => out.push({ w, k:"st", s:"宝物付与" }));
  else if(e.ho === 6 && /攻撃バフ|机上の空論/.test(act)) each(w => out.push({ w, k:"st", s:"机上の空論付与" }));
  else if(e.ho === 25 && /技能デバフ/.test(act)) each(w => out.push({ w, k:"st", s:e.mp === 1 ? "技能-20%" : "技能-10%" }));
  else if(e.ho === 1 && /SAN軽減/.test(act)) out.push({ w:toks[0] || me, k:"half" });
  else if(e.ho === 13 && /SAN固定/.test(act)) out.push({ w:toks[0] || me, k:"fix5" });
  else if(e.ho === 13 && /発狂変更/.test(act)){ out.push({ w:me, k:"sanD", v:1 }); out.push({ w:me, k:"st", s:"発狂" }); }
  else if(e.ho === 23 && /逆鱗/.test(act)) { if(toks[0]) out.push({ w:toks[0], k:"rev" }); }
  else if(e.ho === 19 && /出目減少/.test(act)) { if(toks[0]) out.push({ w:toks[0], k:"roll" }); }
  else if(act === "SANc") { if(grp) out.push({ w:grp, k:"sanc" }); }
  else if(isKabau(act) && ok){ const pt = toks[0], d = ctx.kbD; out.push({ w:me, k:"dmg", ...(hasV(d) ? { v:d } : {}) }); if(pt && pt !== me) out.push({ w:pt, k:"red", ...(hasV(d) ? { v:d } : {}) }); }   /* 分け合うときは、それぞれの数を直す */
  else if(/応急手当|医学|回復|CBRB/.test(act)) { if(grp) out.push({ w:grp, k:"hpU" }); }
  else if(ATK_RE.test(act) || /^HO：攻撃/.test(act)) { if(grp) out.push({ w:grp, k:"dodge" }); }
  else { const bf = [[/攻撃バフ/, "攻撃↑"], [/移動バフ/, "移動↑"], [/移動阻害/, "移動×"], [/技能デバフ/, "技能↓"], [/ステータス開示/, "開示"], [/行動阻害/, "阻害"]].find(([r]) => r.test(act)); if(bf && grp) out.push({ w:grp, k:"buff", s:bf[1] }); }
  return out;
}
/* 「攻撃↑」などの文字だけだったバフを、状態に(HO20 宝物・HO6 机上の空論・HO25 技能デバフ) */
function migBuff(bs){
  let n = 0;
  bs.forEach(b => b.rounds.forEach(r => r.entries.forEach(e => (e.fx || []).forEach(f => {
    if(f.k !== "buff") return;
    if(e.ho === 20 && f.s === "攻撃↑"){ f.k = "st"; f.s = "宝物付与"; n++; }
    else if(e.ho === 6 && f.s === "攻撃↑"){ f.k = "st"; f.s = "机上の空論付与"; n++; }
    else if(e.ho === 25 && f.s === "技能↓"){ f.k = "st"; f.s = e.mp === 1 ? "技能-20%" : "技能-10%"; n++; }
  }))));
  return n;
}
/* ダメージを「素の値」に戻す(1回だけ。b.raw)。前は宝物・疑似ゾンビ・机上の空論の分を足した数で書いていた。
   備考の「机上の空論8成功」「幸運30✕」などは、机上の空論の結果(e.kj)に移す。戻せなかった行は要確認 */
const KJ_RE = /(?:机上の空論|幸運(?:\/4)?)\s*(\d*)\s*(成功|失敗|✕|×|C|F)/;
let MIG_LOG = [];
function migRaw(bs){
  let n = 0;
  bs.forEach(b => {
    if(b.raw) return;
    simClear();
    const S = simNew(b);
    b.rounds.forEach(r => r.entries.forEach(e => {
      if(isBlank(e)) return;
      const k = whoKey(e), me = S.v[k];
      if(me && me.kj && e.kj === undefined && atkType(e.act, e.ho) && okRes(e)){
        const m = KJ_RE.exec(e.note || "");
        if(m){ e.kj = m[2] === "成功" || m[2] === "C" ? "o" : m[2] === "F" ? "F" : "x"; e.note = (e.note.slice(0, m.index) + e.note.slice(m.index + m[0].length)).replace(/\s+/g, " ").trim(); if(!e.note) delete e.note; }
        else e.kj = "?";                                                 // 記録がない(振ったか分からない)
        n++;
      }
      const AB = PARENT_OK.has(e) ? null : atkBonus(S, e, k);
      if(AB && (AB.add || AB.mul > 1)) (e.fx || []).forEach(f => {
        const p = f.k === "dmg" ? "v" : f.k === "dodge" && f.v === 0 ? "d" : null; if(!p || !hasV(f[p])) return;
        const w = fxKey(f.w); if(w === k) return;
        const foe = !/^ho\d+$/.test(w), mul = foe ? AB.mul : 1, old = +f[p], raw = (old - AB.add) / mul;
        if(/(\d+)\s*点?\s*\+\s*\d+\s*点?\s*=/.test(e.note || "") && +RegExp.$1 === old) return;   // 「4点+2点=6点」の行は、もう素の値
        if(Number.isInteger(raw) && raw > 0){ f[p] = raw; n++; MIG_LOG.push(`${b.title} ${r.n}R ${whoName(e)} ${e.act}: ${old} → ${raw}(${AB.src.join("・")})`); }
        else { e.chk = `ダメージ${old}を素の値に戻せませんでした(${AB.src.join("・")})`; n++; MIG_LOG.push(`${b.title} ${r.n}R ${whoName(e)} ${e.act}: ${old} 戻せず(${AB.src.join("・")})`); }
      });
      simStep(S, e, k);
    }));
    b.raw = 1; n++;
  });
  simClear();
  return n;
}
/* 前の形(符号つきの増減)を、減少・回復に分けた形へ。O・Sで変えた行は「元の成否」と「最終の成否」に */
function migKinds(bs){
  let n = 0;
  bs.forEach(b => b.rounds.forEach(r => r.entries.forEach(e => {
    (e.fx || []).forEach(f => {
      if((f.k === "hp" || f.k === "mp" || f.k === "san") && hasV(f.v)){ const up = +f.v > 0; f.k = f.k + (up ? "U" : "D"); f.v = Math.abs(+f.v); n++; }
      else if(f.k === "arm" && hasV(f.v)){ f.k = +f.v > 0 ? "armU" : "armD"; f.v = Math.abs(+f.v); n++; }
      else if(f.k === "hp" || f.k === "mp" || f.k === "san"){ f.k = f.k + (/回復/.test(e.act || "") || f.k === "hp" ? "U" : "D"); n++; }
    });
    if(e.cv && !e.res0 && (e.res === "x" || e.res === "F")){ e.res0 = e.res; e.res = "o"; n++; }
  })));
  return n;
}

/* ===== 前の書き方(備考の文)から、結果へ移す(1回だけ) =====
   読み取れた部分は備考から消す。読み取れなかった・迷う行は「要確認」(e.chk) */
const NOTE_SYS = [/(?:[A-Z]の)?SAN\s*[+\-−]\s*\d+/g, /〇\s*[+-]\s*\d+/g, /ダメージ\s*[：:]?\s*\d+(?:\s*\+\s*\d+)*\s*点?/g, /回復量\s*\+?\s*\d+/g, /MP\s*\+?\s*\d+\s*回復/g, /MP\d+→\d+/g, /\d+点回復/g, /HP\s*\+\s*\d+/g, /(?:^|(?=[\s　]))\d+回復/g,
  /装甲\s*[+-]\s*\d+/g, /[^\s　]*装甲消滅/g, /回避[\/\d]*\s*(?:成功|失敗|C|F)/g, /ショックロール(?:成功|失敗|C|F)/g, /(?:MP|HP|装甲)コピー/g, /自動気絶/g, /(?:Ominous|\bO)で成功(?:判定へ)?/g, /(?:Stardust|\bS)で成功に?/g, /SANcにて発狂へ/g];
function migFx(bs){
  let n = 0;
  bs.forEach(b => b.rounds.forEach(r => r.entries.forEach(e => {
    if(e.fx) return;
    n++; const fx = [], k = whoKey(e), act = e.act || "", me = fxTok(k);
    const note = (e.note || "").replace(/[Ａ-Ｚ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/ｼｮｯｸﾛｰﾙ/g, "ショックロール");
    let chk = false;
    const dodgeO = (e.res === "o" || e.res === "C") && /(?:Ominous|(?:^|[^A-Za-z])O)で成功/.test(note);   // 成功した攻撃の行の O は、対象の回避を成功にしたもの
    if(!dodgeO){ if(/(?:Ominous|(?:^|[^A-Za-z])O)で成功/.test(note)) e.cv = "O"; else if(/(?:Stardust|(?:^|[^A-Za-z])S)で成功/.test(note)) e.cv = "S"; }
    const tg = tgKeys(e), tgTok = tg.map(fxTok);
    const push = (key, f) => { const w = fxTok(key); if(!w){ chk = true; return; } fx.push({ w, ...f }); };
    if(/SAN回復|発狂解除/.test(act)){
      const m = /SAN\s*\+\s*(\d+)|回復量\s*\+?\s*(\d+)|(\d+)\s*点/.exec(note);
      tg.forEach(t => push(t, m ? { k:"san", v:+(m[1] || m[2] || m[3]) } : { k:"san" })); if(!m && e.res !== "x") chk = true;
    } else {
      plPopsLegacy(e, k, tg).forEach(x => {
        const m = /^(HP|MP|SAN)([+-])(\d+)$/.exec(x.t), sg = m && (m[2] === "-" ? -1 : 1);
        if(x.c === "dmg" && m) push(x.who, { k:"dmg", v:+m[3] });
        else if(m) push(x.who, { k:m[1].toLowerCase(), v:sg * m[3] });
        else if(x.t === "HP回復" || x.t === "MP回復"){
          const s = x.t[0] === "H" ? "hp" : "mp";
          const hv = /(?:HP|MP)\s*\+\s*(\d+)|回復量\s*\+?\s*(\d+)|(\d+)\s*(?:点|回復)/.exec(note);
          if(e.ho === 3) push(x.who, { k:"dbl", s }); else if(e.ho === 21 && e.mp && s === "mp") push(x.who, { k:"mp", v:e.mp * 2 }); else if(hv) push(x.who, { k:s, v:+(hv[1] || hv[2] || hv[3]) }); else { push(x.who, { k:s }); chk = true; }
        }
        else if(/^装甲([+-])(\d+)$/.test(x.t)){ const a = /^装甲([+-])(\d+)$/.exec(x.t); push(x.who, { k:"arm", v:(a[1] === "-" ? -1 : 1) * a[2] }); }
        else if(x.t === "装甲0") push(x.who, { k:"set", s:"arm", v:0 });
        else if(x.c === "maru"){ const a = /〇([+-]\d+)/.exec(x.t); if(a) push(x.who, { k:"maru", v:+a[1] }); }
        else if(x.t === "回避!") push(x.who, { k:"dodge", v:1 });
        else if(x.c === "buff" && x.t !== "かばう!") push(x.who, { k:"buff", s:x.t });
      });
      if(e.ho === 3 && /MP7→\d+|MP\d+→\d+/.test(note) && !fx.some(f => f.k === "dbl")) tg.forEach(t => push(t, { k:"dbl", s:"mp" }));
      if(/MPコピー|HPコピー|装甲コピー/.test(act)){ const m = /^([A-Z])→([A-Z])$/.exec((e.tgt || "").trim()); if(m) fx.push({ w:m[2], k:"copy", s:/MP/.test(act) ? "mp" : /装甲/.test(act) ? "arm" : "hp", f:m[1] }); }
    }
    const dmgTo = (fx.find(f => f.k === "dmg") || {}).w || tgTok[0];
    if(/回避[\/\d]*\s*(?:失敗|F)/.test(note) && tgTok[0] && !fx.some(f => f.k === "dodge")) fx.push({ w:tgTok[0], k:"dodge", v:dodgeO ? 1 : 0 });
    const sh = /ショックロール(成功|失敗|C|F)/.exec(note); if(sh && dmgTo) fx.push({ w:dmgTo, k:"shock", v:/成功|C/.test(sh[1]) ? 1 : 0 });
    if(/自動気絶/.test(note)) fx.push({ w:isKabau(act) ? me : dmgTo, k:"st", s:"気絶" });
    if(/発狂へ/.test(note)) fx.push({ w:me, k:"st", s:"発狂" });
    if(/(?:^|[\s　])死$/.test(note) && tgTok[0]){ fx.push({ w:tgTok[0], k:"st", s:"戦闘不能" }); }
    /* 備考から、システムの文言を消す */
    let rest = note.replace(/[\s　]*\/[\s　]*$/, ""); NOTE_SYS.forEach(re => { rest = rest.replace(re, " "); });
    rest = rest.replace(/(?:^|[\s　])死$/, " ").replace(/(?:^|[\s　])\d+\s*点(?=$|[\s　])/g, " ").replace(/\d+\s*\+\s*\d+(?=$|[\s　])/g, " ")
      .replace(/[\s　]*→[\s　]*(?=$|[\s　])/g, " ").replace(/^[\s　→、]+|[\s　→、]+$/g, "").replace(/[\s　]{2,}/g, " ").trim();
    if(fx.some(f => f.k === "dmg") && tg.length > 1) chk = true;       // 複数の対象へのダメージ(全員同じか要確認)
    if(!/宝探し/.test(act) && /点|ダメ|死|気絶|ショック|HP|MP|SAN|回避|回復/.test(rest)) chk = true;   // システムで扱う言葉が残っている
    e.fx = fx; if(rest) e.note = rest; else delete e.note;
    if(chk) e.chk = true;
  })));
  return n;
}

/* 対象の欄 → キー(盤面の情報なしで。探索者は ho番号、ほかは n:名前) */
function tgKeys(e){
  const out = [];
  tgtSplit(e.tgt || "").forEach(t => {
    if(t === ALL){ out.push(...allKeys()); return; }
    if(isHoTok(t)){ t.replace(/\(\d+\)$/, "").split("→").forEach(g => [...g].forEach(ch => { const h = hoByInit(ch); if(h) out.push("ho" + h.ho); })); return; }
    const h = hoByName(t); out.push(h ? "ho" + h.ho : "n:" + t);
  });
  return [...new Set(out)];
}

/* 対象の探索者は頭文字にそろえる(「Xenon」「kay」「HO9」と書いても頭文字に。続く頭文字は「XK」のように1つにまとめる)。
   再生の画面では、頭文字を探索者名に戻して表示する */
const PC_TYPO = { key:"kay", albart:"albert" };                                // レシートに残っていた打ち間違い
function hoByName(t){ let s = t.trim().toLowerCase(); s = PC_TYPO[s] || s; const n = s.replace(/\s/g, ""); return HO.find(h => h.pc.toLowerCase() === s || "ho" + h.ho === n) || HO.find(h => h.en.toLowerCase() === s); }   /* 探索者名・HO番号・HOの名前(Bash など) */
function normTgt(v){
  if(!v) return v;
  v = v.replace(/[Ａ-Ｚａ-ｚ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
  const out = [];
  tgtSplit(v).forEach(t => {
    if(t.includes("→") && !isHoTok(t)){ const ps = t.split("→").map(x => x.trim()); if(ps.every(x => hoByName(x) || /^[A-Z]+$/.test(x))) t = ps.map(x => hoByName(x) ? hoByName(x).en[0] : x).join("→"); }
    else if(/^(?:探索者|PC|ＰＣ|味方)?全員$|^(?:all|ALL)$/.test(t.normalize("NFKC").trim())) t = ALL;
    else {
      t = t.normalize("NFKC").trim();
      if(/^[A-Z](?:\s+[A-Z])+$/.test(t)) t = t.replace(/\s+/g, "");                     // 「E Z O」→「EZO」
      const h = hoByName(t), pv = out[out.length - 1], pm = pv && !isHoTok(pv) && /^(.*?\D)([A-Z]?\d+)$/.exec(pv);
      if(h) t = h.en[0];
      else if(pm && /^[A-Z]?\d+$/.test(t) && (/^\d+$/.test(t) === /^\d+$/.test(pm[2]))) t = pm[1] + t;   // 「ノオリ1、2」→ ノオリ2、「村民C1、C3」→ 村民C3
    }
    const last = out[out.length - 1];
    if(/^[A-Z]+$/.test(t) && last && /^[A-Z]+$/.test(last) && [...t].every(c => hoByInit(c))) out[out.length - 1] = [...new Set(last + t)].join("");
    else out.push(t);
  });
  return out.join("、");
}
function tgtNames(v){                                         // 再生用: 頭文字 → 探索者名
  return tgtSplit(v || "").map(t => {
    if(t === ALL) return "探索者全員";
    if(!isHoTok(t)) return t;
    const m = t.match(/^(.*?)(\(\d+\))?$/);
    return m[1].split("→").map(g => [...g].map(c => (hoByInit(c) || {}).pc || c).join("・")).join("→") + (m[2] || "");
  }).join("、");
}
function load(){ if(rcpFs()) return; try { const v = JSON.parse(localStorage.getItem(KEY) || "null"); if(v && Array.isArray(v.battles)) db = v; } catch(e){} let n = normAll(db.battles, !db.hokenV1); if(!db.hokenV1){ db.hokenV1 = true; n++; } if(n) save(); }   /* 保険適用の自動追加は最初の1回だけ(消した行が復活しないように) */
function save(){
  if(rcpFs()){ rcpPush(); return; }
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch(e){ toast("保存できませんでした(容量不足かもしれません)"); }
}
/* ===== DB(Firestore)との同期 =====
   receipts/<ID> = { title, order, kind, raw, rounds, start, foes, updatedAt }。1レシートを1つの文書にまとめて保存する
   変わった戦闘だけ書き込む(届いた内容と比べる)。ほかの人の変更は届いたら描き直す */
let rcpOn = false, rcpRemote = {}, rcpErr = false, rcpOld = false;
/* データの形の版。古いページ(開きっぱなしのタブ・古いキャッシュ)が新しい項目(敵のDEX・開始位置・追記など)を知らずに
   上書きして消さないように、保存のときに必ず付ける。Firestore のルールで、これより古い版の書き込みは断る。
   データの形を変えたら、ここと firestore.rules の数を一緒に上げる */
const RCP_V = 6;
const rcpFs = () => rcpOn && typeof fbCtx !== "undefined" && !!fbCtx;
const rcpBody = b => ({ v:RCP_V, title:b.title, order:b.order || 0, ...(b.kind === "ex" ? { kind:"ex" } : {}), ...(b.raw ? { raw:1 } : {}), rounds:b.rounds, ...(b.start ? { start:b.start } : {}), ...(Array.isArray(b.foes) ? { foes:b.foes } : {}), ...(b.stage ? { stage:b.stage } : {}) });
function rcpPush(){
  if(rcpOld){ toast("このページは古い版です。保存する前に、ページを再読み込みしてください"); return; }
  const { fs, db:fdb } = fbCtx;
  db.battles.forEach((b, i) => {
    if(!b.order) b.order = Date.now() + i;
    const s = JSON.stringify(rcpBody(b)); if(rcpRemote[b.id] === s) return;
    rcpRemote[b.id] = s;
    fs.setDoc(fs.doc(fdb, "receipts", b.id), { ...JSON.parse(s), updatedAt:fs.serverTimestamp() })
      .catch(() => { delete rcpRemote[b.id]; toast("保存できませんでした(DBに接続できないか、書き込みが許可されていません)"); });
  });
}
function rcpDelete(id){
  if(!rcpFs()) return;
  const { fs, db:fdb } = fbCtx;
  fs.deleteDoc(fs.doc(fdb, "receipts", id)).then(() => { delete rcpRemote[id]; }).catch(() => { toast("削除できませんでした(レシートの削除は管理者だけができます)"); rcpRemote = {}; });
}
function rcpSub(){
  if(rcpOn || typeof fbCtx === "undefined" || !fbCtx) return;
  rcpOn = true;
  const { fs, db:fdb } = fbCtx;
  fs.onSnapshot(fs.collection(fdb, "receipts"), snap => {
    rcpErr = false;
    if(snap.docs.some(q => (q.data().v || 0) > RCP_V) && !rcpOld){ rcpOld = true; toast("レシートが新しい版で保存されています。ページを再読み込みしてください(このままでは保存しません)"); }
    const list = snap.docs.map(q => { const x = q.data(); const st = svClean(x.start); return { id:q.id, title:String(x.title || "レシート"), order:x.order || 0, ...(x.kind === "ex" ? { kind:"ex" } : {}), ...(x.raw ? { raw:1 } : {}), rounds:Array.isArray(x.rounds) ? x.rounds : [], ...(st ? { start:st } : {}), ...(Array.isArray(x.foes) ? { foes:x.foes.filter(f => f && typeof f.n === "string").map(foeClean) } : {}), ...(stgClean(x.stage) ? { stage:stgClean(x.stage) } : {}) }; })
      .sort((a, c) => a.order - c.order || a.title.localeCompare(c.title, "ja"));
    rcpRemote = {}; list.forEach(b => { rcpRemote[b.id] = JSON.stringify(rcpBody(b)); });
    db.battles = list;
    if(normAll(list, false) && typeof myUid !== "undefined" && myUid) rcpPush();   /* 表記の統一(対象の探索者は頭文字など)。書き換えたら保存し直す */
    if(!B()){ cur = db.battles[0]?.id || null; rnd = 0; }
    draw();
  }, () => { rcpErr = true; draw(); });
}
const B = () => db.battles.find(b => b.id === cur);
const isEx = b => !!b && b.kind === "ex";
/* ラウンドの名前: 戦闘は「1R」、探索はシーンの名前 */
const rLab = (b, rn) => { if(!isEx(b)) return `${rn}R`; const r = b.rounds.find(x => x.n === rn); return r && r.name || `シーン${rn}`; };
/* 探索: 行の場所(割り込みは、ぶら下がっている行の場所) */
function effLocs(r){ let cur = ""; return r.entries.map(e => { if(!e.sub) cur = e.loc || ""; return e.loc || cur; }); }
function bRenum(){ db.battles.forEach((b, i) => { b.order = i + 1; }); }
const uid = () => Math.random().toString(36).slice(2, 10);
const RES_TXT = { o:"〇", x:"✕", C:"C", F:"F" };

/* ===== 表示 ===== */
const whoName = e => e.ho ? hoOf(e.ho)?.pc || ("HO" + e.ho) : (e.name || "");
const whoKey = e => e.ho ? "ho" + e.ho : "n:" + (e.name || "");
function whoCell(e){
  if(e.ho){ const h = hoOf(e.ho); return `${faceHtml(e.ho)}<span class="tx"><span class="rx-hon">HO${e.ho}</span><span class="nm">${esc(h ? h.pc : "")}</span></span>`; }
  return `<span class="nm">${esc(e.name || "—")}</span><span class="tag">敵・NPC</span>`;
}
function shown(e){
  if(ui.chk && !e.chk) return false;
  if(!ui.sub && e.sub) return false;
  if(ui.who && whoKey(e) !== ui.who) return false;
  if(ui.res && e.res !== ui.res) return false;
  if(ui.q){ const t = [e.act, e.tgt, e.note, whoName(e)].join(" ").toLowerCase(); if(!t.includes(ui.q.toLowerCase())) return false; }
  return true;
}
function rowHtml(e, r, i){
  const h = e.ho ? hoOf(e.ho) : null, c = h ? ` style="--c:${h.hex}"` : "";
  const mv = e.from || e.to ? `${esc(e.from || "")}${e.to ? " → " + esc(e.to) : ""}` : "";
  return `<tr class="${e.chk ? "chkr " : ""}${e.sub ? "subr " : ""}${lv(e) >= 3 ? "l2 l3 " : lv(e) >= 2 ? "l2 " : ""}${e.res === "C" ? "rC" : e.res === "F" ? "rF" : ""}"${c} data-r="${r.n}" data-i="${i}">
    <td class="n">${i + 1}</td><td class="dex">${esc(e.dex ?? "")}</td><td class="who">${whoCell(e)}</td><td class="mv">${mv}</td>
    <td class="mp">${e.mp ?? ""}</td><td class="act">${e.ho && /^HO/.test(e.act || "") ? `<button type="button" class="abl" data-abil="${e.ho}" title="${esc(abilTip(e.ho))}">${esc(e.act)}</button>` : esc(e.act || "")}${e.mp ? `<span class="mpi">MP${e.mp}</span>` : ""}</td><td class="roll">${e.pre ? `<span class="pre${okRes({ res:e.pre.res }) ? "" : " ng"}">${esc(preText(e.pre))}</span>` : ""}${e.roll ?? ""}${ROLLADJ.has(e) ? `<span class="radj">→${ROLLADJ.get(e)}</span>` : ""}</td>
    <td class="res">${e.res0 && e.res0 !== e.res ? `<span class="rb ${e.res0} was">${RES_TXT[e.res0] || esc(e.res0)}</span><span class="ar">→</span>` : ""}${e.res ? `<span class="rb ${e.res}">${RES_TXT[e.res] || esc(e.res)}</span>` : PARENT_OK.has(e) ? (PARENT_OK.get(e) ? `<span class="rb o">成功</span>` : `<span class="rb x">不発</span>`) : ""}</td><td class="tgt">${tgtHtml(e.tgt)}</td><td class="note${PARENT_OK.get(e) === false ? " ng" : ""}">${fxChips(e)}${e.note ? `<span class="nt">${esc(e.note)}</span>` : ""}</td></tr>`;
}
function draw(){
  { const del = document.getElementById("b-del"); if(del) del.hidden = rcpFs() && typeof isAdmin === "function" && !isAdmin(); }
  simClear(); svMark();
  const sel = document.getElementById("bsel");
  sel.innerHTML = db.battles.length ? db.battles.map(b => `<option value="${b.id}"${b.id === cur ? " selected" : ""}>${isEx(b) ? "探索" : "戦闘"}｜${esc(b.title)}</option>`).join("") : `<option value="">(レシートがありません)</option>`;
  const b = B(), ex = isEx(b);
  ["b-ren", "b-del", "b-exp", "b-add", "b-stg"].forEach(id => document.getElementById(id).disabled = !b);
  stgPanDraw();
  { const i = db.battles.indexOf(b); document.getElementById("b-mvu").disabled = !b || i <= 0; document.getElementById("b-mvd").disabled = !b || i >= db.battles.length - 1; }
  document.getElementById("rtb").classList.toggle("ex", ex);
  const tabs = document.getElementById("tabs"), tb = document.getElementById("tb");
  if(!b){ tabs.innerHTML = ""; tb.innerHTML = `<tr><td class="rx-empty" colspan="10">「＋ 新しいレシート」か「読み込み」から始めてください。</td></tr>`; document.getElementById("sum").textContent = ""; return; }
  if(rnd && !b.rounds.some(r => r.n === rnd)) rnd = b.rounds.length ? b.rounds[b.rounds.length - 1].n : 0;
  tabs.innerHTML = `<button class="tab${rnd === 0 ? " on" : ""}" data-rnd="0">すべて</button>`
    + b.rounds.map(r => `<button class="tab${r.n === rnd ? " on" : ""}" data-rnd="${r.n}">${esc(rLab(b, r.n))}</button>`).join("")
    + `<button class="tab add" id="b-nr">＋ 次の${ex ? "シーン" : "ラウンド"}</button>` + (ex && rnd ? `<button class="tab add" id="b-rs">シーンの名前を変える</button>` : "")
    + (rnd ? `<span class="rdel"><button class="tab add" id="b-rblank" title="まだ記録していない空の枠だけを消します">空の枠を消す</button><button class="tab add danger" id="b-rclr" title="この${ex ? "シーン" : "ラウンド"}の行をすべて消します(タブは残す)">行を全部消す</button><button class="tab add danger" id="b-rdel" title="この${ex ? "シーン" : "ラウンド"}をタブごと消します。あとのものは番号が1つずつ詰まります">${ex ? "シーン" : "ラウンド"}ごと消す</button></span>` : "");
  /* 行動者の絞り込み(この戦闘に出てくる人だけ) */
  const people = new Map();
  b.rounds.forEach(r => r.entries.forEach(e => { const k = whoKey(e); if(!people.has(k)) people.set(k, e); }));
  const ord = [...people.entries()].sort((a, b2) => (a[1].ho ? a[1].ho : 100) - (b2[1].ho ? b2[1].ho : 100));
  document.getElementById("f-who").innerHTML = `<option value="">行動した人: 全員</option>` + ord.map(([k, e]) => `<option value="${esc(k)}"${k === ui.who ? " selected" : ""}>${e.ho ? "HO" + e.ho + " " : ""}${esc(whoName(e))}</option>`).join("");
  /* 表 */
  ROLLADJ = rollAdj(b); annotateTree(b);
  { const S = simNew(b); b.rounds.forEach(r => r.entries.forEach(e => { if(!isBlank(e)) simStep(S, e, whoKey(e)); })); BON = S.bon; }   /* ダメージの補正(表の札に出す) */
  const rs = rnd ? b.rounds.filter(r => r.n === rnd) : b.rounds;
  let h = "", cnt = 0, c = 0, f = 0;
  rs.forEach(r => {
    const vis = r.entries.map((e, i) => [e, i]).filter(([e]) => shown(e));
    if(rnd === 0) h += `<tr class="rhead"><td colspan="10">◆ ${esc(rLab(b, r.n))} <span class="rx-sub">${r.entries.length}${ex ? "行" : "カウント"}</span></td></tr>`;
    const one = ([e, i]) => { h += rowHtml(e, r, i); cnt++; if(e.res === "C") c++; if(e.res === "F") f++; };
    if(ex){                                                     /* 探索: シーンの中を場所ごとに(場所は出てきた順) */
      const L = effLocs(r), g = new Map(); vis.forEach(x => { const k = L[x[1]]; if(!g.has(k)) g.set(k, []); g.get(k).push(x); });
      g.forEach((list, k) => { if(g.size > 1 || k) h += `<tr class="lhead"><td colspan="10">▸ ${esc(k || "場所なし")} <span class="rx-sub">${list.length}行</span></td></tr>`; list.forEach(one); });
    } else vis.forEach(one);
    if(!vis.length && rnd) h += `<tr><td class="rx-empty" colspan="10">${r.entries.length ? "絞り込みに当てはまる行がありません" : `まだありません。「＋ ${ex ? "行" : "カウント"}を記録」から入力してください。`}</td></tr>`;
  });
  tb.innerHTML = h || `<tr><td class="rx-empty" colspan="10">${ex ? "シーン" : "ラウンド"}がありません。「＋ 次の${ex ? "シーン" : "ラウンド"}」から始めてください。</td></tr>`;
  document.getElementById("sum").innerHTML = `表示中 <b>${cnt}</b>${ex ? "行" : "カウント"} ／ C <b>${c}</b> ／ F <b>${f}</b>`;
  document.getElementById("b-add").textContent = ex ? "＋ 行を記録" : "＋ カウントを記録";
  document.getElementById("addbar").hidden = !rnd;
  { const bi = document.getElementById("b-ini"), r = b.rounds.find(x => x.n === rnd); bi.hidden = ex || !rnd; bi.classList.toggle("pri", !!r && !r.entries.length); }
}

/* ===== 1カウントの入力 ===== */
let edAt = null;                                             // { r:ラウンド番号, i:行の位置(新規は null), at:挿入位置 }
let edRes = "";
function datalists(b){
  const names = new Set(), acts = new Map();
  HO.forEach(h => names.add(h.pc));
  b.rounds.forEach(r => r.entries.forEach(e => { if(e.name) names.add(e.name); if(e.act) acts.set(e.act, (acts.get(e.act) || 0) + 1); }));
  ["HO", "投擲", "杖", "弓", "ソード", "キック", "全力移動", "移動", "応急手当", "精神分析", "宝探し(目星)", "回避", "かばう", "ディレイ"].forEach(a => acts.set(a, (acts.get(a) || 0)));
  document.getElementById("dl-names").innerHTML = [...names].map(n => `<option value="${esc(n)}">`).join("");
}
/* 行動の選択パネル: 上に「この人の能力・行動」(全戦闘で使ったもの)、下に「よく使う行動」。入力した文字で絞り込み */
function actDraw(){
  const k = curKey(), q = document.getElementById("e-act").value.trim().toLowerCase(), hit = a => !q || a.toLowerCase().includes(q);
  const ho = k.startsWith("ho") ? +k.slice(2) : 0, h = HO.find(x => x.ho === ho);
  /* この人が全部の戦闘で使った行動(多い順) */
  const me = new Map();
  db.battles.forEach(bt => bt.rounds.forEach(r => r.entries.forEach(e => { if(e.act && whoKey(e) === k) me.set(e.act, (me.get(e.act) || 0) + 1); })));
  const used = [...me.entries()].sort((a, c) => c[1] - a[1] || a[0].localeCompare(c[0], "ja")).map(x => x[0]);
  /* 能力: 決まった候補 + この人が使ったことのあるほかの「HO…」(例: ジョーカーの「HO：V」) */
  const abil = ho ? [...new Set([...(ACT_HO[ho] || []), ...used.filter(a => /^HO/.test(a))])] : [];
  const mine = used.filter(a => !/^HO/.test(a));
  const common = ACT_COMMON.filter(a => !mine.includes(a));
  const cur = document.getElementById("e-act").value;
  const chip = (a, cls = "") => `<button type="button" data-act="${esc(a)}" class="${cls} ${a === cur ? "on" : ""}">${esc(a)}</button>`;
  const none = `<span class="hint">なし</span>`;
  document.getElementById("act-h0").textContent = h ? `HO${ho} ${h.pc} の能力` : "";
  document.getElementById("act-ab").innerHTML = abil.filter(hit).map(a => chip(a, "ab")).join("") || (ho ? none : "");
  document.getElementById("act-ab").hidden = document.getElementById("act-h0").hidden = !ho;
  document.getElementById("act-h1").textContent = h ? "この人がよく使う行動" : (k !== "n:" ? `${k.slice(2)} がよく使う行動` : "この人がよく使う行動");
  document.getElementById("act-me").innerHTML = mine.filter(hit).map(a => chip(a)).join("") || none;
  document.getElementById("act-all").innerHTML = common.filter(hit).map(a => chip(a)).join("") || none;
}
function actToggle(open){
  const pn = document.getElementById("act-pn"), on = open ?? pn.hidden;
  pn.hidden = !on; document.getElementById("act-tg").setAttribute("aria-expanded", on);
  if(on) actDraw();
}
function whoOptions(b){
  foeSync(b); const enemies = new Set(foeNames(b)); b.rounds.forEach(r => r.entries.forEach(e => { if(!e.ho && e.name) enemies.add(e.name); }));
  return `<optgroup label="探索者(HO)">${HO.map(h => `<option value="ho${h.ho}">HO${h.ho} ${esc(h.pc)}</option>`).join("")}</optgroup>`
    + `<optgroup label="敵・NPC・イベント"><option value="free">(名前を入力する)</option>${[...enemies].map(n => `<option value="n:${esc(n)}">${esc(n)}</option>`).join("")}</optgroup>`;
}
/* その人の、この戦闘でのDEXと最後の位置 */
function lastOf(b, key, beforeRound){
  let dex = null, pos = null;
  b.rounds.forEach(r => { if(beforeRound !== undefined && r.n > beforeRound) return; r.entries.forEach(e => { if(whoKey(e) !== key) return; if(e.dex !== undefined && e.dex !== null && !e.sub) dex = e.dex; if(e.to || e.from) pos = e.to || e.from; }); });
  return { dex, pos };
}
/* 枠だけ作ってまだ書いていない行(行動・出目・成否・対象・備考・移動後がどれも空) */
const isBlank = e => !e.act && e.roll === undefined && !e.res && !e.tgt && !e.note && !e.to && !(e.fx && e.fx.length);
const firstBlank = (r, from = 0) => r.entries.findIndex((e, i) => i >= from && isBlank(e));
/* 次に動きそうな人: 前のラウンドの順番で、このラウンドにまだ出ていない人 */
function nextWho(b, r){
  const prev = b.rounds.filter(x => x.n < r.n).pop(); if(!prev) return null;
  const done = new Set(r.entries.filter(e => !e.sub && !isBlank(e)).map(whoKey));
  const e = prev.entries.find(x => !x.sub && !done.has(whoKey(x)));
  return e ? whoKey(e) : null;
}
function openEd(rn, i, at){
  const b = B(), r = b.rounds.find(x => x.n === rn); if(!r) return;
  edAt = { r:rn, i, at };
  datalists(b);
  const sel = document.getElementById("e-who"); sel.innerHTML = whoOptions(b);
  const e = i !== null ? r.entries[i] : {}, ex = isEx(b), unit = ex ? "行" : "カウント";
  document.getElementById("ed").classList.toggle("ex", ex);
  document.getElementById("ed-t").textContent = i !== null ? `${rLab(b, rn)} の ${i + 1}${unit}目を${isBlank(e) ? "記録" : "直す"}` : `${rLab(b, rn)} の${unit}を記録`;
  { const ls = new Set(); db.battles.forEach(x => isEx(x) && x.rounds.forEach(y => y.entries.forEach(z => { if(z.loc) ls.add(z.loc); }))); document.getElementById("dl-locs").innerHTML = [...ls].map(v => `<option value="${esc(v)}">`).join(""); }
  let key = i !== null ? whoKey(e) : (ex ? (r.entries.filter(x => !x.sub && !isBlank(x)).at(-1) ? whoKey(r.entries.filter(x => !x.sub && !isBlank(x)).at(-1)) : "ho1") : (nextWho(b, r) || "ho1"));
  if(key.startsWith("n:") && !e.ho && i === null && !key.slice(2)) key = "free";
  sel.value = key.startsWith("n:") && ![...sel.options].some(o => o.value === key) ? "free" : key;
  document.getElementById("e-name").value = !e.ho && e.name ? e.name : key.startsWith("n:") ? key.slice(2) : "";
  const fill = (id, v) => document.getElementById(id).value = v ?? "";
  fill("e-loc", i !== null ? e.loc : (ex ? (effLocs(r).filter(Boolean).at(at !== undefined && at !== null ? Math.max(0, at - 1) : -1) || "") : ""));
  if(i !== null){ fill("e-dex", e.dex); fill("e-from", e.from); fill("e-to", e.to); fill("e-mp", e.mp); fill("e-act", e.act); fill("e-roll", e.roll); fill("e-tgt", e.tgt); fill("e-note", e.note); document.getElementById("e-sub").checked = !!e.sub; document.getElementById("e-subd").value = String(Math.min(3, Math.max(1, lv(e)))); edRes = e.res0 || e.res || ""; }
  else { ["e-dex","e-from","e-to","e-mp","e-act","e-roll","e-tgt","e-note"].forEach(id => fill(id, "")); document.getElementById("e-sub").checked = false; document.getElementById("e-subd").value = "1"; edRes = ""; autoFill(); }
  ["e-up","e-down","e-ins","e-insub","e-del"].forEach(id => document.getElementById(id).hidden = i === null);
  edFx = i !== null ? JSON.parse(JSON.stringify(e.fx || [])) : []; edCv = i !== null ? e.cv || "" : ""; edCvTo = i !== null && e.cv ? e.res || "o" : ""; edKj = i !== null ? e.kj || "" : ""; edAutoSig = "";
  document.getElementById("e-chk").checked = !!(i !== null && e.chk); document.getElementById("e-chkm").value = i !== null && typeof e.chk === "string" ? e.chk : "";
  { const sv = (i !== null && e.sanc || "").split("/"); document.getElementById("e-sanc0").value = sv[0] || ""; document.getElementById("e-sanc1").value = sv[1] || ""; }
  syncWho(); drawRes(); tgtToggle(false); actToggle(false); cvDraw(); fxDraw(); sancShow();
  document.getElementById("ed").hidden = false; kbHint();
  setTimeout(() => (i === null ? document.getElementById("e-act") : document.getElementById("e-who")).focus(), 30);
}
function curKey(){ const v = document.getElementById("e-who").value; return v === "free" ? "n:" + document.getElementById("e-name").value.trim() : v; }
function autoFill(){                                          // 新規のとき: DEXと移動「前」を、その人の前回から入れる
  if(edAt.i !== null) return;
  const b = B(), k = curKey(); if(k === "n:") return;
  const lo = lastOf(b, k), fo = foeOf(b, k), dex = lo.dex ?? (fo && hasV(fo.dex) ? fo.dex : null), pos = lo.pos || fo?.pos || null;
  if(!document.getElementById("e-dex").value && dex !== null && !document.getElementById("e-sub").checked) document.getElementById("e-dex").value = dex;
  const p0 = pos || (k.startsWith("ho") ? svStartPos(b, +k.slice(2)) : "");
  if(!document.getElementById("e-from").value && p0) document.getElementById("e-from").value = p0;
}
function abLine(){                                            // 入力中の行動者の能力を1行で(押すと全文)
  const k = curKey(), el = document.getElementById("ab-line"); if(!el) return;
  const ho = k.startsWith("ho") ? +k.slice(2) : 0, a = ABIL[ho];
  el.innerHTML = a ? `能力: ${esc(a.skill)} ／ ターン消費${esc(a.turn)} ／ 範囲${esc(a.range)} <button type="button" class="rx-lnk" data-abil="${ho}">全文</button>` : "";
}
function syncWho(){
  abLine(); if(!document.getElementById("act-pn").hidden) actDraw(); document.getElementById("e-namew").style.visibility = document.getElementById("e-who").value === "free" ? "visible" : "hidden"; }
function drawRes(){
  if(typeof cvDraw === "function" && document.getElementById("e-cv")) setTimeout(cvDraw);
  document.querySelectorAll("#e-res button").forEach(b => b.classList.toggle("on", b.dataset.r === edRes));
  const v = +document.getElementById("e-roll").value, h = document.getElementById("res-hint");
  h.textContent = v >= 1 && v <= 5 ? "出目1〜5: クリティカルかもしれません" : v >= 96 && v <= 100 ? "出目96〜100: ファンブルかもしれません" : "";
}
function readEd(preview){
  const g = id => document.getElementById(id).value.trim(), k = curKey(), e = {};
  if(k.startsWith("ho")) e.ho = +k.slice(2); else if(k.slice(2)) e.name = k.slice(2);
  const dex = g("e-dex"); if(dex) e.dex = dex === "?" || dex === "？" ? "?" : isNaN(+dex) ? dex : +dex;
  const ex = isEx(B());
  (ex ? ["loc","act","tgt","note"] : ["from","to","act","tgt","note"]).forEach(f => { const v = g("e-" + f); if(v) e[f] = v; });
  if(ex) delete e.dex;
  const mp = g("e-mp"); if(mp !== "") e.mp = +mp;
  const roll = g("e-roll"); if(roll !== "") e.roll = +roll;
  if(edRes) e.res = edRes;
  if(document.getElementById("e-sub").checked) { const d = +document.getElementById("e-subd").value || 1; e.sub = d > 1 ? d : true; }
  if(e.act) e.act = normAct(e.act, e.ho, e);
  if(e.tgt) e.tgt = normTgt(e.tgt);
  if(e.name) e.name = e.name.normalize("NFKC").trim();
  if(e.act === "SANc"){ const a = sancVal(document.getElementById("e-sanc0").value), z = sancVal(document.getElementById("e-sanc1").value); if(a || z) e.sanc = `${a || "0"}/${z || "0"}`; }
  e.fx = edFx.filter(f => f.w || f.k).map(f => ({ ...f }));
  if(edCv && edRes){ e.cv = edCv; e.res0 = edRes; e.res = edCvTo || "o"; }
  if(edKj && !document.getElementById("e-kjw").hidden) e.kj = edKj;
  if(document.getElementById("e-chk").checked){ const m = document.getElementById("e-chkm").value.trim().slice(0, 80); e.chk = m || true; }
  /* O・S: 成否のボタンは元の出目の結果、変更後の成否は別に */
  return e;
}
function saveEd(next){
  if(!edFx.length || fxUntouched()){ const a = fxAuto(readEd(true), edCtx()); if(a.length) edFx = a; }   /* 対象を入れてすぐ保存したときも、自動の結果を入れる */
  const b = B(), r = b.rounds.find(x => x.n === edAt.r), e = readEd();
  if(!e.ho && !e.name){ toast("行動者を選ぶか、名前を入れてください"); return; }
  if(e.fx.some(f => fxMissing(f) || !f.w) && !confirm("値や「誰に」が空の結果があります。このまま保存しますか?(再生では計算されません)")) return;
  let pos;
  if(isEx(b) && e.sub && !e.loc){ const at = edAt.i !== null ? edAt.i : edAt.at ?? r.entries.length; const L = effLocs(r)[at - 1]; if(L) e.loc = L; }   /* 割り込みは、ぶら下がる行と同じ場所 */
  if(edAt.i !== null){ r.entries[edAt.i] = e; pos = edAt.i; }
  else if(edAt.at !== undefined && edAt.at !== null){ r.entries.splice(edAt.at, 0, e); pos = edAt.at; }
  else { r.entries.push(e); pos = r.entries.length - 1; }
  /* 2段階の判定の行動(HO26 ゾンビ): 判定の行(DEX×5・噛みつき)がまだなければ、すぐ下に割り込みで足す */
  { const st = TWO_STEP.find(t => t.re.test(e.act || "") && (!t.ho || t.ho === e.ho));
    if(st){ const kids = treeKids(r.entries, pos); const miss = st.checks.filter(c => !kids.some(x => x.act === c));
      if(miss.length){ let at = pos + 1; while(at < r.entries.length && lv(r.entries[at]) > lv(e)) at++;
        r.entries.splice(at, 0, ...miss.map(c => ({ ...(e.ho ? { ho:e.ho } : { name:e.name }), act:c, sub:lv(e) >= 1 ? Math.min(3, lv(e) + 1) : true }))); toast(`${miss.join("・")} の判定の行を下に足しました。出目と成否を入れてください`); } } }
  /* Stardust で変えた行: すぐ後ろに Stella の「出目減少」の行がなければ足す(下げた数を入れる) */
  if(e.cv === "S"){
    let j = pos + 1; while(j < r.entries.length && r.entries[j].sub && !(r.entries[j].ho === 19 && /出目減少/.test(r.entries[j].act || ""))) j++;
    if(!(j < r.entries.length && r.entries[j].ho === 19 && /出目減少/.test(r.entries[j].act || ""))){
      const w = e.ho ? fxTok("ho" + e.ho) : (e.name || "");
      r.entries.splice(pos + 1, 0, { ho:19, act:"HO：出目減少", sub:lv(e) >= 1 ? Math.min(3, lv(e) + 1) : true, ...(w && /^[A-Z]$/.test(w) ? { tgt:w } : {}), fx:[{ w, k:"roll" }] });
      toast("Stella の「出目減少」の行を足しました。下げた数を入れてください");
    }
  }
  /* Ominous で成功にした行: すぐ後ろに O'Bannon の「保険適用」(対象のSAN減少)の行がなければ足す */
  if(e.cv === "O"){
    let j = pos + 1; while(j < r.entries.length && r.entries[j].sub && !(r.entries[j].ho === 15 && r.entries[j].act === "HO：保険適用")) j++;
    if(!(j < r.entries.length && r.entries[j].ho === 15 && r.entries[j].act === "HO：保険適用")){
      const w = e.ho ? fxTok("ho" + e.ho) : (edToks()[0] || "");
      r.entries.splice(pos + 1, 0, { ho:15, act:"HO：保険適用", sub:lv(e) >= 1 ? Math.min(3, lv(e) + 1) : true, ...(w ? { tgt:w } : {}), fx:[{ w:"O", k:"stk", v:-1 }, { w, k:"sanD" }] });
      toast("O'Bannon の「保険適用」の行を足しました。SANの減少(1d3)を入れてください");
    }
  }
  foeSync(b); save(); draw();
  if(next){                                                   // 次へ: 枠が残っていれば次の空いた枠、なければ新しいカウント
    const rn = edAt.r, from = edAt.i !== null ? edAt.i + 1 : 0, j = firstBlank(r, from);
    if(j >= 0) openEd(rn, j); else openEd(rn, null);
  } else closeEd();
}
function closeEd(){ document.getElementById("ed").hidden = true; edAt = null; }

/* ===== 対象の選択パネル =====
   対象の書き方: 名前(Vivian、船員A5)のほか、HOの頭文字も使える。「H」= HO8 Hero、「BCQ」= 3人、
   「I→O」= I(コピー元・効果の出どころ)から O へ、「J(10)」= 補足付き */
const tgtSplit = v => v.split(/[、,，]/).map(x => x.trim()).filter(Boolean);
const isHoTok = t => /^[A-Z]+(?:→[A-Z]+)*(?:\(\d+\))?$/.test(t);
const ALL = "全員";                                           // 対象「全員」= 探索者全員
const allKeys = () => HO.map(h => "ho" + h.ho);
const hoByInit = k => HO.find(h => (h.en || "")[0] === k);
function pill(k){                                             // 頭文字を、そのHOのキャラ色の小さな札に
  const h = hoByInit(k); if(!h) return esc(k);
  const n = parseInt(h.hex.slice(1), 16), lum = (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
  return `<span class="ip" style="background:${h.hex}; color:${lum > 0.62 ? "#1f2d36" : "#fff"}" title="HO${h.ho} ${esc(h.en)}(${esc(h.pc)})">${k}</span>`;
}
function tgtHtml(v){                                          // 表の「対象」: 頭文字は札、矢印はそのまま
  return tgtSplit(v || "").map(t => {
    if(t === ALL) return `<span class="tn all">探索者全員</span>`;
    if(!isHoTok(t)) return `<span class="tn">${esc(t)}</span>`;
    const m = t.match(/^(.*?)(\(\d+\))?$/);
    return `<span class="tk">${m[1].split("→").map(g => [...g].map(pill).join("")).join('<span class="ar">→</span>')}${m[2] ? `<span class="sx">${esc(m[2])}</span>` : ""}</span>`;
  }).join('<span class="sep">、</span>');
}
function tgtDraw(){
  const b = B(), cur = tgtSplit(document.getElementById("e-tgt").value).map(x => x.toLowerCase()), q = document.getElementById("tgt-q").value.trim().toLowerCase();
  const hit = n => !q || n.toLowerCase().includes(q);
  const chip = (n, c) => `<button type="button" data-tgt="${esc(n)}"${c ? ` style="--c:${c}"` : ""} class="${cur.includes(n.toLowerCase()) ? "on" : ""}">${esc(n)}</button>`;
  document.getElementById("tgt-pc").innerHTML = HO.filter(h => hit(h.pc) || hit("HO" + h.ho)).map(h => chip(h.pc, h.hex)).join("") || `<span class="hint">なし</span>`;
  /* 敵・NPC: 行動者として出てきた名前と、対象に2回以上出てきた名前(頭文字・PC名は除く) */
  foeSync(b); const en = foeNames(b);   /* 敵・NPCは一覧から(一覧の順) */
  const toks = tgtSplit(document.getElementById("e-tgt").value);
  document.getElementById("tgt-ho").innerHTML = HO.filter(h => hit(h.pc) || hit(h.en[0]) || hit("HO" + h.ho)).map(h => { const k = h.en[0]; return `<button type="button" data-ini="${k}" style="--c:${h.hex}" class="${toks.some(t => isHoTok(t) && t.includes(k)) ? "on" : ""}" title="HO${h.ho} ${esc(h.pc)}">${k}<small>${esc(h.pc)}</small></button>`; }).join("") + `<button type="button" data-ini="→" class="arw" title="最後に足した頭文字のうしろに → を付ける(例: I → O)">→</button>`;
  document.getElementById("tgt-en").innerHTML = en.filter(hit).map(n => chip(n)).join("") + `<button type="button" class="tgt-foe" data-foeopen="1">一覧を編集</button>`;
  const ab = document.getElementById("tgt-all"); if(ab) ab.classList.toggle("on", tgtSplit(document.getElementById("e-tgt").value).includes(ALL));
}
function tgtToggle(open){
  const pn = document.getElementById("tgt-pn"), on = open ?? pn.hidden;
  pn.hidden = !on; document.getElementById("tgt-tg").setAttribute("aria-expanded", on);
  if(on){ document.getElementById("tgt-q").value = ""; tgtDraw(); }
}
document.getElementById("tgt-tg").addEventListener("click", () => tgtToggle());
document.getElementById("act-tg").addEventListener("click", () => { actToggle(); if(!document.getElementById("act-pn").hidden) tgtToggle(false); });
document.getElementById("e-act").addEventListener("click", () => { if(document.getElementById("act-pn").hidden){ actToggle(true); tgtToggle(false); } });
document.getElementById("e-act").addEventListener("input", () => { if(!document.getElementById("act-pn").hidden) actDraw(); });
/* かばうの行: 対象 = 庇われた人、備考 = 庇った人が受けたダメージ(書き方の案内を出す) */
function kbHint(){ const k = isKabau(document.getElementById("e-act").value.trim()), n = document.getElementById("e-note"), t = document.getElementById("e-tgt");
  n.placeholder = k ? "庇った人が受けたダメージは、上の「結果」に(誰: 庇った人 / ダメージ)" : "システムで扱えないことのメモ(ダメージ・回避・SANなどは上の「結果」へ)";
  t.placeholder = k ? "庇われた人(例: K、砲台2)" : "例: VI、船員A5(探索者は頭文字。名前で書いても頭文字になります)"; }
["input", "change"].forEach(ev => document.getElementById("e-act").addEventListener(ev, kbHint));
document.getElementById("act-pn").addEventListener("click", () => setTimeout(kbHint));
document.getElementById("act-pn").addEventListener("click", e => {
  const c = e.target.closest("[data-act]"); if(!c) return;
  document.getElementById("e-act").value = c.dataset.act; actToggle(false);
});
document.getElementById("e-tgt").addEventListener("click", () => { tgtToggle(true); actToggle(false); });
document.getElementById("e-tgt").addEventListener("input", () => { if(!document.getElementById("tgt-pn").hidden) tgtDraw(); });
document.getElementById("e-name").addEventListener("change", ev => { ev.target.value = ev.target.value.normalize("NFKC").trim(); });
document.getElementById("e-tgt").addEventListener("change", ev => { const v = normTgt(ev.target.value.trim()); if(v !== ev.target.value){ ev.target.value = v; if(!document.getElementById("tgt-pn").hidden) tgtDraw(); } });   /* 名前で書いても、欄を離れたら頭文字に */
document.getElementById("tgt-q").addEventListener("input", tgtDraw);
document.getElementById("tgt-pn").addEventListener("click", e => {
  const ini = e.target.closest("[data-ini]");
  if(ini){                                                    // 頭文字: 「→」で終わっていればつなげる。同じ1文字がもうあれば外す
    const inp = document.getElementById("e-tgt"), list = tgtSplit(inp.value), k = ini.dataset.ini, last = list[list.length - 1] || "";
    if(k === "→"){ if(last && isHoTok(last) && !last.endsWith("→")) list[list.length - 1] = last + "→"; }
    else if(last.endsWith("→")) list[list.length - 1] = last + k;
    else { const i = list.indexOf(k); if(i >= 0) list.splice(i, 1); else list.push(k); }
    inp.value = list.join("、").replace(/→、/g, "→"); tgtDraw(); return;
  }
  const c = e.target.closest("[data-tgt]"); if(!c) return;
  const inp = document.getElementById("e-tgt"), list = tgtSplit(inp.value), n = c.dataset.tgt, i = list.findIndex(x => x.toLowerCase() === n.toLowerCase());
  if(i >= 0) list.splice(i, 1); else list.push(n);
  inp.value = list.join("、"); tgtDraw();
});

/* ===== 読み込み(書き出したJSON / スプレッドシートから貼り付け) ===== */
function parseTsv(text){                                      // Googleスプレッドシートのコピー(タブ区切り。改行を含むセルは "" で囲まれる)
  const rows = []; let row = [], cell = "", q = false;
  for(let i = 0; i < text.length; i++){
    const ch = text[i];
    if(q){ if(ch === '"'){ if(text[i + 1] === '"'){ cell += '"'; i++; } else q = false; } else cell += ch; }
    else if(ch === '"' && cell === "") q = true;
    else if(ch === "\t"){ row.push(cell); cell = ""; }
    else if(ch === "\n" || ch === "\r"){ if(ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if(cell || row.length){ row.push(cell); rows.push(row); }
  return rows;
}
const RES_IN = { "〇":"o", "○":"o", "✕":"x", "×":"x", "C":"C", "F":"F", "Ｃ":"C", "Ｆ":"F" };
function receiptFromRows(rows, title){
  const byPc = new Map(HO.map(h => [h.pc.toLowerCase(), h.ho]));
  const num = s => { s = (s || "").trim(); return s !== "" && !isNaN(+s) ? +s : null; };
  const rounds = []; let r = null;
  rows.forEach(c => {
    c = c.map(x => (x || "").trim()); while(c.length < 12) c.push("");
    if(c[0].startsWith("◆")){ const m = c[0].replace(/[０-９]/g, d => String.fromCharCode(d.charCodeAt(0) - 0xFEE0)).match(/\d+/); r = { n:m ? +m[0] : rounds.length + 1, entries:[] }; rounds.push(r); return; }
    if(!r || c[0] === "DEX" || (!c[0] && c[4] === "前") || !c.slice(0, 12).some(Boolean)) return;
    const [dexS, hoS, , name, from, to, mp, act, roll, res, tgt, note] = c;
    const ho = num(hoS) || byPc.get(name.toLowerCase()) || null, dex = num(dexS), e = {};
    if(dex !== null) e.dex = dex; else if(dexS === "?" || dexS === "？") e.dex = "?";
    if(ho) e.ho = ho; else if(name) e.name = name;
    if(from) e.from = from; if(to) e.to = to; if(num(mp) !== null) e.mp = num(mp); if(act) e.act = act;
    if(num(roll) !== null) e.roll = num(roll); if(res) e.res = RES_IN[res] || res; if(tgt) e.tgt = tgt; if(note) e.note = note;
    if(ho && !dexS && !hoS) e.sub = true;
    if(e.ho || e.name) r.entries.push(e);
  });
  return { id:uid(), title:title || "貼り付けたレシート", rounds };
}
function importData(text, title){
  text = text.replace(/^﻿/, "").trim();
  if(text.startsWith("{")){
    const j = JSON.parse(text);
    if(!j || !Array.isArray(j.battles)) throw new Error("レシートのファイルではないようです");
    const add = j.battles.map(b => ({ id:uid(), title:String(b.title || "レシート"), ...(b.kind === "ex" ? { kind:"ex" } : {}), ...(b.raw ? { raw:1 } : {}), rounds:(b.rounds || []).map(r => ({ n:+r.n, ...(r.name ? { name:String(r.name).slice(0, 40) } : {}), entries:(r.entries || []).filter(e => e && (e.ho || e.name)) })), ...(svClean(b.start) ? { start:svClean(b.start) } : {}), ...(Array.isArray(b.foes) ? { foes:b.foes.filter(f => f && f.n).map(foeClean) } : {}), ...(stgClean(b.stage) ? { stage:stgClean(b.stage) } : {}) }));
    db.battles.push(...add); normAll(add); return j.battles.length;
  }
  const b = receiptFromRows(parseTsv(text), title);
  if(!b.rounds.length) throw new Error("「◆1R」のような行が見つかりません。◆1Rの行から選んでコピーしてください");
  db.battles.push(b); normAll([b]); return 1;
}
function exportData(){
  const b = B(); if(!b) return;
  const data = { format:"roado-receipt-v1", battles:[{ title:b.title, ...(b.kind ? { kind:b.kind } : {}), ...(b.raw ? { raw:1 } : {}), ...(b.stage ? { stage:b.stage } : {}), rounds:b.rounds, ...(b.start ? { start:b.start } : {}), ...(b.foes ? { foes:b.foes } : {}) }] };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type:"application/json" }));
  a.download = b.title.replace(/[\\/:*?"<>|]/g, "_") + ".json"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ===== 顔の位置の調整 ===== */
let fcHo = null;
function fcSaveAll(){ const o = {}; Object.entries(FACE).forEach(([k, v]) => o[k] = v.f); try { localStorage.setItem(FACE_KEY, JSON.stringify(o)); } catch(e){} }
function fcDraw(){
  const p = FACE[fcHo], [fx, fy, fw] = p.f, img = document.getElementById("fc-img");
  if(img.getAttribute("src") !== p.u) img.src = p.u;
  const x = document.getElementById("fc-x"); x.style.left = fx + "%"; x.style.top = fy + "%";
  document.getElementById("fc-w").value = fw;
  document.getElementById("fc-v").textContent = `横${fx}% 縦${fy}% 大きさ${fw}`;
  const h = hoOf(+fcHo);
  document.getElementById("fc-prev").innerHTML = [0, 1].map(i => `<tr style="--c:${h.hex}"><td class="who">${faceHtml(+fcHo)}<span class="tx"><span class="rx-hon">HO${fcHo}</span><span class="nm">${esc(h.pc)}</span></span></td><td class="act">${i ? "ソード" : "HO：攻撃バフ"}</td></tr>`).join("");
}
function fcOpen(){
  const sel = document.getElementById("fc-ho");
  sel.innerHTML = Object.keys(FACE).map(k => `<option value="${k}">HO${k} ${esc(hoOf(+k).pc)}</option>`).join("");
  fcHo = fcHo || sel.options[0].value; sel.value = fcHo;
  document.getElementById("fc").hidden = false; fcDraw();
}
document.getElementById("fc-pic").addEventListener("click", e => {
  const r = document.getElementById("fc-img").getBoundingClientRect();
  const fx = Math.round((e.clientX - r.left) / r.width * 1000) / 10, fy = Math.round((e.clientY - r.top) / r.height * 1000) / 10;
  if(fx < 0 || fx > 100 || fy < 0 || fy > 100) return;
  FACE[fcHo].f = [fx, fy, FACE[fcHo].f[2]]; fcSaveAll(); fcDraw(); draw();
});
document.getElementById("fc-w").addEventListener("input", e => { const f = FACE[fcHo].f; FACE[fcHo].f = [f[0], f[1], +e.target.value]; fcSaveAll(); fcDraw(); draw(); });
document.getElementById("fc-ho").addEventListener("change", e => { fcHo = e.target.value; fcDraw(); });

/* ===== 操作 ===== */
let toastT = null;
function toast(m){ let t = document.querySelector("#rcp-modals .toast"); if(!t){ t = document.createElement("div"); t.className = "toast"; document.getElementById("rcp-modals").appendChild(t); } t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3000); }
document.addEventListener("click", e => {
  const t = e.target; if(!t.closest || !t.closest("#rcp, #rcp-modals")) return;
  if(t.id === "b-new"){ nbOpen(); return; }
  if(t.id === "nb-cancel"){ document.getElementById("nb").hidden = true; return; }
  const nk = t.closest("[data-nbk]"); if(nk){ document.querySelectorAll("#nb-k [data-nbk]").forEach(x => x.classList.toggle("on", x === nk)); return; }
  if(t.id === "b-mvu" || t.id === "b-mvd"){ const b = B(), i = db.battles.indexOf(b), j = i + (t.id === "b-mvu" ? -1 : 1); if(!b || j < 0 || j >= db.battles.length) return;
    [db.battles[i], db.battles[j]] = [db.battles[j], db.battles[i]]; bRenum(); save(); draw(); toast("順番を変えました。開始の値の引き継ぎも、この順番になります"); return; }
  if(t.id === "b-rblank" || t.id === "b-rclr" || t.id === "b-rdel"){
    const b = B(), r = b && b.rounds.find(x => x.n === rnd); if(!r) return;
    const lab = rLab(b, rnd), blank = r.entries.filter(isBlank).length, real = r.entries.length - blank;
    if(t.id === "b-rblank"){ if(!blank){ toast("空の枠はありません"); return; } r.entries = r.entries.filter(e => !isBlank(e)); save(); draw(); toast(`${lab} の空の枠を${blank}個消しました`); return; }
    if(t.id === "b-rclr"){ if(!r.entries.length){ toast("行はありません"); return; } if(!confirm(`${lab} の行を全部(記録した${real}行・空の枠${blank}個)消しますか?\n元に戻せません。`)) return; r.entries = []; save(); draw(); toast(`${lab} の行を全部消しました`); return; }
    if(!confirm(`${lab} を${r.entries.length ? `、中の行(記録した${real}行・空の枠${blank}個)ごと` : ""}消しますか?\nあとの${isEx(b) ? "シーン" : "ラウンド"}は番号が1つずつ詰まります。元に戻せません。`)) return;
    b.rounds = b.rounds.filter(x => x !== r); b.rounds.forEach((x, i) => { x.n = i + 1; }); if(!b.rounds.length) b.rounds = [{ n:1, ...(isEx(b) ? { name:"シーン1" } : {}), entries:[] }];
    rnd = Math.min(rnd, b.rounds.length); save(); draw(); toast(`${lab} を消しました`); return;
  }
  if(t.id === "b-rs"){ const b = B(), r = b && b.rounds.find(x => x.n === rnd); if(!r) return; const v = prompt("シーンの名前", rLab(b, rnd)); if(v !== null){ if(v.trim()) r.name = v.trim().slice(0, 40); else delete r.name; save(); draw(); } return; }
  if(t.id === "b-ren"){ const b = B(); const v = prompt("レシートの名前", b.title); if(v){ b.title = v; save(); draw(); } return; }
  if(t.id === "b-del"){ const b = B(); if(!b) return; if(!confirm(`「${b.title}」を削除します。元に戻せません。よろしいですか?`)) return; db.battles = db.battles.filter(x => x !== b); rcpDelete(b.id); cur = db.battles[0]?.id || null; rnd = 0; save(); draw(); return; }
  if(t.id === "b-rpl"){ rplOpen(); return; }
  if(t.id === "rpl-cancel"){ document.getElementById("rpl").hidden = true; return; }
  if(t.id === "b-exp"){ exportData(); return; }
  if(t.id === "b-sv"){ svOpen(); return; }
  if(t.id === "b-foe" || t.closest("[data-foeopen]")){ foeOpen(); return; }
  if(t.id === "b-stg"){ stgOpen(); return; }
  if(t.id === "b-face"){ fcOpen(); return; }
  if(t.id === "fc-close"){ document.getElementById("fc").hidden = true; return; }
  if(t.id === "fc-reset"){ FACE[fcHo].f = FACE_DEF[fcHo].f.slice(); fcSaveAll(); fcDraw(); draw(); return; }
  if(t.id === "fc-copy"){ const o = {}; Object.entries(FACE).forEach(([k, v]) => o[k] = v.f); navigator.clipboard.writeText(JSON.stringify(o)).then(() => toast("全員の顔の位置をコピーしました"), () => toast("コピーできませんでした")); return; }
  if(t.id === "b-imp"){ document.getElementById("imp").hidden = false; document.getElementById("imp-msg").textContent = ""; return; }
  if(t.id === "imp-cancel"){ document.getElementById("imp").hidden = true; return; }
  const tab = t.closest(".tab[data-rnd]"); if(tab){ rnd = +tab.dataset.rnd; draw(); return; }
  if(t.id === "b-nr" && isEx(B())){ const b = B(), n = (b.rounds.at(-1)?.n || 0) + 1, v = prompt("シーンの名前", `シーン${n}`); if(v === null) return; b.rounds.push({ n, ...(v.trim() ? { name:v.trim().slice(0, 40) } : {}), entries:[] }); rnd = n; save(); draw(); return; }
  if(t.id === "b-nr"){ const b = B(); document.getElementById("nr-t").textContent = `${(b.rounds.at(-1)?.n || 0) + 1}R を始める`; document.getElementById("nr-copy").hidden = !b.rounds.length; document.getElementById("nr").hidden = false; return; }
  if(t.id === "nr-cancel"){ document.getElementById("nr").hidden = true; return; }
  if(t.id === "nr-copy" || t.id === "nr-empty"){
    const b = B(), last = b.rounds.at(-1), n = (last?.n || 0) + 1, r = { n, entries:[] };
    if(t.id === "nr-copy" && last) last.entries.filter(x => !x.sub).forEach(x => { const e = {}; if(x.dex !== undefined) e.dex = x.dex; if(x.ho) e.ho = x.ho; else e.name = x.name; const p = x.to || x.from; if(p) e.from = p; r.entries.push(e); });
    b.rounds.push(r); rnd = n; save(); document.getElementById("nr").hidden = true; draw(); return;
  }
  if(t.id === "b-ini"){ iniOpen(); return; }
  if(t.id === "b-add"){ const r = B().rounds.find(x => x.n === rnd), j = r ? firstBlank(r) : -1; openEd(rnd, j >= 0 ? j : null); return; }   // 枠があれば最初の空いた枠から
  const ab = t.closest("[data-abil]"); if(ab){ e.preventDefault(); e.stopPropagation(); openAbil(ab.dataset.abil); return; }
  if(t.id === "ab-close"){ document.getElementById("ab").hidden = true; return; }
  const tr = t.closest("tbody tr[data-i]"); if(tr){ openEd(+tr.dataset.r, +tr.dataset.i); return; }
  const fr = t.closest("[data-fr]"); if(fr){ ui.res = ui.res === fr.dataset.fr ? "" : fr.dataset.fr; document.querySelectorAll("[data-fr]").forEach(b => b.setAttribute("aria-pressed", b.dataset.fr === ui.res)); draw(); return; }
  if(t.id === "f-chk"){ ui.chk = !ui.chk; t.setAttribute("aria-pressed", ui.chk); draw(); return; }
  if(t.id === "f-sub"){ ui.sub = !ui.sub; t.setAttribute("aria-pressed", ui.sub); draw(); return; }
  if(t.id === "f-face"){ ui.face = !ui.face; t.setAttribute("aria-pressed", ui.face); draw(); return; }
  /* 入力フォームの中 */
  const rb = t.closest("#e-res button"); if(rb){ edRes = rb.dataset.r; drawRes(); if(fxUntouched() && fxReauto()) return;
    /* 探索者が振ったPOW対抗: 本人の結果の成否を、成否のボタンに合わせる */
    const me = edMe(), pw = edFx.filter(f => f.k === "pow" && f.w === me && /^[A-Z]$/.test(me)); if(pw.length && edRes){ pw.forEach(f => { f.v = edRes === "o" || edRes === "C" ? 1 : 0; }); fxDraw(); }
    return; }
  if(t.id === "e-cancel"){ closeEd(); return; }
  if(t.id === "e-save1"){ saveEd(false); return; }
  if(t.id === "e-del"){ if(!confirm("このカウントを削除しますか?")) return; const r = B().rounds.find(x => x.n === edAt.r); r.entries.splice(edAt.i, 1); save(); closeEd(); draw(); return; }
  if(t.id === "e-up" || t.id === "e-down"){
    const r = B().rounds.find(x => x.n === edAt.r), i = edAt.i, j = i + (t.id === "e-up" ? -1 : 1);
    if(j < 0 || j >= r.entries.length) return;
    [r.entries[i], r.entries[j]] = [r.entries[j], r.entries[i]]; edAt.i = j; save(); draw();
    document.getElementById("ed-t").textContent = `${rLab(B(), edAt.r)} の ${j + 1}${isEx(B()) ? "行" : "カウント"}目を直す`; return;
  }
  if(t.id === "e-ins"){ const { r, i } = edAt; closeEd(); openEd(r, null, i); return; }
  if(t.id === "e-insub"){                                     // いまの内容を保存してから、すぐ下に割り込みの行を開く
    const { r, i } = edAt, e = readEd(); if(e.ho || e.name){ B().rounds.find(x => x.n === r).entries[i] = e; save(); draw(); }
    const lvNow = lv(B().rounds.find(x => x.n === r).entries[i] || {});
    closeEd(); openEd(r, null, i + 1); document.getElementById("e-sub").checked = true; document.getElementById("e-subd").value = String(Math.min(3, lvNow + 1)); document.getElementById("e-dex").value = ""; return;
  }
  if(t.classList.contains("ed") && !t.closest("form")){ t.hidden = true; edAt = null; }   // 外側を押したら閉じる
});
document.getElementById("edf").addEventListener("submit", e => { e.preventDefault(); saveEd(true); });
document.addEventListener("click", e => {
  const m = document.getElementById("tmore"); if(!m) return;
  if(e.target.closest("#b-more")){ const on = !m.classList.contains("open"), rc = m.getBoundingClientRect(); m.classList.toggle("r", rc.left + 200 > innerWidth); m.classList.toggle("open", on); document.getElementById("b-more").setAttribute("aria-expanded", on); return; }
  if(m.classList.contains("open")){ m.classList.remove("open"); document.getElementById("b-more").setAttribute("aria-expanded", false); }
}, true);
/* ===== イニシアチブ順で枠を作る(1Rの最初など) =====
   DEX: このレシート → 前のレシートの順にさかのぼって、その人が最後に使った値。位置: このラウンドより前の最後の位置 → 開始時の値の位置 */
const foeOf = (b, key) => key && key.startsWith("n:") && (b && b.foes || []).find(f => f.n === key.slice(2)) || null;
function iniDex(b, key){
  const fo = foeOf(b, key); if(fo && hasV(fo.dex)) return +fo.dex;         /* 敵・NPC: 一覧で入れたDEXを優先 */
  const i = db.battles.indexOf(b), list = [b, ...db.battles.slice(0, Math.max(0, i)).reverse()];
  for(const x of list){ let d = null; x.rounds.forEach(r => r.entries.forEach(e => { if(whoKey(e) === key && !e.sub && e.dex !== undefined && e.dex !== "" && !isNaN(+e.dex)) d = +e.dex; })); if(d !== null) return d; }
  /* どのレシートにもなければ、データ一覧のINI(DEX + 同じDEXのときの順番の小数) */
  if(key.startsWith("ho") && typeof STD !== "undefined" && STD[+key.slice(2)]){ const v = +String(STD[+key.slice(2)]).split(",")[0]; if(!isNaN(v)) return v; }
  return null;
}
function iniOpen(){
  const b = B(), r = b && b.rounds.find(x => x.n === rnd); if(!r) return;
  foeSync(b);
  const have = new Set(r.entries.filter(e => !e.sub).map(whoKey));
  const row = (key, name, hex, on) => { const d = iniDex(b, key), p = lastOf(b, key, rnd - 1).pos || (key.startsWith("ho") ? svStartPos(b, +key.slice(2)) : foeOf(b, key)?.pos || "");
    return `<tr data-k="${esc(key)}" class="${on ? "" : "off"}"><td class="ck"><input type="checkbox"${on ? " checked" : ""}></td><th>${hex ? `<span class="sv-dot" style="background:${hex}"></span>` : ""}${esc(name)}${have.has(key) ? ` <span class="hint">(このラウンドにいます)</span>` : ""}</th>
      <td><input type="text" inputmode="decimal" data-ini="dex" value="${d ?? ""}" placeholder="?"></td><td><input type="text" data-ini="pos" value="${esc(p)}" placeholder="—" class="sv-p"></td></tr>`; };
  const foes = foeNames(b);
  document.getElementById("ini-t").textContent = `イニシアチブ順で枠を作る ― ${rLab(b, rnd)}`;
  document.getElementById("ini-body").innerHTML = HO.map(h => row("ho" + h.ho, `HO${h.ho} ${h.pc}`, h.hex, !have.has("ho" + h.ho))).join("")
    + (foes.length ? `<tr class="sep"><td colspan="4">敵・NPC</td></tr>` + foes.map(n => row("n:" + n, n, "", false)).join("") : "");
  iniCount(); document.getElementById("ini").hidden = false;
}
function iniCount(){ const n = document.querySelectorAll("#ini-body tr[data-k] input[type=checkbox]:checked").length; document.getElementById("ini-n").textContent = `${n}人`; }
document.getElementById("ini-body").addEventListener("change", e => { if(e.target.type === "checkbox"){ e.target.closest("tr").classList.toggle("off", !e.target.checked); iniCount(); } });
document.getElementById("ini-body").addEventListener("input", e => { if(e.target.dataset.ini === "dex"){ const tr = e.target.closest("tr"), c = tr.querySelector("input[type=checkbox]"); if(!c.checked && e.target.value.trim()){ c.checked = true; tr.classList.remove("off"); iniCount(); } } });
const iniPick = sel => { document.querySelectorAll(sel).forEach(tr => { tr.querySelector("input[type=checkbox]").checked = true; tr.classList.remove("off"); }); iniCount(); };
document.getElementById("ini-all").addEventListener("click", () => iniPick("#ini-body tr[data-k^='ho']"));
document.getElementById("ini-foes").addEventListener("click", () => iniPick("#ini-body tr[data-k^='n:']"));
document.getElementById("ini-every").addEventListener("click", () => iniPick("#ini-body tr[data-k]"));
document.getElementById("ini-none").addEventListener("click", () => { document.querySelectorAll("#ini-body tr[data-k] input[type=checkbox]").forEach(c => { c.checked = false; c.closest("tr").classList.add("off"); }); iniCount(); });
document.getElementById("ini-cancel").addEventListener("click", () => { document.getElementById("ini").hidden = true; });
document.getElementById("inif").addEventListener("submit", ev => {
  ev.preventDefault();
  const b = B(), r = b && b.rounds.find(x => x.n === rnd); if(!r) return;
  const list = [...document.querySelectorAll("#ini-body tr[data-k]")].filter(tr => tr.querySelector("input[type=checkbox]").checked).map((tr, i) => {
    const k = tr.dataset.k, dv = tr.querySelector('[data-ini="dex"]').value.normalize("NFKC").trim(), p = posClean(tr.querySelector('[data-ini="pos"]').value);
    const e = k.startsWith("ho") ? { ho:+k.slice(2) } : { name:k.slice(2) };
    if(dv) e.dex = dv === "?" || isNaN(+dv) ? "?" : +dv; if(p) e.from = p;
    return { e, d:dv && !isNaN(+dv) ? +dv : -1, i };
  });
  if(!list.length){ toast("参加する人に印をつけてください"); return; }
  list.sort((a, c) => c.d - a.d || a.i - c.i);                       /* DEX の大きい順(分からない人は最後) */
  r.entries.push(...list.map(x => x.e));
  save(); document.getElementById("ini").hidden = true; draw();
  toast(`${list.length}人の枠を作りました。「＋ カウントを記録」で上から順に入力できます`);
});
/* 新しいレシート: 名前・種類(戦闘/探索)・入れる場所(今のレシートのあと) */
function nbOpen(){
  const b = B(), n = db.battles.length + 1;
  document.getElementById("nb-t").value = `レシート${n}`;
  document.querySelectorAll("#nb-k [data-nbk]").forEach(x => x.classList.toggle("on", x.dataset.nbk === ""));
  document.getElementById("nb-at").innerHTML = `<option value="${db.battles.length}">いちばん最後</option>` + db.battles.map((x, i) => `<option value="${i + 1}"${x === b && i < db.battles.length - 1 ? " selected" : ""}>「${esc(x.title)}」のあと</option>`).join("") + `<option value="0">いちばん最初</option>`;
  document.getElementById("nb").hidden = false; setTimeout(() => document.getElementById("nb-t").select(), 30);
}
document.getElementById("nbf").addEventListener("submit", ev => {
  ev.preventDefault();
  const title = document.getElementById("nb-t").value.trim(); if(!title){ toast("名前を入れてください"); return; }
  const ex = document.querySelector("#nb-k [data-nbk].on")?.dataset.nbk === "ex", at = Math.max(0, Math.min(db.battles.length, +document.getElementById("nb-at").value));
  const b = { id:uid(), title:title.slice(0, 60), ...(ex ? { kind:"ex" } : {}), raw:1, rounds:[{ n:1, ...(ex ? { name:"シーン1" } : {}), entries:[] }] };
  db.battles.splice(at, 0, b); bRenum();
  const sn = at === 0 && svSnap(b);                                   /* いちばん最初のレシートだけ、データ一覧の今の値で始める(ほかは前のレシートから続く) */
  cur = b.id; rnd = 1; save(); document.getElementById("nb").hidden = true; draw();
  if(sn) toast("データ一覧の今の HP・MP・SAN を、開始時の値として記録しました");
});
document.getElementById("e-who").addEventListener("change", () => { syncWho(); if(edAt && edAt.i === null){ document.getElementById("e-dex").value = ""; document.getElementById("e-from").value = ""; autoFill(); } });
document.getElementById("e-sub").addEventListener("change", e => { if(e.target.checked && edAt.i === null) document.getElementById("e-dex").value = ""; });
document.getElementById("e-roll").addEventListener("input", () => { const v = +document.getElementById("e-roll").value; if(!edRes){ if(v >= 1 && v <= 5) edRes = "C"; else if(v >= 96 && v <= 100) edRes = "F"; } drawRes(); });
document.addEventListener("change", e => { if(e.target.id === "bsel"){ cur = e.target.value; rnd = 0; ui.who = ""; draw(); } else if(e.target.id === "f-who"){ ui.who = e.target.value; draw(); } });
document.addEventListener("input", e => { if(e.target.id === "f-q"){ ui.q = e.target.value.trim(); draw(); } });
document.getElementById("imp-file").addEventListener("change", async e => { const f = e.target.files[0]; if(f) document.getElementById("imp-text").value = await f.text(); });
document.getElementById("impf").addEventListener("submit", e => {
  e.preventDefault();
  try { const n = importData(document.getElementById("imp-text").value, document.getElementById("imp-title").value.trim()); cur = db.battles.at(-1).id; rnd = 0; save(); draw(); document.getElementById("imp").hidden = true; document.getElementById("imp-text").value = ""; toast(`${n}件のレシートを読み込みました`); }
  catch(x){ document.getElementById("imp-msg").textContent = "読み込めませんでした: " + x.message; }
});
document.addEventListener("keydown", e => { if(e.key === "Escape") document.querySelectorAll("#rcp-modals .ed").forEach(d => d.hidden = true); });

/* 読み込みと最初の描画は、いちばん最後(すべての定義が済んでから) */

/* ===== 表のドラッグスクロール(マウス用。タッチは標準スクロール) =====
   表を掴んで上下左右に動かせる。移動が4px未満ならクリック(行を開く)扱い */
(function(){
  let wrap = null, sx = 0, sy = 0, sl = 0, st = 0, moved = false, suppress = false;
  function stop(){
    window.removeEventListener("mousemove", onMove, true);
    window.removeEventListener("mouseup", stop, true);
    window.removeEventListener("blur", stop);
    if(wrap) wrap.classList.remove("dragging");
    if(moved){ suppress = true; setTimeout(() => { suppress = false; }, 0); }
    wrap = null; moved = false;
  }
  function onMove(e){
    if(!wrap) return;
    if(e.buttons === 0){ stop(); return; }
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if(!moved){
      if(Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
      moved = true; wrap.classList.add("dragging");
      const sel = window.getSelection && window.getSelection(); if(sel) sel.removeAllRanges();
    }
    wrap.scrollLeft = sl - dx; wrap.scrollTop = st - dy;
    e.preventDefault();
  }
  document.addEventListener("mousedown", e => {
    if(e.button !== 0 || !e.target.closest) return;
    if(e.target.closest("input, select, textarea, button, label, a")) return;
    const w = e.target.closest(".rdrag");
    if(!w || (w.scrollWidth <= w.clientWidth && w.scrollHeight <= w.clientHeight)) return;
    const r = w.getBoundingClientRect();
    if(e.clientX - r.left - w.clientLeft > w.clientWidth || e.clientY - r.top - w.clientTop > w.clientHeight) return; // スクロールバーの上は触らない
    wrap = w; sx = e.clientX; sy = e.clientY; sl = w.scrollLeft; st = w.scrollTop; moved = false;
    e.preventDefault();
    window.addEventListener("mousemove", onMove, true);
    window.addEventListener("mouseup", stop, true);
    window.addEventListener("blur", stop);
  });
  window.addEventListener("click", e => { if(suppress){ e.stopPropagation(); e.preventDefault(); suppress = false; } }, true);
})();

/* ===== ログ再生: 盤面(マス目)にコマを置いて、1カウントずつ動かす =====
   位置は「移動 前/後」(例: K12 = 英字の行・数字の列)。対象は名前・頭文字(I→O など)から探して線を引く */
const pl = { on:false, steps:[], i:0, timer:null, swap:false, b:null, rnd:0 };
const POS_RANGE = /^([A-Za-z])\s*(\d{1,2})\s*[-－〜~～ー]\s*([A-Za-z])\s*(\d{1,2})$/;
const parsePos = p => {
  const t = String(p || "").normalize("NFKC").trim().replace(/^特殊\s*[:：(（]?\s*([^)）]*)[)）]?$/, "$1").trim(), m = /^([A-Za-z])\s*(\d{1,2})$/.exec(t);
  if(m) return { r:m[1].toUpperCase().charCodeAt(0) - 65, c:+m[2] };
  const g = POS_RANGE.exec(t); if(!g) return null;
  const ra = g[1].toUpperCase().charCodeAt(0) - 65, rb = g[3].toUpperCase().charCodeAt(0) - 65, ca = +g[2], cb = +g[4];
  return { r:Math.min(ra, rb), c:Math.min(ca, cb), h:Math.abs(rb - ra) + 1, w:Math.abs(cb - ca) + 1 };    /* 範囲: 左上と、縦・横のマス数 */
};
const isSpPos = p => /^特殊/.test(String(p || "").normalize("NFKC").trim());   /* 「特殊」だけ、または「特殊 F11-I15」(仮の表示位置つき) */
/* 位置の書き方をそろえる: 「k12」→「K12」、「c19－e21」→「C19-E21」、「特殊」 */
const posClean = v => { const t = String(v || "").normalize("NFKC").trim(), sp = isSpPos(t), p = parsePos(t);
  const L = n => String.fromCharCode(65 + n), q = p ? (p.h ? `${L(p.r)}${p.c}-${L(p.r + p.h - 1)}${p.c + p.w - 1}` : `${L(p.r)}${p.c}`) : "";
  return sp ? (q ? "特殊 " + q : (/^特殊\s*$/.test(t) ? "特殊" : "")) : q; };
const enShort = n => { const m = /([A-Za-z]+\d+|\d+)$/.exec(n); return m ? m[1] : n.replace(/[（）()？?]/g, "").slice(0, 2); };
const STATS = {"1":{"hp":12,"mp":15,"san":75},"2":{"hp":10,"mp":16,"san":80},"3":{"hp":12,"mp":16,"san":80},"4":{"hp":18,"mp":17,"san":85},"5":{"hp":11,"mp":19,"san":95},"6":{"hp":12,"mp":18,"san":90},"7":{"hp":9,"mp":17,"san":85},"8":{"hp":16,"mp":15,"san":75},"9":{"hp":14,"mp":19,"san":95},"10":{"hp":11,"mp":19,"san":95},"11":{"hp":17,"mp":15,"san":75},"12":{"hp":11,"mp":16,"san":80},"13":{"hp":11,"mp":17,"san":85},"14":{"hp":12,"mp":19,"san":95},"15":{"hp":13,"mp":15,"san":75},"16":{"hp":12,"mp":15,"san":75},"17":{"hp":12,"mp":15,"san":75},"18":{"hp":14,"mp":14,"san":70},"19":{"hp":13,"mp":17,"san":85},"20":{"hp":13,"mp":14,"san":70},"21":{"hp":11,"mp":18,"san":90},"22":{"hp":15,"mp":18,"san":90},"23":{"hp":19,"mp":12,"san":60},"24":{"hp":12,"mp":15,"san":75},"25":{"hp":12,"mp":15,"san":75},"26":{"hp":14,"mp":12,"san":60}};
/* 1カウント分の増減: 行動した人のMP消費と、ふきだしで読み取ったHP・MP・SAN */
function plApply(vals, e, k){
  const clamp = (v, max) => Math.max(-99, Math.min(max ?? 999, v)), sp = {};
  if(vals[k] && e.mp) vals[k].mp = clamp(vals[k].mp - e.mp);
  plPops(e, k, plTargets(e)).forEach(x => {
    const v = x.who && vals[x.who]; if(!v) return;
    if(x.c === "arm"){                                          // 装甲: 「装甲+3」「装甲-1」「装甲0」
      if(x.t === "装甲0") v.arm = 0;
      else { const m = /装甲([+-])(\d+)/.exec(x.t); if(m) v.arm = Math.max(0, (v.arm || 0) + (m[1] === "-" ? -1 : 1) * +m[2]); }
      return;
    }
    const m = /^(HP|MP|SAN)([+-])(\d+)/.exec(x.t); if(!m) return;
    const key = m[1].toLowerCase(), st = STATS[+x.who.slice(2)] || {};
    let d = +m[3];
    if(key === "hp" && m[2] === "-"){
      /* ダメージ: レシートの数字は受けた時(軽減前)のもの。
         HO4 の「HO：かばう」は、使ったMPと同じだけ軽減 → 残りは装甲から先に減り、装甲がなくなったらHP */
      const red = isKabau(e.act) && e.ho === 4 && x.who === k && e.mp ? Math.min(d, e.mp) : 0; d -= red;
      const ab = Math.min(v.arm || 0, d); v.arm = (v.arm || 0) - ab; d -= ab;
      sp[x.who] = { red, arm:ab, hp:d };
      v.hp = clamp(v.hp - d, st.hp); return;
    }
    v[key] = clamp(v[key] + (m[2] === "-" ? -d : d), key === "san" ? 99 : st[key]);
  });
  return sp;
}
function plBuild(){
  const b = B(); pl.b = b; pl.rnd = rnd; pl.steps = []; pl.scene = null; pl.ex = isEx(b);
  if(!b) return;
  const first = {}, meta = {}, pos = {};
  let r0 = 99, r1 = 0, c0 = 99, c1 = 0;
  const sp = new Set(), big = {}, grow = p => { r0 = Math.min(r0, p.r); r1 = Math.max(r1, p.r + (p.h || 1) - 1); c0 = Math.min(c0, p.c); c1 = Math.max(c1, p.c + (p.w || 1) - 1); };
  b.rounds.forEach(r => r.entries.forEach(e => {
    if(isBlank(e) && !e.from && !e.to) return;                        /* まだ記録していない枠でも、位置があればコマを出す */
    if(!e.ho && !e.name) return;
    const k = whoKey(e);
    if(!meta[k]) meta[k] = e.ho ? { ho:e.ho, hex:(HO.find(h => h.ho === e.ho) || {}).hex || "#888", lab:(HO.find(h => h.ho === e.ho) || { en:"?" }).en[0], name:whoName(e) } : { en:true, lab:enShort(e.name || "?"), name:e.name || "?" };
    [e.from, e.to].forEach(v => { if(isSpPos(v)) sp.add(k); const p = parsePos(v); if(!p) return; grow(p); if(p.h && !big[k]) big[k] = p; if(!first[k]) first[k] = p; });
  }));
  HO.forEach(h => { const p = parsePos(svStartPos(b, h.ho)), k = "ho" + h.ho; if(!p) return;   /* 開始時の値の位置: そこから始める(まだ動いていない人も盤面に出す) */
    first[k] = p; grow(p);
    if(!meta[k]) meta[k] = { ho:h.ho, hex:h.hex, lab:h.en[0], name:h.pc }; });
  (b.foes || []).forEach(f => { const k = "n:" + f.n; if(!meta[k]) return; if(f.memo) meta[k].memo = f.memo; if(isSpPos(f.pos)) sp.add(k);   /* 敵・NPCの開始位置(出てくる人だけ)。「特殊 F11-I15」は仮の表示位置 */
    const p = parsePos(f.pos); if(!p) return; first[k] = p; grow(p); if(p.h) big[k] = p; });
  pl.sp = [...sp].filter(k => meta[k]);                                /* マス目の外(どこからでも当たる敵など) */
  { const z = stgSize(b); if(z){ r0 = Math.min(r0, z.r0); r1 = Math.max(r1, z.r1); c0 = Math.min(c0, z.c0); c1 = Math.max(c1, z.c1); } }   /* ステージの盤の大きさ */
  (stgOf(b).gim || []).forEach(g => { const p = parsePos(g.pos); if(p) grow(p); });
  Object.keys(stgCellMap(b)).forEach(rc => { const [r, c] = rc.split(",").map(Number); grow({ r, c }); });   /* 塗ったマスも盤に入れる */
  if(r0 > r1){ r0 = 0; r1 = 9; c0 = 1; c1 = 10; }
  /* 敵のコマの文字: 「船員A1」→「A1」、「側近1」→「側1」。かぶったら「砲台1」「砲ト1」のように見分ける */
  /* 行動していない敵・NPC(対象や結果にだけ出てくる人)も、立ち絵とふきだしの置き場所のために登録する */
  b.rounds.forEach(r => r.entries.forEach(e => {
    const add = n => { n = (n || "").trim(); if(!n || /^[A-Z]$/.test(n) || n === ALL || n === TG_ALL || hoByName(n) || isHoTok(n) || FOE_SKIP.test(n)) return; const k = "n:" + n; if(!meta[k]) meta[k] = { en:true, lab:enShort(n), name:n }; };
    tgtSplit(e.tgt || "").forEach(add); (e.fx || []).forEach(f => { add(f.w); add(f.f); });
  }));
  const ens = Object.values(meta).filter(m => m.en);
  ens.forEach(m => { const t = (/([A-Za-z]*\d+)$/.exec(m.name) || [""])[0], hd = m.name.slice(0, m.name.length - t.length).replace(/[（）()？?]/g, ""); m.t = t; m.hd = hd; m.lab = t ? (/[A-Za-z]/.test(t) ? t : (hd[0] || "") + t) : hd.slice(0, 2); });
  ens.forEach(m => { if(ens.filter(x => x.lab === m.lab).length > 1 && m.t) m.lab = (m.hd[0] || "") + (m.hd.length > 1 ? m.hd.at(-1) : "") + m.t; });
  b.rounds.forEach(r => r.entries.forEach(e => tgtToks(e.tgt).forEach(c => { const h = /^[A-Z]$/.test(c) && hoByInit(c); if(h && !meta["ho" + h.ho]) meta["ho" + h.ho] = { ho:h.ho, hex:h.hex, lab:h.en[0], name:h.pc }; })));   /* 対象だけで出てくる探索者も */
  pl.box = { r0, r1, c0, c1 }; pl.meta = meta; pl.big = big; pl.first = first;
  /* 探索者のHP・MP・SAN: 戦闘の「開始時の値」(空欄は最大値 HP=(CON+SIZ)/2・MP=POW・SAN=POW×5)から、レシートの内容で増減させていく */
  const S = simNew(b);   /* 開始時の値(空欄は満タン)から、各行の「結果」で計算していく */
  ROLLADJ = rollAdj(b);
  pl.vals0 = simCopy(S.v); pl.sim = S;
  Object.assign(pos, first);
  b.rounds.forEach(r => {
    if(rnd && r.n > rnd) return;
    const L = pl.ex ? effLocs(r) : null, where = {};              /* 探索: このシーンで、だれがどの場所にいるか */
    r.entries.forEach((e, idx) => {
      if(isBlank(e)){ if((!rnd || r.n <= rnd) && (e.ho || e.name)){ const p = parsePos(e.to) || parsePos(e.from); if(p && !pos[whoKey(e)]) pos[whoKey(e)] = p; } return; }   /* 空の枠: 位置だけ(まだ盤にいない人を置く) */
      const k = whoKey(e), f = parsePos(e.from), t = parsePos(e.to), before = { ...pos };
      if(f) pos[k] = f; if(t) pos[k] = t;
      if(L){ const lc = L[idx] || ""; where[k] = lc; plTargets(e).forEach(x => { if(isAlly(x) && !(x in where)) where[x] = lc; }); }
      const vb = simCopy(S.v), ev = simStep(S, e, k);
      if(!rnd || r.n === rnd) pl.steps.push({ rn:r.n, e, k, before, from:f || before[k] || null, after:{ ...pos }, vb, va:simCopy(S.v), en:simCopy(S.en), ev, ...(L ? { loc:L[idx] || "", where:{ ...where } } : {}) });
    });
  });
  if(rnd){ /* ラウンドを選んでいるときは、そのラウンドの始まりの位置から */ }
}
/* 対象の文字から、盤面のコマ(whoKey)を探す */
function plTargets(e){
  const out = [];
  tgtSplit(e.tgt || "").forEach(t => {
    if(t === ALL){ out.push(...allKeys()); return; }
    if(isHoTok(t)){ t.replace(/\(\d+\)$/, "").split("→").forEach(g => [...g].forEach(ch => { const h = HO.find(x => x.en[0] === ch); if(h) out.push("ho" + h.ho); })); return; }
    const h = HO.find(x => x.pc.toLowerCase() === t.toLowerCase()); if(h){ out.push("ho" + h.ho); return; }
    const k = "n:" + t; if(pl.meta[k]) out.push(k);
    else { const m = Object.keys(pl.meta).find(x => x.startsWith("n:") && (x.slice(2).endsWith(t) || t.endsWith(x.slice(2)))); if(m) out.push(m); }
  });
  return [...new Set(out)];
}
function plXY(p){ const { r0, c0 } = pl.box, r = p.r + ((p.h || 1) - 1) / 2, c = p.c + ((p.w || 1) - 1) / 2; return pl.swap ? { x:r - r0 + 1.5, y:c - c0 + 1.5 } : { x:c - c0 + 1.5, y:r - r0 + 1.5 }; }
function plDrawStatic(){
  const svg = document.getElementById("pl-svg"), { r0, r1, c0, c1 } = pl.box;
  svg.style.display = pl.ex ? "none" : ""; document.getElementById("pl-board").hidden = !pl.ex;
  if(pl.ex){ svg.innerHTML = ""; return; }
  const nr = r1 - r0 + 1, nc = c1 - c0 + 1, W = (pl.swap ? nr : nc) + 2, H = (pl.swap ? nc : nr) + 2;
  document.getElementById("pl-stage").style.setProperty("--ar", `${W} / ${H}`);   /* 「横幅いっぱい」のときの縦横比 */
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const stb = pl.b, cols = {}; stgKinds(stb).forEach(k => cols[k.k] = k.c);
  let cellsSvg = ""; Object.entries(stgCellMap(stb)).forEach(([rc, k]) => { const [r, c] = rc.split(",").map(Number); if(r < r0 || r > r1 || c < c0 || c > c1) return; const p = plXY({ r, c }); cellsSvg += `<rect class="cell" x="${p.x - .5}" y="${p.y - .5}" width="1" height="1" fill="${cols[k] || "#ccc"}"/>`; });
  let lineSvg = ""; stgEdges(stb, stgCellMap(stb)).forEach(([r, c, sd]) => { if(r < r0 || r > r1 || c < c0 || c > c1) return; const p = plXY({ r, c }), x0 = p.x - .5, y0 = p.y - .5;
    /* 縦横を入れ替えているときは、上下と左右も入れ替わる */
    const s2 = pl.swap ? { t:"l", b:"r", l:"t", r:"b" }[sd] : sd;
    const seg = { t:[x0, y0, x0 + 1, y0], b:[x0, y0 + 1, x0 + 1, y0 + 1], l:[x0, y0, x0, y0 + 1], r:[x0 + 1, y0, x0 + 1, y0 + 1] }[s2];
    lineSvg += `M${seg[0]} ${seg[1]}L${seg[2]} ${seg[3]}`; });
  let gimSvg = ""; (stgOf(stb).gim || []).forEach(gm => { const p = parsePos(gm.pos); if(!p) return; const q = plXY(p), w = (pl.swap ? p.h : p.w) || 1, h = (pl.swap ? p.w : p.h) || 1;
    gimSvg += `<g class="gim"><rect x="${q.x - w / 2 + .12}" y="${q.y - h / 2 + .12}" width="${w - .24}" height="${h - .24}" rx=".12"/><text x="${q.x}" y="${q.y}">${esc(enShort(gm.n))}</text><title>${esc(gm.n)}${gm.memo ? " ― " + esc(gm.memo) : ""}</title></g>`; });
  let g = `<g id="pl-cells">${cellsSvg}</g>${lineSvg ? `<path class="stg-edge" d="${lineSvg}"/>` : ""}<defs><marker id="pl-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#d6453d"/></marker></defs><g>`;
  for(let x = 1; x <= W - 1; x++) g += `<line class="gl" x1="${x}" y1="1" x2="${x}" y2="${H - 1}"/>`;
  for(let y = 1; y <= H - 1; y++) g += `<line class="gl" x1="1" y1="${y}" x2="${W - 1}" y2="${y}"/>`;
  for(let r = r0; r <= r1; r++){ const L = String.fromCharCode(65 + r), p = plXY({ r, c:c0 }); g += pl.swap ? `<text class="lab" x="${p.x}" y=".5">${L}</text>` : `<text class="lab" x=".5" y="${p.y}">${L}</text>`; }
  for(let c = c0; c <= c1; c++){ const p = plXY({ r:r0, c }); g += pl.swap ? `<text class="lab" x=".5" y="${p.y}">${c}</text>` : `<text class="lab" x="${p.x}" y=".5">${c}</text>`; }
  g += `</g>${gimSvg}<g id="pl-fx"></g><g id="pl-toks">`;
  Object.entries(pl.meta).forEach(([k, m]) => {
    const id = "pt-" + k.replace(/[^\w]/g, c => c.charCodeAt(0).toString(36));
    const lum = m.hex ? (() => { const n = parseInt(m.hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; })() : 0;
    const big = (pl.big || {})[k], bw = big ? (pl.swap ? big.h : big.w) - .16 : 0, bh = big ? (pl.swap ? big.w : big.h) - .16 : 0;
    g += `<g class="tok${m.en ? " en" : ""}${big ? " big" : ""}${(pl.sp || []).includes(k) ? " sp" : ""}" id="${id}" data-k="${esc(k)}" style="transform:translate(-5px,-5px)">`
      + (big ? `<rect class="ring" x="${-bw / 2 - .1}" y="${-bh / 2 - .1}" width="${bw + .2}" height="${bh + .2}" rx=".2"/><rect x="${-bw / 2}" y="${-bh / 2}" width="${bw}" height="${bh}" rx=".18" fill="#9a4b45" fill-opacity=".82"/><text fill="#fff">${esc(m.lab)}</text>`
        : `<circle class="ring" r=".56"/>`)
      + (big ? "" : m.en ? `<rect x="-.38" y="-.38" width=".76" height=".76" rx=".14" fill="#9a4b45"/><text fill="#fff">${esc(m.lab)}</text>`
              : `<circle r=".4" fill="${m.hex}"/><text fill="${lum > .62 ? "#1f2d36" : "#fff"}">${esc(m.lab)}</text>`)
      + `<title>${esc(m.ho ? "HO" + m.ho + " " + m.name : m.name)}</title></g>`;
  });
  svg.innerHTML = g + "</g>";
  /* マス目の外の敵(位置「特殊」): 盤の左下に札で */
  const spEl = document.getElementById("pl-spl");
  spEl.innerHTML = (pl.sp || []).map(k => { const m = pl.meta[k] || {}; return `<span class="pl-spc" data-k="${esc(k)}"><b>${esc(m.name || "")}</b>${m.memo ? `<i>${esc(m.memo)}</i>` : ""}</span>`; }).join("");
  spEl.hidden = !(pl.sp || []).length;
}
const plTok = k => document.getElementById("pt-" + k.replace(/[^\w]/g, c => c.charCodeAt(0).toString(36)));
/* 最後まで来たら: 終わり方と、出てきた探索者の最終の値(始まり → 終わり) */
function plEnd(on){
  const el = document.getElementById("pl-end"); if(!el) return;
  if(!on || !pl.steps.length){ el.hidden = true; return; }
  const last = pl.steps[pl.steps.length - 1], endEv = pl.steps.flatMap(x => x.ev || []).filter(x => x.c === "end").pop();
  const title = endEv ? endEv.t.replace(/^戦闘終了 ― /, "") : "";
  const keys = Object.keys(pl.meta).filter(isAlly).sort((a, c) => +a.slice(2) - +c.slice(2));
  const v0 = pl.vals0 || {}, v1 = last.va || {};
  const cell = (k, x) => { const a = (v0[k] || {})[x], z = (v1[k] || {})[x]; return `<td class="n${z < a ? " dn" : ""}">${a === z ? z : `${a}→${z}`}${(v1[k] || {}).unk && v1[k].unk[x] ? "?" : ""}</td>`; };
  el.innerHTML = `<h3>${pl.ex ? "おわり" : "戦闘終了"}</h3>${title ? `<div class="pe-s">${esc(title)}</div>` : ""}`
    + (keys.length ? `<table><thead><tr><th>探索者</th><th>HP</th><th>MP</th><th>SAN</th><th>装甲</th><th>状態</th></tr></thead><tbody>${keys.map(k => { const m = pl.meta[k], a = v1[k] || {};
      return `<tr><td>HO${m.ho} ${esc(m.name)}</td>${cell(k, "hp")}${cell(k, "mp")}${cell(k, "san")}${cell(k, "arm")}<td>${[simTag(a), a.tr ? "宝物" : "", a.kj ? "机上の空論" : "", a.zb === 1 ? "疑似ゾンビ" : ""].filter(Boolean).join("・") || "—"}</td></tr>`; }).join("")}</tbody></table>` : "")
    + `<div class="pe-h">このレシートに出てきた探索者 ／ 次のレシートはこの値から始まります ／ 押すと閉じます</div>`;
  el.hidden = false;
}
document.getElementById("pl-end").addEventListener("click", () => { document.getElementById("pl-end").hidden = true; });
/* 再生のルールの板: この行の時点で開示されているところまで */
function plRules(){
  const el = document.getElementById("pl-rules"); if(!el || el.hidden) return;
  const b = pl.b, ns = stgOf(b).notes || [], s = pl.steps[pl.i], rev = stgRevealed(b, s ? s.e : null);
  el.innerHTML = ns.length ? `<div class="stg-cards">${ns.map(n => stgNoteHtml(n, "back", rev)).join("")}</div>` : `<p class="hint">このレシートにはルール・メモがありません(「ステージ」から書けます)</p>`;
}
document.getElementById("pl-rbtn").addEventListener("click", () => { const el = document.getElementById("pl-rules"); el.hidden = !el.hidden; document.getElementById("pl-rbtn").classList.toggle("pri", !el.hidden); plRules(); });
function plShow(i, anim = true){
  if(!anim || i < pl.i) pl.scene = null;
  if(!pl.steps.length){
    document.getElementById("pl-cap").innerHTML = `<div class="pl-txt">まだ記録したカウントがありません${Object.keys(pl.first || {}).length ? "(枠の位置だけ表示しています)" : ""}</div>`;
    Object.keys(pl.meta || {}).forEach(k => { const el = plTok(k); if(!el) return; const p = (pl.first || {})[k]; if(!p){ el.style.display = "none"; return; } const { x, y } = plXY(p); el.style.display = ""; el.style.transform = `translate(${x}px,${y}px)`; });
    return;
  }
  i = Math.max(0, Math.min(pl.steps.length - 1, i));
  const prev = pl.i; pl.i = i; plRules();
  clearTimeout(pl.endT); plEnd(false); if(i === pl.steps.length - 1 && anim) pl.endT = setTimeout(() => plEnd(true), 1600);
  const s = pl.steps[i], e = s.e, m = pl.meta[s.k];
  if(anim && i > 0 && pl.steps[i - 1].rn !== s.rn || i === 0 && anim) plBanner(rLab(pl.b, s.rn));
  if(pl.ex){ plBoard(s); plScene(i); document.getElementById("pl-bar").value = i; document.getElementById("pl-pos").textContent = `${rLab(pl.b, s.rn)}  ${i + 1} / ${pl.steps.length}`; return; }
  { const tg = new Set(plTargets(s.e)); document.querySelectorAll("#pl-spl .pl-spc").forEach(x => { x.classList.toggle("act", x.dataset.k === s.k); x.classList.toggle("tg", tg.has(x.dataset.k) && x.dataset.k !== s.k); }); }
  /* コマの位置: このカウントの後 */
  Object.keys(pl.meta).forEach(k => {
    const el = plTok(k); if(!el) return;
    const p = s.after[k];
    if(!p){ el.style.display = "none"; return; }
    el.style.display = ""; const { x, y } = plXY(p);
    if(!anim) el.style.transition = "none";
    el.style.transform = `translate(${x}px,${y}px)`;
    if(!anim){ el.getBoundingClientRect(); el.style.transition = ""; }
    el.classList.remove("act", "tg", "dim", "s-ko", "s-down", "s-mad");
    const sv = (s.va || {})[k] || (s.en || {})[k], tag = simTag(sv); if(tag) el.classList.add(/死亡|戦闘不能/.test(tag) ? "s-down" : tag === "発狂" ? "s-mad" : "s-ko");
  });
  const tg = plTargets(e);
  const me = plTok(s.k); if(me) me.classList.add("act");
  tg.forEach(k => { const el = plTok(k); if(el) el.classList.add("tg"); });
  /* 移動の軌跡・対象への線・結果 */
  const fx = document.getElementById("pl-fx"); let h = "";
  const a = s.after[s.k];
  if(s.from && a && (s.from.r !== a.r || s.from.c !== a.c)){ const p = plXY(s.from), q = plXY(a); h += `<line class="trail" x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}"/>`; }
  if(a) tg.forEach(k => { const t = s.after[k]; if(!t || k === s.k) return; const p = plXY(a), q = plXY(t), dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1, sh = .5 / L;
    h += `<line class="shot${e.res === "o" || e.res === "C" ? " ok" : ""}" x1="${p.x + dx * sh}" y1="${p.y + dy * sh}" x2="${q.x - dx * sh}" y2="${q.y - dy * sh}"/>`; });
  if(a && (e.roll !== undefined || e.res)){
    const col = { o:"#1a7f4b", x:"#7b8a93", C:"#c98a00", F:"#d6453d" }[e.res] || "#123b4f", p = plXY(a);
    h += `<text class="pop" x="${p.x}" y="${p.y - .75}" fill="${col}">${e.roll ?? ""}${e.res ? " " + ({ o:"〇", x:"✕", C:"C", F:"F" }[e.res]) : ""}</text>`;
  }
  fx.innerHTML = "";
  const delay = anim && a && s.from && (s.from.r !== a.r || s.from.c !== a.c) ? 420 : 0;
  clearTimeout(pl.fxT); pl.fxT = setTimeout(() => { fx.innerHTML = h; }, delay);
  /* 下の戦闘シーン(ゲームふう): 左に行動した人、右に対象の立ち絵。真ん中に行動・出目・結果 */
  plScene(i);
  document.getElementById("pl-bar").value = i;
  document.getElementById("pl-pos").textContent = `${s.rn}R  ${i + 1} / ${pl.steps.length}`;
  plFollow(anim);
}
/* 探索の盤面: 場所ごとの枠に、そこにいる人を並べる(いまの行の場所を強調) */
function plBoard(s){
  const el = document.getElementById("pl-board"), places = new Map(), tg = new Set(plTargets(s.e));
  Object.entries(s.where || {}).forEach(([k, L]) => { if(!places.has(L)) places.set(L, []); places.get(L).push(k); });
  const ord = k => isAlly(k) ? +k.slice(2) : 100;
  el.innerHTML = [...places].map(([L, ks]) => `<div class="pb-pl${L === s.loc ? " on" : ""}"><div class="pb-h">${esc(L || "場所なし")}</div><div class="pb-m">${ks.sort((a, c) => ord(a) - ord(c)).map(k => {
    const m = pl.meta[k] || {}, t = simTag((s.va || {})[k] || (s.en || {})[k]);
    return `<span class="pb-c${k === s.k ? " act" : ""}${tg.has(k) && k !== s.k ? " tg" : ""}${t ? (/死亡|戦闘不能/.test(t) ? " s-down" : " s-ko") : ""}" style="--c:${m.hex || "#9a4b45"}"><i>${esc(m.lab || "?")}</i>${esc(m.name || "")}${t ? ` <em>${t}</em>` : ""}</span>`; }).join("")}</div></div>`).join("") || `<div class="hint">まだだれもいません</div>`;
}

/* ===== 戦闘シーン ===== */
const PH_IMG = "https://www.23lv.cfbx.jp/roado-up/img/202612/3964821fd3b2f30b5f440986.webp";   // 立ち絵がない人(敵・NPC)の仮の立ち絵
const PH_F = [50, 50, .24];                                   // 仮の立ち絵(絵文字)は小さいので大きめに映す
const BS_RES = { o:"成功", x:"失敗", C:"クリティカル!", F:"ファンブル…" };
function plPic(k, side, n, boxH){
  const m = pl.meta[k] || {}, ho = m.ho, own = ho && FACE[ho] && FACE[ho].u;
  const ph = !own || FACE[ho].f.join() === "50,45,0.6";                      // 立ち絵がない人・仮の絵文字の人
  const u = own ? FACE[ho].u : PH_IMG, [fx, fy, fw] = ph ? PH_F : FACE[ho].f, bh = boxH || pl.bh || 200, w = Math.round(bh * .26 / fw * (n ? .8 : 1));   // カットインの小さい枠では顔が枠いっぱいに   // 顔の幅が枠の高さの約1/4になるように
  return `<div class="bs-pic ${side}${n ? " sub" + n : ""}${ph ? " ph" : ""}"><img src="${esc(u)}" alt="" referrerpolicy="no-referrer" style="width:${w}px; transform:translate(-${fx}%, -${fy}%)" onerror="this.onerror=null; this.src='${PH_IMG}'"></div>`;
}
function plPlate(k, side, text){
  const m = pl.meta[k] || {}, hex = m.hex || "#9a4b45";
  const nm = k ? (m.ho ? `<small>HO${m.ho}</small>${esc(m.name)}` : esc(m.name || "?")) : esc(text || "");
  return `<div class="bs-plate ${side}${m.ho ? "" : " en"}" style="--c:${hex}">${nm}</div>`;
}
/* 割り込み(sub)は、直前の通常の行動の場面にそのまま足していく */
function plParent(i){
  const s = pl.steps[i]; if(!s.e.sub) return i;
  let p = i - 1; while(p >= 0 && pl.steps[p].e.sub && pl.steps[p].rn === s.rn) p--;
  return p >= 0 && pl.steps[p].rn === s.rn ? p : i;
}
/* 数字のふきだし: 備考と行動から、ダメージ・回復・装甲・SAN・〇・バフを読み取る。who = コマ(whoKey) */
function plPopsLegacy(e, actor, tgs){   /* 前の書き方(備考の文)を読む。今は結果欄への移し替えだけに使う */
  const out = [], note = e.note || "", act = e.act || "", add = (who, t, c) => out.push({ who, t, c });
  const tg = tgs.length ? tgs : [];
  /* SAN(「KのSAN-2」は頭文字の人。保険適用は対象。それ以外は行動した人) */
  if(!/(?:Ominous|(?:^|[^A-Za-z])O)で成功/.test(note)) note.replace(/(?:([A-Z])の)?SAN\s*([+-−]\s*\d+)/g, (m, ini, v) => {   // O(保険)で成功にした行のSANは、下の「保険適用」の行で出す
    const n = v.replace(/\s|−/g, c => c === "−" ? "-" : "");
    const h = ini && HO.find(x => x.en[0] === ini);
    const who = h ? "ho" + h.ho : e.ho === 15 && act === "HO：保険適用" && tg.length ? tg[0] : actor;
    add(who, "SAN" + n, "san"); return m;
  });
  note.replace(/〇\s*([+-]\s*\d+)/g, (m, v) => { add(actor, "〇" + v.replace(/\s/g, ""), "maru"); return m; });
  const ok = okRes(e);
  /* ダメージ(「ダメージ：7」「ダメージ18+6」「44点」) */
  let dmg = null;
  const dm = /ダメージ\s*[：:]?\s*(\d+(?:\s*\+\s*\d+)*)/.exec(note) || (!/回復/.test(act + note) ? /(?:^|[\s　→])(\d+)\s*点/.exec(note) : null);
  if(dm) dmg = dm[1].split("+").reduce((a, x) => a + (+x || 0), 0);
  if(/回復|応急|医学|CBRB/.test(act) && !/MP回復/.test(act)){
    const hv = /(\d+)\s*点|回復量\s*\+?\s*(\d+)/.exec(note);
    (tg.length ? tg : [actor]).forEach(k => add(k, hv ? "HP+" + (hv[1] || hv[2]) : "HP回復", "heal"));
  } else if(dmg !== null && isKabau(act)){
    add(actor, "HP-" + dmg, "dmg");                            // かばう: 受けたのは庇った人
  } else if(dmg !== null && ok){
    add(tg[0] || null, "HP-" + dmg, "dmg");
  }
  if(isKabau(act) && ok) add(actor, "かばう!", "buff");
  if(/MP回復/.test(act) && ok){ const hv = /回復量\s*\+?\s*(\d+)/.exec(note); (tg.length ? tg : [actor]).forEach(k => add(k, hv ? "MP+" + hv[1] : "MP回復", "mp")); }
  if(/装甲付与|HO：装甲$/.test(act) && ok) (tg.length ? tg : [actor]).forEach(k => add(k, "装甲+3", "arm"));
  const am = /装甲\s*([+-]\s*\d+)/.exec(note); if(am) add(tg[0] || actor, "装甲" + am[1].replace(/\s/g, ""), "arm");
  if(/装甲消滅/.test(note) || /装甲剥がし/.test(act) && ok) (tg.length ? tg : []).forEach(k => add(k, "装甲0", "arm"));
  if(ok){
    const buff = [[/攻撃バフ/, "攻撃↑"], [/移動バフ/, "移動↑"], [/移動阻害/, "移動×"], [/技能デバフ/, "技能↓"], [/ゾンビ/, "疑似ゾンビ"], [/ステータス開示/, "開示"], [/行動阻害/, "阻害"]].find(([r]) => r.test(act));
    if(buff) (tg.length ? tg : []).forEach(k => add(k, buff[1], "buff"));
  }
  if(dmg === null && /回避\s*\d*\s*(成功|C)/.test(note) && tg.length) add(tg[0], "回避!", "miss");
  return out;
}
const isAlly = k => /^ho\d+$/.test(k || "");
/* 失敗・ファンブルの出目が、O(Ominous: ストックがあるときの差し込み)や S(Stardust)で成功になった行。
   Oの「保険起動」(ストックを溜める側)は、成功への書き換えにはならない */
function plConv(e){                                          // O・S で成否が変わった行
  if(!e.cv || !e.res0 || e.res0 === e.res) return "";
  return e.cv === "O" ? "Ominous" : "Stardust";
}
function plMid(e, rn, k, side){
  const m = pl.meta[k] || {};
  const cv = plConv(e);   /* Ominous(O)・Stardust(S)で失敗が成功に変わった行 */
  const res = !e.res ? "" : cv ? `<div class="bs-res cv ${e.res0}"><span class="cv-was">${BS_RES[e.res0]}</span><span class="cv-now">${BS_RES[e.res]}</span></div><span class="cv-by">${cv}!</span>` : `<div class="bs-res ${e.res}">${BS_RES[e.res]}</div>`;
  const adj = ROLLADJ.has(e) ? ROLLADJ.get(e) : null;
  const roll = e.roll !== undefined ? `<div class="bs-roll"><span>出目</span><b class="${e.res0 || e.res || ""}${cv ? " cvr" : ""}">${e.roll}</b>${adj !== null ? `<b class="radj">→${adj}</b>` : ""}</div>` : "";
  const meta = [esc(rLab(pl.b, rn)), pl.ex && e.loc ? `場所 ${esc(e.loc)}` : "", e.pre ? esc(preText(e.pre)) : "", e.sanc ? `SANc ${esc(e.sanc)}` : "", e.mp ? `MP ${e.mp}` : "", (e.from || e.to) ? `移動 ${esc(e.from || "")}${e.to && e.to !== e.from ? "→" + esc(e.to) : ""}` : "", e.tgt ? `対象 ${esc(tgtNames(e.tgt))}` : ""].filter(Boolean).join(" ／ ");
  return `<div class="bs-mid ${side}" style="--c:${m.hex || "#9a4b45"}"><div class="bs-l1"><span class="bs-who">${m.ho ? "HO" + m.ho + " " : ""}${esc(m.name || "")}</span><span class="bs-act">${esc(e.act || "(行動なし)")}</span></div><div class="bs-row">${roll}${res}${e.note ? `<span class="bs-note" title="${esc(e.note)}">${esc(e.note)}</span>` : ""}</div><div class="bs-meta">${meta}</div></div>`;
}
function plSubLine(s){
  const e = s.e, m = pl.meta[s.k] || {};
  return `<div class="bs-subl${lv(e) >= 2 ? " l2" : ""}" style="--c:${m.hex || "#9a4b45"}"><div class="bs-mini">${plPic(s.k, "c", 0, 90)}</div><div class="bs-subt"><b>割り込み ${m.ho ? "HO" + m.ho + " " : ""}${esc(m.name || "")}</b><span>${esc(e.act || "")}${e.roll !== undefined ? ` <i class="${e.res || ""}">${e.roll}${ROLLADJ.has(e) ? "→" + ROLLADJ.get(e) : ""}</i>` : ""}${e.res0 && e.res0 !== e.res ? " " + BS_RES[e.res0] + "→" : ""}${e.res ? (e.res0 && e.res0 !== e.res ? "" : " ") + BS_RES[e.res] : ""}${e.cv && e.res0 && e.res0 !== e.res ? `(${e.cv === "O" ? "Ominous" : "Stardust"})` : ""}</span>${e.note ? `<em>${esc(e.note)}</em>` : ""}</div></div>`;
}
/* ふきだしに合わせた立ち絵の動き: HP・SANが減ったらダメージ(揺れて赤く光る)、回避成功なら横にさっとよける */
function plFx(bs, at, delay){
  ["l", "c", "r"].forEach(sd => {
    const el = bs.querySelector(`.bs-slot.${sd}`); if(!el) return;
    const L = at[sd] || [], hit = L.some(x => x.c === "dmg" || x.c === "ko" || (x.c === "san" || x.c === "arm") && /-/.test(x.t)), miss = L.some(x => x.c === "miss");
    el.classList.remove("hit", "dodge"); void el.offsetWidth;
    el.style.setProperty("--fxd", delay + "s");
    if(miss) el.classList.add("dodge"); else if(hit) el.classList.add("hit");
  });
}
function plPopHtml(list, delay){
  const g = []; list.forEach(x => { const y = g.find(z => z.t === x.t && z.c === x.c); if(y) y.n++; else g.push({ ...x, n:1 }); });   // 同じものは「×3」にまとめる
  list = g.map(x => ({ ...x, t:x.n > 1 ? `${x.t} ×${x.n}` : x.t }));
  return list.map((x, n) => `<span class="bs-pop ${x.c}" style="animation-delay:${delay + n * .18}s">${esc(x.t)}</span>`).join("");
}
/* 立ち絵の置き場所: 仲間は左、敵は右。行動した人と同じ側の対象は真ん中 */
function plLayout(base){
  const e = base.e, tg = plTargets(e).filter(k => k !== base.k), ally = isAlly(base.k);
  const slots = { l:[], c:[], r:[] };
  slots[ally ? "l" : "r"].push(base.k);
  tg.forEach(k => { const same = isAlly(k) === ally; slots[same ? "c" : (isAlly(k) ? "l" : "r")].push(k); });
  return { slots, ally, tg, rawT:!tg.length && e.tgt ? tgtNames(e.tgt) : "" };
}
/* 状態(気絶・戦闘不能・死亡)を、立ち絵の枠に出す */
function plState(bs, st){
  bs.querySelectorAll(".bs-slot").forEach(sl => {
    const k = sl.dataset.k; sl.classList.remove("s-ko", "s-down", "s-mad"); const old = sl.querySelector(".bs-state"); if(old) old.remove();
    if(!k) return;
    const t = (st.va || {})[k] || (st.en || {})[k], tag = simTag(t); if(!tag) return;
    sl.classList.add(/死亡|戦闘不能/.test(tag) ? "s-down" : tag === "発狂" ? "s-mad" : "s-ko");
    const pp = sl.querySelector(".bs-pops"); if(pp && [...pp.children].some(x => x.textContent.trim() === tag)) return;   /* いまふきだしで同じことを言っているときは、札は次の場面から(2回出さない) */
    sl.insertAdjacentHTML("beforeend", `<div class="bs-state">${tag}</div>`);
  });
}
function plSlotHtml(side, keys, actor, pops, rawT){
  if(!keys.length && !rawT) return "";
  const show = keys.slice(0, 3);
  const pics = show.slice(1).map((k, n) => plPic(k, side, n + 1)).join("") + (show.length ? plPic(show[0], side, 0).replace('class="bs-pic', `class="bs-pic${show[0] === actor ? " bs-act-pic" : ""}`) : plPic("", side));
  const plate = show.length ? plPlate(show[0], side) : plPlate("", side, rawT);
  const more = keys.length > 1 ? `<div class="bs-more">${keys.slice(1, 3).map(k => esc(pl.meta[k].name)).join("・")}${keys.length > 3 ? ` ほか${keys.length - 3}` : ""}</div>` : "";
  const hud = show.length && isAlly(show[0]) ? `<div class="bs-hud" data-k="${show[0]}">${["hp", "mp", "san"].map(x => `<div class="hud-r ${x}" data-s="${x}"><span class="hud-l">${x.toUpperCase()}</span><span class="hud-bar"><i></i></span><b class="hud-n"></b></div>`).join("")}<div class="hud-arm" hidden></div></div>` : "";
  return `<div class="bs-slot ${side}" data-k="${esc(show[0] || "")}">${pics}${plate}${more}${hud}<div class="bs-pops">${pops}</div></div>`;
}
function plScene(i){
  const cap = document.getElementById("pl-cap");
  pl.bh = cap.clientHeight || 200;
  plBg();
  const p = plParent(i), base = pl.steps[p], subs = p === i ? [] : pl.steps.slice(p + 1, i + 1);
  const e = base.e, L = plLayout(base), side = L.ally ? "l" : "r";
  let kbNew = false;
  subs.forEach(sb => {
    if(!isKabau(sb.e.act) || !okRes(sb.e)) return;
    const pt = plTargets(sb.e)[0], sd = ["l", "c", "r"].find(x => L.slots[x].includes(pt)) || (isAlly(sb.k) === L.ally ? "c" : L.ally ? "r" : "l");
    ["l", "c", "r"].forEach(x => { L.slots[x] = L.slots[x].filter(k => k !== sb.k); });
    L.slots[sd].unshift(sb.k);
    if(sb === subs[subs.length - 1]) kbNew = true;
  });
  /* ふきだしは、いま足された行(割り込みならその行)の分だけ。出す場所は、その人がいる立ち絵 */
  const now = subs.length ? subs[subs.length - 1] : base;
  const pops = (now.ev || []).filter(x => x.c !== "warn" && x.c !== "ask"), at = { l:[], c:[], r:[] };   /* ふきだしは、計算で起きたこと */
  const slotOf = k => ["l", "c", "r"].find(sd => L.slots[sd][0] === k) || ["l", "c", "r"].find(sd => L.slots[sd].includes(k)) || side;
  pops.forEach(x => at[x.who ? slotOf(x.who) : (L.slots.r.length && side === "l" ? "r" : L.slots.l.length && side === "r" ? "l" : side)].push(x));
  /* 同じ場面の続き(割り込みが1つ増えただけ)なら、描き直さずに足すだけ */
  if(pl.scene && pl.scene.p === p && pl.scene.n === subs.length - 1 && subs.length && !kbNew){
    const bs = cap.firstElementChild;
    bs.querySelector(".bs-subs").insertAdjacentHTML("afterbegin", plSubLine(now));
    ["l", "c", "r"].forEach(sd => { const el = bs.querySelector(`.bs-slot.${sd} .bs-pops`); if(el) el.innerHTML = plPopHtml(at[sd], .45); });
    plFx(bs, at, .5);
    pl.scene.n = subs.length;
    plHud(now, true); plState(bs, now);
    return;
  }
  const still = subs.length > 0;
  cap.innerHTML = `<div class="bs${still ? " go still" : ""}">
    ${plSlotHtml("l", L.slots.l, base.k, plPopHtml(at.l, .75), side === "l" ? "" : L.rawT)}
    ${plSlotHtml("c", L.slots.c, base.k, plPopHtml(at.c, .75), "")}
    ${plSlotHtml("r", L.slots.r, base.k, plPopHtml(at.r, .75), side === "r" ? "" : L.rawT)}
    ${plMid(e, base.rn, base.k, side)}
    <div class="bs-subs ${side}">${subs.map(plSubLine).reverse().join("")}</div>
  </div>`;
  pl.scene = { p, n:subs.length };
  const bs = cap.firstElementChild;
  if(!still){ void bs.offsetWidth; bs.classList.add("go"); }
  if(e.res === "F") bs.classList.add("fumble"); if(e.res === "C") bs.classList.add("crit");
  plFx(bs, at, still ? .5 : .8);
  plHud(now, !still); plState(bs, now);
}
/* HP・MP・SANの表示。変わったものは、前の値から数字がカウントダウン(アップ)していく */
function plHud(st, anim){
  document.querySelectorAll("#pl-cap .bs-hud").forEach(h => {
    const k = h.dataset.k, a = (st.va || {})[k], b = anim && st.vb ? st.vb[k] : a, mx = STATS[+k.slice(2)] || {};
    if(!a) return;
    const ar = h.querySelector(".hud-arm"), av = a.arm || 0, bv = b ? b.arm || 0 : av;   /* 装甲(あるときだけ) */
    if(ar){ const sk = SV_STK[+(h.dataset.k || "").slice(2)], skn = a.stk || 0; const put = v => { ar.hidden = !v && !(sk && skn); ar.textContent = [v ? `装甲 ${v}` : "", sk && skn ? `${sk} ${skn}` : "", a.maru ? `〇 ${a.maru}` : "", a.tr ? "宝物" : "", a.kj ? "机上" : "", a.zb === 1 ? "ゾンビ" : "", Object.keys(a.unk || {}).length ? "?推定" : ""].filter(Boolean).join(" ・ "); ar.hidden = !ar.textContent; }; put(bv); clearTimeout(ar._t); if(bv !== av) ar._t = setTimeout(() => { put(av); ar.classList.remove("chg"); void ar.offsetWidth; ar.classList.add("chg"); }, 750); else put(av); }
    h.querySelectorAll(".hud-r").forEach(r => {
      const x = r.dataset.s, to = a[x], from = b ? b[x] : to, max = x === "san" ? 99 : a[x + "Max"] || mx[x], n = r.querySelector(".hud-n"), bar = r.querySelector("i");
      const pct = v => Math.max(0, Math.min(100, v / max * 100)) + "%";
      r.classList.remove("dn", "up");
      if(from === to || !anim){ n.textContent = to; bar.style.transition = "none"; bar.style.width = pct(to); return; }
      n.textContent = from; bar.style.transition = "none"; bar.style.width = pct(from);
      clearTimeout(r._t); cancelAnimationFrame(r._a);
      r._t = setTimeout(() => {
        r.classList.add(to < from ? "dn" : "up");
        bar.style.transition = "width .9s ease-out"; bar.style.width = pct(to);
        const t0 = performance.now(), dur = 900;
        const tick = now2 => { const q = Math.min(1, (now2 - t0) / dur); n.textContent = Math.round(from + (to - from) * q); if(q < 1) r._a = requestAnimationFrame(tick); };
        r._a = requestAnimationFrame(tick);
      }, 750);
    });
  });
}
/* 背景: 戦闘の名前から自動で選ぶ(下の「背景」で変えられる。この端末に覚える) */
const BG_KEY = "roado-receipt-bg-v1";
let bgSel = {}; try { bgSel = JSON.parse(localStorage.getItem(BG_KEY) || "{}"); } catch(e){}
const bgAuto = t => /洞窟|地下|坑道|鍾乳|洞穴|ダンジョン/.test(t) ? "cave" : /嵐|暗雲|荒天|荒海|女王/.test(t) ? "storm" : /海底|海中/.test(t) ? "sea" : /船|甲板/.test(t) ? "ship" : /村|島/.test(t) ? "village" : "field";
function plBg(){
  const b = pl.b; if(!b) return;
  const v = bgSel[b.id] || bgAuto(b.title), cap = document.getElementById("pl-cap");
  cap.className = "pl-cap bg-" + v;
  const sel = document.getElementById("pl-bg"); if(sel) sel.value = bgSel[b.id] || "";
}
function plBanner(t){ const b = document.getElementById("pl-banner"); b.hidden = true; b.textContent = "◆ " + t; void b.offsetWidth; b.hidden = false; clearTimeout(pl.banT); pl.banT = setTimeout(() => b.hidden = true, 1200); }
function plStop(){ clearTimeout(pl.timer); pl.timer = null; document.getElementById("pl-play").textContent = "▶"; }
function plTick(){
  if(pl.i >= pl.steps.length - 1){ plStop(); return; }
  plShow(pl.i + 1);
  const next = pl.steps[pl.i + 1], extra = next && next.rn !== pl.steps[pl.i].rn ? 1000 : 0;
  pl.timer = setTimeout(plTick, +document.getElementById("pl-spd").value + extra);
}
function plPlay(){ if(pl.timer){ plStop(); return; } if(pl.i >= pl.steps.length - 1) plShow(0, false); document.getElementById("pl-play").textContent = "⏸"; pl.timer = setTimeout(plTick, 300); }
function plOpen(on){
  pl.on = on; plStop();
  document.querySelectorAll(".vw button").forEach(x => x.classList.toggle("on", (x.dataset.vw === "play") === on));
  document.getElementById("pl").hidden = !on; document.getElementById("rcp").classList.toggle("playing", on);
  if(on){ plBuild(); document.getElementById("pl").classList.toggle("ex", !!pl.ex); setTimeout(() => plZoom(plZ.z, false), 0); document.getElementById("pl-bar").max = Math.max(0, pl.steps.length - 1); if(pl.b) plDrawStatic(); plShow(0, false); }
}
document.addEventListener("click", e => {
  const t = e.target; if(!t.closest) return;
  const v = t.closest("[data-vw]"); if(v){ plOpen(v.dataset.vw === "play"); return; }
  if(t.id === "pl-play"){ plPlay(); return; }
  if(t.id === "pl-prev"){ plStop(); plShow(pl.i - 1, false); return; }
  if(t.id === "pl-next"){ plStop(); plShow(pl.i + 1); return; }
  if(t.id === "pl-first"){ plStop(); const rn = pl.steps[pl.i]?.rn; const j = pl.steps.findIndex(s => s.rn === rn); plShow(j > 0 && j === pl.i ? pl.steps.findIndex(s => s.rn === pl.steps[j - 1].rn) : Math.max(0, j), false); return; }
});
document.getElementById("pl-bar").addEventListener("input", e => { plStop(); plShow(+e.target.value, false); });
/* マップの大きさ: 「横幅いっぱい」はマップ全体を横幅に合わせて大きくし、ページの中を縦にスクロールして見る(見る人の端末に保存) */
const MZ_KEY = "roado-receipt-mapz-v1";
function plMz(v){
  document.getElementById("pl").classList.toggle("mzw", v === "w");
  const root = document.getElementById("rcp") || document.querySelector(".wrap"); if(root) root.classList.toggle("mapz", v === "w");
  document.getElementById("pl-mz").value = v;
}
document.getElementById("pl-mz").addEventListener("change", e => { try { localStorage.setItem(MZ_KEY, e.target.value); } catch(x){} plMz(e.target.value); });
try { plMz(localStorage.getItem(MZ_KEY) || ""); } catch(x){ plMz(""); }
/* ===== マップの拡大(機能ごとに切り替え。見る人の端末に保存) =====
   拡大: なし/150%/200%/300%(ドラッグで動かす) ／ 追いかける: 動いた人と対象が見える所へ自動で ／ ホイール・ピンチ: Ctrl+ホイール・2本指で拡大 */
const ZM_KEY = "roado-receipt-zoom-v1";
const plZ = { z:1, follow:true, pinch:false };
try { const v = JSON.parse(localStorage.getItem(ZM_KEY) || "{}"); if(v.z >= 1 && v.z <= 4) plZ.z = v.z; if(typeof v.follow === "boolean") plZ.follow = v.follow; if(typeof v.pinch === "boolean") plZ.pinch = v.pinch; } catch(x){}
const plZSave = () => { try { localStorage.setItem(ZM_KEY, JSON.stringify(plZ)); } catch(x){} };
function plZoom(z, save = true){
  const vp = document.getElementById("pl-vp"); z = Math.max(1, Math.min(4, Math.round(z * 100) / 100));
  const fx = vp.scrollWidth ? (vp.scrollLeft + vp.clientWidth / 2) / vp.scrollWidth : .5, fy = vp.scrollHeight ? (vp.scrollTop + vp.clientHeight / 2) / vp.scrollHeight : .5;
  plZ.z = z; vp.style.setProperty("--zm", z); vp.classList.toggle("zm", z > 1);
  vp.style.touchAction = z > 1 || plZ.pinch ? "none" : "";
  vp.scrollLeft = fx * vp.scrollWidth - vp.clientWidth / 2; vp.scrollTop = fy * vp.scrollHeight - vp.clientHeight / 2;   /* 見ていた所を真ん中に保つ */
  const sel = document.getElementById("pl-zm"); let o = [...sel.options].find(x => +x.value === z);
  if(!o){ o = sel.querySelector("[data-custom]") || sel.appendChild(Object.assign(document.createElement("option"), { })); o.dataset.custom = 1; o.value = String(z); o.textContent = `拡大: ${Math.round(z * 100)}%`; }
  sel.value = o.value;
  if(save) plZSave();
  if(z > 1) plFollow(false);
}
/* 追いかける: このカウントの行動した人と対象が入るように、マップを動かす */
function plFollow(anim){
  if(!plZ.follow || plZ.z <= 1 || pl.ex) return;
  const s = pl.steps[pl.i], vp = document.getElementById("pl-vp"), svg = document.getElementById("pl-svg"); if(!s || !svg.viewBox.baseVal) return;
  const pts = [s.k, ...plTargets(s.e)].map(k => s.after[k]).filter(Boolean).map(plXY); if(!pts.length) return;
  const vb = svg.viewBox.baseVal, W = svg.clientWidth, H = svg.clientHeight, sc = Math.min(W / vb.width, H / vb.height), ox = (W - vb.width * sc) / 2, oy = (H - vb.height * sc) / 2;
  const xs = pts.map(p => ox + p.x * sc), ys = pts.map(p => oy + p.y * sc);
  vp.scrollTo({ left:(Math.min(...xs) + Math.max(...xs)) / 2 - vp.clientWidth / 2, top:(Math.min(...ys) + Math.max(...ys)) / 2 - vp.clientHeight / 2, behavior:anim ? "smooth" : "auto" });
}
document.getElementById("pl-zm").addEventListener("change", e => plZoom(+e.target.value));
document.getElementById("pl-follow").addEventListener("change", e => { plZ.follow = e.target.checked; plZSave(); plFollow(true); });
document.getElementById("pl-pinch").addEventListener("change", e => { plZ.pinch = e.target.checked; plZSave(); plZoom(plZ.z); });
{ /* ドラッグで動かす(動かしたら「追いかける」は止める)・2本指で拡大 */
  const vp = document.getElementById("pl-vp"), ptrs = new Map(); let pan = null, pinch0 = null;
  vp.addEventListener("pointerdown", e => {
    if(plZ.z <= 1 && !plZ.pinch) return;
    ptrs.set(e.pointerId, { x:e.clientX, y:e.clientY }); try { vp.setPointerCapture(e.pointerId); } catch(x){}
    if(ptrs.size === 1) pan = { x:e.clientX, y:e.clientY, l:vp.scrollLeft, t:vp.scrollTop, moved:false };
    if(ptrs.size === 2 && plZ.pinch){ const [a, b] = [...ptrs.values()]; pinch0 = { d:Math.hypot(a.x - b.x, a.y - b.y) || 1, z:plZ.z }; pan = null; }
  });
  vp.addEventListener("pointermove", e => {
    if(!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x:e.clientX, y:e.clientY });
    if(pinch0 && ptrs.size === 2){ const [a, b] = [...ptrs.values()]; plZoom(pinch0.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch0.d, false); return; }
    if(!pan || plZ.z <= 1) return;
    const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
    if(!pan.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
    if(!pan.moved){ pan.moved = true; vp.classList.add("grab"); if(plZ.follow){ plZ.follow = false; document.getElementById("pl-follow").checked = false; plZSave(); } }
    vp.scrollLeft = pan.l - dx; vp.scrollTop = pan.t - dy;
  });
  const end = e => { ptrs.delete(e.pointerId); if(ptrs.size < 2 && pinch0){ pinch0 = null; plZSave(); } if(!ptrs.size){ pan = null; vp.classList.remove("grab"); } };
  vp.addEventListener("pointerup", end); vp.addEventListener("pointercancel", end);
  vp.addEventListener("wheel", e => { if(!plZ.pinch || !(e.ctrlKey || e.metaKey)) return; e.preventDefault(); plZoom(plZ.z * (e.deltaY < 0 ? 1.15 : 1 / 1.15)); }, { passive:false });
}
document.getElementById("pl-follow").checked = plZ.follow; document.getElementById("pl-pinch").checked = plZ.pinch;
document.getElementById("pl-bg").addEventListener("change", e => { if(!pl.b) return; if(e.target.value) bgSel[pl.b.id] = e.target.value; else delete bgSel[pl.b.id]; try { localStorage.setItem(BG_KEY, JSON.stringify(bgSel)); } catch(x){} plBg(); });
document.getElementById("pl-swap").addEventListener("change", e => { pl.swap = e.target.checked; plDrawStatic(); plShow(pl.i, false); });
document.addEventListener("keydown", e => {
  if(!pl.on || state.page !== "receipt" || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || "") && document.activeElement.type !== "range") return;
  if(document.querySelector(".ed:not([hidden])")) return;
  if(e.key === "ArrowRight"){ e.preventDefault(); plStop(); plShow(pl.i + 1); }
  else if(e.key === "ArrowLeft"){ e.preventDefault(); plStop(); plShow(pl.i - 1, false); }
  else if(e.key === " "){ e.preventDefault(); plPlay(); }
});
/* 戦闘・ラウンドを切り替えたら作り直す */
const _plDraw = draw;
draw = function(...a){ const r = _plDraw.apply(this, a); if(pl.on && (pl.b !== B() || pl.rnd !== rnd)) plOpen(true); return r; };

/* ===== 戦闘の開始時の値(HP・MP・SAN) =====
   戦闘 b.start = { at:"記録した日時", v:{ "HO番号":{ hp, mp, san } } }。空欄 = 満タン扱い。
   ポータルでは「＋ 新しい戦闘」のとき、データ一覧の今の値を自動で入れる */
const SV_MAX = {"1":{"hp":12,"mp":15,"san":75},"2":{"hp":10,"mp":16,"san":80},"3":{"hp":12,"mp":16,"san":80},"4":{"hp":18,"mp":17,"san":85},"5":{"hp":11,"mp":19,"san":95},"6":{"hp":12,"mp":18,"san":90},"7":{"hp":9,"mp":17,"san":85},"8":{"hp":16,"mp":15,"san":75},"9":{"hp":14,"mp":19,"san":95},"10":{"hp":11,"mp":19,"san":95},"11":{"hp":17,"mp":15,"san":75},"12":{"hp":11,"mp":16,"san":80},"13":{"hp":11,"mp":17,"san":85},"14":{"hp":12,"mp":19,"san":95},"15":{"hp":13,"mp":15,"san":75},"16":{"hp":12,"mp":15,"san":75},"17":{"hp":12,"mp":15,"san":75},"18":{"hp":14,"mp":14,"san":70},"19":{"hp":13,"mp":17,"san":85},"20":{"hp":13,"mp":14,"san":70},"21":{"hp":11,"mp":18,"san":90},"22":{"hp":15,"mp":18,"san":90},"23":{"hp":19,"mp":12,"san":60},"24":{"hp":12,"mp":15,"san":75},"25":{"hp":12,"mp":15,"san":75},"26":{"hp":14,"mp":12,"san":60}};
const SV_K = ["hp", "mp", "san", "arm", "maru", "stk"], SV_N = { hp:"HP", mp:"MP", san:"SAN", arm:"装甲", maru:"〇", stk:"ストック" };
const SV_STK = { 2:"動物", 15:"保険" };                        // ストックを持つHO(HO2 動物の数・HO15 保険のストック)
const svHasLive = () => typeof liveOf === "function";
/* 満タンの値(データ一覧で最大値が書き換えてあれば、そちら) */
function svMax(ho, k){
  if(k === "arm" || k === "stk" || k === "maru") return 0;     // 装甲・〇・ストックは、なければ0
  const m = SV_MAX[ho] || {};
  if(svHasLive()){ const L = liveOf(ho); if(k === "hp" && Number.isInteger(L.hpMax)) return L.hpMax; if(k === "mp" && Number.isInteger(L.mpMax)) return L.mpMax; }
  return m[k] ?? null;
}
/* 開始の位置(マス目): 「k12」→「K12」 */
const svPos = v => { const m = /^([A-Za-z])\s*(\d{1,2})$/.exec(String(v || "").normalize("NFKC").trim()); return m ? m[1].toUpperCase() + m[2] : ""; };
const svStartPos = (b, ho) => b && b.start && b.start.v && b.start.v[ho] && b.start.v[ho].pos || "";
let SV_ORD = (() => { try { return localStorage.getItem("roado-sv-ord") === "dex" ? "dex" : "ho"; } catch(e){ return "ho"; } })();
function svSort(){
  const tb = document.getElementById("sv-body"), b = B(), dx = SV_ORD === "dex", d = ho => { const v = b ? iniDex(b, "ho" + ho) : null; return v === null || isNaN(v) ? -1 : v; };
  [...tb.querySelectorAll("tr[data-ho]")].sort((x, y) => dx ? d(+y.dataset.ho) - d(+x.dataset.ho) || x.dataset.ho - y.dataset.ho : x.dataset.ho - y.dataset.ho).forEach(tr => {
    tb.appendChild(tr); const th = tr.querySelector("th"), v = d(+tr.dataset.ho); let sp = th.querySelector(".sv-ini"); if(!sp){ sp = document.createElement("span"); sp.className = "sv-ini"; th.appendChild(sp); } sp.textContent = dx && v >= 0 ? ` DEX ${v}` : ""; });
  document.getElementById("sv-ord").textContent = dx ? "DEX順" : "HO順";
}
document.getElementById("sv-ord").addEventListener("click", () => { SV_ORD = SV_ORD === "dex" ? "ho" : "dex"; try { localStorage.setItem("roado-sv-ord", SV_ORD); } catch(e){} svSort(); });
/* ===== データ一覧へ書き込む(ポータルだけ): 開始時の値 / このレシートの終わりの値 =====
   書き込むのは HP・MP・SAN・装甲(数字だけのとき)・残り回数(HO2・HO15)。終わりの値では、変わった最大値と発狂も。不明(?)の値は書き込まない */
function svToLive(which){
  if(typeof setLive !== "function" || typeof liveOf !== "function"){ toast("データ一覧はポータルでだけ使えます"); return; }
  const b = B(); if(!b) return;
  const vals = {};
  if(which === "end"){
    const E = simEnd(b);
    HO.forEach(h => { const a = E.v["ho" + h.ho]; if(!a) return; const u = a.unk || {}, o = {};
      ["hp", "mp", "san", "arm", "maru", "stk"].forEach(k => { if(!u[k] && a[k] !== undefined && a[k] !== null) o[k] = a[k]; });
      const st = STATS[h.ho] || {}; if(a.hpMax !== undefined && a.hpMax !== (svMax(h.ho, "hp") ?? st.hp)) o.hpMax = a.hpMax; if(a.mpMax !== undefined && a.mpMax !== (svMax(h.ho, "mp") ?? st.mp)) o.mpMax = a.mpMax;
      o.mad = !!a.mad; vals[h.ho] = o; });
  } else {
    document.querySelectorAll("#sv-body [data-sv]").forEach(i => { const k = i.dataset.svk; if(k === "pos") return; const t = i.value.trim() !== "" ? i.value : i.placeholder; if(t === "" || isNaN(+t)) return; (vals[i.dataset.sv] = vals[i.dataset.sv] || {})[k] = Math.round(+t); });
  }
  const lines = [], patches = [];
  Object.entries(vals).forEach(([ho, o]) => {
    ho = +ho; const L = liveOf(ho), h = HO.find(x => x.ho === ho), pt = {}, df = [];
    const put = (key, v, lab, cur) => { if(v === undefined || v === cur) return; pt[key] = v; df.push(`${lab} ${cur ?? "—"}→${v}`); };
    const cl = (v, mx) => Math.max(-99, Math.min(mx, v));
    put("hp", o.hp !== undefined ? cl(o.hp, 999) : undefined, "HP", L.hp);
    put("mp", o.mp !== undefined ? cl(o.mp, 999) : undefined, "MP", L.mp);
    put("san", o.san !== undefined ? cl(o.san, 99) : undefined, "SAN", L.san);
    put("hpMax", o.hpMax, "最大HP", L.hpMax); put("mpMax", o.mpMax, "最大MP", L.mpMax);
    if(o.arm !== undefined && (!L.armor || /^\d+$/.test(String(L.armor)))) put("armor", o.arm > 0 ? String(o.arm) : "", "装甲", L.armor || "");
    if(o.maru !== undefined) put("maru", Math.max(-99, Math.min(99, o.maru)), "〇", L.maru);
    if(o.stk !== undefined && SV_STK[ho]) put("stk", Math.max(0, Math.min(99, o.stk)), SV_STK[ho], L.stk);
    if(o.mad !== undefined && !!L.insane !== o.mad) { pt.insane = o.mad; if(!o.mad) pt.insR = null; df.push(o.mad ? "発狂" : "発狂を外す"); }
    if(df.length){ patches.push([ho, pt]); lines.push(`HO${ho} ${h ? h.pc : ""}: ${df.join("、")}`); }
  });
  if(!patches.length){ toast("データ一覧と同じなので、書き込むものはありません"); return; }
  const head = which === "end" ? `「${b.title}」の終わりの値` : "この表の値(空欄は薄い数字)";
  if(!confirm(`${head}を、データ一覧に書き込みます。みんなが見ているデータ一覧が書き換わります。\n\n${lines.slice(0, 26).join("\n")}\n\nよろしいですか?`)) return;
  patches.forEach(([ho, pt]) => setLive(ho, pt));
  toast(`${patches.length}人分をデータ一覧に書き込みました`);
}
document.getElementById("sv-to-live").addEventListener("click", () => svToLive("start"));
document.getElementById("sv-end-live").addEventListener("click", () => svToLive("end"));
function svClean(x){
  if(!x || typeof x !== "object" || !x.v || typeof x.v !== "object") return null;
  const v = {};
  Object.keys(x.v).forEach(ho => { if(!/^([1-9]|1\d|2[0-6])$/.test(ho)) return; const o = {}; SV_K.forEach(k => { const n = x.v[ho] && x.v[ho][k]; if(Number.isInteger(n) && n >= -99 && n <= 999) o[k] = n; });
    const ps = svPos(x.v[ho] && x.v[ho].pos); if(ps) o.pos = ps; if(Object.keys(o).length) v[ho] = o; });
  return Object.keys(v).length ? { at:String(x.at || "").slice(0, 40), v } : null;
}
/* その戦闘の開始時の値(空欄は満タン) */
function svStart(b, ho){ const s = b && b.start && b.start.v && b.start.v[ho] || {}; const o = {}; SV_K.forEach(k => { o[k] = s[k] ?? (k === "stk" ? stkCarry(b, ho) : svMax(ho, k)); }); return o; }
/* ストックは戦闘をまたいで続く: 開始時の値が空なら、ひとつ前の戦闘の終わりの数 */
function stkCarry(b, ho){
  if(!SV_STK[ho] || !b || typeof db === "undefined") return 0;
  const i = db.battles.indexOf(b); if(i <= 0) return 0;
  const p = db.battles[i - 1], S = simNew(p);
  p.rounds.forEach(r => r.entries.forEach(e => { if(!isBlank(e)) simStep(S, e, whoKey(e)); }));
  return (S.v["ho" + ho] || {}).stk || 0;
}
function svNow(){ const d = new Date(), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; }
/* データ一覧の今の値 */
function svLive(){
  if(!svHasLive()) return null;
  const v = {};
  HO.forEach(h => { const L = liveOf(h.ho), o = {}; SV_K.forEach(k => { if(k === "arm"){ const m = /(\d+)/.exec(L.armor || ""); if(m) o.arm = +m[1]; return; } if(k === "stk" && !SV_STK[h.ho]) return; if(Number.isInteger(L[k])) o[k] = L[k]; }); if(Object.keys(o).length) v[h.ho] = o; });   /* 装甲はデータ一覧のメモの最初の数字 */
  return Object.keys(v).length ? v : null;
}
function svSnap(b){ const v = svLive(); if(!v) return false; b.start = { at:svNow() + " データ一覧から", v }; return true; }
function svMark(){ const bt = document.getElementById("b-sv"), b = B(); if(bt) bt.textContent = b && b.start ? "開始時の値 ✓" : "開始時の値"; }
function svOpen(){
  const b = B(); if(!b){ toast("先にレシートを選んでください"); return; }
  const s = b.start && b.start.v || {}, L = svHasLive();
  document.getElementById("sv-t").textContent = `開始時の値 ― ${b.title}`;
  const P = simPrev(b), carry = (ho, k) => P ? P.v["ho" + ho][k] ?? 0 : (k === "arm" || k === "stk" || k === "maru" ? 0 : svMax(ho, k));
  document.getElementById("sv-at").textContent = b.start ? `記録: ${b.start.at || "日時不明"}` : `まだ記録されていません(${P ? "前のレシートの終わりから続きます" : "全員 満タン扱い"})`;
  document.getElementById("sv-live").hidden = !L;
  document.querySelector("#sv .sv-tb").classList.toggle("ex", isEx(b));
  document.getElementById("sv-body").innerHTML = HO.map(h => `<tr data-ho="${h.ho}"><th><span class="sv-dot" style="background:${h.hex}"></span>HO${h.ho} ${esc(h.pc)}</th>`
    + SV_K.map(k => k === "stk" && !SV_STK[h.ho] ? `<td class="hint">—</td>` : `<td><input type="number" inputmode="numeric" min="-99" max="999" data-sv="${h.ho}" data-svk="${k}" value="${s[h.ho] && s[h.ho][k] !== undefined ? s[h.ho][k] : ""}" placeholder="${carry(h.ho, k) ?? ""}">${k === "hp" || k === "mp" || k === "san" ? `<span class="sv-mx">/${svMax(h.ho, k) ?? "?"}</span>` : ""}</td>`).join("")
    + `<td class="sv-pos"><input type="text" class="sv-p" data-sv="${h.ho}" data-svk="pos" value="${esc(s[h.ho] && s[h.ho].pos || "")}" placeholder="K12" maxlength="4" autocomplete="off"></td></tr>`).join("");
  document.getElementById("sv-out").hidden = typeof setLive !== "function";
  svSort(); document.getElementById("sv").hidden = false;
}
function svClose(){ document.getElementById("sv").hidden = true; }
document.getElementById("sv-live").addEventListener("click", () => {
  const v = svLive(); if(!v){ toast("データ一覧に値が入っていません"); return; }
  document.querySelectorAll("[data-sv]").forEach(i => { if(i.dataset.svk === "pos") return; const o = v[i.dataset.sv]; i.value = o && o[i.dataset.svk] !== undefined ? o[i.dataset.svk] : ""; });   /* 位置はデータ一覧にないので、そのまま */
  document.getElementById("sv-at").textContent = "データ一覧の今の値を入れました(まだ保存していません)";
  document.getElementById("sv-f").dataset.src = "live";
});
document.getElementById("sv-clr").addEventListener("click", () => { document.querySelectorAll("[data-sv]").forEach(i => i.value = ""); document.getElementById("sv-f").dataset.src = ""; });
document.getElementById("sv-cancel").addEventListener("click", svClose);
document.getElementById("sv-f").addEventListener("submit", e => {
  e.preventDefault();
  const b = B(); if(!b) return;
  const v = {};
  let bad = 0;
  document.querySelectorAll("[data-sv]").forEach(i => { if(i.value.trim() === "") return;
    if(i.dataset.svk === "pos"){ const ps = svPos(i.value); if(ps) (v[i.dataset.sv] = v[i.dataset.sv] || {}).pos = ps; else bad++; return; }
    const n = Math.round(+i.value); if(!Number.isFinite(n)) return; (v[i.dataset.sv] = v[i.dataset.sv] || {})[i.dataset.svk] = Math.max(-99, Math.min(999, n)); });
  const f = document.getElementById("sv-f");
  if(Object.keys(v).length) b.start = { at:svNow() + (f.dataset.src === "live" ? " データ一覧から" : " 手入力"), v }; else delete b.start;
  f.dataset.src = ""; save(); svClose(); draw(); if(bad) toast(`位置の書き方が違うものが${bad}件あったので外しました(例: K12)`); else toast(b.start ? "開始時の値を保存しました" : "開始時の値を消しました(前のレシートから続きます)");
});

/* ===== 入力画面: 結果の欄 ===== */
let edFx = [], edCv = "", edKj = "", edAutoSig = "";
/* 自動で入れた結果に手を加えていなければ、行動・対象・成否が変わったときに入れ直す */
const fxUntouched = () => !!edAutoSig && JSON.stringify(edFx) === edAutoSig;
function fxReauto(){ if(edFx.length && !fxUntouched()) return false; const a = fxAuto(readEd(true), edCtx()); if(!a.length || JSON.stringify(a) === JSON.stringify(edFx)) return false; edFx = a; edAutoSig = JSON.stringify(a); fxDraw(); return true; }
function edToks(){                                            // 対象の欄 → 1人ずつ(頭文字・名前)
  const out = [];
  tgtSplit(normTgt(document.getElementById("e-tgt").value.trim()) || "").forEach(t => { if(t === ALL){ out.push(ALL); return; } if(isHoTok(t)) t.replace(/\(\d+\)$/, "").split("→").forEach(g => [...g].forEach(c => out.push(c))); else out.push(t); });
  return [...new Set(out)];
}
function edMe(){ const k = curKey(); return fxTok(k); }
function fxWhoOpts(cur){
  const b = B(), toks = edToks(), me = edMe(), seen = new Set(), grp = [];
  const opt = w => { seen.add(w); return `<option value="${esc(w)}"${w === cur ? " selected" : ""}>${esc(/^[A-Z]$/.test(w) ? w + " " + fxWho(w) : w === ALL ? "探索者全員" : w)}</option>`; };
  const g = (label, ws) => { ws = ws.filter(w => w && !seen.has(w)); if(ws.length) grp.push(`<optgroup label="${label}">${ws.map(opt).join("")}</optgroup>`); };
  const multi = toks.length > 1 || toks.includes(ALL);
  grp.push(`<optgroup label="まとめて">${multi ? `<option value="${TG_ALL}"${cur === TG_ALL ? " selected" : ""}>対象全員</option>` : ""}<option value="${ALL}"${cur === ALL ? " selected" : ""}>探索者全員</option></optgroup>`); seen.add(ALL); seen.add(TG_ALL);
  g("対象", toks); g("行動した人", [me]);
  g("探索者", HO.map(h => h.en[0]));
  g("敵・NPC", foeNames(b));
  if(cur && !seen.has(cur)) grp.push(`<optgroup label="そのほか">${opt(cur)}</optgroup>`);
  return `<option value="">(誰?)</option>` + grp.join("");
}
function fxWhoRefresh(){
  document.querySelectorAll("#fx-list .fxr").forEach(r => { const f = edFx[+r.dataset.i]; if(!f) return;
    const w = r.querySelector('select[data-p="w"]'); if(w) w.innerHTML = fxWhoOpts(f.w);
    const g = r.querySelector('select[data-p="f"]'); if(g) g.innerHTML = fxWhoOpts(f.f); });
}
const isGrp = w => w === ALL || w === TG_ALL;
/* SANcの失敗時が数字なら、その数(アイデアの欄を出すかの判定用) */
function edSancFixed(ok){ const p = sancVal(document.getElementById(ok ? "e-sanc0" : "e-sanc1").value); return /^\d+$/.test(p) ? +p : null; }
function fxLoss(f){ if(f.k === "sanD") return hasV(f.v) ? +f.v : null; if(f.k === "sanc"){ if(hasV(f.d)) return +f.d; if(f.v === 0 || f.v === 1) return edSancFixed(f.v === 1); } return null; }
function fxValHtml(f){
  const kd = fxKind(f.k), g = isGrp(f.w);
  const num = (p, ph, cls = "") => `<input type="number" data-p="${p}" value="${f.u ? "" : f[p] ?? ""}" placeholder="${f.u ? "不明" : ph}" inputmode="numeric" min="0"${cls ? ` class="${cls}"` : ""}${f.u ? " disabled" : ""}>`;
  const sel = (p, opts, cur) => `<select data-p="${p}">${opts.map(([v, n]) => `<option value="${v}"${String(cur ?? "") === String(v) ? " selected" : ""}>${n}</option>`).join("")}</select>`;
  const split = g ? [["split", "人による(分ける)"]] : [];
  const unkB = () => `<button type="button" class="fx-u${f.u ? " on" : ""}" data-p="u" title="数が分からないとき。計算では0として進めて、その人の値に「?」の印をつけます">不明</button>`;
  const idea = () => { const L = fxLoss(f); return `<span class="fx-idea"${L !== null && L >= 5 ? "" : " hidden"}><span class="fx-l">アイデア</span>${sel("i", [["", "—"], [1, "成功(発狂)"], [0, "失敗(発狂なし)"], ...split], f.i)}</span>`; };
  switch(kd.t){
    case "num":  return num("v", "受けた数(軽減前)") + unkB();
    case "pos":  return num("v", "数") + unkB() + (f.k === "sanD" ? idea() : "");
    case "snum": return `<input type="number" data-p="v" value="${f.v ?? ""}" placeholder="+1 / -1" inputmode="numeric">`;
    case "dodge": return sel("v", [["", "—"], [1, "成功"], [0, "失敗"], ...split], f.v)
      + `<span class="fx-l">技能</span><input type="text" data-p="s" class="fx-sk" value="${esc(f.s || "")}" placeholder="回避" list="dl-dodge">`
      + `<span class="fx-dd"${f.v === 0 ? "" : " hidden"}><span class="fx-l">ダメージ</span>${num("d", "受けた数(軽減前)")}${unkB()}</span>`;
    case "chk": return `<span class="fx-l">技能</span><input type="text" data-p="s" value="${esc(f.s || "")}" placeholder="例: 幸運" list="dl-skills" style="width:110px"><span class="fx-l">出目</span>${num("r", "1〜100")}`
      + `<span class="fx-l">成否</span><select data-p="vx">${[["", "—"], ["1", "成功"], ["0", "失敗"], ["1C", "C"], ["0F", "F"], ...(g ? [["split", "人による(分ける)"]] : [])].map(([v, n]) => `<option value="${v}"${(f.v === undefined ? "" : String(f.v) + (f.x || "")) === v ? " selected" : ""}>${n}</option>`).join("")}</select>`
      + `<button type="button" class="fx-sp" data-p="pw0" title="この人が判定に失敗したときに起きることを、下に足します(種類はあとで変えられます)">＋失敗したときの結果</button><button type="button" class="fx-sp" data-p="pw1" title="成功したときに起きること">＋成功したとき</button>`;
    case "pow": return sel("v", [["", "—"], [1, "成功"], [0, "失敗"], ...split], f.v)
      + `<button type="button" class="fx-sp" data-p="pw0" title="この人が POW対抗に失敗したときに起きることを、下に足します(種類はあとで変えられます)">＋失敗したときの結果</button><button type="button" class="fx-sp" data-p="pw1" title="成功したときに起きること">＋成功したとき</button>`;
    case "sanc": { const a = edSancFixed(true), z = edSancFixed(false);
      return sel("v", [["", "—"], [1, "成功"], [0, "失敗"], ...split], f.v)
        + `<span class="fx-l">減少</span>${num("d", f.v === 1 && a !== null ? "自動 " + a : f.v === 0 && z !== null ? "自動 " + z : "数")}` + idea(); }
    case "ok":   return sel("v", [[1, "成功"], [0, "失敗"]], f.v ?? 1);
    case "none": return "";
    case "stat": return sel("s", [["hp", "HP"], ["mp", "MP"]], f.s || "hp");
    case "copy": return sel("s", [["hp", "HP"], ["mp", "MP"], ["arm", "装甲"], ["skill", "技能"]], f.s || "hp") + `<span class="fx-l">元</span><select data-p="f">${fxWhoOpts(f.f)}</select>`
      + (f.s === "skill" ? `<input type="text" data-p="sk" value="${esc(f.sk || "")}" placeholder="技能名(例: 回避)" style="width:130px">${num("v", "値(任意)")}` : "");
    case "set":  return sel("s", Object.entries(FX_SET), f.s || "hp") + num("v", "値");
    case "st":   return sel("s", FX_ST.map(x => [x, x]), f.s || "気絶");
    case "text": return `<input type="text" data-p="s" value="${esc(f.s || "")}" placeholder="例: 攻撃↑">`;
    case "open": { const sg = stgSegs(B()); return sg.length ? sel("s", [["", "— 開示されたもの —"], ...sg.map(x => [x.id, `${x.note.t || "(見出しなし)"}: ${x.front} → ${x.back}`.slice(0, 60)])], f.s || "") : `<span class="hint">ステージの「ルール・メモ」に [[表|裏]] がありません</span>`; }
    case "end":  return sel("s", END_S.map(x => [x, x]), f.s || "勝利");
  }
  return "";
}
function fxRowHtml(f, i, showD = true){
  const hasPow = edFx.some(isCheck) && !isCheck(f) && f.k !== "end";
  const when = hasPow || f.c ? `<span class="fx-wh"><span class="fx-l">いつ</span><select data-p="c" aria-label="いつ"><option value="">いつも</option>${Object.entries(FX_WHEN).map(([v, n]) => `<option value="${v}"${f.c === v ? " selected" : ""}>${n}</option>`).join("")}</select></span>` : "";
  return `<div class="fxr${f.c ? " cond" : ""}${fxMissing(f) || !f.w ? " miss" : ""}${isGrp(f.w) ? " grp" : ""}" data-i="${i}">
      <select data-p="w" aria-label="誰に">${fxWhoOpts(f.w)}</select>
      <select data-p="k" aria-label="何が">${FX_KINDS.map(x => `<option value="${x.k}"${x.k === f.k ? " selected" : ""}>${x.n}</option>`).join("")}${!FX_KINDS.some(x => x.k === f.k) ? `<option value="${f.k}" selected>${esc(f.k)}</option>` : ""}</select>
      ${fxValHtml(f)}${when}${isGrp(f.w) ? `<button type="button" class="fx-sp" data-p="sp" title="この結果を、1人ずつの行に分けます(数字はそのまま入ります)">1人ずつに分ける</button>` : ""}<button type="button" class="fx-x" data-p="x" aria-label="この結果を消す">×</button>
      ${showD && fxKind(f.k).d ? `<span class="fx-d">${fxKind(f.k).d}</span>` : ""}</div>`;
}
function fxDraw(){
  const el = document.getElementById("fx-list");
  el.innerHTML = edFx.length ? edFx.map((f, i) => fxRowHtml(f, i, !edFx.slice(0, i).some(g => g.k === f.k))).join("")   /* 説明は、その種類の最初の行だけ */ : `<div class="hint">まだありません。対象を入れると自動で入ります。下のボタンからも足せます。</div>`;
  fxPrev();
}
/* まとめた行(全員・対象全員)を1人ずつに */
function fxSplit(i, clear){
  const f = edFx[i]; if(!f || !isGrp(f.w)) return;
  const ws = f.w === ALL ? HO.map(h => h.en[0]) : edToks().flatMap(t => t === ALL ? HO.map(h => h.en[0]) : [t]);
  const rows = [...new Set(ws)].filter(w => !edFx.some(g => g !== f && g.w === w && g.k === f.k)).map(w => { const x = { ...f, w }; if(clear){ delete x[clear]; if(clear === "v") delete x.x; } return x; });
  edFx.splice(i, 1, ...rows); fxDraw();
}
function fxDefault(k, w){
  const f = { w, k };
  if(k === "end"){ f.w = ALL; f.s = "勝利"; }

  if(k === "shock" || k === "luck") f.v = 1; if(k === "dbl" || k === "copy") f.s = "hp"; if(k === "set") f.s = "hp"; if(k === "st") f.s = "気絶"; if(k === "armU") f.v = 3;
  return f;
}
const FX_QUICK = [["dodge", "回避"], ["dmg", "ダメージ"], ["sanD", "SAN減少"], ["hpU", "HP回復"], ["armU", "装甲付与"], ["down", "戦闘不能"], ["st", "状態"], ["etc", "そのほか"]];
function fxQuick(q){
  const toks = edToks(), me = edMe(), grp = toks.length === 1 && toks[0] === ALL ? ALL : toks.length > 1 ? TG_ALL : toks[0] || "";
  const m = { dodge:{ w:grp, k:"dodge" }, dmg:{ w:grp || me, k:"dmg" }, sanD:{ w:normAct(document.getElementById("e-act").value) === "SANc" ? grp : me, k:"sanD" }, hpU:{ w:grp || me, k:"hpU" }, sanU:{ w:grp || me, k:"sanU" }, mpU:{ w:grp || me, k:"mpU" },
    pow:{ w:grp || me, k:"pow" }, chk:{ w:grp || me, k:"chk" }, armU:fxDefault("armU", grp || me), down:{ w:grp, k:"st", s:"戦闘不能" }, st:fxDefault("st", grp || me), etc:{ w:grp || me, k:"buff" } }[q];
  if(m){ edFx.push(m); fxDraw(); }
}
function edDraft(){ return readEd(true); }
function edCtx(){ try { const b = B(), r = b.rounds.find(x => x.n === edAt.r), idx = edAt.i !== null ? edAt.i : (edAt.at ?? r.entries.length); const S = simBefore(b, edAt.r, idx);
    let kbD; const pt = edToks()[0];
    if(pt) for(let j = idx - 1; j >= 0; j--){ const P = r.entries[j], f = (P.fx || []).find(g => g.w === pt && (g.k === "dmg" && hasV(g.v) || g.k === "dodge" && g.v === 0 && hasV(g.d))); if(f){ kbD = f.k === "dmg" ? +f.v : +f.d; break; } if(!P.sub) break; }
    return { stk2:(S.v.ho2 || {}).stk || 0, kbD }; } catch(x){ return {}; } }                      // プレビュー用: 今の入力内容
/* 計算のプレビュー: この行の前までを計算して、この行で何が起きるか */
function simBefore(b, rn, idx){
  const S = simNew(b);
  b.rounds.forEach(r => { if(r.n > rn) return; r.entries.forEach((e, i) => { if(r.n === rn && i >= idx) return; if(isBlank(e)) return; simStep(S, e, whoKey(e)); }); });
  return S;
}
function fxPrev(){
  const box = document.getElementById("fx-prev"); if(!box || !edAt) return;
  const b = B(), r = b.rounds.find(x => x.n === edAt.r); if(!r){ box.innerHTML = ""; return; }
  const idx = edAt.i !== null ? edAt.i : (edAt.at ?? r.entries.length);
  const S = simBefore(b, edAt.r, idx), before = simCopy(S.v), e = edDraft(), k = whoKey(e);
  const at = atkType(e.act, e.ho), mine = S.v[k], kjOn = !!(mine && mine.kj && at && okRes(e));
  const kw = document.getElementById("e-kjw"); if(kw.hidden === kjOn){ kw.hidden = !kjOn; } if(kjOn){ kjDraw(); if(edKj) e.kj = edKj; }
  const AB = atkBonus(S, e, k);
  const ev = simStep(S, e, k);
  const keys = [...new Set([k, ...ev.map(x => x.who)])].filter(x => S.v[x]);
  const line = key => { const a = before[key], z = S.v[key], h = HO.find(x => "ho" + x.ho === key);
    const q = n => z.unk && z.unk[n] ? "<i title=\"不明の値を0として計算しています\">?</i>" : "";
    const d = (n, l) => (a[n] !== z[n] ? `${l} ${a[n]}→<b>${z[n]}</b>` : `${l} ${z[n]}`) + q(n);
    return `<div><span class="fxp-n">${esc(h.pc)}</span> ${d("hp", "HP")}/${z.hpMax} ・ ${d("mp", "MP")} ・ ${d("san", "SAN")}${a.arm || z.arm ? " ・ " + d("arm", "装甲") : ""}${simTag(z) ? ` <em>${simTag(z)}</em>` : ""}</div>`; };
  const warn = ev.filter(x => x.c === "warn"), ask = ev.filter(x => x.c === "ask");
  const many = keys.length > 6, shown = many ? keys.slice(0, 4) : keys;   /* 全員などで多いときは、最初の数人だけ */
  const nm = x => esc(fxTok(x.who) ? fxWho(fxTok(x.who)) + " " : "") + esc(x.t);
  const atkLine = at ? `<div class="hint">攻撃の種類: ${ATK_NAME[at]}${AB && AB.src.length ? ` ／ <b>ダメージの補正: ${AB.src.join("・")}</b>(ダメージは素の値を入れてください。補正は自動で足します)` : ""}</div>` : "";
  const reds = (e.fx || []).filter(f => f.k === "red" && hasV(f.v) && f.w), redLine = reds.length ? `<div class="hint">ダメージ軽減は、ぶら下がっている元の行のダメージから引きます(${reds.map(f => esc(fxWho(f.w)) + " -" + f.v).join("、")})。下の値は元の行で引く前のものです。保存すると反映されます</div>` : "";
  box.innerHTML = atkLine + redLine + (keys.length ? `<div class="fxp-h">この行のあと(再生での計算)</div>` + shown.map(line).join("") + (many ? `<div class="hint">…ほか ${keys.length - shown.length}人</div>` : "") : "")
    + (e.ho === 15 && S.v.ho15 ? `<div class="hint">O'Bannon のストック: ${before.ho15.stk} → ${S.v.ho15.stk}</div>` : "")
    + (warn.length ? `<div class="fxp-w">入れ忘れ: ${warn.slice(0, 8).map(nm).join("、")}${warn.length > 8 ? ` ほか${warn.length - 8}件` : ""}</div>` : "")
    + (ask.length ? `<div class="fxp-a">確認: ${ask.slice(0, 8).map(nm).join("、")}${ask.length > 8 ? ` ほか${ask.length - 8}件` : ""}</div>` : "");
}
function fxBind(){
  const list = document.getElementById("fx-list");
  const upd = ev => {
    const row = ev.target.closest(".fxr"); if(!row) return; const i = +row.dataset.i, f = edFx[i], p = ev.target.dataset.p; if(!f || !p) return;
    if(p === "x"){ edFx.splice(i, 1); fxDraw(); return; }
    if(p === "sp"){ fxSplit(i); return; }
    if(p === "pw0" || p === "pw1"){ let j = i + 1; while(j < edFx.length && edFx[j].c && edFx[j].w === f.w) j++; edFx.splice(j, 0, { w:f.w, k:"sanD", c:p === "pw0" ? "pow0" : "pow1" }); fxDraw(); return; }
    if(p === "u"){ if(f.u) delete f.u; else { f.u = 1; delete f[f.k === "dodge" || f.k === "pow" ? "d" : "v"]; } row.outerHTML = fxRowHtml(f, i, !!row.querySelector(".fx-d")); fxPrev(); return; }
    const v = ev.target.value;
    if(v === "split"){ fxSplit(i, p); return; }                 // 「人による → 1人ずつに分ける」
    if(p === "vx"){ if(v === "split"){ fxSplit(i, "v"); return; } if(v === ""){ delete f.v; delete f.x; } else { f.v = +v[0]; if(v[1]) f.x = v[1]; else delete f.x; } row.classList.toggle("miss", fxMissing(f) || !f.w); fxPrev(); return; }
    if(p === "c"){ if(v) f.c = v; else delete f.c; row.classList.toggle("cond", !!f.c); fxPrev(); return; }
    if(p === "k"){ const nf = fxDefault(v, f.w); if(f.c) nf.c = f.c; if(hasV(f.v) && ["num", "pos"].includes(fxKind(v).t) && ["num", "pos"].includes(fxKind(f.k).t)) nf.v = f.v; edFx[i] = nf; fxDraw(); return; }
    if(p === "w"){ f.w = v; if(ev.type === "change"){ row.outerHTML = fxRowHtml(f, i, !!row.querySelector(".fx-d")); fxPrev(); } return; }
    if(p === "v" || p === "d" || p === "i" || p === "r"){ if(v === "") delete f[p]; else f[p] = +v; }
    else f[p] = v;
    if((f.k === "dodge" || f.k === "pow") && p === "v"){ const dd = row.querySelector(".fx-dd"); if(dd) dd.hidden = f.v !== 0; if(f.v !== 0){ delete f.d; delete f.u; delete f.i; } }

    if(f.k === "sanc" && p === "v"){ const dn = row.querySelector('input[data-p="d"]'), a = edSancFixed(true), z = edSancFixed(false); if(dn) dn.placeholder = f.v === 1 && a !== null ? "自動 " + a : f.v === 0 && z !== null ? "自動 " + z : "数"; }
    const ide = row.querySelector(".fx-idea"); if(ide){ const L = fxLoss(f); ide.hidden = !(L !== null && L >= 5); }
    if(p === "s" && fxKind(f.k).t === "copy" && ev.type === "change"){ row.outerHTML = fxRowHtml(f, i, !!row.querySelector(".fx-d")); return; }
    row.classList.toggle("miss", fxMissing(f) || !f.w); fxPrev();
  };
  list.addEventListener("change", upd); list.addEventListener("input", upd); list.addEventListener("click", ev => { const p = ev.target.dataset.p; if(p === "x" || p === "sp" || p === "u" || p === "pw0" || p === "pw1") upd(ev); });
  document.getElementById("fx-add").addEventListener("click", ev => { const q = ev.target.closest("[data-fxq]"); if(q) fxQuick(q.dataset.fxq); });
  document.getElementById("fx-autob").addEventListener("click", () => {
    const a = fxAuto(readEd(true), edCtx()); if(!a.length){ toast("この行動には、自動で入る結果がありません"); return; }
    if(edFx.length && !confirm("今の結果を、自動の結果で置きかえますか?")) return;
    edFx = a; edAutoSig = JSON.stringify(a); fxDraw();
  });
  document.getElementById("e-kjw").addEventListener("click", ev => { const b = ev.target.closest("[data-kj]"); if(!b) return; edKj = edKj === b.dataset.kj ? "" : b.dataset.kj; kjDraw(); fxPrev(); });
  document.getElementById("e-chkm").addEventListener("input", ev => { if(ev.target.value.trim()) document.getElementById("e-chk").checked = true; });
  document.getElementById("e-cv").addEventListener("click", ev => {
    const c = ev.target.closest("[data-cv]"), t = ev.target.closest("[data-cvto]");
    if(c){ edCv = c.dataset.cv; if(edCv && !edCvTo) edCvTo = "o"; }
    if(t) edCvTo = t.dataset.cvto;
    if(c || t){ cvDraw(); fxPrev(); }
  });
  /* 行動・対象・MPが決まったら、結果を自動で入れる(結果が空のときだけ) */
  ["e-act", "e-tgt", "e-mp"].forEach(id => document.getElementById(id).addEventListener("change", () => {
    if(fxReauto()) return;
    fxWhoRefresh(); fxPrev();                                     // 入力中の欄は描き直さない(選択肢だけ入れかえる)
  }));
  /* 入力中にも(少し待って)入れ直す: 欄を離れた瞬間に描き直すと、押した先の欄が消えてしまうため */
  ["e-act", "e-tgt", "e-mp"].forEach(id => document.getElementById(id).addEventListener("input", () => {
    clearTimeout(fxReauto._t); fxReauto._t = setTimeout(() => { if(edAt && (!edFx.length || fxUntouched())){ const a = fxAuto(readEd(true), edCtx()); if(a.length && JSON.stringify(a) !== JSON.stringify(edFx)){ edFx = a; edAutoSig = JSON.stringify(a); fxDraw(); } } }, 350);
  }));
  ["e-sanc0", "e-sanc1"].forEach(id => document.getElementById(id).addEventListener("input", () => { document.querySelectorAll("#fx-list .fxr").forEach(r => { const f = edFx[+r.dataset.i]; if(f && f.k === "sanc"){ const ide = r.querySelector(".fx-idea"), L = fxLoss(f); if(ide) ide.hidden = !(L !== null && L >= 5); } }); }));
  document.getElementById("edf").addEventListener("input", ev => { if(!ev.target.closest("#fx-list")) { clearTimeout(fxPrev._t); fxPrev._t = setTimeout(fxPrev, 150); } });
}
function kjDraw(){ document.querySelectorAll("#e-kjw [data-kj]").forEach(x => x.classList.toggle("on", x.dataset.kj === edKj)); }
/* 出目の変更(O・S): 成否のボタン = 元の出目の結果。変更したら、変更後の成否を選ぶ */
let edCvTo = "";
function cvDraw(){
  const w = document.getElementById("e-cv"); w.hidden = !edRes;
  w.querySelectorAll("[data-cv]").forEach(x => x.classList.toggle("on", x.dataset.cv === (edCv || "")));
  const to = document.getElementById("e-cvto"); to.hidden = !edCv;
  to.querySelectorAll("[data-cvto]").forEach(x => x.classList.toggle("on", x.dataset.cvto === (edCvTo || "o")));
}
/* 表の「結果」: 小さな札 */
function fxChips(e){
  const B0 = BON.get(e), me = fxTok(whoKey(e)), KJ = { o:"成功(2倍)", x:"失敗", F:"F(解除)", "?":"記録なし" };
  const dmgOf = f => f.k === "dmg" ? f.v : f.k === "dodge" && f.v === 0 ? f.d : undefined;
  const bon = f => { const n = dmgOf(f); if(!B0 || !hasV(n) || f.w === me || isGrp(f.w)) return ""; const to = bonusCalc(B0, +n, !/^[A-Z]$/.test(f.w)); return to !== +n ? `<b class="bon" title="${esc(B0.src.join("・"))}"> → ${to}</b>` : ""; };
  return (e.sanc ? `<span class="fxc sanc">SANc ${esc(e.sanc)}</span>` : "") + (e.chk ? `<span class="fxc chk" title="${esc(typeof e.chk === "string" ? e.chk : "前の書き方から移したときに、読み取れなかった・迷った行です")}。入力画面の「要確認」を外して保存すると消えます">要確認${typeof e.chk === "string" ? ": " + esc(e.chk) : ""}</span>` : "")
    + (e.kj ? `<span class="fxc kj">机上の空論 ${KJ[e.kj] || esc(e.kj)}</span>` : "")
    + (e.cv ? `<span class="fxc cv">${e.cv === "O" ? "Ominous" : "Stardust"}${e.res0 && e.res0 !== e.res ? `で${RES_TXT[e.res] || e.res}に` : ""}</span>` : "")
    + (e.fx || []).map(f => `<span class="fxc ${f.k}${fxMissing(f) ? " miss" : ""}">${esc(fxText(f))}${bon(f)}</span>`).join("");
}
/* Stardust で下げた出目: 元の行(対象の人が最後に振った行) → 下げたあとの出目 */
function rollAdj(b){
  const m = new Map();
  b.rounds.forEach(r => r.entries.forEach((e, i) => (e.fx || []).forEach(f => {
    if(f.k !== "roll" || !hasV(f.v)) return;
    for(let j = i - 1; j >= 0; j--){ const p = r.entries[j]; if(p.roll !== undefined && fxTok(whoKey(p)) === f.w){ m.set(p, (m.has(p) ? m.get(p) : p.roll) - f.v); break; } }
  })));
  return m;
}

/* ===== 敵・NPCの一覧の画面 ===== */
let FO_ORD = (() => { try { return localStorage.getItem("roado-fo-ord") === "dex" ? "dex" : "add"; } catch(e){ return "add"; } })();
/* 並べ替え: 行を入れ替えるだけ(データの順番は変えない) */
function foeSort(){
  const tb = document.getElementById("fo-body"), b = B(), dx = FO_ORD === "dex", rows = [...tb.querySelectorAll("tr[data-n]")];
  const dex = n => { const v = b ? iniDex(b, "n:" + n) : null; return v === null || isNaN(v) ? -1 : v; }, idx = n => (b.foes || []).findIndex(f => f.n === n);
  rows.sort((x, y) => dx ? dex(y.dataset.n) - dex(x.dataset.n) || idx(x.dataset.n) - idx(y.dataset.n) : idx(x.dataset.n) - idx(y.dataset.n)).forEach(tr => tb.appendChild(tr));
  document.getElementById("fo-ord").textContent = dx ? "DEX順" : "登録順";
}
document.getElementById("fo-ord").addEventListener("click", () => { FO_ORD = FO_ORD === "dex" ? "add" : "dex"; try { localStorage.setItem("roado-fo-ord", FO_ORD); } catch(e){} foeSort(); });
function foeOpen(){
  const b = B(); if(!b){ toast("先にレシートを選んでください"); return; }
  foeSync(b);
  document.getElementById("fo-t").textContent = b.title;
  const S = simNew(b); b.rounds.forEach(r => r.entries.forEach(e => { if(!isBlank(e)) simStep(S, e, whoKey(e)); }));
  document.getElementById("fo-body").innerHTML = (b.foes || []).map(f => { const c = foeUses(b, f.n), st = simTag(S.en["n:" + f.n]);
    return `<tr data-n="${esc(f.n)}"><td><input type="text" value="${esc(f.n)}" data-fo="ren" title="${esc(f.n)}"></td><td><input type="text" inputmode="decimal" class="fo-dex" value="${f.dex ?? ""}" data-fo="dex" placeholder="—"></td><td><input type="text" class="fo-pos" value="${esc(f.pos || "")}" data-fo="pos" placeholder="—" maxlength="16" title="1マスは「K12」、範囲は「C19-E21」、マス目の外は「特殊」(仮の表示位置つきは「特殊 F11-I15」)"></td><td><input type="text" class="fo-memo" value="${esc(f.memo || "")}" data-fo="memo" placeholder="—" title="例: 遠距離・砲のみが攻撃可能" maxlength="60"></td><td class="num">${c}</td><td>${st ? `<span class="fxc st">${st}</span>` : `<span class="hint">—</span>`}</td>
      <td><button type="button" class="btn sm" data-fo="del"${c ? ` disabled title="使っている名前は外せません。名前を直して、ほかの名前にまとめてください"` : ""}>外す</button></td></tr>`; }).join("")
    || `<tr><td colspan="7" class="hint">まだいません。上の欄から足してください。</td></tr>`;
  foeSort(); document.getElementById("fo").hidden = false;
}
document.getElementById("fo-addb").addEventListener("click", () => {
  const b = B(), inp = document.getElementById("fo-new"), ns = foeExpand(inp.value); if(!ns.length) return;
  const have = new Set(foeNames(b)); b.foes = [...(b.foes || []), ...ns.filter(n => !have.has(n) && !hoByName(n)).map(n => ({ n }))];
  inp.value = ""; save(); foeOpen();
});
document.getElementById("fo-new").addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); document.getElementById("fo-addb").click(); } });
document.getElementById("fo-close").addEventListener("click", () => { document.getElementById("fo").hidden = true; draw(); if(!document.getElementById("tgt-pn").hidden) tgtDraw(); });
document.getElementById("fo-sort").addEventListener("click", () => { const b = B(); (b.foes || []).sort((a, c) => a.n.localeCompare(c.n, "ja", { numeric:true })); save(); foeOpen(); });
document.getElementById("fo-body").addEventListener("input", e => {
  const fo = e.target.dataset.fo; if(fo !== "dex" && fo !== "memo" && fo !== "pos") return;
  clearTimeout(e.target._t); e.target._t = setTimeout(() => {
    if(document.activeElement !== e.target) return;
    const v = e.target.value.normalize("NFKC").trim();
    if(fo === "pos" && v && !posClean(v)) return;                  /* 打っている途中(「C」だけなど)は待つ。書き終わって欄を離れたときに確かめる */
    if(fo === "dex" && v && isNaN(+v)) return;
    if(fo === "pos" && v && posClean(v) !== v.toUpperCase().replace(/\s+/g, " ")) return;   /* 「C1」→「C19」のように続きを打つ途中で、書き直して欄が変わらないように */
    e.target.dispatchEvent(new Event("change", { bubbles:true }));
  }, 900);
});
document.getElementById("fo-body").addEventListener("change", e => {
  const fo = e.target.dataset.fo;
  if(fo === "memo"){ const b = B(), f = (b.foes || []).find(x => x.n === e.target.closest("tr").dataset.n); if(!f) return; const v = e.target.value.trim().slice(0, 60); if(v) f.memo = v; else delete f.memo; save(); return; }
  if(fo === "dex" || fo === "pos"){                                 /* DEX(INI)・開始位置: イニシアチブ順の枠・入力の初期値・再生の最初の位置に使う */
    const b = B(), f = (b.foes || []).find(x => x.n === e.target.closest("tr").dataset.n); if(!f) return;
    const v = e.target.value.normalize("NFKC").trim();
    if(fo === "dex"){ if(v === "") delete f.dex; else if(isNaN(+v)){ toast("DEX は数字で入れてください(例: 12.5)"); e.target.value = f.dex ?? ""; return; } else f.dex = +v; }
    else { const ps = posClean(v); if(v && !ps){ toast("位置は「K12」「C19-E21」(範囲)「特殊」「特殊 F11-I15」のように入れてください"); e.target.value = f.pos || ""; return; } if(ps) f.pos = ps; else delete f.pos; e.target.value = ps; }
    save(); return;
  }
  if(fo !== "ren") return;
  const b = B(), old = e.target.closest("tr").dataset.n, nw = e.target.value.normalize("NFKC").trim();
  if(!nw || nw === old){ e.target.value = old; return; }
  if(hoByName(nw)){ toast("探索者の名前は使えません"); e.target.value = old; return; }
  if(foeNames(b).includes(nw) && !confirm(`「${old}」を「${nw}」にまとめますか?(このレシートの行すべてで書き換えます)`)){ e.target.value = old; return; }
  foeRename(b, old, nw); save(); foeOpen(); toast(`「${old}」→「${nw}」に直しました`);
});
document.getElementById("fo-body").addEventListener("click", e => {
  if(e.target.dataset.fo !== "del" || e.target.disabled) return;
  const b = B(), nm = e.target.closest("tr").dataset.n; b.foes = (b.foes || []).filter(f => f.n !== nm); save(); foeOpen();
});

/* ===== SANcの値(「0/1d3」): 行動が SANc のときだけ欄を出す ===== */
const sancVal = v => (v || "").normalize("NFKC").replace(/\s+/g, "").replace(/D/g, "d").slice(0, 12);
function sancShow(){ document.getElementById("e-sancw").hidden = normAct(document.getElementById("e-act").value) !== "SANc";
  if(document.getElementById("e-act").value.trim() === "戦闘終了" && edAt && (edAt.i === null || isBlank(B().rounds.find(x => x.n === edAt.r).entries[edAt.i] || {})) && document.getElementById("e-who").value !== "free"){ document.getElementById("e-who").value = "free"; document.getElementById("e-name").value = "イベント"; document.getElementById("e-dex").value = ""; document.getElementById("e-from").value = ""; syncWho(); } }
["input", "change"].forEach(ev => document.getElementById("e-act").addEventListener(ev, sancShow));
document.getElementById("act-pn").addEventListener("click", () => setTimeout(sancShow));

/* 表示: 「DEX×5 36〇 → 」 */
function preText(p){ return p ? `${p.s || "前の判定"} ${p.roll ?? ""}${p.res0 && p.res0 !== p.res ? (RES_TXT[p.res0] || p.res0) + "→" : ""}${RES_TXT[p.res] || p.res || ""}${p.cv ? "(" + (p.cv === "O" ? "Ominous" : "Stardust") + ")" : ""}` : ""; }

/* 保存などのボタン: 押した瞬間に入力欄のフォーカスが外れて画面が動き、押したはずのボタンがずれるのを防ぐ */
document.querySelectorAll("#ed .edact button").forEach(b => b.addEventListener("mousedown", ev => ev.preventDefault()));

fxBind();

/* ===== ステージ(レシートごと): 盤面・ギミック・ルール・メモ =====
   b.stage = { size:{ r0, r1, c0, c1 }, cells:{ 種類:["F7-F23", …] }, kinds:[{ k, n, c }], gim:[{ n, pos, memo }], notes:[{ id, t, cat, who, body }] }
   盤面のマスは、行ごとに続いている所を「F7-F23」の形にまとめて持つ。ルール・メモの [[表|裏]] は、開示(結果の「条件の開示」)で裏になる */
const STG_KINDS = [{ k:"dep", n:"初期配置", c:"#7fd3df" }, { k:"flr", n:"足場", c:"#ffffff" }, { k:"can", n:"砲台", c:"#8f8f8f" }];
const STG_CATS = { rule:"ルール", sit:"状況", ind:"個別", end:"終了条件", sp:"特殊条件", memo:"メモ" };
const SEG_RE = /\[\[([^|\]]*)\|([^\]]*)\]\]/g;
const stgOf = b => b && b.stage || {};
const stgKinds = b => [...STG_KINDS, ...(stgOf(b).kinds || [])];
const rowL = n => String.fromCharCode(65 + n), rowN = L => String(L || "").normalize("NFKC").trim().toUpperCase().charCodeAt(0) - 65;
/* マス目の塗り: { "r,c": 種類 } ⇔ cells */
function stgCellMap(b){
  const m = {}, cells = stgOf(b).cells || {};
  Object.entries(cells).forEach(([k, list]) => (list || []).forEach(t => { const p = parsePos(t); if(!p) return; for(let r = p.r; r < p.r + (p.h || 1); r++) for(let c = p.c; c < p.c + (p.w || 1); c++) m[r + "," + c] = k; }));
  return m;
}
function stgPack(m){
  const out = {}, rows = {};
  Object.entries(m).forEach(([rc, k]) => { const [r, c] = rc.split(",").map(Number); ((rows[k] = rows[k] || {})[r] = rows[k][r] || []).push(c); });
  Object.entries(rows).forEach(([k, byR]) => { out[k] = []; Object.keys(byR).map(Number).sort((a, b) => a - b).forEach(r => { const cs = byR[r].sort((a, b) => a - b); let s0 = cs[0], pv = cs[0];
    const push = () => out[k].push(s0 === pv ? `${rowL(r)}${s0}` : `${rowL(r)}${s0}-${rowL(r)}${pv}`);
    cs.slice(1).forEach(c => { if(c === pv + 1){ pv = c; return; } push(); s0 = pv = c; }); push(); }); });
  return out;
}
/* まわりに線を引く種類(初期設定: 初期配置と足場)。線は、その種類の集まりと、それ以外(外・ほかの種類)との境目 */
const stgLines = b => { const l = stgOf(b).lines; return new Set(Array.isArray(l) ? l : ["dep", "flr"]); };
function stgEdges(b, m){
  const L = stgLines(b), out = []; if(!L.size) return out;
  const inS = (r, c) => L.has(m[r + "," + c]);
  Object.keys(m).forEach(rc => { const [r, c] = rc.split(",").map(Number); if(!inS(r, c)) return;
    if(!inS(r - 1, c)) out.push([r, c, "t"]); if(!inS(r + 1, c)) out.push([r, c, "b"]); if(!inS(r, c - 1)) out.push([r, c, "l"]); if(!inS(r, c + 1)) out.push([r, c, "r"]); });
  return out;
}
const stgSize = b => { const z = stgOf(b).size; return z && z.c1 >= z.c0 && z.r1 >= z.r0 ? z : null; };
/* ルール・メモの開示: このレシートの行の「条件の開示」で開いたもの(upto まで) */
function stgRevealed(b, upto){
  const set = new Set(); if(!b) return set; let stop = false;
  b.rounds.forEach(r => r.entries.forEach(e => { if(stop) return; (e.fx || []).forEach(f => { if(f.k === "open" && f.s) set.add(f.s); }); if(upto && e === upto) stop = true; }));
  return set;
}
function stgSegs(b){ const out = []; (stgOf(b).notes || []).forEach(n => { let i = 0; String(n.body || "").replace(SEG_RE, (m, a, z) => { i++; out.push({ id:n.id + "#" + i, note:n, front:a || "【？？？】", back:z }); return m; }); }); return out; }
function stgNoteHtml(n, side, rev){
  let i = 0;
  const body = esc(String(n.body || "")).replace(/\[\[([^|\]]*)\|([^\]]*)\]\]/g, (m, a, z) => { i++; const open = side === "back" && (rev.has(n.id + "#" + i) || rev.has(n.id));
    return open ? `<span class="rv" title="開示された内容">${z}</span>` : `<span class="hd"${side === "back" ? ' title="まだ開示されていない"' : ""}>${a || "【？？？】"}</span>`; }).replace(/\n/g, "<br>");
  return `<div class="stg-card c-${n.cat || "rule"}"><h4><span class="cat">${STG_CATS[n.cat] || "ルール"}</span>${esc(n.t || "")}${n.who ? `<span class="who">▽対象者 ${esc(n.who)}</span>` : ""}</h4>${body}</div>`;
}
/* 表の上の帯: たたんでおける。表(開示前)/裏(いまわかっているところまで)を切り替え */
function stgPanDraw(){
  const el = document.getElementById("stg-pan"), b = B(), ns = stgOf(b).notes || [];
  if(!b || !ns.length){ el.hidden = true; return; }
  const open = ui.stgOpen !== false, side = ui.stgSide || "back", rev = stgRevealed(b);
  el.hidden = false;
  el.innerHTML = `<div class="stg-ph" id="stg-ph"><span>${open ? "▾" : "▸"} ステージのルール・メモ(${ns.length})</span><span class="sp"></span>
    <span class="stg-side"><button type="button" data-sside="front" class="${side === "front" ? "on" : ""}" title="開示される前の文">表(開示前)</button><button type="button" data-sside="back" class="${side === "back" ? "on" : ""}" title="このレシートで開示されたところまで埋めた文">裏(開示済み)</button></span></div>`
    + (open ? (() => {                                                 /* 見出しをタブのように並べて、押した1枚だけ開く(もう一度押すと閉じる) */
      const pick = ns.find(n => n.id === ui.stgNote);
      return `<div class="stg-ntabs">${ns.map(n => { const hid = side === "back" ? [...String(n.body || "").matchAll(SEG_RE)].some((m, i) => !rev.has(n.id + "#" + (i + 1)) && !rev.has(n.id)) : SEG_RE.test(n.body || ""); SEG_RE.lastIndex = 0;
        return `<button type="button" class="stg-nt c-${n.cat || "rule"}${pick === n ? " on" : ""}" data-snote="${esc(n.id)}" title="${esc(STG_CATS[n.cat] || "ルール")}${n.who ? " ／ 対象者 " + esc(n.who) : ""}"><i>${STG_CATS[n.cat] || "ルール"}</i>${esc(n.t || "(見出しなし)")}${hid ? ` <b title="まだ開示されていない所があります">？</b>` : ""}</button>`; }).join("")}</div>`
        + (pick ? `<div class="stg-one">${stgNoteHtml(pick, side, rev)}</div>` : "");
    })() : "");
}
/* ---------- 設定の窓 ---------- */
let stgTab = "board", stgBrush = "dep", stgMap = {}, stgPaint = false;
function stgEnsure(b){ b.stage = b.stage || {}; return b.stage; }
function stgOpen(tab){
  const b = B(); if(!b){ toast("先にレシートを選んでください"); return; }
  if(tab) stgTab = tab;
  document.getElementById("stg-t").textContent = b.title;
  const z = stgSize(b) || { c0:1, c1:29, r0:0, r1:18 };
  document.getElementById("stg-c0").value = z.c0; document.getElementById("stg-c1").value = z.c1; document.getElementById("stg-r0").value = rowL(z.r0); document.getElementById("stg-r1").value = rowL(z.r1);
  stgMap = stgCellMap(b);
  stgTabDraw(); stgPalDraw(); stgLinesDraw(); stgGridDraw(); stgGimDraw(); stgNotesDraw(); stgCopyDraw();
  document.getElementById("stg").hidden = false;
}
function stgTabDraw(){ document.querySelectorAll("[data-stab]").forEach(x => x.classList.toggle("on", x.dataset.stab === stgTab)); ["board", "gim", "notes"].forEach(t => document.getElementById("stg-" + t).hidden = t !== stgTab); stgCopyDraw(); }
function stgCopyDraw(){
  const b = B(), i = db.battles.indexOf(b), el = document.getElementById("stg-copy"), p = i > 0 ? db.battles[i - 1] : null, ps = stgOf(p);
  const has = { board:Object.keys(ps.cells || {}).length || stgSize(p), gim:(ps.gim || []).length, notes:(ps.notes || []).length }[stgTab];
  el.innerHTML = p && has ? `前のレシート「${esc(p.title)}」の${{ board:"盤面", gim:"ギミック", notes:"ルール・メモ" }[stgTab]}を <button type="button" class="btn sm" id="stg-cp">コピーする</button>` : "";
}
function stgPalDraw(){
  const b = B();
  document.getElementById("stg-pal").innerHTML = stgKinds(b).map(k => `<button type="button" data-brush="${esc(k.k)}" class="${stgBrush === k.k ? "on" : ""}"><i style="background:${esc(k.c)}"></i>${esc(k.n)}</button>${k.k.startsWith("x") ? `<button type="button" class="kx" data-kdel="${esc(k.k)}" title="この種類を消す(塗った所も消えます)">×</button>` : ""}`).join("")
    + `<button type="button" data-brush="" class="${stgBrush === "" ? "on" : ""}"><i style="background:#d9e0e3"></i>消す(外)</button>`
    + `<span class="stg-clr">${stgBrush ? `<button type="button" data-kclr="${esc(stgBrush)}" title="この色で塗ったマスを全部外します">「${esc((stgKinds(b).find(k => k.k === stgBrush) || {}).n || "")}」を全部消す</button>` : ""}<button type="button" data-kclr="*" title="塗ったマスを全部外します">全部消す</button></span>`;
}
function stgLinesDraw(){
  const b = B(), L = stgLines(b);
  document.getElementById("stg-lines").innerHTML = `<span class="hint">まわりに線(枠)を引く:</span>` + stgKinds(b).map(k => `<label><input type="checkbox" data-sline="${esc(k.k)}"${L.has(k.k) ? " checked" : ""}> ${esc(k.n)}</label>`).join("");
}
document.getElementById("stg-lines").addEventListener("change", e => {
  const k = e.target.dataset.sline; if(!k) return; const b = B(), L = stgLines(b); if(e.target.checked) L.add(k); else L.delete(k);
  stgEnsure(b).lines = [...L]; save(); stgGridDraw();
});
function stgGridDraw(){
  const b = B(), z = stgSize(b) || { c0:1, c1:29, r0:0, r1:18 }, col = {}; stgKinds(b).forEach(k => col[k.k] = k.c);
  const g = document.getElementById("stg-grid"); g.style.gridTemplateColumns = `22px repeat(${z.c1 - z.c0 + 1}, 22px)`;
  let h = `<span class="h"></span>`; for(let c = z.c0; c <= z.c1; c++) h += `<span class="h">${c}</span>`;
  const ed = {}; stgEdges(b, stgMap).forEach(([r, c, sd]) => { const k = r + "," + c; ed[k] = (ed[k] || "") + sd; });
  const sh = e => [e.includes("t") ? "inset 0 2px 0 #1f2a30" : "", e.includes("b") ? "inset 0 -2px 0 #1f2a30" : "", e.includes("l") ? "inset 2px 0 0 #1f2a30" : "", e.includes("r") ? "inset -2px 0 0 #1f2a30" : ""].filter(Boolean).join(",");
  for(let r = z.r0; r <= z.r1; r++){ h += `<span class="h">${rowL(r)}</span>`; for(let c = z.c0; c <= z.c1; c++){ const k = stgMap[r + "," + c], e = ed[r + "," + c]; h += `<span data-rc="${r},${c}" style="${k ? `background:${col[k] || "#ccc"};` : ""}${e ? `box-shadow:${sh(e)}` : ""}" title="${rowL(r)}${c}"></span>`; } }
  g.innerHTML = h;
}
function stgPaintAt(el){
  if(!el || !el.dataset || !el.dataset.rc) return;
  const b = B(), col = {}; stgKinds(b).forEach(k => col[k.k] = k.c);
  if(stgBrush){ stgMap[el.dataset.rc] = stgBrush; el.style.background = col[stgBrush]; } else { delete stgMap[el.dataset.rc]; el.style.background = ""; }
}
function stgSaveCells(){ const b = B(); if(!b) return; const st = stgEnsure(b); st.cells = stgPack(stgMap); stgGridDraw();
  if(!stgSize(b)){ const c0 = +document.getElementById("stg-c0").value, c1 = +document.getElementById("stg-c1").value, r0 = rowN(document.getElementById("stg-r0").value), r1 = rowN(document.getElementById("stg-r1").value); if(c1 >= c0 && r1 >= r0) st.size = { r0, r1, c0, c1 }; }   /* 塗ったら、表示している大きさも盤の大きさとして残す */
  save(); }
const stgGrid = document.getElementById("stg-grid");
stgGrid.addEventListener("pointerdown", e => { const t = e.target.closest("[data-rc]"); if(!t) return; e.preventDefault(); stgPaint = true; stgPaintAt(t); });
stgGrid.addEventListener("pointermove", e => { if(!stgPaint) return; stgPaintAt(document.elementFromPoint(e.clientX, e.clientY)); });
document.addEventListener("pointerup", () => { if(stgPaint){ stgPaint = false; stgSaveCells(); } });
document.getElementById("stg-pal").addEventListener("click", e => {
  const d = e.target.closest("[data-kdel]"); if(d){ const b = B(), k = d.dataset.kdel; if(!confirm("この種類を消しますか?(塗った所も外れます)")) return; stgEnsure(b).kinds = (b.stage.kinds || []).filter(x => x.k !== k); Object.keys(stgMap).forEach(rc => { if(stgMap[rc] === k) delete stgMap[rc]; }); if(stgBrush === k) stgBrush = "dep"; stgSaveCells(); stgPalDraw(); stgLinesDraw(); stgGridDraw(); return; }
  const cl = e.target.closest("[data-kclr]"); if(cl){ const k = cl.dataset.kclr, ks = Object.keys(stgMap).filter(rc => k === "*" || stgMap[rc] === k);
    if(!ks.length){ toast("消すマスはありません"); return; }
    const nm = k === "*" ? "塗ったマス" : `「${(stgKinds(B()).find(x => x.k === k) || {}).n}」のマス`;
    if(!confirm(`${nm}を全部(${ks.length}マス)消しますか?`)) return;
    ks.forEach(rc => delete stgMap[rc]); stgSaveCells(); stgGridDraw(); toast(`${nm}を${ks.length}マス消しました`); return; }
  const t = e.target.closest("[data-brush]"); if(!t) return; stgBrush = t.dataset.brush; stgPalDraw();
});
document.getElementById("stg-kaddb").addEventListener("click", () => {
  const b = B(), n = document.getElementById("stg-kn").value.trim().slice(0, 12); if(!n){ document.getElementById("stg-kn").focus(); return; }
  const st = stgEnsure(b), k = "x" + uid().slice(0, 5); st.kinds = [...(st.kinds || []), { k, n, c:document.getElementById("stg-kc").value }].slice(0, 12);
  document.getElementById("stg-kn").value = ""; stgBrush = k; save(); stgPalDraw(); stgLinesDraw();
});
document.getElementById("stg-size").addEventListener("click", () => {
  const c0 = +document.getElementById("stg-c0").value, c1 = +document.getElementById("stg-c1").value, r0 = rowN(document.getElementById("stg-r0").value), r1 = rowN(document.getElementById("stg-r1").value);
  if(!(c0 >= 1 && c1 >= c0 && c1 <= 60 && r0 >= 0 && r1 >= r0 && r1 < 26)){ toast("大きさは「列 1〜29、行 A〜S」のように入れてください"); return; }
  stgEnsure(B()).size = { r0, r1, c0, c1 }; save(); stgGridDraw(); toast("盤の大きさを変えました");
});
/* ギミック */
function stgGimDraw(){
  const b = B(), gs = stgOf(b).gim || [];
  document.getElementById("stg-gbody").innerHTML = gs.map((g, i) => `<tr data-gi="${i}"><td><input type="text" value="${esc(g.n)}" data-g="n" style="min-width:160px"></td><td><input type="text" class="fo-pos" value="${esc(g.pos || "")}" data-g="pos" placeholder="—" maxlength="16"></td><td><input type="text" class="fo-memo" value="${esc(g.memo || "")}" data-g="memo" placeholder="—" maxlength="60"></td><td><button type="button" class="btn sm" data-gdel="${i}">外す</button></td></tr>`).join("")
    || `<tr><td colspan="4" class="hint">まだありません。上の欄から足してください。</td></tr>`;
}
document.getElementById("stg-gaddb").addEventListener("click", () => {
  const b = B(), st = stgEnsure(b), inp = document.getElementById("stg-gn"), ns = foeExpand(inp.value); if(!ns.length) return;
  const have = new Set((st.gim || []).map(g => g.n)); st.gim = [...(st.gim || []), ...ns.filter(n => !have.has(n)).map(n => ({ n }))].slice(0, 60);
  inp.value = ""; save(); stgGimDraw();
});
document.getElementById("stg-gbody").addEventListener("change", e => {
  const tr = e.target.closest("tr[data-gi]"), b = B(); if(!tr || !b) return; const g = (stgOf(b).gim || [])[+tr.dataset.gi]; if(!g) return;
  const k = e.target.dataset.g, v = e.target.value.normalize("NFKC").trim();
  if(k === "n"){ if(!v){ e.target.value = g.n; return; } g.n = v.slice(0, 40); }
  else if(k === "pos"){ const ps = posClean(v); if(v && !ps){ toast("位置は「F21」「C19-E21」のように入れてください"); e.target.value = g.pos || ""; return; } if(ps) g.pos = ps; else delete g.pos; e.target.value = ps; }
  else { if(v) g.memo = v.slice(0, 60); else delete g.memo; }
  save();
});
document.getElementById("stg-gbody").addEventListener("click", e => { const d = e.target.closest("[data-gdel]"); if(!d) return; const b = B(); b.stage.gim.splice(+d.dataset.gdel, 1); save(); stgGimDraw(); });
/* ルール・メモ */
function stgNotesDraw(){
  const b = B(), ns = stgOf(b).notes || [];
  document.getElementById("stg-nlist").innerHTML = ns.map((n, i) => `<div class="stg-note" data-ni="${i}">
    <input type="text" data-n="t" value="${esc(n.t || "")}" placeholder="見出し(例: 逃走/戦闘開始)" maxlength="40">
    <select data-n="cat">${Object.entries(STG_CATS).map(([k, v]) => `<option value="${k}"${(n.cat || "rule") === k ? " selected" : ""}>${v}</option>`).join("")}</select>
    <input type="text" data-n="who" value="${esc(n.who || "")}" placeholder="対象者(例: アイラ、クインス)" maxlength="60">
    <span class="nb"><button type="button" class="btn sm" data-nmv="-1" title="上へ">↑</button><button type="button" class="btn sm" data-nmv="1" title="下へ">↓</button><button type="button" class="btn sm danger" data-ndel title="このメモを消す">×</button></span>
    <textarea data-n="body" placeholder="本文(改行はそのまま)。まだ分からない所は [[【？？？】|開示されたあとの文]]">${esc(n.body || "")}</textarea></div>`).join("") || `<p class="hint">まだありません。</p>`;
}
document.getElementById("stg-nadd").addEventListener("click", () => { const st = stgEnsure(B()); st.notes = [...(st.notes || []), { id:uid().slice(0, 6), t:"", cat:"rule", body:"" }].slice(0, 40); save(); stgNotesDraw(); const ts = document.querySelectorAll("#stg-nlist [data-n=t]"); if(ts.length) ts[ts.length - 1].focus(); });
const stgNoteSet = el => { const box = el.closest("[data-ni]"), b = B(); if(!box || !b) return; const n = (stgOf(b).notes || [])[+box.dataset.ni]; if(!n) return; const k = el.dataset.n; n[k] = k === "body" ? el.value.slice(0, 4000) : el.value.slice(0, 60); if(!n[k]) delete n[k]; save(); };
document.getElementById("stg-nlist").addEventListener("change", e => { if(e.target.dataset.n) stgNoteSet(e.target); });
document.getElementById("stg-nlist").addEventListener("input", e => { if(!e.target.dataset.n) return; clearTimeout(e.target._t); e.target._t = setTimeout(() => stgNoteSet(e.target), 800); });
document.getElementById("stg-nlist").addEventListener("click", e => {
  const box = e.target.closest("[data-ni]"); if(!box) return; const b = B(), ns = b.stage.notes, i = +box.dataset.ni;
  if(e.target.closest("[data-ndel]")){ if(!confirm(`「${ns[i].t || "(見出しなし)"}」を消しますか?`)) return; ns.splice(i, 1); save(); stgNotesDraw(); return; }
  const mv = e.target.closest("[data-nmv]"); if(mv){ const j = i + +mv.dataset.nmv; if(j < 0 || j >= ns.length) return; [ns[i], ns[j]] = [ns[j], ns[i]]; save(); stgNotesDraw(); }
});
/* 窓のボタン(タブ・コピー・閉じる) */
document.getElementById("stg-f").addEventListener("click", e => {
  const tb = e.target.closest("[data-stab]"); if(tb){ stgTab = tb.dataset.stab; stgTabDraw(); return; }
  if(e.target.id === "stg-close"){ document.getElementById("stg").hidden = true; draw(); return; }
  if(e.target.id === "stg-cp"){
    const b = B(), p = db.battles[db.battles.indexOf(b) - 1], ps = stgOf(p), st = stgEnsure(b), lab = { board:"盤面", gim:"ギミック", notes:"ルール・メモ" }[stgTab];
    const cur = { board:Object.keys(st.cells || {}).length, gim:(st.gim || []).length, notes:(st.notes || []).length }[stgTab];
    if(cur && !confirm(`今の${lab}を、前のレシートの${lab}で置き換えますか?`)) return;
    const cp = x => JSON.parse(JSON.stringify(x));
    if(stgTab === "board"){ st.cells = cp(ps.cells || {}); st.kinds = cp(ps.kinds || []); if(ps.lines) st.lines = cp(ps.lines); else delete st.lines; if(ps.size) st.size = cp(ps.size); stgMap = stgCellMap(b); }
    if(stgTab === "gim") st.gim = cp(ps.gim || []);
    if(stgTab === "notes") st.notes = cp(ps.notes || []).map(n => ({ ...n, id:uid().slice(0, 6) }));
    save(); stgOpen(); toast(`前のレシートの${lab}をコピーしました`);
  }
});
/* 表の上の帯 */
document.addEventListener("click", e => {
  const t = e.target; if(!t.closest || !t.closest("#stg-pan")) return;
  const sd = t.closest("[data-sside]"); if(sd){ ui.stgSide = sd.dataset.sside; stgPanDraw(); return; }
  const nt = t.closest("[data-snote]"); if(nt){ ui.stgNote = ui.stgNote === nt.dataset.snote ? null : nt.dataset.snote; stgPanDraw(); return; }
  if(t.closest("#stg-ph")){ ui.stgOpen = ui.stgOpen === false; stgPanDraw(); }
});
/* 読み込み・保存のときの形をそろえる */
function stgClean(x){
  if(!x || typeof x !== "object") return null;
  const o = {}, z = x.size;
  if(z && [z.r0, z.r1, z.c0, z.c1].every(Number.isInteger)) o.size = { r0:z.r0, r1:z.r1, c0:z.c0, c1:z.c1 };
  if(x.cells && typeof x.cells === "object"){ const c = {}; Object.entries(x.cells).forEach(([k, l]) => { if(Array.isArray(l)) c[String(k).slice(0, 8)] = l.map(posClean).filter(Boolean).slice(0, 400); }); if(Object.keys(c).length) o.cells = c; }
  if(Array.isArray(x.kinds)) o.kinds = x.kinds.filter(k => k && k.k && k.n).slice(0, 12).map(k => ({ k:String(k.k).slice(0, 8), n:String(k.n).slice(0, 12), c:/^#[0-9a-f]{6}$/i.test(k.c) ? k.c : "#cccccc" }));
  if(Array.isArray(x.lines)) o.lines = x.lines.map(k => String(k).slice(0, 8)).slice(0, 15);
  if(Array.isArray(x.gim)) o.gim = x.gim.filter(g => g && g.n).slice(0, 60).map(g => ({ n:String(g.n).slice(0, 40), ...(posClean(g.pos) ? { pos:posClean(g.pos) } : {}), ...(g.memo ? { memo:String(g.memo).slice(0, 60) } : {}) }));
  if(Array.isArray(x.notes)) o.notes = x.notes.filter(n => n && n.id).slice(0, 40).map(n => ({ id:String(n.id).slice(0, 12), ...(n.t ? { t:String(n.t).slice(0, 60) } : {}), cat:STG_CATS[n.cat] ? n.cat : "rule", ...(n.who ? { who:String(n.who).slice(0, 60) } : {}), ...(n.body ? { body:String(n.body).slice(0, 4000) } : {}) }));
  return Object.keys(o).length ? o : null;
}

/* ===== 起動: データを読み込んで描く(定義がすべて済んだあと) ===== */
load();
cur = db.battles[0]?.id || null;
document.getElementById("rcp").hidden = state.page !== "receipt";
if(state.page === "receipt") draw();

/* ===== 表記の一括置換(行動者の名前・行動・対象・備考) ===== */
const RPL_F = ["name", "act", "tgt", "note"];
function rplScope(){ const s = (document.querySelector('input[name="rpl-s"]:checked') || {}).value; return s === "all" ? db.battles : [B()].filter(Boolean); }
function rplFields(){ return RPL_F.filter(f => { const c = document.querySelector(`[data-rplf="${f}"]`); return c && c.checked; }); }
function rplCount(){
  const a = document.getElementById("rpl-a").value, fs = rplFields(); let n = 0, rows = 0;
  if(!a) return { n, rows };
  rplScope().forEach(b => b.rounds.forEach(r => r.entries.forEach(e => { let hit = 0; fs.forEach(f => { if(typeof e[f] === "string" && e[f].includes(a)) hit += e[f].split(a).length - 1; }); if(hit){ n += hit; rows++; } })));
  return { n, rows };
}
function rplDraw(){
  const a = document.getElementById("rpl-a").value, b = document.getElementById("rpl-b").value, { n, rows } = rplCount(), el = document.getElementById("rpl-n");
  el.innerHTML = !a ? "置き換える前の文字を入れてください" : n ? `<b>${rows}</b>行・<b>${n}</b>か所 が見つかりました(「${esc(a)}」→「${esc(b)}」)` : "見つかりませんでした";
  document.getElementById("rpl-go").disabled = !a || !n || a === b;
}
function rplOpen(){ document.getElementById("rpl").hidden = false; rplDraw(); document.getElementById("rpl-a").focus(); }
document.getElementById("rplf").addEventListener("input", rplDraw);
document.getElementById("rplf").addEventListener("change", rplDraw);
document.getElementById("rplf").addEventListener("submit", e => {
  e.preventDefault();
  const a = document.getElementById("rpl-a").value, b = document.getElementById("rpl-b").value, fs = rplFields(), { n } = rplCount();
  if(!a || !n || !confirm(`「${a}」を「${b}」に ${n}か所 置き換えます。よろしいですか?`)) return;
  rplScope().forEach(bt => bt.rounds.forEach(r => r.entries.forEach(x => fs.forEach(f => { if(typeof x[f] === "string" && x[f].includes(a)){ const v = x[f].split(a).join(b).trim(); if(v) x[f] = v; else delete x[f]; } }))));
  save(); draw(); document.getElementById("rpl").hidden = true; toast(`${n}か所を置き換えました`);
});

/* ===== ポータルとのつなぎ ===== */
const _rcpRender = render;
render = function(...a){
  const r = _rcpRender.apply(this, a), on = state.page === "receipt";
  document.getElementById("rcp").hidden = !on;
  if(!on){ document.querySelectorAll("#rcp-modals .ed").forEach(d => d.hidden = true); if(typeof plStop === "function") plStop(); }
  else draw();
  return r;
};
const _rcpMode = setLiveMode;
setLiveMode = function(m){ _rcpMode(m); if(m === "firestore") rcpSub(); };
if(typeof liveMode !== "undefined" && liveMode === "firestore") rcpSub();

})();
