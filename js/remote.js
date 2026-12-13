/* ===== リモコン(SAN・HP・MP・装甲を増減する) =====
   画面右下の「リモコン」から開く。編集モードとは関係なく使える。
   ・−/+ のプルダウンで増減を選ぶ → 変更後の値を確認してから「まとめて反映」で保存
   ・反映したあとしばらく「取り消す」が出る
   ・選んだHOはこの端末に覚えておく(次からそのHOで開く)
   あわせて、データ一覧の「不定を一括更新」(全員の現在SANを、不定の計算のもとにする)もここにある */

const RC_KEY = "roado-remote-v1";
const RC_STEPS = 30;                                          // プルダウンの数(1〜30)
/* get = 今の値(数値。増減できないときは null) / put = 保存する形に戻す / showMax = 「/最大値」を出すか */
const armorNum = L => { const v = (L.armor || "").trim(); return v === "" ? 0 : /^\d{1,2}$/.test(v) ? +v : null; };   // 空なら0。数字だけのときだけ増減できる
const RC_ROWS = [
  { k:"san",   label:"SAN",  max:() => 99,     get:L => L.san },
  { k:"hp",    label:"HP",   max:L => L.hpMax, get:L => L.hp, showMax:true },
  { k:"mp",    label:"MP",   max:L => L.mpMax, get:L => L.mp, showMax:true },
  { k:"armor", label:"装甲", max:() => 99,     get:armorNum, put:n => n > 0 ? String(n) : "",
    na:L => `「${L.armor}」は文字を含むので、データ一覧の「R」から変更してください` },
];
const rc = { open:false, ho:null, pend:{ san:0, hp:0, mp:0, armor:0 }, msg:"", warn:"" };
try { const v = JSON.parse(localStorage.getItem(RC_KEY) || "{}"); if(v.ho >= 1 && v.ho <= 26) rc.ho = v.ho; } catch(e){}
const rcSave = () => { try { localStorage.setItem(RC_KEY, JSON.stringify({ ho:rc.ho })); } catch(e){} };
const rcClear = () => { rc.pend = { san:0, hp:0, mp:0, armor:0 }; rc.warn = ""; };

/* 変更後の値(範囲からはみ出す分は止める) */
function rcCalc(L, row){
  const cur = row.get(L), d = rc.pend[row.k];
  if(cur === null || cur === undefined) return { cur:null, next:null, d:0, capped:false };
  const max = row.max(L), hi = max === null || max === undefined ? 999 : max;
  let next = cur + d, capped = false;
  if(next < 0){ next = 0; capped = true; }
  if(next > hi && d > 0){ next = Math.max(cur, hi); capped = true; }
  return { cur, next, d:next - cur, capped, max };
}

function rcHints(L){                                          // 反映前に気づいてほしいこと
  const out = [], s = rcCalc(L, RC_ROWS[0]), line = indOf(L.base);
  if(s.d <= -5) out.push(`SANが一度に${-s.d}減ります(一時的狂気の判定)`);
  if(s.d < 0 && line !== null && s.next <= line && s.cur > line) out.push(`SANが不定ライン(${line})以下になります`);
  const h = rcCalc(L, RC_ROWS[1]); if(h.d < 0 && h.next === 0) out.push("HPが0になります");
  return out;
}

function rcOpts(sign){
  let h = `<option value="">${sign > 0 ? "＋" : "−"}</option>`;
  for(let i = 1; i <= RC_STEPS; i++) h += `<option value="${sign * i}">${sign > 0 ? "+" : "−"}${i}</option>`;
  return h;
}

function rcHtml(){
  const ho = rc.ho, d = D.find(x => x.ho === ho);
  const sel = `<select id="rc-ho" aria-label="HOを選ぶ"><option value="">HOを選ぶ</option>${D.map(x => `<option value="${x.ho}"${x.ho === ho ? " selected" : ""}>HO${x.ho} ${esc(x.pc)}</option>`).join("")}</select>`;
  if(!d) return `<div class="rc-head"><b>リモコン</b>${sel}<button class="btn rc-x" id="rc-close" aria-label="閉じる">✕</button></div><p class="rc-empty">操作するHOを選んでください。選んだHOは次から最初に出ます。</p>`;
  const L = liveOf(ho), any = RC_ROWS.some(r => rc.pend[r.k]);
  const rows = RC_ROWS.map(r => {
    const c = rcCalc(L, r);
    if(c.cur === null) return `<div class="rc-row off"><span class="rc-l">${r.label}</span><span class="rc-na">${esc(r.na ? r.na(L) : "未入力(データ一覧の編集モードで入力)")}</span></div>`;
    const ch = c.d !== 0;
    return `<div class="rc-row${ch ? " ch" : ""}"><span class="rc-l">${r.label}</span>
      <span class="rc-v"><b>${c.cur}</b>${ch ? `<span class="rc-ar">→</span><b class="rc-n ${c.d < 0 ? "dn" : "up"}">${c.next}</b><span class="rc-d">(${c.d > 0 ? "+" : "−"}${Math.abs(c.d)})</span>` : ""}${c.max !== null && c.max !== undefined && r.showMax ? `<span class="rc-m">/${c.max}</span>` : ""}</span>
      <span class="rc-ctl"><select data-rcd="${r.k}" data-sign="-1" aria-label="${r.label}を減らす">${rcOpts(-1)}</select><select data-rcd="${r.k}" data-sign="1" aria-label="${r.label}を増やす">${rcOpts(1)}</select><button class="rc-rs" data-rcr="${r.k}" title="この行の変更をやめる" aria-label="${r.label}の変更をやめる"${ch ? "" : ' style="visibility:hidden" tabindex="-1"'}>×</button></span></div>`;
  }).join("");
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
    fab.title = "SAN・HP・MP・装甲を増減するリモコン"; fab.textContent = "リモコン";
    document.body.appendChild(fab);
    pn = document.createElement("div"); pn.id = "rc-panel"; pn.className = "rc-panel"; pn.setAttribute("role", "dialog"); pn.setAttribute("aria-label", "リモコン");
    document.body.appendChild(pn);
  }
  fab.hidden = rc.open;
  pn.hidden = !rc.open;
  if(rc.open){
    const a = document.activeElement, keep = a && pn.contains(a) ? (a.id || a.dataset.rcd + a.dataset.sign) : null;
    pn.innerHTML = rcHtml();
    if(keep){ const n = pn.querySelector("#" + CSS.escape(keep)) || [...pn.querySelectorAll("select[data-rcd]")].find(s => s.dataset.rcd + s.dataset.sign === keep); if(n) n.focus(); }
  }
}

