// OUTLIVE 100 — 메뉴와 화면들 (DOM)
import { DIFFICULTY, OPENING, CONTROLS_PC, CONTROLS_TOUCH, ZOMBIES, BOSSES, WEAPONS, WEAPON_ORDER, UPGRADES, PERKS, TOTAL_DAYS } from './data.js';
import { G, newRun, loadRun, hasSave, clearRun, startDay, advanceDay, afterShelter, continueEndless, retry, buy, upCost, perkChoices, takePerk, stat, loadMeta } from './game.js';
import { spriteURL } from './render.js';
import { sfx, setSound, soundOn } from './audio.js';
import { isTouch } from './input.js';

const ui = document.getElementById('ui');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function hide() { ui.className = ''; ui.innerHTML = ''; }
function show(name, html) { ui.className = 'show p-' + name; ui.innerHTML = html; }
function on(sel, fn) { ui.querySelectorAll(sel).forEach(el => el.addEventListener('click', e => { sfx.ui(); fn(el, e); })); }
export function uiOpen() { return ui.classList.contains('show'); }

// ---------- 타이틀 ----------
export function showTitle() {
  G.mode = 'title';
  const m = loadMeta();
  show('title', `<div class="title-screen">
    <div><div class="logo-main">OUTLIVE <span>100</span></div><div class="logo-sub">100일을 뚫고 살아남아라</div></div>
    <div class="menu">
      ${hasSave() ? '<button class="primary" data-a="cont">이어하기</button>' : ''}
      <button class="${hasSave() ? '' : 'primary'}" data-a="new">새 게임</button>
      <button data-a="help">조작법 · 좀비 도감</button>
      <button data-a="snd">소리: ${soundOn() ? '켜짐' : '꺼짐'}</button>
    </div>
    <div class="foot">${m.cleared ? '★ 100일 생존 성공 기록 있음 · ' : ''}${m.best ? `최고 기록 ${m.best}일 · ` : ''}PC: 키보드+마우스 / 모바일: 터치</div>
  </div>`);
  on('[data-a=cont]', () => { loadRun(); G.run = JSON.parse(JSON.stringify(G.dayStart)); hide(); startDay(); });
  on('[data-a=new]', () => { if (hasSave() && !confirm('저장된 게임을 지우고 새로 시작할까요?')) return; showDiff(); });
  on('[data-a=help]', () => showHelp(showTitle));
  on('[data-a=snd]', () => { setSound(!soundOn()); showTitle(); });
}

function showDiff() {
  show('diff', `<div class="box wide"><h2>난이도 고르기</h2><div class="cards">
    ${Object.entries(DIFFICULTY).map(([k, d]) => `<button class="card diff-${k}" data-d="${k}"><b>${d.ko}</b><p>${d.desc}</p></button>`).join('')}
  </div><button data-a="back">뒤로</button></div>`);
  on('[data-d]', el => { clearRun(); newRun(el.dataset.d); showOpening(0); });
  on('[data-a=back]', showTitle);
}

function showOpening(i) {
  if (i >= OPENING.length) { hide(); startDay(); return; }
  const o = OPENING[i];
  show('opening', `<div class="opening" data-a="next">
    <button class="skip" data-a="skip">건너뛰기</button>
    <div class="otext"><h2>${o.t}</h2><p>${o.s}</p></div>
    <div class="onav">${OPENING.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
    <div class="tap">화면을 누르면 다음으로</div></div>`);
  ui.querySelector('[data-a=skip]').addEventListener('click', e => { e.stopPropagation(); hide(); startDay(); });
  ui.querySelector('[data-a=next]').addEventListener('click', () => showOpening(i + 1));
}

