/* ===== リモコン(SAN・HP・MP・装甲の増減、発狂と残りラウンド、付与の付け外し) =====
   画面右下の「リモコン」から開く。編集モードとは関係なく使える。
   ・−/+ のプルダウンで増減を選ぶ → 変更後の値を確認してから「まとめて反映」で保存
   ・反映したあとしばらく「取り消す」が出る
   ・選んだHOはこの端末に覚えておく(次からそのHOで開く)
   あわせて、データ一覧の「不定を一括更新」(全員の現在SANを、不定の計算のもとにする)もここにある */

const RC_KEY = "roado-remote-v1";
const RC_MIN = -99;                                           // マイナスまで減らすときの下限
/* get = 今の値(数値。増減できないときは null) / put = 保存する形に戻す / steps = プルダウンの数 / neg = 0を下回るか選べる / showMax = 「/最大値」を出すか */
const armorNum = L => { const v = (L.armor || "").trim(); return v === "" ? 0 : /^\d{1,2}$/.test(v) ? +v : null; };   // 空なら0。数字だけのときだけ増減できる
const RC_ROWS = [
  { k:"san",   label:"SAN",  steps:100, neg:true, max:() => 99,     get:L => L.san },
  { k:"hp",    label:"HP",   steps:30,  neg:true, max:L => L.hpMax, get:L => L.hp, showMax:true },
  { k:"mp",    label:"MP",   steps:30,  neg:true, max:L => L.mpMax, get:L => L.mp, showMax:true },
  { k:"armor", label:"装甲", steps:30,            max:() => 99,     get:armorNum, put:n => n > 0 ? String(n) : "",
    na:L => `「${L.armor}」は文字を含むので、データ一覧の「R」から変更してください` },
  { k:"maru",  label:"〇",   steps:10,  free:true, max:() => 99, get:L => L.maru ?? 0 },
  { k:"stk",   label:"残り", steps:30,  max:() => 99, get:L => L.stk ?? 0, only:ho => !!CNT_DEFS[ho], name:ho => CNT_DEFS[ho].k + "(" + CNT_DEFS[ho].n + ")" },
];
const rowsFor = ho => RC_ROWS.filter(r => !r.only || r.only(ho));   // HOによって出す行(残り回数はHO2・HO15だけ)
const rowOf = k => RC_ROWS.find(r => r.k === k);
const zeroPend = () => ({ san:0, hp:0, mp:0, armor:0, maru:0, stk:0 });
const rc = { open:false, ho:null, pend:zeroPend(), mi:zeroPend(), pl:zeroPend(), neg:{}, ins:{}, fxp:{}, msg:"", warn:"" };   // ins = 発狂の変更 { on, r } / fxp = 付与の変更 { F:true/false }   // mi = −側で選んだ量 / pl = ＋側で選んだ量 / pend = pl − mi
try { const v = JSON.parse(localStorage.getItem(RC_KEY) || "{}"); if(v.ho >= 1 && v.ho <= 26) rc.ho = v.ho; if(v.ord === "dex") rc.ord = "dex"; } catch(e){}
const rcSave = () => { try { localStorage.setItem(RC_KEY, JSON.stringify({ ho:rc.ho, ord:rc.ord || "ho" })); } catch(e){} };
/* 並び順: HO順 / DEX順(データ一覧の INI の大きい順) */
const iniOf = ho => { const v = typeof STD !== "undefined" && STD[ho] ? +String(STD[ho]).split(",")[0] : NaN; return isNaN(v) ? -1 : v; };
const rcList = () => rc.ord === "dex" ? [...D].sort((a, b) => iniOf(b.ho) - iniOf(a.ho) || a.ho - b.ho) : D;
const rcClear = () => { rc.pend = zeroPend(); rc.mi = zeroPend(); rc.pl = zeroPend(); rc.neg = {}; rc.ins = {}; rc.fxp = {}; rc.warn = ""; };
/* 発狂・付与の「反映後の状態」 */
const insNext = L => ({ on:"on" in rc.ins ? rc.ins.on : !!L.insane, r:"r" in rc.ins ? rc.ins.r : (L.insR ?? null) });
const fxNext = L => FX_DEFS.map(f => f.k).filter(k => k in rc.fxp ? rc.fxp[k] : (L.fx || []).includes(k));
const insChanged = L => { const n = insNext(L); return n.on !== !!L.insane || (n.on && n.r !== (L.insR ?? null)); };
const fxChanged = L => fxNext(L).join() !== cleanFx(L.fx).join();
const rcAny = L => rowsFor(rc.ho).some(r => rc.pend[r.k]) || insChanged(L) || fxChanged(L);

