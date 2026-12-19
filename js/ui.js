// OUTLIVE 100 — 메뉴와 화면들 (DOM)
import { DIFFICULTY, OPENING, CONTROLS_PC, CONTROLS_TOUCH, ZOMBIES, BOSSES, WEAPONS, CRAFTS, UPGRADES, SURVIVORS, RES, TOTAL_NIGHTS } from './data.js';
import { G, newRun, loadRun, hasSave, clearRun, startDay, nextMorning, continueEndless, retry, stat, loadMeta, feedFuel, craft, upgrade, canPay, costOf, has } from './game.js';
import { spriteURL } from './render.js';
import { sfx, setSound, soundOn } from './audio.js';
import { isTouch } from './input.js';

const ui = document.getElementById('ui');
export function hide() { ui.className = ''; ui.innerHTML = ''; }
function show(name, html) { ui.className = 'show p-' + name; ui.innerHTML = html; }
function on(sel, fn) { ui.querySelectorAll(sel).forEach(el => el.addEventListener('click', e => { e.stopPropagation(); sfx.ui(); fn(el, e); })); }
export function uiOpen() { return ui.classList.contains('show'); }
const costTxt = c => Object.entries(costOf(c)).map(([k, v]) => `<span class="need ${(G.run.stock[k] || 0) >= v ? 'ok' : 'no'}">${RES[k].ko} ${v}</span>`).join('');

// ---------- 타이틀 ----------
export function showTitle() {
  G.mode = 'title';
  const m = loadMeta();
  show('title', `<div class="title-screen">
    <div><div class="logo-main">OUTLIVE <span>100</span></div><div class="logo-sub">빛을 지키고 100번의 밤을 버텨라</div></div>
    <div class="menu">
      ${hasSave() ? '<button class="primary" data-a="cont">이어하기</button>' : ''}
      <button class="${hasSave() ? '' : 'primary'}" data-a="new">새 게임</button>
      <button data-a="help">조작법 · 도감</button>
      <button data-a="snd">소리: ${soundOn() ? '켜짐' : '꺼짐'}</button>
    </div>
    <div class="foot">${m.cleared ? '★ 100번째 밤 생존 성공 · ' : ''}${m.best ? `최고 기록 ${m.best}번째 밤 · ` : ''}PC: 키보드+마우스 / 모바일: 터치</div>
  </div>`);
  on('[data-a=cont]', () => { loadRun(); hide(); startDay(); });
  on('[data-a=new]', () => { if (hasSave() && !confirm('저장된 게임을 지우고 새로 시작할까요?')) return; showDiff(); });
  on('[data-a=help]', () => showHelp(showTitle));
  on('[data-a=snd]', () => { setSound(!soundOn()); showTitle(); });
}
function showDiff() {
  show('diff', `<div class="box wide"><h2>난이도 고르기</h2><div class="cards">
    ${Object.entries(DIFFICULTY).map(([k, d]) => `<button class="card diff-${k}" data-d="${k}"><b>${d.ko}</b><p>${d.desc}</p><p style="color:#889;margin-top:6px">낮 ${d.day}초 · 밤 ${d.night}초</p></button>`).join('')}
  </div><button data-a="back">뒤로</button></div>`);
  on('[data-d]', el => { clearRun(); newRun(el.dataset.d); showOpening(0); });
  on('[data-a=back]', showTitle);
}
function showOpening(i) {
  if (i >= OPENING.length) { hide(); startDay(); return; }
  const o = OPENING[i];
  show('opening', `<div class="opening" data-a="next"><button class="skip" data-a="skip">건너뛰기</button>
    <div class="otext"><h2>${o.t}</h2><p>${o.s}</p></div>
    <div class="onav">${OPENING.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div><div class="tap">화면을 누르면 다음으로</div></div>`);
  on('[data-a=skip]', () => { hide(); startDay(); });
  ui.querySelector('[data-a=next]').addEventListener('click', () => showOpening(i + 1));
}

