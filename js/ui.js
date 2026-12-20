// OUTLIVE 100 — 메뉴와 화면들 (DOM)
import { DIFFICULTY, OPENING, CONTROLS_PC, CONTROLS_TOUCH, ZOMBIES, BOSSES, WEAPONS, WEAPON_ORDER, UPGRADES, PERKS, TOTAL_NIGHTS } from './data.js';
import { G, newRun, loadRun, hasSave, clearRun, startNight, nextNight, continueEndless, retry, loadMeta, buyWeapon, buyUpgrade, upCost, perkChoices, takePerk } from './game.js';
import { spriteURL } from './render.js';
import { sfx, setSound, soundOn } from './audio.js';
import { isTouch } from './input.js';

const ui = document.getElementById('ui');
export function hide() { ui.className = ''; ui.innerHTML = ''; }
function show(name, html) { ui.className = 'show p-' + name; ui.innerHTML = html; }
function on(sel, fn) { ui.querySelectorAll(sel).forEach(el => el.addEventListener('click', e => { e.stopPropagation(); sfx.ui(); fn(el, e); })); }
export function uiOpen() { return ui.classList.contains('show'); }

// ---------- 타이틀 ----------
export function showTitle() {
  G.mode = 'title';
  const m = loadMeta();
  show('title', `<div class="title-screen">
    <div><div class="logo-main">OUTLIVE <span>100</span></div><div class="logo-sub">탐조등을 지켜라 · 100번의 밤을 싸워서 버텨라</div></div>
    <div class="menu">
      ${hasSave() ? '<button class="primary" data-a="cont">이어하기</button>' : ''}
      <button class="${hasSave() ? '' : 'primary'}" data-a="new">새 게임</button>
      <button data-a="help">조작법 · 도감</button>
      <button data-a="snd">소리: ${soundOn() ? '켜짐' : '꺼짐'}</button>
    </div>
    <div class="foot">${m.cleared ? '★ 100번째 밤 생존 성공 · ' : ''}${m.best ? `최고 기록 ${m.best}번째 밤 · ` : ''}PC: 키보드+마우스 / 모바일: 터치</div>
  </div>`);
  on('[data-a=cont]', () => { loadRun(); hide(); startNight(); });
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
  if (i >= OPENING.length) { hide(); startNight(); return; }
  const o = OPENING[i];
  show('opening', `<div class="opening" data-a="next"><button class="skip" data-a="skip">건너뛰기</button>
    <div class="otext"><h2>${o.t}</h2><p>${o.s}</p></div>
    <div class="onav">${OPENING.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div><div class="tap">화면을 누르면 다음으로</div></div>`);
  on('[data-a=skip]', () => { hide(); startNight(); });
  ui.querySelector('[data-a=next]').addEventListener('click', () => showOpening(i + 1));
}