/* 変更後の値。上は最大値で止める(選んだ時点で切り詰め済み)。下は「0で止める」か「マイナスまで」 */
function rcCalc(L, row){
  const cur = row.get(L), want = rc.pend[row.k];
  if(cur === null || cur === undefined) return { cur:null, next:null, d:0 };
  const max = row.max(L);
  const raw = cur + want, below = want < 0 && raw < 0;          // 今回の減少で0を下回る
  const next = below ? (row.free ? Math.max(RC_MIN, raw) : row.neg && rc.neg[row.k] ? Math.max(RC_MIN, raw) : Math.min(cur, 0) < 0 ? Math.max(RC_MIN, raw) : 0) : raw;
  return { cur, next, d:next - cur, max, below, raw:Math.max(RC_MIN, raw) };
}

function rcHints(L){                                          // 反映前に気づいてほしいこと
  const out = [], s = rcCalc(L, RC_ROWS[0]), line = indOf(L.base);
  if(s.d <= -5) out.push(`SANが一度に${-s.d}減ります(一時的狂気の判定)`);
  if(s.d < 0 && line !== null && s.next <= line && s.cur > line) out.push(`SANが不定ライン(${line})以下になります`);
  if(s.d < 0 && s.next <= 0 && s.cur > 0) out.push(`SANが${s.next < 0 ? s.next + "(マイナス)" : "0"}になります`);
  const h = rcCalc(L, RC_ROWS[1]); if(h.d < 0 && h.next <= 0 && h.cur > 0) out.push(`HPが${h.next < 0 ? h.next + "(マイナス)" : "0"}になります`);
  const a = rcCalc(L, RC_ROWS[3]); if(a.below) out.push("装甲は0より下にはできません");
  return out;
}

