// OUTLIVE 100 — 게임 데이터 (탐조등 생존판)
// 위에서 보는 도시. 가운데 은신처의 탐조등 빛이 안전지대. 낮엔 탐색, 밤엔 방어.

export const VW = 480, VH = 270, TILE = 16;
export const TOTAL_NIGHTS = 100;
export const MAP = 120; // 120x120 칸

export const DIFFICULTY = {
  easy:   { ko: '쉬움',   desc: '낮이 길고 좀비가 약해요. 죽으면 그날 아침으로 돌아가요.', day: 150, night: 90, zhp: 0.7, zdmg: 0.6, count: 0.75, death: 'day' },
  normal: { ko: '보통',   desc: '죽으면 마지막 저장 지점(10일마다)으로 돌아가요.', day: 130, night: 100, zhp: 1, zdmg: 1, count: 1, death: 'cp' },
  hard:   { ko: '어려움', desc: '밤이 길고 좀비가 많아요. 죽으면 저장 지점으로, 창고 물자 절반을 잃어요.', day: 115, night: 115, zhp: 1.3, zdmg: 1.35, count: 1.3, death: 'cp-loss' },
};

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

// 무기. melee는 휘두르기, 나머지는 탄약 사용
export const WEAPONS = {
  bat:     { ko: '야구방망이', melee: true, dmg: 22, rate: 0.42, range: 24, arc: 1.7, knock: 120, desc: '기본 무기. 탄약이 필요 없어요.' },
  axe:     { ko: '소방도끼',   melee: true, dmg: 48, rate: 0.55, range: 28, arc: 1.9, knock: 170, desc: '묵직한 한 방. 상자도 한 번에 부숴요.' },
  pistol:  { ko: '권총',       dmg: 20, rate: 0.22, mag: 12, reload: 0.9, spread: 0.04, speed: 420, desc: '쓸만한 첫 총.' },
  smg:     { ko: '기관단총',   dmg: 11, rate: 0.075, mag: 30, reload: 1.2, spread: 0.12, speed: 420, desc: '빗발치는 연사. 탄약을 많이 먹어요.' },
  shotgun: { ko: '산탄총',     dmg: 13, rate: 0.7, mag: 6, reload: 1.4, spread: 0.32, speed: 380, pellets: 7, knock: 160, desc: '가까운 무리를 날려 버려요.' },
  rifle:   { ko: '소총',       dmg: 45, rate: 0.35, mag: 10, reload: 1.4, spread: 0.01, speed: 620, pierce: 3, desc: '일직선으로 3마리를 꿰뚫어요.' },
};
export const WEAPON_ORDER = ['bat', 'axe', 'pistol', 'smg', 'shotgun', 'rifle'];

// 줍는 물자. 가방 칸을 차지해요 (기름통은 2칸)
export const RES = {
  fuel:  { ko: '기름통', size: 2, col: '#d84a3a' },
  scrap: { ko: '고철',   size: 1, col: '#9aa0aa' },
  plank: { ko: '판자',   size: 1, col: '#b08050' },
  food:  { ko: '통조림', size: 1, col: '#e0b84a' },
};

// 작업대 제작. cost: {scrap, plank, fuel, food}. night: 이 밤부터 제작 가능
export const CRAFTS = [
  { id: 'ammo',    ko: '탄약 30발',   cost: { scrap: 2 }, desc: '모든 총이 함께 써요.' },
  { id: 'med',     ko: '구급상자',     cost: { scrap: 1, food: 1 }, desc: '체력 50 회복 (H 키)' },
  { id: 'axe',     ko: '소방도끼',     cost: { scrap: 4, plank: 2 }, weapon: true, desc: WEAPONS.axe.desc },
  { id: 'shotgun', ko: '산탄총',       cost: { scrap: 12, plank: 3 }, weapon: true, desc: WEAPONS.shotgun.desc, night: 6 },
  { id: 'smg',     ko: '기관단총',     cost: { scrap: 16 }, weapon: true, desc: WEAPONS.smg.desc, night: 12 },
  { id: 'rifle',   ko: '소총',         cost: { scrap: 22, plank: 4 }, weapon: true, desc: WEAPONS.rifle.desc, night: 20 },
  { id: 'wall',    ko: '바리케이드',   cost: { plank: 3 }, place: true, desc: '좀비를 막는 벽. B 키로 설치' },
  { id: 'spike',   ko: '가시 함정',    cost: { plank: 2, scrap: 1 }, place: true, desc: '밟은 좀비에게 피해. 12번 쓰면 부서져요.' },
  { id: 'lamp',    ko: '가로등',       cost: { scrap: 3, fuel: 1 }, place: true, desc: '작은 빛. 그림자는 빛 안으로 못 들어와요.', night: 3 },
  { id: 'turret',  ko: '자동 포탑',    cost: { scrap: 10, fuel: 1 }, place: true, desc: '빛 안에서만 작동. 가까운 좀비를 쏴요.', night: 5 },
];

