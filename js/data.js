// OUTLIVE 100 — 게임 데이터 (탐조등 액션판)
// 위에서 보는 도시. 매일 밤 탐조등으로 몰려오는 좀비 떼와 싸운다.

export const VW = 480, VH = 270, TILE = 16;
export const TOTAL_NIGHTS = 100;
export const MAP = 120; // 120x120 칸

export const DIFFICULTY = {
  easy:   { ko: '쉬움',   desc: '좀비가 약하고 적어요. 죽으면 그 밤을 다시 해요.', zhp: 0.7, zdmg: 0.6, count: 0.8, coin: 1.3, death: 'day' },
  normal: { ko: '보통',   desc: '죽으면 마지막 저장(10번째 밤마다)으로 돌아가요.', zhp: 1, zdmg: 1, count: 1, coin: 1, death: 'cp' },
  hard:   { ko: '어려움', desc: '좀비가 많고 세요. 죽으면 저장 지점으로, 돈 절반을 잃어요.', zhp: 1.3, zdmg: 1.35, count: 1.3, coin: 0.9, death: 'cp-loss' },
};
export function nightLen(n) { return Math.min(110, 60 + n * 0.6); }

// 좀비 (그림은 art.js의 같은 id)
export const ZOMBIES = {
  wanderer: { ko: '떠돌이',     hp: 40,  sp: 30, dmg: 9,  from: 1,  w: 10, info: '가장 흔한 좀비. 빛을 보고 천천히 몰려와요.' },
  runner:   { ko: '달리미',     hp: 26,  sp: 78, dmg: 7,  from: 3,  w: 3,  info: '엄청 빨라요. 약하니 먼저 처치!' },
  fat:      { ko: '뚱보',       hp: 160, sp: 22, dmg: 16, from: 5,  w: 2,  heavy: true, info: '단단하고 발전기를 세게 부숴요.' },
  crawler:  { ko: '기어다니미', hp: 28,  sp: 50, dmg: 8,  from: 8,  w: 2,  info: '작고 낮아서 어둠 속에서 잘 안 보여요.' },
  plague:   { ko: '역병쟁이',   hp: 50,  sp: 28, dmg: 8,  from: 12, w: 2,  gas: true, info: '쓰러지면 독가스가 퍼져요. 멀리서 처리!' },
  screamer: { ko: '울보',       hp: 34,  sp: 26, dmg: 0,  from: 15, w: 1,  scream: true, info: '비명으로 주변 좀비를 불러요.' },
  drowned:  { ko: '물귀신',     hp: 50,  sp: 28, dmg: 8,  from: 20, w: 2,  spit: true, info: '멀리서 침을 뱉어요.' },
  police:   { ko: '경찰 좀비',   hp: 110, sp: 32, dmg: 12, from: 25, w: 2,  armor: 0.5, info: '방탄조끼로 피해를 절반만 받아요. 산탄총이 좋아요.' },
  soldier:  { ko: '군인 좀비',   hp: 130, sp: 48, dmg: 14, from: 40, w: 2,  armor: 0.3, info: '빠르고 튼튼해요. 탄약을 잘 떨어뜨려요.' },
  leader:   { ko: '무리 대장',   hp: 220, sp: 34, dmg: 14, from: 50, w: 0.6, buff: true, info: '주변 좀비를 빠르게 만들어요.' },
};

// 10번째 밤마다 '붉은 밤' 보스. 보스는 탐조등 발전기를 노려요.
export const BOSSES = {
  10:  { id: 'fat',      ko: '거대 뚱보',     scale: 2,   hp: 1200 },
  20:  { id: 'runner',   ko: '질주왕',        scale: 1.7, hp: 1300 },
  30:  { id: 'screamer', ko: '울보 여왕',     scale: 1.8, hp: 1700 },
  40:  { id: 'plague',   ko: '역병 덩어리',   scale: 2,   hp: 2200 },
  50:  { id: 'giant',    ko: '거인',          scale: 1.5, hp: 2800 },
  60:  { id: 'crawler',  ko: '기어다니미 어미', scale: 2.3, hp: 3000 },
  70:  { id: 'drowned',  ko: '심해 물귀신',   scale: 1.9, hp: 3500 },
  80:  { id: 'leader',   ko: '무리의 왕',     scale: 1.9, hp: 4200 },
  90:  { id: 'soldier',  ko: '좀비 사령관',   scale: 1.9, hp: 5000 },
  100: { id: 'mutant',   ko: '변이체',        scale: 1.7, hp: 7000 },
};