/* 独自のプルダウン(開く向き・高さを決めるため)。ボタンを押すと、下に10件ぶんの一覧が出てスクロールできる */
/* −と＋はそれぞれ「選んだ量」を持つ(選び直すと置き換わる。足し算にはならない)。ボタンにはその量を出す */
const ddBtn = (r, sign) => {
  const p = sign < 0 ? rc.mi[r.k] : rc.pl[r.k], on = p > 0;
  const lab = on ? (sign < 0 ? "−" : "+") + p : (sign > 0 ? "＋" : "−");
  return `<button type="button" class="rc-dd${on ? " set" : ""}" data-rcdd="${r.k}" data-sign="${sign}" aria-haspopup="listbox" aria-label="${r.label}を${sign > 0 ? "増やす" : "減らす"}${on ? "(いま" + lab + ")" : ""}">${lab}<span class="rc-car" aria-hidden="true">▾</span></button>`;
};
let ddOpen = null;                                            // { k, sign, btn }
function ddClose(){ const l = document.getElementById("rc-list"); if(l) l.hidden = true; if(ddOpen && ddOpen.btn) ddOpen.btn.classList.remove("on"); ddOpen = null; }
function ddShow(btn){
  const k = btn.dataset.rcdd, sign = +btn.dataset.sign, row = k === "insR" ? { steps:30 } : rowOf(k);
  if(ddOpen && ddOpen.btn === btn){ ddClose(); return; }
  ddClose();
  let l = document.getElementById("rc-list");
  if(!l){ l = document.createElement("div"); l.id = "rc-list"; l.className = "rc-list"; l.setAttribute("role", "listbox"); document.body.appendChild(l); }
  const isR = k === "insR", now = isR ? insNext(liveOf(rc.ho)).r : sign < 0 ? rc.mi[k] : rc.pl[k];
  let h = `<button type="button" role="option" data-ddv="${isR ? "" : 0}" class="none">${isR ? "指定なし" : "なし"}</button>`;
  for(let i = isR ? 0 : 1; i <= row.steps; i++) h += `<button type="button" role="option" data-ddv="${isR ? i : sign * i}"${i === now ? ' class="cur" aria-selected="true"' : ""}>${isR ? i + "R" : (sign > 0 ? "+" : "−") + i}</button>`;
  l.innerHTML = h; l.hidden = false; l.scrollTop = 0;
  const b = btn.getBoundingClientRect(), itemH = l.firstElementChild.getBoundingClientRect().height || 32;
  const want = Math.min(row.steps, 10) * itemH + 8, below = innerHeight - b.bottom - 8, above = b.top - 8;
  const up = below < Math.min(want, 160) && above > below;     // 下に十分な空きがないときだけ上に開く
  const hgt = Math.min(want, up ? above : below);
  l.style.left = Math.min(b.left, innerWidth - l.offsetWidth - 6) + "px";
  l.style.minWidth = b.width + "px";
  l.style.maxHeight = hgt + "px";
  l.style.top = (up ? b.top - hgt - 4 : b.bottom + 4) + "px";
  btn.classList.add("on");
  ddOpen = { k, sign, btn };
  const sel = l.querySelector(".cur");                          // 選んである量が見える位置までスクロール
  if(sel){ l.scrollTop = Math.max(0, sel.offsetTop - itemH * 2); sel.focus({ preventScroll:true }); } else l.firstElementChild.focus({ preventScroll:true });
}
function rcAdd(k, v, sign){                                   // プルダウンで選んだ量にする(v は符号付き。0 = なし)
  const L = liveOf(rc.ho), row = rowOf(k), cur = row.get(L); if(cur === null) return;
  sign = sign || Math.sign(v); rc.warn = "";
  if(sign < 0) rc.mi[k] = Math.abs(v); else rc.pl[k] = Math.abs(v);
  const max = row.max(L), hi = max === null || max === undefined ? 999 : max;
  if(cur + rc.pl[k] - rc.mi[k] > hi){                          // 上は最大値で止める(＋側の量を減らす)
    rc.pl[k] = Math.max(0, hi - cur + rc.mi[k]); rc.warn = `${row.label}は最大値(${hi})より上にはできません`;
  }
  rc.pend[k] = rc.pl[k] - rc.mi[k];
  if(rc.pend[k] >= 0 || cur + rc.pend[k] >= 0) delete rc.neg[k];
  rcDraw();
}
document.addEventListener("click", e => {
  const t = e.target; if(!t.closest) return;
  const dd = t.closest("[data-rcdd]"); if(dd){ ddShow(dd); return; }
  const op = t.closest("#rc-list [data-ddv]");
  if(op && ddOpen){ const { k, sign } = ddOpen, v = +op.dataset.ddv; ddClose();
    if(k === "insR"){ const r = op.dataset.ddv === "" ? null : v; rc.ins.r = r; if(r !== null) rc.ins.on = true; rcDraw(); }   // ラウンドを選んだら発狂ONにする
    else rcAdd(k, v, sign); const b = document.querySelector(`[data-rcdd="${k}"][data-sign="${sign}"]`); if(b) b.focus(); return; }
  if(ddOpen && !t.closest("#rc-list")) ddClose();
}, true);
document.addEventListener("keydown", e => {
  if(!ddOpen) return;
  const l = document.getElementById("rc-list"), items = [...l.querySelectorAll("[data-ddv]")], i = items.indexOf(document.activeElement);
  if(e.key === "Escape"){ e.stopPropagation(); const b = ddOpen.btn; ddClose(); b.focus(); }
  else if(e.key === "ArrowDown"){ e.preventDefault(); (items[i + 1] || items[i] || items[0]).focus(); }
  else if(e.key === "ArrowUp"){ e.preventDefault(); (items[i - 1] || items[0]).focus(); }
}, true);
window.addEventListener("resize", ddClose);
document.addEventListener("scroll", e => { if(ddOpen && !(e.target.closest && e.target.closest("#rc-list"))) ddClose(); }, true);

