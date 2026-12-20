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

"use strict";
/* ポータルの動作。データは data.js、文章は content.js にある */
/* ===== 可変データ(SAN・不定の開始SAN・発狂中) =====
   FIREBASE_CONFIG を入れるとFirestoreで全員に同期。nullの間はこの端末のブラウザにだけ保存(動作確認用)。
   保存先: characters/HO<番号> = { san, base, insane, hp, hpMax, mp, mpMax, sk, img, updatedAt } (img = 差し替えた立ち絵のURL) */
// Firebaseの設定は firebase-config.js に書く(このHTMLを差し替えても設定は消えない)
const FB_VER = "10.14.1";
const live = {};                       // { ho: { san, base, insane } }
let liveMode = "local";                // "local" | "connecting" | "firestore" | "error"
let fbSave = null, fbCtx = null, fbAuth = null, myUser = null, rpError = false, bdError = false, authError = false, myUid = null;
const LIVE_KEY = "roado-live-v1";
const liveOf = ho => live[ho] || (live[ho] = { san:null, base:null, insane:false, hp:null, hpMax:null, mp:null, mpMax:null, sk:{}, img:null, fx:[], note:"", armor:"", insR:null, maru:null, stk:null, jk:[] });   // maru = 〇の数(全員) / stk = 残り回数(HO2の動物・HO15の保険) / jk = HO10が取った能力(HO番号)   // insR = 発狂の残りラウンド(null = 指定なし)   // fx = 付与されている効果の記号(FX_DEFS) / note = HO補正のメモ / sk = 書き換えた技能値 { 技能名: 値 } / img = 差し替えた立ち絵のURL
const LIVE_MAX = { san:99, base:99, hp:999, hpMax:999, mp:999, mpMax:999, maru:99, stk:99 };   // 各項目の上限(0〜上限の整数)
const indOf = base => (base === null || base === undefined) ? null : base - Math.ceil(base / 5);   // 不定ライン = 開始時SAN − その1/5(端数切り上げ)。SANがこの値以下になると不定
const toVal = (v, max = 99, min = 0) => { if(v === "" || v === null || v === undefined || v === "-") return null; const n = Math.round(Number(v)); return isNaN(n) ? null : Math.max(min, Math.min(max, n)); };
const LIVE_MIN = { san:-99, hp:-99, mp:-99, maru:-99 };   // SAN・HP・MPの現在値と〇はマイナスも入れられる
try { const o = JSON.parse(localStorage.getItem(LIVE_KEY) || "{}"); Object.keys(o).forEach(k => Object.assign(liveOf(+k), o[k])); } catch(e){}
function persistLocal(){ try { localStorage.setItem(LIVE_KEY, JSON.stringify(live)); } catch(e){} }
/* HP・MPの現在値に応じた表示: 空欄=通常 / 最大より減っている=現在値が青字 / 最大の1/2以下=黄 / 1/4以下=赤 / 0=灰。最大が空欄のときは初期値(HP=(CON+SIZ)/2切り上げ, MP=POW)で判定 */
function hmInfo(d, kind){
  const L = liveOf(d.ho), cur = kind === "hp" ? L.hp : L.mp;
  const max = (kind === "hp" ? L.hpMax : L.mpMax) ?? (kind === "hp" ? Math.ceil(((d.st.CON ?? 0) + (d.st.SIZ ?? 0)) / 2) : (d.st.POW ?? 0));
  return { cur, max };
}
function hmLevel(d, kind){
  const { cur, max } = hmInfo(d, kind);
  if(cur === null || !(max > 0)) return "";
  if(cur < 0) return "neg";
  if(cur === 0) return "z";
  const r = cur / max;
  return r <= 0.25 ? "c" : r <= 0.5 ? "w" : "";
}
const hmDec = (d, kind) => { const { cur, max } = hmInfo(d, kind); return cur !== null && max > 0 && cur < max; };
const isHurt = d => (state.hurtHp && hmDec(d, "hp")) || (state.hurtMp && hmDec(d, "mp"));   // 両方ONなら「どちらかが減っている」
/* 付与・装甲・補正での絞り込み。押すたびに「付いている」→「付いていない」→ 解除。
   付いている(fxF)はどれか1つでも付いているHO、付いていない(fxN)は選んだものが1つも付いていないHO。HP/MP減少とは両方に当てはまるHO */
const FXF_KEYS = () => [...FX_DEFS.map(f => f.k), "R"].sort().concat("補");
const hasMark = (d, k) => { const L = liveOf(d.ho); return k === "R" ? !!L.armor : k === "補" ? !!L.note : (L.fx || []).includes(k); };
const anyHurt = () => state.hurtHp || state.hurtMp || state.fxF.length > 0 || state.fxN.length > 0;   // 行を絞り込んでいるか
const rowShown = d => (!(state.hurtHp || state.hurtMp) || isHurt(d)) && (!state.fxF.length || state.fxF.some(k => hasMark(d, k))) && !state.fxN.some(k => hasMark(d, k));
const pairCls = (d, kind) => "pair" + (hmLevel(d, kind) ? " lvl-" + hmLevel(d, kind) : "") + (hmDec(d, kind) ? " dec" : "");
/* 「減っている人のみ」: 行は全員ぶん描画しておき、減っていない行だけ隠す(編集モード中は行が消えないよう更新しない) */
function syncHurt(force){
  if(!anyHurt() || state.page !== "skills" || (state.edit && !force)) return;
  let n = 0;
  document.querySelectorAll("tbody tr[data-ho]").forEach(tr => {
    const d = D.find(x => x.ho === +tr.dataset.ho), h = !!d && rowShown(d);
    tr.hidden = !h; if(h) n++;
  });
  const c = document.getElementById("count"); if(c) c.textContent = n;
}
function applyLive(ho){
  const L = liveOf(ho);
  document.querySelectorAll(`[data-lv][data-ho="${ho}"]`).forEach(el => {
    const k = el.dataset.lv;
    if(k === "insane") el.checked = !!L.insane;
    else if(document.activeElement !== el){
      if(k === "base"){ const t = indOf(L.base); el.value = t === null ? "" : t; }   // 不定欄は計算後の閾値を表示
      else if(k === "sk"){ const v = (L.sk || {})[el.dataset.sk]; el.value = v === null || v === undefined ? "" : v; }
      else if(k === "note") el.value = L.note || "";
      else el.value = L[k] === null ? "" : L[k];
    }
  });
  const d0 = D.find(x => x.ho === ho);
  if(d0) document.querySelectorAll(`.pair[data-ho="${ho}"]`).forEach(el => { el.className = pairCls(d0, el.dataset.kind); });
  const tr = document.querySelector(`tr[data-ho="${ho}"]`); if(tr) tr.classList.toggle("insane", !!L.insane);
  document.querySelectorAll(`td[data-fxc][data-ho="${ho}"]`).forEach(td => {
    const a = document.activeElement, inTd = td.contains(a), fk = inTd && a.dataset ? a.dataset.fx : null;
    if(inTd && !fk) return;                                     // 入力中の欄(装甲のメモなど)は描き直さない
    td.innerHTML = fxTd(ho);
    if(fk){ const b = td.querySelector(`[data-fx="${fk}"]`); if(b) b.focus({ preventScroll:true }); }   // 押した記号のボタンに戻す(押したあとも表示が変わるように)
  });
  document.querySelectorAll(`[data-armc="${ho}"]`).forEach(el => { el.innerHTML = armBadge(ho); });
  document.querySelectorAll(`[data-insrc="${ho}"]`).forEach(el => { el.innerHTML = insrBadge(ho); });
  if(d0) document.querySelectorAll(`td[data-skc][data-ho="${ho}"]`).forEach(td => { if(!td.contains(document.activeElement)) td.innerHTML = skTd(d0, td.dataset.skc); });
}
function setLive(ho, patch, remote){
  const imgChanged = "img" in patch && (patch.img || null) !== (liveOf(ho).img || null);
  Object.assign(liveOf(ho), patch);
  if(imgChanged) refreshPortrait(ho);
  applyLive(ho);
  syncHurt();
  if(remote) return;
  if(liveMode === "firestore" && fbSave) fbSave(ho, patch); else persistLocal();
}
/* 技能の書き換え: 1技能ずつ保存する(ほかの人が同時に別の技能を直しても消し合わない)。null = 書き換えを取り消してCSの値に戻す */
const FX_KEYS = (typeof FX_DEFS !== "undefined" ? FX_DEFS : []).map(f => f.k);
const cleanFx = a => Array.isArray(a) ? FX_KEYS.filter(k => a.includes(k)) : [];   // 決まった順番に並べ直す・知らない記号は捨てる
const NOTE_MAX = 500, ARMOR_MAX = 60;
const cleanJk = a => Array.isArray(a) ? [...new Set(a.map(n => parseInt(n, 10)).filter(n => n >= 1 && n <= 26 && n !== 10))].sort((x, y) => x - y) : [];   // HO10が取った能力(HO番号。自分は除く)
const cleanNote = v => typeof v === "string" ? v.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, NOTE_MAX) : "";
const cleanArmor = v => typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, ARMOR_MAX) : "";
const cleanSk = o => { const r = {}; if(o && typeof o === "object") Object.keys(o).forEach(k => { if(SKL.includes(k)){ const v = toVal(o[k], 999); if(v !== null) r[k] = v; } }); return r; };
function setSkill(ho, l, v){
  const L = liveOf(ho), sk = { ...(L.sk || {}) };
  if(v === null) delete sk[l]; else sk[l] = v;
  L.sk = sk; applyLive(ho);
  if(liveMode === "firestore" && fbSave) fbSave(ho, { sk:{ [l]:v } }); else persistLocal();
}
function liveStatusHtml(){
  const t = { local:"DB未接続", connecting:"DB接続中…", firestore:"DB同期中", error:"DB接続エラー" }[liveMode];
  const tip = { local:"DBに接続していないため、入力した値はこの端末だけに保存されます", connecting:"DBに接続しています", firestore:"入力した値は全員に反映されます", error:"DBに接続できませんでした。入力した値はこの端末だけに保存されます" }[liveMode];
  return `<span class="lvstat ${liveMode}" id="lvstat" title="${tip}">${t}</span>`;
}
function setLiveMode(m){ liveMode = m; if(typeof drawLogin === "function") drawLogin(); const el = document.getElementById("lvstat"); if(el){ el.outerHTML = liveStatusHtml(); } }
async function initFirebase(){
  let cfg = null;
  try { cfg = (typeof FIREBASE_CONFIG !== "undefined" && FIREBASE_CONFIG) || (typeof firebaseConfig !== "undefined" && firebaseConfig) || null; } catch(e){}
  if(!cfg) return;
  setLiveMode("connecting");
  try {
    const base = "https://www.gstatic.com/firebasejs/" + FB_VER + "/";
    const [{ initializeApp }, fs, au] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-firestore.js"), import(base + "firebase-auth.js")]);
    const app = initializeApp(cfg), db = fs.getFirestore(app);
    fbCtx = { fs, db };
    const auth = au.getAuth(app);                         // 匿名認証: 端末ごとに見えないIDが振られる(掲示板の「自分の投稿」の判定に使う)
    fbAuth = { au, auth };
    au.onAuthStateChanged(auth, u => {
      myUid = u ? u.uid : null;
      const pd = u && u.providerData && u.providerData[0];
      myUser = u && !u.isAnonymous ? { email:u.email || (pd && pd.email) || "", name:u.displayName || (pd && pd.displayName) || "" } : null;   // Googleでログイン中
      if(!u) au.signInAnonymously(auth).then(() => { authError = false; }).catch(() => { authError = true; drawBoard(); });   // 初回・匿名アカウントの自動削除後・ログアウト後は匿名で入り直す
      syncMyProfile();
      drawLogin(); drawBoard(); drawReports(); drawPortraitBtns();
    });
    fbSave = (ho, patch) => fs.setDoc(fs.doc(db, "characters", "HO" + ho), { ...patch, updatedAt:fs.serverTimestamp() }, { merge:true })
      .catch(() => setLiveMode("error"));
    fs.onSnapshot(fs.collection(db, "characters"), snap => {
      setLiveMode("firestore");
      snap.docChanges().forEach(ch => {
        const ho = parseInt(ch.doc.id.replace("HO", ""), 10); if(!ho) return;
        const x = ch.doc.data();
        setLive(ho, { san:toVal(x.san, 99, -99), base:toVal(x.base), insane:!!x.insane, hp:toVal(x.hp, 999, -99), hpMax:toVal(x.hpMax, 999), mp:toVal(x.mp, 999, -99), mpMax:toVal(x.mpMax, 999), sk:cleanSk(x.sk), img:isOurImg(x.img) ? x.img : null, fx:cleanFx(x.fx), note:cleanNote(x.note), armor:cleanArmor(x.armor), insR:toVal(x.insR, 99), maru:toVal(x.maru, 99, -99), stk:toVal(x.stk, 99), jk:cleanJk(x.jk) }, true);
      });
    }, () => setLiveMode("error"));
    fs.onSnapshot(fs.collection(db, "reports"), snap => {
      rpError = false;
      reports = snap.docs.map(q => { const x = q.data({ serverTimestamps:"estimate" }), ms = t => (t && t.toMillis) ? t.toMillis() : null;
        return { id:q.id, ho:x.ho | 0, cat:x.cat || "", text:x.text || "", name:x.name || "", imgs:cleanImgs(x.imgs, 3), done:!!x.done, at:ms(x.createdAt) ?? Date.now(), doneAt:ms(x.doneAt), reply:typeof x.reply === "string" ? x.reply.slice(0, 500) : "" }; });
      drawReports();
    }, () => { rpError = true; drawReports(); });
    fs.onSnapshot(fs.collection(db, "profiles"), snap => {
      const m = {}; snap.docs.forEach(q => { const n = q.data().name; if(typeof n === "string" && n) m[q.id] = n.slice(0, 20); });
      profiles = m; profilesLoaded = true; syncMyProfile(); drawBoard();
    }, () => {});
    fs.onSnapshot(fs.collection(db, "reactions"), snap => {
      reactions = snap.docs.map(q => { const x = q.data({ serverTimestamps:"estimate" });
        return { id:q.id, post:x.post || "", e:x.e || "", uid:x.uid || "", name:x.name || "", at:(x.createdAt && x.createdAt.toMillis) ? x.createdAt.toMillis() : Date.now() }; })
        .filter(x => x.post && /^[0-9a-f]{1,6}(-[0-9a-f]{1,6}){0,9}$/.test(x.e));
      drawBoard();
    }, () => {});
    fs.onSnapshot(fs.collection(db, "posts"), snap => {
      bdError = false;
      const ms = t => (t && t.toMillis) ? t.toMillis() : null;
      posts = snap.docs.map(q => { const x = q.data({ serverTimestamps:"estimate" });
        return { id:q.id, parent:x.parent || null, cat:x.cat || "", title:x.title || "", url:x.url || "", text:x.text || "", name:x.name || "", hos:normHos(x), imgs:cleanImgs(x.imgs, 4), uid:x.uid || "", deleted:!!x.deleted, spoiler:!!x.spoiler, at:ms(x.createdAt) ?? Date.now(), editedAt:ms(x.editedAt) }; });
      drawBoard();
    }, () => { bdError = true; drawBoard(); });
  } catch(e){ setLiveMode("error"); }
}
document.addEventListener("input", e => {      // 数字以外は入れさせない(全角数字は半角に)
  const el = e.target; if(!el.dataset || !el.dataset.lv || el.type !== "text" || el.dataset.lv === "note") return;
  let v = el.value.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
  if(LIVE_MIN[el.dataset.lv] !== undefined) v = v.replace(/[−－ー‐]/g, "-").replace(/(?!^-)[^\d]/g, "");   // 現在値は先頭のマイナスだけ通す
  else v = v.replace(/\D/g, "");
  if(v !== el.value) el.value = v;
});
/* 不定欄: 表示は閾値。クリックで「開始時SAN」に切り替わり、確定すると新しい閾値に戻る */
document.addEventListener("focusin", e => {
  const el = e.target; if(!el.dataset || el.dataset.lv !== "base" || el.disabled) return;
  const L = liveOf(+el.dataset.ho); el.value = L.base === null ? "" : L.base; el.classList.add("raw"); el.select();
});
document.addEventListener("focusout", e => {
  const el = e.target; if(!el.dataset || el.dataset.lv !== "base") return;
  const t = indOf(liveOf(+el.dataset.ho).base); el.value = t === null ? "" : t; el.classList.remove("raw");
});
document.addEventListener("change", e => {
  const el = e.target; if(!el.dataset || !el.dataset.lv) return;
  const ho = parseInt(el.dataset.ho, 10), k = el.dataset.lv;
  if(k === "insane") setLive(ho, el.checked ? { insane:true } : { insane:false, insR:null });   // 発狂を外したら残りラウンドも消す
  else if(k === "note"){ const v = cleanNote(el.value); setLive(ho, { note:v }); el.value = v; }
  else if(k === "sk"){ const v = toVal(el.value, 999); setSkill(ho, el.dataset.sk, v); el.value = v === null ? "" : v; }
  else {
    const v = toVal(el.value, LIVE_MAX[k], LIVE_MIN[k] ?? 0); setLive(ho, { [k]:v });
    if(k === "base"){ const t = indOf(v); el.value = t === null ? "" : t; } else el.value = v === null ? "" : v;
  }
});
document.addEventListener("keydown", e => { if(e.key === "Enter" && e.target.dataset && e.target.dataset.lv && e.target.type === "text") e.target.blur(); });

/* ===== 不具合報告 =====
   保存先: reports/<自動ID> = { ho(0=全体), cat, text, name, imgs, done, createdAt, doneAt, reply }
   reply = 修正済みにするときに管理者が書く対応コメント(任意・あとから編集できる)
   「修正済み」は一方通行(未対応→修正済みのみ)。戻すときはFirebaseコンソールで done を false に直す */
const RP_KEY = "roado-reports-v1", RP_NAME = "roado-rpname-v1";
const ADMIN_LIST = (() => { try { return typeof ADMIN_UIDS !== "undefined" && Array.isArray(ADMIN_UIDS) ? ADMIN_UIDS : []; } catch(e){ return []; } })();   // 管理者ID(firebase-config.js の ADMIN_UIDS)
const useFs = () => liveMode === "firestore" && !!fbCtx;
const isAdmin = () => !useFs() || ADMIN_LIST.includes(myUid);
const getName = () => { try { return localStorage.getItem(RP_NAME) || ""; } catch(e){ return ""; } };
/* 表示名: 掲示板・リアクション・不具合報告で使う名前。ブラウザに保存し、DB接続中は profiles/<ユーザーID> にも保存する
   (Googleでログイン中なら、ほかの端末でも同じ名前になる。Googleアカウントの名前は使わない) */