// ---------- 도움말 ----------
export function showHelp(back, tab = 'ctl') {
  const ctl = isTouch() ? CONTROLS_TOUCH : CONTROLS_PC;
  let body = '';
  if (tab === 'ctl') body = `<div class="list">${ctl.map(([k, v]) => `<div class="row"><b style="min-width:120px;color:var(--ac)">${k}</b><span>${v}</span></div>`).join('')}</div>
    <h3>이렇게 진행돼요</h3><ul>
    <li>하루 = 스테이지 1개. 오른쪽으로 달려 <b>출구</b>까지 가면 하루를 버틴 거예요.</li>
    <li>가는 길에 <b>좀비 떼 구역</b>이 있어요. 화면이 잠기고 좀비가 양쪽에서 몰려와요. 모두 처치해야 지나갈 수 있어요.</li>
    <li>좀비를 잡으면 <b>경험치</b>가 쌓여 레벨업! 3가지 능력 중 1개를 골라요.</li>
    <li><b>10일마다 보스</b>가 나타나요. 이기면 <b>은신처</b>에 도착해 돈으로 총과 장비를 사요. 은신처는 리스폰 지점이라, 죽으면 여기로 돌아와요.</li>
    <li>총알은 무한이지만 탄창이 비면 재장전해야 해요.</li></ul>`;
  if (tab === 'zom') body = `<div class="dex">${Object.entries(ZOMBIES).map(([k, z]) => `<div class="dexcard"><img src="${spriteURL(k)}"><b>${z.ko}</b><small>${z.info}</small><small style="color:#889">${Math.max(1, (z.from - 1) * 10 + 1)}일부터</small></div>`).join('')}</div>`;
  if (tab === 'boss') body = `<div class="dex">${Object.entries(BOSSES).map(([d, bs]) => `<div class="dexcard"><img src="${spriteURL(bs.id)}"><b>${bs.ko}</b><small>${d}일째 보스</small></div>`).join('')}</div>`;
  if (tab === 'wpn') body = `<div class="list">${WEAPON_ORDER.map(id => { const w = WEAPONS[id]; return `<div class="row"><div class="info"><b>${w.ko}</b><small>${w.desc}</small></div><span class="hint">${w.price ? w.price + '원' : '기본'}</span></div>`; }).join('')}</div>`;
  show('help', `<div class="box wide tall"><h2>도움말</h2>
    <div class="tabs">${[['ctl', '조작·진행'], ['zom', '좀비'], ['boss', '보스'], ['wpn', '총']].map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>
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
    <div class="stats" style="justify-content:center"><span>DAY<b>${r.day}</b></span><span>레벨<b>${r.lvl}</b></span><span>처치<b>${r.kills}</b></span><span>돈<b>${r.coins}</b></span></div>
    ${Object.keys(r.perks).length ? `<div class="skills" style="justify-content:center">${Object.entries(r.perks).map(([k, v]) => `<span>${PERKS[k].ko} ${v}</span>`).join('')}</div>` : ''}
    <div class="menu" style="margin:14px auto 0;max-width:280px">
      <button class="primary" data-a="go">계속하기</button>
      <button data-a="help">도움말</button>
      <button data-a="snd">소리: ${soundOn() ? '켜짐' : '꺼짐'}</button>
      <button data-a="restart">오늘 처음부터</button>
      <button class="danger" data-a="quit">타이틀로 (오늘 시작 시점 저장됨)</button>
    </div></div>`);
  on('[data-a=go]', () => { hide(); G.mode = 'play'; });
  on('[data-a=help]', () => showHelp(() => showPause(true)));
  on('[data-a=snd]', () => { setSound(!soundOn()); showPause(true); });
  on('[data-a=restart]', () => { hide(); retry('day'); });
  on('[data-a=quit]', () => showTitle());
}

// ---------- 레벨업 ----------
export function showPerk() {
  G.mode = 'perk';
  const ch = perkChoices();
  if (!ch.length) { G.run.coins += 50; G.p.hp = G.p.hpMax; G.mode = 'play'; return; }
  show('perk', `<div class="box wide center"><h2 style="color:#6ac0ff">레벨 업! <small>Lv ${G.run.lvl} · 능력 하나를 골라요</small></h2>
    <div class="cards">${ch.map(k => { const p = PERKS[k], lv = G.run.perks[k] || 0; return `<button class="card" data-k="${k}"><b style="color:#9fd8ff">${p.ko}</b><p>${p.desc}</p><p style="color:#778;margin-top:8px">${lv ? `현재 ${lv} → ${lv + 1}` : '새 능력'} (최대 ${p.max})</p></button>`; }).join('')}</div></div>`);
  on('[data-k]', el => { takePerk(el.dataset.k); hide(); G.mode = 'play'; });
}

// ---------- 하루 끝 ----------
export function showClear() {
  const c = G.clearInfo, r = G.run;
  show('clear', `<div class="box center"><h2 style="color:var(--ac)">DAY ${c.day} 생존!</h2>
    <div class="stats" style="justify-content:center"><span>처치<b>${c.kills}</b></span><span>번 돈<b>${c.coins}</b></span><span>최고 콤보<b>${r.best || 0}</b></span></div>
    <p class="hint">${c.boss ? '보스를 쓰러뜨렸어요! 다음은 <b>은신처</b>. 총과 장비를 사고, 여기가 새 리스폰 지점이 돼요.' : `남은 날: ${Math.max(0, TOTAL_DAYS - c.day)}일 · 다음 은신처까지 ${10 - (c.day % 10)}일`}</p>
    <div class="menu" style="margin:14px auto 0;max-width:260px"><button class="primary" data-a="next">${c.boss ? '은신처로 ▶' : '다음 날 ▶'}</button></div></div>`);
  on('[data-a=next]', () => {
    const res = advanceDay();
    if (res === 'shelter') showShelter();
    else if (res === 'ending') showEnding();
    else hide();
  });
}