/* 発狂の行: [発狂する/解除] と 残りラウンド ▾(数を選ぶと置き換え) */
function insRowHtml(L){
  const n = insNext(L), ch = insChanged(L);
  const now = L.insane ? `発狂中${L.insR === null || L.insR === undefined ? "" : ` ${L.insR}R`}` : "なし";
  const nx = n.on ? `発狂${n.r === null ? "" : ` ${n.r}R`}` : "解除";
  const rBtn = `<button type="button" class="rc-dd${"r" in rc.ins && n.r !== (L.insR ?? null) ? " set" : ""}" data-rcdd="insR" data-sign="0" aria-haspopup="listbox" aria-label="発狂の残りラウンド">${n.r === null ? "R" : n.r + "R"}<span class="rc-car" aria-hidden="true">▾</span></button>`;
  return `<div class="rc-row${ch ? " ch" : ""}"><span class="rc-l">発狂</span>
    <span class="rc-v"><span class="rc-main"><b class="rc-s">${now}</b>${ch ? `<span class="rc-ar">→</span><b class="rc-s ${n.on ? "dn" : "up"}">${nx}</b>` : ""}</span></span>
    <span class="rc-ctl"><button type="button" class="rc-tg${n.on ? " on" : ""}" data-rcins aria-pressed="${n.on}" title="${n.on ? "押すと発狂を解除" : "押すと発狂にする"}">${n.on ? "発狂中" : "発狂"}</button>${rBtn}<button class="rc-rs" data-rcr="ins" title="この行の変更をやめる" aria-label="発狂の変更をやめる"${ch ? "" : ' style="visibility:hidden" tabindex="-1"'}>×</button></span></div>`;
}
/* 付与の行: F G T Z を押して付け外し(反映するまで保存しない) */
function fxRowHtml(L){
  const nx = fxNext(L), ch = fxChanged(L);
  const chips = FX_DEFS.map(f => { const on = nx.includes(f.k), moved = f.k in rc.fxp && rc.fxp[f.k] !== (L.fx || []).includes(f.k);
    return `<button type="button" class="fx fx-${f.k}${on ? " on" : ""}${moved ? " moved" : ""}" style="${fxStyle(f.k)}" data-rcfx="${f.k}" aria-pressed="${on}" title="${esc(fxTip(f))}(押すと${on ? "外す" : "付ける"})">${f.k}</button>`; }).join("");
  return `<div class="rc-row${ch ? " ch" : ""}"><span class="rc-l">付与</span><span class="rc-fx">${chips}</span>
    <span class="rc-ctl"><button class="rc-rs" data-rcr="fx" title="この行の変更をやめる" aria-label="付与の変更をやめる"${ch ? "" : ' style="visibility:hidden" tabindex="-1"'}>×</button></span></div>`;
}
function rcHtml(){
  const ho = rc.ho, d = D.find(x => x.ho === ho);
  const list = rcList(), dx = rc.ord === "dex";
  const sel = `<select id="rc-ho" aria-label="HOを選ぶ"><option value="">HOを選ぶ</option>${list.map(x => `<option value="${x.ho}"${x.ho === ho ? " selected" : ""}>${dx && iniOf(x.ho) >= 0 ? `[${iniOf(x.ho)}] ` : ""}HO${x.ho} ${esc(x.pc)}</option>`).join("")}</select>`
    + `<button type="button" class="btn sm rc-ord" id="rc-ord" title="並び順を切り替える(DEX順はデータ一覧の INI の大きい順)">${dx ? "DEX順" : "HO順"}</button>`
    + `<button type="button" class="btn sm rc-step" data-rcstep="-1" title="前の人(この並び順で)" aria-label="前の人">◀</button><button type="button" class="btn sm rc-step" data-rcstep="1" title="次の人(この並び順で)" aria-label="次の人">▶</button>`;
  if(!d) return `<div class="rc-head"><b>リモコン</b>${sel}<button class="btn rc-x" id="rc-close" aria-label="閉じる">✕</button></div><p class="rc-empty">操作するHOを選んでください。選んだHOは次から最初に出ます。</p>`;
  const L = liveOf(ho), any = rcAny(L);
  const rows = rowsFor(ho).map(r0 => {
    const r = r0.name ? { ...r0, label:r0.name(ho) } : r0, c = rcCalc(L, r);
    if(c.cur === null) return `<div class="rc-row off"><span class="rc-l">${r.label}</span><span class="rc-na">${esc(r.na ? r.na(L) : "未入力(データ一覧の編集モードで入力)")}</span></div>`;
    const ch = c.d !== 0 || rc.pend[r.k] !== 0;
    const negSw = c.below && r.neg && c.cur >= 0
      ? `<div class="rc-neg"><span>0を下回ります:</span><button type="button" class="${rc.neg[r.k] ? "" : "on"}" data-rcneg="${r.k}" data-v="0">0で止める</button><button type="button" class="${rc.neg[r.k] ? "on" : ""}" data-rcneg="${r.k}" data-v="1">マイナスまで(${c.raw})</button></div>` : "";
    return `<div class="rc-row${ch ? " ch" : ""}"><span class="rc-l">${r.label}</span>
      <span class="rc-v"><span class="rc-main"><b>${c.cur}</b>${ch ? `<span class="rc-ar">→</span><b class="rc-n ${c.d < 0 || c.next < 0 ? "dn" : "up"}">${c.next}</b>` : ""}${c.max !== null && c.max !== undefined && r.showMax ? `<span class="rc-m">/${c.max}</span>` : ""}</span>${ch && c.d !== 0 ? `<span class="rc-d">(${c.d > 0 ? "+" : "−"}${Math.abs(c.d)})</span>` : ""}</span>
      <span class="rc-ctl">${ddBtn(r, -1)}${ddBtn(r, 1)}<button class="rc-rs" data-rcr="${r.k}" title="この行の変更をやめる" aria-label="${r.label}の変更をやめる"${ch ? "" : ' style="visibility:hidden" tabindex="-1"'}>×</button></span>${negSw}</div>`;
  }).join("") + insRowHtml(L) + fxRowHtml(L);
  const hints = [...(rc.warn ? [rc.warn] : []), ...(any ? rcHints(L) : [])];
  return `<div class="rc-head"><b>リモコン</b>${sel}<button class="btn rc-x" id="rc-close" aria-label="閉じる">✕</button></div>
    <div class="rc-rows">${rows}</div>
    ${hints.length ? `<ul class="rc-hint">${hints.map(h => `<li>${esc(h)}</li>`).join("")}</ul>` : ""}
    <div class="rc-act"><button class="btn rc-go" id="rc-go"${any ? "" : " disabled"}>まとめて反映</button><button class="btn" id="rc-reset"${any ? "" : " disabled"}>リセット</button></div>
    ${rc.msg ? `<div class="rc-msg">${rc.msg}</div>` : ""}`;
}