// 영구 강화. at: 어디서 하는지 (light = 탐조등, bench = 작업대)
export function lightR(l) { return 70 + l * 20; }
export const UPGRADES = {
  light: { ko: '탐조등 밝기',   max: 5, at: 'light', cost: l => ({ scrap: 4 + l * 4, fuel: 1 + l }), desc: l => `빛 반경 ${lightR(l)}` },
  tank:  { ko: '연료 탱크',     max: 4, at: 'light', cost: l => ({ scrap: 3 + l * 3 }), desc: l => `연료 최대 ${100 + l * 40}` },
  armor: { ko: '발전기 보강',   max: 5, at: 'light', cost: l => ({ scrap: 3 + l * 3, plank: 2 + l }), desc: l => `발전기 체력 ${300 + l * 150}` },
  bag:   { ko: '쇼핑 카트',     max: 4, at: 'bench', cost: l => ({ scrap: 3 + l * 3, plank: 1 + l }), desc: l => `가방 ${8 + l * 4}칸` },
  torch: { ko: '손전등 배터리', max: 3, at: 'bench', cost: l => ({ scrap: 3 + l * 3 }), desc: l => `배터리 ${60 + l * 30}초, 빛 더 멀리` },
  boots: { ko: '운동화',         max: 3, at: 'bench', cost: l => ({ scrap: 2 + l * 3, plank: 1 }), desc: l => `이동 속도 +${l * 8}%` },
  vest:  { ko: '방탄 조끼',      max: 4, at: 'bench', cost: l => ({ scrap: 4 + l * 4, plank: 1 + l }), desc: l => `최대 체력 ${100 + l * 25}` },
};

// 구출할 생존자 4명 (도시 바깥쪽 감염 둥지에 갇혀 있음)
export const SURVIVORS = [
  { id: 'medic', ko: '의사 수진',   shirt: '#e8eef0', hair: '#2a1a14', perk: '빛 안에서 체력이 천천히 회복되고, 구급상자에 통조림이 필요 없어요.' },
  { id: 'mech',  ko: '정비공 동하', shirt: '#c87a3a', hair: '#5a4030', perk: '제작·강화 고철 비용이 25% 줄어요.' },
  { id: 'cop',   ko: '경찰 민아',   shirt: '#3a5a9a', hair: '#1a1a22', perk: '밤마다 탐조등 옆에서 좀비를 쏴 줘요.' },
  { id: 'cook',  ko: '요리사 태오', shirt: '#f2efe6', hair: '#8a5a2a', perk: '아침마다 통조림 2개를 만들어 창고에 넣어 줘요.' },
];

export const OPENING = [
  { t: '정전이 된 지 사흘째.', s: '밤이 되면 도시는 완전히 어두워지고, 그들이 몰려온다.' },
  { t: '광장에 남은 낡은 탐조등 하나.', s: '발전기에 기름을 넣으면 빛이 켜진다. 빛 안은 그나마 안전하다.' },
  { t: '낮에는 거리로 나가', s: '기름과 고철, 먹을 것을 모으고 갇힌 생존자들을 데려와야 한다.' },
  { t: '빛을 꺼뜨리지 마라.', s: '100번의 밤을 버티면 구조대가 온다.' },
];

export const CONTROLS_PC = [
  ['W A S D', '이동'], ['마우스', '조준'], ['왼쪽 클릭', '공격 / 사격 (누르고 있기)'], ['Space', '구르기 (잠깐 무적)'],
  ['E', '줍기 · 상자 열기 · 탐조등 · 작업대 · 생존자 구출'], ['F', '손전등 켜기/끄기'], ['Q', '통조림 먹기'], ['H', '구급상자'],
  ['R', '재장전'], ['1~6 · 휠', '무기 바꾸기'], ['B', '설치물 놓기 (바리케이드·함정·가로등·포탑)'], ['Esc', '일시정지'],
];
export const CONTROLS_TOUCH = [
  ['왼쪽 조이스틱', '이동'], ['공격', '가까운 좀비 자동 조준'], ['E', '줍기·상호작용'], ['구르기', '잠깐 무적'],
  ['손전등', '켜기/끄기'], ['먹기', '통조림 (길게: 구급상자)'], ['설치', '설치물 놓기'], ['무기', '무기 바꾸기'],
];