let profiles = {}, profilesLoaded = false;
const setNameLocal = n => { try { localStorage.setItem(RP_NAME, n); } catch(e){} };
function saveProfile(n){
  if(!(useFs() && myUid)) return;
  if((profiles[myUid] ?? null) === n) return;
  profiles[myUid] = n;
  fbCtx.fs.setDoc(fbCtx.fs.doc(fbCtx.db, "profiles", myUid), { name:n, updatedAt:fbCtx.fs.serverTimestamp() }).catch(() => {});
}
const setName = n => { n = (n || "").trim().slice(0, 20); if(n === getName() && (!useFs() || profiles[myUid] === n)) return; setNameLocal(n); saveProfile(n); drawNameBtn(); };
const nameOf = (uid, fallback) => profiles[uid] || fallback || "名無し";
/* ログイン中: アカウントに保存した名前があればそれを使い、なければこの端末の名前をアカウントに保存する */
function syncMyProfile(){
  if(!(useFs() && myUid && profilesLoaded)) return;
  const remote = profiles[myUid];
  if(myUser && remote && remote !== getName()){
    setNameLocal(remote); drawNameBtn();
    const f = document.getElementById("bd-name"); if(f && document.activeElement !== f && !f.disabled) f.value = remote;
    const r = document.getElementById("rp-name"); if(r && document.activeElement !== r) r.value = remote;
  } else if(!remote && getName()) saveProfile(getName());
}
let reports = [];
try { reports = JSON.parse(localStorage.getItem(RP_KEY) || "[]"); } catch(e){}
const persistReports = () => { try { localStorage.setItem(RP_KEY, JSON.stringify(reports)); } catch(e){} };
async function addReport(r){
  if(liveMode === "firestore" && fbCtx){
    await fbCtx.fs.addDoc(fbCtx.fs.collection(fbCtx.db, "reports"), { ho:r.ho, cat:r.cat, text:r.text, name:r.name, imgs:r.imgs || [], done:false, createdAt:fbCtx.fs.serverTimestamp() });
  } else {
    reports.unshift({ id:"L" + Date.now(), ...r, done:false, at:Date.now(), doneAt:null });
    persistReports(); drawReports();
  }
}
async function markReportDone(id, reply){
  if(liveMode === "firestore" && fbCtx){
    await fbCtx.fs.updateDoc(fbCtx.fs.doc(fbCtx.db, "reports", id), { done:true, doneAt:fbCtx.fs.serverTimestamp(), reply });
  } else {
    const x = reports.find(y => y.id === id);
    if(x){ x.done = true; x.doneAt = Date.now(); x.reply = reply; persistReports(); drawReports(); }
  }
}
async function saveReportReply(id, reply){                   // 修正済みの報告のコメントだけを書き直す
  if(liveMode === "firestore" && fbCtx){
    await fbCtx.fs.updateDoc(fbCtx.fs.doc(fbCtx.db, "reports", id), { reply });
  } else {
    const x = reports.find(y => y.id === id);
    if(x){ x.reply = reply; persistReports(); drawReports(); }
  }
}
let rpForm = null;                                           // 開いている対応コメント欄 { id, mode:"done"|"edit", text }
function rpFormHtml(r){
  const done = rpForm.mode === "done";
  return `<div class="rp-reply-f">
    <textarea id="rp-reply" maxlength="500" rows="3" placeholder="${done ? "対応内容(任意)。例: 修正しました。ご報告ありがとうございます" : "対応コメント"}">${esc(rpForm.text)}</textarea>
    <div class="rp-reply-act"><button class="btn rp-send" data-rpsave="${esc(r.id)}">${done ? "修正済みにする" : "保存"}</button><button class="btn" data-rpcancel>やめる</button><span class="rp-reply-msg" id="rp-reply-msg"></span></div>
  </div>`;
}
const fmtTime = ms => { if(!ms) return ""; const t = new Date(ms), z = n => String(n).padStart(2, "0"); return (t.getMonth() + 1) + "/" + t.getDate() + " " + z(t.getHours()) + ":" + z(t.getMinutes()); };
function reportCard(r, done){
  const d = D.find(x => x.ho === r.ho);
  const who = d ? "HO" + d.ho + " " + d.pc : "全体";
  const col = d ? accent(d) : "#7aa5b8";
  return `<article class="rp${done ? " done" : ""}" style="--c:${esc(col)}">
    <div class="rp-head"><span class="rp-ho">${esc(who)}</span><span class="rp-cat">${esc(r.cat)}</span><span class="rp-meta">${esc(r.name || "名無し")} ・ ${fmtTime(r.at)}</span></div>
    <p class="rp-text">${esc(r.text)}</p>
    ${imgsHtml(r.imgs)}
    ${done ? `<div class="rp-ok">✓ 修正済み ${fmtTime(r.doneAt)}${isAdmin() && !(rpForm && rpForm.id === r.id) ? `<button class="lnk rp-redit" data-rpedit="${esc(r.id)}">${r.reply ? "コメントを編集" : "コメントを書く"}</button>` : ""}</div>` : ""}
    ${done && r.reply && !(rpForm && rpForm.id === r.id) ? `<div class="rp-reply"><span class="rp-reply-h">運営より</span><p>${esc(r.reply)}</p></div>` : ""}
    ${rpForm && rpForm.id === r.id && isAdmin() ? rpFormHtml(r) : !done && isAdmin() ? `<button class="btn rp-btn" data-rdone="${esc(r.id)}">修正済みにする</button>` : ""}
  </article>`;
}
function drawReports(){
  const ta = document.getElementById("rp-reply"); if(ta && rpForm) rpForm.text = ta.value;
  const hadFocus = ta && document.activeElement === ta;
  const open = reports.filter(r => !r.done).sort((a, b) => b.at - a.at);
  const done = reports.filter(r => r.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
  const b = document.getElementById("rbadge"); if(b){ b.textContent = open.length; b.hidden = !open.length; }
  const o = document.getElementById("rp-open"); if(!o) return;
  o.innerHTML = open.length ? open.map(r => reportCard(r, false)).join("") : '<div class="rp-empty">未対応の報告はありません</div>';
  document.getElementById("rp-done").innerHTML = done.length ? done.map(r => reportCard(r, true)).join("") : '<div class="rp-empty">まだありません</div>';
  document.getElementById("rp-n-open").textContent = open.length;
  document.getElementById("rp-n-done").textContent = done.length;
  if(rpForm && !reports.some(r => r.id === rpForm.id)) rpForm = null;
  if(hadFocus){ const n = document.getElementById("rp-reply"); if(n){ n.focus(); n.selectionStart = n.selectionEnd = n.value.length; } }
  const er = document.getElementById("rp-err"); if(er) er.hidden = !rpError;
  const idl = document.getElementById("rp-uid");
  if(idl){
    if(!useFs() || !fbAuth) idl.innerHTML = "";
    else if(myUser) idl.innerHTML = `ログイン中のID: ${esc(myUid || "")}${isAdmin() ? " (管理者)" : ""}`;
    else idl.innerHTML = "";
  }
}
const rpPh = c => c === "掲示板の削除依頼"
  ? "例: 掲示板の「○○」というタイトルの投稿(11/25ごろ・お名前○○で投稿)を削除してください。返信の場合は、どのスレッドへの返信かも書いてください"
  : "例: ステータスの○○が、正しくは△△です / スマホで○○を押すと表示が崩れます";
document.addEventListener("change", e => { if(e.target.id === "rp-cat"){ state.rpCat = e.target.value; const t = document.getElementById("rp-text"); if(t) t.placeholder = rpPh(state.rpCat); } });
function reportsHtml(){
  const nm = getName();
  const sel = state.rpHo ?? 0;
  const hos = `<option value="0">全体・その他</option>` + D.map(d => `<option value="${d.ho}"${d.ho === sel ? " selected" : ""}>HO${d.ho} ${esc(d.pc)}</option>`).join("");
  const cats = RP_CATS.map(c => `<option${state.rpCat === c ? " selected" : ""}>${esc(c)}</option>`).join("");
  return `<div class="hcard rp-form">
    <h2>不具合報告</h2>
    <p class="hdesc">データの間違いや、表示・動作のおかしいところに気づいたら、ここから知らせてください。データなら正しい値、表示・動作なら使っている端末(スマホ/PC)と操作を書いてもらえると助かります。</p>
    <div class="rp-row">
      <label>対象<select id="rp-ho">${hos}</select></label>
      <label>項目<select id="rp-cat">${cats}</select></label>
      <label>お名前(任意)<input id="rp-name" maxlength="20" value="${esc(nm)}" autocomplete="off"></label>
    </div>
    <textarea id="rp-text" maxlength="500" rows="4" placeholder="${rpPh(state.rpCat)}"></textarea>
    ${attHtml("rp", IMG_MAX.report, "report")}
    <div class="rp-act"><button class="btn rp-send" id="rp-send">送信</button><span id="rp-msg" role="status"></span>${liveStatusHtml()}</div>
    <div class="rp-err" id="rp-err" hidden>報告の読み込みに失敗しました(Firestoreのルールに reports が入っているか確認してください)。</div>
  </div>
  <div class="hcard rp-list"><h3>未対応 <b id="rp-n-open">0</b></h3><div id="rp-open"></div></div>
  <div class="hcard rp-list rp-donebox"><h3>修正済み <b id="rp-n-done">0</b></h3><div id="rp-done"></div></div>
  <p class="rp-uid" id="rp-uid"></p>`;
}
document.addEventListener("click", async e => {
  const t = e.target;
  if(t.closest && t.closest("#rp-send")){
    const btn = t.closest("#rp-send"), msg = document.getElementById("rp-msg");
    const text = document.getElementById("rp-text").value.trim();
    const name = document.getElementById("rp-name").value.trim().slice(0, 20);
    const say = (m, bad) => { msg.textContent = m; msg.className = bad ? "bad" : "ok"; };
    if(!text){ say("内容を入力してください", true); return; }
    if(attBusy("rp")){ say("画像のアップロードが終わるまでお待ちください", true); return; }
    btn.disabled = true;
    try {
      await addReport({ ho:parseInt(document.getElementById("rp-ho").value, 10) || 0, cat:document.getElementById("rp-cat").value, text:text.slice(0, 500), name, imgs:attUrls("rp") });
      setName(name);
      document.getElementById("rp-text").value = "";
      att.rp = []; attRedraw("rp");
      say("送信しました。ありがとうございます", false);
    } catch(err){ say("送信に失敗しました。時間をおいてもう一度試してください", true); }
    btn.disabled = false;
    setTimeout(() => { const m = document.getElementById("rp-msg"); if(m) m.textContent = ""; }, 5000);
    return;
  }
  const dn = t.closest && t.closest("[data-rdone]");          // 「修正済みにする」→ コメント欄を開く(欄の「修正済みにする」で確定)
  if(dn){ rpForm = { id:dn.dataset.rdone, mode:"done", text:"" }; drawReports(); const n = document.getElementById("rp-reply"); if(n) n.focus(); return; }
  const ed = t.closest && t.closest("[data-rpedit]");
  if(ed){ const r = reports.find(x => x.id === ed.dataset.rpedit); rpForm = { id:ed.dataset.rpedit, mode:"edit", text:r ? r.reply : "" }; drawReports(); const n = document.getElementById("rp-reply"); if(n) n.focus(); return; }
  if(t.closest && t.closest("[data-rpcancel]")){ rpForm = null; drawReports(); return; }
  const sv = t.closest && t.closest("[data-rpsave]");
  if(sv && rpForm){
    const text = (document.getElementById("rp-reply").value || "").trim().slice(0, 500), f = rpForm;
    sv.disabled = true;
    try {
      if(f.mode === "done") await markReportDone(f.id, text); else await saveReportReply(f.id, text);
      rpForm = null; drawReports();
    } catch(err){
      sv.disabled = false;
      const m = document.getElementById("rp-reply-msg"); if(m) m.textContent = "保存できませんでした(Firestoreのルールを確認してください)";
    }
  }
});

/* ===== 掲示板(PL向け) =====
   保存先: posts/<自動ID> = { parent(null=スレッド/文字列=返信先), cat, title, url, text, name, ho, uid, deleted, createdAt }
   削除は「中身を空にして deleted:true にする」方式(返信が付いたスレッドも壊れない)。自分の投稿だけ消せる */
const BD_KEY = "roado-board-v1";
let posts = [];
try { posts = JSON.parse(localStorage.getItem(BD_KEY) || "[]"); } catch(e){}
/* 関連HO: hos = HO番号の一覧(1〜26) / 27 = その他 / 空 = なし。古い形式(ho:1つ)も読めるようにしておく */
const BD_OTHER = 27;
const normHos = x => Array.isArray(x.hos) ? [...new Set(x.hos.map(n => n | 0).filter(n => n >= 1 && n <= BD_OTHER))].sort((a, b) => a - b) : (x.ho ? [x.ho | 0] : []);
posts = posts.map(p => ({ ...p, hos:normHos(p) }));
const hoLabel = n => { if(n === BD_OTHER) return "その他"; const d = D.find(x => x.ho === n); return d ? "HO" + d.ho + " " + d.pc : ""; };
const hoTag = n => { const d = D.find(x => x.ho === n); return `<span class="bd-ho"${d ? ` style="--c:${esc(accent(d))}"` : ""}>${esc(hoLabel(n))}</span>`; };
const persistPosts = () => { try { localStorage.setItem(BD_KEY, JSON.stringify(posts)); } catch(e){} };
const localUid = (() => { try { let u = localStorage.getItem("roado-uid"); if(!u){ u = "L" + Math.random().toString(36).slice(2, 12); localStorage.setItem("roado-uid", u); } return u; } catch(e){ return "L-temp"; } })();
const curUid = () => useFs() ? myUid : localUid;
const bdDrafts = {};
const safeUrl = u => { try { const x = new URL(u); return (x.protocol === "https:" || x.protocol === "http:") ? x.href : ""; } catch(e){ return ""; } };
const SITES = [[/(^|\.)fusetter\.com$/, "ふせったー"], [/(^|\.)pixiv\.net$/, "pixiv"], [/(^|\.)(x|twitter)\.com$/, "X"], [/(^|\.)privatter\.net$/, "Privatter"],
  [/(^|\.)poipiku\.com$/, "ポイピク"], [/(^|\.)bsky\.app$/, "Bluesky"], [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"], [/(^|\.)booth\.pm$/, "BOOTH"]];
const siteOf = u => { try { const h = new URL(u).hostname.replace(/^www\./, ""); const m = SITES.find(x => x[0].test(h)); return m ? m[1] : h; } catch(e){ return ""; } };
async function addPost(p){
  if(useFs()){
    if(!myUid) throw new Error("noauth");
    await fbCtx.fs.addDoc(fbCtx.fs.collection(fbCtx.db, "posts"), { ...p, uid:myUid, deleted:false, createdAt:fbCtx.fs.serverTimestamp() });
  } else {
    posts.push({ id:"L" + Date.now() + Math.random().toString(36).slice(2, 6), ...p, uid:localUid, deleted:false, at:Date.now() });
    persistPosts(); drawBoard();
  }
}
async function editPost(id, patch){
  if(useFs()) await fbCtx.fs.updateDoc(fbCtx.fs.doc(fbCtx.db, "posts", id), { ...patch, editedAt:fbCtx.fs.serverTimestamp() });
  else { const x = posts.find(y => y.id === id); if(x){ Object.assign(x, patch, { editedAt:Date.now() }); persistPosts(); drawBoard(); } }
}
let bdEdit = null;
/* 編集をやめたら、編集中に新しく上げた画像はサーバーから消す */
function cancelEditImgs(){ if(!bdEdit) return; attUrls("e").filter(u => !(bdEdit.origImgs || []).includes(u)).forEach(deleteImage); att.e = []; }   // 編集中の下書き { id, reply, cat, title, url, text, hos }
/* ===== 画像の添付(カラフルボックスの roado-up に送る) =====
   firebase-config.js の UPLOAD_URL があり、DBに接続しているときだけ使える。
   画像はブラウザで縮小してから送り(位置情報もここで消える)、サーバーでもう一度作り直して保存される */
const UP_BASE = (() => { try { return typeof UPLOAD_URL === "string" && /^https:\/\/[^\s"'<>]+$/.test(UPLOAD_URL) ? UPLOAD_URL.replace(/\/?$/, "/") : ""; } catch(e){ return ""; } })();
const IMG_BASE = UP_BASE ? UP_BASE + "img/" : "";
const IMG_MAX = { post:4, reply:4, report:3 };
const canUpload = () => !!(UP_BASE && useFs() && fbAuth && fbAuth.auth.currentUser);
const isOurImg = u => typeof u === "string" && !!IMG_BASE && u.startsWith(IMG_BASE) && /^\d{6}\/[0-9a-f]{24}\.(webp|png)$/.test(u.slice(IMG_BASE.length));
const cleanImgs = (a, max) => Array.isArray(a) ? a.filter(isOurImg).slice(0, max) : [];
async function shrinkImage(file){
  if(!/^image\/(jpeg|png|gif|webp)$/.test(file.type)) throw new Error("画像ファイル(JPEG・PNG・GIF・WebP)を選んでください");
  if(file.size > 40 * 1024 * 1024) throw new Error("画像が大きすぎます");
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation:"from-image" }); }
  catch(e){ try { bmp = await createImageBitmap(file); } catch(e2){ throw new Error("画像を読み込めませんでした"); } }
  const s = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(bmp.width * s)); c.height = Math.max(1, Math.round(bmp.height * s));
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  if(bmp.close) bmp.close();
  const toBlob = (t, q) => new Promise(r => c.toBlob(r, t, q));
  let blob = await toBlob("image/webp", 0.9);                                   // 画像はバイナリのまま送る(文字列には変換しない)
  if(!blob || blob.type !== "image/webp") blob = await toBlob(/png|gif/.test(file.type) ? "image/png" : "image/jpeg", 0.9);
  if(!blob) throw new Error("画像を読み込めませんでした");
  if(blob.size > 10 * 1024 * 1024) throw new Error("画像が大きすぎます(1枚10MBまで)");
  return blob;
}
let lastUpAt = 0;                                              // サーバーは「3秒に1枚」まで。続けて送るときはここで待つ
async function uploadImage(file, kind){
  if(!canUpload()) throw new Error("今は画像を送れません(DBに接続しているときだけ使えます)");
  const blob = await shrinkImage(file);
  const wait = lastUpAt + 3200 - Date.now(); if(wait > 0) await new Promise(r => setTimeout(r, wait));
  lastUpAt = Date.now();
  const token = await fbAuth.auth.currentUser.getIdToken();
  const fd = new FormData();
  fd.append("file", blob, "image." + (blob.type.split("/")[1] || "img")); fd.append("kind", kind);
  let res, j = null;
  try { res = await fetch(UP_BASE + "upload.php", { method:"POST", headers:{ Authorization:"Bearer " + token }, body:fd }); }
  catch(e){ throw new Error("画像のサーバーにつながりませんでした"); }
  try { j = await res.json(); } catch(e){}
  if(!res.ok || !j || !j.ok) throw new Error((j && j.message) || "アップロードに失敗しました(" + res.status + ")");
  if(!isOurImg(j.url)) throw new Error("アップロード先の設定(UPLOAD_URL)を確認してください");
  return j.url;
}
async function deleteImage(url){
  if(!isOurImg(url) || !canUpload()) return;
  try {
    const token = await fbAuth.auth.currentUser.getIdToken(), fd = new FormData();
    fd.append("file", url.slice(IMG_BASE.length));
    await fetch(UP_BASE + "delete.php", { method:"POST", headers:{ Authorization:"Bearer " + token }, body:fd });
  } catch(e){}
}
/* 添付欄: 入力欄ごとに置き場(slot)を分けて持つ。new=新規投稿 / r:<ID>=返信 / e=編集中 / rp=不具合報告 */
const att = {};
const attList = slot => att[slot] || (att[slot] = []);
const attUrls = slot => attList(slot).filter(x => x.url).map(x => x.url);
const attBusy = slot => attList(slot).some(x => x.busy);
function attHtml(slot, max, kind){
  if(!UP_BASE) return "";
  const list = attList(slot), ok = canUpload();
  const items = list.map((x, i) => x.busy
    ? `<span class="att-i att-busy" title="アップロード中">送信中…</span>`
    : `<span class="att-i"><img src="${esc(x.url)}" alt="" loading="lazy"><button type="button" class="att-rm" data-attrm="${esc(slot)}" data-i="${i}" aria-label="この画像を外す">×</button></span>`).join("");
  const add = list.length < max
    ? `<label class="att-add${ok ? "" : " off"}" title="${ok ? `画像を添付(${max}枚まで)` : "DBに接続しているときだけ使えます"}">画像を添付<input type="file" accept="image/jpeg,image/png,image/gif,image/webp" multiple data-attin="${esc(slot)}" data-max="${max}" data-kind="${kind}"${ok ? "" : " disabled"}></label>` : "";
  return `<div class="att" data-att="${esc(slot)}" data-max="${max}" data-kind="${kind}">${items}${add}<span class="att-msg"></span></div>`;
}
function attRedraw(slot, msg){
  const el = document.querySelector(`.att[data-att="${CSS.escape(slot)}"]`); if(!el) return;
  el.outerHTML = attHtml(slot, +el.dataset.max, el.dataset.kind);
  if(msg){ const m = document.querySelector(`.att[data-att="${CSS.escape(slot)}"] .att-msg`); if(m){ m.textContent = msg; setTimeout(() => { if(m.isConnected) m.textContent = ""; }, 6000); } }
}
document.addEventListener("change", async e => {
  const inp = e.target; if(!inp.dataset || !inp.dataset.attin) return;
  const slot = inp.dataset.attin, max = +inp.dataset.max, kind = inp.dataset.kind;
  const files = [...inp.files].slice(0, Math.max(0, max - attList(slot).length));
  inp.value = "";
  let err = "";
  for(const f of files){                                       // 1枚ずつ順番に送る(サーバーの「3秒に1枚」に合わせて間をあける)
    const item = { busy:true }; attList(slot).push(item); attRedraw(slot);
    try { item.url = await uploadImage(f, kind); }
    catch(x){ err = x.message; attList(slot).splice(attList(slot).indexOf(item), 1); }
    item.busy = false; attRedraw(slot, err);
    if(err) break;
  }
});
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-attrm]"); if(!b) return;
  const slot = b.dataset.attrm, list = attList(slot), x = list[+b.dataset.i]; if(!x) return;
  list.splice(+b.dataset.i, 1);
  // 編集中に「元からあった画像」を外したときは、保存するまでサーバーから消さない
  if(!(slot === "e" && bdEdit && (bdEdit.origImgs || []).includes(x.url))) deleteImage(x.url);
  attRedraw(slot);
});
/* 立ち絵の差し替え(キャラの詳細の「画像を差し替え」): アップロードした画像のURLを characters/HO<番号> の img に保存する */
let ptBusy = false, ptMsg = "";
async function savePortrait(ho, img){                        // 保存できたことを確かめてから画面に反映する(ルール未設定などで弾かれたらエラーを出す)
  if(useFs()){
    try { await fbCtx.fs.setDoc(fbCtx.fs.doc(fbCtx.db, "characters", "HO" + ho), { img, updatedAt:fbCtx.fs.serverTimestamp() }, { merge:true }); }
    catch(e){ throw new Error("保存できませんでした(Firestoreのルールを確認してください)"); }
    setLive(ho, { img }, true);
  } else setLive(ho, { img });
}
function drawPortraitBtns(){
  const box = document.getElementById("m-pt"); if(!box || openHo === null) return;
  const ok = canUpload(), cur = liveOf(openHo).img;
  box.innerHTML = `<label class="btn m-ptbtn${ok && !ptBusy ? "" : " off"}" title="${ok ? "このキャラの立ち絵を差し替える(全員の画面に反映されます)" : "DBに接続しているときだけ使えます"}">${ptBusy ? "送信中…" : "画像を差し替え"}<input type="file" accept="image/jpeg,image/png,image/gif,image/webp" id="m-ptin"${ok && !ptBusy ? "" : " disabled"}></label>`
    + (cur && ok && !ptBusy ? `<button class="btn" id="m-ptreset" title="差し替えた画像をやめて、元の画像に戻す">元に戻す</button>` : "")
    + (ptMsg ? `<span class="m-ptmsg">${esc(ptMsg)}</span>` : "");
}
function ptNote(msg){ ptMsg = msg; drawPortraitBtns(); setTimeout(() => { if(ptMsg === msg){ ptMsg = ""; drawPortraitBtns(); } }, 6000); }
document.addEventListener("change", async e => {
  if(e.target.id !== "m-ptin") return;
  const f = e.target.files[0], ho = openHo; e.target.value = "";
  if(!f || ho === null || ptBusy) return;
  ptBusy = true; ptMsg = ""; drawPortraitBtns();
  try {
    const url = await uploadImage(f, "portrait");
    const old = liveOf(ho).img;
    try { await savePortrait(ho, url); } catch(x){ deleteImage(url); throw x; }   // 保存に失敗したら上げた画像も消す
    if(old) deleteImage(old);                                 // 自分で上げた古い画像なら消える(ほかの人の画像は残る)
    ptBusy = false; ptNote("差し替えました");
  } catch(x){ ptBusy = false; ptNote(x.message); }
});
function resetPortrait(){
  const ho = openHo; if(ho === null) return;
  const old = liveOf(ho).img; if(!old) return;
  savePortrait(ho, null).then(() => { deleteImage(old); ptNote("元の画像に戻しました"); }, x => ptNote(x.message));
}
/* 投稿などに付いた画像の表示と、押したときの拡大表示 */
function imgsHtml(list){
  const a = (list || []).filter(isOurImg); if(!a.length) return "";
  const one = a.length === 1;                                  // 1枚は元の比率(横長2:1〜縦長3:4の範囲で、はみ出す分だけ切る)。2〜4枚は並べて切る
  return `<div class="imgs n${a.length}">${a.map(u => `<button type="button" class="imgt" data-lb="${esc(u)}" aria-label="画像を拡大"><img src="${esc(u)}" alt="" loading="lazy" onload="imgAr(this)"></button>`).join("")}</div>`;
}
function imgAr(img){                                          // 縦長の画像は顔が切れにくいよう上寄せで切る(横長は中央)
  const r = img.naturalWidth / img.naturalHeight; if(!isFinite(r) || !r) return;
  img.classList.toggle("tall", r < 1);
  if(img.closest(".imgs.n1")) img.parentNode.style.setProperty("--ar", Math.max(0.75, Math.min(2, r)));
}
/* 拡大表示。同じ投稿に画像が複数あるときは ‹ › ボタン・←→キー・左右スワイプで切り替えられる */
let lbSet = { list:[], i:0 };
function openLightbox(u, list){
  let lb = document.getElementById("lb");
  if(!lb){ lb = document.createElement("div"); lb.id = "lb"; lb.className = "lb"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-label", "画像の拡大表示"); document.body.appendChild(lb); }
  lbSet = { list:list && list.length ? list : [u], i:0 }; lbSet.i = Math.max(0, lbSet.list.indexOf(u));
  const many = lbSet.list.length > 1;
  lb.innerHTML = `<img src="${esc(u)}" alt="" title="クリックで拡大"><button class="btn close" id="lb-close" aria-label="閉じる">✕</button>`
    + (many ? `<button class="lb-nav prev" data-lbnav="-1" aria-label="前の画像">‹</button><button class="lb-nav next" data-lbnav="1" aria-label="次の画像">›</button><div class="lb-count" aria-live="polite"></div>` : "");
  lb.hidden = false; document.documentElement.classList.add("modal-open");
  lbShow();
}
function lbShow(){
  const lb = document.getElementById("lb"), img = lb.querySelector("img"), { list, i } = lbSet;
  lb.classList.remove("zoom"); img.style.width = ""; img.title = "クリックで拡大";
  if(img.getAttribute("src") !== list[i]) img.src = list[i];
  const c = lb.querySelector(".lb-count"); if(c) c.textContent = `${i + 1} / ${list.length}`;
  [list[i - 1], list[i + 1]].forEach(u => { if(u){ const p = new Image(); p.src = u; } });   // 前後の画像を先に読んでおく
}
function lbGo(step){
  const n = lbSet.list.length; if(n < 2) return;
  lbSet.i = (lbSet.i + step + n) % n;                         // 端まで行ったら反対側に回る
  lbShow();
}
function closeLightbox(){
  const lb = document.getElementById("lb"); if(!lb || lb.hidden) return;
  lb.hidden = true; lb.classList.remove("zoom");
  if(!document.querySelector(".overlay.open")) document.documentElement.classList.remove("modal-open");
}
/* 画像そのものを押すと拡大 ⇔ 画面に合わせる。拡大中はドラッグ(スマホは指)で動かせる。画像の外・✕・Escで閉じる */
function toggleLbZoom(img, cx, cy){
  const lb = img.parentNode;
  if(lb.classList.contains("zoom")){ lb.classList.remove("zoom"); img.style.width = ""; img.title = "クリックで拡大"; return; }
  const r = img.getBoundingClientRect(), fx = (cx - r.left) / r.width, fy = (cy - r.top) / r.height;
  const w = Math.min(Math.max(img.naturalWidth, r.width * 2), r.width * 4);   // 元の大きさ(小さい画像は2倍)。極端に大きくはしない
  lb.classList.add("zoom"); img.style.width = w + "px"; img.title = "クリックで元の大きさに戻す";
  const h = w * img.naturalHeight / img.naturalWidth;
  lb.scrollLeft = img.offsetLeft + fx * w - cx; lb.scrollTop = img.offsetTop + fy * h - cy;   // 押した場所が指の下に来るように
}
let lbDrag = null;
document.addEventListener("pointerdown", e => {
  const lb = document.getElementById("lb"); if(!lb || lb.hidden || e.button) return;
  lbDrag = { x:e.clientX, y:e.clientY, sl:lb.scrollLeft, st:lb.scrollTop, moved:false, mouse:e.pointerType === "mouse" && lb.classList.contains("zoom") && e.target.tagName === "IMG" };
  if(lbDrag.mouse) e.preventDefault();
});
document.addEventListener("pointermove", e => {
  if(!lbDrag) return;
  const dx = e.clientX - lbDrag.x, dy = e.clientY - lbDrag.y;
  if(Math.abs(dx) + Math.abs(dy) > 6) lbDrag.moved = true;
  if(lbDrag.mouse){ const lb = document.getElementById("lb"); lb.scrollLeft = lbDrag.sl - dx; lb.scrollTop = lbDrag.st - dy; lb.classList.add("drag"); }
});
document.addEventListener("pointerup", e => {
  const lb = document.getElementById("lb"); if(lb) lb.classList.remove("drag");
  if(lb && !lb.hidden && lbDrag && !lbDrag.mouse && !lb.classList.contains("zoom")){   // 拡大していないときの左右スワイプで切り替え
    const dx = e.clientX - lbDrag.x, dy = e.clientY - lbDrag.y;
    if(Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) lbGo(dx < 0 ? 1 : -1);
  }
  setTimeout(() => { lbDrag = null; }, 0);
});
document.addEventListener("click", e => {
  const t = e.target; if(!t.closest) return;
  const th = t.closest("[data-lb]");
  if(th){ e.stopPropagation(); const g = th.closest(".imgs"); openLightbox(th.dataset.lb, g ? [...g.querySelectorAll("[data-lb]")].map(x => x.dataset.lb) : null); return; }
  const lb = t.closest("#lb"); if(!lb) return;
  const nv = t.closest("[data-lbnav]"); if(nv){ e.stopPropagation(); lbGo(+nv.dataset.lbnav); return; }
  if(lbDrag && lbDrag.moved) return;                         // ドラッグで動かしただけのときは何もしない
  if(t.tagName === "IMG") toggleLbZoom(t, e.clientX, e.clientY);
  else closeLightbox();
}, true);
document.addEventListener("keydown", e => {
  if(e.key === "Escape") closeLightbox();
  const lb = document.getElementById("lb");
  if(lb && !lb.hidden && (e.key === "ArrowLeft" || e.key === "ArrowRight") && !lb.classList.contains("zoom")){ e.preventDefault(); lbGo(e.key === "ArrowRight" ? 1 : -1); }
});

/* ===== リアクション =====
   保存先: reactions/<投稿ID>_<ユーザーID>_<絵文字の16進コード> = { post, e, uid, name, createdAt }
   1人が同じ投稿に同じ絵文字を付けられるのは1回だけ(IDが同じになるため)。外せるのは付けた本人だけ */
const RX_KEY = "roado-reactions-v1";
let reactions = [];
try { reactions = JSON.parse(localStorage.getItem(RX_KEY) || "[]"); } catch(e){}
const persistRx = () => { try { localStorage.setItem(RX_KEY, JSON.stringify(reactions)); } catch(e){} };
const emoHex = e => [...e].map(c => c.codePointAt(0).toString(16)).join("-");
const hexEmo = h => { try { return String.fromCodePoint(...h.split("-").map(x => parseInt(x, 16))); } catch(e){ return ""; } };
const rxId = (post, uid, e) => post + "_" + uid + "_" + e;
async function toggleReaction(post, e){
  const uid = curUid();
  if(!uid) throw new Error("noauth");
  const id = rxId(post, uid, e), mine = reactions.find(x => x.id === id);
  if(!mine){ const types = new Set(reactions.filter(x => x.post === post).map(x => x.e)); if(!types.has(e) && types.size >= 12) throw new Error("full"); }
  if(useFs()){
    const ref = fbCtx.fs.doc(fbCtx.db, "reactions", id);
    if(mine) await fbCtx.fs.deleteDoc(ref);
    else { pushRecent(e); await fbCtx.fs.setDoc(ref, { post, e, uid, name:getName().slice(0, 20), createdAt:fbCtx.fs.serverTimestamp() }); }
  } else {
    if(mine) reactions = reactions.filter(x => x.id !== id);
    else { pushRecent(e); reactions.push({ id, post, e, uid, name:getName().slice(0, 20), at:Date.now() }); }
    persistRx(); drawBoard();
  }
}
function rxHtml(p){
  const list = reactions.filter(x => x.post === p.id), groups = new Map();
  list.sort((a, b) => (a.at || 0) - (b.at || 0)).forEach(x => { if(!groups.has(x.e)) groups.set(x.e, []); groups.get(x.e).push(x); });
  const uid = curUid();
  const chips = [...groups].map(([e, xs]) => {
    const mine = xs.some(x => x.uid === uid);
    const who = xs.map(x => nameOf(x.uid, x.name)).join("、");
    return `<button class="rx${mine ? " mine" : ""}" data-rx="${esc(p.id)}" data-e="${esc(e)}" title="${esc(who)}" aria-pressed="${mine}"><span class="rx-e">${esc(hexEmo(e))}</span><b>${xs.length}</b></button>`;
  }).join("");
  return `<div class="rxs">${chips}<button class="rx rx-add" data-rxadd="${esc(p.id)}" title="リアクションを付ける" aria-label="リアクションを付ける">+</button></div>`;
}
/* 絵文字を選ぶ小窓(ページに1つだけ置き、押したボタンの近くに出す) */
let rxFor = null, rxTab = 1, rxNote = "", rxQ = "", rxAnchor = null;
const RX_MAX = 12;                                       // 1つの投稿に付けられる絵文字の種類の上限
const RX_RECENT_KEY = "roado-rx-recent";
const rxTypes = post => new Set(reactions.filter(x => x.post === post).map(x => x.e));
/* 絵文字の全一覧(js/emoji.js)は、小窓を初めて開いたときに読み込む */
let rxAll = null, rxLoading = null;
const kana = t => t.normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
function loadEmoji(){
  if(rxAll) return Promise.resolve(rxAll);
  if(rxLoading) return rxLoading;
  rxLoading = new Promise(res => {
    const sc = document.createElement("script"); sc.src = "js/emoji.js?v=20261221-11";
    sc.onload = () => {
      rxAll = (window.RX_ALL || []).map(g => ({ n:g.n, list:g.l.split("\n").map(line => { const i = line.indexOf("|"); return { e:line.slice(0, i), k:kana(line.slice(i + 1)) }; }) }));
      res(rxAll);
    };
    sc.onerror = () => { rxAll = []; res(rxAll); };
    document.head.appendChild(sc);
  });
  return rxLoading;
}
const rxRecent = () => { try { const a = JSON.parse(localStorage.getItem(RX_RECENT_KEY) || "[]"); return Array.isArray(a) ? a.filter(h => typeof h === "string") : []; } catch(e){ return []; } };
function pushRecent(h){ const a = [h, ...rxRecent().filter(x => x !== h)].slice(0, 32); try { localStorage.setItem(RX_RECENT_KEY, JSON.stringify(a)); } catch(e){} }
/* タブ: 0=最近使った 1=よく使う(content.js の RX_EMOJI) 2〜=全一覧のカテゴリ */
function rxTabs(){
  const fav = (RX_EMOJI || []).map(c => ({ n:c.n, list:c.e.trim().split(/\s+/).filter(Boolean).map(e => ({ e })) }));
  return [{ n:"最近", list:rxRecent().map(h => ({ e:hexEmo(h) })) }, ...fav, ...(rxAll || [])];
}
function rxGridHtml(){
  if(!rxFor) return "";
  const uid = curUid(), types = rxTypes(rxFor), full = types.size >= RX_MAX;
  const mine = new Set(reactions.filter(x => x.post === rxFor && x.uid === uid).map(x => x.e));
  let list;
  if(rxQ){
    if(!rxAll) return '<div class="rx-empty">読み込み中…</div>';
    const q = kana(rxQ), seen = new Set(); list = [];
    rxAll.forEach(g => g.list.forEach(x => { if(x.k.includes(q) && !seen.has(x.e)){ seen.add(x.e); list.push(x); } }));
    list = list.slice(0, 300);
  } else {
    const tabs = rxTabs(), t = tabs[rxTab] || tabs[1];
    if(rxTab >= tabs.length - (rxAll ? rxAll.length : 0) && !rxAll) return '<div class="rx-empty">読み込み中…</div>';
    list = t.list;
  }
  if(!list.length) return `<div class="rx-empty">${rxQ ? "見つかりませんでした" : rxTab === 0 ? "まだありません" : ""}</div>`;
  return list.map(x => {
    const h = emoHex(x.e), on = mine.has(h), off = full && !types.has(h);
    return `<button class="rx-pe${on ? " on" : ""}${off ? " off" : ""}" data-rxpick="${esc(h)}" aria-pressed="${on}" title="${off ? "この投稿の絵文字は12種類までです" : ""}">${esc(x.e)}</button>`;
  }).join("");
}
/* 小窓の中身を更新(検索欄は作り直さないので、入力中でも消えない) */
function refreshPicker(keepScroll = true){
  const pk = document.getElementById("rx-pick"); if(!pk || pk.hidden || !rxFor) return;
  const tabs = rxTabs();
  pk.querySelector(".rx-tabs").innerHTML = tabs.map((c, i) => `<button class="rx-tab${!rxQ && i === rxTab ? " on" : ""}" data-rxtab="${i}">${esc(c.n)}</button>`).join("");
  const g = pk.querySelector(".rx-grid"), sc = keepScroll ? g.scrollTop : 0;
  g.innerHTML = rxGridHtml(); g.scrollTop = sc;
  const types = rxTypes(rxFor);
  pk.querySelector(".rx-info span").textContent = rxNote || `${types.size}/${RX_MAX}種類`;
  placePicker();
}
function openPicker(btn, post){
  let pk = document.getElementById("rx-pick");
  if(!pk){
    pk = document.createElement("div"); pk.id = "rx-pick"; pk.className = "rx-pick"; pk.setAttribute("role", "dialog"); pk.setAttribute("aria-label", "リアクションを選ぶ");
    pk.innerHTML = `<input class="rx-q" id="rx-q" type="search" placeholder="絵文字を検索(例: キス、猫、ハート)" autocomplete="off" aria-label="絵文字を検索">
      <div class="rx-tabs"></div><div class="rx-grid"></div>
      <div class="rx-info"><span></span><button class="lnk" data-rxclose="1">閉じる</button></div>`;
    document.body.appendChild(pk);
  }
  if(rxFor !== post){ rxNote = ""; }
  rxFor = post; rxAnchor = btn; pk.hidden = false;
  refreshPicker(false);
  loadEmoji().then(() => refreshPicker());
}
/* 押したボタンの近くに置く(画面からはみ出さないように) */
function placePicker(){
  const pk = document.getElementById("rx-pick"), btn = rxAnchor && rxAnchor.isConnected ? rxAnchor : document.querySelector(`[data-rxadd="${CSS.escape(rxFor || "")}"]`);
  if(!pk || pk.hidden || !btn) return;
  const r = btn.getBoundingClientRect(), w = Math.min(340, innerWidth - 16);
  pk.style.width = w + "px";
  pk.style.left = Math.max(8, Math.min(r.left + scrollX, scrollX + innerWidth - w - 8)) + "px";
  const h = pk.offsetHeight, below = r.bottom + 6 + h <= innerHeight, above = r.top - 6 - h >= 0;
  let top = below ? r.bottom + 6 : above ? r.top - h - 6 : innerHeight - h - 8;   // 上にも下にも入らないときは画面の下端に合わせる
  top = Math.max(8, Math.min(top, innerHeight - h - 8));
  pk.style.top = (top + scrollY) + "px";
}
document.addEventListener("input", e => { if(e.target.id === "rx-q"){ rxQ = e.target.value.trim(); refreshPicker(false); } });
function closePicker(){ const pk = document.getElementById("rx-pick"); if(pk && !pk.hidden){ pk.hidden = true; const q = document.getElementById("rx-q"); if(q){ q.value = ""; } } rxFor = null; rxNote = ""; rxQ = ""; }
async function rxClick(post, e){
  try { await toggleReaction(post, e); }
  catch(err){
    const m = err.message === "full" ? "この投稿の絵文字は12種類までです" : err.message === "noauth" ? "リアクションの準備ができていません。少し待ってからもう一度試してください" : "リアクションに失敗しました";
    if(rxFor === post){ rxNote = m; refreshPicker(); setTimeout(() => { if(rxNote === m){ rxNote = ""; refreshPicker(); } }, 3000); }
    else alertBoard(m);
  }
}
function alertBoard(msg){
  const er = document.getElementById("bd-err"); if(!er) return;
  er.textContent = msg; er.hidden = false;
  setTimeout(() => { er.hidden = true; }, 5000);
}
document.addEventListener("click", e => {
  const t = e.target; if(!t.closest) return;
  const add = t.closest("[data-rxadd]");
  if(add){
    if(rxFor === add.dataset.rxadd && !document.getElementById("rx-pick").hidden){ closePicker(); return; }
    openPicker(add, add.dataset.rxadd); return;
  }
  const tab = t.closest("[data-rxtab]");
  if(tab){ rxTab = +tab.dataset.rxtab; rxQ = ""; const q = document.getElementById("rx-q"); if(q) q.value = ""; refreshPicker(false); return; }
  if(t.closest("[data-rxclose]")){ closePicker(); return; }
  const pe = t.closest("[data-rxpick]");
  if(pe){ if(rxFor) rxClick(rxFor, pe.dataset.rxpick); return; }      // 小窓は閉じずに続けて選べる
  const chip = t.closest("[data-rx]");
  if(chip){ rxClick(chip.dataset.rx, chip.dataset.e); return; }
  if(!t.closest("#rx-pick") && t.isConnected) closePicker();      // 作り直しで外れたボタンのクリックでは閉じない
});
document.addEventListener("keydown", e => { if(e.key === "Escape") closePicker(); });
window.addEventListener("resize", closePicker);

async function delPost(id){
  const blank = { deleted:true, title:"", text:"", url:"", imgs:[] };
  const old = (posts.find(y => y.id === id) || {}).imgs || [];
  if(useFs()) await fbCtx.fs.updateDoc(fbCtx.fs.doc(fbCtx.db, "posts", id), blank);
  else { const x = posts.find(y => y.id === id); if(x){ Object.assign(x, blank); persistPosts(); drawBoard(); } }
  old.forEach(deleteImage);                                       // 投稿を消したら画像もサーバーから消す
}
function postMeta(p){
  const mine = p.uid && p.uid === curUid() && !p.deleted;
  const ed = p.editedAt && !p.deleted ? ` <span class="bd-edited" title="${esc(fmtTime(p.editedAt))}に編集">(編集済み)</span>` : "";
  return `<span class="rp-meta">${esc(p.name || "名無し")} ・ ${fmtTime(p.at)}${ed}${mine && state.editId !== p.id ? `<button class="bd-del" data-bdedit="${esc(p.id)}">編集</button><button class="bd-del" data-bddel="${esc(p.id)}">削除</button>` : ""}</span>`;
}
/* 長い本文は折りたたむ(140文字超 または 6行超)。開いた投稿は再描画しても開いたまま */
const FOLD_CHARS = 140, FOLD_LINES = 6;
const bdOpen = new Set();
/* ===== タグ: 本文の「#〇〇」。押すとそのタグの投稿だけになる(URL は #board?tag=〇〇 で共有できる) =====
   # / ＃ のあとに続く、空白・句読点・括弧・# 以外の文字(30文字まで)。行頭か、空白・句読点・括弧のあとにあるものだけ */
const TAG_RE = /(^|[\s　、。,.!?！？「」『』()（）【】\[\]])[#＃]([^\s　#＃、。,.!?！？「」『』()（）【】\[\]<>"'&]{1,30})/g;
const tagKey = t => t.normalize("NFKC").toLowerCase();
const tagsOf = t => { const out = []; String(t || "").replace(TAG_RE, (m, pre, tg) => { out.push(tg); return m; }); return out; };
function tagText(t){                                           // 本文を表示用に: 文字は esc し、タグだけボタンにする
  let h = "", last = 0; const re = new RegExp(TAG_RE.source, "g"); let m;
  while((m = re.exec(t))){ const at = m.index + m[1].length; h += esc(t.slice(last, at)) + `<button type="button" class="bd-tag${tagKey(m[2]) === state.bdTag ? " on" : ""}" data-bdtag="${esc(m[2])}">#${esc(m[2])}</button>`; last = at + 1 + m[2].length; }
  return h + esc(t.slice(last));
}
function bodyHtml(p){
  const t = p.text || ""; if(!t) return "";
  const lines = t.split("\n"), long = t.length > FOLD_CHARS || lines.length > FOLD_LINES;
  const tags = tagsOf(t).filter((x, i, a) => a.findIndex(y => tagKey(y) === tagKey(x)) === i);
  if(!long) return `<p class="rp-text">${tagText(t)}</p>`;
  if(bdOpen.has(p.id)) return `<p class="rp-text">${tagText(t)}</p><button class="lnk bd-fold" data-bdfold="${esc(p.id)}">折りたたむ ▴</button>`;
  const short = lines.slice(0, FOLD_LINES).join("\n").slice(0, FOLD_CHARS).replace(/\s+$/, "");
  const shown = tagsOf(short).map(tagKey), rest = tags.filter(x => !shown.includes(tagKey(x)));   // 折りたたんで見えなくなったタグは下に並べる
  return `<p class="rp-text">${tagText(short)}…</p>${rest.length ? `<div class="bd-tags">${rest.map(x => `<button type="button" class="bd-tag${tagKey(x) === state.bdTag ? " on" : ""}" data-bdtag="${esc(x)}">#${esc(x)}</button>`).join("")}</div>` : ""}<button class="lnk bd-fold" data-bdfold="${esc(p.id)}">続きを読む ▾</button>`;
}
/* タグで絞り込む(同じタグをもう一度押すと解除) */
function setBdTag(t){
  state.bdTag = t ? tagKey(t) : "";
  if(state.page === "board") history.replaceState(null, "", location.pathname + location.search + "#board" + (state.bdTag ? "?tag=" + encodeURIComponent(state.bdTag) : ""));
  drawBoard();
  if(state.bdTag){ const l = document.getElementById("bd-list"); if(l) l.scrollIntoView({ block:"start", behavior:"smooth" }); }
}
document.addEventListener("click", e => {
  const t = e.target; if(!t.closest) return;
  const b = t.closest("[data-bdtag]"); if(b){ e.preventDefault(); setBdTag(tagKey(b.dataset.bdtag) === state.bdTag ? "" : b.dataset.bdtag); return; }
  if(t.closest("#bd-tagx")) setBdTag("");
});
function editFormHtml(p){
  const e = bdEdit;
  const act = `<div class="rp-act"><button class="btn rp-send" data-bdesave="${esc(p.id)}">保存する</button><button class="btn" data-bdecancel="1">やめる</button><span id="bd-emsg"></span></div>`;
  if(e.reply) return `<div class="bd-eform"><input data-bde="title" maxlength="80" placeholder="タイトル(任意)" autocomplete="off" value="${esc(e.title)}" class="bd-rurl"><input data-bde="url" type="url" maxlength="500" placeholder="URL(任意)" autocomplete="off" value="${esc(e.url)}" class="bd-rurl"><textarea data-bde="text" maxlength="1000" rows="3" placeholder="返信(URLだけでもOK)">${esc(e.text)}</textarea>${attHtml("e", IMG_MAX.reply, "reply")}<label class="bd-rspl"><input type="checkbox" data-bde="spoiler"${e.spoiler ? " checked" : ""}> ネタバレを含む</label>${act}</div>`;
  const cats = BD_CATS.map(c => `<option${e.cat === c ? " selected" : ""}>${esc(c)}</option>`).join("");
  const chips = [0, ...D.map(d => d.ho), BD_OTHER].map(n => {
    const d = D.find(x => x.ho === n), on = n === 0 ? !e.hos.length : e.hos.includes(n);
    return `<button type="button" class="chip bd-hoc" data-bdeho="${n}"${d ? ` style="--c:${esc(accent(d))}"` : ""} aria-pressed="${on}">${n === 0 ? "なし" : esc(hoLabel(n))}</button>`;
  }).join("");
  const p0 = posts.find(x => x.id === e.id) || {};
  return `<div class="bd-eform bd-eroot">
    <div class="rp-row">
      <label>種類<select data-bde="cat">${cats}</select></label>
      <label class="bd-spl"><span>&nbsp;</span><span><input type="checkbox" data-bde="spoiler"${e.spoiler ? " checked" : ""}> ネタバレを含む</span></label>
      <label>お名前<input value="${esc(p0.name || "")}" disabled title="名前は編集では変えられません"></label>
    </div>
    <div class="bd-hobox">
      <div class="bd-hohead"><span class="bd-lbl">関連するHO</span><span class="bd-hosel" id="bd-ehosel">${e.hos.length ? e.hos.map(hoTag).join("") : '<span class="bd-none">なし</span>'}</span><button type="button" class="btn bd-hotg" data-bdehotg="1" aria-expanded="${!!e.hoOpen}">${e.hoOpen ? "閉じる ▴" : "選ぶ ▾"}</button></div>
      <div class="bd-hogrid"${e.hoOpen ? "" : " hidden"}>${chips}</div>
    </div>
    <div class="rp-row bd-wide">
      <label>タイトル<input data-bde="title" maxlength="80" autocomplete="off" value="${esc(e.title)}"></label>
      <label>URL(任意)<input data-bde="url" type="url" maxlength="500" autocomplete="off" placeholder="https://" value="${esc(e.url)}"></label>
    </div>
    <textarea data-bde="text" class="bd-text" maxlength="1000" rows="3" placeholder="ひとこと・本文(任意)">${esc(e.text)}</textarea>
    ${attHtml("e", IMG_MAX.post, "board")}
    ${act}</div>`;
}
/* URLはタイトルと分けて、リンクのボタンとして出す(返信にも付けられる) */
function linkHtml(url){
  const u = safeUrl(url); if(!u) return "";
  let short = u.replace(/^https?:\/\/(www\.)?/, "");
  if(short.length > 48) short = short.slice(0, 46) + "…";
  return `<a class="bd-link" href="${esc(u)}" target="_blank" rel="noopener noreferrer"><b>${esc(siteOf(u))}</b><span>${esc(short)}</span><i>↗︎</i></a>`;
}
const bdShow = new Set();
const REP_SHOW = 0, bdRepOpen = new Set();   // 最初から見せておく返信の件数(0 = すべてしまう)。残りは「返信を表示」で開く   // ネタバレ投稿のうち「表示する」を押したもの
function threadHtml({ r, rs }){
  const open = state.replyTo === r.id, dr = bdDrafts[r.id] || {};
  const u = safeUrl(r.url);
  const spl = r.spoiler && !r.deleted ? `<span class="bd-splb">ネタバレ注意</span>` : "";
  if(r.spoiler && !r.deleted && !bdShow.has(r.id) && state.editId !== r.id){
    return `<article class="rp bd bd-hidden">
      <div class="rp-head"><span class="rp-cat">${esc(r.cat)}</span>${spl}${postMeta(r)}</div>
      <div class="bd-title">${esc(r.title)}</div>
      <button class="btn bd-reveal" data-bdshow="${esc(r.id)}">ネタバレを含む投稿です。押すと表示します${rs.length ? `(返信${rs.length}件)` : ""}</button>
    </article>`;
  }
  const head = r.deleted ? `<div class="bd-gone">この投稿は削除されました</div>` : state.editId === r.id ? `<div class="rp-head"><span class="bd-editing">✎ 編集中</span>${postMeta(r)}</div>${editFormHtml(r)}` : `
    <div class="rp-head"><span class="rp-cat">${esc(r.cat)}</span>${spl}${r.spoiler ? `<button class="lnk bd-rehide" data-bdhide="${esc(r.id)}">▴ 隠す</button>` : ""}${postMeta(r)}</div>
    <div class="bd-title">${esc(r.title)}</div>
    ${linkHtml(r.url)}
    ${(r.hos || []).length ? `<div class="bd-tags">${r.hos.map(hoTag).join("")}</div>` : ""}
    ${bodyHtml(r)}
    ${imgsHtml(r.imgs)}`;
  const many = rs.length > REP_SHOW && !bdRepOpen.has(r.id) && !state.bdQ && !rs.some(x => x.id === state.editId);
  const shown = many ? (REP_SHOW ? rs.slice(-REP_SHOW) : []) : rs;   // しまっているときは新しい方の REP_SHOW 件だけ
  const more = rs.length > REP_SHOW ? (many
    ? `<button class="lnk bd-more" data-bdmore="${esc(r.id)}">▾ ${REP_SHOW ? `古い返信をあと${rs.length - REP_SHOW}件表示` : "返信を表示"}</button>`
    : `<button class="lnk bd-more" data-bdmore="${esc(r.id)}">▴ ${REP_SHOW ? "古い返信をしまう" : "返信をしまう"}</button>`) : "";
  const repBody = x => {
    if(state.editId === x.id) return editFormHtml(x);
    const ttl = x.title ? `<div class="bd-rtitle">${esc(x.title)}</div>` : "";
    if(x.spoiler && !bdShow.has(x.id)) return ttl + `<button class="btn bd-reveal" data-bdshow="${esc(x.id)}">ネタバレを含む返信です。押すと表示します</button>`;
    return ttl + linkHtml(x.url) + bodyHtml(x) + imgsHtml(x.imgs);
  };
  const repTag = x => x.spoiler ? `<span class="bd-splb">ネタバレ注意</span>${bdShow.has(x.id) && state.editId !== x.id ? `<button class="lnk bd-rehide" data-bdhide="${esc(x.id)}">▴ 隠す</button>` : ""}` : "";
  const repRx = x => (state.editId === x.id || (x.spoiler && !bdShow.has(x.id))) ? "" : `<div class="bd-foot">${rxHtml(x)}</div>`;
  const reps = shown.map(x => `<div class="bd-rep"><div class="rp-head">${repTag(x)}${postMeta(x)}</div>${repBody(x)}${repRx(x)}</div>`).join("");
  const form = open ? `<div class="bd-rform">
      <input data-bdr="${esc(r.id)}" data-f="name" maxlength="20" placeholder="お名前(任意)" autocomplete="off" value="${esc(dr.name ?? getName())}">
      <input data-bdr="${esc(r.id)}" data-f="title" maxlength="80" placeholder="タイトル(任意・ネタバレを伏せたときも表示されます)" autocomplete="off" value="${esc(dr.title || "")}" class="bd-rurl">
      <input data-bdr="${esc(r.id)}" data-f="url" type="url" maxlength="500" placeholder="URL(任意)" autocomplete="off" value="${esc(dr.url || "")}" class="bd-rurl">
      <textarea data-bdr="${esc(r.id)}" data-f="text" maxlength="1000" rows="2" placeholder="返信を書く(URLや画像だけでもOK)">${esc(dr.text || "")}</textarea>
      ${attHtml("r:" + r.id, IMG_MAX.reply, "reply")}
      <label class="bd-rspl"><input type="checkbox" data-bdr="${esc(r.id)}" data-f="spoiler"${dr.spoiler ? " checked" : ""}> ネタバレを含む</label>
      <div class="rp-act"><button class="btn rp-send" data-bdsend="${esc(r.id)}">返信する</button><button class="btn" data-bdreply="">閉じる</button><span class="bd-rmsg" id="bd-rmsg"></span></div>
    </div>` : "";
  const foot = (r.deleted || state.editId === r.id) ? "" : `<div class="bd-foot">${rxHtml(r)}${open ? "" : `<button class="btn bd-rbtn" data-bdreply="${esc(r.id)}">返信する</button>`}</div>`;
  const repHead = rs.length ? `<div class="bd-rcount">返信 ${rs.length}件 ${more}</div>` : "";
  return `<article class="rp bd${state.editId === r.id ? " bd-isedit" : ""}">${head}${foot}${rs.length ? `<div class="bd-reps">${repHead}${reps}</div>` : ""}${form}</article>`;
}
function drawBoard(){
  const box = document.getElementById("bd-list"); if(!box) return;
  const ae = document.activeElement, fid = ae && ae.dataset && ae.dataset.bdr, fk = fid ? ae.dataset.f : null, fe = ae && ae.dataset && ae.dataset.bde;
  const sel = (fid || fe) && typeof ae.selectionStart === "number" ? [ae.selectionStart, ae.selectionEnd] : null;
  const kids = {};
  posts.filter(p => p.parent).forEach(p => { (kids[p.parent] = kids[p.parent] || []).push(p); });
  const all = posts.filter(p => !p.parent).map(r => {
    const rs = (kids[r.id] || []).filter(x => !x.deleted).sort((a, b) => a.at - b.at);
    return { r, rs, last:Math.max(r.at, ...rs.map(x => x.at)) };
  }).filter(t => !(t.r.deleted && !t.rs.length));
  const hf = state.bdHo, hoOk = t => hf === "all" || (hf === "0" ? !(t.r.hos || []).length : (t.r.hos || []).includes(+hf));
  const q = state.bdQ;
  const hay = p => [p.title, p.text, p.url, p.name, p.cat, ...(p.hos || []).map(hoLabel)].join(" ").normalize("NFKC").toLowerCase();
  const qOk = t => !q || hay(t.r).includes(q) || t.rs.some(x => hay(x).includes(q));   // 返信の中身も検索対象
  const tg = state.bdTag, hasTg = p => !p.deleted && tagsOf(p.text).some(x => tagKey(x) === tg);
  const tagOk = t => !tg || hasTg(t.r) || t.rs.some(hasTg);                // 返信に付いたタグでも出す
  const byHo = all.filter(t => hoOk(t) && qOk(t) && tagOk(t));
  /* よく使われているタグ(多い順に12個)と、いま絞り込んでいるタグ */
  const tc = new Map();
  posts.filter(p => !p.deleted).forEach(p => new Set(tagsOf(p.text).map(x => { const k = tagKey(x); if(!tc.has(k)) tc.set(k, { t:x, n:0 }); return k; })).forEach(k => tc.get(k).n++));
  const tb = document.getElementById("bd-tagbar");
  if(tb){
    const top = [...tc.entries()].sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0], "ja")).slice(0, 12);
    tb.innerHTML = (tg ? `<span class="bd-tagnow">タグ <b>#${esc((tc.get(tg) || { t:tg }).t)}</b> の投稿だけ表示中 <button type="button" class="lnk" id="bd-tagx">解除</button></span>` : "")
      + (top.length ? `<span class="bd-taglist"><span class="bd-lbl">タグ</span>${top.map(([k, v]) => `<button type="button" class="bd-tag${k === tg ? " on" : ""}" data-bdtag="${esc(v.t)}">#${esc(v.t)}<small>${v.n}</small></button>`).join("")}</span>` : "");
    tb.hidden = !tg && !top.length;
  }
  document.querySelectorAll("[data-bdcat]").forEach(b => {
    const c = b.dataset.bdcat, n = c === "all" ? byHo.length : byHo.filter(t => t.r.cat === c).length;
    b.setAttribute("aria-pressed", String(state.bdCat === c)); b.querySelector("b").textContent = n;
  });
  const th = byHo.filter(t => state.bdCat === "all" || t.r.cat === state.bdCat).sort((a, b) => b.last - a.last);
  box.innerHTML = th.length ? th.map(threadHtml).join("") : `<div class="rp-empty">${all.length ? "条件に合う投稿はありません" : "まだ投稿はありません"}</div>`;
  refreshPicker();                                        // 小窓が開いていれば、付いた・外れた状態を反映
  if(typeof saveUi === "function") saveUi();
  if(fid || fe){ const el = fid ? box.querySelector(`[data-bdr="${CSS.escape(fid)}"][data-f="${fk}"]`) : box.querySelector(`[data-bde="${fe}"]`); if(el){ el.focus(); if(sel) try { el.setSelectionRange(sel[0], sel[1]); } catch(e){} } }
  const er = document.getElementById("bd-err");
  if(er){
    er.hidden = !(bdError || (useFs() && authError));
    er.textContent = authError ? "投稿の準備に失敗しました(Firebaseで匿名認証が有効になっているか確認してください)。" : "掲示板の読み込みに失敗しました(Firestoreのルールに posts が入っているか確認してください)。";
  }
}
function boardHtml(){
  const hoChips = [0, ...D.map(d => d.ho), BD_OTHER].map(n => {
    const d = D.find(x => x.ho === n);
    return `<button type="button" class="chip bd-hoc" data-bdho="${n}"${d ? ` style="--c:${esc(accent(d))}"` : ""} aria-pressed="false">${n === 0 ? "なし" : esc(hoLabel(n))}</button>`;
  }).join("");
  const hof = `<option value="all">すべて</option><option value="0">なし</option>` + D.map(d => `<option value="${d.ho}"${state.bdHo === String(d.ho) ? " selected" : ""}>HO${d.ho} ${esc(d.pc)}</option>`).join("") + `<option value="${BD_OTHER}">その他</option>`;
  const cats = BD_CATS.map(c => `<option>${esc(c)}</option>`).join("");
  const chips = ["all", ...BD_CATS].map(c => `<button class="chip" data-bdcat="${esc(c)}" aria-pressed="${state.bdCat === c}">${c === "all" ? "すべて" : esc(c)} <b>0</b></button>`).join("");
  return `<div class="hcard rp-form">
    <div class="bd-top">
      <div>
        <h2>掲示板 <button class="lq bd-help" data-info="board" aria-label="掲示板の使い方" title="掲示板の使い方">?</button></h2>
        <p class="hdesc">ふせったーや二次創作のURLを共有したり、ひとこと残したりする場所です。</p>
      </div>
      <button class="btn rp-send bd-ftg" id="bd-ftg" aria-expanded="${state.bdForm}" aria-controls="bd-formbody">${state.bdForm ? "閉じる ▴" : "＋ 投稿する"}</button>
    </div>
    <div id="bd-formbody" class="bd-formbody"${state.bdForm ? "" : " hidden"}>
    <div class="rp-row">
      <label>種類<select id="bd-cat">${cats}</select></label>
      <label class="bd-spl"><span>&nbsp;</span><span><input type="checkbox" id="bd-spoiler"> ネタバレを含む</span></label>
      <label>お名前(任意)<input id="bd-name" maxlength="20" value="${esc(getName())}" autocomplete="off"></label>
    </div>
    <div class="bd-hobox">
      <div class="bd-hohead"><span class="bd-lbl">関連するHO</span><span id="bd-hosel" class="bd-hosel"></span><button type="button" class="btn bd-hotg" id="bd-hotg" aria-expanded="false" aria-controls="bd-hogrid">選ぶ ▾</button></div>
      <div class="bd-hogrid" id="bd-hogrid" hidden>${hoChips}</div>
    </div>
    <div class="rp-row bd-wide">
      <label>タイトル<input id="bd-title" maxlength="80" autocomplete="off" placeholder="例: 後日談の小話"></label>
      <label>URL(任意)<input id="bd-url" type="url" maxlength="500" autocomplete="off" placeholder="https://"></label>
    </div>
    <textarea id="bd-text" class="bd-text" maxlength="1000" rows="3" placeholder="ひとこと・本文(任意)。「#タグ」と書くとタグになります"></textarea>
    ${attHtml("new", IMG_MAX.post, "board")}
    <div class="rp-act"><button class="btn rp-send" id="bd-send">投稿</button><span id="bd-msg" role="status"></span>${liveStatusHtml()}</div>
    </div>
    <div class="rp-err" id="bd-err" hidden></div>
  </div>
  <div class="hcard rp-list"><div class="bd-filter">${chips}<input id="bd-q" class="bd-q" type="search" placeholder="掲示板を検索" aria-label="掲示板を検索" value="${esc(state.bdQRaw || "")}" autocomplete="off"><label class="bd-hof">関連HO<select id="bd-hof">${hof}</select></label></div><div class="bd-tagbar" id="bd-tagbar" hidden></div><div id="bd-list"></div></div>`;
}
function syncHoSel(){
  const sel = state.bdHos;
  document.querySelectorAll("[data-bdho]").forEach(b => { const n = +b.dataset.bdho; b.setAttribute("aria-pressed", String(n === 0 ? !sel.length : sel.includes(n))); });
  const el = document.getElementById("bd-hosel");
  if(el) el.innerHTML = sel.length ? sel.map(hoTag).join("") : '<span class="bd-none">なし</span>';
}
let bdQTimer;
document.addEventListener("input", e => {
  if(e.target.id !== "bd-q") return;
  state.bdQRaw = e.target.value;
  clearTimeout(bdQTimer);
  bdQTimer = setTimeout(() => { state.bdQ = state.bdQRaw.trim().normalize("NFKC").toLowerCase(); drawBoard(); }, 150);
});
document.addEventListener("change", e => { if(e.target.id === "bd-hof"){ state.bdHo = e.target.value; drawBoard(); } });
document.addEventListener("input", e => { const el = e.target; if(bdEdit && el.dataset && el.dataset.bde) bdEdit[el.dataset.bde] = el.value; });
document.addEventListener("change", e => { const el = e.target; if(bdEdit && el.dataset && el.dataset.bde) bdEdit[el.dataset.bde] = el.type === "checkbox" ? el.checked : el.value; });
document.addEventListener("input", e => {
  const el = e.target; if(!el.dataset || !el.dataset.bdr) return;
  (bdDrafts[el.dataset.bdr] = bdDrafts[el.dataset.bdr] || {})[el.dataset.f] = el.type === "checkbox" ? el.checked : el.value;
});
document.addEventListener("click", async e => {
  const t = e.target; if(!t.closest) return;
  const say = (id, m, bad) => { const el = document.getElementById(id); if(el){ el.textContent = m; el.className = bad ? "bad" : "ok"; } };
  const eb = t.closest("[data-bdedit]");
  if(eb){
    const p = posts.find(x => x.id === eb.dataset.bdedit); if(!p) return;
    if(bdEdit) cancelEditImgs();
    bdEdit = { id:p.id, reply:!!p.parent, cat:p.cat, title:p.title, url:p.url, text:p.text, hos:[...(p.hos || [])], spoiler:!!p.spoiler, origImgs:[...(p.imgs || [])] };
    att.e = (p.imgs || []).map(url => ({ url }));
    state.editId = p.id; drawBoard();
    const f = document.querySelector(p.parent ? '[data-bde="text"]' : '[data-bde="title"]'); if(f) f.focus();
    return;
  }
  if(t.closest("[data-bdecancel]")){ cancelEditImgs(); bdEdit = null; state.editId = null; drawBoard(); return; }
  if(t.closest("[data-bdehotg]") && bdEdit){
    bdEdit.hoOpen = !bdEdit.hoOpen;
    const b = t.closest("[data-bdehotg]"), g = b.closest(".bd-hobox").querySelector(".bd-hogrid");
    g.hidden = !bdEdit.hoOpen; b.setAttribute("aria-expanded", String(bdEdit.hoOpen)); b.textContent = bdEdit.hoOpen ? "閉じる ▴" : "選ぶ ▾";
    return;
  }
  const eh = t.closest("[data-bdeho]");
  if(eh && bdEdit){
    const n = +eh.dataset.bdeho;
    bdEdit.hos = n === 0 ? [] : bdEdit.hos.includes(n) ? bdEdit.hos.filter(x => x !== n) : [...bdEdit.hos, n].sort((a, b) => a - b);
    document.querySelectorAll("[data-bdeho]").forEach(b => { const k = +b.dataset.bdeho; b.setAttribute("aria-pressed", String(k === 0 ? !bdEdit.hos.length : bdEdit.hos.includes(k))); });
    const tg = document.getElementById("bd-ehosel"); if(tg) tg.innerHTML = bdEdit.hos.length ? bdEdit.hos.map(hoTag).join("") : '<span class="bd-none">なし</span>';
    return;
  }
  const es = t.closest("[data-bdesave]");
  if(es && bdEdit){
    const ed = bdEdit, text = (ed.text || "").trim();
    let patch;
    if(ed.reply){
      const rawUrl = (ed.url || "").trim(), url = rawUrl ? safeUrl(rawUrl) : "";
      if(rawUrl && !url){ say("bd-emsg", "URLは https:// から始まる形で入れてください", true); return; }
      if(!text && !url && !attUrls("e").length){ say("bd-emsg", "返信・URL・画像のどれかを入れてください", true); return; }
      patch = { title:(ed.title || "").trim().slice(0, 80), text:text.slice(0, 1000), url, spoiler:!!ed.spoiler, imgs:attUrls("e") };
    } else {
      const title = (ed.title || "").trim(), rawUrl = (ed.url || "").trim(), url = rawUrl ? safeUrl(rawUrl) : "";
      if(!title){ say("bd-emsg", "タイトルを入力してください", true); return; }
      if(rawUrl && !url){ say("bd-emsg", "URLは https:// から始まる形で入れてください", true); return; }
      patch = { cat:ed.cat, title:title.slice(0, 80), url, text:text.slice(0, 1000), hos:[...ed.hos], spoiler:!!ed.spoiler, imgs:attUrls("e") };
    }
    if(attBusy("e")){ say("bd-emsg", "画像のアップロードが終わるまでお待ちください", true); return; }
    es.disabled = true;
    try {
      await editPost(ed.id, patch);
      (ed.origImgs || []).filter(u => !patch.imgs.includes(u)).forEach(deleteImage);   // 外した画像は保存後にサーバーから消す
      att.e = []; bdEdit = null; state.editId = null; drawBoard();
    }
    catch(err){ es.disabled = false; say("bd-emsg", "保存に失敗しました", true); }
    return;
  }
  const mo = t.closest("[data-bdmore]");
  if(mo){ const id = mo.dataset.bdmore; if(bdRepOpen.has(id)) bdRepOpen.delete(id); else bdRepOpen.add(id); drawBoard(); return; }
  const hd = t.closest("[data-bdhide]");
  if(hd){ bdShow.delete(hd.dataset.bdhide); drawBoard(); return; }
  const sh = t.closest("[data-bdshow]");
  if(sh){ bdShow.add(sh.dataset.bdshow); drawBoard(); return; }
  const fd = t.closest("[data-bdfold]");
  if(fd){ const id = fd.dataset.bdfold; if(bdOpen.has(id)) bdOpen.delete(id); else bdOpen.add(id); drawBoard(); return; }
  const cat = t.closest("[data-bdcat]");
  if(cat){ state.bdCat = cat.dataset.bdcat; drawBoard(); return; }
  if(t.closest("#bd-ftg")){
    state.bdForm = !state.bdForm;
    const f = document.getElementById("bd-formbody"), b = t.closest("#bd-ftg");
    f.hidden = !state.bdForm; b.setAttribute("aria-expanded", String(state.bdForm)); b.textContent = state.bdForm ? "閉じる ▴" : "＋ 投稿する";
    if(state.bdForm) document.getElementById("bd-title").focus();
    return;
  }
  if(t.closest("#bd-hotg")){
    const g = document.getElementById("bd-hogrid"), b = t.closest("#bd-hotg"), open = g.hidden;
    g.hidden = !open; b.setAttribute("aria-expanded", String(open)); b.textContent = open ? "閉じる ▴" : "選ぶ ▾";
    return;
  }
  const hc = t.closest("[data-bdho]");
  if(hc){
    const n = +hc.dataset.bdho;
    if(n === 0) state.bdHos = [];                                            // 「なし」は他の選択をすべて外す
    else state.bdHos = state.bdHos.includes(n) ? state.bdHos.filter(x => x !== n) : [...state.bdHos, n].sort((a, b) => a - b);
    syncHoSel(); return;
  }
  if(t.closest(".bd-req")){ e.preventDefault(); if(typeof closeInfo === "function") closeInfo(); state.rpCat = "掲示板の削除依頼"; state.rpHo = 0; setPage("reports"); return; }
  const rb = t.closest("[data-bdreply]");
  if(rb){
    state.replyTo = rb.dataset.bdreply || null; drawBoard();
    if(state.replyTo){ const ta = document.querySelector(`textarea[data-bdr="${CSS.escape(state.replyTo)}"]`); if(ta) ta.focus(); }
    return;
  }
  if(t.closest("#bd-send")){
    const btn = t.closest("#bd-send"), v = id => document.getElementById(id).value.trim();
    const title = v("bd-title"), rawUrl = v("bd-url"), url = rawUrl ? safeUrl(rawUrl) : "";
    if(!title){ say("bd-msg", "タイトルを入力してください", true); return; }
    if(rawUrl && !url){ say("bd-msg", "URLは https:// から始まる形で入れてください", true); return; }
    if(attBusy("new")){ say("bd-msg", "画像のアップロードが終わるまでお待ちください", true); return; }
    const name = v("bd-name").slice(0, 20);
    btn.disabled = true;
    try {
      await addPost({ parent:null, cat:v("bd-cat"), title:title.slice(0, 80), url, text:v("bd-text").slice(0, 1000), name, hos:[...state.bdHos], spoiler:document.getElementById("bd-spoiler").checked, imgs:attUrls("new") });
      setName(name);
      state.bdHos = []; syncHoSel();
      ["bd-title", "bd-url", "bd-text"].forEach(id => { document.getElementById(id).value = ""; });
      att.new = []; attRedraw("new");
      document.getElementById("bd-spoiler").checked = false;
      say("bd-msg", "投稿しました", false);
    } catch(err){ say("bd-msg", "投稿に失敗しました。時間をおいてもう一度試してください", true); }
    btn.disabled = false;
    setTimeout(() => say("bd-msg", "", false), 5000);
    return;
  }
  const sd = t.closest("[data-bdsend]");
  if(sd){
    const id = sd.dataset.bdsend, dr = bdDrafts[id] || {};
    const text = (dr.text || "").trim(), name = (dr.name ?? getName()).trim().slice(0, 20);
    const rawUrl = (dr.url || "").trim(), url = rawUrl ? safeUrl(rawUrl) : "";
    if(rawUrl && !url){ say("bd-rmsg", "URLは https:// から始まる形で入れてください", true); return; }
    const rimgs = attUrls("r:" + id);
    if(attBusy("r:" + id)){ say("bd-rmsg", "画像のアップロードが終わるまでお待ちください", true); return; }
    if(!text && !url && !rimgs.length){ say("bd-rmsg", "返信・URL・画像のどれかを入れてください", true); return; }
    sd.disabled = true;
    try {
      await addPost({ parent:id, cat:"", title:(dr.title || "").trim().slice(0, 80), url, text:text.slice(0, 1000), name, hos:[], spoiler:!!dr.spoiler, imgs:rimgs });
      setName(name); delete bdDrafts[id]; att["r:" + id] = []; state.replyTo = null; bdRepOpen.add(id); drawBoard();
    } catch(err){ sd.disabled = false; say("bd-rmsg", "送信に失敗しました", true); }
    return;
  }
  const dl = t.closest("[data-bddel]");
  if(dl){
    if(!dl.dataset.armed){
      dl.dataset.armed = "1"; dl.textContent = "本当に削除"; dl.classList.add("armed");
      setTimeout(() => { if(dl.isConnected){ delete dl.dataset.armed; dl.textContent = "削除"; dl.classList.remove("armed"); } }, 4000);
      return;
    }
    dl.disabled = true;
    try { await delPost(dl.dataset.bddel); } catch(err){ dl.disabled = false; dl.textContent = "失敗(もう一度)"; delete dl.dataset.armed; }
  }
});