function rcDraw(){
  let fab = document.getElementById("rc-fab"), pn = document.getElementById("rc-panel");
  if(!fab){
    fab = document.createElement("button"); fab.id = "rc-fab"; fab.className = "rc-fab"; fab.type = "button";
    fab.title = "SAN・HP・MP・装甲・〇・残り回数の増減、発狂、付与をまとめて変えるリモコン"; fab.textContent = "リモコン";
    document.body.appendChild(fab);
    pn = document.createElement("div"); pn.id = "rc-panel"; pn.className = "rc-panel"; pn.setAttribute("role", "dialog"); pn.setAttribute("aria-label", "リモコン");
    document.body.appendChild(pn);
  }
  const here = state.page === "skills";                        // リモコンはデータ一覧のときだけ出す
  if(!here && rc.open) rc.open = false;                         // ほかのタブに移ったら閉じる(変更中の値は残る)
  fab.hidden = !here || rc.open;
  pn.hidden = !here || !rc.open;
  if(!rc.open) ddClose();
  if(rc.open){
    const a = document.activeElement, keep = a && pn.contains(a) ? (a.id ? "#" + CSS.escape(a.id) : a.dataset.rcdd ? `[data-rcdd="${a.dataset.rcdd}"][data-sign="${a.dataset.sign}"]` : a.dataset.rcneg ? `[data-rcneg="${a.dataset.rcneg}"][data-v="${a.dataset.v}"]` : a.dataset.rcfx ? `[data-rcfx="${a.dataset.rcfx}"]` : a.hasAttribute("data-rcins") ? "[data-rcins]" : null) : null;
    pn.innerHTML = rcHtml();
    if(keep){ const n = pn.querySelector(keep); if(n) n.focus(); }
  }
}