// ---------- 은신처 (상점) ----------
export function showShelter(tab = 'wpn') {
  G.mode = 'shelter';
  const r = G.run, st = stat();
  let body = '';
  if (tab === 'wpn') body = WEAPON_ORDER.map(id => {
    const w = WEAPONS[id], own = r.weapons.includes(id);
    return `<div class="row ${!own && r.coins < w.price ? 'locked' : ''}"><div class="info"><b>${w.ko}</b><small>${w.desc} · 피해 ${w.dmg}${w.pellets ? '×' + w.pellets : ''} · 탄창 ${w.mag}</small></div>
      ${own ? (r.wpn === id ? '<span class="hint">장착 중</span>' : `<button data-eq="${id}">장착</button>`) : `<button data-buy="${id}" ${r.coins < w.price ? 'disabled' : ''}>${w.price}원</button>`}</div>`;
  }).join('');
  if (tab === 'up') body = Object.entries(UPGRADES).map(([k, u]) => {
    const lv = r.up[k] || 0, max = lv >= u.max, cost = upCost(k);
    return `<div class="row"><div class="lvl">${lv}/${u.max}</div><div class="info"><b>${u.ko}</b><small>지금: ${u.desc(lv)}${max ? '' : ` → 다음: ${u.desc(lv + 1)}`}</small></div>
      <button data-up="${k}" ${max || r.coins < cost ? 'disabled' : ''}>${max ? '최대' : cost + '원'}</button></div>`;
  }).join('') + `<div class="row"><div class="lvl">${r.nades}/${st.nadeMax}</div><div class="info"><b>수류탄 채우기</b><small>1개씩 사요</small></div><button data-nade ${r.coins < 40 || r.nades >= st.nadeMax ? 'disabled' : ''}>40원</button></div>`;
  show('shelter', `<div class="box wide tall"><h2>은신처 <small>DAY ${r.day} 시작 전 · 여기가 리스폰 지점이에요</small></h2>
    <div class="stats"><span>돈<b style="color:var(--ac)">${r.coins}</b></span><span>레벨<b>${r.lvl}</b></span><span>최대 체력<b>${st.hpMax}</b></span></div>
    <div class="tabs"><button data-t="wpn" class="${tab === 'wpn' ? 'on' : ''}">총 상점</button><button data-t="up" class="${tab === 'up' ? 'on' : ''}">장비 강화</button></div>
    <div class="list">${body}</div>
    <button class="primary" data-a="go">DAY ${r.day} 출발 ▶</button></div>`);
  on('[data-t]', el => showShelter(el.dataset.t));
  on('[data-buy]', el => { buy('wpn', el.dataset.buy); showShelter(tab); });
  on('[data-eq]', el => { r.wpn = el.dataset.eq; showShelter(tab); });
  on('[data-up]', el => { buy('up', el.dataset.up); showShelter(tab); });
  on('[data-nade]', () => { buy('nades'); showShelter(tab); });
  on('[data-a=go]', () => { hide(); afterShelter(); });
}

// ---------- 죽음 ----------
export function showDead() {
  const r = G.run, d = G.diff, cpDay = G.cp.day;
  show('dead', `<div class="box center dead"><h2>쓰러졌다…</h2>
    <p class="hint">DAY ${r.day} · ${G.lv.area.ko} · 처치 ${G.dayKills}</p>
    <p>${d.death === 'day' ? '쉬움: 오늘 처음부터 다시 할 수 있어요.' : `${cpDay === 1 ? '아직 은신처가 없어서 DAY 1로' : `마지막 은신처(DAY ${cpDay})로`} 돌아가요.${d.death === 'cp-loss' ? ' 돈의 절반을 잃어요.' : ''}`}</p>
    <div>${d.death === 'day' ? '<button class="primary" data-a="day">오늘 다시</button>' : `<button class="primary" data-a="cp">${cpDay === 1 ? '처음으로 (DAY 1)' : `은신처로 (DAY ${cpDay})`}</button>`}
    <button data-a="title">타이틀로</button></div></div>`);
  on('[data-a=day]', () => { hide(); retry('day'); });
  on('[data-a=cp]', () => { hide(); retry('cp'); });
  on('[data-a=title]', () => { if (d.death !== 'day') { G.run = JSON.parse(JSON.stringify(G.cp)); if (d.death === 'cp-loss') G.run.coins = Math.floor(G.run.coins / 2); G.dayStart = JSON.parse(JSON.stringify(G.run)); G.cp = JSON.parse(JSON.stringify(G.run)); } try { localStorage.setItem('o100a_run', JSON.stringify({ run: G.run, cp: G.cp, dayStart: G.dayStart })); } catch (e) { } showTitle(); });
}

// ---------- 엔딩 ----------
export function showEnding() {
  const r = G.run;
  sfx.heli();
  show('ending', `<div class="ending good"><h1>살아남았다!</h1>
    <p>100일째 밤, 옥상 위로 구조 헬기의 불빛이 내려왔다.<br>도시를 가로지른 100일 — 당신은 끝까지 살아남았다.</p>
    <div class="stats"><span>난이도<b>${DIFFICULTY[r.diffKey].ko}</b></span><span>처치<b>${r.kills}</b></span><span>레벨<b>${r.lvl}</b></span><span>최고 콤보<b>${r.best || 0}</b></span><span>시간<b>${Math.round(r.time / 60)}분</b></span></div>
    <div><button class="primary" data-a="endless">무한 모드로 계속</button> <button data-a="title">타이틀로</button></div></div>`);
  on('[data-a=endless]', () => { hide(); continueEndless(); });
  on('[data-a=title]', () => { clearRun(); showTitle(); });
}