/* ===== Googleログイン(任意) =====
   匿名のままでも使える。ログインすると、匿名アカウントを「同じIDのまま」Googleにつなぐので、それまでの投稿も自分のものとして残る */
let loginMsg = "";
function drawLogin(){
  const el = document.getElementById("login"); if(!el) return;
  el.hidden = !(useFs() && fbAuth);
  if(el.hidden) return;
  const help = `<button class="lq" id="lhelp-open" aria-label="ログインについて" title="ログインについて">?</button>`;
  el.innerHTML = myUser
    ? `<span class="lme" title="${esc(myUser.email)}">Googleでログイン中</span><button class="lnk" id="logout">ログアウト</button>${help}`
    : `<button class="newsbtn" id="glogin">Googleでログイン</button>${help}`;
  if(loginMsg) el.insertAdjacentHTML("beforeend", `<span class="lerr">${esc(loginMsg)}</span>`);
}
/* 右上の「名前」ボタンと、名前を変える小窓 */
function drawNameBtn(){
  let b = document.getElementById("namebtn");
  if(!b){
    const box = document.querySelector(".hbtns"); if(!box) return;
    b = document.createElement("button"); b.id = "namebtn"; b.className = "newsbtn namebtn"; b.setAttribute("aria-haspopup", "dialog");
    box.insertBefore(b, document.getElementById("newsbtn"));
  }
  const n = getName();
  b.innerHTML = `<span class="nb-l">名前</span><span class="nb-n">${n ? esc(n) : "未設定"}</span>`;
  b.title = "掲示板・リアクション・不具合報告で使う名前を設定";
}
function openNamePop(){
  let pop = document.getElementById("namepop");
  if(!pop){
    pop = document.createElement("div"); pop.id = "namepop"; pop.className = "namepop"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "名前の設定");
    document.querySelector(".hright").appendChild(pop);
  }
  const logged = useFs() && myUser;
  pop.innerHTML = `<label class="np-l">表示する名前<input id="np-in" maxlength="20" autocomplete="off" value="${esc(getName())}" placeholder="例: キャラA"></label>
    <p class="np-note">掲示板の投稿・返信、リアクション、不具合報告の名前に使います(20文字まで)。${logged ? "Googleでログイン中なので、ほかの端末でも同じ名前になります。" : useFs() ? "Googleでログインすると、ほかの端末でも同じ名前になります。" : ""}Googleアカウントの名前は使いません。</p>
    <div class="np-act"><button class="btn rp-send" id="np-save">保存</button><button class="btn" id="np-cancel">やめる</button></div>
    ${useFs() && fbAuth ? `<div class="np-login">${logged ? `<span title="${esc(myUser.email)}">Googleでログイン中</span><button class="lnk" id="np-logout">ログアウト</button>` : `<button class="btn" id="np-glogin">Googleでログイン</button>`}<button class="lq" id="np-help" aria-label="ログインについて">?</button></div>` : ""}`;   /* ログインの操作(スマホでは上の欄からここへ移す) */
  pop.hidden = false;
  const i = document.getElementById("np-in"); i.focus(); i.select();
}
const closeNamePop = () => { const p = document.getElementById("namepop"); if(p) p.hidden = true; };
function saveNamePop(){
  const n = document.getElementById("np-in").value;
  setName(n); closeNamePop(); drawBoard();
  ["bd-name", "rp-name"].forEach(id => { const f = document.getElementById(id); if(f && !f.disabled) f.value = getName(); });
}
document.addEventListener("click", e => {
  const t = e.target; if(!t.closest) return;
  if(t.closest("#namebtn")){ const p = document.getElementById("namepop"); if(p && !p.hidden) closeNamePop(); else openNamePop(); return; }
  if(t.closest("#np-save")){ saveNamePop(); return; }
  if(t.closest("#np-cancel")){ closeNamePop(); return; }
  if(t.closest("#np-glogin")){ closeNamePop(); googleLogin(); return; }
  if(t.closest("#np-logout")){ closeNamePop(); fbAuth.au.signOut(fbAuth.auth); return; }
  if(t.closest("#np-help")){ closeNamePop(); toggleHelp(true); return; }
  if(!t.closest("#namepop") && t.isConnected) closeNamePop();
});
document.addEventListener("keydown", e => {
  if(e.target && e.target.id === "np-in" && e.key === "Enter"){ e.preventDefault(); saveNamePop(); }
  if(e.key === "Escape") closeNamePop();
});