// ---------- 도움말 ----------
export function showHelp(back, tab = 'how') {
  let body = '';
  if (tab === 'how') body = `<ul>
    <li>광장 한가운데 <b>탐조등</b>이 있어요. 매일 밤 좀비 떼가 빛을 보고 몰려와 <b>발전기</b>를 부수려 해요.</li>
    <li>총을 쏘고 휘둘러서 막아내세요. 화면 위 막대가 끝까지 차면 <b>새벽</b>이 오고 그 밤은 버틴 거예요.</li>
    <li>좀비를 잡으면 <b>돈</b>과 <b>경험치</b>가 나와요. 레벨이 오르면 능력 3개 중 1개를 골라요.</li>
    <li>새벽에는 <b>상점</b>에서 새 무기를 사고 체력·발전기·포탑을 강화해요.</li>
    <li>빛 안의 좀비는 느려지고 더 아파해요. 어둠 속에서는 <b>그림자</b>가 다가와요. 조준(손전등)으로 비추면 도망가요.</li>
    <li>구르기(Space)를 하면 잠깐 무적이에요. 둘러싸이면 굴러서 빠져나오세요!</li>
    <li>10번째 밤마다 <b>붉은 밤</b>: 보스가 나와요. 10밤마다 저장돼요.</li></ul>`;
  if (tab === 'ctl') body = `<div class="list">${(isTouch() ? CONTROLS_TOUCH : CONTROLS_PC).map(([k, v]) => `<div class="row"><b style="min-width:120px;color:var(--ac)">${k}</b><span>${v}</span></div>`).join('')}</div>`;
  if (tab === 'zom') body = `<div class="dex">${Object.entries(ZOMBIES).map(([k, z]) => `<div class="dexcard"><img src="${spriteURL(k)}"><b>${z.ko}</b><small>${z.info}</small><small style="color:#889">${z.from}번째 밤부터</small></div>`).join('')}</div>`;
  if (tab === 'boss') body = `<div class="dex">${Object.entries(BOSSES).map(([d, bs]) => `<div class="dexcard"><img src="${spriteURL(bs.id)}"><b>${bs.ko}</b><small>${d}번째 밤 (붉은 밤)</small></div>`).join('')}</div>`;
  if (tab === 'wpn') body = `<div class="list">${WEAPON_ORDER.map((k, i) => { const w = WEAPONS[k]; return `<div class="row"><div class="lvl">${i + 1}</div><div class="info"><b>${w.ko}</b><small>${w.desc}</small></div><span style="color:#fc6">${w.price ? w.price + '원' : '기본'}</span></div>`; }).join('')}</div>`;
  show('help', `<div class="box wide tall"><h2>도움말</h2>
    <div class="tabs">${[['how', '하는 법'], ['ctl', '조작'], ['wpn', '무기'], ['zom', '좀비'], ['boss', '보스']].map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>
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
    <div class="stats" style="justify-content:center"><span>밤<b>${r.night}</b></span><span>레벨<b>${r.lvl}</b></span><span>처치<b>${r.kills}</b></span></div>
    <div class="menu" style="margin:14px auto 0;max-width:280px">
      <button class="primary" data-a="go">계속하기</button><button data-a="help">도움말</button>
      <button data-a="snd">소리: ${soundOn() ? '켜짐' : '꺼짐'}</button>
      <button class="danger" data-a="quit">타이틀로 (이 밤 처음부터 이어하기)</button></div></div>`);
  on('[data-a=go]', () => { hide(); G.mode = 'play'; });
  on('[data-a=help]', () => showHelp(() => showPause(true)));
  on('[data-a=snd]', () => { setSound(!soundOn()); showPause(true); });
  on('[data-a=quit]', () => showTitle());
}

// ---------- 레벨업 ----------
export function showPerk() {
  G.mode = 'perk';
  const r = G.run, ch = perkChoices();
  if (!ch.length) { G.mode = 'play'; return; }
  show('perk', `<div class="box wide"><h2 style="color:var(--ac)">레벨 ${r.lvl}! <small>능력 하나를 고르세요</small></h2><div class="cards">
    ${ch.map((k, i) => { const p = PERKS[k], lv = r.perks[k] || 0; return `<button class="card" data-p="${k}"><b>${p.ko}</b><p>${p.desc}</p><p style="color:#889;margin-top:6px">${lv}/${p.max} → ${lv + 1}/${p.max}${isTouch() ? '' : ` · [${i + 1}]`}</p></button>`; }).join('')}
  </div></div>`);
  const pick = k => { if (G.mode !== 'perk') return; takePerk(k); hide(); G.mode = 'play'; removeEventListener('keydown', key); };
  const key = e => { const n = +e.key; if (n >= 1 && n <= ch.length) { e.preventDefault(); sfx.ui(); pick(ch[n - 1]); } };
  addEventListener('keydown', key);
  on('[data-p]', el => pick(el.dataset.p));
}

