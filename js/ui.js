// OUTLIVE 100 — 메뉴와 창 (타이틀, 난이도, 오프닝, 가방, 제작, 은신처, 도감, 일지, 죽음, 엔딩)
import { DIFFICULTY, ITEMS, RECIPES, UPGRADES, ROLES, SKILLS, ZOMBIES, OPENING, CHAPTERS, TOTAL_DAYS } from './data.js';
import { G, toast, addItem, invSize, countItem, addStorage, stackOf } from './state.js';
import { iconURL, sprite } from './gfx.js';
import { newGame, loadGame, hasSave, saveInfo, loadMeta, saveMeta, craft, canCraft, buildUpgrade, upgradeCost, setRole, trade, startSleep, canSleep, respawn, deathInfo, ZNAME, finishTutorial } from './systems.js';
import { consume } from './player.js';
import { sfx, initAudio, setSound, soundOn, setAmbient } from './audio.js';
import { resetMini } from './render.js';
import { hasAll } from './state.js';

const ui = () => document.getElementById('ui');
let cur = null, data = null, selSlot = null, helpTab = 'goal', slide = 0;

export function panelOpen() { return !!cur; }
export function currentPanel() { return cur; }

function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function needStr(need) { return Object.entries(need).map(([id, n]) => { const have = countItem(id, true); return `<span class="need ${have >= n ? 'ok' : 'no'}"><img src="${iconURL(id, 2)}">${ITEMS[id].ko} ${have}/${n}</span>`; }).join(''); }
const spriteUrl = {};
function sprURL(id, s = 4) { const k = id + s; if (spriteUrl[k]) return spriteUrl[k]; const src = sprite(id, 'down', 0); const cv = document.createElement('canvas'); cv.width = src.width * s; cv.height = src.height * s; const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(src, 0, 0, cv.width, cv.height); return (spriteUrl[k] = cv.toDataURL()); }

export function show(name, d) {
  cur = name; data = d; selSlot = null;
  if (G.mode === 'play') G.mode = 'panel';
  render();
}
export function close() {
  cur = null; data = null; ui().innerHTML = ''; ui().className = '';
  if (G.mode === 'panel') G.mode = 'play';
}
export function refresh() { if (cur) render(); }

function render() {
  const el = ui();
  const f = PANELS[cur];
  if (!f) { el.innerHTML = ''; return; }
  el.className = 'show p-' + cur;
  el.innerHTML = f(data);
}