async function googleLogin(){
  const { au, auth } = fbAuth, provider = new au.GoogleAuthProvider();
  loginMsg = "";
  try {
    if(auth.currentUser && auth.currentUser.isAnonymous){
      try { await au.linkWithPopup(auth.currentUser, provider); }          // 匿名 → 同じIDのままGoogleに
      catch(err){
        if(err.code === "auth/credential-already-in-use"){                 // そのGoogleアカウントは別の端末で使用済み → そちらのIDで入る
          const cred = au.GoogleAuthProvider.credentialFromError(err);
          if(!cred) throw err;
          await au.signInWithCredential(auth, cred);
        } else throw err;
      }
      await auth.currentUser.reload();
      const u = auth.currentUser, pd = u.providerData && u.providerData[0];
      myUid = u.uid; myUser = { email:u.email || (pd && pd.email) || "", name:u.displayName || (pd && pd.displayName) || "" };
    } else {
      await au.signInWithPopup(auth, provider);
    }
  } catch(err){
    if(err.code === "auth/popup-closed-by-user" || err.code === "auth/cancelled-popup-request") return;
    loginMsg = { "auth/popup-blocked":"ポップアップがブロックされました。ブラウザで許可してください", "auth/unauthorized-domain":"このサイトがFirebaseに登録されていません", "auth/operation-not-allowed":"Googleログインが有効になっていません" }[err.code] || "ログインに失敗しました";
  }
  drawLogin(); drawBoard(); drawReports();
}
function toggleHelp(show){
  const h = document.getElementById("lhelp"); h.hidden = !show;
  if(show) document.getElementById("lhelp-close").focus();
}
document.addEventListener("click", e => {
  const t = e.target; if(!t.closest) return;
  if(t.closest("#glogin")){ googleLogin(); return; }
  if(t.closest("#logout")){ fbAuth.au.signOut(fbAuth.auth); return; }
  if(t.closest("#lhelp-open")){ toggleHelp(document.getElementById("lhelp").hidden); return; }
  if(t.closest("#lhelp-close") || (!t.closest("#lhelp") && !t.closest("#np-help") && !document.getElementById("lhelp").hidden)) toggleHelp(false);
});
document.addEventListener("keydown", e => { if(e.key === "Escape" && !document.getElementById("lhelp").hidden) toggleHelp(false); });

