// OUTLIVE 100 — 게임 데이터 (1인칭 3D 판)
// 낮: 동물을 사냥하고 기지를 짓고 생존자를 구출한다. 밤: 탐조등으로 몰려오는 좀비 떼와 싸운다.

export const VW = 480, VH = 270, TILE = 16;
export const TOTAL_NIGHTS = 100;
export const MAP = 120; // 120x120 칸

export const DIFFICULTY = {
  easy:   { ko: '쉬움',   desc: '좀비가 약하고 적어요. 죽으면 그 밤을 다시 해요.', zhp: 0.7, zdmg: 0.6, count: 0.8, coin: 1.3, death: 'day' },
  normal: { ko: '보통',   desc: '죽으면 마지막 저장(10번째 밤마다)으로 돌아가요.', zhp: 1, zdmg: 1, count: 1, coin: 1, death: 'cp' },
  hard:   { ko: '어려움', desc: '좀비가 많고 세요. 죽으면 저장 지점으로, 재료 절반을 잃어요.', zhp: 1.3, zdmg: 1.35, count: 1.3, coin: 0.9, death: 'cp-loss' },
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

// ---------- 재료 (좀비가 떨어뜨림) ----------
export const MATS = {
  scrap:   { ko: '고철',      col: '#c8c8d0' },
  powder:  { ko: '화약',      col: '#e8a040' },
  wire:    { ko: '전선',      col: '#4ab8f0' },
  crystal: { ko: '변이 결정', col: '#c070ff' },
  hide:    { ko: '가죽',      col: '#c08a5a' },
};

// ---------- 조립식 총: 몸체 + 총열 + 탄 + 부착물 ----------
// 부품은 한 번 만들면 계속 가지고 있고, 아침마다 자유롭게 바꿔 끼울 수 있어요.
export const PARTS = {
  // 1인칭: 피해·연사(초)·탄창·장전(초)·퍼짐(라디안)·탄속(픽셀/초). hitscan은 즉시 맞는 광선/저격
  body: {
    pistol:  { ko: '권총',       cost: null, dmg: 22, rate: 0.17, mag: 15, reload: 0.9, spread: 0.018, speed: 950, kick: 0.012, len: 7, desc: '기본 무기. 가볍고 정확해요.' },
    ak:      { ko: 'AK 소총',    cost: { scrap: 260, powder: 20 }, dmg: 24, rate: 0.095, mag: 30, reload: 1.5, spread: 0.03, speed: 1100, kick: 0.016, auto: true, len: 12, desc: '권총보다 센 연사 소총. 반동이 있어요.' },
    shotgun: { ko: '펌프 산탄총', cost: { scrap: 220, powder: 25 }, dmg: 14, rate: 0.8, mag: 6, reload: 1.7, spread: 0.075, speed: 850, pellets: 8, knock: 170, kick: 0.05, len: 12, desc: '가까이 몰린 무리를 날려 버려요. 쏠 때마다 펌프질.' },
    sniper:  { ko: '저격소총',    cost: { scrap: 400, powder: 30, hide: 15 }, dmg: 170, rate: 1.25, mag: 5, reload: 2.1, spread: 0.07, adsSpread: 0, speed: 0, hitscan: true, pierce: 4, zoom: 4, kick: 0.07, len: 14, desc: '오른쪽 클릭으로 조준경을 보고 쏘세요. 조준하면 백발백중, 4마리 관통.' },
    laser:   { ko: '레이저 건',   cost: { scrap: 1200, wire: 80, crystal: 6 }, dmg: 62, rate: 0.11, mag: 40, reload: 1.6, spread: 0.004, speed: 0, hitscan: true, pierce: 3, kick: 0.004, laser: true, len: 10, desc: '가장 강한 무기. 곧게 뻗는 광선이 3마리를 꿰뚫어요.' },
  },
  barrel: {
    std:   { ko: '기본 총열', pre: '',      cost: null, desc: '변화 없음' },
    long:  { ko: '긴 총열',   pre: '긴총열', cost: { scrap: 120 }, dmg: 1.25, speed: 1.3, spread: 0.5, rate: 1.1, desc: '피해 +25%, 정확하고 멀리. 조금 느리게 쏴요.' },
    short: { ko: '짧은 총열', pre: '짧은총열', cost: { scrap: 100 }, rate: 0.75, spread: 1.5, dmg: 0.9, desc: '연사 +33%, 대신 퍼져요.' },
    twin:  { ko: '쌍열 총열', pre: '쌍열',   cost: { scrap: 250, wire: 15 }, extra: 1, mag: 0.8, desc: '한 번에 1발 더! 탄창 -20%.' },
  },
  ammo: {
    normal: { ko: '일반탄', pre: '',     cost: null, desc: '변화 없음' },
    fire:   { ko: '불꽃탄', pre: '불꽃', cost: { powder: 25 }, desc: '맞은 좀비가 불타요.' },
    shock:  { ko: '전기탄', pre: '전기', cost: { wire: 30 }, desc: '전기가 옆 좀비 2마리에게 튀어요.' },
    boom:   { ko: '폭발탄', pre: '폭발', cost: { scrap: 100, powder: 50 }, rate: 1.15, desc: '맞으면 작게 터져요. 조금 느리게 쏴요.' },
    ice:    { ko: '얼음탄', pre: '얼음', cost: { wire: 20, crystal: 1 }, desc: '맞은 좀비가 2초 동안 느려져요.' },
    ap:     { ko: '관통탄', pre: '관통', cost: { scrap: 150, powder: 15 }, pierce: 2, desc: '2마리 더 꿰뚫고 방탄조끼도 뚫어요.' },
  },
  att: {
    none:  { ko: '없음',        cost: null, desc: '변화 없음' },
    laser: { ko: '레이저 사이트', cost: { scrap: 60, wire: 20 }, spread: 0.4, crit: 0.1, desc: '탄이 덜 퍼지고 치명타 +10%.' },
    drum:  { ko: '큰 탄창',     cost: { scrap: 140 }, mag: 1.6, desc: '탄창 +60%.' },
    grip:  { ko: '빠른 손잡이', cost: { scrap: 90, wire: 10 }, reload: 0.6, desc: '재장전 -40%.' },
    chip:  { ko: '흡혈 칩',     cost: { wire: 20, crystal: 2 }, vamp: 1, desc: '이 총으로 잡을 때마다 체력 +1.' },
  },
};
export const PART_KINDS = [['body', '몸체'], ['barrel', '총열'], ['ammo', '탄'], ['att', '부착물']];
export const MELEES = {
  bat:      { ko: '야구방망이', cost: null, dmg: 30, rate: 0.38, range: 26, arc: 1.9, knock: 150, desc: '넓게 휘두르는 기본 근접 무기.' },
  axe:      { ko: '소방도끼',   cost: { scrap: 200 }, dmg: 70, rate: 0.5, range: 30, arc: 2.2, knock: 220, desc: '묵직하게 주변을 쓸어요.' },
  chainsaw: { ko: '전기톱',     cost: { scrap: 500, wire: 30, crystal: 1 }, dmg: 24, rate: 0.1, range: 24, arc: 1.5, knock: 40, desc: '붙잡고 갈아 버려요.' },
};
export const GUN_SLOTS = 3;

// 숨은 전설 조합: 맞추면 이름이 바뀌고 특별한 힘이 생겨요. (빈 칸은 아무 부품이나)
export const LEGENDS = [
  { id: 'dragon',  ko: '용의 숨결',      body: 'shotgun', barrel: 'twin',  ammo: 'fire',  dmg: 1.4, pellets: 3, hint: '산탄총에 불을 두 배로', desc: '피해 +40%, 산탄 +3' },
  { id: 'thunder', ko: '번개 저격총',    body: 'sniper',  barrel: 'long',  ammo: 'shock', att: 'laser', dmg: 1.5, chain: 2, hint: '멀리 보는 저격총에 번개를', desc: '피해 +50%, 전기가 2마리 더 튐' },
  { id: 'blizzard',ko: '눈보라',         body: 'ak',      barrel: 'short', ammo: 'ice',   rate: 0.85, dmg: 1.2, hint: '짧고 빠르게, 차갑게', desc: '연사 +18%, 피해 +20%' },
  { id: 'doom',    ko: '종말의 광선',    body: 'laser',   barrel: 'long',  ammo: 'boom',  blast: 1.6, hint: '빛에 폭발을 실어 멀리', desc: '광선이 닿는 곳마다 폭발' },
  { id: 'inferno', ko: '지옥불 소총',    body: 'ak',      barrel: 'long',  ammo: 'fire',  dmg: 1.3, hint: '소총을 길게, 뜨겁게', desc: '피해 +30%, 맞으면 불타요' },
  { id: 'vampire', ko: '흡혈귀 쌍권총',  body: 'pistol',  barrel: 'twin',  att: 'chip',   dmg: 1.6, vamp: 2, hint: '두 자루의 권총이 피를 마시면', desc: '피해 +60%, 흡혈 +2' },
  { id: 'storm',   ko: '천둥 소총',      body: 'ak',      barrel: 'short', ammo: 'shock', rate: 0.8, hint: '빠른 소총에 짧은 번개', desc: '연사 +25%, 전기 연쇄' },
];

// 작업대 강화 (고철)
export const UPGRADES = {
  dmg:    { ko: '총기 개조',     max: 8, base: 120, step: 100, desc: l => `모든 공격 피해 +${l * 10}%` },
  vest:   { ko: '가죽 방탄 조끼', max: 8, base: 100, step: 90, hide: l => 4 + l * 3, desc: l => `최대 체력 ${100 + l * 20}` },
  light:  { ko: '탐조등 밝기',   max: 5, base: 150, step: 150, desc: l => `빛 반경 ${lightR(l)} (빛 안의 좀비는 느려지고 더 아파해요)` },
  armor:  { ko: '발전기 보강',   max: 5, base: 120, step: 120, desc: l => `발전기 체력 ${300 + l * 150}` },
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
  magnet:  { ko: '자석',        desc: '재료 줍는 범위 크게 증가', max: 2 },
  thorns:  { ko: '가시 갑옷',   desc: '맞으면 주변 좀비에게 피해', max: 2 },
  regen:   { ko: '회복력',      desc: '초당 체력 0.6 회복', max: 3 },
  fire:    { ko: '불타는 탄',   desc: '맞은 좀비가 불타요', max: 2 },
  nade:    { ko: '수류탄 보급', desc: '수류탄 +2개, 폭발 범위 +20%', max: 3 },
};

// ---------- 내 직업 (작업대에서 고르기) ----------
export const JOBS = {
  none:     { ko: '시민',   desc: '아직 직업이 없어요. 작업대에서 골라요.' },
  medic:    { ko: '의사',   desc: 'H 키(모바일: 치료 버튼)로 나와 주변 생존자를 치료해요 (20초마다). 최대 체력 +20.', skill: '치료', cd: 20 },
  gunner:   { ko: '총잡이', desc: 'AK 소총과 권총을 받아요. 총 피해 +10%, 재장전 -20%.' },
  engineer: { ko: '기술자', desc: '건설비 -25%, 설치물 체력 +30%. 가까운 설치물을 저절로 고쳐요.' },
  hunter:   { ko: '사냥꾼', desc: '저격소총을 받아요. 동물이 고기·가죽을 2배로 떨어뜨리고 저격 피해 +20%.' },
};
export const JOB_ORDER = ['medic', 'gunner', 'engineer', 'hunter'];
export const JOB_CHANGE = 100; // 두 번째부터 직업 바꾸는 비용 (고철)

// ---------- 낮의 동물 ----------
export const ANIMALS = {
  rabbit: { ko: '토끼',   hp: 15,  sp: 85, flee: true, meat: 1, hide: 1, r: 4, from: 1, w: 4, col: '#d8d0c0' },
  deer:   { ko: '사슴',   hp: 60,  sp: 75, flee: true, meat: 2, hide: 3, r: 6, from: 1, w: 4, col: '#a8743c' },
  boar:   { ko: '멧돼지', hp: 150, sp: 55, charge: true, dmg: 14, meat: 3, hide: 3, r: 7, from: 2, w: 2, col: '#5a4030' },
  wolf:   { ko: '늑대',   hp: 70,  sp: 88, hunt: true, dmg: 10, meat: 1, hide: 2, r: 6, from: 3, w: 2, col: '#6a6a72', pack: true },
};

// ---------- 기지 설치물 (낮에 짓기) ----------
// 한 칸에 하나. 밤에 좀비가 부수면 사라지고, 아침에 기술자가 고쳐요.
export const STRUCTS = {
  barricade: { ko: '바리케이드', key: 1, cost: { scrap: 30 }, hp: 160, solid: true, desc: '좀비 길을 막아요. 좀비는 부수고 지나가려 해요.' },
  spikes:    { ko: '가시 함정',  key: 2, cost: { scrap: 50 }, hp: 120, solid: false, desc: '밟은 좀비가 다치고 느려져요. 밟힐수록 닳아요.' },
  turret:    { ko: '자동 포탑',  key: 3, cost: { scrap: 160, powder: 10, wire: 15 }, hp: 140, solid: true, desc: '가까운 좀비를 알아서 쏴요.' },
  lamp:      { ko: '조명탑',     key: 4, cost: { scrap: 60, wire: 10 }, hp: 90, solid: true, desc: '주변을 밝혀요. 빛 안의 좀비는 느리고 약해져요.' },
  mine:      { ko: '지뢰',       key: 5, cost: { scrap: 40, powder: 15 }, hp: 1, solid: false, desc: '좀비가 밟으면 크게 터져요. 한 번 쓰면 사라져요.' },
};
export const STRUCT_ORDER = ['barricade', 'spikes', 'turret', 'lamp', 'mine'];
export const BUILD_R = 13;    // 탐조등에서 이 칸 수 안에만 지을 수 있어요
export const MAX_LAMPS = 6;

// ---------- 생존자 (낮에 구출) ----------
export const ROLES = {
  medic:    { ko: '의사',   col: '#f2f2f2', desc: '밤에 가까이 있으면 체력을 회복시켜요.' },
  engineer: { ko: '기술자', col: '#e8a040', desc: '밤에 설치물을 고치고, 아침엔 모두 고쳐요. 건설비 -20%.' },
  gunner:   { ko: '사수',   col: '#c8423a', desc: '탐조등 곁에서 좀비를 쏴요.' },
  scout:    { ko: '정찰병', col: '#4ab8f0', desc: '재료를 주울 때 25% 더 얻어요.' },
};
export const ROLE_ORDER = ['gunner', 'medic', 'engineer', 'scout'];
export const MAX_SURVIVORS = 8;
export const NAMES = ['민준', '서연', '하준', '지우', '도윤', '수아', '예준', '하은', '시우', '지아', '주원', '유나', '건우', '채원', '현우', '소율', '태오', '다인', '은호', '나연'];

export const OPENING = [
  { t: '정전이 된 지 사흘째.', s: '밤이 되면 도시는 완전히 어두워지고, 그들이 몰려온다.' },
  { t: '광장에 남은 낡은 탐조등 하나.', s: '빛을 보고 좀비 떼가 몰려온다. 발전기가 부서지면 끝장이다.' },
  { t: '낮에는 준비한다.', s: '동물을 사냥하고, 바리케이드와 포탑을 세우고, 도시에 남은 생존자를 구해 와라.' },
  { t: '밤에는 싸운다.', s: '100번의 밤을 버텨라.' },
];

export const CONTROLS_PC = [
  ['W A S D', '이동'], ['마우스', '둘러보기·조준 (화면을 클릭하면 시작)'], ['왼쪽 클릭', '쏘기 (누르고 있기)'], ['오른쪽 클릭', '조준경 보기 (저격총은 꼭!)'],
  ['Space · Shift', '구르기 (잠깐 무적)'], ['Q · G', '수류탄'], ['R', '재장전'], ['1~3 총 · 4 근접 · 휠', '무기 바꾸기'], ['H', '직업 기술 (의사: 치료)'], ['Esc', '일시정지'],
  ['낮: B', '건설 모드 (1~5 고르기 · 클릭 설치 · 오른쪽 클릭 철거)'], ['낮: E', '작업대 (직업·총 조립)'], ['낮: N', '밤 시작하기'],
];
export const CONTROLS_TOUCH = [
  ['왼쪽 조이스틱', '이동'], ['오른쪽 화면 끌기', '둘러보기·조준'], ['쏘기', '누르고 있기 (조준점 근처 적에 살짝 맞춰 줘요)'], ['조준', '조준경 켜기/끄기'],
  ['구르기 · 수류탄 · 무기', ''], ['치료', '의사 직업 기술'], ['낮: 건설 · 작업대 · 밤 시작', '화면 아래 버튼'],
];