// ---------- 도움말 ----------
export function showHelp(back, tab = 'how') {
  let body = '';
  if (tab === 'how') body = `<ul>
    <li>도시 한가운데 광장에 <b>탐조등</b>이 있어요. 빛 안이 안전지대예요. 연료가 떨어지면 빛이 작아지다 꺼져요.</li>
    <li><b>낮</b>: 거리로 나가 <b>기름통·고철·판자·통조림</b>을 모아요. 상자는 때려서 부수고, 자동차는 E로 뒤져요. 바깥쪽일수록 물자가 많지만 좀비도 많아요.</li>
    <li>가방이 차면 광장으로 돌아오세요. 들어오는 순간 <b>창고</b>에 자동으로 들어가요.</li>
    <li>탐조등 앞에서 E: <b>기름 넣기</b>, 빛 강화. 작업대에서 E: <b>무기·탄약·바리케이드·포탑</b> 제작.</li>
    <li><b>밤</b>: 좀비가 빛을 향해 몰려와 발전기를 부숴요. 막아내세요! 어둠 속에서는 <b>그림자</b>가 다가와요. 손전등(F)을 비추면 도망가요. 빛 안으로는 못 들어와요.</li>
    <li>도시 네 귀퉁이(지도의 ?)에 <b>생존자</b>가 갇혀 있어요. 둥지의 좀비를 정리하고 구출해서 광장까지 데려오면 동료가 돼요.</li>
    <li>10번째 밤마다 <b>붉은 밤</b>: 보스가 탐조등을 노려요. 10일마다 저장돼요.</li></ul>`;
  if (tab === 'ctl') body = `<div class="list">${(isTouch() ? CONTROLS_TOUCH : CONTROLS_PC).map(([k, v]) => `<div class="row"><b style="min-width:110px;color:var(--ac)">${k}</b><span>${v}</span></div>`).join('')}</div>`;
  if (tab === 'zom') body = `<div class="dex">${Object.entries(ZOMBIES).map(([k, z]) => `<div class="dexcard"><img src="${spriteURL(k)}"><b>${z.ko}</b><small>${z.info}</small><small style="color:#889">${z.from}번째 밤부터</small></div>`).join('')}</div>`;
  if (tab === 'boss') body = `<div class="dex">${Object.entries(BOSSES).map(([d, bs]) => `<div class="dexcard"><img src="${spriteURL(bs.id)}"><b>${bs.ko}</b><small>${d}번째 밤 (붉은 밤)</small></div>`).join('')}</div>`;
  if (tab === 'surv') body = `<div class="dex">${SURVIVORS.map(s => `<div class="dexcard"><img src="${spriteURL('surv_' + s.id)}"><b>${s.ko}</b><small>${s.perk}</small></div>`).join('')}</div>`;
  show('help', `<div class="box wide tall"><h2>도움말</h2>
    <div class="tabs">${[['how', '하는 법'], ['ctl', '조작'], ['zom', '좀비'], ['boss', '보스'], ['surv', '생존자']].map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="tabbody">${body}</div><button data-a="back" class="primary">닫기</button></div>`);
  on('[data-t]', el => showHelp(back, el.dataset.t));
  on('[data-a=back]', () => back());
}

// ---------- 일시정지 ----------
export function showPause(force) {
  if (G.mode !== 'play' && !force) return;
  G.mode = 'pause';
  const r = G.run;
  show('pause', `<div class="box center"><h2>일시정지</h2>
    <div class="stats" style="justify-content:center"><span>밤<b>${r.night}</b></span><span>처치<b>${r.kills}</b></span><span>동료<b>${r.rescued.length}/4</b></span></div>
    <div class="menu" style="margin:14px auto 0;max-width:280px">
      <button class="primary" data-a="go">계속하기</button><button data-a="help">도움말</button>
      <button data-a="snd">소리: ${soundOn() ? '켜짐' : '꺼짐'}</button>
      <button class="danger" data-a="quit">타이틀로 (오늘 아침부터 이어하기)</button></div></div>`);
  on('[data-a=go]', () => { hide(); G.mode = 'play'; });
  on('[data-a=help]', () => showHelp(() => showPause(true)));
  on('[data-a=snd]', () => { setSound(!soundOn()); showPause(true); });
  on('[data-a=quit]', () => showTitle());
}

