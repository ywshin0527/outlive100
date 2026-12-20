// OUTLIVE 100 — 메뉴와 화면들 (DOM)
import { DIFFICULTY, OPENING, CONTROLS_PC, CONTROLS_TOUCH, ZOMBIES, BOSSES, MATS, PARTS, PART_KINDS, MELEES, LEGENDS, UPGRADES, PERKS, TOTAL_NIGHTS } from './data.js';
import { G, newRun, loadRun, hasSave, clearRun, startNight, nextNight, continueEndless, retry, loadMeta, buyUpgrade, upCost, perkChoices, takePerk, gunStat, gunName, legendOf, canPay, craftPart, setPart, clearSlot } from './game.js';
import { spriteURL } from './render.js';
import { sfx, setSound, soundOn } from './audio.js';
import { isTouch } from './input.js';

const ui = document.getElementById('ui');
const costHtml = (c, plain) => !c ? '<small>기본</small>' : Object.entries(c).map(([k, v]) => `<span class="need ${plain ? '' : (G.run.mats[k] || 0) >= v ? 'ok' : 'no'}" style="${plain ? `color:${MATS[k].col}` : ''}">${MATS[k].ko} ${v}</span>`).join(' ');
export function hide() { ui.className = ''; ui.innerHTML = ''; }
function show(name, html) { ui.className = 'show p-' + name; ui.innerHTML = html; }
function on(sel, fn) { ui.querySelectorAll(sel).forEach(el => el.addEventListener('click', e => { e.stopPropagation(); sfx.ui(); fn(el, e); })); }
export function uiOpen() { return ui.classList.contains('show'); }