// ---------- 창들 ----------
const PANELS = {
  title() {
    const info = saveInfo(), meta = loadMeta();
    return `<div class="title-screen">
      <div class="logo"><div class="logo-main">OUTLIVE <span>100</span></div><div class="logo-sub">무너진 도시에서 100일</div></div>
      <div class="menu">
        ${info ? `<button data-act="continue" class="primary">이어하기 <small>${info.endless ? '무한 모드 · ' : ''}${info.diff} · ${info.day}일째 아침</small></button>` : ''}
        <button data-act="newgame" class="${info ? '' : 'primary'}">새 게임</button>
        <button data-act="endless" ${meta.endless ? '' : 'disabled'}>무한 모드 ${meta.endless ? (meta.best ? `<small>최고 기록 ${Math.max(0, ...Object.values(meta.best || { a: 0 }))}일</small>` : '') : '<small>엔딩을 보면 열려요</small>'}</button>
        <button data-act="help">게임 설명</button>
        <button data-act="settings">설정</button>
      </div>
      <div class="foot">이어하기는 매일 아침 자동 저장된 지점부터 시작해요</div>
    </div>`;
  },
  diff(d) {
    return `<div class="box wide"><h2>${d && d.endless ? '무한 모드 — ' : ''}난이도 선택</h2>
      <div class="cards">${Object.entries(DIFFICULTY).map(([k, v]) => `<button class="card diff-${k}" data-act="pickdiff" data-k="${k}"><b>${v.ko}</b><p>${v.desc}</p></button>`).join('')}</div>
      <p class="hint">${d && d.endless ? '무한 모드는 다시 살아날 수 없어요. 며칠까지 버티는지 기록에 도전하세요.' : '100일 동안 살아남으세요. 10일마다 체크포인트가 저장돼요.'} 난이도는 도중에 바꿀 수 없어요.</p>
      ${hasSave() ? '<p class="warn">새 게임을 시작하면 지금 저장된 게임이 지워져요.</p>' : ''}
      <button data-act="back">뒤로</button></div>`;
  },
  opening() {
    const s = OPENING[slide];
    const pics = ['art/scene.png', 'art/ingame/wanderer.png', 'art/ingame/drowned.png', 'art/ingame/player.png'];
    return `<div class="opening" data-act="nextslide"><img class="pic" src="${pics[slide]}"><div class="otext"><h2>${s.t}</h2><p>${s.s}</p></div>
      <div class="onav">${OPENING.map((_, i) => `<i class="${i === slide ? 'on' : ''}"></i>`).join('')}</div>
      <button class="skip" data-act="skipopening">건너뛰기 ▶▶</button><div class="tap">화면을 누르면 계속</div></div>`;
  },
  pause() {
    return `<div class="box"><h2>일시정지</h2><div class="menu">
      <button data-act="close" class="primary">계속하기</button>
      <button data-act="inv">가방</button><button data-act="map">지도</button><button data-act="journal">생존 일지</button>
      <button data-act="help">게임 설명</button><button data-act="settings">설정</button>
      <button data-act="quit">타이틀로 나가기</button></div>
      <p class="hint">나가면 오늘(${G.day}일) 아침 자동 저장 지점부터 이어서 할 수 있어요.</p></div>`;
  },
  settings() {
    return `<div class="box"><h2>설정</h2><div class="menu">
      <button data-act="sound">소리: ${soundOn() ? '켜짐' : '꺼짐'}</button>
      <button data-act="resettut">튜토리얼 다시 보기 ${loadMeta().tutorialDone ? '' : '(켜져 있음)'}</button>
      <button data-act="wipe" class="danger">모든 기록 지우기</button>
      <button data-act="back">뒤로</button></div></div>`;
  },
  help() {
    const tabs = { goal: '목표', keys: '조작법', survive: '생존 방법', zombies: '좀비 도감', craft: '제작법', shelter: '은신처' };
    return `<div class="box wide tall"><h2>게임 설명</h2>
      <div class="tabs">${Object.entries(tabs).map(([k, v]) => `<button data-act="tab" data-k="${k}" class="${helpTab === k ? 'on' : ''}">${v}</button>`).join('')}</div>
      <div class="tabbody">${HELP[helpTab]()}</div>
      <button data-act="back">닫기</button></div>`;
  },
  inv() { return invPanel(false); },
  storage() { return invPanel(true); },
  craft() {
    const lv = G.shelter.lv.bench;
    return `<div class="box wide tall"><h2>작업대 <small>레벨 ${lv}</small></h2><p class="hint">가방과 보관함의 재료를 함께 써요. 제작 기술이 높으면 재료를 아낄 때가 있어요.</p>
      <div class="list">${RECIPES.map((r, i) => { const ok = canCraft(r), locked = r.lv > lv; return `<div class="row ${locked ? 'locked' : ''}"><img class="big" src="${iconURL(r.out)}"><div class="info"><b>${ITEMS[r.out].ko}${r.n > 1 ? ' ×' + r.n : ''}</b><small>${ITEMS[r.out].desc}</small><div>${locked ? `<span class="need no">작업대 레벨 ${r.lv} 필요</span>` : needStr(r.need)}</div></div><button data-act="craft" data-i="${i}" ${ok ? '' : 'disabled'}>만들기</button></div>`; }).join('')}</div>
      <button data-act="close">닫기</button></div>`;
  },
  plan() {
    const comps = G.companions.filter(c => c.state === 'home');
    return `<div class="box wide tall"><h2>은신처 계획표</h2><p class="hint">시설을 짓고 강화해요. 재료는 가방과 보관함에서 함께 써요.</p>
      <div class="list">${Object.entries(UPGRADES).map(([k, u]) => { const lv = G.shelter.lv[k], cost = upgradeCost(k); return `<div class="row"><div class="lvl">${lv}/${u.max}</div><div class="info"><b>${u.ko}</b><small>${lv > 0 ? '현재: ' + u.desc[lv] : '아직 없음'}${cost ? ` → 다음: ${u.desc[lv + 1]}` : ''}</small><div>${cost ? needStr(cost) : '<span class="need ok">최고 레벨</span>'}</div></div>${cost ? `<button data-act="build" data-k="${k}" ${hasAll(cost, true) ? '' : 'disabled'}>${lv ? '강화' : '짓기'}</button>` : ''}</div>`; }).join('')}</div>
      ${comps.length ? `<h3>동료</h3><div class="list">${comps.map(c => compRow(c)).join('')}</div>` : ''}
      <button data-act="close">닫기</button></div>`;
  },
  comp(c) { return `<div class="box"><h2>${c.name}</h2><img class="spr" src="${sprURL(c.id, 6)}"><p class="hint">체력 ${Math.round(c.hp)}/${c.maxHp} · 지금 역할: <b>${ROLES[c.role].ko}</b></p><div class="list">${compRow(c)}</div><button data-act="close">닫기</button></div>`; },
  trader(t) {
    return `<div class="box wide"><h2>떠돌이 상인</h2><p class="hint">"좋은 물건 있어요. 저녁엔 떠날 거예요." (가방과 보관함의 물건으로 거래)</p>
      <div class="list">${t.offers.map((o, i) => `<div class="row"><div class="info"><div>${needStr(o.give)}</div><div class="arrow">→ ${Object.entries(o.get).map(([id, n]) => `<span class="need ok"><img src="${iconURL(id, 2)}">${ITEMS[id].ko} ×${n}</span>`).join('')}</div></div><button data-act="trade" data-i="${i}" ${hasAll(o.give, true) ? '' : 'disabled'}>거래</button></div>`).join('')}</div>
      <button data-act="close">닫기</button></div>`;
  },
  sleep() {
    const night = G.time >= 210;
    return `<div class="box"><h2>침대</h2><p>${night ? '밤새 잠을 자면 시간이 빨리 흘러요. 바리케이드가 부서지거나 좀비가 들어오면 깨요.' : '피로가 풀릴 때까지 잠을 자요. 시간이 빨리 흘러요.'}</p>
      <p class="hint">피로 ${Math.round(G.player.fatigue)} / 100</p>
      <div class="menu"><button data-act="dosleep" class="primary">잠자기</button><button data-act="close">취소</button></div></div>`;
  },
  journal() {
    const j = G.journal;
    const cur = { ch: G.chapter, title: CHAPTERS[G.chapter]?.ko || '무한', day: G.day, kills: G.chapterKills, log: G.chapterLog.slice(-8), now: true };
    const all = [...j, cur];
    return `<div class="box wide tall"><h2>생존 일지</h2>
      <div class="stats"><span>처치 <b>${G.stats.kills}</b></span><span>제작 <b>${G.stats.crafted}</b></span><span>구출 <b>${G.stats.rescued}</b></span><span>이동 <b>${(G.dist / 16 / 1000 * 2).toFixed(1)}km</b></span></div>
      <div class="skills">${Object.entries(SKILLS).map(([k, s]) => `<span>${s.ko} Lv.${G.skills[k].lv}</span>`).join('')}</div>
      <div class="list">${all.slice().reverse().map(e => `<div class="entry"><b>${e.now ? '지금 · ' : ''}${e.ch}장 ${e.title}</b> <small>${e.now ? `${e.day}일째` : `${e.day}일까지`} · 좀비 ${e.kills}마리 처치</small>${e.log.length ? `<ul>${e.log.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</div>
      <button data-act="close">닫기</button></div>`;
  },
  dead() {
    const i = deathInfo();
    return `<div class="box center dead"><h2>쓰러졌어요...</h2><p>${G.day}일째 ${G.endless ? '— 무한 모드 기록 ' + G.day + '일' : ''}</p><p class="hint">${i.text}</p><button data-act="respawn" class="primary">${i.btn}</button>${G.endless ? '' : '<button data-act="quit">타이틀로</button>'}</div>`;
  },
  ending() {
    const ok = G.ending === 'rescue';
    const alive = G.companions.filter(c => c.state === 'home').map(c => c.name);
    return `<div class="ending ${ok ? 'good' : 'bad'}"><h1>${ok ? '구조' : '지나간 헬기'}</h1>
      <p>${ok ? '100일째 밤이 지나고, 새벽 하늘에서 헬기 소리가 들렸다.<br>무전기 신호를 따라 내려온 구조대가 우리를 태웠다.' : '100일째 아침, 헬기 소리가 멀리서 들렸다가 사라졌다.<br>무전기로 신호를 보내지 못해서 구조대는 우리를 찾지 못했다.'}</p>
      ${alive.length ? `<p>${alive.join(', ')}도 함께${ok ? ' 살아남았다.' : ' 기다리고 있다.'}</p>` : ''}
      <div class="stats"><span>난이도 <b>${G.diff.ko}</b></span><span>처치 <b>${G.stats.kills}</b></span><span>제작 <b>${G.stats.crafted}</b></span><span>구출 <b>${G.stats.rescued}</b></span></div>
      <p class="hint">${ok ? '축하해요! 무한 모드가 열렸어요.' : '무한 모드가 열렸어요. 다음엔 91일부터 무전기로 신호를 보내세요.'}</p>
      <button data-act="quit" class="primary">타이틀로</button></div>`;
  },
};

function compRow(c) {
  return `<div class="row"><img class="big" src="${sprURL(c.id, 3)}"><div class="info"><b>${c.name}</b><small>${ROLES[c.role].desc}</small></div><div class="roles">${Object.entries(ROLES).map(([k, r]) => `<button data-act="role" data-c="${c.k}" data-k="${k}" class="${c.role === k ? 'on' : ''}">${r.ko}</button>`).join('')}</div></div>`;
}

function slotHtml(s, i, extra = '') {
  if (!s) return `<div class="slot ${selSlot === i ? 'sel' : ''} ${extra}" data-act="slot" data-i="${i}"></div>`;
  const d = ITEMS[s.id];
  return `<div class="slot ${selSlot === i ? 'sel' : ''} ${extra}" data-act="slot" data-i="${i}" title="${d.ko}"><img src="${iconURL(s.id)}">${s.n > 1 ? `<b>${s.n}</b>` : ''}${d.dur ? `<i style="width:${Math.round(s.dur / d.dur * 100)}%"></i>` : ''}</div>`;
}
function invPanel(storage) {
  const p = G.player, n = invSize();
  const sel = selSlot !== null && selSlot < 100 ? p.inv[selSlot] : null;
  const d = sel ? ITEMS[sel.id] : null;
  let detail = '<p class="hint">칸을 눌러 물건을 고르고, 다른 칸을 누르면 자리를 바꿔요. 위의 6칸이 손에 드는 칸(핫바)이에요.</p>';
  if (storage) detail = '<p class="hint">가방 칸을 누르면 보관함에 넣고, 보관함 물건을 누르면 가방으로 가져와요.</p>';
  if (sel && !storage) {
    const usable = ['food', 'drink', 'med'].includes(d.type);
    detail = `<div class="detail"><img class="big" src="${iconURL(sel.id)}"><div><b>${d.ko}</b>${sel.n > 1 ? ` ×${sel.n}` : ''}<small>${d.desc}${d.dmg ? ` · 공격력 ${d.dmg}${d.pellets ? '×' + d.pellets : ''}` : ''}${d.dur ? ` · 내구도 ${sel.dur}/${d.dur}` : ''}${d.ammo ? ` · 탄약 ${countItem(d.ammo)}` : ''}</small>
      <div class="acts">${usable ? `<button data-act="useitem">사용</button>` : ''}<button data-act="drop">버리기</button></div></div></div>`;
  }
  const st = Object.entries(G.shelter.storage).filter(([, v]) => v > 0);
  return `<div class="box wide tall"><h2>${storage ? '보관함' : '가방'} <small>${p.inv.filter(Boolean).length}/${n}칸</small></h2>
    <div class="invgrid hot">${p.inv.slice(0, 6).map((s, i) => slotHtml(s, i, i === p.sel ? 'cur' : '')).join('')}</div>
    <div class="invgrid">${p.inv.slice(6).map((s, i) => slotHtml(s, i + 6)).join('')}</div>
    ${detail}
    ${storage ? `<h3>보관함 (무제한)</h3><div class="invgrid store">${st.map(([id, v]) => `<div class="slot" data-act="take" data-id="${id}"><img src="${iconURL(id)}"><b>${v}</b></div>`).join('') || '<p class="hint">비어 있어요</p>'}</div>` : `<div class="skills">${Object.entries(SKILLS).map(([k, s]) => `<span title="${s.desc}">${s.ko} Lv.${G.skills[k].lv} <i style="width:${Math.round(G.skills[k].xp / (20 + G.skills[k].lv * 15) * 100)}%"></i></span>`).join('')}</div>`}
    <button data-act="close">닫기</button></div>`;
}

const HELP = {
  goal: () => `<h3>목표: 100일 살아남기</h3><ul>
    <li>하루는 5분이에요 (낮 3분 30초, 밤 1분 30초).</li>
    <li>낮에는 도시를 돌아다니며 물자를 모으고, 밤에는 은신처로 몰려오는 좀비를 막아요.</li>
    <li>10일마다 새 장이 시작되고 <b>체크포인트</b>가 저장돼요. 새 지역 문이 열리고 새 좀비가 나와요.</li>
    <li>매일 아침 자동 저장돼요. 게임을 끄고 다시 켜면 그날 아침부터 이어져요.</li>
    <li>죽으면: 쉬움은 그날 아침, 보통은 마지막 체크포인트, 어려움은 체크포인트 + 가방 물건 일부 잃음.</li>
    <li>50일째 밤에는 중간 보스, 100일째 밤에는 최종 보스가 와요.</li>
    <li><b>91일부터 은신처 무전기로 구조 신호</b>를 보내야 100일째 밤 뒤에 헬기가 와요. 무전기 부품은 군기지에 있어요.</li></ul>`,
  keys: () => `<div class="cols"><div><h3>PC</h3><ul>
    <li><b>WASD</b> 이동 · <b>마우스</b> 조준</li><li><b>클릭 / 스페이스</b> 공격·사용 (누르고 있으면 연사)</li><li><b>R</b> 재장전</li><li><b>1~6, 휠</b> 손에 든 물건 바꾸기</li>
    <li><b>E</b> 뒤지기·상호작용·수리</li><li><b>Shift</b> 달리기 (시끄러움) · <b>C</b> 웅크리기 (조용함)</li><li><b>F</b> 손전등 · <b>Tab/I</b> 가방 · <b>M</b> 지도 · <b>J</b> 일지 · <b>Esc</b> 메뉴</li></ul></div>
    <div><h3>모바일</h3><ul><li>왼쪽 아무 곳을 끌어서 <b>이동</b></li><li><b>사격</b>: 가까운 좀비를 자동으로 조준해요 · <b>장전</b>: 재장전</li><li><b>손</b>: 뒤지기·상호작용</li><li><b>달리기·웅크림</b>: 눌러서 켜고 끄기</li><li>아래 칸을 눌러 손에 든 물건 바꾸기</li></ul></div></div>`,
  survive: () => `<h3>생존 수치</h3><ul><li><b>배고픔·목마름</b>이 0이 되면 체력이 줄어요. 가방에서 먹고 마셔요.</li><li><b>피로</b>가 높으면 느려져요. 은신처 침대에서 자요. 커피로 잠깐 버틸 수 있어요.</li><li><b>감염</b>은 좀비에게 맞거나 독가스를 마시면 올라요. 100이 되면 체력이 계속 줄어요. 항생제로 낮춰요.</li></ul>
    <h3>좀비를 피하는 법</h3><ul><li>좀비는 <b>앞쪽만</b> 봐요. 뒤로 몰래 다가가 공격하면 <b>기습</b>으로 큰 피해!</li><li>좀비는 <b>소리</b>를 따라와요. 달리기·총소리는 크고, 웅크려 걸으면 조용해요.</li><li>빈 병을 던지면 깨지는 소리로 좀비를 다른 곳으로 유인할 수 있어요.</li><li>머리 위 <b>?</b>는 의심, <b>!</b>는 발견했다는 뜻이에요. 벽 뒤로 숨어 따돌리세요.</li><li>밤에는 시야가 좁아지지만 손전등을 켜면 좀비 눈에 더 잘 띄어요.</li></ul>
    <h3>무기</h3><ul><li>근접 무기는 쓸수록 닳아서 부서져요. 아래 막대가 내구도예요.</li><li>총은 탄창을 다 쓰면 재장전해요(R). 탄약은 상자와 쓰러진 좀비에게서 자주 나와요.</li><li>총소리는 커서 주변 좀비를 불러요. 몰려오는 무리를 한꺼번에 쓸어버리세요!</li><li>작업대에서 고철 1개로 권총탄 15발을 만들 수 있어요.</li></ul>`,
  zombies: () => `<div class="dex">${Object.entries(ZOMBIES).map(([k, z]) => { const seen = G.seen && G.seen.has(k); return `<div class="dexcard ${seen ? '' : 'unseen'}"><img src="${sprURL(k, 4)}"><b>${seen ? ZNAME[k] : '???'}</b><small>${seen ? z.weak : `${z.from < 99 ? z.from + '장부터 등장' : '보스'}`}</small></div>`; }).join('')}</div>`,
  craft: () => `<div class="list">${RECIPES.map(r => `<div class="row"><img class="big" src="${iconURL(r.out)}"><div class="info"><b>${ITEMS[r.out].ko}${r.n > 1 ? ' ×' + r.n : ''}</b> <small>작업대 ${r.lv}레벨</small><div>${Object.entries(r.need).map(([id, n]) => `<span class="need"><img src="${iconURL(id, 2)}">${ITEMS[id].ko} ${n}</span>`).join('')}</div></div></div>`).join('')}</div>`,
  shelter: () => `<ul><li><b>바리케이드</b>: 문과 창문을 막아요. 밤에 좀비가 부숴요. E로 나무판자를 써서 수리해요.</li>${Object.values(UPGRADES).map(u => `<li><b>${u.ko}</b>: ${u.desc.filter(Boolean).join(' → ')}</li>`).join('')}<li><b>동료</b>: 구조 요청을 받으면 지도에 파란 점이 떠요. 구출해서 은신처로 데려오면 농부·경비·제작자 역할을 맡길 수 있어요.</li><li><b>떠돌이 상인</b>과 <b>보급품</b>은 아침에 무작위로 찾아와요.</li></ul>`,
};

// ---------- 클릭 처리 ----------
export function initUI(handlers) {
  ui().addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    initAudio();
    const act = b.dataset.act;
    sfx.ui();
    handle(act, b.dataset, handlers);
  });
}