// ---------- 탐조등 · 작업대 ----------
export function showPanel(kind = G.panel, msg = '') {
  const r = G.run, st = stat();
  const closeBtn = '<button class="primary" data-a="close">닫기 (Esc)</button>';
  const stockLine = `<div class="stats">${Object.entries(RES).map(([k, v]) => `<span>${v.ko}<b style="color:${v.col}">${r.stock[k] || 0}</b></span>`).join('')}</div>`;
  const ups = Object.entries(UPGRADES).filter(([, u]) => u.at === kind).map(([k, u]) => {
    const lv = r.up[k] || 0, max = lv >= u.max;
    return `<div class="row"><div class="lvl">${lv}/${u.max}</div><div class="info"><b>${u.ko}</b><small>지금: ${u.desc(lv)}${max ? '' : ` → ${u.desc(lv + 1)}`}</small>${max ? '' : `<div>${costTxt(u.cost(lv))}</div>`}</div>
      <button data-up="${k}" ${max || !canPay(u.cost(lv)) ? 'disabled' : ''}>${max ? '최대' : '강화'}</button></div>`;
  }).join('');
  let html = '';
  if (kind === 'light') {
    html = `<div class="box wide tall"><h2>탐조등 <small>연료 ${Math.ceil(r.fuel)}/${st.fuelMax} · 발전기 ${Math.ceil(r.genHp)}/${st.genMax}</small></h2>${stockLine}
      <div class="row"><div class="info"><b>기름 넣기</b><small>기름통 1개 = 연료 +30. 밤에는 연료가 3배 빨리 닳아요.</small></div>
      <button class="primary" data-a="feed" ${r.stock.fuel > 0 ? '' : 'disabled'}>넣기</button><button data-a="feedall" ${r.stock.fuel > 0 ? '' : 'disabled'}>가득</button></div>
      ${r.genHp < st.genMax ? `<div class="row"><div class="info"><b>발전기 수리</b><small>고철 1개 = 체력 +40</small></div><button data-a="repair" ${r.stock.scrap > 0 ? '' : 'disabled'}>수리</button></div>` : ''}
      <h3>강화</h3><div class="list">${ups}</div>${msg ? `<p class="warn">${msg}</p>` : ''}${closeBtn}</div>`;
  } else {
    const crafts = CRAFTS.map(c => {
      const locked = c.night && r.night < c.night, own = c.weapon && r.weapons.includes(c.id);
      let cost = c.cost; if (c.id === 'med' && has('medic')) cost = { scrap: 1 };
      const extra = c.place ? ` (가진 것 ${r.place[c.id] || 0})` : c.id === 'ammo' ? ` (탄약 ${r.ammo})` : c.id === 'med' ? ` (가진 것 ${r.meds})` : '';
      return `<div class="row ${locked ? 'locked' : ''}"><div class="info"><b>${c.ko}${extra}</b><small>${locked ? `${c.night}번째 밤부터 만들 수 있어요` : c.desc}</small>${locked || own ? '' : `<div>${costTxt(cost)}</div>`}</div>
        <button data-c="${c.id}" ${locked || own || !canPay(cost) ? 'disabled' : ''}>${own ? '보유' : '만들기'}</button></div>`;
    }).join('');
    html = `<div class="box wide tall"><h2>작업대</h2>${stockLine}<div class="list"><h3>제작</h3>${crafts}<h3>장비 강화</h3>${ups}</div>${msg ? `<p class="warn">${msg}</p>` : ''}${closeBtn}</div>`;
  }
  show('panel', html);
  const re = m => showPanel(kind, m || '');
  on('[data-a=close]', closePanel);
  on('[data-a=feed]', () => re(feedFuel()));
  on('[data-a=feedall]', () => { let m = null; for (let i = 0; i < 20 && !m; i++) m = feedFuel(); re(m && m.includes('가득') ? '' : m); });
  on('[data-a=repair]', () => { r.stock.scrap--; r.genHp = Math.min(st.genMax, r.genHp + 40); sfx.craft(); re(); });
  on('[data-up]', el => re(upgrade(el.dataset.up)));
  on('[data-c]', el => re(craft(el.dataset.c)));
}
export function closePanel() { hide(); G.panel = null; G.mode = 'play'; }

// ---------- 아침 ----------
export function showDawn() {
  const d = G.dawnInfo, r = G.run;
  show('dawn', `<div class="box center"><h2 style="color:var(--ac)">${d.night}번째 밤을 버텼다!</h2>
    <div class="stats" style="justify-content:center"><span>오늘 밤 처치<b>${d.kills}</b></span><span>남은 밤<b>${Math.max(0, TOTAL_NIGHTS - d.night)}</b></span><span>동료<b>${r.rescued.length}/4</b></span></div>
    <p class="hint">${d.cp ? '<b>저장 지점 갱신!</b> 죽으면 여기서 다시 시작해요.' : `다음 저장까지 ${10 - (d.night % 10)}밤`}${has('cook') ? '<br>요리사가 통조림 2개를 만들었어요.' : ''}</p>
    <div class="menu" style="margin:14px auto 0;max-width:260px"><button class="primary" data-a="go">${r.night}일째 아침 ▶</button></div></div>`);
  on('[data-a=go]', () => { hide(); nextMorning(); });
}

// ---------- 죽음 ----------
export function showDead() {
  const r = G.run, d = G.diff, cp = G.cp.night;
  show('dead', `<div class="box center dead"><h2>쓰러졌다…</h2>
    <p class="hint">${r.night}일째 ${G.phase === 'night' ? '밤' : '낮'} · 처치 ${r.kills}</p>
    <p>${d.death === 'day' ? '쉬움: 오늘 아침으로 돌아가요.' : `저장 지점(${cp}일째 아침)으로 돌아가요.${d.death === 'cp-loss' ? ' 창고 물자를 절반 잃어요.' : ''}`}</p>
    <div><button class="primary" data-a="retry">다시 하기</button> <button data-a="title">타이틀로</button></div></div>`);
  on('[data-a=retry]', () => { hide(); retry(); });
  on('[data-a=title]', () => { retry(); G.mode = 'title'; showTitle(); });
}

// ---------- 엔딩 ----------
export function showEnding() {
  const r = G.run; sfx.heli();
  show('ending', `<div class="ending good"><h1>살아남았다!</h1>
    <p>100번째 밤이 끝나고, 새벽 하늘에서 구조 헬기의 불빛이 내려왔다.<br>탐조등은 끝까지 꺼지지 않았다.</p>
    <div class="stats"><span>난이도<b>${DIFFICULTY[r.diffKey].ko}</b></span><span>처치<b>${r.kills}</b></span><span>동료<b>${r.rescued.length}/4</b></span><span>시간<b>${Math.round(r.time / 60)}분</b></span></div>
    <div><button class="primary" data-a="endless">무한 모드로 계속</button> <button data-a="title">타이틀로</button></div></div>`);
  on('[data-a=endless]', () => { hide(); continueEndless(); });
  on('[data-a=title]', () => showTitle());
}
