// OUTLIVE 100 — 메뉴와 화면들 (DOM)
import { DIFFICULTY, OPENING, CONTROLS_PC, CONTROLS_TOUCH, ZOMBIES, BOSSES, MATS, PARTS, PART_KINDS, MELEES, LEGENDS, UPGRADES, PERKS, TOTAL_NIGHTS, STRUCTS, STRUCT_ORDER, ROLES, MAX_SURVIVORS, JOBS, JOB_ORDER, JOB_CHANGE, ANIMALS } from './data.js';
import { G, newRun, loadRun, hasSave, clearRun, startDay, startNight, resume, continueEndless, retry, loadMeta, buyUpgrade, upCost, perkChoices, takePerk, gunStat, gunName, legendOf, canPay, craftPart, setPart, clearSlot, structCost, magSize, setJob, job } from './game.js';
import { charIcon } from './hud.js';
import { view } from './render3d.js';
import { toggleBuild, setBuildType, setRemove, placeNow } from './build.js';
import { sfx, setSound, soundOn } from './audio.js';
import { isTouch, lockPointer, sens, setSens } from './input.js';

const ui = document.getElementById('ui');
const costHtml = (c, plain) => !c ? '<small>기본</small>' : Object.entries(c).map(([k, v]) => `<span class="need ${plain ? '' : (G.run.mats[k] || 0) >= v ? 'ok' : 'no'}" style="${plain ? `color:${MATS[k].col}` : ''}">${MATS[k].ko} ${v}</span>`).join(' ');
export function hide() { ui.className = ''; ui.innerHTML = ''; }
function show(name, html) { ui.className = 'show p-' + name; ui.innerHTML = html; }
// 버튼을 눌러 게임으로 돌아가면 그 클릭으로 마우스를 다시 잠가요 (브라우저는 클릭할 때만 잠글 수 있어요)
function on(sel, fn) { ui.querySelectorAll(sel).forEach(el => el.addEventListener('click', e => { e.stopPropagation(); sfx.ui(); fn(el, e); if (G.mode === 'play') lockPointer(); })); }
export function uiOpen() { return ui.classList.contains('show'); }

// ---------- 타이틀 ----------
export function showTitle() {
  G.mode = 'title';
  const m = loadMeta();
  show('title', `<div class="title-screen">
    <div><img class="logo-img" src="art/logo.png" alt="OUTLIVE 100"><div class="logo-sub">1인칭 생존 · 100번의 밤을 버텨라</div></div>
    <div class="menu">
      ${hasSave() ? '<button class="primary" data-a="cont">이어하기</button>' : ''}
      <button class="${hasSave() ? '' : 'primary'}" data-a="new">새 게임</button>
      <button data-a="help">조작법 · 도감</button>
      <button data-a="snd">소리: ${soundOn() ? '켜짐' : '꺼짐'}</button>
    </div>
    <div class="foot">${m.cleared ? '★ 100번째 밤 생존 성공 · ' : ''}${m.best ? `최고 기록 ${m.best}번째 밤 · ` : ''}PC: 키보드+마우스 (1인칭 조준) / 모바일: 터치 · 3D ${view.backend}</div>
  </div>`);
  on('[data-a=cont]', () => { loadRun(); hide(); resume(); });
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
  show('opening', `<div class="opening" data-a="next"><button class="skip" data-a="skip">건너뛰기</button>
    <div class="otext"><h2>${o.t}</h2><p>${o.s}</p></div>
    <div class="onav">${OPENING.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div><div class="tap">화면을 누르면 다음으로</div></div>`);
  on('[data-a=skip]', () => { hide(); startDay(); });
  ui.querySelector('[data-a=next]').addEventListener('click', () => { showOpening(i + 1); if (G.mode === 'play') lockPointer(); });
}