let rcUndo = null, rcTimer = null;
function rcApply(){
  const ho = rc.ho, L = liveOf(ho), patch = {}, before = {}, parts = [];
  rowsFor(ho).forEach(r => { const c = rcCalc(L, r); if(c.cur !== null && c.d !== 0){ patch[r.k] = r.put ? r.put(c.next) : c.next; before[r.k] = L[r.k]; parts.push(`${r.name ? CNT_DEFS[ho].n : r.label} ${c.cur}→${c.next}`); } });
  if(insChanged(L)){ const n = insNext(L); patch.insane = n.on; patch.insR = n.on ? n.r : null; before.insane = !!L.insane; before.insR = L.insR ?? null; parts.push(n.on ? `発狂${n.r === null ? "" : n.r + "R"}` : "発狂を解除"); }
  if(fxChanged(L)){ const nx = fxNext(L); patch.fx = nx; before.fx = cleanFx(L.fx); parts.push(`付与 ${nx.join("") || "なし"}`); }
  if(!parts.length){ rcClear(); rcDraw(); return; }
  setLive(ho, patch);
  rcClear();
  rcUndo = { ho, before };
  const d = D.find(x => x.ho === ho);
  rc.msg = `HO${ho} ${esc(d ? d.pc : "")}: ${esc(parts.join("、"))} にしました <button class="lnk" id="rc-undo">取り消す</button>`;
  clearTimeout(rcTimer); rcTimer = setTimeout(() => { rcUndo = null; rc.msg = ""; rcDraw(); }, 10000);
  rcDraw();
}
function rcDoUndo(){
  if(!rcUndo) return;
  setLive(rcUndo.ho, rcUndo.before);
  rcUndo = null; clearTimeout(rcTimer); rc.msg = "取り消しました";
  rcTimer = setTimeout(() => { rc.msg = ""; rcDraw(); }, 3000);
  rcDraw();
}