function handle(act, ds, H) {
  const p = G.player;
  switch (act) {
    case 'continue': if (loadGame()) { resetMini(); close(); G.mode = 'play'; setAmbient('wind'); toast(`${G.day}일째 아침부터 이어서 해요`, '#fff', 3); } break;
    case 'newgame': show('diff', { endless: false }); G.mode = 'title'; break;
    case 'endless': show('diff', { endless: true }); G.mode = 'title'; break;
    case 'pickdiff': {
      const endless = data && data.endless;
      newGame(ds.k, endless); resetMini();
      if (endless) { close(); G.mode = 'play'; setAmbient('wind'); G.banner = { title: '무한 모드', sub: '모든 지역이 열려 있어요. 얼마나 버틸 수 있을까요?', t: 5 }; }
      else { slide = 0; G.mode = 'cutscene'; cur = 'opening'; render(); }
      break;
    }
    case 'nextslide': if (++slide >= OPENING.length) startPlay(); else render(); break;
    case 'skipopening': startPlay(); break;
    case 'help': H.push(cur, data); show('help'); if (G.mode === 'panel' || G.mode === 'title') { } break;
    case 'settings': H.push(cur, data); show('settings'); break;
    case 'tab': helpTab = ds.k; render(); break;
    case 'back': H.back(); break;
    case 'close': close(); break;
    case 'sound': setSound(!soundOn()); render(); break;
    case 'resettut': { const m = loadMeta(); m.tutorialDone = false; saveMeta(m); toast('새 게임에서 튜토리얼이 다시 나와요', '#fff', 2); render(); break; }
    case 'wipe': if (confirm('저장된 게임과 기록을 모두 지울까요?')) { localStorage.removeItem('o100_day'); localStorage.removeItem('o100_cp'); localStorage.removeItem('o100_meta'); H.toTitle(); } break;
    case 'inv': show('inv'); break;
    case 'map': close(); H.openMap(); break;
    case 'journal': show('journal'); break;
    case 'quit': close(); H.toTitle(); break;
    case 'slot': {
      const i = +ds.i;
      if (cur === 'storage') { const s = p.inv[i]; if (s) { addStorage(s.id, s.n); p.inv[i] = null; } render(); break; }
      if (selSlot === null) { if (p.inv[i]) { selSlot = i; if (i < 6) p.sel = i; } }
      else if (selSlot === i) selSlot = null;
      else { const t = p.inv[i]; p.inv[i] = p.inv[selSlot]; p.inv[selSlot] = t; selSlot = null; }
      render(); break;
    }
    case 'take': { const id = ds.id, have = G.shelter.storage[id]; const left = addItem(id, have, {}); G.shelter.storage[id] = left; if (left > 0) toast('가방이 가득 찼어요', '#ffb0a0', 1.5); if (!G.shelter.storage[id]) delete G.shelter.storage[id]; render(); break; }
    case 'useitem': if (selSlot !== null) { consume(selSlot); if (!p.inv[selSlot]) selSlot = null; render(); } break;
    case 'drop': if (selSlot !== null) { const s = p.inv[selSlot]; G.drops.push({ id: s.id, n: s.n, dur: s.dur, x: p.x + Math.cos(p.aim) * 20, y: p.y + Math.sin(p.aim) * 20, t: 0, fullWarn: true }); p.inv[selSlot] = null; selSlot = null; render(); } break;
    case 'craft': craft(RECIPES[+ds.i]); render(); break;
    case 'build': buildUpgrade(ds.k); render(); break;
    case 'role': { const c = G.companions.find(c => c.k === +ds.c); setRole(c, ds.k); render(); break; }
    case 'trade': trade(data.offers[+ds.i]); render(); break;
    case 'dosleep': close(); startSleep(); break;
    case 'respawn': { const r = respawn(); close(); resetMini(); if (r === 'title') H.toTitle(); else G.mode = 'play'; break; }
  }
  function startPlay() { close(); G.mode = 'play'; setAmbient('wind'); G.banner = { title: '1장 · 적응', sub: CHAPTERS[1].intro, t: 6 }; }
}

export function openInteract(it) {
  const o = it.o;
  if (it.kind === 'comp') {
    if (o.state === 'trapped') return 'rescue';
    if (o.state === 'home') { show('comp', o); return; }
    toast(`${o.name}: "은신처로 데려가 주세요!"`, '#cfe8b0', 2); return;
  }
  if (it.kind === 'trader') { show('trader', o); return; }
  const use = o.type;
  if (use === 'bed') { if (canSleep()) show('sleep'); else toast('아직 졸리지 않아요 (피로 40 이상이거나 밤에 잘 수 있어요)', '#ccc', 2.5); return; }
  if (use === 'bench') { show('craft'); return; }
  if (use === 'storage') { show('storage'); return; }
  if (use === 'board_plan') { show('plan'); return; }
  if (use === 'radio') return 'radio';
  const info = { garden: '텃밭: 매일 아침 채소가 보관함에 들어와요', rain: '빗물 받이: 매일 아침 물이 보관함에 들어와요', generator: '발전기: 밤에 은신처 주변을 밝혀요', tower: '감시탑: 경비 동료가 올라가 좀비를 쏴요. 미니맵에 습격이 보여요' };
  toast(info[use] || '', '#cfe8b0', 2.5);
}
export { finishTutorial };