const extLink = (label, url) => { const u = safeUrl(url); return u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>` : esc(label); };
const contactHtml = () => {
  const u = safeUrl(SITE.contactUrl);
  const ext = u ? `、または <a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(SITE.contactLabel || u)}</a>` : "";
  return `本サイトの<a href="#reports" data-infogo="reports">不具合報告</a>ページ${ext}`;
};
function openInfo(key){
  const f = DOCS[key]; if(!f) return;
  document.getElementById("info-body").innerHTML = f() + '<div style="height:22px"></div>';
  document.getElementById("info-ov").classList.add("open");
  document.documentElement.classList.add("modal-open");
  document.getElementById("info-body").scrollTop = 0;
  document.getElementById("info-close").focus();
}
function closeInfo(){
  memoAt = null;
  document.getElementById("info-ov").classList.remove("open");
  if(!document.getElementById("overlay").classList.contains("open") && !document.getElementById("news-ov").classList.contains("open")) document.documentElement.classList.remove("modal-open");
}
function drawFooter(){
  document.getElementById("sitefoot").innerHTML = `
    <nav class="flinks" aria-label="サイト情報">
      <button class="lnk" data-info="terms">利用規約</button><span>|</span>
      <button class="lnk" data-info="privacy">プライバシーポリシー</button><span>|</span>
      <button class="lnk" data-info="credits">権利表記</button>
    </nav>
    <p class="fcoc">${esc(COC_NOTE)}</p>
    <p class="fcopy">© ${SITE.since} ${esc(SITE.name)} ${esc(SITE.team)} ・ 運営: ${extLink(SITE.owner, SITE.ownerUrl)} ・ 更新: ${esc(SITE.updated.replace(/-/g, "/"))}</p>`;
}
document.addEventListener("click", e => {
  const t = e.target; if(!t.closest) return;
  const b = t.closest("[data-info]");
  if(b){ openInfo(b.dataset.info); return; }
  const g = t.closest("[data-infogo]");
  if(g){ e.preventDefault(); closeInfo(); setPage(g.dataset.infogo); window.scrollTo(0, 0); return; }
});
document.getElementById("info-ov").addEventListener("click", e => { if(e.target.id === "info-ov" || e.target.id === "info-close") closeInfo(); });
document.addEventListener("keydown", e => { if(e.key === "Escape" && document.getElementById("info-ov").classList.contains("open")) closeInfo(); });

const NEWS_KEY = "roado-news-seen";
const newsSeen = () => { try { return parseInt(localStorage.getItem(NEWS_KEY) || "0", 10) || 0; } catch(e){ return 0; } };
function drawNewsBadge(){
  const n = NEWS.filter(x => x.id > newsSeen()).length, b = document.getElementById("nbadge");
  if(b){ b.textContent = n; b.hidden = !n; }
}
function openNews(){
  const seen = newsSeen();
  document.getElementById("news-list").innerHTML = NEWS.length ? NEWS.map(x => `<div class="nw${x.id > seen ? " new" : ""}">
      <div class="nw-head"><span class="nw-d">${esc(x.d.replace(/-/g, "/"))}</span><span class="nw-k ${x.k === "更新" ? "up" : "info"}">${esc(x.k)}</span>${x.id > seen ? '<span class="nw-new">NEW</span>' : ""}</div>
      <p>${esc(x.t)}</p></div>`).join("") : '<div class="rp-empty">お知らせはありません</div>';
  document.getElementById("news-ov").classList.add("open");
  document.documentElement.classList.add("modal-open");
  try { localStorage.setItem(NEWS_KEY, String(Math.max(0, ...NEWS.map(x => x.id)))); } catch(e){}
  drawNewsBadge();
  document.getElementById("news-close").focus();
}
function closeNews(){
  document.getElementById("news-ov").classList.remove("open");
  if(!document.getElementById("overlay").classList.contains("open")) document.documentElement.classList.remove("modal-open");
}
document.getElementById("newsbtn").addEventListener("click", openNews);
document.getElementById("news-ov").addEventListener("click", e => { if(e.target.id === "news-ov" || e.target.id === "news-close") closeNews(); });
document.addEventListener("keydown", e => { if(e.key === "Escape" && document.getElementById("news-ov").classList.contains("open")) closeNews(); });

/* 拡大率は画像の縦横比から自動計算(全身=縦長は上半身が映る大きさ、顔・胸上=正方形に近いほど縮小して人物の大きさを揃える)。
   個別に直したい場合は上の項目に z:拡大率(1=カード右側の幅いっぱい)を足すと自動計算より優先される */
const PORTRAIT_K = 1.7 * (3000 / 1400); // 基準: 縦横比3000:1400の全身絵を1.7倍で表示
function fitPortrait(img){
  const r = img.naturalHeight / img.naturalWidth;
  if(!isFinite(r) || !r) return;
  const x = parseFloat(img.dataset.x || 50);
  const s = r >= 2 ? 1 : r <= 1 ? 0.25 : 0.25 + 0.75 * (r - 1); // 絵に映っている身体の割合の推定
  let z = img.dataset.z ? parseFloat(img.dataset.z) : s * PORTRAIT_K / r;
  z = Math.max(0.35, Math.min(z, 3));
  const lo = Math.min(0, 100 * (1 - z)), hi = Math.max(0, 100 * (1 - z));
  const left = Math.max(lo, Math.min(hi, 50 - z * x));
  img.style.width = (z * 100) + "%";
  img.style.left = left + "%";
}
/* ===== ユーティリティ ===== */
const $ = (s, r=document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const hoName = d => `<ruby class="hn">${esc(d.en)}<rt data-rt="${esc(d.kana)}"></rt></ruby>`;
/* 表の左端: 「HO1」の下に頭文字(A〜Z)。キャラ色はセルの左の線で出す(カードと同じ)。幅は「HO26」の分のまま */
const hoCell = d => { const k = (d.en || "")[0] || ""; return `<span class="hon">HO${d.ho}</span>${k ? `<span class="hok">${k}</span>` : ""}`; };
const hoLine = (d, lg) => `<div class="holine${lg?" lg":""}"><span>HO${d.ho}</span>${hoName(d)}<span class="mean">${esc(d.mean)}</span></div>`;
const skNum = v => /^\d+$/.test(v) ? parseInt(v,10) : null;
/* 技能の初期値(未入力・「-」のときに薄いグレーで表示)
   ※目星(25)・聞き耳(25)・図書館(25)は入力漏れが多いため、現状は初期値を出さず空欄にしている。戻す場合は下に "目星":25,"聞き耳":25,"図書館":25 を足す */
const skShow = v => v === "-" ? "—" : v;
const skOf = (d, l) => (d.sk.find(s => s.l === l) || {}).v || "";
function skBase(d, l){
  const raw = skOf(d, l), n = skNum(raw);
  if(n !== null) return { n, def:false, raw };
  if(l in SKDEF) return { n:SKDEF[l], def:true, raw };
  return { n:null, def:false, raw };
}
/* 書き換えた値があればそれを使う(cs = キャラシの値) */
function skEff(d, l){
  const b = skBase(d, l), ov = (liveOf(d.ho).sk || {})[l];
  if(ov !== null && ov !== undefined) return { n:ov, def:false, raw:b.raw, edited:true, cs:b };
  return b;
}
const csText = e => e.cs.n === null ? (skShow(e.cs.raw) || "—") : e.cs.n;
const skCell = (d, l) => { const e = skEff(d, l);
  if(e.edited) return `<span class="ske" title="書き換え後(CSは ${esc(String(csText(e)))})">${e.n}</span><small class="cs" title="CSの値">${esc(String(csText(e)))}</small>`;
  return e.n === null ? esc(skShow(e.raw)) : (e.def ? `<span class="def" title="初期値">${e.n}</span>` : String(e.n)); };
/* データ一覧の技能セル: 編集モードでは入力欄(空欄=CSの値。薄い数字がCSの値) */
const skTd = (d, l) => {
  if(!state.edit) return skCell(d, l);
  const b = skBase(d, l), ov = (liveOf(d.ho).sk || {})[l];
  return `<input type="text" class="lv sk${ov !== undefined && ov !== null ? " on" : ""}" data-lv="sk" data-sk="${esc(l)}" data-ho="${d.ho}" maxlength="3" autocomplete="off" inputmode="numeric" placeholder="${b.n === null ? "" : b.n}" value="${ov === undefined || ov === null ? "" : ov}" aria-label="HO${d.ho} ${esc(l)}(空欄でCSの値)">`;
};
const catHtml = d => d.cat.length ? `<div class="cats">${d.cat.map(c => `<span class="cat" style="--cc:${c.c}" title="${esc(c.n)}"><i></i><span class="cn">${esc(c.n)}</span></span>`).join("")}</div>` : "";
const songLabel = s => (s.a || "") + "「" + s.t + "」";
/* 立ち絵: ポータルから差し替えた画像があればそれを優先(位置・拡大率は自動)。無ければ data.js の PORTRAITS */
const portraitOf = d => { const u = liveOf(d.ho).img; return isOurImg(u) ? { u } : d.img; };
const portraitHtml = d => { const p = portraitOf(d); return p
  ? `<div class="portrait"><img src="${esc(p.u)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-x="${p.x ?? 50}"${p.z ? ` data-z="${p.z}"` : ""} onload="fitPortrait(this)" onerror="this.parentNode.remove()"></div>` : ""; };