document.addEventListener("click", e => {
  const t = e.target; if(!t.closest) return;
  if(t.closest("#rc-fab")){ rc.open = true; rcDraw(); return; }
  if(!t.closest("#rc-panel")) return;
  if(t.closest("#rc-close")){ rc.open = false; rcDraw(); return; }
  if(t.closest("#rc-go")){ rcApply(); return; }
  if(t.closest("#rc-reset")){ rcClear(); rcDraw(); return; }
  if(t.id === "rc-ord"){ rc.ord = rc.ord === "dex" ? "ho" : "dex"; rcSave(); rcDraw(); return; }
  const st = t.closest("[data-rcstep]"); if(st){ const l = rcList(), i = l.findIndex(x => x.ho === rc.ho), j = i < 0 ? 0 : (i + +st.dataset.rcstep + l.length) % l.length;
    if(rc.ho && rcAny(liveOf(rc.ho)) && !confirm("反映していない変更があります。捨てて次の人へ移りますか?")) return;
    rc.ho = l[j].ho; rcClear(); rc.msg = ""; rcUndo = null; clearTimeout(rcTimer); rcSave(); rcDraw(); return; }
  if(t.closest("#rc-undo")){ rcDoUndo(); return; }
  if(t.closest("[data-rcins]")){ const L = liveOf(rc.ho), n = insNext(L); rc.ins.on = !n.on; if(!rc.ins.on) rc.ins.r = null; rcDraw(); return; }
  const fx = t.closest("[data-rcfx]"); if(fx){ const L = liveOf(rc.ho), k = fx.dataset.rcfx, on = fxNext(L).includes(k); if((L.fx || []).includes(k) === !on) delete rc.fxp[k]; else rc.fxp[k] = !on; rcDraw(); return; }
  const ng = t.closest("[data-rcneg]"); if(ng){ rc.neg[ng.dataset.rcneg] = ng.dataset.v === "1"; rcDraw(); return; }
  const rs = t.closest("[data-rcr]"); if(rs){ const k = rs.dataset.rcr; if(k === "ins"){ rc.ins = {}; rcDraw(); return; } if(k === "fx"){ rc.fxp = {}; rcDraw(); return; } rc.pend[k] = rc.mi[k] = rc.pl[k] = 0; delete rc.neg[rs.dataset.rcr]; rc.warn = ""; rcDraw(); }
});
document.addEventListener("change", e => {
  const t = e.target; if(!t.closest || !t.closest("#rc-panel")) return;
  if(t.id === "rc-ho"){ rc.ho = +t.value || null; rcClear(); rc.msg = ""; rcUndo = null; clearTimeout(rcTimer); rcSave(); rcDraw(); }
});
document.addEventListener("keydown", e => { if(e.key === "Escape" && rc.open && !ddOpen && !document.querySelector(".overlay.open")){ rc.open = false; rcDraw(); } });

/* タブを切り替えたら、出す・隠すを決め直す */
const _render = render;
render = function(...a){ const r = _render.apply(this, a); rcDraw(); return r; };

/* ほかの人の変更が届いたら、開いているリモコンの数字も更新する */
const _setLive = setLive;
setLive = function(ho, patch, remote){ _setLive(ho, patch, remote); if(rc.open && ho === rc.ho && ("san" in patch || "hp" in patch || "mp" in patch || "hpMax" in patch || "mpMax" in patch || "base" in patch || "armor" in patch || "insane" in patch || "insR" in patch || "fx" in patch || "maru" in patch || "stk" in patch)) rcDraw(); };