let rcUndo = null, rcTimer = null;
function rcApply(){
  const ho = rc.ho, L = liveOf(ho), patch = {}, before = {}, parts = [];
  RC_ROWS.forEach(r => { const c = rcCalc(L, r); if(c.cur !== null && c.d !== 0){ patch[r.k] = r.put ? r.put(c.next) : c.next; before[r.k] = L[r.k]; parts.push(`${r.label} ${c.cur}→${c.next}`); } });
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
  if(t.closest("#rc-undo")){ rcDoUndo(); return; }
  const rs = t.closest("[data-rcr]"); if(rs){ rc.pend[rs.dataset.rcr] = 0; rc.warn = ""; rcDraw(); }
});
document.addEventListener("change", e => {
  const t = e.target; if(!t.closest || !t.closest("#rc-panel")) return;
  if(t.id === "rc-ho"){ rc.ho = +t.value || null; rcClear(); rc.msg = ""; rcUndo = null; clearTimeout(rcTimer); rcSave(); rcDraw(); return; }
  if(t.dataset.rcd && t.value){
    const k = t.dataset.rcd, L = liveOf(rc.ho);
    const row = RC_ROWS.find(r => r.k === k), want = rc.pend[k] + +t.value;
    rc.pend[k] = want;
    const c = rcCalc(L, row); rc.pend[k] = c.d;                 // はみ出した分は切り捨てて、表示と合わせる
    rc.warn = c.d !== want ? (want > 0 ? `${row.label}は最大値(${c.max})より上にはできません` : `${row.label}は0より下にはできません`) : "";
    rcDraw();
  }
});
document.addEventListener("keydown", e => { if(e.key === "Escape" && rc.open && !document.querySelector(".overlay.open")){ rc.open = false; rcDraw(); } });

/* ほかの人の変更が届いたら、開いているリモコンの数字も更新する */
const _setLive = setLive;
setLive = function(ho, patch, remote){ _setLive(ho, patch, remote); if(rc.open && ho === rc.ho && ("san" in patch || "hp" in patch || "mp" in patch || "hpMax" in patch || "mpMax" in patch || "base" in patch || "armor" in patch)) rcDraw(); };

/* ===== 不定を一括更新: 全員の「不定の計算のもと(開始時SAN)」を、いまの現在SANにする ===== */
let futeiUndo = null, futeiTimer = null;
function futeiTargets(){ return D.map(d => ({ d, L:liveOf(d.ho) })).filter(x => x.L.san !== null && x.L.san !== undefined); }
function openFutei(){
  const list = futeiTargets();
  const body = list.length
    ? `<p>全員の<b>いまのSAN</b>を、不定の計算のもと(その日の開始時SAN)にします。SANが入っている <b>${list.length}人</b> が対象です(未入力の人はそのまま)。</p>
       <div class="ft-list">${list.map(({ d, L }) => { const o = indOf(L.base), n = indOf(L.san); return `<div class="ft-r${o === n ? " same" : ""}"><span>HO${d.ho} ${esc(d.pc)}</span><span>SAN ${L.san}</span><span>不定 ${o === null ? "—" : o} → <b>${n}</b></span></div>`; }).join("")}</div>
       <div class="note-act"><button class="btn rp-send" id="ft-go">一括更新する</button><button class="btn" id="ft-cancel">やめる</button></div>`
    : `<p>SANが入っている人がいないので、更新できません。</p>`;
  document.getElementById("info-body").innerHTML = `<h2 id="info-title">不定を一括更新</h2>${body}<div style="height:12px"></div>`;
  document.getElementById("info-ov").classList.add("open");
  document.documentElement.classList.add("modal-open");
  const go = document.getElementById("ft-go"); (go || document.getElementById("info-close")).focus();
}
function futeiRun(){
  const before = [];
  futeiTargets().forEach(({ d, L }) => { if(L.base !== L.san){ before.push([d.ho, L.base]); setLive(d.ho, { base:L.san }); } });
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
