// OUTLIVE 100 — 게임 데이터 (3D 판)
// 낮: 기지를 짓고 생존자를 구출한다. 밤: 탐조등으로 몰려오는 좀비 떼와 싸운다.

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
};

// ---------- 조립식 총: 몸체 + 총열 + 탄 + 부착물 ----------
// 부품은 한 번 만들면 계속 가지고 있고, 아침마다 자유롭게 바꿔 끼울 수 있어요.
export const PARTS = {
  body: {
    pistol:   { ko: '권총',       cost: null, dmg: 20, rate: 0.18, mag: 12, reload: 0.8, spread: 0.04, speed: 440, len: 7, desc: '기본 몸체. 무난해요.' },
    smg:      { ko: '기관단총',   cost: { scrap: 150, wire: 10 }, dmg: 11, rate: 0.065, mag: 34, reload: 1.1, spread: 0.12, speed: 440, len: 9, desc: '빗발치는 연사.' },
    shotgun:  { ko: '산탄총',     cost: { scrap: 200, powder: 15 }, dmg: 13, rate: 0.6, mag: 6, reload: 1.2, spread: 0.32, speed: 380, pellets: 7, knock: 170, len: 11, desc: '가까운 무리를 날려 버려요.' },
    rifle:    { ko: '소총',       cost: { scrap: 350, powder: 20, wire: 15 }, dmg: 30, rate: 0.11, mag: 30, reload: 1.3, spread: 0.035, speed: 620, pierce: 2, len: 12, desc: '세고 빠르고 2마리를 꿰뚫어요.' },
    launcher: { ko: '유탄발사기', cost: { scrap: 450, powder: 40 }, dmg: 45, rate: 0.7, mag: 4, reload: 1.6, spread: 0.03, speed: 300, blast: 34, len: 10, desc: '맞으면 펑! 무리에 딱.' },
    flamer:   { ko: '화염방사기', cost: { scrap: 500, powder: 30, wire: 25 }, dmg: 6, rate: 0.035, mag: 80, reload: 1.6, spread: 0.2, speed: 220, flame: true, len: 10, desc: '앞쪽을 불바다로. 계속 타요.' },
    gatling:  { ko: '개틀링',     cost: { scrap: 900, wire: 50, crystal: 3 }, dmg: 14, rate: 0.045, mag: 120, reload: 2.2, spread: 0.08, speed: 600, slow: 0.6, len: 13, desc: '멈추지 않는 탄막. 쏘는 동안 느려져요.' },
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
    laser: { ko: '레이저 조준', cost: { scrap: 60, wire: 20 }, spread: 0.4, crit: 0.1, desc: '탄이 덜 퍼지고 치명타 +10%.' },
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
  { id: 'dragon',  ko: '용의 숨결',     body: 'shotgun', barrel: 'twin',  ammo: 'fire',  dmg: 1.4, pellets: 3, hint: '산탄총에 불을 두 배로', desc: '피해 +40%, 산탄 +3' },
  { id: 'thunder', ko: '번개 저격총',   body: 'rifle',   barrel: 'long',  ammo: 'shock', att: 'laser', dmg: 1.5, chain: 2, hint: '멀리 보는 소총에 번개를', desc: '피해 +50%, 전기가 2마리 더 튐' },
  { id: 'blizzard',ko: '눈보라',        body: 'smg',     barrel: 'short', ammo: 'ice',   rate: 0.85, dmg: 1.2, hint: '짧고 빠르게, 차갑게', desc: '연사 +18%, 피해 +20%' },
  { id: 'doom',    ko: '종말의 포',     body: 'launcher',barrel: 'twin',  ammo: 'boom',  blast: 1.6, hint: '폭발을 두 배로 쏘면', desc: '폭발 범위 +60%' },
  { id: 'inferno', ko: '지옥불',        body: 'flamer',  barrel: 'long',  ammo: 'fire',  dmg: 1.3, speed: 1.4, hint: '불을 더 멀리, 더 뜨겁게', desc: '피해 +30%, 사거리 +40%' },
  { id: 'vampire', ko: '흡혈귀 쌍권총', body: 'pistol',  barrel: 'twin',  att: 'chip',   dmg: 1.6, vamp: 2, hint: '두 자루의 권총이 피를 마시면', desc: '피해 +60%, 흡혈 +2' },
  { id: 'storm',   ko: '천둥 개틀링',   body: 'gatling', barrel: 'short', ammo: 'shock', noslow: true, hint: '쉬지 않는 총에 짧은 번개', desc: '쏘는 동안 안 느려짐' },
];

// 작업대 강화 (고철)
export const UPGRADES = {
  dmg:    { ko: '총기 개조',     max: 8, base: 120, step: 100, desc: l => `모든 공격 피해 +${l * 10}%` },
  vest:   { ko: '방탄 조끼',     max: 8, base: 100, step: 90,  desc: l => `최대 체력 ${100 + l * 20}` },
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
  { t: '낮에는 준비한다.', s: '바리케이드와 포탑을 세우고, 도시에 남은 생존자를 구해 와라.' },
  { t: '밤에는 싸운다.', s: '100번의 밤을 버텨라.' },
];

export const CONTROLS_PC = [
  ['W A S D', '이동'], ['마우스', '조준 (손전등도 그쪽을 비춰요)'], ['왼쪽 클릭', '공격 / 사격 (누르고 있기)'], ['Space · Shift', '구르기 (잠깐 무적)'],
  ['오른쪽 클릭 · Q', '수류탄'], ['R', '재장전'], ['1~3 총 · 4 근접 · 휠', '무기 바꾸기'], ['Esc', '일시정지'],
  ['낮: B', '건설 모드 (1~5 고르기 · 클릭 설치 · 오른쪽 클릭 철거)'], ['낮: E', '작업대 (총 조립)'], ['낮: N', '밤 시작하기'],
];
export const CONTROLS_TOUCH = [
  ['왼쪽 조이스틱', '이동'], ['공격', '가까운 좀비 자동 조준 · 누르고 있기'], ['구르기', '잠깐 무적'], ['수류탄', '던지기'], ['무기', '무기 바꾸기'],
  ['낮: 건설', '앞 칸에 설치 · 철거'], ['낮: 작업대', '총 조립'], ['낮: 밤 시작', '준비가 끝나면 누르기'],
];