function refreshPortrait(ho){
  const d = D.find(x => x.ho === ho); if(!d) return;
  const put = (box, before) => { if(!box) return; const old = box.querySelector(":scope > .portrait"); if(old) old.remove(); const h = portraitHtml(d); if(h) box.insertAdjacentHTML("afterbegin", h); };
  document.querySelectorAll(`.card[data-ho="${ho}"]`).forEach(c => put(c));
  if(openHo === ho){ put($("#modal")); drawPortraitBtns(); }
}
const letter = d => d.en.charAt(0).toUpperCase();
const hNum = d => /^\d+$/.test(d.h) ? parseInt(d.h,10) : null;
const hText = d => d.h ? (hNum(d) !== null ? d.h + "cm" : d.h) : "—";
function lum(hex){
  const m = /^#([0-9a-f]{6})$/i.exec(hex || ""); if(!m) return 0.5;
  const v = [0,2,4].map(i => parseInt(m[1].substr(i,2),16)/255)
    .map(c => c <= .03928 ? c/12.92 : Math.pow((c+.055)/1.055, 2.4));
  return .2126*v[0] + .7152*v[1] + .0722*v[2];
}
/* 暗い背景で見えない色(黒など)はアクセント表示のみ明るく補正 */
/* 明るい背景で薄すぎる色(黄・水色など)は同じ色味のまま少し濃くして、カードの帯が見えるようにする */
function darken(hex, f){ const m = /^#([0-9a-f]{6})$/i.exec(hex); if(!m) return hex; return "#" + [0,2,4].map(i => Math.round(parseInt(m[1].substr(i,2),16)*f).toString(16).padStart(2,"0")).join(""); }
const accent = d => !d.hex ? "#9db6c2" : (lum(d.hex) > 0.6 ? darken(d.hex, 0.78) : d.hex);

/* ===== 状態 ===== */
const PAGE_HASH = { chars:"", skills:"#data", receipt:"#receipt", height:"#height", board:"#board", reports:"#reports" };
const state = { page:"chars", view:"card", q:"", sex:"all", range:"all", cat:"all", trait:"all", sort:"ho", cols:"auto", skSort:{key:"ho", dir:1}, hSort:"ho", hAge:true, hSel:null, showSt:true, showSk:true, showIni:true, showCat:true, showSan:true, showHm:true, showFx:true, edit:false, hurtHp:false, hurtMp:false, fxF:[], fxN:[], bdCat:"all", replyTo:null, rpCat:"ステータス", bdHos:[], bdHo:"all", editId:null, bdQ:"", bdQRaw:"", bdForm:false, bdTag:"" };
let current = []; // 現在表示中の配列
let openHo = null;

/* ===== フィルタUI生成 ===== */
function makeChips(el, key, items){
  items.forEach(([val,label]) => {
    const b = document.createElement("button");
    b.className = "chip"; b.textContent = label; b.dataset.val = val;
    b.setAttribute("aria-pressed", String(state[key] === val));
    b.addEventListener("click", () => { state[key] = val; syncChips(el, key); render(); });
    el.appendChild(b);
  });
}
function syncChips(el, key){
  el.querySelectorAll(".chip").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.val === state[key])));
}
makeChips($("#g-sex"), "sex", [["all","すべて"],["男","男"],["女","女"]]);
makeChips($("#g-cat"), "cat", [["all","すべて"], ...CATS.map(c => [c.k, c.e + " " + c.n])]);
makeChips($("#g-range"), "range", [["all","すべて"],["タッチ","タッチ"],["3マス","3マス"],["5マス","5マス"],["none","未設定"]]);

(function buildTraitSelect(){
  const traits = [...new Set(D.map(d => d.trait).filter(Boolean))];
  const sel = $("#trait");
  sel.innerHTML = '<option value="all">すべて</option>' +
    traits.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join("") +
    '<option value="none">未設定</option>';
  sel.addEventListener("change", e => { state.trait = e.target.value; render(); });
})();

$("#q").addEventListener("input", e => { state.q = e.target.value.trim().normalize("NFKC").toLowerCase(); render(); });
try{ const c = localStorage.getItem("roadCols"); if(c && [...$("#cols").options].some(o => o.value === c)) state.cols = c; }catch(e){}
$("#cols").value = state.cols;
$("#cols").addEventListener("change", e => { state.cols = e.target.value; render(); });
$("#sort").addEventListener("change", e => { state.sort = e.target.value; render(); });
$("#g-view").querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => {
  state.view = b.dataset.v;
  $("#g-view").querySelectorAll(".chip").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  render();
}));
$("#ftoggle").addEventListener("click", () => {
  const p = $("#fpanel"); p.hidden = !p.hidden;
  $("#ftoggle").setAttribute("aria-expanded", String(!p.hidden));
});
$("#reset").addEventListener("click", () => {
  Object.assign(state, { q:"", sex:"all", range:"all", cat:"all", trait:"all", sort:"ho", skSort:{key:"ho", dir:1}, hurtHp:false, hurtMp:false, fxF:[], fxN:[] });
  $("#q").value = ""; $("#trait").value = "all"; $("#sort").value = "ho";
  syncChips($("#g-sex"), "sex"); syncChips($("#g-range"), "range"); syncChips($("#g-cat"), "cat");
  render();
});
function setPage(p){
  state.page = p;
  history.replaceState(null, "", location.pathname + location.search + PAGE_HASH[p] + (p === "board" && state.bdTag ? "?tag=" + encodeURIComponent(state.bdTag) : ""));
  render();
}
document.querySelectorAll(".tabs button").forEach(b => b.addEventListener("click", () => setPage(b.dataset.p)));
initFirebase();

/* ===== 絞り込み・並び替え ===== */
function haystack(d){
  return [d.ho, "HO"+d.ho, d.en, d.kana, d.mean, d.pc, d.pcKana, d.pl, d.cn, d.hex, d.sex, d.weapon,
          d.range.join(" "), d.trait, d.notes.join(" "), d.song ? songLabel(d.song) : "", d.hn, d.sm, d.nego ? d.nego.n : "", d.cat.map(c => c.n).join(" ")].join(" ").normalize("NFKC").toLowerCase();
}
function skKeyVal(d, key){
  if(key === "ho") return d.ho;
  if(key === "pc") return d.pc.toLowerCase();
  if(key === "hv") return d.hv;
  if(key === "nego") return d.nego ? d.nego.v : null;
  if(key === "SAN") return liveOf(d.ho).san;
  if(key === "IND") return indOf(liveOf(d.ho).base);
  if(key === "INS") return liveOf(d.ho).insane ? 1 : 0;
  if(key === "HP") return liveOf(d.ho).hp;
  if(key === "HPM") return liveOf(d.ho).hpMax;
  if(key === "MP") return liveOf(d.ho).mp;
  if(key === "MPM") return liveOf(d.ho).mpMax;
  if(key === "MARU") return liveOf(d.ho).maru;
  if(STK.includes(key)) return d.st[key];
  return skEff(d, key).n;
}
function skCmp(a, b){
  const {key, dir} = state.skSort;
  const va = skKeyVal(a, key), vb = skKeyVal(b, key);
  const na = va === null || va === undefined, nb = vb === null || vb === undefined;
  if(na && nb) return a.ho - b.ho;
  if(na) return 1;            // 値なしは常に末尾
  if(nb) return -1;
  const c = typeof va === "string" ? va.localeCompare(vb) : va - vb;
  return c * dir || a.ho - b.ho;
}
function getList(){
  const chars = state.page === "chars";
  const list = D.filter(d => {
    if(state.q && !haystack(d).includes(state.q)) return false;
    if(state.cat !== "all" && !d.cat.some(c => c.k === state.cat)) return false;
    if(state.sex !== "all" && d.sex !== state.sex) return false;
    if(chars){
      if(state.range === "none"){ if(d.range.length) return false; }
      else if(state.range !== "all" && !d.range.includes(state.range)) return false;
      if(state.trait === "none"){ if(d.trait) return false; }
      else if(state.trait !== "all" && d.trait !== state.trait) return false;
    }
    return true;
  });
  if(state.page === "height") return list;
  if(!chars) return list.sort(skCmp);
  const cmp = {
    ho:  (a,b) => a.ho - b.ho,
    ageA:(a,b) => a.age - b.age || a.ho - b.ho,
    ageD:(a,b) => b.age - a.age || a.ho - b.ho,
    hA:  (a,b) => (hNum(a) ?? Infinity) - (hNum(b) ?? Infinity) || a.ho - b.ho,
    hD:  (a,b) => (hNum(b) ?? -1) - (hNum(a) ?? -1) || a.ho - b.ho
  }[state.sort];
  return list.sort(cmp);
}