/* ===== 不定を一括更新: 全員の「不定の計算のもと(開始時SAN)」を、いまの現在SANにする ===== */
let futeiUndo = null, futeiTimer = null;
function futeiTargets(){ return D.map(d => ({ d, L:liveOf(d.ho) })).filter(x => x.L.san !== null && x.L.san !== undefined); }
function openFutei(){
  const list = futeiTargets();
  const body = list.length
    ? `<p>全員の<b>いまのSAN</b>を、不定の計算のもと(その日の開始時SAN)にします。SANが入っている <b>${list.length}人</b> が対象です(未入力の人はそのまま)。</p>
       <div class="ft-list">${list.map(({ d, L }) => { const o = indOf(L.base), n = indOf(Math.max(0, L.san)); return `<div class="ft-r${o === n ? " same" : ""}"><span>HO${d.ho} ${esc(d.pc)}</span><span>SAN ${L.san}</span><span>不定 ${o === null ? "—" : o} → <b>${n}</b></span></div>`; }).join("")}</div>
       <div class="note-act"><button class="btn rp-send" id="ft-go">一括更新する</button><button class="btn" id="ft-cancel">やめる</button></div>`
    : `<p>SANが入っている人がいないので、更新できません。</p>`;
  document.getElementById("info-body").innerHTML = `<h2 id="info-title">不定を一括更新</h2>${body}<div style="height:12px"></div>`;
  document.getElementById("info-ov").classList.add("open");
  document.documentElement.classList.add("modal-open");
  const go = document.getElementById("ft-go"); (go || document.getElementById("info-close")).focus();
}
function futeiRun(){
  const before = [];
  futeiTargets().forEach(({ d, L }) => { const nb = Math.max(0, L.san); if(L.base !== nb){ before.push([d.ho, L.base]); setLive(d.ho, { base:nb }); } });   // マイナスのSANは0として扱う
  closeInfo();
  futeiUndo = before;
  showFuteiMsg(before.length ? `${before.length}人の不定を更新しました <button class="lnk" id="ft-undo">取り消す</button>` : "変更はありませんでした(全員すでに更新済み)");
}
function showFuteiMsg(html){
  let m = document.getElementById("ft-msg");
  if(!m){ m = document.createElement("div"); m.id = "ft-msg"; m.className = "ft-msg"; document.body.appendChild(m); }
  m.innerHTML = html; m.hidden = false;
  clearTimeout(futeiTimer); futeiTimer = setTimeout(() => { m.hidden = true; futeiUndo = null; }, 10000);
}
document.addEventListener("click", e => {
  const t = e.target; if(!t.closest) return;
  if(t.closest("#ft-open")){ openFutei(); return; }
  if(t.id === "ft-go"){ futeiRun(); return; }
  if(t.id === "ft-cancel"){ closeInfo(); return; }
  if(t.id === "ft-undo" && futeiUndo){
    futeiUndo.forEach(([ho, base]) => setLive(ho, { base }));
    futeiUndo = null; showFuteiMsg("取り消しました");
  }
});

rcDraw();

/* ===== ラウンド経過: 発狂中で残りラウンドがある全員の残りを1減らす(ラウンド数そのものは数えない) ===== */
let rdUndo = null;
document.addEventListener("click", e => {
  const t = e.target; if(!t.closest) return;
  if(t.closest("#rd-next")){
    const list = D.filter(d => { const L = liveOf(d.ho); return L.insane && L.insR > 0; });
    if(!list.length){ showFuteiMsg("残りラウンドのある発狂中の人はいません"); rdUndo = null; return; }
    rdUndo = list.map(d => [d.ho, liveOf(d.ho).insR]);
    list.forEach(d => setLive(d.ho, { insR:liveOf(d.ho).insR - 1 }));
    const end = list.filter(d => liveOf(d.ho).insR === 0).map(d => "HO" + d.ho);
    showFuteiMsg(`${list.length}人の発狂ラウンドを1減らしました${end.length ? `(${end.join("・")} は終了)` : ""} <button class="lnk" id="rd-undo">取り消す</button>`);
    return;
  }
  if(t.closest("#rd-prev")){                                  // 1ラウンド戻す(「終了」になった人も含む)
    const list = D.filter(d => { const L = liveOf(d.ho); return L.insane && L.insR !== null && L.insR !== undefined && L.insR < 99; });
    if(!list.length){ showFuteiMsg("残りラウンドを指定している発狂中の人はいません"); return; }
    list.forEach(d => setLive(d.ho, { insR:liveOf(d.ho).insR + 1 }));
    rdUndo = null; showFuteiMsg(`${list.length}人の発狂ラウンドを1戻しました`);
    return;
  }
  if(t.id === "rd-undo" && rdUndo){ rdUndo.forEach(([ho, r]) => setLive(ho, { insR:r })); rdUndo = null; showFuteiMsg("取り消しました"); }
});