// ---------- 타이틀 ----------
export function showTitle() {
  G.mode = 'title';
  const m = loadMeta();
  show('title', `<div class="title-screen">
    <div><img class="logo-img" src="art/logo.png" alt="OUTLIVE 100"><div class="logo-sub">탐조등을 지켜라 · 100번의 밤을 싸워서 버텨라</div></div>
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
    <li>좀비를 잡으면 <b>경험치</b>가 쌓여요. 레벨이 오르면 능력 3개 중 1개를 골라요.</li>
    <li>좀비는 <b>고철·화약·전선</b>, 가끔 <b>변이 결정</b>을 떨어뜨려요. 대장 좀비와 보스는 결정을 꼭 줘요.</li>
    <li>새벽에는 <b>작업대</b>에서 총을 조립해요: <b>몸체 + 총열 + 탄 + 부착물</b>. 부품은 한 번 만들면 계속 바꿔 끼울 수 있어요. 총은 3자루까지.</li>
    <li>특정 조합을 맞추면 숨은 <b>전설 무기</b>가 나와요. 도감에 힌트가 있어요!</li>
    <li>빛 안의 좀비는 느려지고 더 아파해요. 어둠 속에서는 <b>그림자</b>가 다가와요. 조준(손전등)으로 비추면 도망가요.</li>
    <li>구르기(Space)를 하면 잠깐 무적이에요. 둘러싸이면 굴러서 빠져나오세요!</li>
    <li>10번째 밤마다 <b>붉은 밤</b>: 보스가 나와요. 10밤마다 저장돼요.</li></ul>`;
  if (tab === 'ctl') body = `<div class="list">${(isTouch() ? CONTROLS_TOUCH : CONTROLS_PC).map(([k, v]) => `<div class="row"><b style="min-width:120px;color:var(--ac)">${k}</b><span>${v}</span></div>`).join('')}</div>`;
  if (tab === 'zom') body = `<div class="dex">${Object.entries(ZOMBIES).map(([k, z]) => `<div class="dexcard"><img src="${spriteURL(k)}"><b>${z.ko}</b><small>${z.info}</small><small style="color:#889">${z.from}번째 밤부터</small></div>`).join('')}</div>`;
  if (tab === 'boss') body = `<div class="dex">${Object.entries(BOSSES).map(([d, bs]) => `<div class="dexcard"><img src="${spriteURL(bs.id)}"><b>${bs.ko}</b><small>${d}번째 밤 (붉은 밤)</small></div>`).join('')}</div>`;
  if (tab === 'wpn') body = `<div class="list">${PART_KINDS.map(([k, n]) => `<h3>${n}</h3>` + Object.values(PARTS[k]).map(d => `<div class="row"><div class="info"><b>${d.ko}</b><small>${d.desc}</small></div><span>${costHtml(d.cost, true)}</span></div>`).join('')).join('')}
    <h3>근접 무기</h3>${Object.values(MELEES).map(d => `<div class="row"><div class="info"><b>${d.ko}</b><small>${d.desc}</small></div><span>${costHtml(d.cost, true)}</span></div>`).join('')}</div>`;
  show('help', `<div class="box wide tall"><h2>도움말</h2>
    <div class="tabs">${[['how', '하는 법'], ['ctl', '조작'], ['wpn', '부품'], ['zom', '좀비'], ['boss', '보스']].map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>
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

// ---------- 새벽 작업대 ----------
const WS = { tab: 'gun', slot: 0 };
function statLine(g) {
  const w = gunStat(g), tags = [];
  if (w.pellets) tags.push(`산탄 ${w.pellets}발`); if (w.extra) tags.push('2연발'); if (w.pierce > 1) tags.push(`관통 ${w.pierce}`);
  if (w.blast) tags.push('폭발'); if (w.burn || w.flame) tags.push('화상'); if (w.shock) tags.push(`전기 ${w.shock}연쇄`); if (w.ice) tags.push('감속');
  if (w.boomAmmo) tags.push('작은 폭발'); if (w.crit) tags.push(`치명 +${Math.round(w.crit * 100)}%`); if (w.vamp) tags.push(`흡혈 ${w.vamp}`); if (w.slow) tags.push('쏘면 느려짐');
  return `피해 ${Math.round(w.dmg)} · 초당 ${(1 / w.rate).toFixed(1)}발 · 탄창 ${w.mag} · 장전 ${w.reload.toFixed(1)}초${tags.length ? ' · ' + tags.join(' · ') : ''}`;
}
function chip(kind, id, d, on, slot) {
  const own = G.run.own[kind].includes(id);
  return `<button class="chip ${on ? 'on' : ''} ${own ? '' : 'lock'}" data-k="${kind}" data-id="${id}" ${!own && !canPay(d.cost) ? 'disabled' : ''} title="${d.desc}">${d.ko}<small>${on ? '장착 중' : own ? '바꿔 끼우기' : costHtml(d.cost)}</small></button>`;
}
export function showDawn(msg = '') {
  const d = G.dawnInfo, r = G.run, meta = loadMeta(), found = meta.legends || [];
  const matLine = `<div class="mats">${Object.entries(MATS).map(([k, m]) => `<span style="color:${m.col}">${m.ko}<b>${r.mats[k]}</b>${d.mats && d.mats[k] ? `<i>+${d.mats[k]}</i>` : ''}</span>`).join('')}</div>`;
  let body = '', head = '';
  if (WS.tab === 'gun') {
    const g = r.guns[WS.slot];
    head = `<div class="gslots">${r.guns.map((gg, i) => `<button data-s="${i}" class="${i === WS.slot ? 'sel' : ''} ${legendOf(gg) ? 'leg' : ''}"><small>${i + 1}번 총</small>${gunName(gg)}</button>`).join('')}</div>`;
    if (g) {
      head += `<div class="gname ${legendOf(g) ? 'leg' : ''}">${legendOf(g) ? '★ ' : ''}${gunName(g)}</div><div class="gstat">${statLine(g)}</div>`;
      body = PART_KINDS.map(([k, n]) => `<div class="kind"><span>${n}</span><small>${PARTS[k][g[k]].desc}</small><div class="chips">${Object.entries(PARTS[k]).map(([id, pd]) => chip(k, id, pd, g[k] === id)).join('')}</div></div>`).join('');
      if (WS.slot > 0) body += `<div style="margin-top:8px"><button class="danger" data-a="clear">이 칸 비우기</button></div>`;
    } else body = `<p class="hint">빈 칸이에요. 몸체를 고르면 새 총이 생겨요.</p><div class="kind"><span>몸체</span><div class="chips">${Object.entries(PARTS.body).map(([id, pd]) => chip('body', id, pd, false)).join('')}</div></div>`;
  } else if (WS.tab === 'melee') {
    body = `<p class="hint">4번 키(모바일은 무기 버튼)로 꺼내요. 탄창이 필요 없어요.</p><div class="chips">${Object.entries(MELEES).map(([id, md]) => chip('melee', id, md, r.melee === id)).join('')}</div><p class="hint">${MELEES[r.melee].desc}</p>`;
  } else if (WS.tab === 'up') {
    body = Object.entries(UPGRADES).map(([k, u]) => {
      const lv = r.up[k] || 0, max = lv >= u.max, c = max ? 0 : upCost(k);
      return `<div class="row"><div class="lvl">${lv}/${u.max}</div><div class="info"><b>${u.ko}</b><small>지금: ${u.desc(lv)}${max ? '' : ` → ${u.desc(lv + 1)}`}</small></div>
        <button data-u="${k}" ${max || r.mats.scrap < c ? 'disabled' : ''}>${max ? '최대' : `고철 ${c}`}</button></div>`;
    }).join('');
  } else {
    body = LEGENDS.map(L => { const ok = found.includes(L.id); return `<div class="row ${ok ? '' : 'locked'}"><div class="lvl">${ok ? '★' : '?'}</div><div class="info"><b style="${ok ? 'color:var(--ac)' : ''}">${ok ? L.ko : '???'}</b><small>${ok ? `${['body', 'barrel', 'ammo', 'att'].filter(k => L[k]).map(k => PARTS[k][L[k]].ko).join(' + ')} — ${L.desc}` : `힌트: ${L.hint}`}</small></div></div>`; }).join('');
  }
  const tabs = [['gun', '총 조립'], ['melee', '근접 무기'], ['up', '강화'], ['leg', `전설 무기 ${found.length}/${LEGENDS.length}`]];
  show('dawn', `<div class="box wide tall"><h2 style="color:var(--ac)">${d.night}번째 밤을 버텼다! <small>작업대</small></h2>
    ${matLine}
    <p class="hint" style="margin:0 0 6px">처치 ${d.kills} · 발전기 ${d.gen}% · ${d.cp ? '<b>저장 지점 갱신!</b>' : `다음 저장까지 ${10 - (d.night % 10)}밤`}${r.night % 10 === 0 ? ' · <b style="color:#f55">다음은 붉은 밤! 보스가 와요.</b>' : ''}</p>
    <div class="tabs">${tabs.map(([k, n]) => `<button data-t="${k}" class="${k === WS.tab ? 'on' : ''}">${n}</button>`).join('')}</div>
    ${head}<div class="list">${body}</div>${msg ? `<p class="warn" style="${msg.startsWith('★') ? 'color:var(--ac);font-weight:bold' : ''}">${msg}</p>` : ''}
    <button class="primary" data-a="go">${r.night}번째 밤 시작 ▶</button></div>`);
  const re = m => { const s = ui.querySelector('.list')?.scrollTop || 0; showDawn(m || ''); const l = ui.querySelector('.list'); if (l) l.scrollTop = s; };
  on('[data-t]', el => { WS.tab = el.dataset.t; showDawn(); });
  on('[data-s]', el => { WS.slot = +el.dataset.s; re(); });
  on('[data-k]', el => {
    const k = el.dataset.k, id = el.dataset.id;
    const err = craftPart(k, id); if (err) return re(err);
    re(setPart(WS.slot, k, id));
  });
  on('[data-a=clear]', () => { clearSlot(WS.slot); re(); });
  on('[data-u]', el => re(buyUpgrade(el.dataset.u)));
  on('[data-a=go]', () => { hide(); WS.tab = 'gun'; nextNight(); });
}

// ---------- 죽음 ----------
export function showDead() {
  const r = G.run, d = G.diff, cp = G.cp.night;
  const why = G.genHp <= 0 && !G.p.dead ? '탐조등이 꺼졌다…' : '쓰러졌다…';
  show('dead', `<div class="box center dead"><h2>${why}</h2>
    <p class="hint">${r.night}번째 밤 · 레벨 ${r.lvl} · 처치 ${r.kills}</p>
    <p>${d.death === 'day' ? '쉬움: 이 밤을 처음부터 다시 해요.' : `저장 지점(${cp}번째 밤)으로 돌아가요.${d.death === 'cp-loss' ? ' 재료를 절반 잃어요.' : ''}`}</p>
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