/* ===== 描画 ===== */
function sexPill(d){ return `<span class="pill ${d.sex==="男"?"m":"f"}">${d.sex==="男"?"♂ 男":"♀ 女"}</span>`; }
function swatch(d){
  return d.hex
    ? `<span class="swatch" style="--c:${esc(d.hex)}"><i></i><span class="hexcode">${esc(d.hex)}</span></span>`
    : `<span class="swatch"><i class="none"></i>未設定</span>`;
}
function skLine(d){
  const f = SKL.filter(l => !["目星","聞き耳","図書館"].includes(l)).map(l => ({l, e:skEff(d, l)})).filter(x => x.e.n !== null || x.e.raw !== "");
  if(!f.length && !d.nego) return "";
  return `<div class="skl">${f.map(x => `<span>${x.l}<b${x.e.def ? ' class="def"' : ""}>${skCell(d, x.l)}</b></span>`).join("")}${d.nego ? `<span>${esc(d.nego.n)}<b>${d.nego.v}</b></span>` : ""}</div>`;
}
function cardHtml(d){
  const ranges = d.range.map(r => `<span class="pill range">${esc(r)}</span>`).join("");
  return `<button class="card" data-ho="${d.ho}" data-letter="${esc(letter(d))}" style="--c:${esc(accent(d))}">
    ${portraitHtml(d)}
    ${hoLine(d)}
    <div class="pc">${esc(d.pc)}</div>
    <div class="kana">${esc(d.pcKana || "　")} ・ PL: ${esc(d.pl)}</div>
    <div class="meta">${sexPill(d)}<span class="pill">${d.age}歳</span><span class="pill">${esc(hText(d))}</span></div>
    ${catHtml(d)}
    <div class="weapon"><span class="k">武器</span>${esc(d.weapon || "—")} ${ranges}</div>
    ${skLine(d)}
    <div class="foot">${swatch(d)}${d.trait ? `<span class="trait">${esc(d.trait)}</span>` : ""}</div>
  </button>`;
}
const CHAR_SORT = { ho:["ho"], age:["ageA","ageD"], h:["hA","hD"] };
function charTableHtml(list){
  const info = col => { const i = CHAR_SORT[col].indexOf(state.sort); return { on:i >= 0, dir:i === 1 ? -1 : 1 }; };
  const sc = col => info(col).on ? " sorted" : "";
  const th = (col, label) => {
    const f = info(col);
    return `<th class="sortable${sc(col)}" data-cs="${col}" aria-sort="${f.on ? (f.dir > 0 ? "ascending" : "descending") : "none"}">${label}<span class="ind">${f.on ? (f.dir > 0 ? "▲" : "▼") : ""}</span></th>`;
  };
  const rows = list.map(d => `<tr data-ho="${d.ho}">
    <td class="nw hoc${sc("ho")}" style="--c:${esc(d.hex)}">${hoCell(d)}</td>
    <td>${hoName(d)}<div class="sm">${esc(d.mean)}</div></td>
    <td class="pcn">${esc(d.pc)}<div class="sm">${esc(d.pcKana)}</div></td>
    <td>${esc(d.pl)}</td>
    <td>${catHtml(d)}</td>
    <td class="nw">${esc(d.sex)}</td>
    <td class="nw${sc("age")}">${d.age}歳</td>
    <td class="nw${sc("h")}">${esc(hText(d))}</td>
    <td>${esc(d.weapon || "—")}</td>
    <td class="nw">${esc(d.range.join(" / ") || "—")}</td>
    <td>${esc(d.trait || "—")}</td>
    <td class="nw">${swatch(d)}</td></tr>`).join("");
  return `<div class="tablewrap"><table><thead><tr>
    ${th("ho","HO")}<th>HO名</th><th>PC名</th><th>PL名</th><th>能力</th><th>性別</th>${th("age","年齢")}${th("h","身長")}<th>武器</th><th>射程</th><th>特徴表</th><th>文字色</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function liveCells(d, cl){
  const L = liveOf(d.ho), ind = indOf(L.base), v = x => x === null ? "" : x, dis = state.edit ? "" : " disabled";
  return `<td class="num lvc gb${cl("SAN")}"><input type="text" class="lv" data-lv="san" data-ho="${d.ho}" maxlength="3" autocomplete="off" inputmode="numeric" placeholder="${(d.st.POW ?? 0) * 5}" value="${v(L.san)}" aria-label="HO${d.ho} 現在SAN"${dis}></td>`
    + `<td class="num lvc${cl("IND")}"><input type="text" class="lv ind" data-lv="base" data-ho="${d.ho}" inputmode="numeric" autocomplete="off" value="${ind === null ? "" : ind}" title="不定ライン(SANがこの値以下で不定)。編集モードONでクリック → その日の開始時SANを入力" aria-label="HO${d.ho} 不定ライン(入力は開始時SAN)"${dis}></td>`
    + `<td class="num lvc insc${cl("INS")}"><input type="checkbox" class="lvchk" data-lv="insane" data-ho="${d.ho}"${L.insane ? " checked" : ""} aria-label="HO${d.ho} 発狂"${dis}><span class="insr" data-insrc="${d.ho}">${insrBadge(d.ho)}</span></td>`;
}
const hpDef = d => Math.ceil(((d.st.CON ?? 0) + (d.st.SIZ ?? 0)) / 2), mpDef = d => d.st.POW ?? 0;   // 欄が空のとき薄く出す初期値(HP=(CON+SIZ)/2切り上げ, MP=POW)
/* 発狂の残りラウンド(発狂欄のチェックの横に「5R」。0になったら「終了」) */
function insrBadge(ho){
  const L = liveOf(ho); if(!L.insane || L.insR === null || L.insR === undefined) return "";
  return L.insR > 0 ? `<b class="insr-n" title="発狂の残りラウンド">${L.insR}R</b>` : `<b class="insr-end" title="発狂ラウンドが終わりました(チェックは手で外してください)">終了</b>`;
}
/* HP欄の右上に小さく装甲を出す(+3 など)。条件付きの装甲は先頭の数字に * を付ける。押すと装甲のモーダル */
function armBadge(ho){
  const a = liveOf(ho).armor || ""; if(!a) return "";
  const m = /^\s*(\d+)/.exec(a), t = m ? "+" + m[1] + (a.trim() === m[1] ? "" : "*") : "+*";
  return `<button type="button" class="arm" data-memo="armor" data-mho="${ho}" title="${esc("装甲: " + a)}" aria-label="${esc("装甲 " + a)}">${t}</button>`;
}
function hmCells(d, key){
  const L = liveOf(d.ho), dis = state.edit ? "" : " disabled", v = x => x === null ? "" : x;
  const one = (k, def, lab) => `<input type="text" class="lv sm" data-lv="${k}" data-ho="${d.ho}" maxlength="3" autocomplete="off" inputmode="numeric" placeholder="${def}" value="${v(L[k])}" aria-label="HO${d.ho} ${lab}"${dis}>`;
  const cell = (id, cur, max, def, nm, first) => `<td class="num wide lvc${first ? " gb hpc" : ""}${key === id || key === id + "M" ? " sorted" : ""}"><span class="${pairCls(d, cur)}" data-ho="${d.ho}" data-kind="${cur}">${one(cur, def, "現在" + nm)}<i>/</i>${one(max, def, "最大" + nm)}</span>${first ? `<span data-armc="${d.ho}">${armBadge(d.ho)}</span>` : ""}</td>`;
  return cell("HP", "hp", "hpMax", hpDef(d), "HP", true) + cell("MP", "mp", "mpMax", mpDef(d), "MP", false);
}
/* 付与(F/G/T/Z)と HO補正。表示中は付いているものだけ、編集モードでは全部出して押すと付け外し */
const fxDef = k => FX_DEFS.find(f => f.k === k);
/* 付与の文字の色 = その頭文字のHOのキャラ色(F→Fool、Z→Zombi など)。明るい色なら文字を濃くする */
function fxStyle(k){
  const d = D.find(x => (x.en || "")[0] === k), hex = d && /^#[0-9a-f]{6}$/i.test(d.hex) ? d.hex : "#6b7f8a";
  const n = parseInt(hex.slice(1), 16), lum = (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
  return `--fxc:${hex};--fxt:${lum > 0.62 ? "#1f2d36" : "#fff"}`;
}
const fxTip = f => `${f.k}《${f.n}》 ${f.d}`;
/* 「補」(HO補正)と「R」(装甲): 押すとモーダルで書き込み(編集モード)/読むだけ(それ以外)。カーソルを乗せても中身が出る */
const MEMO = {
  note:  { chip:"補", label:"HO補正", max:NOTE_MAX, multi:true, clean:cleanNote, clear:"補正を外す", none:"補正はありません",
           hint:"戦闘などで付いた特殊な補正の内容を書いてください", ph:"例: 2R目まで回避に+10。被ダメージ時に《CON×5》で気絶判定" },
  armor: { chip:"R", label:"装甲", max:ARMOR_MAX, multi:false, clean:cleanArmor, clear:"装甲を外す", none:"装甲はありません",
           hint:"装甲値を書いてください。数字だけでも、条件付きでもOK", ph:"例: 2 / 1D3 / 4(銃弾のみ)" },
};
const MEMO_ORDER = ["note", "armor"];
function memoChip(ho, kind, gap){
  const m = MEMO[kind], v = liveOf(ho)[kind] || "";
  if(!v && !state.edit) return gap.replace('fx-gap"', `fx-gap fx-${kind}"`);
  const st = kind === "armor" ? ` style="${fxStyle(m.chip)}"` : "";   // R はほかの英字と同じく、頭文字のHOのキャラ色
  return `<button type="button" class="fx fx-memo fx-${kind}${v ? " on" : ""}"${st} data-memo="${kind}" data-mho="${ho}" title="${v ? esc(m.label + ": " + v) : m.label + "を書く"}" aria-label="${m.label}">${m.chip}</button>`;
}
/* 並び: 英字はアルファベット順(付与 F/G/T/Z と装甲 R を混ぜて F G R T Z)、最後に「補」 */
function fxTd(ho){
  const on = liveOf(ho).fx || [];
  const gap = '<span class="fx fx-gap" aria-hidden="true"></span>';   // 付いていない所は見えない枠で場所を取る(位置を固定するため)
  const slots = [...FX_DEFS.map(f => ({ k:f.k, f })), { k:MEMO.armor.chip, memo:"armor" }].sort((a, b) => a.k.localeCompare(b.k));
  const cell = x => {
    if(x.memo) return memoChip(ho, x.memo, gap);
    const f = x.f, a = on.includes(f.k);
    if(!state.edit) return a ? `<span class="fx on fx-${f.k}" style="${fxStyle(f.k)}" title="${esc(fxTip(f))}">${f.k}</span>` : gap;
    return `<button type="button" class="fx fx-${f.k}${a ? " on" : ""}" style="${fxStyle(f.k)}" data-fx="${f.k}" data-ho="${ho}" aria-pressed="${a}" title="${esc(fxTip(f))}(押すと${a ? "外す" : "付ける"})">${f.k}</button>`;
  };
  const sub = cntChip(ho) + jkChip(ho);   // 残り回数・取った能力は2行目に(列の幅を広げないため)
  return slots.map(cell).join("") + memoChip(ho, "note", gap) + (sub ? `<div class="fx-sub">${sub}</div>` : "");
}
/* 残り回数(HO2の動物・HO15の保険)。表示中は1以上のときだけ、編集モードでは数字を入れられる */
const CNT_DEFS = { 2:{ k:"獣", n:"動物の数" }, 15:{ k:"保", n:"保険の残り回数" } };
function cntChip(ho){
  const c = CNT_DEFS[ho]; if(!c) return "";
  const v = liveOf(ho).stk;
  if(state.edit) return `<span class="fx-cnt edit" title="${c.n}">${c.k}<input type="text" class="lv xs" data-lv="stk" data-ho="${ho}" maxlength="2" autocomplete="off" inputmode="numeric" placeholder="0" value="${v === null ? "" : v}" aria-label="HO${ho} ${c.n}"></span>`;
  return v > 0 ? `<span class="fx-cnt on" title="${c.n}: ${v}">${c.k}${v}</span>` : "";
}
/* HO10(ジョーカー)が取った能力: 頭文字を並べる。押すと一覧(編集モードでは付け外し) */
function jkChip(ho){
  if(ho !== 10) return "";
  const a = liveOf(ho).jk || [];
  if(!a.length && !state.edit) return "";
  const ini = a.map(n => { const d = D.find(x => x.ho === n); const k = d ? (d.en || "?")[0] : "?"; return `<i style="${fxStyle(k)}">${k}</i>`; }).join("");
  return `<button type="button" class="fx-jk${a.length ? " on" : ""}" data-jk="10" title="${a.length ? "取った能力: " + esc(a.map(n => "HO" + n).join("・")) : "取った能力を記録する"}">取得${ini || "＋"}</button>`;
}
function openJk(){
  const L = liveOf(10), edit = state.edit, a = L.jk || [];
  const nm = d => `HO${d.ho} ${esc(d.en)}${d.mean ? `<small>${esc(d.mean)}</small>` : ""}`;
  const body = edit
    ? `<p class="note-hint">取った能力を押して付け外しします(押したらすぐ保存されます)。</p><div class="jk-grid">${D.filter(d => d.ho !== 10).map(d => `<button type="button" class="jk-b${a.includes(d.ho) ? " on" : ""}" data-jkho="${d.ho}" style="--c:${esc(d.hex)}" aria-pressed="${a.includes(d.ho)}">${nm(d)}</button>`).join("")}</div>`
    : (a.length ? `<ul class="jk-list">${a.map(n => D.find(x => x.ho === n)).filter(Boolean).map(d => `<li style="--c:${esc(d.hex)}">${nm(d)}</li>`).join("")}</ul>` : `<p class="note-view">まだありません</p>`);
  document.getElementById("info-body").innerHTML = `<h2 id="info-title">HO10 が取った能力</h2>${body}<div style="height:12px"></div>`;
  document.getElementById("info-ov").classList.add("open");
  document.documentElement.classList.add("modal-open");
  document.getElementById("info-close").focus();
}
document.addEventListener("click", e => {
  const t = e.target; if(!t.closest) return;
  if(t.closest("[data-jk]")){ openJk(); return; }
  const b = t.closest("[data-jkho]"); if(!b || !state.edit) return;
  const n = +b.dataset.jkho, cur = liveOf(10).jk || [];
  setLive(10, { jk:cleanJk(cur.includes(n) ? cur.filter(x => x !== n) : [...cur, n]) });
  openJk();
});
let memoAt = null;                                            // 開いているモーダル { ho, kind }
function openMemo(ho, kind){
  const d = D.find(x => x.ho === ho), m = MEMO[kind]; if(!d || !m) return;
  const v = liveOf(ho)[kind] || "", edit = state.edit; memoAt = { ho, kind };
  const field = m.multi
    ? `<textarea id="memo-in" maxlength="${m.max}" rows="6" placeholder="${esc(m.ph)}">${esc(v)}</textarea>`
    : `<input type="text" id="memo-in" maxlength="${m.max}" autocomplete="off" placeholder="${esc(m.ph)}" value="${esc(v)}">`;
  document.getElementById("info-body").innerHTML = `<h2 id="info-title">HO${ho} ${esc(d.en)} の${m.label}</h2>`
    + (edit
      ? `<p class="note-hint">${m.hint}(${m.max}文字まで)。</p>${field}
         <div class="note-act"><button class="btn rp-send" id="memo-save">保存</button>${v ? `<button class="btn" id="memo-clear">${m.clear}</button>` : ""}<button class="btn" id="memo-cancel">やめる</button></div>`
      : `<p class="note-view">${esc(v) || m.none}</p>`)
    + '<div style="height:12px"></div>';
  document.getElementById("info-ov").classList.add("open");
  document.documentElement.classList.add("modal-open");
  const inp = document.getElementById("memo-in"); if(inp){ inp.focus(); inp.selectionStart = inp.selectionEnd = inp.value.length; } else document.getElementById("info-close").focus();
}
const saveMemo = () => { const { ho, kind } = memoAt; setLive(ho, { [kind]:MEMO[kind].clean(document.getElementById("memo-in").value) }); closeInfo(); };
document.addEventListener("click", e => {
  const t = e.target; if(!t.closest) return;
  const nb = t.closest("[data-memo]"); if(nb){ openMemo(+nb.dataset.mho, nb.dataset.memo); return; }
  if(!memoAt) return;
  if(t.id === "memo-save") saveMemo();
  else if(t.id === "memo-clear"){ setLive(memoAt.ho, { [memoAt.kind]:"" }); closeInfo(); }
  else if(t.id === "memo-cancel") closeInfo();
});
document.addEventListener("keydown", e => {                   // 装甲(1行)は Enter で保存
  if(e.key === "Enter" && !e.isComposing && memoAt && e.target.id === "memo-in" && e.target.tagName === "INPUT"){ e.preventDefault(); saveMemo(); }
});
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-fx]"); if(!b || !state.edit) return;
  const ho = +b.dataset.ho, k = b.dataset.fx, cur = liveOf(ho).fx || [];
  setLive(ho, { fx:cleanFx(cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k]) });
});
function tableHtml(list){
  const {key, dir} = state.skSort;
  const cl = k => key === k ? " sorted" : "";
  const th = (k, label, extra="", attr="") => {
    const on = key === k;
    return `<th${attr} class="sortable${extra}${cl(k)}" data-sk="${esc(k)}" aria-sort="${on ? (dir > 0 ? "ascending" : "descending") : "none"}">${esc(label)}<span class="ind">${on ? (dir > 0 ? "▲" : "▼") : ""}</span></th>`;
  };
  const stOn = state.showSt, skOn = state.showSk, iniOn = state.showIni, sanOn = state.showSan, hmOn = state.showHm, fxOn = state.showFx;
  const hmTh = (id, label, first) => {
    const part = (k, t) => { const on = key === k; return `<span class="hs${on ? " on" : ""}" data-sk="${k}" title="${label}の${t === "現" ? "現在値" : "最大値"}で並べ替え">${t}${on ? (dir > 0 ? "▲" : "▼") : ""}</span>`; };
    return `<th class="num wide hm2${first ? " gb" : ""}"><div class="hml">${label}</div><div class="hsr">${part(id, "現")}/${part(id + "M", "最")}</div></th>`;
  };
  const STX = STK.slice(1);   // INIはHOの横に別枠で表示
  const skN = SKL.length + 2;
  const grp = (id, label, on, n) => on
    ? `<th class="grp ${id} gb" colspan="${n}" data-grp="${id}" title="クリックで非表示(再表示は表の上のボタン)">▼ ${label}</th>`
    : "";                                                   // 折りたたんだグループは表から完全に消す(再表示は表の上のボタン)
  const head1 = `<tr>${th("ho","HO","",' rowspan="2"')}${iniOn ? th("INI","INI"," num",' rowspan="2"') : ""}<th rowspan="2">HO名</th>${th("pc","PC名","",' rowspan="2"')}${state.showCat ? '<th rowspan="2">能力</th>' : ""}`
    + grp("san","SAN",sanOn,3) + grp("hm","HP・MP",hmOn,2) + grp("fxg","付与・補正",fxOn,2) + grp("st","ステータス",stOn,STX.length) + grp("sk","技能",skOn,skN) + `</tr>`;
  const head2 = `<tr>${sanOn ? th("SAN","SAN"," num gb") + th("IND","不定"," num") + th("INS","発狂"," num") : ""}${hmOn ? hmTh("HP","HP",true) + hmTh("MP","MP",false) : ""}${fxOn ? `<th class="gb fxh">付与 <button class="lq fx-help" data-info="fx" aria-label="付与の説明" title="付与の説明">?</button></th>${th("MARU","〇"," num")}` : ""}${stOn ? STX.map((k,i) => th(k, k, " num" + (i === 0 ? " gb" : ""))).join("") : ""}`
    + (skOn ? SKL.map((l,i) => th(l, l, " num" + (i === 0 ? " gb" : ""))).join("") + th("nego","交渉技能") + th("hv","HO推奨技能") : "") + `</tr>`;
  const rows = list.map(d => `<tr data-ho="${d.ho}"${liveOf(d.ho).insane ? ' class="insane"' : ""}${anyHurt() && !rowShown(d) ? " hidden" : ""}>
    <td class="nw hoc${cl("ho")}" style="--c:${esc(d.hex)}">${hoCell(d)}</td>
    ${iniOn ? `<td class="num${cl("INI")}">${d.st.INI === null ? "" : d.st.INI}</td>` : ""}
    <td>${hoName(d)}<div class="sm">${esc(d.mean)}</div></td>
    <td class="pcn${cl("pc")}">${esc(d.pc)}<div class="sm">${esc(d.pcKana)}</div></td>
    ${state.showCat ? `<td>${catHtml(d)}</td>` : ""}
    ${sanOn ? liveCells(d, cl) : ''}
    ${hmOn ? hmCells(d, key) : ''}
    ${fxOn ? `<td class="fxc gb${state.edit ? " lvc" : ""}" data-fxc data-ho="${d.ho}">${fxTd(d.ho)}</td><td class="num lvc maruc${cl("MARU")}"><input type="text" class="lv sm" data-lv="maru" data-ho="${d.ho}" maxlength="3" autocomplete="off" inputmode="numeric" placeholder="0" value="${liveOf(d.ho).maru === null ? "" : liveOf(d.ho).maru}" aria-label="HO${d.ho} 〇の数"${state.edit ? "" : " disabled"}></td>` : ''}
    ${stOn ? STX.map((k,i) => `<td class="num${cl(k)}${i === 0 ? " gb" : ""}">${d.st[k] === null ? "" : d.st[k]}</td>`).join("") : ''}
    ${skOn ? SKL.map((l,i) => `<td class="num${cl(l)}${i === 0 ? " gb" : ""}${state.edit ? " lvc" : ""}" data-skc="${esc(l)}" data-ho="${d.ho}">${skTd(d, l)}</td>`).join("")
      + `<td class="nw2 ${cl("nego").trim()}">${d.nego ? esc(d.nego.n) + " <b>" + d.nego.v + "</b>" : ""}</td>`
      + `<td class="nw2 ${cl("hv").trim()}">${esc(d.hn)}${d.hv !== null ? " <b>" + d.hv + "</b>" : ""}</td>` : ''}
    </tr>`).join("");
  const tools = `<div class="coltools"><button class="chip edit" data-grpt="edit" aria-pressed="${state.edit}">${state.edit ? "✎ 編集モード ON" : "✎ 編集モード OFF"}</button>
    <button class="chip" id="ft-open" title="全員のいまのSANを、不定の計算のもと(その日の開始時SAN)にする">不定を一括更新</button>
    <button class="chip" id="sv-open" title="今のデータ一覧の値に名前をつけて保存する。戻す(ロード)のは管理者だけ">セーブ・ロード</button>
    <span class="rdg" role="group" aria-label="発狂ラウンド"><button class="chip rd-b" id="rd-prev" title="1ラウンド戻す(発狂中で残りラウンドを指定している全員の残りを1増やす)" aria-label="1ラウンド戻す">◀</button><span class="rd-l" title="発狂ラウンド">R</span><button class="chip rd-b" id="rd-next" title="ラウンド経過(発狂中で残りラウンドがある全員の残りを1減らす)" aria-label="ラウンド経過">▶</button></span>
    <span class="vsep"></span>
    <button class="chip" data-grpt="ini" aria-pressed="${iniOn}">INI</button>
    <button class="chip" data-grpt="cat" aria-pressed="${state.showCat}">能力</button>
    <button class="chip" data-grpt="san" aria-pressed="${sanOn}">SAN</button>
    <button class="chip" data-grpt="hm" aria-pressed="${hmOn}">HP・MP</button>
    <button class="chip" data-grpt="fxg" aria-pressed="${fxOn}">付与・補正</button>
    <button class="chip" data-grpt="st" aria-pressed="${stOn}">ステータス</button>
    <button class="chip" data-grpt="sk" aria-pressed="${skOn}">技能</button>
    <span class="vsep"></span>
    <button class="chip" data-grpt="hurtHp" aria-pressed="${state.hurtHp}" title="HPが最大値より減っているHOだけ表示(MP減少と両方ONなら、どちらかが減っているHO)">HP減少</button>
    <button class="chip" data-grpt="hurtMp" aria-pressed="${state.hurtMp}" title="MPが最大値より減っているHOだけ表示(HP減少と両方ONなら、どちらかが減っているHO)">MP減少</button>
    <span class="fxf" title="付与・装甲・HO補正で絞り込み。押すたびに「付いている」→「付いていない」→ 解除"><span class="fxf-l">付与</span>${FXF_KEYS().map(k => {
      const on = state.fxF.includes(k), no = state.fxN.includes(k), cls = k === "補" ? "fx-note" : k === "R" ? "fx-armor" : "fx-" + k, st = k === "補" ? "" : ` style="${fxStyle(k)}"`;
      const nm = k === "R" ? "装甲" : k === "補" ? "HO補正" : fxDef(k).n;
      const tip = on ? `${nm}が付いているHOだけ表示中(押すと「付いていない」に)` : no ? `${nm}が付いていないHOだけ表示中(押すと解除)` : `押すと${nm}が付いているHOだけ表示`;
      return `<button type="button" class="fx ${cls}${on ? " on" : no ? " no" : ""}"${st} data-fxf="${k}" aria-pressed="${on ? "true" : no ? "mixed" : "false"}" title="${esc(tip)}">${k}</button>`;
    }).join("")}</span>
    ${liveStatusHtml()}</div>`;
  return `${tools}<div class="tablewrap dragscroll"><table><thead>${head1}${head2}</thead><tbody>${rows}</tbody></table></div>`;
}
/* ===== 身長くらべ ===== */
function heightHtml(){
  const n = D.filter(d => hNum(d) !== null).length;
  return `<div class="hcard">
    <h2>身長くらべ</h2>
    <p class="hdesc">身長が入っているHOの人型を同じ縮尺で並べています(全${D.length}名のうち、身長が数値で入っているのは${n}名)。人型をクリックすると詳細が出ます。</p>
    <div class="htools">
      <div class="group"><button class="chip" data-hsort="ho" aria-pressed="${state.hSort === "ho"}">HO順</button><button class="chip" data-hsort="h" aria-pressed="${state.hSort === "h"}">身長順</button><button class="chip" data-hsort="age" aria-pressed="${state.hSort === "age"}">年齢順</button><button class="chip" data-hsort="siz" aria-pressed="${state.hSort === "siz"}">SIZ順</button></div>
      <label><input type="checkbox" id="h-age"${state.hAge ? " checked" : ""}> 年齢を重ねる</label>
    </div>
    <div class="hlegend"><span><i style="background:#3b8ee8"></i>男</span><span><i style="background:#e0592b"></i>女</span><span>人型の中の数字 = 年齢</span></div>
    <div id="hchart"></div>
    <div class="hpanel" id="hpanel"></div>
    <p class="hnote" id="hnote"></p>
  </div>`;
}
function drawHeight(){
  const box = $("#hchart"); if(!box) return;
  const list = [...current];
  if(state.hSort === "h") list.sort((a,b) => {
    const x = hNum(a), y = hNum(b);
    if(x === null && y === null) return a.ho - b.ho;
    if(x === null) return 1; if(y === null) return -1;
    return x - y || a.ho - b.ho;
  });
  else if(state.hSort === "siz") list.sort((a,b) => {
    const x = a.st.SIZ, y = b.st.SIZ;
    if(x === null && y === null) return a.ho - b.ho;
    if(x === null) return 1; if(y === null) return -1;
    return x - y || (hNum(a) ?? Infinity) - (hNum(b) ?? Infinity) || a.ho - b.ho;   // SIZが低い順、同値は身長→HO順
  });
  else if(state.hSort === "age") list.sort((a,b) => {
    if(a.age !== b.age) return a.age - b.age;                       // 年齢が低い順、同じ年齢は身長が低い順→HO順
    const x = hNum(a), y = hNum(b);
    if(x !== null && y !== null && x !== y) return x - y;
    if(x === null && y !== null) return 1; if(y === null && x !== null) return -1;
    return a.ho - b.ho;
  });
  else list.sort((a,b) => a.ho - b.ho);

  const W = box.clientWidth || 900, LEFT = 6, RIGHT = 54, SLOT_MIN = 42;
  const avail = W - LEFT - RIGHT;
  const maxPer = Math.max(1, Math.floor(avail / SLOT_MIN));          // 入るなら横一列
  const rows = Math.ceil(list.length / maxPer), per = Math.ceil(list.length / rows);
  const slotW = avail / per;
  const MAXH = Math.max(205, ...list.map(d => hNum(d) || 0));
  const s = Math.min(1.25, 0.85 * slotW / (0.31 * MAXH));            // px / cm
  const lab = d => "HO" + d.ho + " " + d.pc + (state.hSort === "siz" ? " ・SIZ" + d.st.SIZ : "");
  const labelH = Math.max(...list.map(d => lab(d).length)) * 6.4 + 14;
  const top = 26, yB = top + 210 * s, rowH = yB + labelH + 8;
  const MALE = "#3b8ee8", FEMALE = "#e0592b";

  const fig = (d, cx) => {
    const h = hNum(d);
    const sel = state.hSel === d.ho;
    let g = `<g class="hfig" data-hsel="${d.ho}" tabindex="0" role="button" aria-label="${esc("HO" + d.ho + " " + d.pc + " " + d.sex + " " + d.age + "歳 " + hText(d))}">`;
    g += `<rect class="hbg" x="${cx - slotW / 2 + 1}" y="2" width="${slotW - 2}" height="${rowH - 4}" rx="6" fill="${sel ? "rgba(31,162,211,.14)" : "rgba(0,0,0,0)"}" stroke="${sel ? "#1fa2d3" : "none"}" style="pointer-events:all"/>`;
    if(h !== null){
      const hp = h * s, col = d.sex === "男" ? MALE : FEMALE, r = 0.065 * hp;
      const tw = 0.20 * hp, tTop = yB - hp + 0.145 * hp, tBot = yB - 0.50 * hp, aw = 0.045 * hp;
      g += `<circle cx="${cx}" cy="${yB - hp + r}" r="${r}" fill="${col}"/>`;
      g += `<rect x="${cx - tw / 2}" y="${tTop}" width="${tw}" height="${tBot - tTop}" rx="${0.04 * hp}" fill="${col}"/>`;
      g += `<rect x="${cx - tw / 2 - 0.055 * hp}" y="${tTop + 0.005 * hp}" width="${aw}" height="${(tBot - tTop) * 0.9}" rx="${aw / 2}" fill="${col}"/>`;
      g += `<rect x="${cx + tw / 2 + 0.01 * hp}" y="${tTop + 0.005 * hp}" width="${aw}" height="${(tBot - tTop) * 0.9}" rx="${aw / 2}" fill="${col}"/>`;
      g += `<rect x="${cx - 0.09 * hp}" y="${tBot - 0.02 * hp}" width="${0.085 * hp}" height="${yB - tBot + 0.02 * hp}" rx="${0.03 * hp}" fill="${col}"/>`;
      g += `<rect x="${cx + 0.005 * hp}" y="${tBot - 0.02 * hp}" width="${0.085 * hp}" height="${yB - tBot + 0.02 * hp}" rx="${0.03 * hp}" fill="${col}"/>`;
      g += `<text x="${cx}" y="${yB - hp - 6}" text-anchor="middle" font-size="10.5" fill="#2c5568">${h}</text>`;
      if(state.hAge){
        const fs = Math.max(8, Math.min(14, hp * 0.10));
        g += `<text x="${cx}" y="${(tTop + tBot) / 2 + fs * 0.36}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="#fff" stroke="#0d3550" stroke-width="2.4" paint-order="stroke" stroke-linejoin="round">${d.age}</text>`;
      }
    } else {
      g += `<text x="${cx}" y="${yB - 8}" text-anchor="middle" font-size="11" fill="#9db6c2">—</text>`;
    }
    g += `<text transform="translate(${cx - 4},${yB + 8}) rotate(90)" font-size="11" fill="${sel ? "#0a2e41" : "#5f8798"}" font-weight="${sel ? 700 : 400}">${esc(lab(d))}</text></g>`;
    return g;
  };

  let html = "";
  for(let r = 0; r < rows; r++){
    const part = list.slice(r * per, (r + 1) * per);
    const x2 = LEFT + per * slotW;
    let svg = `<svg viewBox="0 0 ${W} ${rowH}" role="img" aria-label="身長くらべ">`;
    [100, 150, 200].forEach(cm => {
      const y = yB - cm * s;
      svg += `<line x1="${LEFT}" x2="${x2}" y1="${y}" y2="${y}" stroke="#b5d5e1" stroke-dasharray="4 4"/><text x="${x2 + 6}" y="${y + 3.5}" font-size="10" fill="#6a93a5">${cm}cm</text>`;
    });
    svg += `<line x1="${LEFT}" x2="${x2}" y1="${yB}" y2="${yB}" stroke="#6d94a6" stroke-width="1.5"/>`;
    part.forEach((d, i) => { svg += fig(d, LEFT + (i + 0.5) * slotW); });
    html += svg + "</svg>";
  }
  box.innerHTML = html;

  const sel = D.find(d => d.ho === state.hSel);
  $("#hpanel").innerHTML = sel
    ? `<b>HO${sel.ho} ${esc(sel.pc)}</b><span>${esc(sel.sex)} ／ ${sel.age}歳 ／ ${esc(hText(sel))} ／ SIZ ${sel.st.SIZ}</span>${catHtml(sel)}<button class="chip" id="h-open">詳細を開く</button>`
    : '<span style="color:var(--muted)">人型をクリックすると、そのHOの性別・年齢・身長が出ます。</span>';
  const miss = D.filter(d => hNum(d) === null);
  $("#hnote").textContent = miss.length
    ? "身長が数値で入っていない" + miss.length + "名(" + miss.map(d => "HO" + d.ho + (d.h ? "「" + d.h + "」" : "")).join("・") + ")は空欄にしています。入力されたら人型が出ます。"
    : "";
}
$("#main").addEventListener("change", e => { if(e.target.id === "h-age"){ state.hAge = e.target.checked; drawHeight(); } });
let hResizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(hResizeTimer);
  hResizeTimer = setTimeout(() => { if(state.page === "height" && $("#hchart")) drawHeight(); }, 120);
});
document.addEventListener("keydown", e => {
  const f = e.target.closest && e.target.closest("[data-hsel]");
  if(f && openHo === null && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); state.hSel = parseInt(f.dataset.hsel, 10); drawHeight(); }
});
function render(){
  current = getList();
  const chars = state.page === "chars";
  document.body.dataset.page = state.page;
  document.body.dataset.view = chars ? state.view : "";
  $("#sort").value = state.sort;
  document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-selected", String(b.dataset.p === state.page)));
  const n = [state.sex, state.cat, ...(chars ? [state.range, state.trait] : [])].filter(v => v !== "all").length;
  $("#ftoggle").textContent = "絞り込み" + (n ? " (" + n + ")" : "") + " ▾";
  $("#count").textContent = current.length;
  $("#total").textContent = D.length;
  const main = $("#main");
  saveUi();
  if(state.page === "reports"){ main.innerHTML = reportsHtml(); drawReports(); return; }
  if(state.page === "board"){ main.innerHTML = boardHtml(); syncHoSel(); drawBoard(); return; }
  if(state.page === "receipt"){ main.innerHTML = ""; return; }   // 戦闘レシートは js/receipt.js が #rcp に描く
  if(!current.length){ main.innerHTML = '<div class="empty">条件に合うキャラクターがいません</div>'; return; }
  main.innerHTML = state.page === "height" ? heightHtml()
    : !chars ? tableHtml(current)
    : state.view === "table" ? charTableHtml(current)
    : `<div class="grid${state.cols !== "auto" ? " fixed" : ""}"${state.cols !== "auto" ? ` style="--cols:${state.cols}"` : ""}>${current.map(cardHtml).join("")}</div>`;
  if(state.page === "height") drawHeight();
  syncHurt(true);
  freezeTables();
  saveUi();
}
/* 表の固定: 見出しの2段目を1段目の下に、HO〜PC名の列を左に固定する(スマホではHOの列だけ) */
function freezeTables(){
  document.querySelectorAll(".tablewrap table").forEach(t => {
    const head = t.tHead; if(!head) return;
    const h1 = head.rows[0], h2 = head.rows[1];
    t.querySelectorAll(".fz").forEach(c => { c.classList.remove("fz", "fz-last"); c.style.left = ""; });
    const top2 = h1.getBoundingClientRect().height;
    [...h1.cells].forEach(c => { c.style.top = "0px"; });
    if(h2) [...h2.cells].forEach(c => { c.style.top = top2 + "px"; });
    let n = 1;
    if(innerWidth > 700){ const i = [...h1.cells].findIndex(c => c.textContent.trim().startsWith("PC名")); if(i >= 0) n = i + 1; }
    const body = t.tBodies[0]; if(!body) return;
    const ref = [...body.rows].find(r => !r.hidden); if(!ref) return;
    const lefts = []; let x = 0;
    for(let i = 0; i < n && i < ref.cells.length; i++){ lefts.push(x); x += ref.cells[i].getBoundingClientRect().width; }
    const apply = cells => lefts.forEach((l, i) => { const c = cells[i]; if(!c) return; c.classList.add("fz"); c.style.left = l + "px"; if(i === lefts.length - 1) c.classList.add("fz-last"); });
    apply([...h1.cells]);
    [...body.rows].forEach(r => apply([...r.cells]));
  });
}
let fzTimer;
window.addEventListener("resize", () => { clearTimeout(fzTimer); fzTimer = setTimeout(freezeTables, 120); });
if(document.fonts && document.fonts.ready) document.fonts.ready.then(freezeTables);
/* 入力欄の中で押し始めたクリックは、離した場所が行の上でもモーダルを開かない(文字を選ぶドラッグ対策) */
let downInField = false;
document.addEventListener("pointerdown", e => { downInField = !!(e.target.closest && e.target.closest("input, textarea, select, .lvc")); }, true);
$("#main").addEventListener("click", e => {
  const ff = e.target.closest("[data-fxf]");
  if(ff){                                                     // 付いている → 付いていない → 解除
    const k = ff.dataset.fxf;
    if(state.fxF.includes(k)){ state.fxF = state.fxF.filter(x => x !== k); state.fxN = [...state.fxN, k]; }
    else if(state.fxN.includes(k)) state.fxN = state.fxN.filter(x => x !== k);
    else state.fxF = [...state.fxF, k];
    render(); return;
  }
  if(e.target.closest(".lvc, button.fx, .fx-jk, .fx-cnt") || downInField) return;   // 入力欄や付与・補の操作ではキャラのモーダルを開かない
  const hs = e.target.closest("[data-hsort]");
  if(hs){ state.hSort = hs.dataset.hsort; render(); return; }
  const hf = e.target.closest("[data-hsel]");
  if(hf){ state.hSel = parseInt(hf.dataset.hsel, 10); drawHeight(); return; }
  if(e.target.closest("#h-open")){ if(state.hSel !== null) openModal(state.hSel); return; }
  const gt = e.target.closest("[data-grpt], th[data-grp]");
  if(gt){
    const g = gt.dataset.grpt || gt.dataset.grp;
    if(g === "edit") state.edit = !state.edit; else if(g === "hurtHp") state.hurtHp = !state.hurtHp; else if(g === "hurtMp") state.hurtMp = !state.hurtMp; else if(g === "ini") state.showIni = !state.showIni; else if(g === "cat") state.showCat = !state.showCat; else if(g === "san") state.showSan = !state.showSan; else if(g === "hm") state.showHm = !state.showHm; else if(g === "fxg") state.showFx = !state.showFx; else if(g === "st") state.showSt = !state.showSt; else state.showSk = !state.showSk;
    render(); return;
  }
  const ch = e.target.closest("th[data-cs]");
  if(ch){
    const m = CHAR_SORT[ch.dataset.cs], i = m.indexOf(state.sort);
    state.sort = m[(i + 1) % m.length];
    render(); return;
  }
  const h = e.target.closest("[data-sk]");
  if(h){
    const k = h.dataset.sk;
    state.skSort = state.skSort.key === k
      ? { key:k, dir:-state.skSort.dir }
      : { key:k, dir:(k === "ho" || k === "pc") ? 1 : -1 };
    render(); return;
  }
  const el = e.target.closest("[data-ho]");
  if(el) openModal(parseInt(el.dataset.ho, 10));
});