// ---------- 도움말 ----------
export function showHelp(back, tab = 'how') {
  let body = '';
  if (tab === 'how') body = `<ul>
    <li><b>1인칭</b>이에요. 마우스로 둘러보고 <b>조준점</b>에 맞춰 쏴요. 머리를 맞히면 <b>2배</b>! 오른쪽 클릭은 조준경(저격총은 꼭 조준하고 쏘세요).</li>
    <li><b>작업대</b>(E 키)에서 <b>직업</b>을 골라요: 의사(치료), 총잡이(AK·권총), 기술자(건설), 사냥꾼(저격총). 처음 한 번은 공짜예요.</li>
    <li><b>낮</b>에는 좀비 대신 <b>동물</b>이 돌아다녀요. 토끼·사슴은 도망가고, 멧돼지는 들이받고, 늑대는 무리로 덤벼요. 잡으면 <b>고기</b>(체력)와 <b>가죽</b>(방탄 조끼·저격총 재료)이 나와요.</li>
    <li>광장의 <b>탐조등</b> 둘레에 <b>바리케이드·가시 함정·포탑·조명탑·지뢰</b>를 지어요 (B 키 / 건설 버튼 → 조준점이 가리키는 바닥에 설치).</li>
    <li>도시 곳곳의 <b>노란 빛기둥</b>은 구조를 기다리는 <b>생존자</b>예요. 다가가면 따라오니까 탐조등까지 데려가세요. 준비가 끝나면 <b>밤 시작</b>을 눌러요.</li>
    <li><b>밤</b>에는 좀비 떼가 빛을 보고 몰려와 발전기를 부수려 해요. 설치물을 부수고 넘어오니 싸워서 막아요. 막대가 끝까지 차면 <b>새벽</b>!</li>
    <li>좀비를 잡으면 <b>경험치</b>와 <b>재료</b>(고철·화약·전선·변이 결정)가 나와요. 레벨이 오르면 능력 3개 중 1개를 골라요.</li>
    <li><b>작업대</b>(E 키)에서 총을 조립해요: <b>몸체 + 총열 + 탄 + 부착물</b>. 숨은 <b>전설 무기</b> 조합도 있어요!</li>
    <li>어둠 속에서는 <b>그림자</b>가 다가와요. 손전등으로 똑바로 비추면 도망가요. 구르기(Space)는 잠깐 무적이에요.</li>
    <li>10번째 밤마다 <b>붉은 밤</b>: 보스가 나와요. 10밤마다 저장돼요.</li></ul>`;
  if (tab === 'base') body = `<div class="list"><h3>설치물</h3>${STRUCT_ORDER.map(k => { const d = STRUCTS[k]; return `<div class="row"><div class="lvl">${d.key}</div><div class="info"><b>${d.ko}</b><small>${d.desc}</small></div><span>${costHtml(d.cost, true)}</span></div>`; }).join('')}
    <h3>생존자 (최대 ${MAX_SURVIVORS}명)</h3>${Object.values(ROLES).map(r => `<div class="row"><div class="info"><b style="color:${r.col}">${r.ko}</b><small>${r.desc}</small></div></div>`).join('')}</div>`;
  if (tab === 'ctl') body = `<div class="list">${(isTouch() ? CONTROLS_TOUCH : CONTROLS_PC).map(([k, v]) => `<div class="row"><b style="min-width:120px;color:var(--ac)">${k}</b><span>${v}</span></div>`).join('')}</div>`;
  if (tab === 'zom') body = `<div class="dex">${Object.entries(ZOMBIES).map(([k, z]) => `<div class="dexcard"><img src="${charIcon(k)}"><b>${z.ko}</b><small>${z.info}</small><small style="color:#889">${z.from}번째 밤부터</small></div>`).join('')}</div>`;
  if (tab === 'ani') body = `<div class="list">${Object.values(ANIMALS).map(a => `<div class="row"><div class="lvl" style="background:${a.col};width:28px;height:28px;border-radius:6px"></div><div class="info"><b>${a.ko}</b><small>${a.flee ? '사람을 보면 도망가요. 조준하며 천천히 다가가면 덜 놀라요.' : a.charge ? '가까이 가면 고개를 숙였다가 들이받아요. 옆으로 구르세요!' : '무리 지어 쫓아와 물어요. 3번째 날부터 생존자 근처에도 나타나요.'} · 고기 ${a.meat} · 가죽 ${a.hide}</small></div><span style="color:#889">${a.from}일째부터</span></div>`).join('')}
    <h3>직업</h3>${JOB_ORDER.map(k => `<div class="row"><div class="info"><b>${JOBS[k].ko}</b><small>${JOBS[k].desc}</small></div></div>`).join('')}</div>`;
  if (tab === 'boss') body = `<div class="dex">${Object.entries(BOSSES).map(([d, bs]) => `<div class="dexcard"><img src="${charIcon(bs.id)}"><b>${bs.ko}</b><small>${d}번째 밤 (붉은 밤)</small></div>`).join('')}</div>`;
  if (tab === 'wpn') body = `<div class="list">${PART_KINDS.map(([k, n]) => `<h3>${n}</h3>` + Object.values(PARTS[k]).map(d => `<div class="row"><div class="info"><b>${d.ko}</b><small>${d.desc}</small></div><span>${costHtml(d.cost, true)}</span></div>`).join('')).join('')}
    <h3>근접 무기</h3>${Object.values(MELEES).map(d => `<div class="row"><div class="info"><b>${d.ko}</b><small>${d.desc}</small></div><span>${costHtml(d.cost, true)}</span></div>`).join('')}</div>`;
  show('help', `<div class="box wide tall"><h2>도움말</h2>
    <div class="tabs">${[['how', '하는 법'], ['ctl', '조작'], ['base', '기지'], ['wpn', '총·부품'], ['ani', '동물·직업'], ['zom', '좀비'], ['boss', '보스']].map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>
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
      <div style="display:flex;gap:8px;align-items:center;justify-content:center"><button data-a="s-">−</button><span>${isTouch() ? '화면 끌기' : '마우스'} 감도 <b>${sens.toFixed(1)}</b></span><button data-a="s+">+</button></div>
      <button class="danger" data-a="quit">타이틀로 (${G.phase === 'night' ? '이 밤 처음부터' : '이 아침부터'} 이어하기)</button></div></div>`);
  on('[data-a=go]', () => { hide(); G.mode = 'play'; });
  on('[data-a=help]', () => showHelp(() => showPause(true)));
  on('[data-a=snd]', () => { setSound(!soundOn()); showPause(true); });
  on('[data-a=s-]', () => { setSens(sens - 0.1); showPause(true); });
  on('[data-a=s+]', () => { setSens(sens + 0.1); showPause(true); });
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
const WS = { tab: 'job', slot: 0 };
function statLine(g) {
  const w = gunStat(g), tags = [];
  if (w.pellets) tags.push(`산탄 ${w.pellets}발`); if (w.extra) tags.push('2연발'); if (w.pierce > 1) tags.push(`관통 ${w.pierce}`);
  if (w.hitscan) tags.push(w.laser ? '광선(즉시 명중)' : '즉시 명중'); if (w.zoom) tags.push(`조준경 ${w.zoom}배`); if (w.auto) tags.push('연사'); if (w.burn) tags.push('화상'); if (w.shock) tags.push(`전기 ${w.shock}연쇄`); if (w.ice) tags.push('감속');
  if (w.boomAmmo) tags.push('작은 폭발'); if (w.crit) tags.push(`치명 +${Math.round(w.crit * 100)}%`); if (w.vamp) tags.push(`흡혈 ${w.vamp}`);
  return `피해 ${Math.round(w.dmg)} · 초당 ${(1 / w.rate).toFixed(1)}발 · 탄창 ${w.mag} · 장전 ${w.reload.toFixed(1)}초${tags.length ? ' · ' + tags.join(' · ') : ''}`;
}
function chip(kind, id, d, on, slot) {
  const own = G.run.own[kind].includes(id);
  return `<button class="chip ${on ? 'on' : ''} ${own ? '' : 'lock'}" data-k="${kind}" data-id="${id}" ${!own && !canPay(d.cost) ? 'disabled' : ''} title="${d.desc}">${d.ko}<small>${on ? '장착 중' : own ? '바꿔 끼우기' : costHtml(d.cost)}</small></button>`;
}
export function showWorkshop(msg = '') {
  if (G.phase !== 'day') return;
  G.mode = 'shop'; G.build = null;
  const r = G.run, meta = loadMeta(), found = meta.legends || [];
  const matLine = `<div class="mats">${Object.entries(MATS).map(([k, m]) => `<span style="color:${m.col}">${m.ko}<b>${r.mats[k]}</b></span>`).join('')}</div>`;
  let body = '', head = '';
  if (WS.tab === 'job') {
    const first = !(r.jobs > 0);
    head = `<p class="hint">지금 직업: <b style="color:var(--ac)">${JOBS[job()].ko}</b> · ${first ? '처음 한 번은 공짜예요!' : `바꾸려면 고철 ${JOB_CHANGE}`}</p>`;
    body = `<div class="cards">${JOB_ORDER.map(k => { const J = JOBS[k], cur = job() === k; return `<button class="card ${cur ? 'on' : ''}" data-job="${k}" ${cur || (!first && r.mats.scrap < JOB_CHANGE) ? 'disabled' : ''}><b>${J.ko}</b><p>${J.desc}</p><p style="color:${cur ? 'var(--ac)' : '#889'};margin-top:6px">${cur ? '지금 직업' : first ? '고르기 (공짜)' : `고철 ${JOB_CHANGE}`}</p></button>`; }).join('')}</div>`;
  } else if (WS.tab === 'gun') {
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
        <button data-u="${k}" ${max || r.mats.scrap < c || (u.hide && (r.mats.hide || 0) < u.hide(lv)) ? 'disabled' : ''}>${max ? '최대' : `고철 ${c}${u.hide ? ` · 가죽 ${u.hide(lv)}` : ''}`}</button></div>`;
    }).join('');
  } else {
    body = LEGENDS.map(L => { const ok = found.includes(L.id); return `<div class="row ${ok ? '' : 'locked'}"><div class="lvl">${ok ? '★' : '?'}</div><div class="info"><b style="${ok ? 'color:var(--ac)' : ''}">${ok ? L.ko : '???'}</b><small>${ok ? `${['body', 'barrel', 'ammo', 'att'].filter(k => L[k]).map(k => PARTS[k][L[k]].ko).join(' + ')} — ${L.desc}` : `힌트: ${L.hint}`}</small></div></div>`; }).join('');
  }
  const tabs = [['job', '직업'], ['gun', '총 조립'], ['melee', '근접 무기'], ['up', '강화'], ['leg', `전설 무기 ${found.length}/${LEGENDS.length}`]];
  show('shop', `<div class="box wide tall"><h2 style="color:var(--ac)">작업대 <small>${r.night}번째 날 · 조립한 총은 바로 쓸 수 있어요</small></h2>
    ${matLine}
    <div class="tabs">${tabs.map(([k, n]) => `<button data-t="${k}" class="${k === WS.tab ? 'on' : ''}">${n}</button>`).join('')}</div>
    ${head}<div class="list">${body}</div>${msg ? `<p class="warn" style="${msg.startsWith('★') ? 'color:var(--ac);font-weight:bold' : ''}">${msg}</p>` : ''}
    <button class="primary" data-a="close">닫기</button></div>`);
  const re = m => { const s = ui.querySelector('.list')?.scrollTop || 0; showWorkshop(m || ''); const l = ui.querySelector('.list'); if (l) l.scrollTop = s; };
  on('[data-t]', el => { WS.tab = el.dataset.t; showWorkshop(); });
  on('[data-s]', el => { WS.slot = +el.dataset.s; re(); });
  on('[data-k]', el => {
    const k = el.dataset.k, id = el.dataset.id;
    const err = craftPart(k, id); if (err) return re(err);
    re(setPart(WS.slot, k, id));
  });
  on('[data-a=clear]', () => { clearSlot(WS.slot); re(); });
  on('[data-u]', el => re(buyUpgrade(el.dataset.u)));
  on('[data-job]', el => re(setJob(el.dataset.job)));
  on('[data-a=close]', () => { hide(); WS.tab = G.run.job === 'none' ? 'job' : 'gun'; G.mode = 'play'; G.mag = G.mag || {}; G.run.guns.forEach((g, i) => { if (g && G.mag[i] === undefined) G.mag[i] = magSize(i); }); });
}
// 밤을 마친 아침: 결과
export function showDawn() {
  const d = G.dawnInfo, r = G.run;
  show('dawn', `<div class="box center"><h2 style="color:var(--ac)">${d.night}번째 밤을 버텼다!</h2>
    <div class="stats" style="justify-content:center"><span>처치<b>${d.kills}</b></span><span>탐조등<b>${d.gen}%</b></span><span>생존자<b>${r.survivors.length}</b></span><span>설치물<b>${d.structs}</b></span></div>
    <div class="mats" style="justify-content:center">${Object.entries(MATS).map(([k, m]) => `<span style="color:${m.col}">${m.ko}<b>${r.mats[k]}</b>${d.mats && d.mats[k] ? `<i>+${d.mats[k]}</i>` : ''}</span>`).join('')}</div>
    ${d.lost.length ? `<p class="warn">잃은 동료: ${d.lost.map(s => `${s.name}(${ROLES[s.role].ko})`).join(', ')}</p>` : ''}
    <p class="hint">${d.eng ? '기술자가 설치물을 모두 고쳤어요.' : '설치물을 절반쯤 고쳤어요. (기술자가 있으면 모두 고쳐요)'}<br>${d.cp ? '<b>저장 지점 갱신!</b>' : `다음 저장까지 ${10 - (d.night % 10)}밤`}${r.night % 10 === 0 ? ' · <b style="color:#f55">오늘 밤은 붉은 밤! 보스가 와요.</b>' : ''}</p>
    <button class="primary" data-a="go">${r.night}번째 날 아침 ▶</button></div>`);
  on('[data-a=go]', () => { hide(); startDay(); });
}
export function askNight() {
  if (G.phase !== 'day' || G.mode !== 'play') return;
  G.mode = 'menu'; G.build = null;
  const r = G.run, wait = G.rescue.filter(x => x.state === 'wait').length, fol = G.rescue.filter(x => x.state === 'follow').length;
  show('ask', `<div class="box center"><h2>${r.night}번째 밤을 시작할까요?</h2>
    <p class="hint">설치물 ${r.structs.length}개 · 생존자 ${r.survivors.length}명${r.night % 10 === 0 ? '<br><b style="color:#f55">붉은 밤 — 보스가 와요!</b>' : ''}</p>
    ${wait || fol ? `<p class="warn">아직 구하지 못한 생존자 ${wait + fol}명이 있어요. 밤이 되면 떠나 버려요.</p>` : ''}
    <div><button class="primary" data-a="go">밤 시작 ▶</button> <button data-a="no">조금 더 준비</button></div></div>`);
  on('[data-a=go]', () => { hide(); startNight(); });
  on('[data-a=no]', () => { hide(); G.mode = 'play'; });
}

// ---------- 낮 도구 막대 (화면 아래) ----------
const dock = document.getElementById('dock');
let dockKey = '';
export function syncDock() {
  const show2 = G.mode === 'play' && G.phase === 'day' && G.p && !G.p.dead && !uiOpen();
  const b = G.build, r = G.run;
  const tch = !!window.__touch?.(), key = !show2 ? '' : b ? `b|${b.type}|${b.remove}|${Object.values(r.mats).join(',')}|${(G.allies || []).length}|${view.W > 700}|${tch}` : `d|${view.W > 700}|${tch}`;
  if (key === dockKey) return;
  dockKey = key;
  if (!show2) { dock.innerHTML = ''; dock.className = ''; return; }
  const pc = !(window.__touch?.());
  if (!b) {
    dock.className = 'show';
    dock.innerHTML = `<button data-d="build">건설${pc ? ' <kbd>B</kbd>' : ''}</button><button data-d="bench">작업대${pc ? ' <kbd>E</kbd>' : ''}</button><button class="primary" data-d="night">밤 시작${pc ? ' <kbd>N</kbd>' : ''}</button>`;
  } else {
    dock.className = 'show build';
    dock.innerHTML = `<div class="bitems">${STRUCT_ORDER.map(k => { const d = STRUCTS[k], c = structCost(k); return `<button data-b="${k}" class="${!b.remove && b.type === k ? 'on' : ''} ${canPay(c) ? '' : 'poor'}">${pc ? `<kbd>${d.key}</kbd> ` : ''}${d.ko}<small>${costHtml(c)}</small></button>`; }).join('')}</div>
      <div class="bacts"><button data-d="rm" class="${b.remove ? 'on' : ''}">철거${pc ? ' <kbd>X</kbd>' : ''}</button>${pc ? '' : '<button class="primary" data-d="place">여기에 설치</button>'}<button data-d="close">닫기${pc ? ' <kbd>B</kbd>' : ''}</button></div>
      <div class="bhint">${pc ? '조준점이 가리키는 바닥에 클릭: 설치 (끌면 연달아) · 오른쪽 클릭: 철거 · 노란 원 안에만' : '조준점이 가리키는 바닥에 지어요 (쏘기 버튼) · 노란 원 안에만'}</div>`;
  }
  dock.querySelectorAll('button').forEach(el => el.addEventListener('click', e => {
    e.stopPropagation(); sfx.ui();
    const d = el.dataset.d;
    if (el.dataset.b) setBuildType(el.dataset.b);
    else if (d === 'build') toggleBuild(true);
    else if (d === 'close') toggleBuild(false);
    else if (d === 'bench') showWorkshop();
    else if (d === 'night') askNight();
    else if (d === 'rm') setRemove();
    else if (d === 'place') placeNow();
    dockKey = '';
  }));
}

// ---------- 죽음 ----------
export function showDead() {
  const r = G.run, d = G.diff, cp = G.cp.night;
  const why = G.genHp <= 0 && !G.p.dead ? '탐조등이 꺼졌다…' : '쓰러졌다…';
  show('dead', `<div class="box center dead"><h2>${why}</h2>
    <p class="hint">${r.night}번째 ${G.phase === 'night' ? '밤' : '날'} · 레벨 ${r.lvl} · 처치 ${r.kills}</p>
    <p>${d.death === 'day' ? `쉬움: 이 ${G.phase === 'night' ? '밤' : '아침'}을 처음부터 다시 해요.` : `저장 지점(${cp}번째 날 아침)으로 돌아가요.${d.death === 'cp-loss' ? ' 재료를 절반 잃어요.' : ''}`}</p>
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