// 무기. 탄약은 무한, 탄창과 재장전만 있음. price: 탐조등 상점 가격
export const WEAPONS = {
  pistol:  { ko: '권총',       dmg: 20, rate: 0.18, mag: 12, reload: 0.8, spread: 0.04, speed: 440, price: 0,    desc: '기본 총. 무난해요.' },
  bat:     { ko: '야구방망이', melee: true, dmg: 30, rate: 0.38, range: 26, arc: 1.9, knock: 150, price: 0, desc: '탄약 걱정 없는 한 방. 넓게 휘둘러요.' },
  smg:     { ko: '기관단총',   dmg: 11, rate: 0.065, mag: 34, reload: 1.1, spread: 0.12, speed: 440, price: 300,  desc: '빗발치는 연사.' },
  shotgun: { ko: '산탄총',     dmg: 13, rate: 0.6, mag: 6, reload: 1.2, spread: 0.32, speed: 380, pellets: 8, knock: 170, price: 450, desc: '가까운 무리를 날려 버려요.' },
  axe:     { ko: '소방도끼',   melee: true, dmg: 70, rate: 0.5, range: 30, arc: 2.2, knock: 220, price: 500, desc: '묵직하게 휘둘러 주변을 쓸어요.' },
  rifle:   { ko: '돌격소총',   dmg: 30, rate: 0.1, mag: 30, reload: 1.3, spread: 0.035, speed: 620, pierce: 2, price: 800, desc: '세고 빠르고 2마리를 꿰뚫어요.' },
  flame:   { ko: '화염방사기', dmg: 6, rate: 0.035, mag: 80, reload: 1.6, spread: 0.2, speed: 220, flame: true, price: 1200, desc: '앞쪽을 불바다로. 계속 타요.' },
  minigun: { ko: '미니건',     dmg: 14, rate: 0.045, mag: 120, reload: 2.2, spread: 0.08, speed: 600, slow: 0.6, price: 2000, desc: '멈추지 않는 탄막. 쏘는 동안 느려져요.' },
};
export const WEAPON_ORDER = ['pistol', 'bat', 'smg', 'shotgun', 'axe', 'rifle', 'flame', 'minigun'];

// 탐조등 상점 강화 (돈)
export const UPGRADES = {
  dmg:    { ko: '총기 개조',     max: 8, base: 120, step: 100, desc: l => `모든 공격 피해 +${l * 10}%` },
  vest:   { ko: '방탄 조끼',     max: 8, base: 100, step: 90,  desc: l => `최대 체력 ${100 + l * 20}` },
  light:  { ko: '탐조등 밝기',   max: 5, base: 150, step: 150, desc: l => `빛 반경 ${lightR(l)} (빛 안의 좀비는 느려지고 더 아파해요)` },
  armor:  { ko: '발전기 보강',   max: 5, base: 120, step: 120, desc: l => `발전기 체력 ${300 + l * 150}` },
  turret: { ko: '자동 포탑',     max: 4, base: 250, step: 250, desc: l => `탐조등 둘레 포탑 ${l}대` },
  boots:  { ko: '운동화',         max: 3, base: 120, step: 140, desc: l => `이동 속도 +${l * 8}%, 구르기 쿨타임 -${l * 10}%` },
  nade:   { ko: '수류탄 주머니', max: 4, base: 150, step: 150, desc: l => `밤마다 수류탄 ${2 + l}개` },
};
export function lightR(l) { return 80 + l * 18; }

// 레벨업 능력 (밤마다 경험치, 3개 중 1개 선택. 런 동안 유지)
export const PERKS = {
  power:   { ko: '강한 총알',   desc: '모든 피해 +15%', max: 5 },
  rapid:   { ko: '빠른 손가락', desc: '공격 속도 +12%', max: 5 },
  mag:     { ko: '큰 탄창',     desc: '탄창 +35%', max: 3 },
  reload:  { ko: '빠른 장전',   desc: '재장전 시간 -25%', max: 3 },
  pierce:  { ko: '관통탄',      desc: '총알이 1마리 더 꿰뚫어요', max: 3 },
  multi:   { ko: '갈래탄',      desc: '쏠 때마다 총알 1발 추가', max: 2 },
  crit:    { ko: '급소 공격',   desc: '치명타 확률 +8% (2.5배)', max: 4 },
  vamp:    { ko: '흡혈',        desc: '처치할 때마다 체력 +1', max: 3 },
  heart:   { ko: '강철 심장',   desc: '최대 체력 +25, 모두 회복', max: 4 },
  boots:   { ko: '날쌘 발',     desc: '이동 속도 +10%', max: 3 },
  roll:    { ko: '구르기 달인', desc: '구르기 쿨타임 -25%, 구르며 부딪친 좀비에게 피해', max: 3 },
  boom:    { ko: '폭발탄',      desc: '처치한 좀비가 12% 확률로 폭발', max: 3 },
  magnet:  { ko: '자석',        desc: '돈 줍는 범위 크게 증가', max: 2 },
  thorns:  { ko: '가시 갑옷',   desc: '맞으면 주변 좀비에게 피해', max: 2 },
  regen:   { ko: '회복력',      desc: '초당 체력 0.6 회복', max: 3 },
  fire:    { ko: '불타는 탄',   desc: '맞은 좀비가 불타요', max: 2 },
  nade:    { ko: '수류탄 보급', desc: '수류탄 +2개, 폭발 범위 +20%', max: 3 },
};

export const OPENING = [
  { t: '정전이 된 지 사흘째.', s: '밤이 되면 도시는 완전히 어두워지고, 그들이 몰려온다.' },
  { t: '광장에 남은 낡은 탐조등 하나.', s: '빛을 보고 좀비 떼가 몰려온다. 발전기가 부서지면 끝장이다.' },
  { t: '총을 들어라.', s: '100번의 밤을 싸워서 버텨라.' },
];

export const CONTROLS_PC = [
  ['W A S D', '이동'], ['마우스', '조준 (손전등도 그쪽을 비춰요)'], ['왼쪽 클릭', '공격 / 사격 (누르고 있기)'], ['Space · Shift', '구르기 (잠깐 무적)'],
  ['오른쪽 클릭 · Q', '수류탄'], ['R', '재장전'], ['1~8 · 휠', '무기 바꾸기'], ['Esc', '일시정지'],
];
export const CONTROLS_TOUCH = [
  ['왼쪽 조이스틱', '이동'], ['공격', '가까운 좀비 자동 조준 · 누르고 있기'], ['구르기', '잠깐 무적'], ['수류탄', '던지기'], ['무기', '무기 바꾸기'],
];