/* ===== 表のドラッグスクロール(マウス用。タッチは標準スクロール) =====
   #main に一度だけ委譲するので、再描画で表が作り直されても効く。移動が4px未満ならクリック扱い */
(function(){
  let wrap = null, sx = 0, sy = 0, sl = 0, st = 0, moved = false, suppress = false;
  function stop(){
    window.removeEventListener("mousemove", onMove, true);
    window.removeEventListener("mouseup", onUp, true);
    window.removeEventListener("blur", onUp);
    if(wrap) wrap.classList.remove("dragging");
    if(moved){ suppress = true; setTimeout(() => { suppress = false; }, 0); }
    wrap = null; moved = false;
  }
  function onMove(e){
    if(!wrap) return;
    if(e.buttons === 0){ stop(); return; }                 // ボタンを離したのを取りこぼした場合
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if(!moved){
      if(Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
      moved = true; wrap.classList.add("dragging");
      const sel = window.getSelection && window.getSelection(); if(sel) sel.removeAllRanges();
    }
    wrap.scrollLeft = sl - dx;
    if(wrap.scrollHeight > wrap.clientHeight) wrap.scrollTop = st - dy;
    e.preventDefault();
  }
  function onUp(){ stop(); }
  document.addEventListener("mousedown", e => {
    if(e.button !== 0 || !e.target.closest) return;
    if(e.target.closest("input, select, textarea, button, label")) return;   // 入力欄は普通に操作できるように
    const w = e.target.closest(".dragscroll");
    if(!w || w.scrollWidth <= w.clientWidth) return;
    const r = w.getBoundingClientRect();
    if(e.clientX - r.left - w.clientLeft > w.clientWidth || e.clientY - r.top - w.clientTop > w.clientHeight) return; // 標準スクロールバー上は触らない
    wrap = w; sx = e.clientX; sy = e.clientY; sl = w.scrollLeft; st = w.scrollTop; moved = false;
    e.preventDefault();                                      // 文字選択・ネイティブドラッグの開始を止める
    window.addEventListener("mousemove", onMove, true);
    window.addEventListener("mouseup", onUp, true);
    window.addEventListener("blur", onUp);
  });
  window.addEventListener("click", e => { if(suppress){ e.stopPropagation(); e.preventDefault(); suppress = false; } }, true);
})();

/* ===== 詳細モーダル ===== */
function skillHtml(d){
  const rows = [];
  if(d.ex !== null) rows.push({l:"列名なし", n:d.ex, def:false, raw:String(d.ex)});
  SKL.forEach(l => { const e = skEff(d, l); if(e.n !== null || e.raw !== "") rows.push({l, ...e}); });
  if(d.nego) rows.push({l:"交渉・" + d.nego.n, n:d.nego.v, def:false, raw:String(d.nego.v)});
  const grid = rows.map(r => `<div class="skrow${r.def ? " def" : (r.n === null ? " off" : "")}"><span class="skn">${esc(r.l)}</span><span class="bar"><i style="width:${Math.min(r.n ?? 0,100)}%"></i></span><span class="skv">${r.n === null ? esc(skShow(r.raw)) : r.n}${r.edited ? `<small class="cs" title="CSの値">${esc(String(csText(r)))}</small>` : ""}</span></div>`).join("");
  const ho = d.hn ? `<dl style="margin:12px 0 0"><dt>HO推奨技能</dt><dd>${esc(d.hn)}${d.hv !== null ? ` <b>${d.hv}</b>` : ""}</dd></dl>` : "";
  const memo = d.sm ? `<div class="skmemo">${esc(d.sm)}</div>` : "";
  const L = liveOf(d.ho), ind = indOf(L.base);
  const lvm = `<div class="lvm">現在SAN <b>${L.san === null ? "—" : L.san}</b> ／ 不定ライン <b>${ind === null ? "—" : ind}</b>${L.insane ? ` ／ <b class="bad">発狂中${L.insR === null || L.insR === undefined ? "" : L.insR > 0 ? `(残り${L.insR}R)` : "(ラウンド終了)"}</b>` : ""}</div><div class="lvm">HP <b>${L.hp === null ? "—" : L.hp}/${L.hpMax === null ? "—" : L.hpMax}</b> ／ MP <b>${L.mp === null ? "—" : L.mp}/${L.mpMax === null ? "—" : L.mpMax}</b></div>`
    + (() => {                                                   // 付与・装甲・HO補正(あるものだけ)
      const parts = [];
      if((L.fx || []).length) parts.push(`付与 ${(L.fx || []).map(k => `<b class="fx on fx-${k}" style="${fxStyle(k)}" title="${esc(fxTip(fxDef(k)))}">${k}</b>${esc(fxDef(k).n)}`).join("　")}`);
      if(L.armor) parts.push(`装甲 <b>${esc(L.armor)}</b>`);
      if(L.maru) parts.push(`〇 <b>${L.maru}</b>`);
      if(CNT_DEFS[d.ho] && L.stk) parts.push(`${CNT_DEFS[d.ho].n} <b>${L.stk}</b>`);
      if(d.ho === 10 && (L.jk || []).length) parts.push(`取った能力 <b>${L.jk.map(n => "HO" + n).join("・")}</b>`);
      if(L.note) parts.push(`HO補正 <b class="lvm-note">${esc(L.note)}</b>`);
      return parts.length ? `<div class="lvm">${parts.join(" ／ ")}</div>` : "";
    })();
  return `<div class="sec">ステータス</div>${lvm}<div class="stg">${STK.map(k => `<div><i>${k}</i><b>${d.st[k] === null ? "—" : d.st[k]}</b></div>`).join("")}</div><div class="sec">技能 <span class="def" style="letter-spacing:0">(薄いグレー=初期値)</span></div><div class="skgrid">${grid}</div>${ho}${memo}`;
}
function modalHtml(d){
  const ranges = d.range.length ? d.range.map(esc).join(" / ") : "—";
  const song = d.song
    ? (safeUrl(d.song.u)
        ? `<a href="${esc(safeUrl(d.song.u))}" target="_blank" rel="noopener noreferrer">${esc(songLabel(d.song))}</a>`
        : esc(songLabel(d.song)))
    : "—";
  const notes = d.notes.length
    ? `<ul class="notes">${d.notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul>` : '<span style="color:var(--muted)">未記入</span>';
  return `${portraitHtml(d)}<button class="btn close" id="m-close" aria-label="閉じる">✕</button>
    <div class="mscroll">
    ${hoLine(d, true)}
    <h2 id="m-title">${esc(d.pc)}</h2>
    <div class="sub">${esc(d.pcKana || "")}${d.pcKana ? " ・ " : ""}PL: ${esc(d.pl)}</div>
    <div class="meta">${sexPill(d)}<span class="pill">${d.age}歳</span><span class="pill">${esc(hText(d))}</span></div>
    <dl>
      <dt>能力カテゴリ</dt><dd>${catHtml(d) || "—"}</dd>
      <dt>武器</dt><dd>${esc(d.weapon || "—")}</dd>
      <dt>射程</dt><dd>${ranges}</dd>
      <dt>特徴表</dt><dd>${esc(d.trait || "—")}</dd>
      <dt>文字色</dt><dd>${swatch(d)}</dd>
      <dt>イメソン</dt><dd>${song}</dd>
    </dl>
    <div class="sec">見た目・性格 etc.</div>
    ${notes}
    ${skillHtml(d)}
    <div class="nav">
      <button class="btn" id="m-prev">← 前へ</button>
      <span class="m-acts"><button class="btn" id="m-report" title="このHOのデータの間違いを報告する">報告する</button><span id="m-pt"></span></span>
      <button class="btn" id="m-next">次へ →</button>
    </div>
    </div>`;
}
function setOverlay(open){
  $("#overlay").classList.toggle("open", open);
  document.documentElement.classList.toggle("modal-open", open);
}
function openModal(ho){
  const d = D.find(x => x.ho === ho); if(!d) return;
  openHo = ho;
  const m = $("#modal");
  m.style.setProperty("--c", accent(d));
  m.innerHTML = modalHtml(d);
  drawPortraitBtns();
  setOverlay(true);
  history.replaceState(null, "", "#HO" + ho);
  $("#m-close").focus();
}
function closeModal(){
  setOverlay(false);
  openHo = null;
  history.replaceState(null, "", location.pathname + location.search + PAGE_HASH[state.page] + (state.page === "board" && state.bdTag ? "?tag=" + encodeURIComponent(state.bdTag) : ""));
}
function step(dir){
  const list = current.length ? current : D;
  const i = list.findIndex(x => x.ho === openHo);
  const n = list[(i + dir + list.length) % list.length];
  if(n) openModal(n.ho);
}
$("#overlay").addEventListener("click", e => {
  if(e.target.id === "overlay" || e.target.id === "m-close") closeModal();
  else if(e.target.id === "m-report"){ const ho = openHo; closeModal(); state.rpHo = ho; setPage("reports"); }
  else if(e.target.id === "m-ptreset") resetPortrait();
  else if(e.target.id === "m-prev") step(-1);
  else if(e.target.id === "m-next") step(1);
});
/* スマホ: モーダル上で左右にスワイプすると前後のキャラへ */
let swipe = null;
$("#modal").addEventListener("touchstart", e => { const t = e.touches[0]; swipe = { x:t.clientX, y:t.clientY }; }, { passive:true });
$("#modal").addEventListener("touchend", e => {
  if(!swipe) return;
  const t = e.changedTouches[0], dx = t.clientX - swipe.x, dy = t.clientY - swipe.y;
  swipe = null;
  if(Math.abs(dx) > 70 && Math.abs(dy) < 45) step(dx < 0 ? 1 : -1);
}, { passive:true });
document.addEventListener("keydown", e => {
  if(openHo === null) return;
  if(e.key === "Escape") closeModal();
  else if(e.key === "ArrowLeft") step(-1);
  else if(e.key === "ArrowRight") step(1);
});
window.addEventListener("hashchange", () => {
  const m = /^#HO(\d+)$/.exec(location.hash);
  if(m) openModal(parseInt(m[1], 10));
  else {
    const p = (location.hash === "#data" || location.hash === "#skills") ? "skills" : location.hash === "#height" ? "height" : location.hash === "#receipt" ? "receipt" : location.hash === "#reports" ? "reports" : location.hash.startsWith("#board") ? "board" : "chars";
    if(p === "board"){ const m2 = /[?&]tag=([^&]*)/.exec(location.hash); const tg = m2 ? tagKey(decodeURIComponent(m2[1])) : ""; if(tg !== state.bdTag){ state.bdTag = tg; if(state.page === "board") drawBoard(); } }
    if(openHo !== null) { setOverlay(false); openHo = null; }
    if(p !== state.page){ state.page = p; render(); }
  }
});

/* ===== 表示状態の保存(並び替え・表示/非表示・絞り込みなど。リロードしても前回のまま) =====
   検索の文字・編集モード・開いているモーダルなどは保存しない */
const UI_KEY = "roado-ui-v1";
const UI_KEYS = ["view", "sex", "range", "cat", "trait", "sort", "cols", "skSort", "hSort", "hAge", "showSt", "showSk", "showIni", "showCat", "showSan", "showHm", "showFx", "hurtHp", "hurtMp", "fxF", "fxN", "bdCat", "bdHo"];
function saveUi(){
  const o = {}; UI_KEYS.forEach(k => { o[k] = state[k]; });
  try { localStorage.setItem(UI_KEY, JSON.stringify(o)); } catch(e){}
}
function loadUi(){
  let o; try { o = JSON.parse(localStorage.getItem(UI_KEY) || "null"); } catch(e){ return; }
  if(!o || typeof o !== "object") return;
  const optOk = (sel, v) => [...$(sel).options].some(x => x.value === v);
  UI_KEYS.forEach(k => {
    const v = o[k]; if(v === undefined || typeof v !== typeof state[k]) return;
    if(k === "skSort"){ if(v && typeof v.key === "string" && (v.dir === 1 || v.dir === -1)) state.skSort = { key:v.key, dir:v.dir }; return; }
    if(k === "sort" && !optOk("#sort", v)) return;
    if(k === "cols" && !optOk("#cols", v)) return;
    if(k === "trait" && !optOk("#trait", v)) return;
    if(k === "cat" && v !== "all" && !CATS.some(c => c.k === v)) return;
    if(k === "bdCat" && v !== "all" && !BD_CATS.includes(v)) return;
    if(k === "fxF" || k === "fxN"){ if(Array.isArray(v)) state[k] = v.filter(x => FXF_KEYS().includes(x)); return; }
    state[k] = v;
  });
  // 画面上のボタン・選択欄を、読み込んだ状態に合わせる
  syncChips($("#g-sex"), "sex"); syncChips($("#g-range"), "range"); syncChips($("#g-cat"), "cat");
  $("#trait").value = state.trait; $("#sort").value = state.sort; $("#cols").value = state.cols;
  $("#g-view").querySelectorAll(".chip").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.v === state.view)));
}

/* ===== 初期化 ===== */
loadUi();
if(location.hash === "#data" || location.hash === "#skills") state.page = "skills";   // #skills は旧URL(ブックマーク用に残す)
else if(location.hash === "#height") state.page = "height";
else if(location.hash === "#receipt") state.page = "receipt";
else if(location.hash === "#reports") state.page = "reports";
else if(location.hash.startsWith("#board")){ state.page = "board"; const m = /[?&]tag=([^&]*)/.exec(location.hash); if(m) try { state.bdTag = tagKey(decodeURIComponent(m[1])); } catch(e){} }
render();
drawReports();
document.getElementById("lhelp").innerHTML = LOGIN_HELP;
drawNewsBadge();
drawNameBtn();
drawLogin();
drawFooter();
(function(){ const m = /^#HO(\d+)$/.exec(location.hash); if(m) openModal(parseInt(m[1], 10)); })();