// ---------- 새벽 상점 ----------
export function showDawn(msg = '') {
  const d = G.dawnInfo, r = G.run;
  const wpns = WEAPON_ORDER.map((k, i) => {
    const w = WEAPONS[k], own = r.weapons.includes(k);
    return `<div class="row"><div class="lvl">${i + 1}</div><div class="info"><b>${w.ko}</b><small>${w.desc}</small></div>
      <button data-w="${k}" ${own || r.coins >= w.price ? '' : 'disabled'}>${own ? (r.wpn === k ? '장착 중' : '장착') : `${w.price}원`}</button></div>`;
  }).join('');
  const ups = Object.entries(UPGRADES).map(([k, u]) => {
    const lv = r.up[k] || 0, max = lv >= u.max, c = max ? 0 : upCost(k);
    return `<div class="row"><div class="lvl">${lv}/${u.max}</div><div class="info"><b>${u.ko}</b><small>지금: ${u.desc(lv)}${max ? '' : ` → ${u.desc(lv + 1)}`}</small></div>
      <button data-u="${k}" ${max || r.coins < c ? 'disabled' : ''}>${max ? '최대' : `${c}원`}</button></div>`;
  }).join('');
  show('dawn', `<div class="box wide tall"><h2 style="color:var(--ac)">${d.night}번째 밤을 버텼다! <small>돈 <b style="color:#fc6">${r.coins}원</b></small></h2>
    <div class="stats"><span>처치<b>${d.kills}</b></span><span>번 돈<b>${d.coins}</b></span><span>발전기<b>${d.gen}%</b></span><span>남은 밤<b>${Math.max(0, TOTAL_NIGHTS - d.night)}</b></span></div>
    <p class="hint">${d.cp ? '<b>저장 지점 갱신!</b> 죽으면 여기서 다시 시작해요.' : `다음 저장까지 ${10 - (d.night % 10)}밤`}${r.night % 10 === 0 ? ' · <b style="color:#f55">다음은 붉은 밤! 보스가 와요.</b>' : ''}</p>
    <div class="list"><h3>무기</h3>${wpns}<h3>강화</h3>${ups}</div>${msg ? `<p class="warn">${msg}</p>` : ''}
    <button class="primary" data-a="go">${r.night}번째 밤 시작 ▶</button></div>`);
  const list = ui.querySelector('.list'), keep = list ? list.scrollTop : 0;
  const re = m => { const s = ui.querySelector('.list')?.scrollTop || 0; showDawn(m || ''); const l = ui.querySelector('.list'); if (l) l.scrollTop = s; };
  on('[data-w]', el => re(buyWeapon(el.dataset.w)));
  on('[data-u]', el => re(buyUpgrade(el.dataset.u)));
  on('[data-a=go]', () => { hide(); nextNight(); });
  void keep;
}

// ---------- 죽음 ----------
export function showDead() {
  const r = G.run, d = G.diff, cp = G.cp.night;
  const why = G.genHp <= 0 && !G.p.dead ? '탐조등이 꺼졌다…' : '쓰러졌다…';
  show('dead', `<div class="box center dead"><h2>${why}</h2>
    <p class="hint">${r.night}번째 밤 · 레벨 ${r.lvl} · 처치 ${r.kills}</p>
    <p>${d.death === 'day' ? '쉬움: 이 밤을 처음부터 다시 해요.' : `저장 지점(${cp}번째 밤)으로 돌아가요.${d.death === 'cp-loss' ? ' 돈을 절반 잃어요.' : ''}`}</p>
    <div><button class="primary" data-a="retry">다시 하기</button> <button data-a="title">타이틀로</button></div></div>`);
  on('[data-a=retry]', () => { hide(); retry(); });
  on('[data-a=title]', () => { retry(); G.mode = 'title'; showTitle(); });
}

// ---------- 엔딩 ----------
export function showEnding() {
  const r = G.run; sfx.heli();
  show('ending', `<div class="ending good"><h1>살아남았다!</h1>
    <p>100번째 밤이 끝나고, 새벽 하늘에서 구조 헬기의 불빛이 내려왔다.<br>탐조등은 끝까지 꺼지지 않았다.</p>
    <div class="stats"><span>난이도<b>${DIFFICULTY[r.diffKey].ko}</b></span><span>레벨<b>${r.lvl}</b></span><span>처치<b>${r.kills}</b></span><span>시간<b>${Math.round(r.time / 60)}분</b></span></div>
    <div><button class="primary" data-a="endless">무한 모드로 계속</button> <button data-a="title">타이틀로</button></div></div>`);
  on('[data-a=endless]', () => { hide(); continueEndless(); });
  on('[data-a=title]', () => showTitle());
}
